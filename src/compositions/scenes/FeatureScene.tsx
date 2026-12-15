import React from 'react';
import {Easing, interpolate, spring, useVideoConfig} from 'remotion';
import type {Scene} from '../../schema/project';
import type {Skin} from './skins';
import {DoodleMark, MapPin, Tape, TopoGrid, surfaceStyle} from './styleChrome';

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const OUT = Easing.bezier(0.16, 0.84, 0.24, 1);

type Props = {scene: Scene; skin: Skin; s: number; frame: number; fps: number};

/** حجم عنوان مرن: بيصغر مع طول النص، وبيمنع الخروج من هوامش ٦٪. */
const fit = (text: string, max: number, box: number): number => {
  const n = Math.max([...text].length, 1);
  return Math.min(max, (box / Math.min(n, 15)) * 2.2);
};

/**
 * مشهد «ميزة»: التخطيط نفسه بيتغير مع النمط، مش بس السطح.
 * bento شبكة غير متماثلة، paper بولارويد + قصاصة، glass نافذة بعمق + كارت أمامي،
 * map دبوس على الخريطة + بطاقة بيانات، doodle إطار مرسوم + سهم، kinetic نص ضخم.
 */
export const FeatureScene: React.FC<Props> = ({scene, skin, s, frame, fps}) => {
  useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 20, mass: 0.8}});
  const rise = (delay = 0) =>
    interpolate(frame, [delay, delay + 16], [0, 1], {...CLAMP, easing: OUT});

  const title = (size: number, align: 'right' | 'center' = 'right') => (
    <div
      style={{
        fontFamily: skin.font,
        fontSize: fit(scene.title, size * s, 0.9 * 1080 * s),
        fontWeight: 700,
        lineHeight: 1.16,
        color: skin.ink,
        textAlign: align,
      }}
    >
      {scene.title}
    </div>
  );

  const sub = (size = 44) =>
    scene.subtitle ? (
      <div style={{fontFamily: skin.font, fontSize: size * s, color: skin.muted, lineHeight: 1.5}}>{scene.subtitle}</div>
    ) : null;

  const items = (size = 40) =>
    scene.items.slice(0, 3).map((item, index) => (
      <div
        key={`${item}-${index}`}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14 * s,
          fontFamily: skin.font,
          fontSize: size * s,
          fontWeight: 600,
          color: skin.ink,
          opacity: rise(12 + index * 6),
        }}
      >
        <span style={{width: 13 * s, height: 13 * s, borderRadius: 999, background: skin.accent, flexShrink: 0}} />
        {item}
      </div>
    ));

  /** الميديا: الصورة لو موجودة، وإلا بلوك أيقونة هادئ بنفس لغة النمط. */
  const media = (radius: number, opts: {bare?: boolean; faint?: number} = {}) => (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        borderRadius: radius * s,
        overflow: 'hidden',
        ...(opts.bare ? {} : surfaceStyle(skin, s)),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: opts.faint ?? 1,
      }}
    >
      {scene.imageUrl ? (
        <img src={scene.imageUrl} alt="" style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      ) : (
        <>
          <div
            style={{
              position: 'absolute',
              width: '72%',
              aspectRatio: '1 / 1',
              borderRadius: 999,
              background: `${skin.accent}16`,
              border: `${2 * s}px solid ${skin.accent}2e`,
            }}
          />
          <div
            style={{
              width: '46%',
              aspectRatio: '1 / 1',
              borderRadius: skin.layout === 'paper' ? 6 * s : 999,
              background: `linear-gradient(150deg, ${skin.ink}22, ${skin.accent}55)`,
              border: `${3 * s}px solid ${skin.surface}`,
              boxShadow: `0 ${12 * s}px ${28 * s}px rgba(0,0,0,0.18)`,
            }}
          />
        </>
      )}
    </div>
  );

  // ---------------- bento: كارت عريض + كارتين تحت ----------------
  if (skin.layout === 'bento') {
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          padding: '6%',
          display: 'grid',
          gridTemplateColumns: '1.25fr 1fr',
          gridTemplateRows: '1.3fr 1fr',
          gap: 22 * s,
          direction: 'rtl',
          opacity: enter,
          transform: `translateY(${(1 - enter) * 26 * s}px)`,
        }}
      >
        <div style={{gridColumn: '1 / span 2', position: 'relative', display: 'flex'}}>
          {media(skin.radius + 6, {bare: true})}
          <div
            style={{
              position: 'absolute',
              inset: 'auto 0 0 0',
              padding: `${30 * s}px ${34 * s}px`,
              background: `linear-gradient(to top, ${skin.surface}f2, ${skin.surface}00)`,
              borderBottomLeftRadius: (skin.radius + 6) * s,
              borderBottomRightRadius: (skin.radius + 6) * s,
            }}
          >
            {title(150)}
          </div>
        </div>
        <div style={{...surfaceStyle(skin, s), padding: `${34 * s}px ${30 * s}px`, display: 'flex', flexDirection: 'column', gap: 16 * s, justifyContent: 'flex-start'}}>
          {sub(54)}
        </div>
        <div style={{...surfaceStyle(skin, s), padding: `${34 * s}px ${30 * s}px`, display: 'flex', flexDirection: 'column', gap: 14 * s, justifyContent: 'flex-start'}}>
          {items(42)}
        </div>
      </div>
    );
  }

  // ---------------- paper: بولارويد مايل + قصاصة نص متداخلة ----------------
  if (skin.layout === 'paper') {
    return (
      <div style={{position: 'absolute', inset: 0, padding: '6%', direction: 'rtl'}}>
        <div
          style={{
            position: 'absolute',
            top: '5%',
            right: '7%',
            width: '72%',
            padding: `${26 * s}px ${26 * s}px ${70 * s}px`,
            background: '#fffdf7',
            transform: `rotate(-3.4deg) translateY(${(1 - enter) * 30 * s}px)`,
            boxShadow: `0 ${22 * s}px ${40 * s}px rgba(23,47,66,0.22)`,
          }}
        >
          <Tape skin={skin} s={s} />
          <div style={{width: '100%', height: 640 * s}}>{media(2, {bare: true})}</div>
        </div>
        <div
          style={{
            position: 'absolute',
            top: '47%',
            left: '4%',
            width: '66%',
            padding: `${30 * s}px ${28 * s}px`,
            background: skin.surface,
            transform: `rotate(2.6deg) translateY(${(1 - rise(6)) * 24 * s}px)`,
            boxShadow: `0 ${18 * s}px ${34 * s}px rgba(23,47,66,0.2)`,
            clipPath:
              'polygon(0.6% 3%, 22% 0.4%, 51% 2.4%, 79% 0.2%, 99.4% 2%, 98.6% 30%, 99.6% 62%, 98.8% 97%, 74% 99.4%, 47% 97.6%, 21% 99.6%, 1.2% 98.4%)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16 * s,
          }}
        >
          {title(132)}
          {sub(40)}
          <div style={{display: 'flex', flexDirection: 'column', gap: 10 * s, marginTop: 6 * s}}>{items(36)}</div>
        </div>
      </div>
    );
  }

  // ---------------- glass: نافذة طافية في العمق + كارت زجاجي أمامي ----------------
  if (skin.layout === 'glass') {
    return (
      <div style={{position: 'absolute', inset: 0, padding: '6%', direction: 'rtl'}}>
        <div
          style={{
            position: 'absolute',
            top: '7%',
            right: '9%',
            width: '64%',
            height: '54%',
            borderRadius: 46 * s,
            padding: 16 * s,
            background: 'linear-gradient(160deg, rgba(255,255,255,0.18), rgba(255,255,255,0.04))',
            border: `${2 * s}px solid rgba(255,255,255,0.4)`,
            backdropFilter: `blur(${10 * s}px)`,
            transform: `perspective(${1400 * s}px) rotateY(-9deg) rotateX(4deg) translateY(${(1 - enter) * 34 * s}px)`,
            boxShadow: `0 ${40 * s}px ${80 * s}px rgba(0,0,0,0.38)`,
            opacity: 0.95,
          }}
        >
          {media(34)}
        </div>
        <div
          style={{
            position: 'absolute',
            bottom: '8%',
            left: '6%',
            width: '70%',
            padding: `${36 * s}px ${32 * s}px`,
            borderRadius: (skin.radius + 10) * s,
            background: 'linear-gradient(150deg, rgba(255,255,255,0.22), rgba(255,255,255,0.07) 60%, rgba(255,255,255,0.16))',
            border: `${1.5 * s}px solid rgba(255,255,255,0.5)`,
            backdropFilter: `blur(${20 * s}px)`,
            boxShadow: `inset 0 ${2 * s}px ${18 * s}px rgba(255,255,255,0.3), 0 ${20 * s}px ${50 * s}px rgba(0,0,0,0.34)`,
            display: 'flex',
            flexDirection: 'column',
            gap: 14 * s,
            transform: `translateY(${(1 - rise(4)) * 26 * s}px)`,
          }}
        >
          {title(150)}
          {sub(42)}
          <div style={{display: 'flex', flexDirection: 'column', gap: 10 * s}}>{items(34)}</div>
        </div>
      </div>
    );
  }

  // ---------------- map: دبوس على الخريطة + بطاقة بيانات ----------------
  if (skin.layout === 'map') {
    return (
      <div style={{position: 'absolute', inset: 0, padding: '6%', direction: 'rtl'}}>
        <div
          style={{
            position: 'absolute',
            top: '6%',
            left: '6%',
            right: '6%',
            height: '52%',
            borderRadius: 12 * s,
            border: `${2 * s}px solid ${skin.border}`,
            overflow: 'hidden',
            background: skin.surface,
            opacity: enter,
          }}
        >
          <TopoGrid skin={skin} s={s} />
          <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={{position: 'absolute', inset: 0}}>
            <path
              d="M 12 84 C 30 62, 44 70, 56 48 S 76 26, 88 18"
              fill="none"
              stroke={skin.accent}
              strokeWidth={1.1}
              strokeDasharray="2.4 2"
              strokeLinecap="round"
              opacity={0.9}
            />
          </svg>
          <MapPin skin={skin} s={s} x={86} y={14} label={scene.items[0] ? '' : undefined} />
        </div>
        <div
          style={{
            position: 'absolute',
            bottom: '7%',
            right: '6%',
            width: '80%',
            padding: `${32 * s}px ${30 * s}px`,
            background: skin.surface,
            borderRadius: 10 * s,
            border: `${2 * s}px solid ${skin.border}`,
            borderTop: `${8 * s}px solid ${skin.accent}`,
            boxShadow: `0 ${16 * s}px ${34 * s}px rgba(27,48,46,0.18)`,
            display: 'flex',
            flexDirection: 'column',
            gap: 14 * s,
            transform: `translateY(${(1 - rise(4)) * 26 * s}px)`,
          }}
        >
          {title(132)}
          {items(36)}
        </div>
      </div>
    );
  }

  // ---------------- doodle: إطار مرسوم + سهم للنص ----------------
  if (skin.layout === 'doodle') {
    return (
      <div style={{position: 'absolute', inset: 0, padding: '6%', direction: 'rtl'}}>
        <div
          style={{
            position: 'absolute',
            top: '6%',
            right: '8%',
            width: '68%',
            height: '44%',
            padding: 18 * s,
            border: `${4 * s}px solid ${skin.ink}`,
            borderRadius: `${22 * s}px ${34 * s}px ${18 * s}px ${30 * s}px`,
            transform: `rotate(-1.4deg) translateY(${(1 - enter) * 28 * s}px)`,
          }}
        >
          {media(8, {bare: true})}
        </div>
        <DoodleMark kind="arrow" color={skin.accent2} s={s} width={230} height={170} style={{right: '40%', top: '52%', transform: 'rotate(96deg)', opacity: 0.9}} />
        <div style={{position: 'absolute', bottom: '26%', right: '6%', width: '78%', display: 'flex', flexDirection: 'column', gap: 14 * s}}>
          <div style={{position: 'relative'}}>
            {title(138)}
            <DoodleMark kind="underline" color={skin.accent} s={s} width={330} height={54} style={{right: 0, bottom: -30 * s, opacity: 0.9}} />
          </div>
          {sub(42)}
        </div>
        <div style={{position: 'absolute', bottom: '10%', right: '6%', width: '72%', display: 'flex', flexDirection: 'column', gap: 12 * s}}>{items(40)}</div>
      </div>
    );
  }

  // ---------------- kinetic: النص هو الشاشة، والميديا خلفية خافتة ----------------
  return (
    <div style={{position: 'absolute', inset: 0, padding: '6%', direction: 'rtl', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 30 * s}}>
      <div style={{position: 'absolute', inset: '10% 10% 26% 10%', opacity: 0.24, transform: `scale(${1.02 + (1 - enter) * 0.06})`}}>
        {media(0, {bare: true})}
      </div>
      <div
        style={{
          position: 'relative',
          fontFamily: skin.font,
          fontSize: fit(scene.title, 250 * s, 0.92 * 1080 * s),
          fontWeight: 900,
          lineHeight: 1.04,
          color: skin.ink,
          letterSpacing: -1 * s,
          transform: `translateY(${(1 - enter) * 24 * s}px)`,
          opacity: enter,
        }}
      >
        {scene.title}
      </div>
      <div style={{position: 'relative', height: 10 * s, width: 200 * s, background: skin.accent, transform: `scaleX(${enter})`, transformOrigin: 'right'}} />
      <div style={{position: 'relative', display: 'flex', flexDirection: 'column', gap: 12 * s}}>
        {sub(46)}
        {items(38)}
      </div>
    </div>
  );
};
