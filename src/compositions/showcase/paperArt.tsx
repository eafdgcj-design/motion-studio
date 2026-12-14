import React from 'react';
import {PAPER} from './paper.config';

/** Deterministic PRNG so the torn edges and grain are identical on every render. */
export const mulberry32 = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type Point = {x: number; y: number};

/**
 * A torn paper edge: mostly small jitter plus occasional longer fibres.
 * Amplitude follows EdgeRoughness, the shape follows the seed.
 */
export const tornPoints = (
  from: Point,
  to: Point,
  seed: number,
  roughness: number,
  stepHint: number,
): Point[] => {
  const rand = mulberry32(seed);
  const amp = 1.1 + roughness * 5.2;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const step = Math.max(9, stepHint);
  const count = Math.max(2, Math.round(length / step));
  const nx = -(to.y - from.y) / (length || 1);
  const ny = (to.x - from.x) / (length || 1);
  const points: Point[] = [];
  for (let index = 0; index < count; index += 1) {
    const t = index / count;
    const base = {x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t};
    const roll = rand();
    const spike = roll > 0.93 ? amp * (0.5 + rand() * 1.1) : 0;
    const offset = (rand() - 0.5) * 2 * amp + spike;
    points.push({x: base.x + nx * offset, y: base.y + ny * offset});
  }
  return points;
};

const toPath = (points: Point[]): string =>
  `M ${points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' L ')} Z`;

/** Full torn rectangle, used for a paper piece that was cut out by hand. */
export const tornRectPath = (w: number, h: number, seed: number, roughness: number): string => {
  const step = Math.max(7, Math.round(Math.min(w, h) / 40));
  const points: Point[] = [
    ...tornPoints({x: 0, y: 0}, {x: w, y: 0}, seed + 1, roughness, step),
    ...tornPoints({x: w, y: 0}, {x: w, y: h}, seed + 2, roughness, step),
    ...tornPoints({x: w, y: h}, {x: 0, y: h}, seed + 3, roughness, step),
    ...tornPoints({x: 0, y: h}, {x: 0, y: 0}, seed + 4, roughness, step),
  ];
  return toPath(points);
};

/**
 * The coral mask mid-tear: the part that is still lying on the table (left of
 * the tear line) and the part being peeled away (right of it). Both share the
 * same jagged line, so the tear reads as one continuous edge.
 */
export const tearLinePoints = (w: number, h: number, cut: number, seed: number, roughness: number): Point[] =>
  tornPoints({x: cut, y: -6}, {x: cut, y: h + 6}, seed, roughness, 9).map((point) => ({
    x: point.x + (point.y < 0 ? 2 : 0),
    y: point.y,
  }));

export const tearRemainderPath = (w: number, h: number, cut: number, seed: number, roughness: number): string => {
  const line = tearLinePoints(w, h, cut, seed, roughness);
  return toPath([{x: -4, y: -4}, ...line, {x: -4, y: h + 4}]);
};

export const tearPeelPath = (w: number, h: number, cut: number, seed: number, roughness: number): string => {
  const line = [...tearLinePoints(w, h, cut, seed, roughness)].reverse();
  return toPath([...line, {x: w + 4, y: h + 4}, {x: w + 4, y: -4}]);
};

/** Paper grain that is printed on the sheet, so it travels with the cutout. */
export const GrainDefs: React.FC = () => (
  <svg width={0} height={0} style={{position: 'absolute'}} aria-hidden>
    <defs>
      <filter id="paper-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="4" seed="19" stitchTiles="stitch" result="noise" />
        <feColorMatrix
          in="noise"
          type="matrix"
          values="0 0 0 0 0.09  0 0 0 0 0.18  0 0 0 0 0.16  0 0 0 0.62 0"
          result="grain"
        />
        <feComposite in="grain" in2="SourceGraphic" operator="in" />
      </filter>
      <filter id="paper-fibers" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="turbulence" baseFrequency="0.012 0.42" numOctaves="3" seed="7" result="stretch" />
        <feColorMatrix
          in="stretch"
          type="matrix"
          values="0 0 0 0 1  0 0 0 0 0.98  0 0 0 0 0.9  0 0 0 0.28 0"
          result="fibers"
        />
        <feComposite in="fibers" in2="SourceGraphic" operator="in" />
      </filter>
    </defs>
  </svg>
);

export type Shadow = {dx: number; dy: number; blur: number; alpha: number};

/** A cut paper piece: torn outline, printed grain, and a shadow that follows its shape. */
export const PaperPiece: React.FC<{
  width: number;
  height: number;
  seed: number;
  roughness: number;
  fill: string;
  shadow: Shadow;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  grainOpacity?: number;
}> = ({width, height, seed, roughness, fill, shadow, style, children, grainOpacity = 0.5}) => {
  const path = tornRectPath(width, height, seed, roughness);
  const clipId = `paper-clip-${seed}-${Math.round(width)}x${Math.round(height)}`;
  return (
    <div
      style={{
        position: 'absolute',
        width,
        height,
        filter: `drop-shadow(${shadow.dx}px ${shadow.dy}px ${shadow.blur}px rgba(23,47,66,${shadow.alpha}))`,
        ...style,
      }}
    >
      <svg width={width} height={height} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <defs>
          <clipPath id={clipId}>
            <path d={path} />
          </clipPath>
        </defs>
        <path d={path} fill={fill} />
      </svg>
      {/* حبيبات الورق بتترسم بتدرجات CSS مش بفلتر SVG: فلتر feTurbulence بيضيع
          في تصدير المتصفح وبيحط طبقة غامقة فوق الكادر. */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          clipPath: `url(#${clipId})`,
          backgroundImage:
            'radial-gradient(rgba(23,47,66,0.10) 0.9px, transparent 1.1px), repeating-linear-gradient(93deg, rgba(255,255,255,0.30) 0 1px, transparent 1px 6px)',
          backgroundSize: '3px 3px, auto',
          opacity: grainOpacity * 0.55,
          pointerEvents: 'none',
        }}
      />
      <div style={{position: 'absolute', inset: 0}}>{children}</div>
    </div>
  );
};

/** شريط لاصق نصف شفاف. */
export const Tape: React.FC<{width: number; height: number; rotate?: number; style?: React.CSSProperties}> = ({
  width,
  height,
  rotate = 0,
  style,
}) => (
  <div
    style={{
      position: 'absolute',
      width,
      height,
      transform: `rotate(${rotate}deg)`,
      background: `linear-gradient(180deg, ${PAPER.palette.tapeEdge}, ${PAPER.palette.tape} 22%, ${PAPER.palette.tape} 78%, ${PAPER.palette.tapeEdge})`,
      boxShadow: '0 2px 6px rgba(23,47,66,0.12)',
      mixBlendMode: 'screen',
      ...style,
    }}
  />
);

/** سهم مطبوع صغير يتبع الطبقة التي يشير إليها الفويس. */
export const PrintedArrow: React.FC<{size: number; rotate?: number; opacity?: number}> = ({size, rotate = 0, opacity = 1}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{opacity, transform: `rotate(${rotate}deg)`}}>
    <path
      d="M14 24 C34 12, 62 16, 76 34 C84 44, 86 56, 80 68"
      fill="none"
      stroke={PAPER.palette.ink}
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path d="M66 60 L82 74 L92 52" fill="none" stroke={PAPER.palette.ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
