import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ensureFonts} from '../fonts';
import {BENTO, bentoFrame, type BentoFormat} from './bento.config';
import type {Scene} from '../../schema/project';
import {bentoFromScene} from './sceneMap';

ensureFonts();

export type BentoShowcaseProps = {
  /** 1920×1080 or 1080×1920 — the same beats, re-flowed. */
  format?: BentoFormat;
  /** مشهد المستخدم: العنوان هو البرومبت اللي بيتكتب، والنقاط هي الشرائح. */
  scene?: Scene;
  /** مدة المشهد بالثواني: بتضغط خط البيتات على المدة دي. */
  durationSeconds?: number;
  /** ActiveSpan: columns the active side gets. Both sides always sum to 12. */
  activeSpan?: number;
  /** Gutter: the gap between grid cells, in px. */
  gutter?: number;
  /** ReflowFrames: how long the card swap takes (spec: 12–16 frames). */
  reflowFrames?: number;
  showCursor?: boolean;
  showStyleName?: boolean;
};

type Rect = {x: number; y: number; w: number; h: number};

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lerpRect = (a: Rect, b: Rect, t: number): Rect => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  w: lerp(a.w, b.w, t),
  h: lerp(a.h, b.h, t),
});
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
/** منحنى تباطؤ ناعم لتبديل أماكن البطاقات. */
const SOFT = Easing.bezier(0.33, 0, 0.16, 1);

/** Deterministic noise so every render of the same frame is identical. */
const noise = (seed: number): number => {
  let t = seed + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Grid = {content: Rect; colW: number; rowH: number; gutter: number};

const buildGrid = (width: number, height: number, format: BentoFormat, gutter: number): Grid => {
  const mx = Math.round(width * BENTO.grid.readingMargin);
  const my = Math.round(
    height * (format === 'landscape' ? BENTO.grid.readingMargin : BENTO.grid.verticalMargin),
  );
  const content: Rect = {x: mx, y: my, w: width - mx * 2, h: height - my * 2};
  return {
    content,
    gutter,
    colW: (content.w - (BENTO.grid.columns - 1) * gutter) / BENTO.grid.columns,
    rowH: (content.h - (BENTO.grid.rows - 1) * gutter) / BENTO.grid.rows,
  };
};

const colsW = (grid: Grid, n: number): number => n * grid.colW + (n - 1) * grid.gutter;
const rowsH = (grid: Grid, n: number): number => n * grid.rowH + (n - 1) * grid.gutter;

type Hero = 'script' | 'voice';

/**
 * Bento card geometry.
 * Landscape: hero side on the right (script), two equal cards stacked on the
 * left (voice, preview); the left side gets `leftSpan` columns, the right one
 * gets the rest, and they always add up to 12.
 * Vertical: the three cards stack top to bottom and the active one grows
 * vertically (spec: «على المقاس الرأسي رتّب البطاقات فوق بعضها واجعل النشطة
 * تتوسع رأسيًا»).
 */
const cardRects = (
  grid: Grid,
  format: BentoFormat,
  leftSpan: number,
  hero: Hero,
): {script: Rect; voice: Rect; preview: Rect} => {
  const c = grid.content;
  if (format === 'landscape') {
    const leftW = colsW(grid, leftSpan);
    const rightW = colsW(grid, BENTO.grid.columns - leftSpan);
    const half = rowsH(grid, BENTO.grid.rows / 2);
    return {
      script: {x: c.x + c.w - rightW, y: c.y, w: rightW, h: c.h},
      voice: {x: c.x, y: c.y, w: leftW, h: half},
      preview: {x: c.x, y: c.y + half + grid.gutter, w: leftW, h: half},
    };
  }
  const weights = hero === 'voice' ? [1.5, 3, 1.5] : [2, 2, 2];
  const total = weights.reduce((sum, w) => sum + w, 0);
  const unit = (c.h - 2 * grid.gutter) / total;
  const h0 = weights[0] * unit;
  const h1 = weights[1] * unit;
  const h2 = weights[2] * unit;
  return {
    script: {x: c.x, y: c.y, w: c.w, h: h0},
    voice: {x: c.x, y: c.y + h0 + grid.gutter, w: c.w, h: h1},
    preview: {x: c.x, y: c.y + h0 + h1 + 2 * grid.gutter, w: c.w, h: h2},
  };
};

const Chip: React.FC<{label: string; tone: 'idle' | 'active' | 'done'; s: number}> = ({label, tone, s}) => {
  const active = tone === 'active';
  const done = tone === 'done';
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12 * s,
        padding: `${10 * s}px ${22 * s}px`,
        borderRadius: 999,
        border: `${BENTO.borderWidth}px solid ${active ? 'transparent' : BENTO.palette.border}`,
        background: active ? BENTO.palette.active : done ? 'rgba(0,107,87,0.10)' : 'transparent',
        color: active ? BENTO.palette.onActive : done ? BENTO.palette.active : BENTO.palette.muted,
        fontFamily: BENTO.type.display,
        fontSize: BENTO.type.detail * s,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        lineHeight: 1,
      }}
    >
      <span
        style={{
          width: 12 * s,
          height: 12 * s,
          borderRadius: 999,
          background: active || done ? (active ? BENTO.palette.onActive : BENTO.palette.active) : BENTO.palette.faint,
        }}
      />
      {label}
    </div>
  );
};

const Card: React.FC<{
  rect: Rect;
  title: string;
  status?: {label: string; tone: 'idle' | 'active' | 'done'};
  s: number;
  active?: boolean;
  opacity?: number;
  zIndex?: number;
  radius?: number;
  shadowLift?: number;
  children?: React.ReactNode;
}> = ({rect, title, status, s, active = false, opacity = 1, zIndex = 10, radius = BENTO.radius, shadowLift = 1, children}) => (
  <div
    style={{
      position: 'absolute',
      left: rect.x,
      top: rect.y,
      width: rect.w,
      height: rect.h,
      opacity,
      zIndex,
      boxSizing: 'border-box',
      padding: BENTO.grid.innerPad * s,
      borderRadius: radius * s,
      background: BENTO.palette.surface,
      border: `${BENTO.borderWidth * s}px solid ${active ? BENTO.palette.active : BENTO.palette.border}`,
      boxShadow: active
        ? `0 ${28 * shadowLift * s}px ${60 * shadowLift * s}px rgba(19,45,43,0.16)`
        : `0 ${16 * shadowLift * s}px ${34 * shadowLift * s}px rgba(19,45,43,0.07)`,
      display: 'flex',
      flexDirection: 'column',
      gap: 18 * s,
      overflow: 'hidden',
      direction: 'rtl',
    }}
  >
    <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 * s}}>
      {/* عنوان البطاقة ثابت النسبة بين الحالتين: حجمه لا يتبع حجم البطاقة. */}
      <div
        style={{
          fontFamily: BENTO.type.display,
          fontSize: BENTO.type.title * s,
          fontWeight: 700,
          color: BENTO.palette.ink,
          lineHeight: 1.15,
          letterSpacing: '-0.01em',
        }}
      >
        {title}
      </div>
      {status ? <Chip label={status.label} tone={status.tone} s={s} /> : null}
    </div>
    <div style={{flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column'}}>{children}</div>
  </div>
);

const Caret: React.FC<{s: number; visible: boolean}> = ({s, visible}) => (
  <span
    style={{
      display: 'inline-block',
      width: 4 * s,
      height: 46 * s,
      marginInlineStart: 6 * s,
      borderRadius: 2 * s,
      background: BENTO.palette.active,
      opacity: visible ? 1 : 0,
      verticalAlign: 'text-bottom',
    }}
  />
);

const Waveform: React.FC<{
  width: number;
  height: number;
  s: number;
  frame: number;
  settle: number;
  bars: number;
  live: boolean;
}> = ({width, height, s, frame, settle, bars, live}) => {
  const gap = 6 * s;
  const barW = Math.max(3 * s, (width - gap * (bars - 1)) / bars);
  return (
    <div style={{display: 'flex', alignItems: 'center', gap, width, height}}>
      {Array.from({length: bars}).map((_, index) => {
        const base = 0.28 + 0.72 * noise(index * 17 + 3);
        const wobble = Math.abs(Math.sin(frame / (5 + (index % 7)) + index * 0.8));
        const live = base * (0.45 + 0.55 * wobble);
        const still = base * 0.82;
        const ratio = lerp(live, still, settle);
        const played = index / bars < settle || live;
        return (
          <div
            key={index}
            style={{
              width: barW,
              height: Math.max(6 * s, height * ratio),
              borderRadius: barW,
              background: played ? BENTO.palette.active : BENTO.palette.ink,
              opacity: played ? 0.92 : 0.22 + 0.16 * noise(index * 5 + 1),
            }}
          />
        );
      })}
    </div>
  );
};

const VideoStill: React.FC<{s: number; radius: number; caption: string; progress: number}> = ({
  s,
  radius,
  caption,
  progress,
}) => (
  <div
    style={{
      position: 'relative',
      width: '100%',
      height: '100%',
      borderRadius: radius * s,
      overflow: 'hidden',
      background: `linear-gradient(150deg, #0C4438 0%, #006B57 52%, #0A3A31 100%)`,
      opacity: progress,
      transform: `scale(${lerp(0.96, 1, progress)})`,
    }}
  >
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background:
          'radial-gradient(circle at 28% 18%, rgba(255,255,255,0.28), transparent 55%), radial-gradient(circle at 78% 82%, rgba(0,0,0,0.35), transparent 60%)',
      }}
    />
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '42%',
        transform: 'translate(-50%, -50%)',
        width: 128 * s,
        height: 128 * s,
        borderRadius: 999,
        background: 'rgba(250,252,249,0.16)',
        border: `${2 * s}px solid rgba(250,252,249,0.6)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        dir="ltr"
        style={{
          width: 0,
          height: 0,
          marginLeft: 10 * s,
          borderTop: `${24 * s}px solid transparent`,
          borderBottom: `${24 * s}px solid transparent`,
          borderLeft: `${40 * s}px solid ${BENTO.palette.onActive}`,
        }}
      />
    </div>
    <div
      style={{
        position: 'absolute',
        insetInline: 40 * s,
        bottom: 36 * s,
        fontFamily: BENTO.type.display,
        fontSize: BENTO.type.body * s,
        fontWeight: 600,
        color: BENTO.palette.onActive,
        textAlign: 'right',
        lineHeight: 1.4,
        textShadow: '0 4px 24px rgba(0,0,0,0.35)',
      }}
    >
      {caption}
    </div>
    <div
      style={{
        position: 'absolute',
        left: 40 * s,
        bottom: 40 * s,
        width: `${Math.min(1, progress) * 42}%`,
        height: 6 * s,
        borderRadius: 999,
        background: 'rgba(250,252,249,0.35)',
      }}
    >
      <div
        style={{
          width: `${Math.min(1, progress) * 100}%`,
          height: '100%',
          borderRadius: 999,
          background: BENTO.palette.onActive,
        }}
      />
    </div>
  </div>
);

const Cursor: React.FC<{x: number; y: number; s: number; press: number; opacity: number}> = ({
  x,
  y,
  s,
  press,
  opacity,
}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      zIndex: 60,
      opacity,
      transform: `scale(${1 - 0.12 * press})`,
      transformOrigin: 'top left',
      pointerEvents: 'none',
    }}
  >
    <div
      style={{
        position: 'absolute',
        left: -46 * s,
        top: -46 * s,
        width: (92 + 80 * press) * s,
        height: (92 + 80 * press) * s,
        borderRadius: 999,
        background: `rgba(0,107,87,${0.22 * press})`,
        border: `${2 * s}px solid rgba(0,107,87,${0.35 * press})`,
      }}
    />
    <svg width={46 * s} height={58 * s} viewBox="0 0 23 29" style={{filter: 'drop-shadow(0 4px 8px rgba(19,45,43,0.35))'}}>
      <path
        d="M2 2 L2 22.5 L7.6 17.4 L11.2 25.6 L15.4 23.7 L11.8 15.6 L19.4 15.2 Z"
        fill={BENTO.palette.surface}
        stroke={BENTO.palette.ink}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

export const BentoShowcase: React.FC<BentoShowcaseProps> = ({
  format = 'landscape',
  scene,
  durationSeconds,
  activeSpan = BENTO.controls.activeSpan,
  gutter = BENTO.controls.gutter,
  reflowFrames = BENTO.controls.reflowFrames,
  showCursor = true,
  showStyleName = true,
}) => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const s = format === 'landscape' ? width / 1920 : width / 1080;
  const grid = buildGrid(width, height, format, gutter);

  const copy = scene
    ? bentoFromScene(scene)
    : {prompt: BENTO.copy.prompt, caption: BENTO.copy.prompt, chips: [] as string[], bigNumber: ''};
  const timeScale = durationSeconds ? Math.max(0.15, durationSeconds / BENTO.durationSeconds) : 1;
  const at = (seconds: number): number => bentoFrame(seconds * timeScale, fps);
  const voicePress = at(scene ? 4.2 : BENTO.beats.voice.start);
  const previewPress = at(scene ? 10 : BENTO.beats.expand.start);
  // المؤشر يسبق تغير الحالة: الضغط الأول، وبعده إعادة الترتيب.
  const pressLead = Math.round(0.18 * fps);
  const reflowStart = voicePress + pressLead;
  const expandStart = previewPress + pressLead;
  const expandFrames = Math.max(14, reflowFrames + 4);

  const hero: Hero = frame >= reflowStart ? 'voice' : 'script';
  const rectsFrom = cardRects(grid, format, BENTO.grid.columns - activeSpan, 'script');
  const rectsTo = cardRects(grid, format, activeSpan, 'voice');
  const reflow = interpolate(frame, [reflowStart, reflowStart + reflowFrames], [0, 1], {...CLAMP, easing: SOFT});
  const expand = interpolate(frame, [expandStart, expandStart + expandFrames], [0, 1], {...CLAMP, easing: SOFT});

  const scriptRect = lerpRect(rectsFrom.script, rectsTo.script, reflow);
  const voiceRect = lerpRect(rectsFrom.voice, rectsTo.voice, reflow);
  const previewBase = lerpRect(rectsFrom.preview, rectsTo.preview, reflow);
  const previewRect = lerpRect(previewBase, grid.content, expand);

  // ضغطة: البطاقة تنكمش إلى 97% ثم ترجع.
  const pressPulse = (pressFrame: number): number => {
    const down = interpolate(frame, [pressFrame - 2, pressFrame + 3], [0, 1], CLAMP);
    const up = interpolate(frame, [pressFrame + 3, pressFrame + 10], [0, 1], CLAMP);
    return down * (1 - up);
  };
  const voicePress01 = pressPulse(voicePress);
  const previewPress01 = pressPulse(previewPress);

  // المؤشر: يقف على السكريبت، يقترب من الفويس، ثم من المعاينة.
  const cursorKeys = [
    {at: 0, x: 0.66, y: 0.52},
    {at: at(BENTO.beats.prompt.start), x: 0.66, y: 0.52},
    {at: voicePress - 4, x: format === 'landscape' ? 0.2 : 0.42, y: format === 'landscape' ? 0.25 : 0.42},
    {at: at(BENTO.beats.preview.start), x: format === 'landscape' ? 0.29 : 0.42, y: format === 'landscape' ? 0.29 : 0.46},
    {at: previewPress - 4, x: format === 'landscape' ? 0.29 : 0.42, y: format === 'landscape' ? 0.76 : 0.78},
    {at: previewPress + 6, x: format === 'landscape' ? 0.29 : 0.42, y: format === 'landscape' ? 0.76 : 0.78},
  ];
  const cursorAt = (key: number): number => {
    const next = cursorKeys[Math.min(key + 1, cursorKeys.length - 1)];
    return interpolate(frame, [cursorKeys[key].at, Math.max(cursorKeys[key].at + 1, next.at)], [0, 1], {
      ...CLAMP,
      easing: SOFT,
    });
  };
  let cursorX = grid.content.x + grid.content.w * cursorKeys[0].x;
  let cursorY = grid.content.y + grid.content.h * cursorKeys[0].y;
  for (let index = 0; index < cursorKeys.length - 1; index += 1) {
    const step = cursorAt(index);
    const from = cursorKeys[index];
    const to = cursorKeys[index + 1];
    if (step > 0 && frame >= from.at) {
      cursorX = grid.content.x + grid.content.w * lerp(from.x, to.x, step);
      cursorY = grid.content.y + grid.content.h * lerp(from.y, to.y, step);
    }
  }

  // سطر البرومبت يظهر حقيقي ومقروء داخل بطاقة السكريبت.
  const promptChars = Math.round(
    interpolate(frame, [at(scene ? 0.8 : 3.2), at(scene ? 2.6 : 5.4)], [0, copy.prompt.length], {...CLAMP, easing: Easing.out(Easing.cubic)}),
  );
  const typed = copy.prompt.slice(0, promptChars);
  const caretBlink = frame < at(BENTO.beats.prompt.start)
    ? Math.sin((frame - 12) / 5.5) > -0.2
    : Math.sin(frame / 6) > -0.3;

  // الموجة: تتحرك مع التحضير، وتستقر في 11–15 ث.
  const waveSettle = interpolate(frame, [at(scene ? 7 : BENTO.beats.preview.start), at(scene ? 10 : 15)], [0, 1], CLAMP);
  const waveProgress = interpolate(frame, [at(scene ? 7 : BENTO.beats.preview.start), at(scene ? 10 : 15)], [0, 1], CLAMP);

  const stillProgress = interpolate(frame, [at(scene ? 6.5 : BENTO.beats.preview.start), at(scene ? 8.5 : 12.4)], [0, 1], {...CLAMP, easing: SOFT});
  const styleNameOpacity = interpolate(frame, [at(16.2), at(17.2)], [0, 1], CLAMP);

  const dimmed = (which: Hero): number => {
    if (expand > 0.05) return interpolate(expand, [0.05, 0.5], [1, 0], CLAMP);
    if (hero === 'voice' && which === 'script') {
      return interpolate(reflow, [0, 1], [1, 0.78], CLAMP);
    }
    return 1;
  };

  const cardPad = BENTO.grid.innerPad * s;
  const voiceInner = {w: voiceRect.w - cardPad * 2, h: voiceRect.h - cardPad * 2};

  const voiceStatus =
    frame >= at(BENTO.beats.preview.start)
      ? {label: BENTO.copy.statusReady, tone: 'done' as const}
      : frame >= voicePress
        ? {label: BENTO.copy.statusWorking, tone: 'active' as const}
        : {label: BENTO.copy.statusReady, tone: 'idle' as const};
  const previewStatus =
    frame >= at(BENTO.beats.preview.start)
      ? {label: BENTO.copy.statusDone, tone: 'done' as const}
      : {label: BENTO.copy.statusWorking, tone: 'idle' as const};

  return (
    <AbsoluteFill style={{backgroundColor: BENTO.palette.bg, direction: 'rtl'}}>
      <Card
        rect={scriptRect}
        title={scene ? 'الفكرة' : BENTO.copy.script}
        status={scene ? undefined : {label: BENTO.copy.statusReady, tone: 'done'}}
        s={s}
        opacity={dimmed('script')}
        zIndex={10}
        shadowLift={1}
      >
        <div
          style={{
            marginTop: 12 * s,
            padding: `${26 * s}px ${28 * s}px`,
            borderRadius: 20 * s,
            border: `${BENTO.borderWidth * s}px solid ${BENTO.palette.border}`,
            background: BENTO.palette.bg,
            display: 'flex',
            alignItems: 'center',
            minHeight: 96 * s,
            fontFamily: BENTO.type.display,
            fontSize: BENTO.type.body * s,
            fontWeight: 600,
            color: BENTO.palette.ink,
          }}
        >
          <span>{typed}</span>
          <Caret s={s} visible={caretBlink && frame < at(BENTO.beats.voice.start)} />
        </div>
        {copy.bigNumber ? (
          <div
            style={{
              marginTop: 22 * s,
              fontFamily: BENTO.type.display,
              fontSize: BENTO.type.title * s,
              fontWeight: 700,
              color: BENTO.palette.active,
              lineHeight: 1.1,
              direction: 'ltr',
              textAlign: 'right',
            }}
          >
            {copy.bigNumber}
          </div>
        ) : null}
        {scene && copy.chips.length > 0 ? (
          <div style={{marginTop: 24 * s, display: 'flex', flexWrap: 'wrap', gap: 12 * s}}>
            {copy.chips.map((chip) => (
              <span key={chip} style={{padding: `${10 * s}px ${20 * s}px`, borderRadius: 999, background: BENTO.palette.activeTint, border: `${BENTO.borderWidth * s}px solid ${BENTO.palette.border}`, fontFamily: BENTO.type.display, fontSize: BENTO.type.detail * s, fontWeight: 600, color: BENTO.palette.active}}>
                {chip}
              </span>
            ))}
          </div>
        ) : null}
        <div style={{marginTop: 28 * s, display: scene ? 'none' : 'flex', flexDirection: 'column', gap: 18 * s}}>
          {[0.92, 0.78, 0.86, 0.62].map((w, index) => (
            <div
              key={index}
              style={{
                height: 18 * s,
                width: `${w * 100}%`,
                borderRadius: 999,
                background: BENTO.palette.border,
                opacity: 0.55 - index * 0.08,
              }}
            />
          ))}
        </div>
        {/* في المقاس الرأسي البطاقة بتضيق، فالشرايط دي بتتقص — فبنخفيها. */}
        <div style={{marginTop: 'auto', display: format === 'vertical' ? 'none' : 'flex', gap: 14 * s}}>
          {(copy.chips.length > 0 ? copy.chips.slice(0, 3).map((_, index) => index) : [0, 1, 2]).map((index) => (
            <div
              key={index}
              style={{
                padding: `${10 * s}px ${20 * s}px`,
                borderRadius: 14 * s,
                border: `${BENTO.borderWidth * s}px solid ${BENTO.palette.border}`,
                fontFamily: BENTO.type.display,
                fontSize: BENTO.type.detail * s,
                fontWeight: 500,
                color: BENTO.palette.muted,
                opacity: 0.9 - index * 0.2,
              }}
            >
              {copy.chips[index] ?? `سيناريو ${index + 1}`}
            </div>
          ))}
        </div>
      </Card>

      <Card
        rect={voiceRect}
        title={scene ? 'التفاصيل' : BENTO.copy.voice}
        status={scene ? undefined : voiceStatus}
        s={s}
        active={hero === 'voice'}
        opacity={dimmed('voice')}
        zIndex={hero === 'voice' ? 20 : 11}
        shadowLift={hero === 'voice' ? 1.35 : 1}
      >
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 22 * s,
            transform: `scale(${lerp(1, 1.02, reflow)})`,
            transformOrigin: 'center',
          }}
        >
          {scene && copy.chips.length === 0 ? (
            <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18 * s, textAlign: 'center'}}>
              {copy.bigNumber ? (
                <div style={{fontFamily: BENTO.type.display, fontSize: 150 * s, fontWeight: 800, color: BENTO.palette.active, lineHeight: 1.05, direction: 'ltr'}}>{copy.bigNumber}</div>
              ) : null}
              <div style={{fontFamily: BENTO.type.display, fontSize: BENTO.type.body * s, fontWeight: 600, color: BENTO.palette.ink, lineHeight: 1.45}}>
                {copy.caption}
              </div>
            </div>
          ) : scene && copy.chips.length > 0 ? (
            <div style={{display: 'flex', flexDirection: 'column', gap: 16 * s}}>
              {copy.chips.map((chip, index) => {
                const rowIn = interpolate(frame, [at(4.6) + index * 6, at(5.4) + index * 6], [0, 1], CLAMP);
                return (
                  <div key={chip} style={{display: 'flex', alignItems: 'center', gap: 16 * s, opacity: rowIn, transform: `translateY(${(1 - rowIn) * 16 * s}px)`}}>
                    <span style={{width: 44 * s, height: 44 * s, borderRadius: 999, background: BENTO.palette.active, color: BENTO.palette.onActive, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: BENTO.type.display, fontSize: 26 * s, fontWeight: 700, flexShrink: 0}}>
                      {index + 1}
                    </span>
                    <span style={{fontFamily: BENTO.type.display, fontSize: BENTO.type.body * s, fontWeight: 600, color: BENTO.palette.ink, lineHeight: 1.35}}>
                      {chip}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
          <Waveform
            width={Math.max(80, voiceInner.w - 8 * s)}
            height={Math.max(48, Math.min(voiceInner.h * 0.5, 220 * s))}
            s={s}
            frame={frame}
            settle={waveSettle}
            bars={Math.round(lerp(26, 54, reflow))}
            live={hero === 'voice'}
          />
          )}
          <div
            style={{
              height: 6 * s,
              width: '100%',
              borderRadius: 999,
              background: BENTO.palette.border,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${waveProgress * 100}%`,
                background: BENTO.palette.active,
              }}
            />
          </div>
        </div>
      </Card>

      <Card
        rect={previewRect}
        title={scene ? 'النتيجة' : BENTO.copy.preview}
        status={scene ? undefined : previewStatus}
        s={s}
        active={frame >= previewPress}
        opacity={1}
        zIndex={30}
        radius={BENTO.radius}
        shadowLift={1 + expand * 0.6}
      >
        <div style={{flex: 1, minHeight: 0, marginTop: 6 * s, position: 'relative'}}>
          {stillProgress < 0.02 ? (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: 20 * s,
                border: `${2 * s}px dashed ${BENTO.palette.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: BENTO.palette.bg,
              }}
            >
              <div
                style={{
                  width: 92 * s,
                  height: 92 * s,
                  borderRadius: 999,
                  border: `${2 * s}px solid ${BENTO.palette.faint}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  dir="ltr"
                  style={{
                    width: 0,
                    height: 0,
                    marginLeft: 8 * s,
                    borderTop: `${16 * s}px solid transparent`,
                    borderBottom: `${16 * s}px solid transparent`,
                    borderLeft: `${26 * s}px solid ${BENTO.palette.faint}`,
                  }}
                />
              </div>
            </div>
          ) : null}
          <VideoStill
            s={s}
            radius={20}
            caption={copy.caption || copy.prompt}
            progress={stillProgress}
          />
        </div>
      </Card>

      {showStyleName ? (
        <div
          style={{
            position: 'absolute',
            left: grid.content.x + (BENTO.grid.innerPad + 40) * s,
            top: previewRect.y + previewRect.h - (BENTO.grid.innerPad + 140) * s,
            display: 'flex',
            alignItems: 'center',
            gap: 14 * s,
            opacity: styleNameOpacity,
            zIndex: 70,
          }}
        >
          <span
            style={{
              fontFamily: BENTO.type.display,
              fontSize: BENTO.type.detail * s,
              fontWeight: 600,
              color: 'rgba(250,252,249,0.82)',
              direction: 'rtl',
            }}
          >
            {BENTO.copy.styleNameAr}
          </span>
          <span
            dir="ltr"
            style={{
              fontFamily: BENTO.type.display,
              fontSize: BENTO.type.detail * s,
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: BENTO.palette.onActive,
            }}
          >
            {BENTO.copy.styleName}
          </span>
        </div>
      ) : null}

      {showCursor ? (
        <Cursor
          x={cursorX}
          y={cursorY}
          s={s}
          press={Math.max(voicePress01, previewPress01)}
          opacity={interpolate(frame, [expandStart + 10, expandStart + 26], [1, 0], CLAMP)}
        />
      ) : null}
    </AbsoluteFill>
  );
};
