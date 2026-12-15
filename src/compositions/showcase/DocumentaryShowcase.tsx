import React from 'react';
import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ensureFonts} from '../fonts';
import {DOCUMENTARY, defaultDocContent, type DocContent, type DocFormat, type DocRecord} from './documentary.config';
import type {Scene} from '../../schema/project';
import {documentaryFromScene, recordsFromScene} from './sceneMap';

ensureFonts();

export type DocumentaryShowcaseProps = {
  format?: DocFormat;
  content?: DocContent;
  /** مشهد المستخدم: العنوان هو السؤال، والنقاط هي السجلات. */
  scene?: Scene;
  /** مدة المشهد بالثواني: بتضغط خط البيتات على المدة دي. */
  durationSeconds?: number;
  /** Values: سجلات البيانات (نفس المصدر يرسم الدائرة والعمود والتسمية). */
  values?: DocRecord[];
  /** MaxRadius: نصف قطر أكبر فقاعة بالبكسل. */
  maxRadius?: number;
  /** ChartMax: أعلى قيمة في المقياس. */
  chartMax?: number;
};

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const SOFT = Easing.bezier(0.33, 0, 0.16, 1);

const radiusOf = (value: number, maxRadius: number, chartMax: number): number =>
  maxRadius * Math.sqrt(Math.max(0, value) / Math.max(1, chartMax));

const LandShape: React.FC<{w: number; h: number; color: string; edge: string; sea: string; ink: string}> = ({
  w,
  h,
  color,
  edge,
  sea,
  ink,
}) => (
  <svg width={w} height={h} viewBox="0 0 1000 560" preserveAspectRatio="none" style={{position: 'absolute', inset: 0}}>
    {/* البحر */}
    <rect width="1000" height="560" fill={sea} />
    {/* يابسة بساحل غير منتظم */}
    <path
      d="M0 96 C86 84 132 112 168 100 C214 86 250 108 286 96 C330 82 372 96 404 112 C470 128 540 150 640 168 C760 190 860 214 906 268 C950 320 928 372 872 396 C820 418 760 414 700 442 C648 466 612 500 560 520 C500 542 440 548 380 552 L0 560 Z"
      fill={color}
      stroke={edge}
      strokeWidth="2"
    />
    {/* خطوط حدود داخلية */}
    <path d="M120 112 C160 190 176 250 168 330 C162 392 140 452 108 512" fill="none" stroke={ink} strokeWidth="1.6" strokeDasharray="7 7" opacity="0.35" />
    <path d="M300 108 C330 190 348 262 336 340 C326 404 300 468 262 524" fill="none" stroke={ink} strokeWidth="1.6" strokeDasharray="7 7" opacity="0.3" />
    <path d="M0 300 C90 306 180 300 268 316" fill="none" stroke={ink} strokeWidth="1.6" strokeDasharray="7 7" opacity="0.28" />
    {/* مقياس الرسم */}
    <g opacity="0.55">
      <line x1="40" y1="520" x2="200" y2="520" stroke={ink} strokeWidth="3" />
      <line x1="40" y1="512" x2="40" y2="528" stroke={ink} strokeWidth="3" />
      <line x1="120" y1="512" x2="120" y2="528" stroke={ink} strokeWidth="3" />
      <line x1="200" y1="512" x2="200" y2="528" stroke={ink} strokeWidth="3" />
    </g>
  </svg>
);

export const DocumentaryShowcase: React.FC<DocumentaryShowcaseProps> = ({
  format = 'landscape',
  content: contentProp = defaultDocContent,
  scene,
  durationSeconds,
  values,
  maxRadius = DOCUMENTARY.controls.maxRadius,
  chartMax = DOCUMENTARY.controls.chartMax,
}) => {
  const frame = useCurrentFrame();
  const {width: W, height: H, fps} = useVideoConfig();
  const s = format === 'landscape' ? W / 1920 : W / 1080;
  const content = scene ? documentaryFromScene(scene, contentProp) : contentProp;
  const timeScale = durationSeconds ? Math.max(0.15, durationSeconds / DOCUMENTARY.durationSeconds) : 1;
  const at = (seconds: number): number => Math.round(seconds * timeScale * fps);

  const sceneData = scene ? recordsFromScene(scene) : null;
  const records = sceneData ? sceneData.records : values && values.length > 0 ? values : content.records;
  const showValues = sceneData ? sceneData.hasValues : true;
  const sorted = [...records].sort((a, b) => b.value - a.value);
  const top = sorted[0];
  const bottom = sorted[sorted.length - 1];

  const margin = W * 0.06;
  const mapTop = H * (format === 'landscape' ? 0.2 : 0.19);
  const mapH = H * (format === 'landscape' ? 0.58 : 0.46);
  const mapW = W - margin * 2;
  const stripY = H * (format === 'landscape' ? 0.855 : 0.79);

  const questionIn = interpolate(frame, [0, 14], [0, 1], {...CLAMP, easing: SOFT});
  const markersIn = (index: number): number => spring({frame: frame - 12 - index * 5, fps, config: {damping: 18, mass: 0.6}});

  const bubbleT = interpolate(frame, [at(3.2), at(4.6)], [0, 1], {...CLAMP, easing: SOFT});
  const labelsIn = interpolate(frame, [at(3.9), at(4.8)], [0, 1], {...CLAMP, easing: SOFT});
  const keyIn = interpolate(frame, [at(4.6), at(5.6)], [0, 1], CLAMP);

  const compareIn = interpolate(frame, [at(7.2), at(8.0)], [0, 1], {...CLAMP, easing: SOFT});
  const compareOut = interpolate(frame, [at(10.6), at(11.2)], [0, 1], CLAMP);
  const mapDim = interpolate(frame, [at(7.2), at(8.2)], [1, 0.28], CLAMP);

  const barsIn = interpolate(frame, [at(11.3), at(11.6)], [0, 1], CLAMP);
  const barRise = interpolate(frame, [at(11.6), at(13.4)], [0, 1], {...CLAMP, easing: Easing.out(Easing.cubic)});
  const conclusionIn = interpolate(frame, [at(scene ? 13.4 : 15.2), at(scene ? 14.2 : 16.0)], [0, 1], {...CLAMP, easing: SOFT});
  const mapFade = interpolate(frame, [at(11.0), at(11.6)], [1, 0], CLAMP);

  // مقياس الأعمدة/الفقاعات من بيانات المشهد نفسه، مش من مثال العرض (80).
  const effectiveChartMax = sceneData
    ? Math.max(1, Math.max(...records.map((record) => record.value)) * 1.15)
    : chartMax;
  const maxBarH = H * 0.42;
  const barW = Math.min(180 * s, (mapW * 0.7) / Math.max(1, records.length) - 40 * s);

  return (
    <AbsoluteFill style={{backgroundColor: DOCUMENTARY.palette.paper, direction: 'rtl', overflow: 'hidden'}}>
      {/* الركن العلوي محفوظ للعنوان */}
      <div
        style={{
          position: 'absolute',
          right: margin,
          top: H * 0.06,
          left: margin,
          opacity: questionIn,
          transform: `translateY(${(1 - questionIn) * 18 * s}px)`,
        }}
      >
        <div
          style={{
            fontFamily: DOCUMENTARY.type.display,
            fontSize: DOCUMENTARY.type.question * s,
            fontWeight: 700,
            color: DOCUMENTARY.palette.ink,
            lineHeight: 1.25,
          }}
        >
          {content.question}
        </div>
        <div style={{height: 3 * s, width: 180 * s * questionIn, background: DOCUMENTARY.palette.brick, marginTop: 16 * s}} />
      </div>

      {/* الخريطة */}
      <div style={{position: 'absolute', left: margin, top: mapTop, width: mapW, height: mapH, opacity: mapFade}}>
        <AbsoluteFill style={{opacity: mapDim}}>
          <LandShape
            w={mapW}
            h={mapH}
            color={DOCUMENTARY.palette.land}
            edge={DOCUMENTARY.palette.landEdge}
            sea={DOCUMENTARY.palette.sea}
            ink={DOCUMENTARY.palette.ink}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              border: `${1.5 * s}px solid ${DOCUMENTARY.palette.faint}`,
              borderRadius: 6 * s,
            }}
          />
        </AbsoluteFill>

        {records.map((record, index) => {
          const cx = record.x * mapW;
          const cy = record.y * mapH;
          const r = radiusOf(record.value, maxRadius * s, effectiveChartMax);
          const marker = markersIn(index);
          const isTop = record.id === top.id;
          return (
            <div key={record.id}>
              {/* علامة مكان متساوية أولًا */}
              <div
                style={{
                  position: 'absolute',
                  left: cx - 11 * s,
                  top: cy - 11 * s,
                  width: 22 * s,
                  height: 22 * s,
                  borderRadius: 999,
                  border: `${3 * s}px solid ${DOCUMENTARY.palette.ink}`,
                  background: DOCUMENTARY.palette.paper,
                  transform: `scale(${marker * (1 - bubbleT)})`,
                  opacity: 1 - bubbleT,
                }}
              />
              {/* الفقاعة المتناسبة مع العدد */}
              <div
                style={{
                  position: 'absolute',
                  left: cx - r,
                  top: cy - r,
                  width: r * 2,
                  height: r * 2,
                  borderRadius: 999,
                  background: isTop ? DOCUMENTARY.palette.brick : DOCUMENTARY.palette.ink,
                  opacity: 0.9 * bubbleT,
                  transform: `scale(${bubbleT})`,
                  boxShadow: isTop ? `0 0 0 ${10 * s * bubbleT}px rgba(173,70,47,0.16)` : 'none',
                }}
              />
              {/* الأرقام بجوار الدوائر على أرضية مقروءة */}
              <div
                style={{
                  position: 'absolute',
                  left: Math.min(mapW - 190 * s, cx + r * 0.75),
                  top: cy + r * 0.55,
                  padding: `${10 * s}px ${18 * s}px`,
                  borderRadius: 6 * s,
                  background: DOCUMENTARY.palette.paper,
                  border: `${2 * s}px solid ${isTop ? DOCUMENTARY.palette.brick : DOCUMENTARY.palette.ink}`,
                  boxShadow: `0 ${6 * s}px ${18 * s}px rgba(27,48,46,0.18)`,
                  fontFamily: DOCUMENTARY.type.display,
                  fontSize: DOCUMENTARY.type.label * 1.25 * s,
                  fontWeight: 700,
                  color: isTop ? DOCUMENTARY.palette.brick : DOCUMENTARY.palette.ink,
                  whiteSpace: 'nowrap',
                  opacity: labelsIn,
                  transform: `translateY(${(1 - labelsIn) * 10 * s}px)`,
                }}
              >
                {showValues ? `${record.name} ${record.value}` : record.name}
              </div>
            </div>
          );
        })}
      </div>

      {/* نافذة الشرح المستقلة: نفس المقياس، سهم قطر داخل كل دائرة */}
      {compareOut < 1 ? (
        <div
          style={{
            position: 'absolute',
            left: W * 0.5 - (mapW * 0.42),
            top: mapTop + mapH * 0.08,
            width: mapW * 0.84,
            height: mapH * 0.9,
            background: DOCUMENTARY.palette.paper,
            border: `${2 * s}px solid ${DOCUMENTARY.palette.ink}`,
            borderRadius: 10 * s,
            boxShadow: `0 ${24 * s}px ${60 * s}px rgba(27,48,46,0.22)`,
            opacity: compareIn * (1 - compareOut),
            transform: `scale(${0.96 + 0.04 * compareIn}) translateY(${compareOut * -30 * s}px)`,
            padding: 40 * s,
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-around',
            direction: 'rtl',
          }}
        >
          {[top, bottom].map((record) => {
            const scale = 2.2;
            const r = radiusOf(record.value, maxRadius * s, effectiveChartMax) * scale;
            return (
              <div key={`cmp-${record.id}`} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 * s}}>
                <div style={{position: 'relative', width: r * 2, height: r * 2}}>
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 999,
                      background: record.id === top.id ? DOCUMENTARY.palette.brick : DOCUMENTARY.palette.ink,
                      opacity: 0.9,
                    }}
                  />
                  <svg width={r * 2} height={r * 2} style={{position: 'absolute', inset: 0}}>
                    <line x1={0} y1={r} x2={r * 2} y2={r} stroke={DOCUMENTARY.palette.paper} strokeWidth={2.5 * s} />
                    <circle cx={2} cy={r} r={4 * s} fill={DOCUMENTARY.palette.paper} />
                    <circle cx={r * 2 - 2} cy={r} r={4 * s} fill={DOCUMENTARY.palette.paper} />
                  </svg>
                </div>
                <div
                  style={{
                    fontFamily: DOCUMENTARY.type.display,
                    fontSize: DOCUMENTARY.type.label * s,
                    fontWeight: 700,
                    color: DOCUMENTARY.palette.ink,
                  }}
                >
                  {`${record.name} ${record.value}`}
                </div>
              </div>
            );
          })}
          <div
            style={{
              position: 'absolute',
              left: 40 * s,
              bottom: 34 * s,
              display: 'flex',
              gap: 26 * s,
              fontFamily: DOCUMENTARY.type.display,
              fontSize: DOCUMENTARY.type.label * s,
              fontWeight: 700,
              color: DOCUMENTARY.palette.brick,
            }}
          >
            <span>{content.diameterLabel}</span>
            <span>{content.areaLabel}</span>
          </div>
          <div
            style={{
              position: 'absolute',
              right: 40 * s,
              top: 30 * s,
              fontFamily: DOCUMENTARY.type.display,
              fontSize: DOCUMENTARY.type.small * s,
              color: DOCUMENTARY.palette.muted,
            }}
          >
            {content.keyLabel}
          </div>
        </div>
      ) : null}

      {/* من خريطة إلى رسم: نفس الأسماء والألوان والقيم */}
      {barsIn > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: margin,
            top: mapTop,
            width: mapW,
            height: mapH,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            gap: 70 * s,
            opacity: barsIn,
          }}
        >
          {records.map((record) => {
            const height = (record.value / Math.max(1, effectiveChartMax)) * maxBarH * barRise;
            const isTop = record.id === top.id;
            return (
              <div key={`bar-${record.id}`} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 * s}}>
                <div
                  style={{
                    fontFamily: DOCUMENTARY.type.display,
                    fontSize: DOCUMENTARY.type.label * s,
                    fontWeight: 700,
                    color: isTop ? DOCUMENTARY.palette.brick : DOCUMENTARY.palette.ink,
                    opacity: barRise,
                  }}
                >
                  {record.value}
                </div>
                <div
                  style={{
                    width: barW,
                    height,
                    background: isTop ? DOCUMENTARY.palette.brick : DOCUMENTARY.palette.ink,
                    borderRadius: `${4 * s}px ${4 * s}px 0 0`,
                  }}
                />
                <div
                  style={{
                    fontFamily: DOCUMENTARY.type.display,
                    fontSize: DOCUMENTARY.type.label * s,
                    fontWeight: 500,
                    color: DOCUMENTARY.palette.ink,
                  }}
                >
                  {record.name}
                </div>
              </div>
            );
          })}
          {/* خط الصفر */}
          <div
            style={{
              position: 'absolute',
              bottom: 54 * s,
              left: 0,
              right: 0,
              height: 2 * s,
              background: DOCUMENTARY.palette.ink,
              opacity: barRise,
            }}
          />
        </div>
      ) : null}

      {/* الاستنتاج الواحد */}
      {content.conclusion ? (
      <div
        style={{
          position: 'absolute',
          right: margin,
          top: stripY - 150 * s,
          opacity: conclusionIn,
          transform: `translateY(${(1 - conclusionIn) * 24 * s}px)`,
        }}
      >
        <div
          style={{
            fontFamily: DOCUMENTARY.type.display,
            fontSize: DOCUMENTARY.type.conclusion * s,
            fontWeight: 700,
            color: DOCUMENTARY.palette.brick,
          }}
        >
          {content.conclusion}
        </div>
      </div>
      ) : null}

      {/* الشريط السفلي: المصدر والمفتاح والوحدة */}
      <div
        style={{
          position: 'absolute',
          left: margin,
          right: margin,
          top: stripY,
          borderTop: `${1.5 * s}px solid ${DOCUMENTARY.palette.faint}`,
          paddingTop: 16 * s,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 24 * s,
        }}
      >
        <div
          style={{
            fontFamily: DOCUMENTARY.type.display,
            fontSize: DOCUMENTARY.type.small * s,
            color: DOCUMENTARY.palette.muted,
            whiteSpace: 'normal',
          }}
        >
          {content.source}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12 * s,
            opacity: keyIn,
            fontFamily: DOCUMENTARY.type.display,
            fontSize: DOCUMENTARY.type.small * s,
            fontWeight: 600,
            color: DOCUMENTARY.palette.ink,
            whiteSpace: 'normal',
          }}
        >
          <span
            style={{
              width: 22 * s,
              height: 22 * s,
              borderRadius: 999,
              border: `${2 * s}px solid ${DOCUMENTARY.palette.ink}`,
            }}
          />
          {content.keyLabel}
        </div>
        <div
          style={{
            fontFamily: DOCUMENTARY.type.display,
            fontSize: DOCUMENTARY.type.small * s,
            color: DOCUMENTARY.palette.brick,
            whiteSpace: 'normal',
          }}
        >
          {[content.disclaimer, content.unit].filter(Boolean).join(' • ')}
        </div>
      </div>
    </AbsoluteFill>
  );
};
