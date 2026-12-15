import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {Audio} from '@remotion/media';
import type {Project} from '../../schema/project';
import type {Storyboard, StoryboardBeat, VisualType} from '../../schema/storyboard';
import {storyboardSeconds} from '../../schema/storyboard';
import {skinFor, type Skin} from '../scenes/skins';
import {ensureFonts} from '../fonts';
import {musicGainAt, musicTrackById} from '../../schema/audioCatalog';
import type {SoundName} from '../scenes/sceneAudio';

ensureFonts();

/**
 * محرك المشاهد الديناميكي: الحركة بتتبني من الستوري بورد نفسه.
 *
 * كل بيت بيختار الفيجوال بتاعه (hero-word / stat-counter / checklist /
 * comparison / map-route / card-stack / chart-bars / quote / cta) وحركة
 * دخوله وانتقاله ومؤثره الصوتي حسب معنى المحتوى، وبيترسم جوّه جلد
 * النمط اللي المستخدم اختاره: الزجاج بانلز شفافة فوق أوربز متدرجة،
 * والتايبو كلمات مسطحة جريئة على خلفية صلبة من غير بانلز زجاجية،
 * وباقي الأنماط بنفس لوحتها وخطوطها. التصميم عمودي 1080x1920 أولًا،
 * وهوامش سخية ومقاسات خط بتتظبط على طول النص عشان مفيش قصّ على الحواف.
 */

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const OUT = Easing.bezier(0.16, 0.84, 0.24, 1);
const SOFT = {damping: 200, mass: 0.7} as const;
const POP = {damping: 13, stiffness: 190, mass: 0.8} as const;
const SNAPPY = {damping: 21, stiffness: 230, mass: 0.9} as const;

/** كل أبعاد التصميم بوحدات كادر 1080، وبتتضرب في s وقت الرسم. */
type Ctx = {
  beat: StoryboardBeat;
  skin: Skin;
  frame: number;
  fps: number;
  dur: number;
  s: number;
  isGlass: boolean;
  isKinetic: boolean;
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** تقدّم 0->1 بنعومة بين فريمين. */
const easeP = (frame: number, start: number, end: number): number =>
  interpolate(frame, [start, Math.max(start + 1, end)], [0, 1], {...CLAMP, easing: OUT});

/** تقدّم سبرينج يبدأ عند delay — ممكن يتجاوز 1 لحظيًا مع POP. */
const springP = (
  frame: number,
  fps: number,
  delay: number,
  config: {damping: number; stiffness?: number; mass?: number} = SOFT,
): number => spring({frame: frame - delay, fps, config});

const chars = (text: string): number => [...text].length;
const words = (text: string): string[] => text.split(/\s+/).filter(Boolean);

/**
 * مقاس خط يتظبط على طول النص: العنوان الطويل بيصغر بدل ما يتقصّ،
 * وأطول كلمة لوحدها لازم تفضل جوّه عرض المحتوى (860 وحدة تصميم).
 */
const fitHeadline = (text: string, base: number, min = 40): number => {
  const len = chars(text);
  const tier = len <= 14 ? 1 : len <= 24 ? 0.86 : len <= 38 ? 0.72 : len <= 55 ? 0.6 : 0.5;
  const longest = Math.max(1, ...words(text).map(chars));
  const byWord = 860 / (longest * 0.56);
  return Math.max(min, Math.min(base * tier, byWord));
};

/** مقاس لسطر واحد (قيمة/رابط) لازم يفضل على سطر واحد جوّه العرض المتاح. */
const fitLine = (text: string, base: number, avail = 840, min = 26): number =>
  Math.max(min, Math.min(base, avail / Math.max(1, chars(text) * 0.56)));

/** لون هيكس + شفافية -> rgba. لو اللون مش هيكس بيرجع زي ما هو. */
const hexA = (color: string, alpha: number): string => {
  const match = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return color;
  const value = parseInt(match[1], 16);
  return `rgba(${(value >> 16) & 255},${(value >> 8) & 255},${value & 255},${alpha})`;
};

/** تطبيع كلمة للمقارنة مع كلمة التأكيد (من غير تشكيل ولا ترقيم). */
const normalizeWord = (word: string): string =>
  word.replace(/[ً-ٰٟـ]/g, '').replace(/[.,!?؟،:؛"«»()[\]{}…]/g, '').trim();

const isEmphasis = (word: string, emphasis: string): boolean => {
  if (!emphasis.trim()) return false;
  const current = normalizeWord(word);
  if (!current) return false;
  // التأكيد ممكن يكون عبارة من كلمتين — كل كلمة فيها بتتلون.
  return words(emphasis).some((part) => {
    const target = normalizeWord(part);
    return target.length > 0 && (current === target || (target.length > 2 && current.includes(target)));
  });
};

/** أرقام عربية مشرقية/مغربية -> أرقام غربية للحساب، مع تذكّر الأسلوب. */
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const EASTERN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const toWesternDigits = (text: string): string =>
  text.replace(/[٠-٩۰-۹]/g, (digit) => {
    const arabic = ARABIC_DIGITS.indexOf(digit);
    return String(arabic >= 0 ? arabic : EASTERN_DIGITS.indexOf(digit));
  });
const toArabicDigits = (text: string): string =>
  text.replace(/[0-9]/g, (digit) => ARABIC_DIGITS[Number(digit)]);

type ParsedNumber = {value: number; prefix: string; suffix: string; decimals: number; arabic: boolean};

/** استخراج أول رقم من نص قيمة («٥٠٠+»، «3x»، «٪٩٠»، «1,200») مع اللي حواليه. */
const parseNumber = (text: string): ParsedNumber | null => {
  if (!text) return null;
  const arabic = /[٠-٩]/.test(text);
  const western = toWesternDigits(text);
  const match = /-?\d[\d,]*(?:\.\d+)?/.exec(western);
  if (!match) return null;
  const raw = match[0];
  const value = Number(raw.replace(/,/g, ''));
  if (!Number.isFinite(value)) return null;
  const decimals = raw.includes('.') ? raw.split('.')[1].length : 0;
  return {
    value,
    prefix: western.slice(0, match.index),
    suffix: western.slice(match.index + raw.length),
    decimals,
    arabic,
  };
};

/** تنسيق الرقم أثناء العدّ بنفس أسلوب الأصل (عشريات/فواصل/أرقام عربية). */
const formatCount = (parsed: ParsedNumber, current: number): string => {
  let body =
    parsed.decimals > 0
      ? current.toFixed(parsed.decimals)
      : String(Math.round(current));
  if (parsed.decimals === 0 && Math.abs(parsed.value) >= 10000) {
    body = Math.round(current).toLocaleString('en-US');
  }
  const text = `${parsed.prefix}${body}${parsed.suffix}`;
  return parsed.arabic ? toArabicDigits(text) : text;
};

/** توقيت ظهور العناصر — نفس الحساب للرسم ولصوت البوب المصاحب. */
const ITEM_BASE = 18;
const itemStep = (beat: StoryboardBeat, dur: number): number => {
  const count = Math.max(1, beat.items?.length ?? 0);
  const preferred = beat.motion === 'stagger' ? 14 : beat.motion === 'pop' ? 7 : 10;
  if (count <= 1) return preferred;
  const room = (dur * 0.6 - ITEM_BASE) / (count - 1);
  return Math.max(4, Math.min(preferred, room));
};
const itemStart = (beat: StoryboardBeat, index: number, dur: number): number =>
  Math.round(ITEM_BASE + index * itemStep(beat, dur));

/** فريم ضغطة زر الـCTA — الرسم والصوت متفقين عليه. */
const pressFrame = (dur: number): number =>
  Math.max(20, Math.min(64, Math.round(dur * 0.42)));

/** جلد احتياطي للأنماط القديمة اللي ملهاش skin (kinetic/modern/cinematic). */
const FALLBACK_SKINS: Record<string, Skin> = {
  kinetic: {
    id: 'kinetic', bg: '#0B0F19', ink: '#FFFFFF', muted: 'rgba(255,255,255,0.62)',
    accent: '#F5C451', accent2: '#FF6B6B', onAccent: '#0B0F19',
    surface: 'rgba(255,255,255,0.06)', border: 'rgba(255,255,255,0.2)',
    font: "'IBM Plex Sans Arabic', sans-serif", radius: 10, texture: 'type', layout: 'kinetic',
  },
  modern: {
    id: 'modern', bg: '#071018', ink: '#FFFFFF', muted: 'rgba(255,255,255,0.62)',
    accent: '#2EE6C5', accent2: '#3B82F6', onAccent: '#071018',
    surface: 'rgba(255,255,255,0.07)', border: 'rgba(255,255,255,0.18)',
    font: "'IBM Plex Sans Arabic', sans-serif", radius: 24, texture: 'glass', layout: 'glass',
  },
  cinematic: {
    id: 'cinematic', bg: '#050509', ink: '#F5F5FF', muted: 'rgba(245,245,255,0.6)',
    accent: '#A78BFA', accent2: '#22D3EE', onAccent: '#050509',
    surface: 'rgba(255,255,255,0.05)', border: 'rgba(255,255,255,0.16)',
    font: "'IBM Plex Sans Arabic', sans-serif", radius: 16, texture: 'glass', layout: 'glass',
  },
};

/**
 * سطح البانل حسب النمط: زجاج شفاف بلمعة داخلية وبلور، تايبو مسطح
 * بحدّ سميك وظل مزاح صلب، وباقي الأنماط سطحها الأصلي بظل ناعم.
 */
const panelStyle = (ctx: Ctx, accent = false): React.CSSProperties => {
  const {skin, s} = ctx;
  if (ctx.isGlass) {
    return {
      background: accent
        ? `linear-gradient(155deg, ${hexA(skin.accent, 0.3)}, ${hexA(skin.accent, 0.08)})`
        : 'linear-gradient(155deg, rgba(255,255,255,0.15), rgba(255,255,255,0.04))',
      border: `${1.5 * s}px solid ${accent ? hexA(skin.accent, 0.65) : skin.border}`,
      borderRadius: (skin.radius + 10) * s,
      boxShadow: `inset 0 ${1.5 * s}px 0 rgba(255,255,255,0.35), inset 0 ${-18 * s}px ${36 * s}px rgba(255,255,255,0.04), 0 ${26 * s}px ${60 * s}px rgba(0,0,0,0.38)`,
      backdropFilter: `blur(${16 * s}px) saturate(1.35)`,
    };
  }
  if (ctx.isKinetic) {
    return {
      background: accent ? skin.accent : skin.surface,
      border: `${3 * s}px solid ${accent ? skin.accent : hexA(skin.ink, 0.28)}`,
      borderRadius: 6 * s,
      boxShadow: `${10 * s}px ${10 * s}px 0 ${accent ? hexA(skin.accent2, 0.9) : hexA(skin.accent, 0.55)}`,
    };
  }
  return {
    background: accent ? hexA(skin.accent, 0.12) : skin.surface,
    border: `${1.5 * s}px solid ${accent ? hexA(skin.accent, 0.55) : skin.border}`,
    borderRadius: skin.radius * s,
    boxShadow: `0 ${18 * s}px ${44 * s}px rgba(0,0,0,0.1)`,
  };
};

/** قيمة/رقم/رابط باتجاه LTR جوّه نص عربي من غير ما يتلخبط ترتيبه. */
const Ltr: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <span dir="ltr" style={{display: 'inline-block', unicodeBidi: 'plaintext', ...style}}>
    {children}
  </span>
);

/** عنوان فيه كلمة التأكيد ملوّنة بلون النمط (وفي التايبو على بلوك صلب). */
const Highlighted: React.FC<{ctx: Ctx; text: string; size: number; align?: 'center' | 'right'}> = ({
  ctx,
  text,
  size,
  align = 'center',
}) => {
  const {skin, s} = ctx;
  return (
    <div
      style={{
        fontSize: size * s,
        fontWeight: 700,
        lineHeight: 1.32,
        color: skin.ink,
        textAlign: align,
        letterSpacing: ctx.isKinetic ? '-0.01em' : undefined,
      }}
    >
      {words(text).map((word, i) => {
        const hot = isEmphasis(word, ctx.beat.emphasis);
        return (
          <React.Fragment key={i}>
            {i > 0 ? ' ' : null}
            <span
              style={
                hot
                  ? ctx.isKinetic
                    ? {
                        background: skin.accent,
                        color: skin.onAccent,
                        padding: `0 ${14 * s}px`,
                        borderRadius: 6 * s,
                        boxDecorationBreak: 'clone',
                        WebkitBoxDecorationBreak: 'clone',
                      }
                    : {
                        color: skin.accent,
                        textShadow: ctx.isGlass ? `0 0 ${34 * s}px ${hexA(skin.accent, 0.55)}` : undefined,
                      }
                  : undefined
              }
            >
              {word}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};

/** ترويسة البيت: خط تمييز صغير + عنوان + سطر تحتي، بدخول متدرج. */
const Header: React.FC<{
  ctx: Ctx;
  align?: 'center' | 'right';
  base?: number;
  showSubline?: boolean;
  delay?: number;
}> = ({ctx, align = 'right', base = 78, showSubline = true, delay = 4}) => {
  const {beat, skin, frame, fps, s} = ctx;
  const enter = springP(frame, fps, delay, SNAPPY);
  const sub = easeP(frame, delay + 10, delay + 24);
  const centered = align === 'center';
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: centered ? 'center' : 'flex-start',
        gap: 20 * s,
        width: '100%',
      }}
    >
      <div
        style={{
          width: (ctx.isKinetic ? 120 : 72) * s * clamp01(enter),
          height: (ctx.isKinetic ? 14 : 9) * s,
          borderRadius: 99 * s,
          background: skin.accent,
          boxShadow: ctx.isGlass ? `0 0 ${26 * s}px ${hexA(skin.accent, 0.7)}` : undefined,
        }}
      />
      <div
        style={{
          opacity: clamp01(enter),
          transform: `translateY(${(1 - clamp01(enter)) * 44 * s}px)`,
          width: '100%',
        }}
      >
        <Highlighted ctx={ctx} text={beat.headline} size={fitHeadline(beat.headline, base)} align={align} />
      </div>
      {showSubline && beat.subline ? (
        <div
          style={{
            opacity: sub,
            transform: `translateY(${(1 - sub) * 26 * s}px)`,
            fontSize: fitLine(beat.subline, 37, 860, 28) * s,
            fontWeight: 500,
            lineHeight: 1.55,
            color: skin.muted,
            textAlign: align,
            maxWidth: 860 * s,
          }}
        >
          {beat.subline}
        </div>
      ) : null}
    </div>
  );
};

/** شرائح صغيرة لعناصر إضافية (قيمة + تسمية) تحت المحتوى الأساسي. */
const Chips: React.FC<{ctx: Ctx; items: StoryboardBeat['items']; delay?: number}> = ({
  ctx,
  items,
  delay = 26,
}) => {
  const {skin, frame, fps, s} = ctx;
  if (items.length === 0) return null;
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 16 * s,
        width: '100%',
      }}
    >
      {items.slice(0, 4).map((item, i) => {
        const p = springP(frame, fps, delay + i * 6, POP);
        return (
          <div
            key={i}
            style={{
              ...panelStyle(ctx),
              padding: `${14 * s}px ${26 * s}px`,
              borderRadius: 99 * s,
              display: 'flex',
              alignItems: 'center',
              gap: 14 * s,
              opacity: clamp01(p),
              transform: `scale(${0.7 + 0.3 * p})`,
              fontSize: 33 * s,
              fontWeight: 600,
              color: skin.ink,
              whiteSpace: 'nowrap',
            }}
          >
            {item.value ? (
              <Ltr style={{color: skin.accent, fontWeight: 700}}>{item.value}</Ltr>
            ) : null}
            <span>{item.label}</span>
          </div>
        );
      })}
    </div>
  );
};

/**
 * خلفية البيت حسب خامة النمط: أوربز متدرجة ناعمة للزجاج، أشكال صلبة
 * جريئة للتايبو، وشبكة/نقط/ورق/خريطة لباقي الأنماط — كلها بتتحرك
 * ببطء عشان الكادر يفضل حي من غير ما يزاحم النص.
 */
const Backdrop: React.FC<{ctx: Ctx; index: number}> = ({ctx, index}) => {
  const {skin, frame, s} = ctx;
  const drift = Math.sin(frame / 55 + index * 1.7);
  const drift2 = Math.cos(frame / 70 + index * 2.3);
  return (
    <AbsoluteFill style={{backgroundColor: skin.bg, overflow: 'hidden'}}>
      {ctx.isGlass ? (
        <>
          <AbsoluteFill
            style={{
              background: `linear-gradient(180deg, ${hexA(skin.accent, 0.1)} 0%, transparent 42%, ${hexA(skin.accent2, 0.12)} 100%)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 780 * s, height: 780 * s, borderRadius: '50%',
              top: (-260 + drift * 36) * s, insetInlineStart: -220 * s,
              background: `radial-gradient(circle, ${hexA(skin.accent, 0.5)} 0%, transparent 68%)`,
              filter: `blur(${70 * s}px)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 680 * s, height: 680 * s, borderRadius: '50%',
              bottom: (-240 + drift2 * 30) * s, insetInlineEnd: -200 * s,
              background: `radial-gradient(circle, ${hexA(skin.accent2, 0.45)} 0%, transparent 68%)`,
              filter: `blur(${76 * s}px)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 420 * s, height: 420 * s, borderRadius: '50%',
              top: (760 + drift2 * 44) * s, insetInlineEnd: -160 * s,
              background: `radial-gradient(circle, ${hexA(skin.accent, 0.28)} 0%, transparent 68%)`,
              filter: `blur(${60 * s}px)`,
            }}
          />
        </>
      ) : null}
      {ctx.isKinetic ? (
        <>
          <div
            style={{
              position: 'absolute', width: 620 * s, height: 620 * s, borderRadius: '50%',
              top: -300 * s, insetInlineEnd: -240 * s,
              border: `${26 * s}px solid ${hexA(skin.accent, 0.32)}`,
              transform: `translateY(${drift * 18 * s}px)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 300 * s, height: 44 * s,
              bottom: 300 * s, insetInlineStart: -70 * s,
              background: skin.accent, opacity: 0.85,
              transform: `rotate(-24deg) translateX(${drift2 * 22 * s}px)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 92 * s, height: 92 * s,
              top: 330 * s, insetInlineStart: 64 * s,
              background: hexA(skin.accent2, 0.9),
              transform: `rotate(${18 + drift * 7}deg)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 34 * s, height: 34 * s, borderRadius: '50%',
              bottom: 520 * s, insetInlineEnd: 92 * s, background: skin.ink, opacity: 0.8,
            }}
          />
        </>
      ) : null}
      {!ctx.isGlass && !ctx.isKinetic ? (
        <>
          <AbsoluteFill
            style={{
              background:
                skin.texture === 'dots'
                  ? `radial-gradient(${hexA(skin.ink, 0.16)} ${1.8 * s}px, transparent ${2 * s}px)`
                  : `linear-gradient(${skin.border} 1px, transparent 1px), linear-gradient(90deg, ${skin.border} 1px, transparent 1px)`,
              backgroundSize:
                skin.texture === 'dots' ? `${34 * s}px ${34 * s}px` : `${92 * s}px ${92 * s}px`,
              opacity: skin.texture === 'paper' ? 0.35 : 0.55,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 720 * s, height: 720 * s, borderRadius: '50%',
              top: (-300 + drift * 26) * s, insetInlineEnd: -260 * s,
              background: `radial-gradient(circle, ${hexA(skin.accent, 0.2)} 0%, transparent 68%)`,
              filter: `blur(${64 * s}px)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 560 * s, height: 560 * s, borderRadius: '50%',
              bottom: (-260 + drift2 * 22) * s, insetInlineStart: -220 * s,
              background: `radial-gradient(circle, ${hexA(skin.accent2, 0.16)} 0%, transparent 68%)`,
              filter: `blur(${70 * s}px)`,
            }}
          />
        </>
      ) : null}
    </AbsoluteFill>
  );
};

/** ١) كلمة البطل: العنوان كلمة كلمة، وكلمة التأكيد بتنبض بلون النمط. */
const HeroWord: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, s} = ctx;
  const list = words(beat.headline);
  const size = fitHeadline(beat.headline, 164, 56);
  const stagger = beat.motion === 'stagger' ? 8 : beat.motion === 'pop' ? 4 : 6;
  const subDelay = 8 + list.length * stagger + 6;
  const sub = easeP(frame, subDelay, subDelay + 16);
  const ring = easeP(frame, 2, 30);
  return (
    <div
      style={{
        position: 'relative', width: '100%', display: 'flex', flexDirection: 'column',
        alignItems: 'center', gap: 44 * s, textAlign: 'center',
      }}
    >
      <div
        style={{
          position: 'absolute', width: 760 * s, height: 760 * s, borderRadius: '50%',
          top: '46%', left: '50%',
          border: `${2.5 * s}px solid ${hexA(skin.accent, ctx.isKinetic ? 0.4 : 0.3)}`,
          transform: `translate(-50%, -50%) scale(${0.72 + 0.28 * ring})`,
          opacity: ring * 0.9, pointerEvents: 'none',
        }}
      />
      <div
        style={{
          fontSize: size * s, fontWeight: 700, lineHeight: 1.3, color: skin.ink,
          letterSpacing: ctx.isKinetic ? '-0.015em' : undefined, maxWidth: 900 * s,
        }}
      >
        {list.map((word, i) => {
          const p = springP(frame, fps, 6 + i * stagger, beat.motion === 'pop' ? POP : SNAPPY);
          const hot = isEmphasis(word, beat.emphasis);
          const pulse = hot ? 1 + 0.055 * Math.sin(Math.max(0, frame - subDelay) / 7) : 1;
          return (
            <React.Fragment key={i}>
              {i > 0 ? ' ' : null}
              <span
                style={{
                  display: 'inline-block',
                  opacity: clamp01(p),
                  transform: `translateY(${(1 - clamp01(p)) * 84 * s}px) rotate(${(1 - clamp01(p)) * (i % 2 ? 3 : -3)}deg) scale(${(0.82 + 0.18 * p) * pulse})`,
                  ...(hot
                    ? ctx.isKinetic
                      ? {
                          background: skin.accent, color: skin.onAccent,
                          padding: `0 ${22 * s}px`, borderRadius: 10 * s,
                          boxShadow: `${12 * s}px ${12 * s}px 0 ${hexA(skin.accent2, 0.9)}`,
                        }
                      : {
                          color: skin.accent,
                          textShadow: ctx.isGlass
                            ? `0 0 ${44 * s}px ${hexA(skin.accent, 0.65)}`
                            : undefined,
                        }
                    : null),
                }}
              >
                {word}
              </span>
            </React.Fragment>
          );
        })}
      </div>
      <div
        style={{
          width: 150 * s * sub, height: (ctx.isKinetic ? 14 : 9) * s, borderRadius: 99 * s,
          background: skin.accent,
          boxShadow: ctx.isGlass ? `0 0 ${26 * s}px ${hexA(skin.accent, 0.7)}` : undefined,
        }}
      />
      {beat.subline ? (
        <div
          style={{
            opacity: sub,
            transform: `translateY(${(1 - sub) * 30 * s}px)`,
            fontSize: fitLine(beat.subline, 42, 860, 30) * s,
            fontWeight: 500, lineHeight: 1.55, color: skin.muted, maxWidth: 860 * s,
          }}
        >
          {beat.subline}
        </div>
      ) : null}
      <Chips ctx={ctx} items={beat.items ?? []} delay={subDelay + 8} />
    </div>
  );
};

/** ٢) رقم بيعدّ: القيمة الكبيرة بتعدّ لفوق جوّه حلقة بتترسم حواليها. */
const StatCounter: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, dur, s} = ctx;
  const raw = beat.bigValue || beat.items?.[0]?.value || '';
  const parsed = parseNumber(raw);
  const countEnd = beat.motion === 'count'
    ? Math.min(dur - 10, Math.round(fps * 1.7))
    : Math.min(dur - 12, Math.round(fps * 1.25));
  const rawP = easeP(frame, 12, Math.max(24, countEnd));
  const countP = 1 - Math.pow(1 - rawP, 3);
  const shown = parsed ? formatCount(parsed, parsed.value * countP) : raw;
  const pop = springP(frame, fps, 6, POP);
  const label = easeP(frame, 16, 34);
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const angle = -Math.PI / 2 + countP * Math.PI * 2;
  const extraItems = beat.bigValue ? (beat.items ?? []) : (beat.items ?? []).slice(1);
  return (
    <div
      style={{
        width: '100%', display: 'flex', flexDirection: 'column',
        alignItems: 'center', gap: 40 * s, textAlign: 'center',
      }}
    >
      <div style={{position: 'relative', width: 600 * s, height: 600 * s}}>
        <svg width={600 * s} height={600 * s} viewBox="0 0 200 200" style={{display: 'block'}}>
          <circle cx="100" cy="100" r={radius} fill="none" stroke={skin.border} strokeWidth="5" />
          <circle
            cx="100" cy="100" r={radius} fill="none" stroke={skin.accent} strokeWidth="9"
            strokeLinecap="round" strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - countP)}
            transform="rotate(-90 100 100)"
            style={ctx.isGlass ? {filter: `drop-shadow(0 0 ${10 * s}px ${hexA(skin.accent, 0.8)})`} : undefined}
          />
          {countP > 0.02 ? (
            <circle
              cx={100 + radius * Math.cos(angle)} cy={100 + radius * Math.sin(angle)} r="7"
              fill={skin.accent2}
            />
          ) : null}
        </svg>
        <div
          style={{
            position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
            justifyContent: 'center', padding: `0 ${52 * s}px`,
          }}
        >
          <Ltr
            style={{
              fontSize: fitLine(shown || raw, 190, 470, 54) * s,
              fontWeight: 700, lineHeight: 1.1, color: skin.ink,
              transform: `scale(${0.8 + 0.2 * pop})`, opacity: clamp01(pop),
              textShadow: ctx.isGlass ? `0 0 ${40 * s}px ${hexA(skin.accent, 0.45)}` : undefined,
            }}
          >
            {shown}
          </Ltr>
        </div>
      </div>
      <div
        style={{
          opacity: label, transform: `translateY(${(1 - label) * 34 * s}px)`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 * s,
          width: '100%',
        }}
      >
        <Highlighted
          ctx={ctx} text={beat.headline}
          size={fitHeadline(beat.headline, 72)} align="center"
        />
        {beat.subline ? (
          <div
            style={{
              fontSize: fitLine(beat.subline, 37, 840, 28) * s, fontWeight: 500,
              lineHeight: 1.55, color: skin.muted, maxWidth: 840 * s,
            }}
          >
            {beat.subline}
          </div>
        ) : null}
      </div>
      <Chips ctx={ctx} items={extraItems} delay={Math.round(countEnd * 0.7)} />
    </div>
  );
};

/** ٣) قائمة تحقق: صفوف بتظهر وعلامة الصح بتترسم جوّه دايرتها بالترتيب. */
const Checklist: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, dur, s} = ctx;
  const items = (beat.items ?? []).slice(0, 5);
  const compact = items.length >= 4;
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', gap: 52 * s}}>
      <Header ctx={ctx} />
      <div style={{display: 'flex', flexDirection: 'column', gap: (compact ? 20 : 26) * s}}>
        {items.map((item, i) => {
          const start = itemStart(beat, i, dur);
          const p = springP(frame, fps, start, SNAPPY);
          const draw = easeP(frame, start + 6, start + 22);
          const checkDraw = easeP(frame, start + 13, start + 24);
          const circleLen = 2 * Math.PI * 26;
          const rowHot = draw > 0.6 && !ctx.isKinetic;
          return (
            <div
              key={i}
              style={{
                ...panelStyle(ctx, rowHot),
                display: 'flex', alignItems: 'center', gap: 26 * s,
                padding: `${(compact ? 26 : 32) * s}px ${34 * s}px`,
                opacity: clamp01(p),
                transform: `translateX(${(1 - clamp01(p)) * 90 * s}px)`,
              }}
            >
              <svg
                width={68 * s} height={68 * s} viewBox="0 0 64 64"
                style={{flexShrink: 0, display: 'block'}}
              >
                <circle cx="32" cy="32" r="26" fill={hexA(skin.accent, 0.14 * draw)} />
                <circle
                  cx="32" cy="32" r="26" fill="none" stroke={skin.accent} strokeWidth="5"
                  strokeLinecap="round" strokeDasharray={circleLen}
                  strokeDashoffset={circleLen * (1 - draw)}
                  transform="rotate(-90 32 32)"
                />
                <path
                  d="M20 33 L29 42 L45 23" fill="none" stroke={skin.accent} strokeWidth="6.5"
                  strokeLinecap="round" strokeLinejoin="round"
                  strokeDasharray="38" strokeDashoffset={38 * (1 - checkDraw)}
                />
              </svg>
              <div style={{flex: 1, minWidth: 0, textAlign: 'right'}}>
                <div
                  style={{
                    fontSize: fitLine(item.label, compact ? 42 : 46, 560, 30) * s,
                    fontWeight: 700, lineHeight: 1.35,
                    color: skin.ink,
                  }}
                >
                  {item.label}
                </div>
                {item.note ? (
                  <div
                    style={{
                      fontSize: 31 * s, fontWeight: 500, lineHeight: 1.45, marginTop: 6 * s,
                      color: skin.muted,
                    }}
                  >
                    {item.note}
                  </div>
                ) : null}
              </div>
              {item.value ? (
                <Ltr
                  style={{
                    fontSize: fitLine(item.value, 44, 190, 28) * s, fontWeight: 700,
                    color: skin.accent,
                    opacity: draw, flexShrink: 0,
                  }}
                >
                  {item.value}
                </Ltr>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** ٤) مقارنة: بانلين بيتزحلقوا من الجنبين، والكسبان بياخد لون التمييز. */
const Comparison: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, dur, s} = ctx;
  const items = beat.items ?? [];
  const pair = items.slice(0, 2);
  const values = pair.map((item) => parseNumber(item.value ?? '')?.value ?? null);
  const winner =
    pair.length < 2 ? 0
    : values[0] !== null && values[1] !== null
      ? values[1] >= values[0] ? 1 : 0
      : 1;
  const vs = springP(frame, fps, itemStart(beat, 1, dur) + 8, POP);
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', gap: 56 * s}}>
      <Header ctx={ctx} align="center" />
      <div style={{position: 'relative', display: 'flex', gap: 30 * s, alignItems: 'stretch'}}>
        {pair.map((item, i) => {
          const start = itemStart(beat, i, dur);
          const p = springP(frame, fps, start, SNAPPY);
          const isWinner = i === winner;
          const settle = easeP(frame, start + 16, start + 34);
          const fromSide = i === 0 ? 130 : -130;
          const flip = beat.motion === 'flip' ? (1 - clamp01(p)) * (i === 0 ? 52 : -52) : 0;
          const inkOnPanel = ctx.isKinetic && isWinner ? skin.onAccent : skin.ink;
          return (
            <div
              key={i}
              style={{
                ...panelStyle(ctx, isWinner),
                flex: 1, minWidth: 0, minHeight: 520 * s,
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                justifyContent: 'center', gap: 24 * s, textAlign: 'center',
                padding: `${44 * s}px ${30 * s}px`,
                opacity: clamp01(p) * (isWinner ? 1 : 0.82),
                transform: `perspective(${1200 * s}px) translateX(${(1 - clamp01(p)) * fromSide * s}px) rotateY(${flip}deg) scale(${isWinner ? 0.96 + 0.07 * settle : 0.98})`,
                filter: isWinner ? undefined : 'saturate(0.55)',
              }}
            >
              <div
                style={{
                  width: 74 * s, height: 74 * s, borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: isWinner ? skin.accent : 'transparent',
                  border: `${3 * s}px solid ${isWinner ? skin.accent : skin.border}`,
                  color: isWinner ? skin.onAccent : skin.muted,
                  fontSize: 38 * s, fontWeight: 700, lineHeight: 1,
                  transform: `scale(${0.6 + 0.4 * settle})`, opacity: settle,
                }}
              >
                {isWinner ? '✓' : '✕'}
              </div>
              <div
                style={{
                  fontSize: fitLine(item.label, 44, 350, 30) * s, fontWeight: 700,
                  lineHeight: 1.35, color: inkOnPanel,
                }}
              >
                {item.label}
              </div>
              {item.value ? (
                <Ltr
                  style={{
                    fontSize: fitLine(item.value, 104, 360, 44) * s, fontWeight: 700,
                    lineHeight: 1.1,
                    color: ctx.isKinetic && isWinner ? skin.onAccent : isWinner ? skin.accent : skin.muted,
                    textShadow:
                      ctx.isGlass && isWinner
                        ? `0 0 ${36 * s}px ${hexA(skin.accent, 0.6)}`
                        : undefined,
                  }}
                >
                  {item.value}
                </Ltr>
              ) : null}
              {item.note ? (
                <div
                  style={{
                    fontSize: 32 * s, fontWeight: 500, lineHeight: 1.5,
                    color: ctx.isKinetic && isWinner ? hexA(skin.onAccent, 0.78) : skin.muted,
                  }}
                >
                  {item.note}
                </div>
              ) : null}
            </div>
          );
        })}
        {pair.length === 2 ? (
          <div
            style={{
              position: 'absolute', top: '50%', left: '50%', zIndex: 3,
              width: 118 * s, height: 118 * s, borderRadius: '50%',
              background: skin.accent, color: skin.onAccent,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 42 * s, fontWeight: 700, letterSpacing: '0.02em',
              border: `${5 * s}px solid ${skin.bg}`,
              boxShadow: ctx.isGlass
                ? `0 0 ${40 * s}px ${hexA(skin.accent, 0.65)}`
                : `0 ${16 * s}px ${36 * s}px rgba(0,0,0,0.22)`,
              opacity: clamp01(vs),
              transform: `translate(-50%, -50%) scale(${0.4 + 0.6 * vs}) rotate(${(1 - clamp01(vs)) * -24}deg)`,
            }}
          >
            <Ltr>VS</Ltr>
          </div>
        ) : null}
      </div>
      <Chips ctx={ctx} items={items.slice(2)} delay={itemStart(beat, 2, dur)} />
    </div>
  );
};

/** نقاط المسار على الخريطة (viewBox 800x660) — البداية يمين تحت، والوصول شمال فوق. */
const ROUTE_POINTS = [
  {x: 648, y: 548},
  {x: 512, y: 442},
  {x: 392, y: 352},
  {x: 272, y: 238},
  {x: 168, y: 142},
];

/** ٥) خريطة ومسار: الطريق بيترسم، والدبوس بينزل على نقطة الوصول. */
const MapRoute: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, dur, s} = ctx;
  const items = (beat.items ?? []).slice(0, 4);
  const drawEnd = beat.motion === 'draw'
    ? Math.min(dur - 14, Math.round(fps * 1.9))
    : Math.min(dur - 16, Math.round(fps * 1.5));
  const route = easeP(frame, 14, Math.max(30, drawEnd));
  const pinStart = Math.max(24, drawEnd - 6);
  const pinDrop = spring({frame: frame - pinStart, fps, config: {damping: 11, stiffness: 170, mass: 0.9}});
  const pulse = ((frame - pinStart) % 48) / 48;
  const end = ROUTE_POINTS[ROUTE_POINTS.length - 1];
  const start = ROUTE_POINTS[0];
  const chipPoint = (i: number): {x: number; y: number} => {
    if (items.length <= 1) return end;
    const index = Math.round((i / (items.length - 1)) * (ROUTE_POINTS.length - 1));
    return ROUTE_POINTS[index];
  };
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', gap: 48 * s}}>
      <Header ctx={ctx} />
      <div
        style={{
          ...panelStyle(ctx),
          position: 'relative', width: '100%', aspectRatio: '800 / 660',
          overflow: 'hidden', padding: 0,
        }}
      >
        <svg
          viewBox="0 0 800 660" width="100%" height="100%"
          style={{display: 'block', position: 'absolute', inset: 0}}
        >
          {Array.from({length: 9}, (_, i) => (
            <line
              key={`v${i}`} x1={i * 100} y1="0" x2={i * 100} y2="660"
              stroke={skin.border} strokeWidth="1.5"
            />
          ))}
          {Array.from({length: 7}, (_, i) => (
            <line
              key={`h${i}`} x1="0" y1={i * 110} x2="800" y2={i * 110}
              stroke={skin.border} strokeWidth="1.5"
            />
          ))}
          <rect x="56" y="392" width="170" height="118" rx="14" fill={hexA(skin.accent2, 0.14)} />
          <rect x="548" y="70" width="196" height="132" rx="14" fill={hexA(skin.accent, 0.12)} />
          <rect x="452" y="492" width="150" height="104" rx="14" fill={hexA(skin.ink, 0.07)} />
          <circle cx="700" cy="560" r="72" fill={hexA(skin.accent2, 0.16)} />
          <path
            d="M-20 250 C 180 210, 300 300, 520 262 S 760 190, 830 220"
            fill="none" stroke={skin.border} strokeWidth="17" strokeLinecap="round"
          />
          <path
            d="M120 -20 C 170 160, 90 330, 190 500 S 250 640, 240 690"
            fill="none" stroke={skin.border} strokeWidth="13" strokeLinecap="round"
          />
          <path
            d="M-20 590 C 220 540, 430 620, 830 520"
            fill="none" stroke={skin.border} strokeWidth="13" strokeLinecap="round"
          />
          <path
            d={`M ${start.x} ${start.y} C 580 500, 540 470, 512 442 C 470 400, 430 385, 392 352 C 345 310, 310 275, 272 238 C 235 202, 200 168, ${end.x} ${end.y}`}
            fill="none" stroke={hexA(skin.accent, 0.25)} strokeWidth="17" strokeLinecap="round"
          />
          <path
            d={`M ${start.x} ${start.y} C 580 500, 540 470, 512 442 C 470 400, 430 385, 392 352 C 345 310, 310 275, 272 238 C 235 202, 200 168, ${end.x} ${end.y}`}
            fill="none" stroke={skin.accent} strokeWidth="9" strokeLinecap="round"
            strokeDasharray="100" pathLength={100}
            strokeDashoffset={100 * (1 - route)}
            style={ctx.isGlass ? {filter: `drop-shadow(0 0 ${8 * s}px ${hexA(skin.accent, 0.85)})`} : undefined}
          />
          <circle cx={start.x} cy={start.y} r="15" fill={skin.bg} stroke={skin.accent} strokeWidth="7" />
          {frame > pinStart ? (
            <>
              <circle
                cx={end.x} cy={end.y} r={20 + pulse * 52} fill="none"
                stroke={skin.accent} strokeWidth="4" opacity={0.55 * (1 - pulse)}
              />
              <g
                transform={`translate(${end.x} ${end.y + (1 - pinDrop) * -150}) scale(${0.7 + 0.3 * clamp01(pinDrop)})`}
                opacity={clamp01(pinDrop)}
              >
                <path
                  d="M0 0 C -30 -34, -38 -52, -38 -74 A 38 38 0 1 1 38 -74 C 38 -52, 30 -34, 0 0 Z"
                  fill={skin.accent}
                  style={ctx.isGlass ? {filter: `drop-shadow(0 0 ${12 * s}px ${hexA(skin.accent, 0.8)})`} : undefined}
                />
                <circle cx="0" cy="-74" r="16" fill={skin.onAccent} />
              </g>
            </>
          ) : null}
        </svg>
        {items.map((item, i) => {
          const point = chipPoint(i);
          const p = springP(frame, fps, itemStart(beat, i, dur), POP);
          const isEnd = i === items.length - 1;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: `${(point.x / 800) * 100}%`,
                top: `${(point.y / 660) * 100}%`,
                transform: `${isEnd ? 'translate(12%, -195%)' : 'translate(-50%, -150%)'} scale(${0.6 + 0.4 * p})`,
                opacity: clamp01(p),
                background: isEnd ? skin.accent : ctx.isGlass ? 'rgba(20,18,40,0.72)' : skin.surface,
                color: isEnd ? skin.onAccent : skin.ink,
                border: `${1.5 * s}px solid ${isEnd ? skin.accent : skin.border}`,
                borderRadius: 99 * s,
                padding: `${11 * s}px ${24 * s}px`,
                fontSize: fitLine(item.label, 33, 300, 24) * s,
                fontWeight: 700, whiteSpace: 'nowrap', lineHeight: 1.3,
                boxShadow: `0 ${14 * s}px ${32 * s}px rgba(0,0,0,0.2)`,
                backdropFilter: ctx.isGlass ? `blur(${10 * s}px)` : undefined,
                display: 'flex', gap: 12 * s, alignItems: 'center',
              }}
            >
              <span>{item.label}</span>
              {item.value ? <Ltr style={{opacity: 0.85}}>{item.value}</Ltr> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** ٦) كروت متراكبة: كل كارت بيقلب ويدخل فوق اللي قبله بميل خفيف. */
const CardStack: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, dur, s} = ctx;
  const items = (beat.items ?? []).slice(0, 4);
  const cardH = items.length >= 4 ? 196 : 224;
  const overlap = 52;
  const totalH = items.length > 0 ? cardH + (items.length - 1) * (cardH - overlap) : 0;
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', gap: 52 * s}}>
      <Header ctx={ctx} />
      <div style={{position: 'relative', width: '100%', height: totalH * s}}>
        {items.map((item, i) => {
          const start = itemStart(beat, i, dur);
          const p = springP(frame, fps, start, SNAPPY);
          const isFront = i === items.length - 1;
          const tilt = (i - (items.length - 1) / 2) * 1.7;
          const flipAngle = beat.motion === 'flip' || beat.motion === 'stagger'
            ? (1 - clamp01(p)) * -58
            : (1 - clamp01(p)) * -22;
          const inkOnCard = ctx.isKinetic && isFront ? skin.onAccent : skin.ink;
          return (
            <div
              key={i}
              style={{
                ...panelStyle(ctx, isFront),
                position: 'absolute', left: 0, right: 0,
                top: i * (cardH - overlap) * s, height: cardH * s,
                zIndex: i + 1,
                display: 'flex', alignItems: 'center', gap: 28 * s,
                padding: `${30 * s}px ${38 * s}px`,
                opacity: clamp01(p),
                transform: `perspective(${1300 * s}px) translateY(${(1 - clamp01(p)) * 110 * s}px) rotateX(${flipAngle}deg) rotate(${tilt * clamp01(p)}deg)`,
                transformOrigin: 'center bottom',
              }}
            >
              <div
                style={{
                  width: 76 * s, height: 76 * s, borderRadius: ctx.isKinetic ? 8 * s : '50%',
                  flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: isFront ? skin.accent : hexA(skin.accent, 0.16),
                  color: isFront ? skin.onAccent : skin.accent,
                  fontSize: 38 * s, fontWeight: 700,
                }}
              >
                <Ltr>{i + 1}</Ltr>
              </div>
              <div style={{flex: 1, minWidth: 0, textAlign: 'right'}}>
                <div
                  style={{
                    fontSize: fitLine(item.label, 47, 520, 30) * s, fontWeight: 700,
                    lineHeight: 1.32, color: inkOnCard,
                  }}
                >
                  {item.label}
                </div>
                {item.note ? (
                  <div
                    style={{
                      fontSize: 31 * s, fontWeight: 500, lineHeight: 1.45, marginTop: 6 * s,
                      color: ctx.isKinetic && isFront ? hexA(skin.onAccent, 0.78) : skin.muted,
                    }}
                  >
                    {item.note}
                  </div>
                ) : null}
              </div>
              {item.value ? (
                <Ltr
                  style={{
                    fontSize: fitLine(item.value, 62, 230, 34) * s, fontWeight: 700,
                    lineHeight: 1.1, flexShrink: 0,
                    color: ctx.isKinetic && isFront ? skin.onAccent : skin.accent,
                  }}
                >
                  {item.value}
                </Ltr>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** ٧) أعمدة بيانية: كل عمود بيكبر على قد قيمته، والأعلى بلون التمييز. */
const ChartBars: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, dur, s} = ctx;
  const items = (beat.items ?? []).slice(0, 5);
  const parsed = items.map((item) => parseNumber(item.value ?? '')?.value ?? null);
  const max = Math.max(1, ...parsed.map((value) => Math.abs(value ?? 0)));
  const tallest = parsed.indexOf(Math.max(...parsed.map((value) => value ?? -Infinity)));
  const chartH = 620;
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', gap: 52 * s}}>
      <Header ctx={ctx} />
      <div style={{position: 'relative', width: '100%'}}>
        {[0.25, 0.5, 0.75, 1].map((level) => (
          <div
            key={level}
            style={{
              position: 'absolute', left: 0, right: 0,
              bottom: (level * chartH + 74) * s,
              borderTop: `${1.5 * s}px dashed ${skin.border}`,
            }}
          />
        ))}
        <div
          style={{
            display: 'flex', alignItems: 'flex-end', gap: 34 * s,
            height: (chartH + 74) * s, padding: `0 ${18 * s}px`,
          }}
        >
          {items.map((item, i) => {
            const start = itemStart(beat, i, dur);
            const grow = springP(frame, fps, start, {damping: 24, stiffness: 120, mass: 1});
            const ratio = parsed[i] !== null
              ? Math.max(0.1, Math.abs(parsed[i] as number) / max)
              : 0.42 + ((i * 29) % 40) / 100;
            const isTop = i === tallest && parsed[i] !== null;
            const labelIn = easeP(frame, start + 10, start + 24);
            return (
              <div
                key={i}
                style={{
                  flex: 1, minWidth: 0, height: '100%',
                  display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'flex-end', gap: 18 * s,
                }}
              >
                {item.value ? (
                  <Ltr
                    style={{
                      fontSize: fitLine(item.value, 46, 170, 28) * s, fontWeight: 700,
                      lineHeight: 1.1, opacity: labelIn,
                      transform: `translateY(${(1 - labelIn) * 18 * s}px)`,
                      color: isTop ? skin.accent : skin.ink,
                    }}
                  >
                    {item.value}
                  </Ltr>
                ) : (
                  <div style={{height: 52 * s}} />
                )}
                <div
                  style={{
                    width: '100%', maxWidth: 150 * s,
                    height: Math.max(10, ratio * chartH * clamp01(grow)) * s,
                    borderRadius: ctx.isKinetic ? `${6 * s}px ${6 * s}px 0 0` : `${20 * s}px ${20 * s}px ${6 * s}px ${6 * s}px`,
                    background: isTop
                      ? `linear-gradient(180deg, ${skin.accent}, ${hexA(skin.accent, 0.72)})`
                      : ctx.isGlass
                        ? `linear-gradient(180deg, ${hexA(skin.accent2, 0.75)}, ${hexA(skin.accent2, 0.3)})`
                        : hexA(skin.accent2, 0.55),
                    border: ctx.isGlass ? `${1.5 * s}px solid ${hexA(skin.accent, 0.4)}` : undefined,
                    boxShadow: ctx.isGlass
                      ? `inset 0 ${1.5 * s}px 0 rgba(255,255,255,0.4), 0 0 ${30 * s}px ${hexA(isTop ? skin.accent : skin.accent2, 0.35)}`
                      : ctx.isKinetic
                        ? `${8 * s}px ${8 * s}px 0 ${hexA(skin.ink, 0.22)}`
                        : undefined,
                  }}
                />
              </div>
            );
          })}
        </div>
        <div
          style={{
            height: 4 * s, borderRadius: 99 * s, background: hexA(skin.ink, 0.32),
            marginTop: 0,
          }}
        />
        <div style={{display: 'flex', gap: 34 * s, padding: `${20 * s}px ${18 * s}px 0`}}>
          {items.map((item, i) => {
            const labelIn = easeP(frame, itemStart(beat, i, dur) + 6, itemStart(beat, i, dur) + 20);
            return (
              <div
                key={i}
                style={{
                  flex: 1, minWidth: 0, textAlign: 'center', opacity: labelIn,
                  fontSize: fitLine(item.label, 34, 175, 24) * s, fontWeight: 600,
                  lineHeight: 1.35, color: i === tallest ? skin.ink : skin.muted,
                }}
              >
                {item.label}
              </div>
            );
          })}
        </div>
      </div>
      {beat.bigValue ? (
        <div style={{textAlign: 'center', opacity: easeP(frame, itemStart(beat, items.length, dur), itemStart(beat, items.length, dur) + 16)}}>
          <Ltr
            style={{
              fontSize: fitLine(beat.bigValue, 84, 700, 40) * s, fontWeight: 700,
              lineHeight: 1.1, color: skin.accent,
              textShadow: ctx.isGlass ? `0 0 ${34 * s}px ${hexA(skin.accent, 0.55)}` : undefined,
            }}
          >
            {beat.bigValue}
          </Ltr>
        </div>
      ) : null}
    </div>
  );
};

/** ٨) اقتباس: علامة تنصيص كبيرة والنص بيظهر كلمة كلمة. */
const Quote: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, s} = ctx;
  const list = words(beat.headline);
  const size = fitHeadline(beat.headline, 88, 44);
  const mark = springP(frame, fps, 2, POP);
  const attribution = easeP(frame, 14 + list.length * 5, 30 + list.length * 5);
  return (
    <div
      style={{
        width: '100%', display: 'flex', flexDirection: 'column',
        alignItems: 'center', gap: 36 * s, textAlign: 'center',
      }}
    >
      <div
        style={{
          fontSize: 230 * s, fontWeight: 700, lineHeight: 0.55, height: 120 * s,
          color: skin.accent, opacity: clamp01(mark),
          transform: `scale(${0.5 + 0.5 * mark}) rotate(${(1 - clamp01(mark)) * -14}deg)`,
          textShadow: ctx.isGlass ? `0 0 ${44 * s}px ${hexA(skin.accent, 0.6)}` : undefined,
        }}
      >
        ”
      </div>
      <div
        style={{
          fontSize: size * s, fontWeight: 700, lineHeight: 1.45, color: skin.ink,
          maxWidth: 880 * s,
        }}
      >
        {list.map((word, i) => {
          const p = easeP(frame, 10 + i * 5, 24 + i * 5);
          const hot = isEmphasis(word, beat.emphasis);
          return (
            <React.Fragment key={i}>
              {i > 0 ? ' ' : null}
              <span
                style={{
                  display: 'inline-block', opacity: p,
                  transform: `translateY(${(1 - p) * 34 * s}px)`,
                  ...(hot
                    ? ctx.isKinetic
                      ? {
                          background: skin.accent, color: skin.onAccent,
                          padding: `0 ${14 * s}px`, borderRadius: 6 * s,
                        }
                      : {color: skin.accent}
                    : null),
                }}
              >
                {word}
              </span>
            </React.Fragment>
          );
        })}
      </div>
      {beat.subline ? (
        <div
          style={{
            opacity: attribution,
            transform: `translateY(${(1 - attribution) * 24 * s}px)`,
            display: 'flex', alignItems: 'center', gap: 22 * s,
          }}
        >
          <div style={{width: 64 * s, height: 4 * s, borderRadius: 99 * s, background: skin.accent}} />
          <div
            style={{
              fontSize: fitLine(beat.subline, 38, 640, 28) * s, fontWeight: 600,
              lineHeight: 1.5, color: skin.muted,
            }}
          >
            {beat.subline}
          </div>
          <div style={{width: 64 * s, height: 4 * s, borderRadius: 99 * s, background: skin.accent}} />
        </div>
      ) : null}
      <Chips ctx={ctx} items={beat.items ?? []} delay={26 + list.length * 5} />
    </div>
  );
};

/** ٩) دعوة أخيرة: عنوان + زر بينضغط بنبضة + رابط LTR بيفضل لآخر فريم. */
const Cta: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, dur, s} = ctx;
  const press = pressFrame(dur);
  const headlineIn = springP(frame, fps, 4, SNAPPY);
  const buttonIn = springP(frame, fps, 16, POP);
  const dip = interpolate(frame, [press - 3, press, press + 7], [1, 0.92, 1], CLAMP);
  const idlePulse = frame > press + 10 ? 1 + 0.022 * Math.sin((frame - press) / 9) : 1;
  const ripple = clamp01((frame - press) / 26);
  const linkIn = easeP(frame, press + 8, press + 24);
  const buttonLabel = beat.items?.[0]?.label || 'ابدأ دلوقتي';
  const buttonNote = beat.items?.[0]?.note;
  return (
    <div
      style={{
        width: '100%', display: 'flex', flexDirection: 'column',
        alignItems: 'center', gap: 48 * s, textAlign: 'center',
      }}
    >
      <div
        style={{
          width: (ctx.isKinetic ? 120 : 72) * s * clamp01(headlineIn),
          height: (ctx.isKinetic ? 14 : 9) * s, borderRadius: 99 * s, background: skin.accent,
          boxShadow: ctx.isGlass ? `0 0 ${26 * s}px ${hexA(skin.accent, 0.7)}` : undefined,
        }}
      />
      <div
        style={{
          opacity: clamp01(headlineIn),
          transform: `translateY(${(1 - clamp01(headlineIn)) * 52 * s}px)`,
          width: '100%',
        }}
      >
        <Highlighted
          ctx={ctx} text={beat.headline}
          size={fitHeadline(beat.headline, 112, 50)} align="center"
        />
      </div>
      <div style={{position: 'relative', marginTop: 10 * s}}>
        {frame >= press ? (
          <div
            style={{
              position: 'absolute', inset: 0, borderRadius: 99 * s,
              border: `${4 * s}px solid ${skin.accent}`,
              opacity: 0.75 * (1 - ripple),
              transform: `scale(${1 + ripple * 0.34}, ${1 + ripple * 0.9})`,
              pointerEvents: 'none',
            }}
          />
        ) : null}
        <div
          style={{
            display: 'flex', alignItems: 'center', gap: 24 * s,
            background: ctx.isGlass
              ? `linear-gradient(155deg, ${hexA(skin.accent, 0.95)}, ${hexA(skin.accent2, 0.9)})`
              : skin.accent,
            color: skin.onAccent,
            padding: `${36 * s}px ${76 * s}px`,
            borderRadius: ctx.isKinetic ? 12 * s : 99 * s,
            fontSize: fitLine(buttonLabel, 56, 620, 34) * s, fontWeight: 700, lineHeight: 1.25,
            whiteSpace: 'nowrap',
            opacity: clamp01(buttonIn),
            transform: `scale(${(0.72 + 0.28 * buttonIn) * dip * idlePulse})`,
            boxShadow: ctx.isGlass
              ? `inset 0 ${2 * s}px 0 rgba(255,255,255,0.45), 0 ${24 * s}px ${60 * s}px ${hexA(skin.accent, 0.45)}`
              : ctx.isKinetic
                ? `${14 * s}px ${14 * s}px 0 ${hexA(skin.accent2, 0.9)}`
                : `0 ${22 * s}px ${48 * s}px ${hexA(skin.accent, 0.4)}`,
          }}
        >
          <span>{buttonLabel}</span>
          <span style={{fontSize: 52 * s, lineHeight: 1}}>←</span>
        </div>
      </div>
      {buttonNote ? (
        <div
          style={{
            opacity: linkIn, fontSize: 34 * s, fontWeight: 500,
            lineHeight: 1.5, color: skin.muted, marginTop: -18 * s,
          }}
        >
          {buttonNote}
        </div>
      ) : null}
      {beat.subline ? (
        <div
          style={{
            ...panelStyle(ctx),
            borderRadius: 99 * s,
            padding: `${22 * s}px ${46 * s}px`,
            opacity: linkIn,
            transform: `translateY(${(1 - linkIn) * 34 * s}px) scale(${0.94 + 0.06 * linkIn})`,
            maxWidth: 900 * s,
          }}
        >
          <Ltr
            style={{
              fontSize: fitLine(beat.subline, 40, 800, 24) * s, fontWeight: 700,
              lineHeight: 1.3, letterSpacing: '0.01em', color: skin.ink,
              whiteSpace: 'nowrap',
            }}
          >
            {beat.subline}
          </Ltr>
        </div>
      ) : null}
      <Chips ctx={ctx} items={(beat.items ?? []).slice(1)} delay={press + 16} />
    </div>
  );
};

const PRIMITIVES: Record<VisualType, React.FC<{ctx: Ctx}>> = {
  'hero-word': HeroWord,
  'stat-counter': StatCounter,
  checklist: Checklist,
  comparison: Comparison,
  'map-route': MapRoute,
  'card-stack': CardStack,
  'chart-bars': ChartBars,
  quote: Quote,
  cta: Cta,
};

const KNOWN_SFX: SoundName[] = [
  'click', 'rustle', 'tear', 'thud', 'tone', 'whoosh', 'pop',
  'riser', 'impact', 'shimmer', 'chime', 'pencil', 'tick', 'pin',
];

/**
 * مؤثرات البيت: صوت الستوري بورد عند أول الحركة (فريم ٣)، وبوب/تيك
 * خفيف مع ظهور كل عنصر بنفس توقيت رسمه، وكليك على ضغطة زر الـCTA.
 */
const BeatAudio: React.FC<{
  beat: StoryboardBeat;
  dur: number;
  muted: boolean;
  volume: number;
  isKinetic: boolean;
}> = ({beat, dur, muted, volume, isKinetic}) => {
  if (muted || volume <= 0) return null;
  const cues: Array<{sound: SoundName; frame: number; gain: number}> = [];
  if (beat.sfx && beat.sfx !== 'none') {
    const sound = KNOWN_SFX.includes(beat.sfx as SoundName)
      ? (beat.sfx as SoundName)
      : 'whoosh';
    cues.push({sound, frame: 3, gain: 0.9});
  }
  const itemSound: SoundName = isKinetic ? 'tick' : 'pop';
  if (beat.visual === 'cta') {
    cues.push({sound: 'click', frame: pressFrame(dur), gain: 0.85});
  } else if (
    beat.visual === 'checklist' || beat.visual === 'comparison' ||
    beat.visual === 'map-route' || beat.visual === 'card-stack' ||
    beat.visual === 'chart-bars'
  ) {
    const count = Math.min(beat.items?.length ?? 0, beat.visual === 'chart-bars' ? 5 : 4);
    for (let i = 0; i < count; i += 1) {
      cues.push({
        sound: itemSound,
        frame: itemStart(beat, i, dur) + (beat.visual === 'checklist' ? 13 : 2),
        gain: 0.38,
      });
    }
  }
  return (
    <>
      {cues
        .filter((cue) => cue.frame >= 0 && cue.frame < dur - 3)
        .map((cue, i) => (
          <Sequence
            key={`${cue.sound}-${cue.frame}-${i}`}
            from={cue.frame}
            durationInFrames={Math.min(45, dur - cue.frame)}
            layout="none"
            name={`sfx:${cue.sound}`}
          >
            <Audio src={staticFile(`audio/${cue.sound}.wav`)} volume={cue.gain * volume * 0.74} />
          </Sequence>
        ))}
    </>
  );
};

/** نقاط التقدّم + شريط رفيع فوق — موقع البيت الحالي في الحكاية. */
const Progress: React.FC<{ctx: Ctx; index: number; total: number}> = ({ctx, index, total}) => {
  const {skin, frame, dur, s} = ctx;
  if (total <= 1) return null;
  const overall = (index + clamp01(frame / Math.max(1, dur))) / total;
  return (
    <>
      <div
        style={{
          position: 'absolute', top: 0, right: 0, zIndex: 5,
          width: `${overall * 100}%`, height: 7 * s,
          background: skin.accent, borderRadius: `0 0 0 ${7 * s}px`,
          boxShadow: ctx.isGlass ? `0 0 ${18 * s}px ${hexA(skin.accent, 0.7)}` : undefined,
        }}
      />
      <div
        style={{
          position: 'absolute', bottom: 58 * s, left: 0, right: 0, zIndex: 5,
          display: 'flex', justifyContent: 'center', gap: 14 * s, direction: 'rtl',
        }}
      >
        {Array.from({length: total}, (_, i) => (
          <div
            key={i}
            style={{
              width: (i === index ? 40 : 13) * s, height: 13 * s, borderRadius: 99 * s,
              background: i === index ? skin.accent : hexA(skin.ink, 0.24),
              transition: 'none',
            }}
          />
        ))}
      </div>
    </>
  );
};

/**
 * بيت واحد: خلفية النمط ثابتة، والمحتوى بيدخل بانتقال الستوري بورد
 * (fade/wipe/push/zoom) وحركة دخوله (rise/pop/slide/flip/zoom) —
 * أما stagger/draw/count فبيعدّلوا إيقاع العناصر جوّه الفيجوال نفسه.
 * الخروج تلاشي خفيف، ما عدا الـCTA اللي بيفضل ظاهر لآخر فريم.
 */
const BeatView: React.FC<{
  beat: StoryboardBeat;
  index: number;
  total: number;
  skin: Skin;
  fps: number;
  dur: number;
  s: number;
  isLast: boolean;
}> = ({beat, index, total, skin, fps, dur, s, isLast}) => {
  const frame = useCurrentFrame();
  const ctx: Ctx = {
    beat, skin, frame, fps, dur, s,
    isGlass: skin.layout === 'glass',
    isKinetic: skin.layout === 'kinetic',
  };
  const Primitive = PRIMITIVES[beat.visual] ?? HeroWord;

  const enter = easeP(frame, 0, 18);
  const transitionStyle: React.CSSProperties = (() => {
    switch (beat.transition) {
      case 'fade':
        return {opacity: enter};
      case 'wipe':
        return {clipPath: `inset(0 0 0 ${(1 - enter) * 100}%)`, opacity: 0.35 + 0.65 * enter};
      case 'push':
        return {
          opacity: 0.25 + 0.75 * enter,
          transform: `translateX(${(1 - enter) * -150 * s}px)`,
        };
      case 'zoom':
        return {opacity: enter, transform: `scale(${0.88 + 0.12 * enter})`};
      default:
        return {};
    }
  })();

  const motionP = beat.motion === 'pop'
    ? springP(frame, fps, 2, POP)
    : easeP(frame, 2, 22);
  const motionTransform = (() => {
    switch (beat.motion) {
      case 'rise':
        return `translateY(${(1 - clamp01(motionP)) * 52 * s}px)`;
      case 'pop':
        return `scale(${0.93 + 0.07 * motionP})`;
      case 'slide':
        return `translateX(${(1 - clamp01(motionP)) * 76 * s}px)`;
      case 'zoom':
        return `scale(${0.86 + 0.14 * clamp01(motionP)})`;
      case 'flip':
        return `perspective(${1400 * s}px) rotateX(${(1 - clamp01(motionP)) * -42}deg)`;
      default:
        return undefined;
    }
  })();

  const exit = beat.visual === 'cta' || isLast
    ? 1
    : interpolate(frame, [dur - 9, dur], [1, 0.25], CLAMP);

  return (
    <AbsoluteFill>
      <Backdrop ctx={ctx} index={index} />
      <AbsoluteFill
        style={{...transitionStyle, opacity: Number(transitionStyle.opacity ?? 1) * exit}}
      >
        <div
          style={{
            height: '100%', boxSizing: 'border-box',
            padding: `${118 * s}px ${84 * s}px ${148 * s}px`,
            display: 'flex', flexDirection: 'column', justifyContent: 'center',
            direction: 'rtl', fontFamily: skin.font, color: skin.ink,
            transform: motionTransform, transformOrigin: 'center center',
          }}
        >
          <div style={{width: '100%', maxWidth: 920 * s, margin: '0 auto'}}>
            <Primitive ctx={ctx} />
          </div>
        </div>
      </AbsoluteFill>
      <Progress ctx={ctx} index={index} total={total} />
    </AbsoluteFill>
  );
};

/**
 * فيديو الستوري بورد الديناميكي: البيتز بتترندر Sequences على مددها،
 * والموسيقى (جاهزة أو مرفوعة، بلوب وتوطية تحت التعليق) والتعليق
 * الصوتي بنفس منطق StyledVideo بالظبط.
 */
export const DynamicVideo: React.FC<{project: Project; muted?: boolean}> = ({project, muted}) => {
  ensureFonts();
  const {width, height} = useVideoConfig();
  const board = (project as unknown as {storyboard?: Storyboard}).storyboard;
  const beats = board?.beats ?? [];
  const skin = skinFor(project.styleId) ?? FALLBACK_SKINS[project.styleId] ?? FALLBACK_SKINS.kinetic;
  const fps = project.format?.fps || 30;
  // تصميم عمودي 1080x1920 أولًا، وبيتصغّر بأمان للمربع والأفقي.
  const s = Math.min(width / 1080, height / 1500);

  const audio = project.audio;
  const isMuted = muted ?? audio?.muted ?? false;
  const builtInTrack = musicTrackById(audio?.musicTrackId);
  const musicSrc = audio?.musicUrl ?? (builtInTrack ? staticFile(builtInTrack.file) : undefined);
  const voiceUrl = audio?.voiceUrl;
  const boardTotal = board
    ? storyboardSeconds(board)
    : beats.reduce((sum, beat) => sum + (beat.seconds || 0), 0);
  const total = audio?.extendToVoice && voiceUrl && audio.voiceSeconds
    ? Math.max(boardTotal, audio.voiceSeconds + 0.4)
    : boardTotal;
  const musicVolume = audio?.musicVolume ?? 0.8;

  let cursor = 0;
  const sequences = beats.map((beat, index) => {
    const frames = Math.max(1, Math.round((beat.seconds || 3) * fps));
    const node = (
      <Sequence
        key={beat.id || `beat-${index}`}
        from={cursor}
        durationInFrames={frames}
        name={beat.purpose || beat.visual}
      >
        <BeatView
          beat={beat}
          index={index}
          total={beats.length}
          skin={skin}
          fps={fps}
          dur={frames}
          s={s}
          isLast={index === beats.length - 1}
        />
        <BeatAudio
          beat={beat}
          dur={frames}
          muted={isMuted}
          volume={audio?.sfxVolume ?? 0.9}
          isKinetic={skin.layout === 'kinetic'}
        />
      </Sequence>
    );
    cursor += frames;
    return node;
  });

  return (
    <AbsoluteFill style={{backgroundColor: skin.bg}}>
      {sequences}
      {musicSrc && !isMuted ? (
        <Audio
          src={musicSrc}
          loop
          volume={(frame) =>
            musicGainAt({
              seconds: frame / fps,
              totalSeconds: total,
              volume: musicVolume,
              voiceSeconds: voiceUrl ? audio?.voiceSeconds : undefined,
              ducking: audio?.ducking ?? true,
            })
          }
        />
      ) : null}
      {voiceUrl && !isMuted ? (
        <Audio src={voiceUrl} volume={audio?.voiceVolume ?? 1} />
      ) : null}
    </AbsoluteFill>
  );
};
