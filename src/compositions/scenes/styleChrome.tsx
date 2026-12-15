import React from 'react';
import {interpolate, spring} from 'remotion';
import type {Skin} from './skins';

/**
 * اللغة الهندسية لكل نمط: كل نمط عنده سطح ومنظور وزخرفة مختلفة،
 * عشان الفيديو يبان نمط حقيقي مش نفس الكارت بلون تاني.
 */

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** سطح الكارت: ورق ممزق / زجاج / ورقة اسكتش / خلية بينتو / بلا صندوق (kinetic). */
export const CardSurface: React.FC<{
  skin: Skin;
  s: number;
  children: React.ReactNode;
  /** ارتفاع ثابت (اختياري) للخلايا */
  style?: React.CSSProperties;
  accentEdge?: boolean;
}> = ({skin, s, children, style, accentEdge = true}) => {
  const base: React.CSSProperties = {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 24 * s,
    padding: `${34 * s}px ${32 * s}px`,
    ...style,
  };

  if (skin.layout === 'kinetic') {
    return (
      <div style={{...base, background: 'transparent', borderTop: `${3 * s}px solid ${skin.border}`}}>
        {children}
      </div>
    );
  }

  if (skin.layout === 'paper') {
    // ورقة بقصّة غير منتظمة + شريط لاصق مائل + ظل ورق.
    return (
      <div
        style={{
          ...base,
          background: skin.surface,
          clipPath:
            'polygon(1.4% 2.2%, 12% 0.4%, 33% 1.8%, 58% 0.2%, 82% 1.6%, 98.6% 0.6%, 99.4% 22%, 98.2% 48%, 99.6% 74%, 98.8% 98.2%, 76% 99.4%, 52% 98%, 27% 99.6%, 8% 98.2%, 1.2% 99%, 0.4% 72%, 1.6% 46%, 0.2% 24%)',
          transform: `rotate(${skin.id === 'paper' ? -0.7 : 0}deg)`,
          boxShadow: `0 ${18 * s}px ${34 * s}px rgba(23,47,66,0.18)`,
        }}
      >
        <Tape skin={skin} s={s} />
        {children}
      </div>
    );
  }

  if (skin.layout === 'glass') {
    return (
      <div
        style={{
          ...base,
          background: 'linear-gradient(150deg, rgba(255,255,255,0.20), rgba(255,255,255,0.06) 60%, rgba(255,255,255,0.14))',
          border: `${1.5 * s}px solid rgba(255,255,255,0.45)`,
          borderRadius: (skin.radius + 8) * s,
          backdropFilter: `blur(${18 * s}px)`,
          boxShadow: `inset 0 ${2 * s}px ${18 * s}px rgba(255,255,255,0.28), 0 ${16 * s}px ${44 * s}px rgba(0,0,0,0.32)`,
        }}
      >
        {children}
      </div>
    );
  }

  if (skin.layout === 'doodle') {
    return (
      <div
        style={{
          ...base,
          background: 'transparent',
          border: `${3.5 * s}px solid ${skin.ink}`,
          borderRadius: `${18 * s}px ${30 * s}px ${16 * s}px ${34 * s}px`,
          transform: 'rotate(-0.4deg)',
        }}
      >
        {children}
      </div>
    );
  }

  if (skin.layout === 'map') {
    return (
      <div
        style={{
          ...base,
          background: skin.surface,
          borderRadius: 10 * s,
          border: `${2 * s}px solid ${skin.border}`,
          borderRight: accentEdge ? `${8 * s}px solid ${skin.accent}` : undefined,
          boxShadow: `0 ${10 * s}px ${24 * s}px rgba(27,48,46,0.14)`,
        }}
      >
        {children}
      </div>
    );
  }

  // bento
  return (
    <div
      style={{
        ...base,
        background: skin.surface,
        borderRadius: skin.radius * s,
        border: `${1.5 * s}px solid ${skin.border}`,
        boxShadow: `0 ${12 * s}px ${26 * s}px rgba(19,45,43,0.12)`,
      }}
    >
      {children}
    </div>
  );
};

/** سطح لوحة/كارت حسب النمط — للاستخدام جوه feature/stat/cta. */
export const surfaceStyle = (skin: Skin, s: number): React.CSSProperties => {
  if (skin.layout === 'kinetic') {
    return {background: 'transparent', borderTop: `${4 * s}px solid ${skin.accent}`};
  }
  if (skin.layout === 'paper') {
    return {
      background: skin.surface,
      clipPath:
        'polygon(1% 2%, 16% 0.5%, 38% 2.2%, 64% 0.4%, 88% 1.8%, 99% 0.6%, 99.4% 26%, 98.6% 54%, 99.5% 80%, 98.6% 99%, 72% 98.2%, 46% 99.4%, 20% 98%, 2% 99.2%, 0.4% 72%, 1.4% 44%, 0.2% 20%)',
      boxShadow: `0 ${22 * s}px ${44 * s}px rgba(23,47,66,0.2)`,
    };
  }
  if (skin.layout === 'glass') {
    return {
      background:
        'linear-gradient(150deg, rgba(255,255,255,0.22), rgba(255,255,255,0.07) 58%, rgba(255,255,255,0.16))',
      border: `${2 * s}px solid rgba(255,255,255,0.45)`,
      backdropFilter: `blur(${20 * s}px)`,
      boxShadow: `inset 0 ${2 * s}px ${18 * s}px rgba(255,255,255,0.28), 0 ${18 * s}px ${44 * s}px rgba(0,0,0,0.32)`,
    };
  }
  if (skin.layout === 'doodle') {
    return {
      background: 'transparent',
      border: `${3.5 * s}px solid ${skin.ink}`,
      borderRadius: `${20 * s}px ${34 * s}px ${18 * s}px ${30 * s}px`,
    };
  }
  if (skin.layout === 'map') {
    return {
      background: skin.surface,
      border: `${2 * s}px solid ${skin.border}`,
      borderTop: `${9 * s}px solid ${skin.accent}`,
      borderRadius: 10 * s,
      boxShadow: `0 ${12 * s}px ${26 * s}px rgba(27,48,46,0.16)`,
    };
  }
  return {
    background: skin.surface,
    border: `${1.5 * s}px solid ${skin.border}`,
    borderRadius: skin.radius * s,
    boxShadow: `0 ${14 * s}px ${30 * s}px rgba(19,45,43,0.12)`,
  };
};

/** شريط لاصق مائل على الورقة. */
export const Tape: React.FC<{skin: Skin; s: number; flip?: boolean}> = ({skin, s, flip}) => (
  <div
    style={{
      position: 'absolute',
      top: -26 * s,
      [flip ? 'right' : 'left']: 60 * s,
      width: 300 * s,
      height: 62 * s,
      background: 'rgba(255,255,255,0.55)',
      border: `${1 * s}px solid rgba(23,47,66,0.10)`,
      transform: `rotate(${flip ? 5 : -6}deg)`,
      boxShadow: `0 ${4 * s}px ${10 * s}px rgba(23,47,66,0.10)`,
    }}
  />
);

/** هالة ضوئية متحركة ورا الكارت الزجاجي. */
export const GlowOrb: React.FC<{skin: Skin; s: number; frame: number; fps: number}> = ({skin, s, frame, fps}) => {
  const drift = spring({frame, fps, config: {damping: 30, mass: 2}});
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: `${8 + drift * 6}%`,
          right: '-18%',
          width: 620 * s,
          height: 620 * s,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${skin.accent}66, ${skin.accent}00 66%)`,
          transform: `translateY(${Math.sin(frame / 18) * 26 * s}px)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-14%',
          left: '-16%',
          width: 560 * s,
          height: 560 * s,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${skin.accent2}55, ${skin.accent2}00 68%)`,
          transform: `translateX(${Math.cos(frame / 22) * 30 * s}px)`,
        }}
      />
    </div>
  );
};

/** خطوط هندسية متحركة (kinetic). */
export const KineticLines: React.FC<{skin: Skin; s: number; frame: number}> = ({skin, s, frame}) => (
  <div style={{position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none'}}>
    {[0, 1, 2, 3, 4].map((index) => {
      const offset = ((frame * (2 + index * 0.6)) % 1400) - 200;
      return (
        <div
          key={index}
          style={{
            position: 'absolute',
            left: -200 * s + offset * s,
            top: `${(index * 21 + 6)}%`,
            width: `${1500 * s}px`,
            height: `${3 + (index % 2) * 2}px`,
            background: index % 2 === 0 ? skin.accent : skin.accent2,
            opacity: 0.16 + index * 0.04,
            transform: `rotate(-18deg)`,
          }}
        />
      );
    })}
  </div>
);

/** خطوط كنتور طبوغرافية (map). */
export const TopoGrid: React.FC<{skin: Skin; s: number}> = ({skin, s}) => (
  <svg
    viewBox="0 0 1080 1920"
    width={1080 * s}
    height={1920 * s}
    style={{position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.9}}
  >
    {[0, 1, 2, 3, 4, 5].map((index) => (
      <ellipse
        key={index}
        cx={300 + index * 90}
        cy={520 + index * 120}
        rx={260 + index * 70}
        ry={180 + index * 55}
        fill="none"
        stroke={skin.accent}
        strokeWidth={3.4}
        opacity={0.5 - index * 0.05}
      />
    ))}
    {[0, 1, 2, 3].map((index) => (
      <path
        key={`p${index}`}
        d={`M ${-40 + index * 30} ${1500 - index * 160} C ${320 + index * 40} ${1360 - index * 120}, ${620 + index * 20} ${
          1600 - index * 140
        }, ${1120} ${1420 - index * 150}`}
        fill="none"
        stroke={skin.accent2}
        strokeWidth={2}
        strokeDasharray="18 18"
        opacity={0.55}
      />
    ))}
  </svg>
);

/** علامة موقع (map). */
export const MapPin: React.FC<{skin: Skin; s: number; x: number; y: number; label?: string}> = ({
  skin,
  s,
  x,
  y,
  label,
}) => (
  <div style={{position: 'absolute', left: `${x}%`, top: `${y}%`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 * s}}>
    <div
      style={{
        width: 34 * s,
        height: 34 * s,
        borderRadius: '50% 50% 50% 0',
        background: skin.accent,
        transform: 'rotate(-45deg)',
        boxShadow: `0 ${6 * s}px ${14 * s}px rgba(0,0,0,0.25)`,
      }}
    />
    {label ? (
      <span style={{fontFamily: skin.font, fontSize: 30 * s, fontWeight: 700, color: skin.ink, opacity: 0.8}}>{label}</span>
    ) : null}
  </div>
);

/** خطوط مرسومة باليد (doodle): دايرة حوالين كلمة، سهم، خط تحت الكلام. */
export const DoodleMark: React.FC<{
  kind: 'circle' | 'arrow' | 'underline';
  color: string;
  s: number;
  width?: number;
  height?: number;
  style?: React.CSSProperties;
}> = ({kind, color, s, width = 420, height = 180, style}) => {
  const w = width * s;
  const h = height * s;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={w} height={h} style={{position: 'absolute', ...style}}>
      {kind === 'circle' ? (
        <path
          d={`M ${width * 0.08} ${height * 0.55} C ${width * 0.05} ${height * 0.12}, ${width * 0.72} ${height * 0.02}, ${
            width * 0.92
          } ${height * 0.34} C ${width * 0.99} ${height * 0.62}, ${width * 0.6} ${height * 0.98}, ${width * 0.22} ${
            height * 0.9
          } C ${width * 0.02} ${height * 0.86}, ${width * 0.02} ${height * 0.36}, ${width * 0.2} ${height * 0.26}`}
          fill="none"
          stroke={color}
          strokeWidth={5}
          strokeLinecap="round"
        />
      ) : null}
      {kind === 'arrow' ? (
        <>
          <path
            d={`M ${width * 0.06} ${height * 0.78} C ${width * 0.3} ${height * 0.2}, ${width * 0.62} ${height * 0.2}, ${
              width * 0.9
            } ${height * 0.42}`}
            fill="none"
            stroke={color}
            strokeWidth={5}
            strokeLinecap="round"
          />
          <path
            d={`M ${width * 0.9} ${height * 0.42} L ${width * 0.72} ${height * 0.36} M ${width * 0.9} ${height * 0.42} L ${
              width * 0.82
            } ${height * 0.6}`}
            fill="none"
            stroke={color}
            strokeWidth={5}
            strokeLinecap="round"
          />
        </>
      ) : null}
      {kind === 'underline' ? (
        <path
          d={`M ${width * 0.06} ${height * 0.6} C ${width * 0.3} ${height * 0.4}, ${width * 0.6} ${height * 0.8}, ${
            width * 0.94
          } ${height * 0.5}`}
          fill="none"
          stroke={color}
          strokeWidth={6}
          strokeLinecap="round"
        />
      ) : null}
    </svg>
  );
};

/** نبضة تأكيد (kinetic): دايرة بتتوسّع حوالين الكلمة المهمة. */
export const PulseRing: React.FC<{color: string; s: number; frame: number; fps: number; size: number}> = ({
  color,
  s,
  frame,
  fps,
  size,
}) => {
  const grow = spring({frame, fps, config: {damping: 14, mass: 0.5}});
  const fade = interpolate(frame, [0, 8, 26], [0, 0.5, 0], CLAMP);
  return (
    <div
      style={{
        position: 'absolute',
        width: size * s,
        height: size * s,
        borderRadius: '50%',
        border: `${6 * s}px solid ${color}`,
        opacity: fade,
        transform: `scale(${0.7 + grow * 0.6})`,
      }}
    />
  );
};
