import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ensureFonts} from '../fonts';
import {KINETIC, defaultKineticContent, type KineticContent, type KineticFormat} from './kinetic.config';
import type {Scene} from '../../schema/project';
import {kineticFromScene} from './sceneMap';

ensureFonts();

export type KineticShowcaseProps = {
  format?: KineticFormat;
  content?: KineticContent;
  /** مشهد المستخدم: لو موجود، النصوص بتيجي منه مش من ملف الإعدادات. */
  scene?: Scene;
  /** مدة المشهد بالثواني: بتضغط خط البيتات (١٨ ثانية) على المدة دي. */
  durationSeconds?: number;
  /** اسم النمط على الكادر — بيتشال في فيديو المستخدم. */
  showStyleName?: boolean;
  /** HeroScale: حجم كلمة التأكيد في قلب الكادر. */
  heroScale?: number;
  /** RevealFrames: زمن دخول السطر من تحت القناع. */
  revealFrames?: number;
  /** PauseFrames: زمن السكتة الفعلية. */
  pauseFrames?: number;
};

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const OUT = Easing.bezier(0.16, 0.84, 0.24, 1);

const chars = (text: string): number => [...text].length;
/** عرض تقديري لنص عربي بخط IBM Plex Sans Arabic — يُستخدم لضبط المقاس على الكادر. */
const estWidth = (text: string, size: number): number => chars(text) * size * 0.6;
const fitSize = (text: string, base: number, available: number): number =>
  Math.max(28, Math.min(base, available / Math.max(1, chars(text) * 0.6)));

const MaskedLine: React.FC<{
  text: string;
  size: number;
  color: string;
  weight: number;
  progress: number;
  opacity?: number;
  letterSpacing?: string;
}> = ({text, size, color, weight, progress, opacity = 1, letterSpacing = '-0.02em'}) => (
  <div
    style={{
      height: size * 1.34,
      maxWidth: '100%',
      overflow: 'hidden',
      opacity,
      display: 'flex',
      alignItems: 'flex-end',
    }}
  >
    <div
      style={{
        fontFamily: KINETIC.type.display,
        fontSize: size,
        fontWeight: weight,
        color,
        lineHeight: 1,
        letterSpacing,
        whiteSpace: 'nowrap',
        paddingInline: size * 0.08,
        transform: `translateY(${(1 - progress) * size * 0.92}px)`,
      }}
    >
      {text}
    </div>
  </div>
);

export const KineticShowcase: React.FC<KineticShowcaseProps> = ({
  format = 'landscape',
  content: contentProp = defaultKineticContent,
  scene,
  durationSeconds,
  showStyleName = true,
  heroScale = KINETIC.controls.heroScale,
  revealFrames = KINETIC.controls.revealFrames,
  pauseFrames = KINETIC.controls.pauseFrames,
}) => {
  const frame = useCurrentFrame();
  const {width: W, height: H, fps} = useVideoConfig();
  const s = format === 'landscape' ? W / 1920 : W / 1080;
  const content = scene ? kineticFromScene(scene) : contentProp;
  const timeScale = durationSeconds ? Math.max(0.15, durationSeconds / KINETIC.durationSeconds) : 1;

  const at = (seconds: number): number => Math.round(seconds * timeScale * fps);
  const margin = W * 0.06;
  const vertical = format === 'vertical';
  const baseline = H * (vertical ? 0.62 : 0.72);

  const growStart = at(KINETIC.beats.grow.start);
  const holdStart = at(KINETIC.beats.hold.start);
  const silenceStart = at(KINETIC.beats.silence.start);

  // الكلمة البطلة: في الركن 76، ثم في القلب بمساحة نحو ثلثي العرض.
  const cornerSize = KINETIC.type.corner * s;
  const heroFit = Math.min(((vertical ? 0.84 : 0.62) * W) / (chars(content.hero) * 0.6), 640 * s) * heroScale;
  const grow = interpolate(frame, [growStart, growStart + 12], [0, 1], {...CLAMP, easing: OUT});
  const heroSize = cornerSize + (heroFit - cornerSize) * grow;
  const widthB = estWidth(content.hero, heroFit);
  const rightA = W - margin;
  const rightB = W / 2 + widthB / 2;
  const heroRightRaw = rightA + (rightB - rightA) * grow;
  const heroRight = Math.min(W - margin * 0.7, Math.max(margin + estWidth(content.hero, heroSize), heroRightRaw));
  const heroWidth = estWidth(content.hero, heroSize);

  const heroReveal = interpolate(frame, [0, revealFrames], [0.85, 1], {...CLAMP, easing: OUT});
  // نبضة واحدة عند المقطع المنبور: 108% في 3 إطارات ثم رجوع في 5.
  const pulse = interpolate(frame, [growStart + 12, growStart + 15, growStart + 20], [1, 1.04, 1], CLAMP);
  const heroScaleNow = (heroSize / cornerSize) * pulse;

  const whisperIn = interpolate(frame, [at(3.1), at(3.1) + revealFrames], [0, 1], {...CLAMP, easing: OUT});
  const whisperOut = interpolate(frame, [at(7.4), at(8.4)], [1, 0], CLAMP);
  const whisperSize = fitSize(content.whisper, KINETIC.type.supportMin * s, W - margin * 2);
  const lessonIn = interpolate(frame, [at(7.8), at(7.8) + revealFrames], [0, 1], {...CLAMP, easing: OUT});
  const lessonOut = interpolate(frame, [holdStart, holdStart + 8], [1, 0], CLAMP);
  const lessonSize = fitSize(content.lesson, KINETIC.type.supportMax * s, W - margin * 2);

  const silenceIn = interpolate(frame, [silenceStart + 4, silenceStart + 4 + revealFrames], [0, 1], {...CLAMP, easing: OUT});
  const silenceSize = fitSize(content.accent, KINETIC.type.supportMax * s * 1.15, W - margin * 2.4);
  const styleNameOpacity = interpolate(frame, [at(15.2), at(16.2)], [0, 1], CLAMP);
  const lineGrow = interpolate(frame, [silenceStart + 6, silenceStart + 26], [0, 1], {...CLAMP, easing: OUT});

  // سكتة فعلية: كل الحركة تقف أثناء PauseFrames قبل كلمة التأكيد.
  const pauseFreeze = frame >= holdStart && frame < holdStart + pauseFrames ? holdStart : frame;
  const silenceShift = interpolate(pauseFreeze, [holdStart + pauseFrames, holdStart + pauseFrames + 10], [0, 1], {
    ...CLAMP,
    easing: OUT,
  });

  // المقاس الرأسي بيحط السطر فوق الكلمة والتأكيد تحتها، عشان مفيش سطرين
  // بيتزاحموا على نفس خط الأساس لما العنوان يبقى طويل.
  const whisperBottom = vertical ? H - (baseline - heroSize * 1.12) : H - baseline;
  const whisperRight = vertical ? margin : W - (heroRight - heroWidth * 0.98);
  const lessonBottom = vertical
    ? H - (baseline - heroSize * 1.3 - whisperSize * 1.2)
    : H - baseline - lessonSize * 1.35;
  const accentBottom = vertical ? H - (baseline + silenceSize * 1.95) : H - baseline - silenceSize * 0.02;

  return (
    <AbsoluteFill style={{backgroundColor: KINETIC.palette.bg, overflow: 'hidden', direction: 'rtl'}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 78% 22%, rgba(255,147,81,0.10), transparent 55%), radial-gradient(circle at 20% 88%, rgba(255,241,217,0.06), transparent 60%)`,
        }}
      />

      {/* خط الأساس: يتحول إلى الخط الذي تقف عليه الجملة التالية. */}
      <div
        style={{
          position: 'absolute',
          bottom: H - baseline - 6 * s,
          right: margin,
          height: 2 * s,
          width: `${lineGrow * (W - margin * 2)}px`,
          background: KINETIC.palette.hairline,
        }}
      />

      {/* الكلمة البطلة */}
      <div
        style={{
          position: 'absolute',
          right: W - heroRight,
          bottom: H - baseline,
          width: heroWidth * 1.06,
          transformOrigin: `${heroWidth / 2}px 100%`,
          transform: `scale(${heroScaleNow / (heroSize / cornerSize)})`,
        }}
      >
        <MaskedLine text={content.hero} size={heroSize} color={KINETIC.palette.ink} weight={700} progress={heroReveal} />
      </div>

      {/* العبارة الصغيرة تقترب على نفس الخط */}
      <div
        style={{
          position: 'absolute',
          right: whisperRight,
          bottom: whisperBottom,
          opacity: whisperOut,
          transform: `translateX(${(1 - whisperIn) * 40 * s}px)`,
        }}
      >
        <MaskedLine
          text={content.whisper}
          size={whisperSize}
          color={KINETIC.palette.muted}
          weight={500}
          progress={whisperIn}
        />
      </div>

      {/* الدرس تحت الكلمة بوزن أخف */}
      <div
        style={{
          position: 'absolute',
          right: W - heroRight,
          bottom: lessonBottom,
          opacity: lessonOut,
        }}
      >
        <MaskedLine text={content.lesson} size={lessonSize} color={KINETIC.palette.muted} weight={400} progress={lessonIn} />
      </div>

      {/* كلمة التأكيد تهبط على خط الأساس */}
      <div
        style={{
          position: 'absolute',
          right: margin + (1 - silenceShift) * 90 * s,
          bottom: accentBottom,
          opacity: silenceShift,
        }}
      >
        <MaskedLine text={content.accent} size={silenceSize} color={KINETIC.palette.accent} weight={700} progress={silenceIn} />
      </div>

      {showStyleName && styleNameOpacity > 0 ? (
        <div
          style={{
            position: 'absolute',
            right: margin,
            bottom: margin * 0.7,
            display: 'flex',
            alignItems: 'baseline',
            gap: 14 * s,
            opacity: styleNameOpacity,
          }}
        >
          <span
            style={{
              fontFamily: KINETIC.type.display,
              fontSize: 30 * s,
              fontWeight: 500,
              color: KINETIC.palette.muted,
            }}
          >
            {content.styleNameAr}
          </span>
          <span
            dir="ltr"
            style={{
              fontFamily: KINETIC.type.display,
              fontSize: 30 * s,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: KINETIC.palette.ink,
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
