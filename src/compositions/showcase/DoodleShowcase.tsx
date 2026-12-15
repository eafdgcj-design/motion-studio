import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ensureFonts} from '../fonts';
import {DOODLE, defaultDoodleContent, type DoodleContent, type DoodleFormat} from './doodle.config';
import type {Scene} from '../../schema/project';
import {doodleFromScene} from './sceneMap';

ensureFonts();

export type DoodleShowcaseProps = {
  format?: DoodleFormat;
  content?: DoodleContent;
  /** مشهد المستخدم: العنوان هو السؤال، والسطر والنقاط هما سطور السكريبت. */
  scene?: Scene;
  /** مدة المشهد بالثواني: بتضغط خط البيتات على المدة دي. */
  durationSeconds?: number;
  /** اسم النمط على الكادر — بيتشال في فيديو المستخدم. */
  showStyleName?: boolean;
  /** ButtonAnchor: موضع زر الاستماع الجديد داخل إطار المعاينة. */
  buttonAnchor?: {x: number; y: number};
  /** StrokeSpeed: سرعة القلم (أعلى = أسرع). */
  strokeSpeed?: number;
  /** PenLiftFrames: الزمن بين ضربتين والقلم مرفوع. */
  penLiftFrames?: number;
};

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

type Point = {x: number; y: number};
type Stroke = {
  id: string;
  points: Point[];
  /** ثانية البداية ومدتها بالثواني قبل تطبيق StrokeSpeed. */
  start: number;
  dur: number;
  width: number;
  color: string;
  opacity?: number;
  dashed?: boolean;
};

/** ارتعاش اليد: مسار غير منتظم قليلًا، ويثبت بعد اكتمال الخط. */
const wobble = (points: Point[], seed: number, amount: number = DOODLE.stroke.jitter): Point[] =>
  points.map((point, index) => {
    const wave = Math.sin((index + seed) * 1.7) * amount + Math.cos((index + seed) * 0.9) * amount * 0.5;
    const wave2 = Math.sin((index + seed) * 1.3) * amount * 0.6;
    return {x: point.x + wave, y: point.y + wave2};
  });

const line = (from: Point, to: Point, steps = 14): Point[] =>
  Array.from({length: steps + 1}).map((_, index) => ({
    x: from.x + ((to.x - from.x) * index) / steps,
    y: from.y + ((to.y - from.y) * index) / steps,
  }));

const rect = (x: number, y: number, w: number, h: number): Point[] => [
  ...line({x, y}, {x: x + w, y}, 26),
  ...line({x: x + w, y}, {x: x + w, y: y + h}, 18),
  ...line({x: x + w, y: y + h}, {x, y: y + h}, 26),
  ...line({x, y: y + h}, {x, y}, 18),
];

const ellipse = (cx: number, cy: number, rx: number, ry: number, turns = 1.1): Point[] => {
  const total = Math.round(48 * turns);
  return Array.from({length: total}).map((_, index) => {
    const angle = (index / total) * Math.PI * 2 * turns - 0.6;
    return {x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry};
  });
};

const lengthOf = (points: Point[]): number => {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    total += Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
  }
  return total;
};

const pointAt = (points: Point[], t: number): Point => {
  const target = lengthOf(points) * Math.min(1, Math.max(0, t));
  let walked = 0;
  for (let index = 1; index < points.length; index += 1) {
    const segment = Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
    if (walked + segment >= target) {
      const local = segment === 0 ? 0 : (target - walked) / segment;
      return {
        x: points[index - 1].x + (points[index].x - points[index - 1].x) * local,
        y: points[index - 1].y + (points[index].y - points[index - 1].y) * local,
      };
    }
    walked += segment;
  }
  return points[points.length - 1];
};

export const DoodleShowcase: React.FC<DoodleShowcaseProps> = ({
  format = 'landscape',
  content: contentProp = defaultDoodleContent,
  scene,
  durationSeconds,
  showStyleName = true,
  buttonAnchor = DOODLE.controls.buttonAnchor,
  strokeSpeed = DOODLE.controls.strokeSpeed,
  penLiftFrames = DOODLE.controls.penLiftFrames,
}) => {
  const frame = useCurrentFrame();
  const {width: W, height: H, fps} = useVideoConfig();
  const s = format === 'landscape' ? W / 1920 : W / 1080;
  const content = scene ? doodleFromScene(scene) : contentProp;
  const timeScale = durationSeconds ? Math.max(0.15, durationSeconds / DOODLE.durationSeconds) : 1;
  const scaledFrame = frame / timeScale;
  const now = scaledFrame / fps;
  const speed = Math.max(0.2, strokeSpeed);

  const margin = W * 0.06;
  // إطار المعاينة
  const frameX = format === 'landscape' ? W * 0.1 : W * 0.08;
  const frameY = format === 'landscape' ? H * 0.2 : H * 0.17;
  const frameW = format === 'landscape' ? W * 0.54 : W * 0.84;
  const frameH = format === 'landscape' ? H * 0.54 : H * 0.44;

  const smallButton = {x: frameX + frameW * 0.82, y: frameY + frameH * 0.82, w: 74 * s, h: 46 * s};
  const listenButton = {
    x: frameX + frameW * buttonAnchor.x,
    y: frameY + frameH * buttonAnchor.y,
    w: 240 * s,
    h: 84 * s,
  };

  const outline = DOODLE.stroke.outline * s;
  const guide = DOODLE.stroke.guide * s;
  const ink = DOODLE.palette.ink;

  const strokes: Stroke[] = [
    {id: 'frame', points: wobble(rect(frameX, frameY, frameW, frameH), 1), start: 0.2, dur: 1.5, width: outline, color: ink},
    {
      id: 'topbar',
      points: wobble(line({x: frameX, y: frameY + frameH * 0.12}, {x: frameX + frameW, y: frameY + frameH * 0.12}, 22), 2),
      start: 1.7,
      dur: 0.5,
      width: guide,
      color: ink,
      opacity: 0.7,
    },
    {
      id: 'script1',
      points: wobble(line({x: frameX + frameW * 0.1, y: frameY + frameH * 0.34}, {x: frameX + frameW * 0.72, y: frameY + frameH * 0.34}, 20), 3),
      start: 2.2,
      dur: 0.7,
      width: guide + 0.5 * s,
      color: ink,
      opacity: 0.75,
    },
    {
      id: 'script2',
      points: wobble(line({x: frameX + frameW * 0.1, y: frameY + frameH * 0.42}, {x: frameX + frameW * 0.58, y: frameY + frameH * 0.42}, 20), 4),
      start: 2.95,
      dur: 0.65,
      width: guide + 0.5 * s,
      color: ink,
      opacity: 0.75,
    },
    {
      id: 'small',
      points: wobble(rect(smallButton.x, smallButton.y, smallButton.w, smallButton.h), 5, 1.1),
      start: 3.7,
      dur: 0.5,
      width: outline * 0.8,
      color: ink,
    },
    {
      id: 'circle',
      points: wobble(ellipse(smallButton.x + smallButton.w / 2, smallButton.y + smallButton.h / 2, smallButton.w * 0.95, smallButton.h * 1.5), 6, 2.2),
      start: 5.3,
      dur: 0.7,
      width: outline,
      color: DOODLE.palette.red,
    },
    {
      id: 'strike',
      points: wobble(line({x: smallButton.x - 10 * s, y: smallButton.y + smallButton.h}, {x: smallButton.x + smallButton.w + 12 * s, y: smallButton.y}, 10), 7, 2.6),
      start: 7.1,
      dur: 0.35,
      width: outline,
      color: DOODLE.palette.red,
    },
    {
      id: 'listen',
      points: wobble(rect(listenButton.x, listenButton.y, listenButton.w, listenButton.h), 8, 1.2),
      start: 7.7,
      dur: 0.7,
      width: outline,
      color: ink,
    },
    {
      id: 'play',
      points: wobble(
        [
          {x: listenButton.x + 34 * s, y: listenButton.y + 22 * s},
          {x: listenButton.x + 34 * s, y: listenButton.y + listenButton.h - 22 * s},
          {x: listenButton.x + 74 * s, y: listenButton.y + listenButton.h / 2},
          {x: listenButton.x + 34 * s, y: listenButton.y + 22 * s},
        ],
        9,
        1.2,
      ),
      start: 8.5,
      dur: 0.5,
      width: outline * 0.8,
      color: ink,
    },
    {
      id: 'highlight',
      points: wobble(line({x: listenButton.x + 96 * s, y: listenButton.y + listenButton.h * 0.72}, {x: listenButton.x + listenButton.w - 18 * s, y: listenButton.y + listenButton.h * 0.72}, 12), 10, 1),
      start: 15.3,
      dur: 0.9,
      width: 26 * s,
      color: DOODLE.palette.yellow,
      opacity: 0.75,
    },
  ];

  const waves = [0, 1, 2].map((index) => ({
    start: 12.1 + index * 0.42,
    dur: 0.85,
  }));

  // رأس القلم مربوط بطول المسار المرسوم.
  const timed = strokes.map((stroke) => ({...stroke, from: stroke.start / speed, dur: stroke.dur / speed}));
  const active = timed.filter((stroke) => now >= stroke.from).sort((a, b) => b.from - a.from)[0];
  const penFrom = active ? pointAt(active.points, (now - active.from) / active.dur) : {x: frameX, y: frameY};
  const penDrawing = active ? now <= active.from + active.dur : false;
  const penLifted = !penDrawing && now > 0.2;

  const cursorAt = {x: listenButton.x + listenButton.w * 0.62, y: listenButton.y + listenButton.h * 0.5};
  const cursorIn = interpolate(scaledFrame, [11 * fps, 11.4 * fps], [0, 1], CLAMP);
  const pressPulse = interpolate(scaledFrame, [11.8 * fps, 12.1 * fps, 12.7 * fps], [0, 1, 0], CLAMP);

  const progressOf = (stroke: Stroke): number =>
    interpolate(now, [stroke.start / speed, stroke.start / speed + stroke.dur / speed], [0, 1], CLAMP);

  const questionIn = interpolate(scaledFrame, [6, 20], [0, 1], CLAMP);
  const farNoteIn = interpolate(scaledFrame, [6.1 * fps, 6.5 * fps], [0, 1], CLAMP);
  const successIn = interpolate(scaledFrame, [(scene ? 13.2 : 16) * fps, (scene ? 13.9 : 16.6) * fps], [0, 1], CLAMP);
  const labelIn = interpolate(scaledFrame, [9.1 * fps, 9.5 * fps], [0, 1], CLAMP);
  const sketchDim = interpolate(scaledFrame, [7 * fps, 8 * fps], [1, scene ? 0.92 : 0.35], CLAMP);

  return (
    <AbsoluteFill style={{backgroundColor: DOODLE.palette.paper, overflow: 'hidden', direction: 'rtl'}}>
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${DOODLE.palette.dot} ${1.6 * s}px, transparent ${1.7 * s}px)`,
          backgroundSize: `${30 * s}px ${30 * s}px`,
          backgroundPosition: `${margin * 0.5}px ${margin * 0.5}px`,
        }}
      />

      {/* السؤال أعلى الشاشة */}
      <div
        style={{
          position: 'absolute',
          top: H * 0.06,
          right: margin,
          fontFamily: DOODLE.type.display,
          fontSize: DOODLE.type.question * s,
          fontWeight: 700,
          color: ink,
          opacity: questionIn,
          transform: `translateY(${(1 - questionIn) * 12 * s}px)`,
        }}
      >
        {content.question}
      </div>

      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        {strokes.map((stroke) => {
          const progress = progressOf(stroke);
          const dim = stroke.id === 'small' || stroke.id === 'circle' || stroke.id === 'strike' ? sketchDim : 1;
          return (
            <polyline
              key={stroke.id}
              points={stroke.points.map((point) => `${point.x},${point.y}`).join(' ')}
              fill="none"
              stroke={stroke.color}
              strokeWidth={stroke.width}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={(stroke.opacity ?? 1) * dim * (stroke.id === 'highlight' ? 1 : 1)}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - progress}
            />
          );
        })}

        {/* موجة مرسومة بالحبر من حافة الزر */}
        {waves.map((wave, index) => {
          const progress = interpolate(now, [wave.start, wave.start + wave.dur], [0, 1], CLAMP);
          if (progress <= 0 || progress >= 1) return null;
          const cx = listenButton.x + listenButton.w + 12 * s;
          const cy = listenButton.y + listenButton.h / 2;
          const r = (34 + index * 30) * s + progress * 60 * s;
          return (
            <path
              key={`wave-${index}`}
              d={`M ${cx} ${cy - r * 0.75} A ${r} ${r} 0 0 1 ${cx} ${cy + r * 0.75}`}
              fill="none"
              stroke={ink}
              strokeWidth={outline * 0.7}
              strokeLinecap="round"
              opacity={0.65 * (1 - progress)}
            />
          );
        })}

        {/* أثر الضغطة */}
        {pressPulse > 0 ? (
          <circle
            cx={cursorAt.x}
            cy={cursorAt.y}
            r={(28 + pressPulse * 46) * s}
            fill="none"
            stroke={DOODLE.palette.red}
            strokeWidth={outline * 0.7}
            opacity={0.5 * (1 - pressPulse)}
          />
        ) : null}
      </svg>

      {/* كلمة «اسمع» داخل الزر الجديد */}
      <div
        style={{
          position: 'absolute',
          left: listenButton.x + 96 * s,
          top: listenButton.y + listenButton.h * 0.16,
          fontFamily: DOODLE.type.display,
          fontSize: DOODLE.type.label * s,
          fontWeight: 700,
          color: ink,
          opacity: labelIn,
          whiteSpace: 'nowrap',
        }}
      >
        {content.buttonLabel}
      </div>

      {/* ملاحظة القلم على الزر البعيد — ملاحظة شرح، مش جزء من فيديو المستخدم */}
      {scene ? null : (
      <div
        style={{
          position: 'absolute',
          left: smallButton.x + smallButton.w + 26 * s,
          top: smallButton.y - 46 * s,
          fontFamily: DOODLE.type.hand,
          fontSize: DOODLE.type.note * s,
          color: DOODLE.palette.red,
          opacity: farNoteIn * sketchDim,
          whiteSpace: 'nowrap',
          transform: 'rotate(-4deg)',
        }}
      >
        {content.farNote}
      </div>
      )}

      {/* ملاحظة نجاح الضغطة */}
      <div
        style={{
          position: 'absolute',
          left: listenButton.x,
          top: format === 'vertical' ? listenButton.y - 52 * s : listenButton.y + listenButton.h + 26 * s,
          fontFamily: DOODLE.type.hand,
          fontSize: DOODLE.type.note * s,
          color: ink,
          opacity: successIn,
          whiteSpace: 'nowrap',
          transform: 'rotate(-2deg)',
        }}
      >
        {content.successNote}
      </div>

      {/* أسطر السكريبت المكتوبة */}
      <div
        style={{
          position: 'absolute',
          left: frameX + frameW * 0.1,
          top: frameY + frameH * 0.265,
          display: 'flex',
          flexDirection: 'column',
          gap: frameH * 0.03,
          opacity: interpolate(scaledFrame, [3 * fps, 3.6 * fps], [0, 1], CLAMP) * sketchDim,
          fontFamily: DOODLE.type.display,
          fontSize: DOODLE.type.script * s,
          color: scene ? DOODLE.palette.ink : DOODLE.palette.inkSoft,
          fontWeight: scene ? 600 : 500,
          whiteSpace: 'nowrap',
        }}
      >
        {content.scriptLines.map((lineText, index) => (
          <span key={index} style={{opacity: scene ? 1 - index * 0.08 : 0.9 - index * 0.2}}>
            {lineText}
          </span>
        ))}
      </div>

      {/* رأس القلم أو مؤشر الضغط */}
      {cursorIn < 1 ? (
        <div
          style={{
            position: 'absolute',
            left: penFrom.x,
            top: penFrom.y,
            transform: `translate(-6px, ${penLifted ? -34 * s : -6 * s}px) rotate(${penLifted ? -18 : 0}deg)`,
            opacity: 1 - cursorIn,
          }}
        >
          <svg width={54 * s} height={54 * s} viewBox="0 0 54 54">
            <path d="M8 46 L16 26 L34 8 L46 20 L28 38 Z" fill={DOODLE.palette.paper} stroke={ink} strokeWidth={3} strokeLinejoin="round" />
            <path d="M16 26 L28 38" stroke={ink} strokeWidth={3} />
            <path d="M8 46 L14 32 L22 40 Z" fill={ink} />
          </svg>
        </div>
      ) : null}

      {cursorIn > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: cursorAt.x,
            top: cursorAt.y,
            opacity: cursorIn,
            transform: `translate(-10px, -8px) scale(${1 - pressPulse * 0.08})`,
          }}
        >
          <svg width={44 * s} height={56 * s} viewBox="0 0 23 29">
            <path d="M2 2 L2 22.5 L7.6 17.4 L11.2 25.6 L15.4 23.7 L11.8 15.6 L19.4 15.2 Z" fill={DOODLE.palette.paper} stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        </div>
      ) : null}

      {showStyleName ? (
      <div
        style={{
          position: 'absolute',
          right: margin,
          bottom: H * 0.05,
          display: 'flex',
          gap: 14 * s,
          alignItems: 'baseline',
          opacity: interpolate(scaledFrame, [15.8 * fps, 16.8 * fps], [0, 1], CLAMP),
        }}
      >
        <span style={{fontFamily: DOODLE.type.display, fontSize: 30 * s, color: DOODLE.palette.inkSoft}}>{content.styleNameAr}</span>
        <span
          dir="ltr"
          style={{
            fontFamily: DOODLE.type.display,
            fontSize: 30 * s,
            fontWeight: 700,
            letterSpacing: '0.1em',
            color: ink,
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
