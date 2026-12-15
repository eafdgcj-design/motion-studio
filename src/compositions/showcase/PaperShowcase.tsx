import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ensureFonts} from '../fonts';
import {PAPER, paperFrame, type PaperFormat} from './paper.config';
import {GrainDefs, PaperPiece, PrintedArrow, Tape, tearPeelPath, tearRemainderPath, tearLinePoints, tornRectPath} from './paperArt';
import type {Scene} from '../../schema/project';
import {paperFromScene} from './sceneMap';

ensureFonts();

export type PaperShowcaseProps = {
  format?: PaperFormat;
  /** مشهد المستخدم: العنوان على الشريط المطبوع، والنقاط قصاصات. */
  scene?: Scene;
  /** مدة المشهد بالثواني: بتضغط خط البيتات على المدة دي. */
  durationSeconds?: number;
  /** EdgeRoughness: how violent the torn edges are. */
  edgeRoughness?: number;
  /** PaperLift: how high a corner lifts, and how far its shadow runs. */
  paperLift?: number;
  /** HoldFrames: stop-motion rhythm — the paper pose holds this many frames. */
  holdFrames?: number;
  showStyleName?: boolean;
};

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const SOFT = Easing.bezier(0.4, 0, 0.2, 1);

type Shadow = {dx: number; dy: number; blur: number; alpha: number};

/** Light from the top-left: a lifted corner pushes its shadow down-right and softens it. */
const shadowFor = (lift: number): Shadow => ({
  dx: 14 + lift * 96,
  dy: 16 + lift * 118,
  blur: 8 + lift * 52,
  alpha: 0.46 - lift * 0.16,
});

type Layout = {
  mic: {x: number; y: number; rotate: number; scale: number};
  title: {x: number; y: number; w: number; h: number; rotate: number};
  coral: {x: number; y: number; w: number; h: number; rotate: number};
  arrow: {x: number; y: number; size: number};
  scrap: {x: number; y: number; w: number; h: number};
  strip: {x: number; y: number; w: number; h: number; vertical: boolean};
};

const layoutFor = (width: number, height: number, format: PaperFormat): Layout => {
  if (format === 'landscape') {
    return {
      mic: {x: width * 0.13, y: height * 0.09, rotate: -6, scale: 1.25},
      title: {x: width * 0.42, y: height * 0.63, w: width * 0.5, h: height * 0.2, rotate: 1.4},
      coral: {x: width * 0.39, y: height * 0.6, w: width * 0.56, h: height * 0.26, rotate: -2.2},
      arrow: {x: width * 0.74, y: height * 0.42, size: 150},
      scrap: {x: width * 0.07, y: height * 0.78, w: 190, h: 190},
      strip: {x: width - 108, y: 0, w: 108, h: height, vertical: true},
    };
  }
  return {
    mic: {x: width * 0.18, y: height * 0.1, rotate: -5, scale: 1.15},
    title: {x: width * 0.08, y: height * 0.63, w: width * 0.84, h: height * 0.14, rotate: 1.2},
    coral: {x: width * 0.05, y: height * 0.61, w: width * 0.9, h: height * 0.18, rotate: -2},
    arrow: {x: width * 0.58, y: height * 0.44, size: 160},
    scrap: {x: width * 0.07, y: height * 0.82, w: 180, h: 180},
    strip: {x: 0, y: height - 116, w: width, h: 116, vertical: false},
  };
};

/** The hero: a microphone built from three clear paper cutouts, taped at the top. */
const MicrophoneCutouts: React.FC<{roughness: number; seedBase: number}> = ({roughness, seedBase}) => (
  <div style={{position: 'absolute', inset: 0}}>
    {/* القصاصة ١: الشبكة */}
    <PaperPiece
      width={300}
      height={250}
      seed={seedBase + 11}
      roughness={roughness}
      fill={PAPER.palette.sheet}
      shadow={{dx: 10, dy: 14, blur: 18, alpha: 0.24}}
    >
      <svg width={300} height={250} viewBox="0 0 300 250">
        <rect x="62" y="26" width="176" height="196" rx="88" fill={PAPER.palette.ink} />
        {Array.from({length: 9}).map((_, index) => (
          <line
            key={`h-${index}`}
            x1="74"
            x2="226"
            y1={52 + index * 21}
            y2={52 + index * 21}
            stroke={PAPER.palette.sheet}
            strokeWidth="2.6"
            opacity="0.55"
          />
        ))}
        {Array.from({length: 7}).map((_, index) => (
          <line
            key={`v-${index}`}
            y1="38"
            y2="210"
            x1={84 + index * 22}
            x2={84 + index * 22}
            stroke={PAPER.palette.sheet}
            strokeWidth="2"
            opacity="0.32"
          />
        ))}
      </svg>
    </PaperPiece>

    {/* القصاصة ٢: الجسم */}
    <PaperPiece
      width={230}
      height={230}
      seed={seedBase + 12}
      roughness={roughness}
      fill={PAPER.palette.sheet}
      shadow={{dx: 12, dy: 16, blur: 20, alpha: 0.26}}
      style={{left: 36, top: 232}}
    >
      <svg width={230} height={230} viewBox="0 0 230 230">
        <rect x="58" y="6" width="114" height="216" rx="26" fill={PAPER.palette.ink} />
        <rect x="88" y="52" width="54" height="7" rx="3.5" fill={PAPER.palette.coral} />
        <rect x="88" y="78" width="54" height="7" rx="3.5" fill={PAPER.palette.sheet} opacity="0.7" />
      </svg>
    </PaperPiece>

    {/* القصاصة ٣: القاعدة */}
    <PaperPiece
      width={320}
      height={130}
      seed={seedBase + 13}
      roughness={roughness}
      fill={PAPER.palette.sheet}
      shadow={{dx: 14, dy: 18, blur: 22, alpha: 0.28}}
      style={{left: -8, top: 448}}
    >
      <svg width={320} height={130} viewBox="0 0 320 130">
        <path d="M160 4 L214 46 L106 46 Z" fill={PAPER.palette.ink} />
        <rect x="42" y="58" width="236" height="26" rx="13" fill={PAPER.palette.ink} />
        <rect x="96" y="94" width="128" height="12" rx="6" fill={PAPER.palette.coral} opacity="0.85" />
      </svg>
    </PaperPiece>
  </div>
);

export const PaperShowcase: React.FC<PaperShowcaseProps> = ({
  format = 'landscape',
  scene,
  durationSeconds,
  edgeRoughness = PAPER.controls.edgeRoughness,
  paperLift = PAPER.controls.paperLift,
  holdFrames = PAPER.controls.holdFrames,
  showStyleName = true,
}) => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const layout = layoutFor(width, height, format);
  const s = format === 'landscape' ? width / 1920 : width / 1080;

  const copy = scene
    ? paperFromScene(scene)
    : {title: PAPER.copy.title, caption: '', items: [] as string[]};
  const timeScale = durationSeconds ? Math.max(0.15, durationSeconds / PAPER.durationSeconds) : 1;
  const at = (seconds: number): number => paperFrame(seconds * timeScale, fps);
  const hold = Math.max(1, Math.round(holdFrames));
  // إيقاع القص واللصق: وضعية الورق تثبت كل HoldFrames إطار.
  const motion = Math.floor(frame / hold) * hold;

  const dropStart = at(PAPER.beats.drop.start);
  const dropLand = at(1.45);
  const pullStart = at(PAPER.beats.pull.start);
  const liftStart = at(PAPER.beats.lift.start);
  const tearStart = at(scene ? 6.2 : PAPER.beats.tear.start);
  const tearEnd = at(scene ? 10.2 : 14.6);
  const settleStart = at(scene ? 11.2 : PAPER.beats.settle.start);

  // هبوط الميكروفون: يرتفع عن الطاولة، يقع، ثم اهتزاز قصير ويستقر.
  const fall = interpolate(motion, [dropStart, dropLand], [1, 0], {...CLAMP, easing: Easing.in(Easing.cubic)});
  const shake = interpolate(motion, [dropLand, dropLand + 14], [1, 0], CLAMP);
  const shakeOffset = Math.sin((motion - dropLand) * 1.9) * 7 * shake;
  const micLiftDrop = fall;

  // سحب كل طبقة بضعة سنتيمترات ثم إعادتها فوق بعضها بالترتيب.
  const pull = interpolate(motion, [pullStart, pullStart + 42], [0, 1], {...CLAMP, easing: SOFT}) *
    interpolate(motion, [pullStart + 90, pullStart + 116], [1, 0], {...CLAMP, easing: SOFT});

  // رفع الطرف السفلي حول نقطة تثبيت الشريط، والثبات لحظة على كلمة «ظله».
  const liftRise = interpolate(motion, [liftStart, liftStart + 44], [0, 1], {...CLAMP, easing: SOFT});
  const liftFall = interpolate(motion, [at(9.8), at(10.4)], [0, 1], {...CLAMP, easing: SOFT});
  const liftAmount = Math.max(micLiftDrop, liftRise * (1 - liftFall) * paperLift);

  // التمزق من اليمين إلى اليسار: العنوان كان موجودًا تحت القناع من الأول.
  const tear = interpolate(motion, [tearStart, tearEnd], [0, 1], {...CLAMP, easing: Easing.bezier(0.5, 0, 0.35, 1)});
  const cut = layout.coral.w * (1 - tear);

  const scrapFall = interpolate(motion, [settleStart + 4, settleStart + 26], [0, 1], {...CLAMP, easing: Easing.bounce});
  const stripOpacity = interpolate(frame, [at(scene ? 11.6 : 15.4), at(scene ? 12.4 : 16.4)], [0, 1], CLAMP);
  const arrowOpacity = interpolate(frame, [at(3.3), at(3.9), at(6.4), at(6.9)], [0, 1, 1, 0], CLAMP);
  const arrowTrack = interpolate(frame, [at(3.9), at(5.0), at(5.8)], [0, 1, 2], CLAMP);

  const micShadow = shadowFor(liftAmount);
  const titleShadow: Shadow = {dx: 6, dy: 11, blur: 15, alpha: 0.16};
  const coralLift = tear * 0.9;
  const coralShadow = shadowFor(coralLift);

  const strip = layout.strip;

  return (
    <AbsoluteFill style={{backgroundColor: PAPER.palette.table, overflow: 'hidden'}}>
      <GrainDefs />

      {/* سطح الطاولة: كريمي، الضوء من أعلى اليسار، حبيبات ورق. */}
      <AbsoluteFill style={{background: `radial-gradient(circle at 16% 10%, #FBF2DC 0%, ${PAPER.palette.table} 46%, #E3D0AC 100%)`}} />
      <AbsoluteFill style={{background: 'radial-gradient(circle at 86% 94%, rgba(23,47,66,0.22), transparent 58%)'}} />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'radial-gradient(rgba(23,47,66,0.09) 0.9px, transparent 1.1px), repeating-linear-gradient(91deg, rgba(255,255,255,0.22) 0 1px, transparent 1px 7px)',
          backgroundSize: '3px 3px, auto',
          opacity: 0.5,
          pointerEvents: 'none',
        }}
      />

      {/* شريط العنوان المطبوع، مخفي تحت الورقة المرجانية من أول المشهد. */}
      <div
        style={{
          position: 'absolute',
          left: layout.title.x,
          top: layout.title.y,
          width: layout.title.w,
          height: layout.title.h,
          transform: `rotate(${layout.title.rotate}deg) translate(${pull * 26}px, ${pull * 46}px)`,
        }}
      >
        <PaperPiece
          width={layout.title.w}
          height={layout.title.h}
          seed={401}
          roughness={edgeRoughness * 0.8}
          fill={PAPER.palette.sheet}
          shadow={titleShadow}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              direction: 'rtl',
              textAlign: 'center',
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              fontWeight: 700,
              fontSize: Math.round(
                Math.max(
                  18,
                  Math.min(
                    layout.title.h * 0.42,
                    (layout.title.w * 0.86) / (Math.max(6, [...copy.title].length) * 0.5),
                  ),
                ),
              ),
              color: PAPER.palette.ink,
              letterSpacing: '-0.01em',
              paddingInline: layout.title.w * 0.05,
              lineHeight: 1.18,
              whiteSpace: 'normal',
              wordBreak: 'break-word',
              overflowWrap: 'anywhere',
            }}
          >
            {copy.title}
          </div>
        </PaperPiece>
      </div>

      {/* الورقة المرجانية الأمامية: تُرفع وتتمزق من اليمين لليسار. */}
      {tear < 0.995 ? (
        <div
          style={{
            position: 'absolute',
            left: layout.coral.x,
            top: layout.coral.y,
            width: layout.coral.w,
            height: layout.coral.h,
            transform: `rotate(${layout.coral.rotate}deg) translate(${pull * 84}px, ${pull * 30}px)`,
            filter: `drop-shadow(${coralShadow.dx}px ${coralShadow.dy}px ${coralShadow.blur}px rgba(23,47,66,${coralShadow.alpha}))`,
          }}
        >
          <svg width={layout.coral.w} height={layout.coral.h} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
            <defs>
              <clipPath id="coral-remainder">
                <path d={tearRemainderPath(layout.coral.w, layout.coral.h, cut, 771, edgeRoughness)} />
              </clipPath>
            </defs>
            <path d={tearRemainderPath(layout.coral.w, layout.coral.h, cut, 771, edgeRoughness)} fill={PAPER.palette.coral} />
            <g clipPath="url(#coral-remainder)">
              <rect width={layout.coral.w} height={layout.coral.h} fill="rgba(255,255,255,0.10)" />
            </g>
            {tear > 0.002 ? (
              <polyline
                points={tearLinePoints(layout.coral.w, layout.coral.h, cut, 771, edgeRoughness)
                  .map((point) => `${point.x},${point.y}`)
                  .join(' ')}
                fill="none"
                stroke={PAPER.palette.fiber}
                strokeWidth={9}
                strokeLinecap="round"
                opacity={0.85}
              />
            ) : null}
          </svg>
        </div>
      ) : null}

      {/* القطعة الممزوقة وهي بتتسحب بعيد. */}
      {tear > 0.002 && tear < 0.99 ? (
        <div
          style={{
            position: 'absolute',
            left: layout.coral.x,
            top: layout.coral.y,
            width: layout.coral.w,
            height: layout.coral.h,
            transformOrigin: `${cut}px 50%`,
            transform: `rotate(${layout.coral.rotate - tear * 16}deg) translate(${pull * 84 + tear * 40}px, ${pull * 30 - tear * 130}px)`,
            opacity: interpolate(tear, [0.7, 0.98], [1, 0], CLAMP),
            filter: `drop-shadow(${14 + tear * 90}px ${16 + tear * 100}px ${10 + tear * 46}px rgba(23,47,66,${0.4 - tear * 0.2}))`,
          }}
        >
          <svg width={layout.coral.w} height={layout.coral.h} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
            <path d={tearPeelPath(layout.coral.w, layout.coral.h, cut, 771, edgeRoughness)} fill={PAPER.palette.coral} />
            <polyline
              points={tearLinePoints(layout.coral.w, layout.coral.h, cut, 771, edgeRoughness)
                .map((point) => `${point.x},${point.y}`)
                .join(' ')}
              fill="none"
              stroke={PAPER.palette.fiber}
              strokeWidth={9}
              strokeLinecap="round"
              opacity={0.85}
            />
          </svg>
        </div>
      ) : null}

      {/* الميكروفون: ثلاث قصاصات فوق بعضها، مثبتة بشريط لاصق من أعلى. */}
      <div
        style={{
          position: 'absolute',
          left: layout.mic.x,
          top: layout.mic.y,
          width: 320,
          height: 600,
          transformOrigin: '50% 0%',
          scale: layout.mic.scale,
          transform: `translate(${pull * -64}px, ${fall * -520 + shakeOffset + pull * -44}px) rotate(${layout.mic.rotate + shake * 2.2}deg) perspective(1600px) rotateX(${-liftAmount * 26}deg)`,
          filter: `drop-shadow(${micShadow.dx}px ${micShadow.dy}px ${micShadow.blur}px rgba(23,47,66,${micShadow.alpha}))`,
        }}
      >
        {scene ? (
          <PaperPiece
            width={320}
            height={420}
            seed={911}
            roughness={edgeRoughness}
            fill={PAPER.palette.sheet}
            shadow={{dx: 12, dy: 16, blur: 20, alpha: 0.26}}
          >
            <div
              style={{
                position: 'absolute',
                inset: 0,
                padding: 26 * s,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                direction: 'rtl',
                fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                fontWeight: 600,
                fontSize: 34 * s,
                lineHeight: 1.45,
                color: PAPER.palette.ink,
                textAlign: 'center',
              }}
            >
              {copy.caption}
            </div>
          </PaperPiece>
        ) : (
          <MicrophoneCutouts roughness={edgeRoughness} seedBase={900} />
        )}
        <Tape width={170} height={62} rotate={-9} style={{left: 76, top: -18}} />
      </div>

      {/* السهم المطبوع يتبع الطبقة اللي الفويس بيتكلم عنها. */}
      <div
        style={{
          position: 'absolute',
          left: layout.arrow.x + arrowTrack * 40,
          top: layout.arrow.y - arrowTrack * 60,
          opacity: arrowOpacity,
          transform: `rotate(${-12 + arrowTrack * 16}deg)`,
        }}
      >
        <PrintedArrow size={layout.arrow.size} opacity={0.92} />
      </div>

      {/* قصاصة صغيرة تقع على طرف الكادر وتستقر. */}
      <div
        style={{
          position: 'absolute',
          left: layout.scrap.x,
          top: layout.scrap.y - (1 - scrapFall) * 1500,
          opacity: frame < settleStart ? 0 : 1,
          width: layout.scrap.w,
          height: layout.scrap.h,
          transform: `rotate(${-18 + scrapFall * 26}deg)`,
          filter: `drop-shadow(${10 + (1 - scrapFall) * 60}px ${12 + (1 - scrapFall) * 80}px ${14 + (1 - scrapFall) * 40}px rgba(23,47,66,${0.3 - (1 - scrapFall) * 0.1}))`,
        }}
      >
        <svg width={layout.scrap.w} height={layout.scrap.h} style={{position: 'absolute', inset: 0}}>
          <path d={tornRectPath(layout.scrap.w, layout.scrap.h, 1337, edgeRoughness)} fill={PAPER.palette.coral} />
        </svg>
        <svg width={layout.scrap.w} height={layout.scrap.h} style={{position: 'absolute', inset: 0}}>
          <path d={tornRectPath(layout.scrap.w, layout.scrap.h, 1337, edgeRoughness)} fill="none" stroke={PAPER.palette.ink} strokeWidth={3} opacity={0.35} />
        </svg>
      </div>

      {/* نقاط المشهد: قصاصات صغيرة بتقع على الطاولة واحدة ورا التانية. */}
      {scene
        ? copy.items.map((item, index) => (
            <div
              key={`${item}-${index}`}
              style={{
                position: 'absolute',
                left: layout.scrap.x + index * (layout.scrap.w + 26),
                top: layout.scrap.y - 40 - (1 - scrapFall) * (1500 + index * 140),
                opacity: frame < settleStart ? 0 : 1,
                width: layout.scrap.w,
                height: layout.scrap.h,
                transform: `rotate(${-12 + scrapFall * (18 + index * 5)}deg)`,
                filter: `drop-shadow(${10 + (1 - scrapFall) * 60}px ${12 + (1 - scrapFall) * 80}px ${14 + (1 - scrapFall) * 40}px rgba(23,47,66,0.28))`,
              }}
            >
              <PaperPiece
                width={layout.scrap.w}
                height={layout.scrap.h}
                seed={1500 + index}
                roughness={edgeRoughness}
                fill={PAPER.palette.sheet}
                shadow={{dx: 10, dy: 14, blur: 18, alpha: 0.24}}
              >
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 12 * s,
                    direction: 'rtl',
                    fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                    fontWeight: 700,
                    fontSize: 26 * s,
                    lineHeight: 1.3,
                    color: PAPER.palette.ink,
                    textAlign: 'center',
                  }}
                >
                  {item}
                </div>
              </PaperPiece>
            </div>
          ))
        : null}

      {/* اسم الاستايل على شريط جانبي نظيف. */}
      {showStyleName ? (
        <div
          style={{
            position: 'absolute',
            left: strip.x,
            top: strip.y,
            width: strip.w,
            height: strip.h,
            background: 'linear-gradient(180deg, #F6EAD2, #EBDCBC)',
            boxShadow: '0 0 40px rgba(23,47,66,0.18)',
            opacity: stripOpacity,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: strip.vertical ? 'column' : 'row',
            gap: strip.vertical ? 18 : 14,
          }}
        >
          <span
            style={{
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              fontWeight: 600,
              fontSize: 26 * s,
              color: PAPER.palette.caption,
              direction: 'rtl',
            }}
          >
            {PAPER.copy.styleNameAr}
          </span>
          <span
            dir="ltr"
            style={{
              fontFamily: "'IBM Plex Sans Arabic', sans-serif",
              fontWeight: 700,
              fontSize: 26 * s,
              letterSpacing: '0.14em',
              color: PAPER.palette.ink,
              textTransform: 'uppercase',
            }}
          >
            {PAPER.copy.styleName}
          </span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
