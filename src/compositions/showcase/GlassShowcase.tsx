import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ensureFonts} from '../fonts';
import {GLASS, defaultGlassContent, type GlassContent, type GlassFormat} from './glass.config';
import type {Scene} from '../../schema/project';
import {glassFromScene} from './sceneMap';

ensureFonts();

export type GlassShowcaseProps = {
  format?: GlassFormat;
  content?: GlassContent;
  /** مشهد المستخدم: العنوان على الطبقة الأمامية، والنقاط هي التسميات. */
  scene?: Scene;
  /** مدة المشهد بالثواني: بتضغط خط البيتات على المدة دي. */
  durationSeconds?: number;
  /** اسم النمط على الكادر — بيتشال في فيديو المستخدم. */
  showStyleName?: boolean;
  /** ExplodeDistance: مسافة التفكيك (1 = 0.55 للوسط و1.65 للغطاء). */
  explodeDistance?: number;
  /** Roughness: حدة اللمعة — أعلى = لمعة أوسع وأنعم. */
  roughness?: number;
  /** LightSweep: موضع اللمعة على الحافة (0–1). */
  lightSweep?: number;
};

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const SOFT = Easing.bezier(0.33, 0, 0.16, 1);
const COS30 = Math.cos(Math.PI / 6);
const SIN30 = Math.sin(Math.PI / 6);

type P = {X: number; Y: number};
/** إسقاط إيزومتريك متسق: نفس المحور لكل القطع. */
const project = (x: number, y: number, z: number): P => ({X: (x - y) * COS30, Y: (x + y) * SIN30 - z});
const poly = (points: P[]): string => points.map((p) => `${p.X.toFixed(2)},${p.Y.toFixed(2)}`).join(' ');

const slabFaces = (halfW: number, halfD: number, z0: number, z1: number, scale: number) => {
  const scaled = (x: number, y: number, z: number) => {
    const point = project(x, y, z);
    return {X: point.X * scale, Y: point.Y * scale};
  };
  const top = [
    scaled(-halfW, -halfD, z1),
    scaled(halfW, -halfD, z1),
    scaled(halfW, halfD, z1),
    scaled(-halfW, halfD, z1),
  ];
  const right = [
    scaled(halfW, -halfD, z0),
    scaled(halfW, halfD, z0),
    scaled(halfW, halfD, z1),
    scaled(halfW, -halfD, z1),
  ];
  const left = [
    scaled(-halfW, halfD, z0),
    scaled(halfW, halfD, z0),
    scaled(halfW, halfD, z1),
    scaled(-halfW, halfD, z1),
  ];
  return {top, right, left};
};

export const GlassShowcase: React.FC<GlassShowcaseProps> = ({
  format = 'landscape',
  content: contentProp = defaultGlassContent,
  scene,
  durationSeconds,
  showStyleName = true,
  explodeDistance = GLASS.controls.explodeDistance,
  roughness = GLASS.controls.roughness,
  lightSweep = GLASS.controls.lightSweep,
}) => {
  const frame = useCurrentFrame();
  const {width: W, height: H, fps} = useVideoConfig();
  const s = format === 'landscape' ? W / 1920 : W / 1080;
  const content = scene ? glassFromScene(scene) : contentProp;
  const timeScale = durationSeconds ? Math.max(0.15, durationSeconds / GLASS.durationSeconds) : 1;
  const at = (seconds: number): number => Math.round(seconds * timeScale * fps);

  const {width, depth, capThickness, baseThickness, coreThickness} = GLASS.geometry;
  const halfW = width / 2;
  const halfD = depth / 2;
  const baseTop = baseThickness;
  const coreBottom = baseTop + 0.03;
  const coreTop = coreBottom + coreThickness;
  const capBottom = coreTop + 0.03;
  const capTop = capBottom + capThickness;

  const zoom = interpolate(frame, [at(3), at(6), at(6.2), at(7)], [1, 1.12, 1.12, 1], {...CLAMP, easing: SOFT});
  const explode = interpolate(frame, [at(6.4), at(8.6)], [0, 1], {...CLAMP, easing: SOFT}) *
    (1 - interpolate(frame, [at(14.2), at(16.2)], [0, 1], {...CLAMP, easing: SOFT}));
  const coreLift = 0.55 * explodeDistance * explode;
  const capLift = 1.65 * explodeDistance * explode;

  const sweep = interpolate(frame, [0, at(2.6)], [0, 1], CLAMP);
  const highlightOpacity = interpolate(frame, [0, 10, at(2.2), at(2.8)], [0, 0.95, 0.95, 0.25], CLAMP) *
    interpolate(frame, [at(14.2), at(16.4)], [1, 0.22], CLAMP);

  const edgeIntro = interpolate(frame, [at(3.2), at(3.9)], [0, 1], {...CLAMP, easing: SOFT});
  const edgeOut = interpolate(frame, [at(5.8), at(6.3)], [1, 0], CLAMP);
  const labelsIn = interpolate(frame, [at(scene ? 8.6 : 11.2), at(scene ? 9.4 : 11.9)], [0, 1], {...CLAMP, easing: SOFT});
  const labelsOut = interpolate(frame, [at(scene ? 14.6 : 13.8), at(scene ? 15.2 : 14.2)], [1, 0], CLAMP);

  const scale = Math.min((W * 0.34) / 2.08, (H * 0.44) / 2.4) * zoom;
  /** نفس الإسقاط لكن بمقياس البكسل، عشان سماكات الخطوط تفضل ثابتة. */
  const P = (x: number, y: number, z: number): P => {
    const point = project(x, y, z);
    return {X: point.X * scale, Y: point.Y * scale};
  };
  const originX = format === 'landscape' ? W * 0.42 : W * 0.5;
  const originY = H * (format === 'landscape' ? 0.7 : 0.62);

  const shadowEllipse = (lift: number, w: number, d: number): {rx: number; ry: number; dy: number; opacity: number} => ({
    rx: w * scale * 1.05,
    ry: d * scale * 0.62,
    dy: 6 * s + lift * 26 * s,
    opacity: 0.42 - lift * 0.18,
  });

  const base = slabFaces(halfW, halfD, 0, baseTop, scale);
  const core = slabFaces(halfW, halfD, coreBottom + coreLift, coreTop + coreLift, scale);
  const cap = slabFaces(halfW, halfD, capBottom + capLift, capTop + capLift, scale);

  const glowInset = 0.62;
  const coreGlowTop = [
    P(-glowInset, -glowInset, coreTop + coreLift + 0.001),
    P(glowInset, -glowInset, coreTop + coreLift + 0.001),
    P(glowInset, glowInset, coreTop + coreLift + 0.001),
    P(-glowInset, glowInset, coreTop + coreLift + 0.001),
  ];

  // لمعة مقصوصة داخل الوجه: عرضها ونعومتها تتبعان الخشونة.
  const bandWidth = 0.9 + roughness * 1.6;
  const bandCenter = -halfW - 0.6 + sweep * (width + 1.2) + lightSweep * 0.8;
  const band = [
    P(bandCenter - bandWidth / 2, -halfD, capTop + capLift + 0.001),
    P(bandCenter + bandWidth / 2, -halfD, capTop + capLift + 0.001),
    P(bandCenter + bandWidth / 2, halfD, capTop + capLift + 0.001),
    P(bandCenter - bandWidth / 2, halfD, capTop + capLift + 0.001),
  ];

  const labels = [
    {text: content.capLabel, z: capTop + capLift, target: P(halfW, 0, capTop + capLift)},
    {text: content.coreLabel, z: coreTop + coreLift, target: P(halfW, 0, coreTop + coreLift)},
    {text: content.baseLabel, z: baseTop, target: P(halfW, 0, baseTop)},
  ];
  const labelX = format === 'landscape' ? W * 0.78 : W * 0.64;

  return (
    <AbsoluteFill style={{backgroundColor: GLASS.palette.night, overflow: 'hidden', direction: 'rtl'}}>
      {/* خلفية ليلية بتدرج على الأرضية: عمق بدل الفراغ */}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, #211E3C 0%, #19172D 46%, #0E0C1C 100%)'}} />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 60% 42% at 50% 62%, rgba(148,229,235,0.18), transparent 70%), radial-gradient(circle at 22% 18%, rgba(252,151,125,0.10), transparent 55%)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'repeating-linear-gradient(90deg, rgba(148,229,235,0.05) 0px, rgba(148,229,235,0.05) 1px, transparent 1px, transparent 96px)',
          maskImage: 'linear-gradient(180deg, transparent 52%, black 78%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(180deg, transparent 52%, black 78%, transparent 100%)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'repeating-linear-gradient(0deg, rgba(148,229,235,0.04) 0px, rgba(148,229,235,0.04) 1px, transparent 1px, transparent 74px)',
          maskImage: 'linear-gradient(180deg, transparent 52%, black 78%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(180deg, transparent 52%, black 78%, transparent 100%)',
        }}
      />

      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <defs>
          <radialGradient id="coreGlow">
            <stop offset="0%" stopColor={GLASS.palette.heart} stopOpacity="0.95" />
            <stop offset="70%" stopColor={GLASS.palette.heart} stopOpacity="0.35" />
            <stop offset="100%" stopColor={GLASS.palette.heart} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="glassTop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={GLASS.palette.cool} stopOpacity="0.34" />
            <stop offset="55%" stopColor={GLASS.palette.cool} stopOpacity="0.14" />
            <stop offset="100%" stopColor={GLASS.palette.cool} stopOpacity="0.26" />
          </linearGradient>
          <filter id="softShadow" x="-220%" y="-220%" width="540%" height="540%">
            <feGaussianBlur stdDeviation={12 * s} />
          </filter>
          <filter id="glowBlur" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation={16 * s} />
          </filter>
        </defs>

        <g transform={`translate(${originX} ${originY})`}>
          {/* ظل الأرضية */}
          <ellipse
            cx={0}
            cy={0}
            rx={shadowEllipse(0, width, depth).rx}
            ry={shadowEllipse(0, width, depth).ry}
            fill="#000"
            opacity={0.45}
            filter="url(#softShadow)"
          />

          {/* القاعدة الجرافيت */}
          <polygon points={poly(base.left)} fill={GLASS.palette.graphite.left} />
          <polygon points={poly(base.right)} fill={GLASS.palette.graphite.right} />
          <polygon points={poly(base.top)} fill={GLASS.palette.graphite.top} />
          <polygon points={poly(base.top)} fill="none" stroke="rgba(148,229,235,0.35)" strokeWidth={1.4 * s} />

          {/* الشريحة الوسطى الياقوتية مع قلب مضيء */}
          <polygon points={poly(core.left)} fill={GLASS.palette.ruby.left} />
          <polygon points={poly(core.right)} fill={GLASS.palette.ruby.right} />
          <polygon points={poly(core.top)} fill={GLASS.palette.ruby.top} />
          <polygon points={poly(coreGlowTop)} fill="url(#coreGlow)" filter="url(#glowBlur)" opacity={0.9} />
          <polygon points={poly(core.top)} fill="none" stroke="rgba(252,151,125,0.55)" strokeWidth={1.4 * s} />

          {/* الغطاء الزجاجي: ثلاثة أوجه شفافة وحافتان لسمك الزجاج */}
          <polygon points={poly(cap.left)} fill="rgba(148,229,235,0.16)" />
          <polygon points={poly(cap.right)} fill="rgba(148,229,235,0.10)" />
          <polygon points={poly(cap.top)} fill="url(#glassTop)" />
          <polygon points={poly(band)} fill={GLASS.palette.ivory} opacity={highlightOpacity * 0.55} />
          <polygon points={poly(cap.top)} fill="none" stroke={GLASS.palette.cool} strokeWidth={1.6 * s} opacity={0.9} />
          <polygon points={poly(cap.right)} fill="none" stroke={GLASS.palette.cool} strokeWidth={1.2 * s} opacity={0.55} />
          <polygon points={poly(cap.left)} fill="none" stroke={GLASS.palette.cool} strokeWidth={1.2 * s} opacity={0.55} />
          {/* الخط الرفيع على الحافة العلوية: هو اللي بيكشف سمك الزجاج */}
          <line
            x1={P(-halfW, halfD, capTop + capLift).X}
            y1={P(-halfW, halfD, capTop + capLift).Y}
            x2={P(halfW, halfD, capTop + capLift).X}
            y2={P(halfW, halfD, capTop + capLift).Y}
            stroke={GLASS.palette.cool}
            strokeWidth={2.6 * s}
            opacity={0.95}
          />
          <line
            x1={P(halfW, -halfD, capTop + capLift).X}
            y1={P(halfW, -halfD, capTop + capLift).Y}
            x2={P(halfW, halfD, capTop + capLift).X}
            y2={P(halfW, halfD, capTop + capLift).Y}
            stroke={GLASS.palette.ivory}
            strokeWidth={2 * s}
            opacity={0.5 + highlightOpacity * 0.4}
          />
        </g>
      </svg>

      {/* طبقة عناوين أمامية بحروف عاجية */}
      <div
        style={{
          position: 'absolute',
          left: W * 0.06,
          top: H * 0.09,
          fontFamily: "'IBM Plex Sans Arabic', sans-serif",
          fontSize: 54 * s,
          fontWeight: 700,
          color: GLASS.palette.ivory,
          opacity: interpolate(frame, [at(1.2), at(2.2)], [0, 1], CLAMP),
          direction: 'rtl',
        }}
      >
        {content.title}
      </div>

      {/* خط الإشارة ينتهي عند وجه السُّمك */}
      {edgeOut > 0 ? (
        <div style={{position: 'absolute', inset: 0, opacity: edgeIntro * edgeOut}}>
          <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
            <line
              x1={originX + P(halfW, halfD, capTop).X + 90 * s}
              y1={originY + P(halfW, halfD, capTop).Y - 40 * s}
              x2={originX + P(halfW, halfD, capTop).X + 320 * s}
              y2={originY + P(halfW, halfD, capTop).Y - 240 * s}
              stroke={GLASS.palette.cool}
              strokeWidth={2.4 * s}
              strokeDasharray={`${6 * s} ${6 * s}`}
            />
            <circle
              cx={originX + P(halfW, halfD, capTop).X + 90 * s}
              cy={originY + P(halfW, halfD, capTop).Y - 40 * s}
              r={7 * s}
              fill={GLASS.palette.cool}
            />
          </svg>
          <div
            style={{
              position: 'absolute',
              left: originX + P(halfW, halfD, capTop).X + 300 * s,
              top: originY + P(halfW, halfD, capTop).Y - 300 * s,
              fontFamily: "'IBM Plex Sans Arabic'",
              fontSize: 40 * s,
              fontWeight: 600,
              color: GLASS.palette.cool,
              whiteSpace: 'nowrap',
            }}
          >
            {content.edgeLabel}
          </div>
        </div>
      ) : null}

      {/* تسميات في عمود جانبي، نهاية كل خط تتبع القطعة */}
      {labelsIn * labelsOut > 0.01 ? (
        <div style={{position: 'absolute', inset: 0, opacity: labelsIn * labelsOut}}>
          <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
            {labels.map((label) => {
              const x1 = originX + label.target.X;
              const y1 = originY + label.target.Y;
              return (
                <g key={label.text}>
                  <line x1={x1} y1={y1} x2={labelX} y2={y1} stroke="rgba(148,229,235,0.45)" strokeWidth={1.6 * s} />
                  <circle cx={x1} cy={y1} r={4 * s} fill={GLASS.palette.cool} />
                </g>
              );
            })}
          </svg>
          {labels.map((label) => (
            <div
              key={`t-${label.text}`}
              style={{
                position: 'absolute',
                left: labelX + 14 * s,
                top: originY + label.target.Y - 26 * s,
                width: W - labelX - 40 * s,
                fontFamily: "'IBM Plex Sans Arabic'",
                fontSize: (format === 'landscape' ? 38 : 34) * s,
                fontWeight: 600,
                lineHeight: 1.3,
                color: GLASS.palette.ivory,
                direction: 'rtl',
                textAlign: 'right',
              }}
            >
              {label.text}
            </div>
          ))}
        </div>
      ) : null}

      {showStyleName ? (
      <div
        style={{
          position: 'absolute',
          left: W * 0.06,
          bottom: H * 0.06,
          display: 'flex',
          gap: 14 * s,
          alignItems: 'baseline',
          opacity: interpolate(frame, [at(15.6), at(16.6)], [0, 1], CLAMP),
        }}
      >
        <span style={{fontFamily: "'IBM Plex Sans Arabic'", fontSize: 30 * s, color: 'rgba(255,246,236,0.62)'}}>
          {content.styleNameAr}
        </span>
        <span
          dir="ltr"
          style={{
            fontFamily: "'IBM Plex Sans Arabic'",
            fontSize: 30 * s,
            fontWeight: 700,
            letterSpacing: '0.1em',
            color: GLASS.palette.ivory,
            textTransform: 'uppercase',
          }}
        >
          {content.styleName}
        </span>
      </div>
      ) : null}
    </AbsoluteFill>
  );
};
