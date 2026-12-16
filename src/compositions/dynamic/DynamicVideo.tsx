import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {Audio} from '@remotion/media';
import type {Project} from '../../schema/project';
import type {Storyboard, StoryboardBeat, TransitionKind, VisualType} from '../../schema/storyboard';
import {beatSeed, layoutForBeat, storyboardSeconds} from '../../schema/storyboard';
import type {LayoutVariant} from '../../schema/storyboard';
import {skinFor, type Skin} from '../scenes/skins';
import {ensureFonts} from '../fonts';
import {musicGainAt, musicTrackById, snapToBeat} from '../../schema/audioCatalog';
import {captionChunkAt, captionChunks, captionWords} from '../../schema/captions';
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
  isBento: boolean;
  /** موضع البيت + بذرته: تركيبة مختلفة لكل فكرة، ثابتة لنفس المشروع. */
  index: number;
  seed: number;
  /** ٠/١/٢ — نسخة التركيب جوّه الفيجوال (محاذاة/مقياس/دخول/خلفية). */
  variant: number;
  layout: LayoutVariant;
  /** صورة البيت من صور المشروع، لو موجودة. */
  image?: string;
  boardTitle: string;
  /** فريمات دخول العناصر بعد السناب على إيقاع الموسيقى (نسبية لبداية البيت). */
  itemStarts?: number[];
  /** أول بيت: هوك يوقف الإصبع — النص حاضر من أول فريم بضربة حركة. */
  hook?: boolean;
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
const itemStart = (
  beat: StoryboardBeat,
  index: number,
  dur: number,
  ctx?: Pick<Ctx, 'itemStarts'>,
): number =>
  ctx?.itemStarts?.[index] ?? Math.round(ITEM_BASE + index * itemStep(beat, dur));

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
  if (ctx.isBento) {
    // بينتو: خلية UI بيضاء نظيفة بحواف كبيرة وظل قصير — مش بانل عام.
    return {
      background: accent ? skin.accent : skin.surface,
      border: `${1.5 * s}px solid ${accent ? skin.accent : skin.border}`,
      borderRadius: 30 * s,
      boxShadow: `0 ${10 * s}px ${28 * s}px rgba(19,45,43,0.12)`,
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
  // المحاذاة بتتبع تخطيط البيت لو اللي نادى محددش مركز صراحة.
  const effectiveAlign = align === 'center' || ctx.layout === 'center' ? 'center' : 'right';
  const centered = effectiveAlign === 'center';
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
      {ctx.isBento && beat.purpose ? (
        <div
          style={{
            opacity: clamp01(enter),
            transform: `translateY(${(1 - clamp01(enter)) * 20 * s}px)`,
            background: hexA(skin.accent, 0.14),
            color: skin.accent,
            border: `${1.5 * s}px solid ${hexA(skin.accent, 0.35)}`,
            borderRadius: 99 * s,
            padding: `${10 * s}px ${28 * s}px`,
            fontSize: 30 * s, fontWeight: 700, lineHeight: 1.3,
          }}
        >
          {beat.purpose}
        </div>
      ) : (
        <div
          style={{
            width: (ctx.isKinetic ? 120 : 72) * s * clamp01(enter),
            height: (ctx.isKinetic ? 14 : 9) * s,
            borderRadius: 99 * s,
            background: skin.accent,
            boxShadow: ctx.isGlass ? `0 0 ${26 * s}px ${hexA(skin.accent, 0.7)}` : undefined,
          }}
        />
      )}
      <div
        style={{
          opacity: clamp01(enter),
          transform: `translateY(${(1 - clamp01(enter)) * 44 * s}px)`,
          width: '100%',
        }}
      >
        <Highlighted ctx={ctx} text={beat.headline} size={fitHeadline(beat.headline, ctx.isKinetic ? base * 1.18 : base)} align={effectiveAlign} />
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
            textAlign: effectiveAlign,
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
 * خلفية البيت حسب لغة الستايل، وبنسخة مختلفة حسب بذرة البيت:
 * زجاج = أوربز متدرجة بتتبدل أماكنها، تايبو = أشكال مسطحة وخطوط
 * قطرية، بينتو = شبكة خلايا UI ملوّنة على خلفية فاتحة. كده نفس
 * الستايل مش بيكرر نفس الكادر في كل بيت وكل فكرة.
 */
const Backdrop: React.FC<{ctx: Ctx; index: number}> = ({ctx, index}) => {
  const {skin, frame, s, variant} = ctx;
  const drift = Math.sin(frame / 55 + index * 1.7 + variant);
  const drift2 = Math.cos(frame / 70 + index * 2.3 + variant * 2);
  const flip = variant === 1 ? -1 : 1;
  return (
    <AbsoluteFill style={{backgroundColor: skin.bg, overflow: 'hidden'}}>
      {ctx.isGlass ? (
        <>
          <AbsoluteFill
            style={{
              background:
                variant === 2
                  ? `linear-gradient(125deg, ${hexA(skin.accent2, 0.16)} 0%, transparent 46%, ${hexA(skin.accent, 0.14)} 100%)`
                  : `linear-gradient(180deg, ${hexA(skin.accent, 0.1)} 0%, transparent 42%, ${hexA(skin.accent2, 0.12)} 100%)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 780 * s, height: 780 * s, borderRadius: '50%',
              top: (-260 + drift * 36) * s,
              ...(flip > 0 ? {insetInlineStart: -220 * s} : {insetInlineEnd: -220 * s}),
              background: `radial-gradient(circle, ${hexA(variant === 2 ? skin.accent2 : skin.accent, 0.5)} 0%, transparent 68%)`,
              filter: `blur(${70 * s}px)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 680 * s, height: 680 * s, borderRadius: '50%',
              bottom: (-240 + drift2 * 30) * s,
              ...(flip > 0 ? {insetInlineEnd: -200 * s} : {insetInlineStart: -200 * s}),
              background: `radial-gradient(circle, ${hexA(variant === 2 ? skin.accent : skin.accent2, 0.45)} 0%, transparent 68%)`,
              filter: `blur(${76 * s}px)`,
            }}
          />
          {variant !== 1 ? (
            <div
              style={{
                position: 'absolute', width: 420 * s, height: 420 * s, borderRadius: '50%',
                top: (760 + drift2 * 44) * s, insetInlineEnd: -160 * s,
                background: `radial-gradient(circle, ${hexA(skin.accent, 0.28)} 0%, transparent 68%)`,
                filter: `blur(${60 * s}px)`,
              }}
            />
          ) : (
            <div
              style={{
                position: 'absolute', width: 900 * s, height: 900 * s, borderRadius: '50%',
                top: 520 * s, left: '50%',
                border: `${2 * s}px solid ${hexA(skin.accent, 0.22)}`,
                transform: `translateX(-50%) scale(${1 + drift * 0.02})`,
              }}
            />
          )}
        </>
      ) : null}
      {ctx.isKinetic ? (
        <>
          {/* خطوط قطرية مسطحة — اتجاهها بيتبدل مع النسخة */}
          <AbsoluteFill
            style={{
              background: `repeating-linear-gradient(${variant === 1 ? 115 : 65}deg, transparent 0 ${150 * s}px, ${hexA(skin.ink, 0.045)} ${150 * s}px ${152 * s}px)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 620 * s, height: 620 * s, borderRadius: '50%',
              top: -300 * s,
              ...(flip > 0 ? {insetInlineEnd: -240 * s} : {insetInlineStart: -240 * s}),
              border: `${26 * s}px solid ${hexA(skin.accent, 0.32)}`,
              transform: `translateY(${drift * 18 * s}px)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 300 * s, height: 44 * s,
              bottom: 300 * s,
              ...(flip > 0 ? {insetInlineStart: -70 * s} : {insetInlineEnd: -70 * s}),
              background: skin.accent, opacity: 0.85,
              transform: `rotate(${flip * -24}deg) translateX(${drift2 * 22 * s}px)`,
            }}
          />
          <div
            style={{
              position: 'absolute', width: 92 * s, height: 92 * s,
              top: 330 * s,
              ...(flip > 0 ? {insetInlineStart: 64 * s} : {insetInlineEnd: 64 * s}),
              background: hexA(skin.accent2, 0.9),
              transform: `rotate(${18 + drift * 7}deg)`,
            }}
          />
          {variant === 2 ? (
            <div
              style={{
                position: 'absolute', width: 1080 * s, height: 120 * s,
                bottom: 120 * s, left: 0, background: hexA(skin.accent, 0.16),
                transform: `rotate(-4deg) translateY(${drift * 10 * s}px)`,
              }}
            />
          ) : (
            <div
              style={{
                position: 'absolute', width: 34 * s, height: 34 * s, borderRadius: '50%',
                bottom: 520 * s, insetInlineEnd: 92 * s, background: skin.ink, opacity: 0.8,
              }}
            />
          )}
        </>
      ) : null}
      {ctx.isBento ? (
        <>
          {/* شبكة بينتو: خلايا UI بأحجام مختلفة حوالين المحتوى */}
          <AbsoluteFill
            style={{
              background: `linear-gradient(${skin.border} 1px, transparent 1px), linear-gradient(90deg, ${skin.border} 1px, transparent 1px)`,
              backgroundSize: `${92 * s}px ${92 * s}px`,
              opacity: 0.5,
            }}
          />
          {[
            {w: 300, h: 190, top: 64, side: flip > 0 ? 'start' : 'end', off: 56, color: skin.accent, o: 0.16},
            {w: 190, h: 300, top: 300, side: flip > 0 ? 'end' : 'start', off: 40, color: skin.accent2, o: 0.1},
            {w: 360, h: 150, top: 1560, side: flip > 0 ? 'end' : 'start', off: 64, color: skin.accent, o: 0.12},
            {w: 150, h: 150, top: 1330, side: flip > 0 ? 'start' : 'end', off: 88, color: skin.accent2, o: 0.14},
          ].map((cell, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                width: cell.w * s, height: cell.h * s,
                top: (cell.top + (i % 2 ? drift2 : drift) * 12) * s,
                ...(cell.side === 'start' ? {insetInlineStart: cell.off * s} : {insetInlineEnd: cell.off * s}),
                background: hexA(cell.color, cell.o),
                border: `${1.5 * s}px solid ${hexA(cell.color, 0.22)}`,
                borderRadius: 30 * s,
              }}
            />
          ))}
          <div
            style={{
              position: 'absolute', width: 64 * s, height: 64 * s, borderRadius: '50%',
              top: (variant === 2 ? 1180 : 210) * s,
              ...(flip > 0 ? {insetInlineEnd: 120 * s} : {insetInlineStart: 120 * s}),
              background: skin.accent, opacity: 0.9,
              transform: `translateY(${drift * 14 * s}px)`,
            }}
          />
        </>
      ) : null}
      {!ctx.isGlass && !ctx.isKinetic && !ctx.isBento ? (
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
        </>
      ) : null}
    </AbsoluteFill>
  );
};

/**
 * صورة البيت أو بديل مصمم: لو مفيش صورة مرفوعة بنرسم تركيبة أشكال
 * بلون الستايل (تدرّج + دواير/خلايا + حرف العنوان) — عمره ما بيطلع
 * إطار صورة مكسور أو فراغ.
 */
const ImageArt: React.FC<{
  ctx: Ctx;
  style?: React.CSSProperties;
  contain?: boolean;
  filter?: string;
  label?: string;
}> = ({ctx, style, contain, filter, label}) => {
  const {skin, s, image, beat} = ctx;
  if (image) {
    return (
      <div style={{position: 'relative', overflow: 'hidden', ...style}}>
        <Img
          src={image}
          style={{
            width: '100%', height: '100%', display: 'block',
            objectFit: contain ? 'contain' : 'cover',
            background: contain ? '#FFFFFF' : undefined,
            filter,
          }}
        />
      </div>
    );
  }
  const initial = [...(label || beat.headline || 'م')][0] ?? 'م';
  return (
    <div
      style={{
        position: 'relative', overflow: 'hidden',
        background: ctx.isBento
          ? `linear-gradient(150deg, ${hexA(skin.accent, 0.28)}, ${hexA(skin.accent2, 0.18)})`
          : ctx.isKinetic
            ? skin.accent
            : `linear-gradient(155deg, ${hexA(skin.accent, 0.55)}, ${hexA(skin.accent2, 0.5)})`,
        ...style,
      }}
    >
      <div style={{position: 'absolute', width: '62%', height: '62%', borderRadius: '50%', top: '-22%', insetInlineEnd: '-14%', background: hexA('#FFFFFF', 0.22)}} />
      <div style={{position: 'absolute', width: '44%', height: '44%', borderRadius: ctx.isKinetic ? 0 : '50%', bottom: '-16%', insetInlineStart: '-8%', background: hexA(skin.bg, 0.28), transform: ctx.isKinetic ? 'rotate(18deg)' : undefined}} />
      <div style={{position: 'absolute', width: '30%', height: 10 * s, borderRadius: 99 * s, bottom: '16%', insetInlineStart: '10%', background: hexA('#FFFFFF', 0.55)}} />
      <div style={{position: 'absolute', width: '20%', height: 10 * s, borderRadius: 99 * s, bottom: '10%', insetInlineStart: '10%', background: hexA('#FFFFFF', 0.38)}} />
      <div
        style={{
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 190 * s, fontWeight: 700, lineHeight: 1,
          color: ctx.isKinetic ? skin.onAccent : hexA('#FFFFFF', 0.92),
          textShadow: ctx.isGlass ? `0 0 ${40 * s}px rgba(0,0,0,0.25)` : undefined,
        }}
      >
        {initial}
      </div>
    </div>
  );
};

/** ١) كلمة البطل: العنوان كلمة كلمة، وكلمة التأكيد بتنبض بلون النمط. */
const HeroWord: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, s} = ctx;
  const list = words(beat.headline);
  const startAligned = ctx.variant === 1 || ctx.layout === 'start';
  const size = fitHeadline(beat.headline, ctx.image ? 118 : ctx.isKinetic ? 186 : 164, 56);
  const stagger = beat.motion === 'stagger' ? 8 : beat.motion === 'pop' ? 4 : 6;
  const subDelay = 8 + list.length * stagger + 6;
  const sub = easeP(frame, subDelay, subDelay + 16);
  const ring = easeP(frame, 2, 30);
  return (
    <div
      style={{
        position: 'relative', width: '100%', display: 'flex', flexDirection: 'column',
        alignItems: startAligned ? 'flex-start' : 'center', gap: 44 * s,
        textAlign: startAligned ? 'right' : 'center',
        ...(ctx.isBento
          ? {...panelStyle(ctx), padding: `${64 * s}px ${56 * s}px`, boxSizing: 'border-box' as const}
          : null),
      }}
    >
      {ctx.variant === 0 && !ctx.isBento ? (
        <div
          style={{
            position: 'absolute', width: 760 * s, height: 760 * s, borderRadius: '50%',
            top: '46%', left: '50%',
            border: `${2.5 * s}px solid ${hexA(skin.accent, ctx.isKinetic ? 0.4 : 0.3)}`,
            transform: `translate(-50%, -50%) scale(${0.72 + 0.28 * ring})`,
            opacity: ring * 0.9, pointerEvents: 'none',
          }}
        />
      ) : null}
      {ctx.variant === 2 && !ctx.isBento ? (
        <div
          style={{
            position: 'absolute', inset: `${-36 * s}px ${-28 * s}px`, pointerEvents: 'none',
            border: `${3 * s}px solid ${hexA(skin.accent, 0.45)}`,
            borderRadius: ctx.isKinetic ? 10 * s : 36 * s,
            opacity: ring,
            transform: `scale(${0.96 + 0.04 * ring})`,
          }}
        />
      ) : null}
      {ctx.image ? (
        <ImageArt
          ctx={ctx}
          style={{
            width: '100%', height: 540 * s,
            borderRadius: ctx.isKinetic ? 10 * s : 36 * s,
            border: `${2 * s}px solid ${skin.border}`,
            opacity: ring,
            transform: `translateY(${(1 - ring) * 40 * s}px) scale(${0.96 + 0.04 * ring})`,
            boxShadow: `0 ${26 * s}px ${60 * s}px rgba(0,0,0,0.3)`,
          }}
        />
      ) : null}
      {ctx.isBento ? (
        <div style={{display: 'flex', gap: 18 * s, alignSelf: 'stretch'}}>
          <div style={{flex: 2, height: 26 * s, borderRadius: 99 * s, background: skin.accent, transform: `scaleX(${ring})`, transformOrigin: 'right'}} />
          <div style={{flex: 1, height: 26 * s, borderRadius: 99 * s, background: hexA(skin.accent2, 0.35)}} />
          <div style={{width: 26 * s, height: 26 * s, borderRadius: '50%', background: skin.accent2}} />
        </div>
      ) : null}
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
  const noRing = ctx.variant !== 0 || ctx.isBento;
  return (
    <div
      style={{
        width: '100%', display: 'flex', flexDirection: 'column',
        alignItems: ctx.variant === 1 ? 'flex-start' : 'center', gap: 40 * s,
        textAlign: ctx.variant === 1 ? 'right' : 'center',
        ...(ctx.isBento
          ? {...panelStyle(ctx), padding: `${64 * s}px ${56 * s}px`, boxSizing: 'border-box' as const}
          : null),
      }}
    >
      {noRing ? (
        <div style={{display: 'flex', flexDirection: 'column', gap: 30 * s, width: '100%', alignItems: ctx.variant === 1 ? 'flex-start' : 'center'}}>
          <Ltr
            style={{
              fontSize: fitLine(shown || raw, ctx.isKinetic ? 300 : 260, 860, 70) * s,
              fontWeight: 700, lineHeight: 1.05, color: skin.accent,
              transform: `scale(${0.82 + 0.18 * pop})`, opacity: clamp01(pop),
              textShadow: ctx.isGlass ? `0 0 ${48 * s}px ${hexA(skin.accent, 0.5)}` : undefined,
            }}
          >
            {shown}
          </Ltr>
          <div style={{width: '100%', height: 22 * s, borderRadius: 99 * s, background: hexA(skin.ink, 0.14), overflow: 'hidden'}}>
            <div style={{width: `${countP * 100}%`, height: '100%', borderRadius: 99 * s, background: `linear-gradient(90deg, ${skin.accent2}, ${skin.accent})`}} />
          </div>
        </div>
      ) : (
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
      )}
      <div
        style={{
          opacity: label, transform: `translateY(${(1 - label) * 34 * s}px)`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 * s,
          width: '100%',
        }}
      >
        <Highlighted
          ctx={ctx} text={beat.headline}
          size={fitHeadline(beat.headline, 72)} align={ctx.variant === 1 ? 'right' : 'center'}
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
  const asGrid = ctx.isBento || ctx.layout === 'grid';
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', gap: 52 * s}}>
      <Header ctx={ctx} />
      <div
        style={
          asGrid
            ? {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 * s}
            : {display: 'flex', flexDirection: 'column', gap: (compact ? 20 : 26) * s}
        }
      >
        {items.map((item, i) => {
          const start = itemStart(beat, i, dur, ctx);
          const p = springP(frame, fps, start, SNAPPY);
          const draw = easeP(frame, start + 6, start + 22);
          const checkDraw = easeP(frame, start + 13, start + 24);
          const circleLen = 2 * Math.PI * 26;
          const rowHot = draw > 0.6 && !ctx.isKinetic;
          return (
            <div
              key={i}
              style={{
                ...(ctx.isKinetic
                  ? {
                      background: 'transparent',
                      borderBottom: `${4 * s}px solid ${hexA(skin.ink, 0.25)}`,
                      borderRadius: 0,
                    }
                  : panelStyle(ctx, asGrid ? i === 0 : rowHot)),
                ...(asGrid && items.length % 2 === 1 && i === items.length - 1
                  ? {gridColumn: '1 / -1'}
                  : null),
                display: 'flex',
                flexDirection: asGrid ? 'column' : 'row',
                alignItems: asGrid ? 'flex-start' : 'center', gap: 26 * s,
                minHeight: asGrid ? 230 * s : undefined,
                padding: `${(compact ? 26 : 32) * s}px ${34 * s}px`,
                opacity: clamp01(p),
                transform: asGrid
                  ? `translateY(${(1 - clamp01(p)) * 70 * s}px) scale(${0.92 + 0.08 * clamp01(p)})`
                  : `translateX(${(1 - clamp01(p)) * (ctx.variant === 1 ? -90 : 90) * s}px)`,
              }}
            >
              <svg
                width={68 * s} height={68 * s} viewBox="0 0 64 64"
                style={{flexShrink: 0, display: 'block'}}
              >
                <circle cx="32" cy="32" r="26" fill={hexA(asGrid && i === 0 && ctx.isBento ? skin.onAccent : skin.accent, 0.14 * draw)} />
                <circle
                  cx="32" cy="32" r="26" fill="none" stroke={asGrid && i === 0 && ctx.isBento ? skin.onAccent : skin.accent} strokeWidth="5"
                  strokeLinecap="round" strokeDasharray={circleLen}
                  strokeDashoffset={circleLen * (1 - draw)}
                  transform="rotate(-90 32 32)"
                />
                <path
                  d="M20 33 L29 42 L45 23" fill="none" stroke={asGrid && i === 0 && ctx.isBento ? skin.onAccent : skin.accent} strokeWidth="6.5"
                  strokeLinecap="round" strokeLinejoin="round"
                  strokeDasharray="38" strokeDashoffset={38 * (1 - checkDraw)}
                />
              </svg>
              <div style={{flex: 1, minWidth: 0, textAlign: 'right'}}>
                <div
                  style={{
                    fontSize: fitLine(item.label, compact ? 42 : 46, asGrid ? 380 : 560, 30) * s,
                    fontWeight: 700, lineHeight: 1.35,
                    color: asGrid && i === 0 && ctx.isBento ? skin.onAccent : skin.ink,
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
  const vs = springP(frame, fps, itemStart(beat, 1, dur, ctx) + 8, POP);
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', gap: 56 * s}}>
      <Header ctx={ctx} align="center" />
      <div style={{position: 'relative', display: 'flex', gap: 30 * s, alignItems: 'stretch'}}>
        {pair.map((item, i) => {
          const start = itemStart(beat, i, dur, ctx);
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
      <Chips ctx={ctx} items={items.slice(2)} delay={itemStart(beat, 2, dur, ctx)} />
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
          const p = springP(frame, fps, itemStart(beat, i, dur, ctx), POP);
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
          const start = itemStart(beat, i, dur, ctx);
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
              {isFront && ctx.image ? (
                <ImageArt
                  ctx={ctx}
                  style={{
                    width: 170 * s, height: '100%', flexShrink: 0,
                    borderRadius: ctx.isKinetic ? 8 * s : 22 * s,
                  }}
                />
              ) : null}
              <div style={{flex: 1, minWidth: 0, textAlign: 'right'}}>
                <div
                  style={{
                    fontSize: fitLine(item.label, 47, isFront && ctx.image ? 380 : 520, 30) * s, fontWeight: 700,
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
            const start = itemStart(beat, i, dur, ctx);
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
            const labelIn = easeP(frame, itemStart(beat, i, dur, ctx) + 6, itemStart(beat, i, dur, ctx) + 20);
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
        <div style={{textAlign: 'center', opacity: easeP(frame, itemStart(beat, items.length, dur, ctx), itemStart(beat, items.length, dur, ctx) + 16)}}>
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
  const startAligned = ctx.layout === 'start' || ctx.variant === 2;
  return (
    <div
      style={{
        width: '100%', display: 'flex', flexDirection: 'column',
        alignItems: startAligned ? 'flex-start' : 'center', gap: 48 * s,
        textAlign: startAligned ? 'right' : 'center',
        ...(ctx.isBento
          ? {...panelStyle(ctx), padding: `${64 * s}px ${56 * s}px`, boxSizing: 'border-box' as const}
          : null),
      }}
    >
      {ctx.image ? (
        <ImageArt
          ctx={ctx}
          contain
          style={{
            width: 300 * s, height: 300 * s,
            borderRadius: ctx.isKinetic ? 12 * s : 44 * s,
            border: `${2 * s}px solid ${skin.border}`,
            opacity: clamp01(headlineIn),
            transform: `scale(${0.8 + 0.2 * headlineIn})`,
            boxShadow: `0 ${24 * s}px ${56 * s}px rgba(0,0,0,0.32)`,
          }}
        />
      ) : null}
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
          size={fitHeadline(beat.headline, ctx.image ? 92 : 112, 50)}
          align={startAligned ? 'right' : 'center'}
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

/** ١٠) صورة: كاملة الشاشة، أو مؤطرة، أو نصف علوي — والتعليق تحتها. */
const Photo: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, s} = ctx;
  const zoom = 1.08 - 0.08 * easeP(frame, 0, ctx.dur);
  const caption = springP(frame, fps, 12, SNAPPY);
  if (ctx.layout === 'full') {
    return (
      <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}>
        <div style={{position: 'absolute', inset: 0, transform: `scale(${zoom})`}}>
          <ImageArt ctx={ctx} style={{width: '100%', height: '100%'}} />
        </div>
        <div
          style={{
            position: 'absolute', inset: 0,
            background: 'linear-gradient(180deg, rgba(0,0,0,0.18) 0%, transparent 34%, transparent 52%, rgba(0,0,0,0.72) 100%)',
          }}
        />
        <div
          style={{
            position: 'absolute', left: 0, right: 0, bottom: 190 * s,
            padding: `0 ${84 * s}px`, direction: 'rtl',
            opacity: clamp01(caption),
            transform: `translateY(${(1 - clamp01(caption)) * 46 * s}px)`,
          }}
        >
          <div style={{width: 84 * s, height: 10 * s, borderRadius: 99 * s, background: skin.accent, marginBottom: 28 * s}} />
          <div style={{fontSize: fitHeadline(beat.headline, 96, 48) * s, fontWeight: 700, lineHeight: 1.3, color: '#FFFFFF', textShadow: `0 ${4 * s}px ${30 * s}px rgba(0,0,0,0.45)`}}>
            {beat.headline}
          </div>
          {beat.subline ? (
            <div style={{fontSize: fitLine(beat.subline, 40, 860, 28) * s, fontWeight: 500, lineHeight: 1.55, color: 'rgba(255,255,255,0.86)', marginTop: 18 * s}}>
              {beat.subline}
            </div>
          ) : null}
        </div>
      </div>
    );
  }
  const framed = ctx.layout === 'frame';
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', gap: 48 * s, alignItems: 'center'}}>
      <div
        style={{
          ...(framed ? {...panelStyle(ctx), padding: 26 * s} : null),
          width: '100%', boxSizing: 'border-box',
          transform: `rotate(${framed ? (ctx.variant === 1 ? 2.2 : -2.2) : 0}deg) translateY(${(1 - clamp01(caption)) * 60 * s}px)`,
          opacity: clamp01(caption),
        }}
      >
        <div style={{overflow: 'hidden', borderRadius: ctx.isKinetic ? 8 * s : 30 * s, height: (framed ? 880 : 760) * s}}>
          <div style={{width: '100%', height: '100%', transform: `scale(${zoom})`}}>
            <ImageArt ctx={ctx} style={{width: '100%', height: '100%'}} />
          </div>
        </div>
      </div>
      <div style={{textAlign: 'center', width: '100%'}}>
        <Highlighted ctx={ctx} text={beat.headline} size={fitHeadline(beat.headline, 80)} align="center" />
        {beat.subline ? (
          <div style={{fontSize: fitLine(beat.subline, 38, 840, 28) * s, fontWeight: 500, lineHeight: 1.55, color: skin.muted, marginTop: 16 * s}}>
            {beat.subline}
          </div>
        ) : null}
      </div>
      <Chips ctx={ctx} items={beat.items ?? []} delay={24} />
    </div>
  );
};

/** ١١) عرض: نجمة انفجار دوّارة فيها الخصم، وسعر قديم مشطوب. */
const Offer: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, s} = ctx;
  const pop = springP(frame, fps, 8, POP);
  const value = beat.bigValue || beat.items?.[0]?.value || 'خصم';
  const oldPrice = beat.items?.find((item) => item.note)?.note;
  const points = Array.from({length: 24}, (_, i) => {
    const angle = (i / 24) * Math.PI * 2;
    const radius = i % 2 === 0 ? 49 : 40;
    return `${50 + radius * Math.cos(angle)},${50 + radius * Math.sin(angle)}`;
  }).join(' ');
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', alignItems: ctx.layout === 'start' ? 'flex-start' : 'center', gap: 44 * s, textAlign: ctx.layout === 'start' ? 'right' : 'center'}}>
      <Header ctx={ctx} align={ctx.layout === 'start' ? 'right' : 'center'} base={84} />
      <div style={{position: 'relative', width: 640 * s, height: 640 * s, alignSelf: 'center'}}>
        <svg
          viewBox="0 0 100 100" width={640 * s} height={640 * s}
          style={{display: 'block', transform: `rotate(${frame * 0.35}deg) scale(${0.6 + 0.4 * pop})`, opacity: clamp01(pop), filter: ctx.isGlass ? `drop-shadow(0 0 ${36 * s}px ${hexA(skin.accent2, 0.55)})` : undefined}}
        >
          <polygon points={points} fill={skin.accent2} stroke={ctx.isKinetic ? skin.ink : 'none'} strokeWidth={ctx.isKinetic ? 1.2 : 0} />
        </svg>
        <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 * s, transform: `scale(${0.7 + 0.3 * pop})`, opacity: clamp01(pop)}}>
          <Ltr style={{fontSize: fitLine(value, 170, 440, 56) * s, fontWeight: 700, lineHeight: 1.05, color: ctx.isGlass ? '#2A1420' : skin.onAccent}}>
            {value}
          </Ltr>
          {beat.items?.[0]?.label ? (
            <div style={{fontSize: 40 * s, fontWeight: 700, color: ctx.isGlass ? 'rgba(42,20,32,0.78)' : hexA(skin.onAccent, 0.85)}}>
              {beat.items[0].label}
            </div>
          ) : null}
        </div>
      </div>
      {oldPrice ? (
        <div style={{alignSelf: 'center', opacity: easeP(frame, 30, 46), fontSize: 42 * s, fontWeight: 600, color: skin.muted}}>
          بدل <span style={{textDecoration: 'line-through', textDecorationThickness: `${4 * s}px`, color: skin.accent2}}>{oldPrice}</span>
        </div>
      ) : null}
      <Chips ctx={ctx} items={(beat.items ?? []).slice(1)} delay={34} />
    </div>
  );
};

/** ١٢) تقييم بالنجوم: رأي عميل ونجوم بتتملى واحدة واحدة. */
const Stars: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, s} = ctx;
  const rating = Math.min(5, Math.max(0, parseNumber(beat.bigValue || beat.items?.[0]?.value || '')?.value ?? 5));
  const starPath = 'M32 4 L40 24 L61 25 L45 38 L50 59 L32 47 L14 59 L19 38 L3 25 L24 24 Z';
  const attribution = easeP(frame, 34, 50);
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 44 * s, textAlign: 'center'}}>
      <div style={{display: 'flex', gap: 16 * s, direction: 'ltr'}}>
        {Array.from({length: 5}, (_, i) => {
          const p = springP(frame, fps, 8 + i * 7, POP);
          const filled = rating >= i + 0.75 ? 1 : rating >= i + 0.25 ? 0.5 : 0;
          return (
            <svg key={i} viewBox="0 0 64 64" width={104 * s} height={104 * s} style={{display: 'block', transform: `scale(${0.4 + 0.6 * p}) rotate(${(1 - clamp01(p)) * -30}deg)`, opacity: clamp01(p)}}>
              <path d={starPath} fill={hexA(skin.ink, 0.16)} />
              {filled > 0 ? (
                <path
                  d={starPath}
                  fill={ctx.isGlass ? '#FFC94D' : skin.accent}
                  opacity={filled}
                  style={ctx.isGlass ? {filter: `drop-shadow(0 0 ${12 * s}px rgba(255,201,77,0.7))`} : undefined}
                />
              ) : null}
            </svg>
          );
        })}
      </div>
      {beat.bigValue ? (
        <Ltr style={{fontSize: 64 * s, fontWeight: 700, color: skin.ink, opacity: attribution}}>
          {beat.bigValue}
        </Ltr>
      ) : null}
      <Highlighted ctx={ctx} text={beat.headline} size={fitHeadline(beat.headline, 82, 44)} align="center" />
      {beat.subline ? (
        <div style={{display: 'flex', alignItems: 'center', gap: 22 * s, opacity: attribution, transform: `translateY(${(1 - attribution) * 24 * s}px)`}}>
          {ctx.image ? (
            <ImageArt ctx={ctx} style={{width: 92 * s, height: 92 * s, borderRadius: '50%', border: `${3 * s}px solid ${skin.accent}`}} />
          ) : (
            <div style={{width: 92 * s, height: 92 * s, borderRadius: '50%', background: skin.accent, color: skin.onAccent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44 * s, fontWeight: 700}}>
              {[...beat.subline][0] ?? 'ط'}
            </div>
          )}
          <div style={{fontSize: fitLine(beat.subline, 40, 620, 28) * s, fontWeight: 600, color: skin.muted, textAlign: 'right'}}>
            {beat.subline}
          </div>
        </div>
      ) : null}
      <Chips ctx={ctx} items={beat.items ?? []} delay={40} />
    </div>
  );
};

/** ١٣) موبايل: نموذج تطبيق بصورة مرفوعة أو واجهة مرسومة من العناصر. */
const Phone: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, s} = ctx;
  const enter = springP(frame, fps, 6, SNAPPY);
  const tilt = ctx.variant === 1 ? -5 : ctx.variant === 2 ? 5 : -2.5;
  const rows = (beat.items ?? []).slice(0, 3);
  const phone = (
    <div
      style={{
        width: 500 * s, height: 1010 * s, flexShrink: 0,
        borderRadius: 64 * s,
        border: `${10 * s}px solid ${ctx.isBento ? skin.accent2 : hexA(skin.ink, 0.85)}`,
        background: ctx.isBento ? '#FFFFFF' : skin.bg,
        overflow: 'hidden', position: 'relative',
        boxShadow: ctx.isGlass
          ? `0 0 ${50 * s}px ${hexA(skin.accent, 0.4)}, 0 ${36 * s}px ${80 * s}px rgba(0,0,0,0.45)`
          : ctx.isKinetic
            ? `${16 * s}px ${16 * s}px 0 ${hexA(skin.accent, 0.8)}`
            : `0 ${30 * s}px ${70 * s}px rgba(0,0,0,0.22)`,
        transform: `translateY(${(1 - clamp01(enter)) * 130 * s}px) rotate(${tilt * clamp01(enter)}deg)`,
        opacity: clamp01(enter),
      }}
    >
      <div style={{position: 'absolute', top: 18 * s, left: '50%', transform: 'translateX(-50%)', width: 150 * s, height: 30 * s, borderRadius: 99 * s, background: hexA(skin.ink, 0.85), zIndex: 3}} />
      {ctx.image ? (
        <ImageArt ctx={ctx} style={{width: '100%', height: '100%'}} />
      ) : (
        <div style={{padding: `${76 * s}px ${34 * s}px ${34 * s}px`, display: 'flex', flexDirection: 'column', gap: 26 * s, direction: 'rtl', height: '100%', boxSizing: 'border-box'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 18 * s}}>
            <div style={{width: 64 * s, height: 64 * s, borderRadius: 18 * s, background: skin.accent, color: skin.onAccent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34 * s, fontWeight: 700}}>
              {[...(beat.headline || 'ت')][0]}
            </div>
            <div style={{flex: 1}}>
              <div style={{height: 22 * s, width: '72%', borderRadius: 99 * s, background: hexA(skin.ink, 0.75)}} />
              <div style={{height: 16 * s, width: '48%', borderRadius: 99 * s, background: hexA(skin.ink, 0.3), marginTop: 12 * s}} />
            </div>
          </div>
          <div style={{height: 72 * s, borderRadius: 99 * s, border: `${2 * s}px solid ${skin.border}`, background: hexA(skin.ink, 0.06), display: 'flex', alignItems: 'center', padding: `0 ${30 * s}px`, fontSize: 30 * s, fontWeight: 600, color: skin.muted}}>
            دوّر هنا…
          </div>
          {rows.map((item, i) => {
            const p = springP(frame, fps, itemStart(beat, i, ctx.dur, ctx) + 8, SNAPPY);
            return (
              <div
                key={i}
                style={{
                  ...panelStyle(ctx, i === 0),
                  borderRadius: 28 * s, padding: `${26 * s}px ${28 * s}px`,
                  opacity: clamp01(p),
                  transform: `translateY(${(1 - clamp01(p)) * 44 * s}px)`,
                  textAlign: 'right',
                }}
              >
                <div style={{fontSize: fitLine(item.label, 38, 380, 26) * s, fontWeight: 700, lineHeight: 1.35, color: i === 0 && ctx.isBento ? skin.onAccent : skin.ink}}>
                  {item.label}
                </div>
                {item.value || item.note ? (
                  <div style={{fontSize: 30 * s, fontWeight: 600, marginTop: 8 * s, color: i === 0 && ctx.isBento ? hexA(skin.onAccent, 0.85) : skin.accent}}>
                    {item.value ? <Ltr>{item.value}</Ltr> : item.note}
                  </div>
                ) : null}
              </div>
            );
          })}
          <div style={{marginTop: 'auto', display: 'flex', justifyContent: 'space-around', paddingTop: 18 * s, borderTop: `${2 * s}px solid ${skin.border}`}}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} style={{width: (i === 0 ? 54 : 26) * s, height: 26 * s, borderRadius: 99 * s, background: i === 0 ? skin.accent : hexA(skin.ink, 0.25)}} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
  if (ctx.layout === 'split' || ctx.layout === 'end') {
    return (
      <div style={{width: '100%', display: 'flex', alignItems: 'center', gap: 44 * s, flexDirection: ctx.layout === 'end' ? 'row-reverse' : 'row'}}>
        <div style={{flex: 1, minWidth: 0}}>
          <Header ctx={ctx} base={76} />
        </div>
        {phone}
      </div>
    );
  }
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 44 * s}}>
      <Header ctx={ctx} align="center" base={80} />
      {phone}
    </div>
  );
};

/** ١٤) شعار: كشف اللوجو المرفوع زي ما هو، بحلقة ولمعة. */
const Logo: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, s} = ctx;
  const reveal = springP(frame, fps, 8, POP);
  const ring = easeP(frame, 4, 36);
  const shine = easeP(frame, 26, 58);
  const textIn = easeP(frame, 30, 48);
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 48 * s, textAlign: 'center'}}>
      <div style={{position: 'relative', width: 620 * s, height: 620 * s}}>
        <div
          style={{
            position: 'absolute', inset: -34 * s, borderRadius: '50%',
            border: `${3 * s}px solid ${hexA(skin.accent, 0.5)}`,
            opacity: ring, transform: `scale(${0.86 + 0.14 * ring})`,
            boxShadow: ctx.isGlass ? `0 0 ${44 * s}px ${hexA(skin.accent, 0.35)}` : undefined,
          }}
        />
        <div
          style={{
            position: 'absolute', inset: 0, overflow: 'hidden',
            borderRadius: ctx.isKinetic ? 16 * s : 64 * s,
            border: `${2 * s}px solid ${skin.border}`,
            transform: `scale(${0.72 + 0.28 * reveal}) rotate(${(1 - clamp01(reveal)) * -6}deg)`,
            opacity: clamp01(reveal),
            boxShadow: `0 ${34 * s}px ${84 * s}px rgba(0,0,0,0.38)`,
          }}
        >
          <ImageArt ctx={ctx} contain style={{width: '100%', height: '100%'}} />
          <div
            style={{
              position: 'absolute', top: 0, bottom: 0, width: '42%',
              left: `${-50 + shine * 160}%`,
              background: 'linear-gradient(100deg, transparent, rgba(255,255,255,0.5), transparent)',
              transform: 'skewX(-18deg)', pointerEvents: 'none',
            }}
          />
        </div>
      </div>
      <div style={{opacity: textIn, transform: `translateY(${(1 - textIn) * 36 * s}px)`, width: '100%'}}>
        <Highlighted ctx={ctx} text={beat.headline} size={fitHeadline(beat.headline, 96, 48)} align="center" />
        {beat.subline ? (
          <div style={{fontSize: fitLine(beat.subline, 40, 840, 28) * s, fontWeight: 500, lineHeight: 1.55, color: skin.muted, marginTop: 18 * s}}>
            {beat.subline}
          </div>
        ) : null}
      </div>
      <Chips ctx={ctx} items={beat.items ?? []} delay={44} />
    </div>
  );
};

/** ١٥) عدّ تنازلي: خانات ساعة/دقيقة/ثانية بتقلّ فعليًا مع الوقت. */
const Countdown: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, s} = ctx;
  const hours = Math.min(999, Math.max(1, Math.round(parseNumber(beat.bigValue || '')?.value ?? 24)));
  const remaining = Math.max(0, hours * 3600 - frame / fps);
  const parts = [
    {value: Math.floor(remaining / 3600), label: 'ساعة'},
    {value: Math.floor((remaining % 3600) / 60), label: 'دقيقة'},
    {value: Math.floor(remaining % 60), label: 'ثانية'},
  ];
  const pulse = 1 + 0.03 * Math.sin(frame / 6);
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 52 * s, textAlign: 'center'}}>
      <Header ctx={ctx} align="center" base={88} />
      <div style={{display: 'flex', gap: 26 * s, direction: 'rtl', transform: `scale(${pulse})`}}>
        {parts.map((part, i) => {
          const p = springP(frame, fps, 14 + i * 8, POP);
          const tick = i === 2 ? 1 + 0.06 * Math.max(0, Math.sin((frame % fps) / fps * Math.PI)) : 1;
          return (
            <div key={part.label} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 * s, opacity: clamp01(p), transform: `translateY(${(1 - clamp01(p)) * 60 * s}px) scale(${tick})`}}>
              <div
                style={{
                  ...panelStyle(ctx, i === 2),
                  width: 248 * s, height: 280 * s,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderRadius: ctx.isKinetic ? 10 * s : 36 * s,
                }}
              >
                <Ltr style={{fontSize: 138 * s, fontWeight: 700, lineHeight: 1, color: i === 2 ? (ctx.isBento ? skin.onAccent : skin.accent2) : skin.ink, fontVariantNumeric: 'tabular-nums'}}>
                  {String(part.value).padStart(2, '0')}
                </Ltr>
              </div>
              <div style={{fontSize: 36 * s, fontWeight: 700, color: skin.muted, direction: 'rtl'}}>{part.label}</div>
            </div>
          );
        })}
      </div>
      <Chips ctx={ctx} items={beat.items ?? []} delay={36} />
    </div>
  );
};

/** ١٦) قبل/بعد: فاصل بيمسح بين الحالتين وبيقف عند النتيجة. */
const Slider: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, s} = ctx;
  const sweep = easeP(frame, 16, Math.min(ctx.dur - 18, 16 + ctx.fps * 1.6));
  const pos = 84 - sweep * 68; // قبل بيتراجع و«بعد» بيكشف
  const beforeLabel = beat.items?.[0]?.label || 'قبل';
  const afterLabel = beat.items?.[1]?.label || 'بعد';
  const full = ctx.layout === 'full';
  return (
    <div style={{width: '100%', height: full ? '100%' : undefined, display: 'flex', flexDirection: 'column', gap: full ? 0 : 48 * s}}>
      {!full ? <Header ctx={ctx} align="center" base={84} /> : null}
      <div
        style={{
          position: 'relative', width: '100%', flex: full ? 1 : undefined,
          height: full ? undefined : 980 * s,
          borderRadius: full ? 0 : ctx.isKinetic ? 10 * s : 40 * s,
          overflow: 'hidden',
          border: full ? undefined : `${2 * s}px solid ${skin.border}`,
          boxShadow: full ? undefined : `0 ${30 * s}px ${74 * s}px rgba(0,0,0,0.32)`,
        }}
      >
        <ImageArt ctx={ctx} label={afterLabel} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
        <div style={{position: 'absolute', inset: 0, clipPath: `inset(0 ${100 - pos}% 0 0)`}}>
          <ImageArt ctx={ctx} label={beforeLabel} filter="grayscale(0.92) brightness(0.72)" style={{width: '100%', height: '100%'}} />
        </div>
        <div style={{position: 'absolute', top: 0, bottom: 0, left: `${pos}%`, width: 6 * s, marginLeft: -3 * s, background: '#FFFFFF', boxShadow: `0 0 ${24 * s}px rgba(0,0,0,0.5)`}} />
        <div
          style={{
            position: 'absolute', top: '50%', left: `${pos}%`,
            transform: 'translate(-50%, -50%)',
            width: 104 * s, height: 104 * s, borderRadius: '50%',
            background: skin.accent, color: skin.onAccent,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 44 * s, fontWeight: 700,
            border: `${5 * s}px solid #FFFFFF`,
            boxShadow: `0 ${16 * s}px ${40 * s}px rgba(0,0,0,0.4)`,
          }}
        >
          <Ltr>‹›</Ltr>
        </div>
        {[
          {label: beforeLabel, side: 'left' as const, hot: false},
          {label: afterLabel, side: 'right' as const, hot: true},
        ].map((tag) => (
          <div
            key={tag.label}
            style={{
              position: 'absolute', top: 44 * s,
              ...(tag.side === 'left' ? {left: 44 * s} : {right: 44 * s}),
              background: tag.hot ? skin.accent : 'rgba(10,10,16,0.66)',
              color: tag.hot ? skin.onAccent : '#FFFFFF',
              borderRadius: 99 * s, padding: `${14 * s}px ${34 * s}px`,
              fontSize: fitLine(tag.label, 38, 320, 26) * s, fontWeight: 700,
              backdropFilter: `blur(${8 * s}px)`,
            }}
          >
            {tag.label}
          </div>
        ))}
        {full ? (
          <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, padding: `${120 * s}px ${84 * s}px ${190 * s}px`, background: 'linear-gradient(180deg, transparent, rgba(0,0,0,0.72))', direction: 'rtl'}}>
            <div style={{fontSize: fitHeadline(beat.headline, 92, 46) * s, fontWeight: 700, lineHeight: 1.3, color: '#FFFFFF'}}>{beat.headline}</div>
            {beat.subline ? (
              <div style={{fontSize: fitLine(beat.subline, 40, 860, 28) * s, fontWeight: 500, lineHeight: 1.55, color: 'rgba(255,255,255,0.86)', marginTop: 16 * s}}>{beat.subline}</div>
            ) : null}
          </div>
        ) : null}
      </div>
      {!full ? <Chips ctx={ctx} items={(beat.items ?? []).slice(2)} delay={40} /> : null}
    </div>
  );
};

/** ١٧) سبوت لايت: صورة في قوس وأشعة دوّارة وميزات حواليها. */
const Spotlight: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, fps, s} = ctx;
  const enter = springP(frame, fps, 6, SNAPPY);
  const split = ctx.layout === 'split';
  const art = (
    <div style={{position: 'relative', width: (split ? 470 : 640) * s, height: (split ? 560 : 680) * s, flexShrink: 0}}>
      <div
        style={{
          position: 'absolute', inset: -190 * s, borderRadius: '50%',
          background: `repeating-conic-gradient(from 0deg, ${hexA(skin.accent, ctx.isBento ? 0.16 : 0.2)} 0deg 9deg, transparent 9deg 24deg)`,
          transform: `rotate(${frame * 0.22}deg)`,
          opacity: easeP(frame, 4, 30),
          maskImage: 'radial-gradient(circle, black 0%, transparent 68%)',
          WebkitMaskImage: 'radial-gradient(circle, black 0%, transparent 68%)',
        }}
      />
      <div
        style={{
          position: 'absolute', inset: 0, overflow: 'hidden',
          borderRadius: ctx.isKinetic ? `${16 * s}px` : `${(split ? 235 : 320) * s}px ${(split ? 235 : 320) * s}px ${40 * s}px ${40 * s}px`,
          border: `${3 * s}px solid ${hexA(skin.accent, 0.65)}`,
          transform: `translateY(${(1 - clamp01(enter)) * 90 * s}px) scale(${0.94 + 0.06 * clamp01(enter)})`,
          opacity: clamp01(enter),
          boxShadow: ctx.isGlass ? `0 0 ${56 * s}px ${hexA(skin.accent, 0.4)}` : `0 ${32 * s}px ${78 * s}px rgba(0,0,0,0.3)`,
        }}
      >
        <ImageArt ctx={ctx} style={{width: '100%', height: '100%'}} />
      </div>
      {beat.bigValue ? (
        <div
          style={{
            position: 'absolute', bottom: -30 * s, insetInlineStart: -24 * s,
            background: skin.accent, color: skin.onAccent,
            borderRadius: 99 * s, padding: `${18 * s}px ${40 * s}px`,
            fontSize: 42 * s, fontWeight: 700,
            transform: `scale(${0.6 + 0.4 * springP(frame, fps, 30, POP)}) rotate(-4deg)`,
            boxShadow: `0 ${18 * s}px ${44 * s}px rgba(0,0,0,0.32)`,
          }}
        >
          <Ltr>{beat.bigValue}</Ltr>
        </div>
      ) : null}
    </div>
  );
  if (split) {
    return (
      <div style={{width: '100%', display: 'flex', alignItems: 'center', gap: 48 * s}}>
        <div style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 40 * s}}>
          <Header ctx={ctx} base={80} />
          <Chips ctx={ctx} items={beat.items ?? []} delay={28} />
        </div>
        {art}
      </div>
    );
  }
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 52 * s}}>
      {art}
      <div style={{textAlign: 'center', width: '100%'}}>
        <Highlighted ctx={ctx} text={beat.headline} size={fitHeadline(beat.headline, 84)} align="center" />
        {beat.subline ? (
          <div style={{fontSize: fitLine(beat.subline, 38, 840, 28) * s, fontWeight: 500, lineHeight: 1.55, color: skin.muted, marginTop: 16 * s}}>{beat.subline}</div>
        ) : null}
      </div>
      <Chips ctx={ctx} items={beat.items ?? []} delay={32} />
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
  photo: Photo,
  offer: Offer,
  stars: Stars,
  phone: Phone,
  logo: Logo,
  countdown: Countdown,
  slider: Slider,
  spotlight: Spotlight,
  cta: Cta,
};

const KNOWN_SFX: SoundName[] = [
  'click', 'rustle', 'tear', 'thud', 'tone', 'whoosh', 'pop',
  'riser', 'impact', 'shimmer', 'chime', 'pencil', 'tick', 'pin',
  'sweep', 'whoosh-soft', 'whoosh-fast', 'whoosh-deep', 'shuffle', 'cut-hit',
];

/** مدة تداخل الانتقال بالفريمات (عند ٣٠fps) — المشهدين بيتلاقوا فيها. */
const TRANSITION_FRAMES: Record<TransitionKind, number> = {
  none: 0, cut: 3, fade: 10, wipe: 10, push: 11, shape: 11,
  zoom: 12, sweep: 12, blur: 13, shuffle: 14,
};
const transitionFrames = (kind: TransitionKind, fps: number): number =>
  Math.round(((TRANSITION_FRAMES[kind] ?? 14) / 30) * fps);

/** صوت الانتقال: بداية عند أول التداخل وضربة خفيفة عند قمته (حدّ المشهد). */
const transitionCues = (
  kind: TransitionKind,
  layout: string,
  seed: number,
): Array<{sound: SoundName; at: 'start' | 'peak'; gain: number}> => {
  switch (kind) {
    case 'blur': return [{sound: 'sweep', at: 'start', gain: 0.55}];
    case 'sweep': return [{sound: 'sweep', at: 'start', gain: 0.62}];
    case 'fade': return [{sound: 'whoosh-soft', at: 'start', gain: 0.42}];
    case 'wipe': return [{sound: 'whoosh-fast', at: 'start', gain: 0.5}];
    case 'push':
      return [{sound: seed % 2 ? 'whoosh-deep' : 'whoosh-fast', at: 'start', gain: 0.55}];
    case 'zoom':
      return [
        {sound: 'whoosh-deep', at: 'start', gain: 0.5},
        {sound: layout === 'glass' ? 'shimmer' : 'pop', at: 'peak', gain: 0.3},
      ];
    case 'cut': return [{sound: 'cut-hit', at: 'peak', gain: 0.72}];
    case 'shape':
      return [
        {sound: 'whoosh-fast', at: 'start', gain: 0.5},
        {sound: 'cut-hit', at: 'peak', gain: 0.42},
      ];
    case 'shuffle':
      return [
        {sound: 'shuffle', at: 'start', gain: 0.6},
        {sound: 'pop', at: 'peak', gain: 0.3},
      ];
    default: return [];
  }
};

/**
 * مؤثرات البيت: صوت الستوري بورد عند أول الحركة (فريم ٣)، وبوب/تيك
 * خفيف مع ظهور كل عنصر بنفس توقيت رسمه، وكليك على ضغطة زر الـCTA.
 */
const BeatAudio: React.FC<{
  beat: StoryboardBeat;
  dur: number;
  muted: boolean;
  volume: number;
  layout: string;
  seed: number;
  itemStarts?: number[];
  isHook?: boolean;
}> = ({beat, dur, muted, volume, layout, seed, itemStarts, isHook}) => {
  if (muted || volume <= 0) return null;
  const cues: Array<{sound: SoundName; frame: number; gain: number}> = [];
  if (isHook) {
    // ضربة الهوك من أول فريم: صوت يوقف الإصبع مع النص الحاضر فورًا.
    cues.push({
      sound: layout === 'kinetic' ? 'cut-hit' : layout === 'glass' ? 'sweep' : 'impact',
      frame: 0,
      gain: 0.85,
    });
    cues.push({sound: 'impact', frame: 2, gain: 0.45});
  }
  if (beat.sfx && beat.sfx !== 'none') {
    const sound = KNOWN_SFX.includes(beat.sfx as SoundName)
      ? (beat.sfx as SoundName)
      : 'whoosh';
    // بعد قمة الانتقال بشوية وبصوت أهدى عشان ميزحمش صوت الانتقال.
    cues.push({sound, frame: 9, gain: 0.52});
  }
  // صوت ظهور العناصر بيتنوّع حسب الستايل وترتيب العنصر — مش بوب واحد مكرر.
  const itemSounds: SoundName[] =
    layout === 'kinetic'
      ? ['tick', 'click', 'tick', 'pop']
      : layout === 'glass'
        ? ['chime', 'pop', 'shimmer', 'pop']
        : ['pop', 'click', 'pop', 'tick'];
  const itemSound = (i: number): SoundName => itemSounds[(seed + i) % itemSounds.length];
  if (beat.visual === 'cta') {
    cues.push({sound: 'click', frame: pressFrame(dur), gain: 0.85});
  } else if (beat.visual === 'stars') {
    for (let i = 0; i < 5; i += 1) {
      cues.push({sound: 'chime', frame: 8 + i * 7, gain: 0.3});
    }
  } else if (beat.visual === 'countdown') {
    for (let f = 14; f < dur - 6; f += 30) {
      cues.push({sound: 'tick', frame: f, gain: 0.34});
    }
  } else if (beat.visual === 'offer' || beat.visual === 'logo') {
    cues.push({sound: beat.visual === 'offer' ? 'impact' : 'shimmer', frame: 26, gain: 0.5});
  } else if (
    beat.visual === 'checklist' || beat.visual === 'comparison' ||
    beat.visual === 'map-route' || beat.visual === 'card-stack' ||
    beat.visual === 'chart-bars' || beat.visual === 'phone'
  ) {
    const count = Math.min(beat.items?.length ?? 0, beat.visual === 'chart-bars' ? 5 : 4);
    for (let i = 0; i < count; i += 1) {
      cues.push({
        sound: itemSound(i),
        frame: itemStart(beat, i, dur, {itemStarts}) + (beat.visual === 'checklist' ? 13 : 2),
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
const IMAGE_VISUALS: VisualType[] = ['photo', 'phone', 'logo', 'slider', 'spotlight', 'stars'];

const BeatView: React.FC<{
  beat: StoryboardBeat;
  index: number;
  total: number;
  skin: Skin;
  fps: number;
  dur: number;
  s: number;
  isLast: boolean;
  images: string[];
  boardTitle: string;
  /** فريمات تداخل الدخول قبل حدّ المشهد (الانتقال بيبدأ والمشهد اللي قبله لسه ظاهر). */
  overlapIn: number;
  /** انتقال المشهد الجاي — بيقود حركة خروج المشهد ده في آخر فريماته. */
  nextTransition: TransitionKind;
  overlapOut: number;
  itemStarts?: number[];
  captionsOn?: boolean;
}> = ({beat, index, total, skin, fps, dur, s, isLast, images, boardTitle, overlapIn, nextTransition, overlapOut, itemStarts, captionsOn}) => {
  const rawFrame = useCurrentFrame();
  // محتوى المشهد بيبدأ حركته عند حدّه الحقيقي، والتداخل اللي قبله
  // للانتقال بس — كده الصوت والتعليق يفضلوا متزامنين مع الكلام.
  // الهوك استثناء مقصود: أول بيت بيبدأ من بعد دخوله (+٣٤ فريم) عشان
  // النص يكون حاضر وكبير من أول فريم، والحركة تكمل قدّام عينك.
  const isHook = index === 0 && total > 1;
  const frame = isHook ? rawFrame + 34 : rawFrame;
  const layout = layoutForBeat(boardTitle, beat, index);
  const seed = beatSeed(boardTitle, beat, index);
  const image =
    beat.imageIndex !== undefined
      ? images[beat.imageIndex]
      : IMAGE_VISUALS.includes(beat.visual) && images.length > 0
        ? images[index % images.length]
        : undefined;
  const ctx: Ctx = {
    beat, skin, frame, fps, dur, s,
    isGlass: skin.layout === 'glass',
    isKinetic: skin.layout === 'kinetic',
    isBento: skin.layout === 'bento',
    index, seed, variant: seed % 3, layout, image, boardTitle, itemStarts, hook: isHook,
  };
  const Primitive = PRIMITIVES[beat.visual] ?? HeroWord;
  const dir = seed % 2 === 0 ? 1 : -1;

  // --- دخول الانتقال: تقدّم ٠->١ على مدة التداخل ---
  const pin = overlapIn > 0 ? easeP(rawFrame, 0, overlapIn) : 1;
  const inStyle: {opacity: number; transform: string; filter?: string; clipPath?: string} = (() => {
    switch (index === 0 ? 'none' : beat.transition) {
      case 'fade':
        return {opacity: pin, transform: `translateY(${(1 - pin) * 36 * s}px)`};
      case 'blur':
        return {
          opacity: pin,
          transform: `scale(${1.07 - 0.07 * pin})`,
          filter: `blur(${(1 - pin) * 26 * s}px) saturate(${1 + (1 - pin) * 0.5})`,
        };
      case 'sweep':
        return {
          opacity: 0.15 + 0.85 * pin,
          transform: `translateX(${(1 - pin) * dir * 190 * s}px) scale(${0.97 + 0.03 * pin})`,
          filter: `blur(${(1 - pin) * 10 * s}px)`,
        };
      case 'wipe':
        return {
          opacity: 1,
          transform: `translateX(${(1 - pin) * dir * 60 * s}px)`,
          clipPath: `inset(0 ${dir > 0 ? (1 - pin) * 100 : 0}% 0 ${dir > 0 ? 0 : (1 - pin) * 100}%)`,
        };
      case 'push':
        return {opacity: 0.35 + 0.65 * pin, transform: `translateX(${(1 - pin) * dir * 1080 * s * 0.62}px)`};
      case 'zoom':
        return {
          opacity: pin,
          transform: `scale(${0.8 + 0.2 * pin})`,
          filter: `blur(${(1 - pin) * 8 * s}px)`,
        };
      case 'cut':
        return {opacity: pin >= 0.5 || overlapIn === 0 ? 1 : 0, transform: `scale(${1.03 - 0.03 * pin})`};
      case 'shape':
        return {
          opacity: pin,
          transform: `translateX(${(1 - pin) * dir * 320 * s}px) rotate(${(1 - pin) * dir * -2.5}deg)`,
        };
      case 'shuffle':
        return {
          opacity: pin,
          transform: `translateY(${(1 - pin) * 130 * s}px) scale(${0.94 + 0.06 * pin}) rotate(${(1 - pin) * dir * 1.6}deg)`,
        };
      default:
        return {opacity: 1, transform: 'none'};
    }
  })();

  // --- خروج يقود للانتقال الجاي: آخر فريمات المشهد بتتحرك ناحيته ---
  const pout = overlapOut > 0 && !isLast ? easeP(frame, dur - Math.round(overlapOut * 0.72), dur + Math.round(overlapOut * 0.28)) : 0;
  const outStyle: {opacity: number; transform: string; filter?: string} = (() => {
    if (pout <= 0) return {opacity: 1, transform: ''};
    switch (nextTransition) {
      case 'blur':
        return {opacity: 1 - pout * 0.82, transform: `scale(${1 + pout * 0.09})`, filter: `blur(${pout * 24 * s}px)`};
      case 'sweep':
        return {opacity: 1 - pout * 0.72, transform: `translateX(${-dir * pout * 240 * s}px)`, filter: `blur(${pout * 9 * s}px)`};
      case 'push':
        return {opacity: 1 - pout * 0.55, transform: `translateX(${-dir * pout * 1080 * s * 0.5}px)`};
      case 'zoom':
        return {opacity: 1 - pout * 0.85, transform: `scale(${1 + pout * 0.22})`, filter: `blur(${pout * 7 * s}px)`};
      case 'shape':
        return {opacity: 1 - pout * 0.85, transform: `translateX(${-dir * pout * 380 * s}px) rotate(${dir * pout * 2}deg)`};
      case 'shuffle':
        return {opacity: 1 - pout * 0.75, transform: `translateY(${-pout * 150 * s}px) scale(${1 - pout * 0.05}) rotate(${-dir * pout * 1.4}deg)`};
      case 'cut':
        return {opacity: 1, transform: `scale(${1 + pout * 0.02})`};
      case 'wipe':
        return {opacity: 1 - pout * 0.7, transform: `translateX(${-dir * pout * 90 * s}px)`};
      default:
        return {opacity: 1 - pout, transform: `translateY(${-pout * 30 * s}px)`};
    }
  })();

  const motionP = beat.motion === 'pop'
    ? springP(frame, fps, 2, POP)
    : easeP(frame, 2, 22);
  const enterDir = seed % 3;
  const motionTransform = (() => {
    switch (beat.motion) {
      case 'rise':
        return enterDir === 0
          ? `translateY(${(1 - clamp01(motionP)) * 52 * s}px)`
          : `translate(${(enterDir === 1 ? 1 : -1) * (1 - clamp01(motionP)) * 64 * s}px, ${(1 - clamp01(motionP)) * 24 * s}px)`;
      case 'pop':
        return `scale(${0.93 + 0.07 * motionP})`;
      case 'slide':
        return `translateX(${(1 - clamp01(motionP)) * (enterDir === 2 ? -96 : 96) * s}px)`;
      case 'zoom':
        return `scale(${0.86 + 0.14 * clamp01(motionP)})`;
      case 'flip':
        return `perspective(${1400 * s}px) rotateX(${(1 - clamp01(motionP)) * -42}deg)`;
      default:
        return '';
    }
  })();

  // --- حركة مستمرة: كاميرا بطيئة (دفع/انزلاق) + تنفّس خفيف طول المشهد ---
  const camP = clamp01(frame / Math.max(1, dur));
  const camMode = seed % 3; // ٠ دفع لجوه، ١ انزلاق أفقي، ٢ دفع مع ميل رأسي
  const camScale = 1 + (camMode === 1 ? 0.018 : 0.038) * camP;
  const camX = camMode === 1 ? dir * (camP - 0.5) * 34 * s : dir * camP * 10 * s;
  const camY = camMode === 2 ? (0.5 - camP) * 30 * s : 0;
  const floatY = Math.sin(frame / 26 + seed) * (ctx.isKinetic ? 3 : 6) * s;
  const breathe = 1 + Math.sin(frame / 34 + seed * 1.3) * 0.004;
  const cameraTransform =
    `translate(${camX}px, ${camY + floatY}px) scale(${camScale * breathe})`;

  const fullBleed = layout === 'full' && (beat.visual === 'photo' || beat.visual === 'slider');
  const wrapperOpacity = inStyle.opacity * outStyle.opacity;
  const wrapperTransform = [inStyle.transform, outStyle.transform].filter((x) => x && x !== 'none').join(' ');
  const wrapperFilter = [inStyle.filter, outStyle.filter].filter(Boolean).join(' ') || undefined;

  return (
    <AbsoluteFill>
      {/* بارالاكس: الخلفية بتتحرك عكس الكاميرا أبطأ من المحتوى */}
      <AbsoluteFill
        style={{
          transform: `translate(${-camX * 0.45}px, ${-camY * 0.45}px) scale(1.06)`,
          filter: wrapperFilter,
        }}
      >
        <Backdrop ctx={ctx} index={index} />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          opacity: wrapperOpacity,
          transform: wrapperTransform || undefined,
          filter: wrapperFilter,
          clipPath: inStyle.clipPath,
        }}
      >
        <div
          style={{
            height: '100%', boxSizing: 'border-box',
            padding: fullBleed
              ? 0
              : layout === 'top'
                ? `${150 * s}px ${84 * s}px ${(captionsOn ? 452 : 148) * s}px`
                : layout === 'bottom'
                  ? `${118 * s}px ${84 * s}px ${(captionsOn ? 452 : 210) * s}px`
                  : `${118 * s}px ${84 * s}px ${(captionsOn ? 452 : 148) * s}px`,
            display: 'flex', flexDirection: 'column',
            justifyContent: fullBleed
              ? 'stretch'
              : layout === 'top'
                ? 'flex-start'
                : layout === 'bottom'
                  ? 'flex-end'
                  : 'center',
            direction: 'rtl', fontFamily: skin.font, color: skin.ink,
            transform: `${motionTransform} ${cameraTransform} ${isHook ? `scale(${1.04 - 0.04 * easeP(rawFrame, 0, 14) + Math.sin(Math.min(1, rawFrame / 18) * Math.PI) * 0.012})` : ''}`.trim(),
            transformOrigin: 'center center',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: fullBleed ? undefined : 920 * s,
              height: fullBleed ? '100%' : undefined,
              margin: fullBleed ? 0 : '0 auto',
            }}
          >
            <Primitive ctx={ctx} />
          </div>
        </div>
      </AbsoluteFill>
      {index > 0 && pin < 1 ? (
        <TransitionOverlay ctx={ctx} kind={beat.transition} p={pin} dir={dir} />
      ) : null}
      {isHook ? <HookFx ctx={{...ctx, frame: rawFrame}} /> : null}
      <Progress ctx={ctx} index={index} total={total} />
    </AbsoluteFill>
  );
};

/**
 * طبقة الانتقال فوق المشهدين أثناء التداخل: شريط ضوء للزجاج،
 * أشكال حادة للكينيتك، خلايا شبكة بتتبدل للبينتو، وفلاش قصّ.
 */
const TransitionOverlay: React.FC<{ctx: Ctx; kind: TransitionKind; p: number; dir: number}> = ({
  ctx, kind, p, dir,
}) => {
  const {skin, s} = ctx;
  if (kind === 'sweep' || kind === 'blur') {
    const x = dir > 0 ? -60 + p * 220 : 160 - p * 220;
    return (
      <AbsoluteFill style={{overflow: 'hidden', pointerEvents: 'none'}}>
        <div
          style={{
            position: 'absolute', top: '-20%', bottom: '-20%', width: '46%',
            left: `${x}%`,
            background: `linear-gradient(100deg, transparent, ${hexA(skin.accent, 0.5)}, rgba(255,255,255,0.72), ${hexA(skin.accent2, 0.45)}, transparent)`,
            transform: `skewX(${dir * -14}deg)`,
            filter: `blur(${10 * s}px)`,
            opacity: Math.sin(Math.PI * clamp01(p)),
          }}
        />
      </AbsoluteFill>
    );
  }
  if (kind === 'shape' || kind === 'cut') {
    const bars = kind === 'cut' ? 3 : 4;
    return (
      <AbsoluteFill style={{overflow: 'hidden', pointerEvents: 'none'}}>
        {Array.from({length: bars}, (_, i) => {
          const local = clamp01(p * 1.35 - i * 0.09);
          const gone = clamp01((p - 0.45) * 2.2 - i * 0.07);
          const x = dir > 0 ? -115 + local * 115 + gone * 115 : 115 - local * 115 - gone * 115;
          return (
            <div
              key={i}
              style={{
                position: 'absolute', left: 0, right: 0,
                top: `${(i * 100) / bars}%`, height: `${100 / bars + 1}%`,
                background: i % 2 ? skin.accent2 : skin.accent,
                transform: `translateX(${x}%)`,
              }}
            />
          );
        })}
      </AbsoluteFill>
    );
  }
  if (kind === 'shuffle') {
    const cols = 3;
    const rows = 5;
    return (
      <AbsoluteFill style={{overflow: 'hidden', pointerEvents: 'none'}}>
        {Array.from({length: cols * rows}, (_, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const delay = ((col + row) % 4) * 0.08;
          const local = clamp01((p - delay) / 0.55);
          const gone = clamp01((p - 0.5 - delay) / 0.45);
          const scale = Math.sin(Math.PI * Math.min(1, local)) * (1 - gone) * 0.92;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: `${(col * 100) / cols}%`, top: `${(row * 100) / rows}%`,
                width: `${100 / cols}%`, height: `${100 / rows}%`,
                padding: 10 * s, boxSizing: 'border-box',
              }}
            >
              <div
                style={{
                  width: '100%', height: '100%', borderRadius: 30 * s,
                  background: (col + row) % 2 ? hexA(skin.accent, 0.42) : hexA(skin.accent2, 0.36),
                  transform: `scale(${scale}) rotate(${(1 - local) * (i % 2 ? 6 : -6)}deg)`,
                  opacity: scale,
                }}
              />
            </div>
          );
        })}
      </AbsoluteFill>
    );
  }
  return null;
};

/**
 * معالجة الهوك البصرية في أول ~١.٥ ثانية: فلاش وحلقة/أشرطة بشخصية
 * النمط فوق محتوى حاضر أصلًا من أول فريم (مفيش تلاشي بطيء)، ولو نص
 * الهوك مختلف عن العنوان بيظهر كبنر كبير فوق أول ثانيتين.
 */
const HookFx: React.FC<{ctx: Ctx}> = ({ctx}) => {
  const {beat, skin, frame, s} = ctx;
  const p = easeP(frame, 0, 26);
  const banner = beat.hookText && beat.hookText !== beat.headline ? beat.hookText : '';
  const bannerOut = easeP(frame, 52, 68);
  return (
    <AbsoluteFill style={{pointerEvents: 'none', overflow: 'hidden'}}>
      <div
        style={{
          position: 'absolute', inset: 0,
          background: ctx.isKinetic ? skin.accent : hexA(skin.accent, 0.55),
          opacity: (ctx.isKinetic ? 0.16 : 0.22) * (1 - p),
        }}
      />
      {ctx.isGlass ? (
        <div
          style={{
            position: 'absolute', top: '-20%', bottom: '-20%', width: '42%',
            left: `${-55 + p * 210}%`,
            background: `linear-gradient(100deg, transparent, rgba(255,255,255,0.75), ${hexA(skin.accent, 0.5)}, transparent)`,
            transform: 'skewX(-14deg)', filter: `blur(${10 * s}px)`,
            opacity: Math.sin(Math.PI * clamp01(p)),
          }}
        />
      ) : ctx.isKinetic ? (
        <>
          {[0, 1].map((i) => (
            <div
              key={i}
              style={{
                position: 'absolute', left: 0, right: 0,
                [i === 0 ? 'top' : 'bottom']: 0,
                height: 26 * s, background: i === 0 ? skin.accent : skin.accent2,
                transform: `scaleX(${p})`, transformOrigin: i === 0 ? 'right' : 'left',
                opacity: 1 - easeP(frame, 30, 48),
              }}
            />
          ))}
        </>
      ) : (
        <div
          style={{
            position: 'absolute', inset: 34 * s, borderRadius: 44 * s,
            border: `${5 * s}px solid ${hexA(skin.accent, 0.85)}`,
            transform: `scale(${0.94 + 0.06 * p})`,
            opacity: (1 - easeP(frame, 28, 46)) * 0.9,
          }}
        />
      )}
      <div
        style={{
          position: 'absolute', width: 900 * s, height: 900 * s, borderRadius: '50%',
          top: '42%', left: '50%',
          border: `${4 * s}px solid ${hexA(skin.accent, 0.65)}`,
          transform: `translate(-50%, -50%) scale(${0.55 + 0.65 * p})`,
          opacity: (1 - p) * 0.85,
        }}
      />
      {banner ? (
        <div
          style={{
            position: 'absolute', top: 150 * s, left: 64 * s, right: 64 * s,
            display: 'flex', justifyContent: 'center',
            opacity: 1 - bannerOut,
            transform: `translateY(${-bannerOut * 40 * s}px) scale(${1.06 - 0.06 * easeP(frame, 0, 12)})`,
          }}
        >
          <div
            style={{
              background: skin.accent, color: skin.onAccent,
              fontFamily: skin.font, fontWeight: 800, direction: 'rtl',
              fontSize: fitLine(banner, 68, 820, 40) * s, lineHeight: 1.35,
              padding: `${22 * s}px ${44 * s}px`, borderRadius: ctx.isKinetic ? 10 * s : 30 * s,
              boxShadow: `0 ${24 * s}px ${60 * s}px rgba(0,0,0,0.35)`,
              textAlign: 'center',
            }}
          >
            {banner}
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/**
 * كابشن كلمة-كلمة فوق منطقة أمان السوشيال (فوق أزرار/نصوص تيك توك
 * وريلز اللي بتغطي آخر ~١٥٪ من الشاشة): عبارة قصيرة في كبسولة
 * غامقة، الكلمة الحالية ملوّنة ومكبّرة، اللي اتقال أبيض، والجاي
 * خافت. نفس الطبقة في المعاينة والتصدير لأنها جوّه الكومبوزيشن.
 */
const CaptionsLayer: React.FC<{
  beats: StoryboardBeat[];
  beatStarts: number[];
  voiceSeconds?: number;
  skin: Skin;
  s: number;
  fps: number;
  size: 'medium' | 'large';
  color: 'accent' | 'white' | 'yellow';
}> = ({beats, beatStarts, voiceSeconds, skin, s, fps, size, color}) => {
  const frame = useCurrentFrame();
  const seconds = frame / fps;
  const chunks = React.useMemo(
    () => captionChunks(captionWords(beats, beatStarts, voiceSeconds)),
    [beats, beatStarts, voiceSeconds],
  );
  const chunk = captionChunkAt(chunks, seconds);
  if (!chunk) return null;
  const highlight = color === 'yellow' ? '#FFD60A' : color === 'white' ? '#FFFFFF' : skin.accent;
  const onHighlight = color === 'accent' ? skin.onAccent : '#141414';
  const enter = springP(frame, fps, Math.round(chunk.start * fps), POP);
  const fontSize = (size === 'large' ? 56 : 46) * s;
  return (
    <div
      style={{
        position: 'absolute', left: 0, right: 0, bottom: 302 * s, zIndex: 20,
        display: 'flex', justifyContent: 'center', padding: `0 ${56 * s}px`,
        boxSizing: 'border-box', pointerEvents: 'none',
      }}
    >
      <div
        style={{
          direction: 'rtl', fontFamily: skin.font, fontWeight: 800,
          fontSize, lineHeight: 1.5, textAlign: 'center',
          background: 'rgba(8,10,16,0.62)',
          backdropFilter: `blur(${12 * s}px)`,
          border: `${1.5 * s}px solid rgba(255,255,255,0.16)`,
          borderRadius: 30 * s, padding: `${20 * s}px ${36 * s}px`,
          maxWidth: 920 * s,
          opacity: clamp01(enter),
          transform: `translateY(${(1 - clamp01(enter)) * 26 * s}px) scale(${0.94 + 0.06 * enter})`,
          boxShadow: `0 ${22 * s}px ${54 * s}px rgba(0,0,0,0.4)`,
        }}
      >
        {chunk.words.map((word, i) => {
          const current = seconds >= word.start && seconds < word.end;
          const spoken = seconds >= word.end;
          return (
            <React.Fragment key={`${word.start}-${i}`}>
              {i > 0 ? ' ' : null}
              <span
                style={{
                  display: 'inline-block',
                  color: current ? onHighlight : spoken ? '#FFFFFF' : 'rgba(255,255,255,0.52)',
                  background: current ? highlight : 'transparent',
                  borderRadius: 12 * s,
                  padding: `0 ${10 * s}px`,
                  transform: current ? 'scale(1.09)' : 'scale(1)',
                  textShadow: current ? 'none' : `0 ${3 * s}px ${14 * s}px rgba(0,0,0,0.55)`,
                }}
              >
                {word.text}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    </div>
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
  // صور المشروع المرفوعة (data URLs): project.images هي العقد،
  // وبنقبل أي مصدر قديم (صور المشاهد) كاحتياطي عشان مفيش صورة تضيع.
  const projectImages = (project as unknown as {images?: unknown}).images;
  const images: string[] = Array.isArray(projectImages)
    ? projectImages.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0)
    : (project.scenes ?? [])
        .map((scene) => scene.imageUrl)
        .filter((entry): entry is string => typeof entry === 'string' && entry.length > 0);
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

  // حدود المشاهد وتداخلات الانتقال: المشهد الجاي بيبدأ قبل حدّه
  // بفريمات الانتقال، والمشهد الحالي بيخرج في نفس النافذة — المدة
  // الكلية ثابتة والتزامن مع التعليق محفوظ.
  //
  // بيت-سينك: مع تراك مكتبة جاهز (BPM وأوفست معروفين) حدود المشاهد
  // بتتسناب على أقرب بيت موسيقي في سماحية صغيرة، فالانتقال بيضرب
  // على الإيقاع. الموسيقى المرفوعة ملهاش شبكة معروفة فمفيش سناب.
  // ولما فيه تعليق صوتي السماحية بتضيق عشان الكلام له الأولوية.
  const snapTrack =
    builtInTrack && !audio?.musicId && audio?.musicTrackId !== 'none' && !isMuted
      ? builtInTrack
      : null;
  const hasVoice = Boolean(voiceUrl || (audio?.voiceSeconds && audio.voiceSeconds > 0));
  const boundaryTolerance = hasVoice ? 0.1 : 0.24;
  const rawStarts: number[] = [];
  beats.reduce((cursor, beat, i) => {
    rawStarts[i] = cursor;
    return cursor + (beat.seconds || 3);
  }, 0);
  const beatStartSeconds = rawStarts.map((start, i) => {
    if (i === 0 || !snapTrack) return start;
    const snapped = snapToBeat(start, snapTrack, boundaryTolerance);
    // حماية: مفيش مشهد يقصر عن ١.٦ ثانية ولا الحدود تتقاطع.
    const previous = rawStarts[i - 1] + 1.6;
    const next = (rawStarts[i + 1] ?? boardTotal) - 1.6;
    return Math.min(Math.max(snapped, previous), Math.max(previous, next));
  });
  const beatFrames = beats.map((beat, i) => {
    const end = i + 1 < beats.length ? beatStartSeconds[i + 1] : boardTotal;
    return Math.max(1, Math.round((end - beatStartSeconds[i]) * fps));
  });
  const starts = beatStartSeconds.map((start) => Math.round(start * fps));
  // دخول العناصر الكبيرة بيتسناب هو كمان على الشبكة (سماحية أضيق).
  const itemStartsByBeat = beats.map((beat, i) => {
    if (!snapTrack) return undefined;
    const dur = beatFrames[i];
    const list: number[] = [];
    for (let item = 0; item < 9; item += 1) {
      const base = itemStart(beat, item, dur);
      const absolute = beatStartSeconds[i] + base / fps;
      const snapped = snapToBeat(absolute, snapTrack, hasVoice ? 0.09 : 0.16);
      let frame = Math.round((snapped - beatStartSeconds[i]) * fps);
      frame = Math.min(Math.max(frame, 6), Math.max(6, dur - 12));
      if (item > 0) frame = Math.max(frame, list[item - 1] + 4);
      list.push(frame);
    }
    return list;
  });
  const captionsOn = audio?.captionsEnabled !== false;
  const captionBeats = beats.map((beat, i) => ({...beat, seconds: beatFrames[i] / fps}));
  const overlaps = beats.map((beat, i) =>
    i === 0 ? 0 : Math.min(transitionFrames(beat.transition, fps), Math.floor(beatFrames[i - 1] / 3)),
  );

  const sequences = beats.map((beat, index) => {
    const frames = beatFrames[index];
    const overlapIn = overlaps[index];
    const nextTransition = beats[index + 1]?.transition ?? 'none';
    const overlapOut = index + 1 < beats.length ? overlaps[index + 1] : 0;
    return (
      <React.Fragment key={beat.id || `beat-${index}`}>
        <Sequence
          from={starts[index] - overlapIn}
          durationInFrames={frames + overlapIn}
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
            images={images}
            boardTitle={board?.title ?? project.name ?? ''}
            overlapIn={overlapIn}
            nextTransition={nextTransition}
            overlapOut={overlapOut}
            itemStarts={itemStartsByBeat[index]}
            captionsOn={captionsOn}
          />
        </Sequence>
        <Sequence from={starts[index]} durationInFrames={frames} layout="none" name={`audio:${beat.visual}`}>
          <BeatAudio
            beat={beat}
            dur={frames}
            muted={isMuted}
            volume={audio?.sfxVolume ?? 0.9}
            layout={skin.layout}
            seed={beatSeed(board?.title ?? project.name ?? '', beat, index)}
            itemStarts={itemStartsByBeat[index]}
            isHook={index === 0 && beats.length > 1}
          />
        </Sequence>
      </React.Fragment>
    );
  });

  // أصوات الانتقالات على حدود المشاهد بالفريم: بداية التداخل وقمته.
  const transitionAudio = isMuted || (audio?.sfxVolume ?? 0.9) <= 0
    ? null
    : beats.map((beat, index) => {
        if (index === 0) return null;
        const seed = beatSeed(board?.title ?? project.name ?? '', beat, index);
        return transitionCues(beat.transition, skin.layout, seed).map((cue, cueIndex) => {
          const at = cue.at === 'start'
            ? starts[index] - overlaps[index]
            : starts[index] - (beat.transition === 'cut' ? 1 : 0);
          return (
            <Sequence
              key={`transition-${index}-${cueIndex}`}
              from={Math.max(0, at)}
              durationInFrames={60}
              layout="none"
              name={`transition:${beat.transition}:${cue.sound}`}
            >
              <Audio
                src={staticFile(`audio/${cue.sound}.wav`)}
                volume={cue.gain * (audio?.sfxVolume ?? 0.9) * 0.74}
              />
            </Sequence>
          );
        });
      });

  return (
    <AbsoluteFill style={{backgroundColor: skin.bg}}>
      {sequences}
      {captionsOn && beats.length > 0 ? (
        <CaptionsLayer
          beats={captionBeats}
          beatStarts={beatStartSeconds}
          voiceSeconds={hasVoice ? audio?.voiceSeconds : undefined}
          skin={skin}
          s={s}
          fps={fps}
          size={audio?.captionSize ?? 'large'}
          color={audio?.captionColor ?? 'accent'}
        />
      ) : null}
      {transitionAudio}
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
