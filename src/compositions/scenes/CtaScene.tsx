import React from 'react';
import {Easing, interpolate, spring, useVideoConfig} from 'remotion';
import type {Scene} from '../../schema/project';
import type {Skin} from './skins';
import {DoodleMark, Tape, surfaceStyle} from './styleChrome';

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const OUT = Easing.bezier(0.16, 0.84, 0.24, 1);

type Props = {scene: Scene; skin: Skin; s: number; frame: number; fps: number};

const fit = (text: string, max: number, box: number): number => {
  const n = Math.max([...text].length, 1);
  return Math.min(max, (box / Math.min(n, 15)) * 2.2);
};

/**
 * مشهد «دعوة الإجراء»: زرار في قلب الشاشة، مؤشر بيدخل ويضغط، وأثر ضغطة
 * بلغة كل نمط (ختم حبر / توهج نيون / خط تحت الزرار / دبوس / دايرة مرسومة).
 */
export const CtaScene: React.FC<Props> = ({scene, skin, s, frame, fps}) => {
  const {width, height} = useVideoConfig();
  const landscape = width > height;
  const enter = spring({frame, fps, config: {damping: 18, mass: 0.7}});
  const cursorIn = interpolate(frame, [10, 24], [0, 1], {...CLAMP, easing: OUT});
  const press = interpolate(frame, [26, 30, 36], [0, 1, 0], CLAMP);
  const burst = interpolate(frame, [29, 46], [0, 1], CLAMP);
  const pulse = 1 + Math.sin(frame / 9) * 0.018;

  const label = scene.items[0] || 'ابدأ دلوقتي';

  const title = (size: number) => (
    <div
      style={{
        fontFamily: skin.font,
        fontSize: fit(scene.title, size * s, 0.88 * 1080 * s),
        fontWeight: 800,
        lineHeight: 1.14,
        color: skin.ink,
        textAlign: 'center',
      }}
    >
      {scene.title}
    </div>
  );

  const subtitle = (size = 46) =>
    scene.subtitle ? (
      <div style={{fontFamily: skin.font, fontSize: size * s, color: skin.muted, textAlign: 'center', lineHeight: 1.45}}>
        {scene.subtitle}
      </div>
    ) : null;

  const cursor = (left = '56%', top = '58%') => (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        width: 54 * s,
        height: 68 * s,
        opacity: cursorIn,
        transform: `translate(${(1 - cursorIn) * 44 * s}px, ${(1 - cursorIn) * 32 * s}px) scale(${1 - 0.12 * press})`,
        pointerEvents: 'none',
      }}
    >
      <svg width={54 * s} height={68 * s} viewBox="0 0 23 29">
        <path
          d="M2 2 L2 22.5 L7.6 17.4 L11.2 25.6 L15.4 23.7 L11.8 15.6 L19.4 15.2 Z"
          fill={skin.surface}
          stroke={skin.ink}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );

  // عرضي (16:9): العنوان يمين والزرار شمال في نفس الصف.
  if (landscape) {
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'grid',
          gridTemplateColumns: '1.2fr 0.95fr',
          alignItems: 'center',
          gap: 40 * s,
          padding: '7% 6%',
          direction: 'rtl',
        }}
      >
        <div style={{display: 'flex', flexDirection: 'column', gap: 20 * s, alignItems: 'flex-start', textAlign: 'right'}}>
          {title(190)}
          {subtitle(46)}
        </div>
        <div style={{position: 'relative', display: 'flex', justifyContent: 'center'}}>
          <div
            style={{
              padding: `${38 * s}px ${78 * s}px`,
              borderRadius: 999,
              background: skin.accent,
              color: skin.onAccent,
              fontFamily: skin.font,
              fontSize: 58 * s,
              fontWeight: 800,
              transform: `scale(${pulse * (1 - 0.05 * press)})`,
              boxShadow: `0 ${18 * s}px ${40 * s}px ${skin.accent}66`,
            }}
          >
            {label}
          </div>
          {cursor('62%', '60%')}
        </div>
      </div>
    );
  }

  // ---------------- paper: قصاصة + زرار ورق + ختم حبر عند الضغط ----------------
  if (skin.layout === 'paper') {
    return (
      <div style={{position: 'absolute', inset: 0, padding: '6%', direction: 'rtl', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <div
          style={{
            position: 'relative',
            width: '88%',
            padding: `${54 * s}px ${44 * s}px ${64 * s}px`,
            background: skin.surface,
            transform: `rotate(-1.6deg) translateY(${(1 - enter) * 28 * s}px)`,
            boxShadow: `0 ${24 * s}px ${48 * s}px rgba(23,47,66,0.24)`,
            clipPath:
              'polygon(1% 2.4%, 24% 0.6%, 52% 2%, 78% 0.4%, 99% 1.8%, 98.4% 34%, 99.4% 66%, 98.6% 98%, 72% 99.4%, 46% 98.2%, 20% 99.6%, 1.4% 98.6%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 26 * s,
          }}
        >
          <Tape skin={skin} s={s} />
          {title(160)}
          {subtitle(44)}
          <div style={{position: 'relative', marginTop: 16 * s}}>
            <div
              style={{
                padding: `${34 * s}px ${62 * s}px`,
                background: skin.accent,
                color: skin.onAccent,
                fontFamily: skin.font,
                fontSize: 52 * s,
                fontWeight: 700,
                transform: `rotate(-1deg) scale(${1 - 0.06 * press})`,
                boxShadow: `0 ${10 * s}px ${0}px ${skin.ink}33, 0 ${18 * s}px ${30 * s}px rgba(23,47,66,0.28)`,
              }}
            >
              {label}
            </div>
            {burst > 0 && burst < 1 ? (
              <div
                style={{
                  position: 'absolute',
                  inset: `${-26 * s}px`,
                  borderRadius: 6 * s,
                  border: `${7 * s}px solid ${skin.ink}`,
                  opacity: 0.42 * (1 - burst),
                  transform: `rotate(${-8 + burst * 16}deg) scale(${1 + burst * 0.14})`,
                }}
              />
            ) : null}
            {cursor('58%', '62%')}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- glass: كارت زجاجي + توهج نيون عند الضغط ----------------
  if (skin.layout === 'glass') {
    return (
      <div style={{position: 'absolute', inset: 0, padding: '6%', direction: 'rtl', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <div
          style={{
            position: 'relative',
            width: '86%',
            padding: `${58 * s}px ${46 * s}px`,
            borderRadius: (skin.radius + 12) * s,
            background: 'linear-gradient(150deg, rgba(255,255,255,0.22), rgba(255,255,255,0.06) 60%, rgba(255,255,255,0.16))',
            border: `${1.5 * s}px solid rgba(255,255,255,0.5)`,
            backdropFilter: `blur(${20 * s}px)`,
            boxShadow: `inset 0 ${2 * s}px ${18 * s}px rgba(255,255,255,0.3), 0 ${24 * s}px ${60 * s}px rgba(0,0,0,0.36)`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 26 * s,
            opacity: enter,
            transform: `translateY(${(1 - enter) * 30 * s}px)`,
          }}
        >
          {title(170)}
          {subtitle(44)}
          <div style={{position: 'relative', marginTop: 14 * s}}>
            {burst > 0 && burst < 1 ? (
              <>
                <div
                  style={{
                    position: 'absolute',
                    inset: `${-30 * s}px`,
                    borderRadius: 999,
                    background: `radial-gradient(circle, ${skin.accent}88, ${skin.accent}00 70%)`,
                    opacity: 0.9 * (1 - burst),
                    transform: `scale(${0.8 + burst * 0.9})`,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    inset: `${-18 * s}px`,
                    borderRadius: 999,
                    border: `${3 * s}px solid ${skin.accent}`,
                    opacity: 0.8 * (1 - burst),
                    transform: `scale(${1 + burst * 0.5})`,
                  }}
                />
              </>
            ) : null}
            <div
              style={{
                padding: `${32 * s}px ${66 * s}px`,
                borderRadius: 999,
                background: 'rgba(255,255,255,0.22)',
                border: `${2 * s}px solid rgba(255,255,255,0.6)`,
                color: skin.onAccent,
                fontFamily: skin.font,
                fontSize: 52 * s,
                fontWeight: 700,
                transform: `scale(${pulse * (1 - 0.05 * press)})`,
                boxShadow: `0 0 ${(26 + burst * 60) * s}px ${skin.accent}aa, inset 0 ${2 * s}px ${14 * s}px rgba(255,255,255,0.4)`,
              }}
            >
              {label}
            </div>
            {cursor('58%', '60%')}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- kinetic: عنوان ضخم + خط بيتحرك تحت الزرار ----------------
  if (skin.layout === 'kinetic') {
    return (
      <div style={{position: 'absolute', inset: 0, padding: '6%', direction: 'rtl', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 30 * s}}>
        <div style={{opacity: enter, transform: `translateY(${(1 - enter) * 26 * s}px)`}}>{title(230)}</div>
        {subtitle(50)}
        <div style={{position: 'relative', marginTop: 24 * s, transform: `scale(${1 - 0.04 * press})`}}>
          <div style={{fontFamily: skin.font, fontSize: 78 * s, fontWeight: 900, color: skin.ink, letterSpacing: -0.5 * s}}>{label}</div>
          <div
            style={{
              position: 'absolute',
              right: 0,
              bottom: -18 * s,
              height: 14 * s,
              width: '100%',
              background: skin.accent,
              transformOrigin: 'right',
              transform: `scaleX(${interpolate(frame, [24, 34], [0, 1], {...CLAMP, easing: OUT}) + burst * 0.06})`,
            }}
          />
          {cursor('56%', '54%')}
        </div>
      </div>
    );
  }

  // ---------------- map: بطاقة زرار + دبوس بينزل عليها ----------------
  if (skin.layout === 'map') {
    return (
      <div style={{position: 'absolute', inset: 0, padding: '6%', direction: 'rtl', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 28 * s}}>
        <div style={{opacity: enter, transform: `translateY(${(1 - enter) * 26 * s}px)`}}>{title(180)}</div>
        {subtitle(44)}
        <div
          style={{
            position: 'relative',
            marginTop: 20 * s,
            width: '82%',
            padding: `${34 * s}px ${30 * s}px`,
            background: skin.surface,
            borderRadius: 10 * s,
            border: `${2 * s}px solid ${skin.border}`,
            borderTop: `${9 * s}px solid ${skin.accent}`,
            boxShadow: `0 ${16 * s}px ${34 * s}px rgba(27,48,46,0.2)`,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <div style={{fontFamily: skin.font, fontSize: 54 * s, fontWeight: 800, color: skin.ink, transform: `scale(${1 - 0.05 * press})`}}>{label}</div>
          {burst > 0 && burst < 1 ? (
            <>
              {[0, 1, 2].map((ring) => (
                <div
                  key={ring}
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: (140 + ring * 120 + burst * 260) * s,
                    height: (140 + ring * 120 + burst * 260) * s,
                    marginLeft: -(70 + ring * 60 + burst * 130) * s,
                    marginTop: -(70 + ring * 60 + burst * 130) * s,
                    borderRadius: 999,
                    border: `${2.5 * s}px solid ${skin.accent}`,
                    opacity: 0.5 * (1 - burst),
                  }}
                />
              ))}
            </>
          ) : null}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: -34 * s,
              width: 36 * s,
              height: 36 * s,
              borderRadius: '50% 50% 50% 0',
              background: skin.accent,
              transform: `translateX(-50%) rotate(-45deg) translateY(${(1 - interpolate(frame, [18, 28], [0, 1], {...CLAMP, easing: OUT})) * -60 * s}px)`,
              boxShadow: `0 ${6 * s}px ${14 * s}px rgba(0,0,0,0.25)`,
            }}
          />
          {cursor('60%', '58%')}
        </div>
      </div>
    );
  }

  // ---------------- doodle: دايرة مرسومة حوالين الزرار ----------------
  if (skin.layout === 'doodle') {
    return (
      <div style={{position: 'absolute', inset: 0, padding: '6%', direction: 'rtl', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 30 * s}}>
        <div style={{position: 'relative', opacity: enter, transform: `translateY(${(1 - enter) * 26 * s}px)`}}>
          {title(190)}
          <DoodleMark kind="underline" color={skin.accent} s={s} width={340} height={56} style={{right: 0, bottom: -34 * s, opacity: 0.9}} />
        </div>
        {subtitle(46)}
        <div style={{position: 'relative', marginTop: 30 * s}}>
          <div
            style={{
              padding: `${34 * s}px ${64 * s}px`,
              borderRadius: `${20 * s}px ${34 * s}px ${18 * s}px ${30 * s}px`,
              border: `${4 * s}px solid ${skin.ink}`,
              background: 'transparent',
              fontFamily: skin.font,
              fontSize: 56 * s,
              fontWeight: 800,
              color: skin.ink,
              transform: `rotate(-0.8deg) scale(${1 - 0.04 * press})`,
            }}
          >
            {label}
          </div>
          <DoodleMark
            kind="circle"
            color={skin.accent2}
            s={s}
            width={640}
            height={380}
            style={{
              left: '50%',
              top: '58%',
              transform: `translate(-50%, -50%) scale(${interpolate(frame, [24, 36], [0.6, 1], {...CLAMP, easing: OUT})})`,
              opacity: interpolate(frame, [24, 32], [0, 0.9], CLAMP),
            }}
          />
          <DoodleMark kind="arrow" color={skin.accent2} s={s} width={120} height={96} style={{right: -70 * s, top: -70 * s, transform: 'rotate(-24deg)', opacity: 0.85}} />
          {cursor('60%', '62%')}
        </div>
      </div>
    );
  }

  // ---------------- bento: كارتين، عنوان فوق وزرار تحت، والنبضة على الحدود ----------------
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        padding: '6%',
        direction: 'rtl',
        display: 'grid',
        gridTemplateRows: '1fr 1fr',
        gap: 22 * s,
        opacity: enter,
        transform: `translateY(${(1 - enter) * 28 * s}px)`,
      }}
    >
      <div style={{...surfaceStyle(skin, s), padding: `${52 * s}px ${40 * s}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 22 * s}}>
        {title(210)}
        {subtitle(46)}
      </div>
      <div style={{...surfaceStyle(skin, s), padding: `${30 * s}px ${30 * s}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 22 * s, position: 'relative'}}>
        <div style={{display: 'flex', gap: 10 * s}}>
          {[0, 1, 2].map((dot) => (
            <span key={dot} style={{width: 14 * s, height: 14 * s, borderRadius: 999, background: dot === 1 ? skin.accent : `${skin.accent}44`}} />
          ))}
        </div>
        {burst > 0 && burst < 1 ? (
          <div
            style={{
              position: 'absolute',
              inset: `${-8 - burst * 18}px`,
              borderRadius: (skin.radius + 10) * s,
              border: `${3 * s}px solid ${skin.accent}`,
              opacity: 0.7 * (1 - burst),
            }}
          />
        ) : null}
        <div
          style={{
            padding: `${26 * s}px ${34 * s}px`,
            borderRadius: 26 * s,
            border: `${2 * s}px dashed ${skin.accent}55`,
            background: `${skin.accent}0d`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
        <div
          style={{
            padding: `${44 * s}px ${96 * s}px`,
            borderRadius: 999,
            background: skin.accent,
            color: skin.onAccent,
            fontFamily: skin.font,
            fontSize: 72 * s,
            fontWeight: 700,
            transform: `scale(${pulse * (1 - 0.05 * press)})`,
            boxShadow: `0 ${16 * s}px ${34 * s}px ${skin.accent}55`,
          }}
        >
          {label}
        </div>
        </div>
        {cursor('58%', '60%')}
      </div>
    </div>
  );
};
