import React from 'react';
import {Sequence, staticFile} from 'remotion';
import {Audio} from '@remotion/media';
import type {Scene} from '../../schema/project';
import type {Skin} from './skins';

/**
 * مؤثرات حركة مصممة لكل قالب، على لحظات الحركة الفعلية داخل المشهد:
 * دخول المشهد (وشوشة + خامة القالب)، بوب مع كل نقطة بتظهر، نغمة الرقم،
 * ورايزر قبل الـCTA بينتهي بكليك وضربة على الزرار والرابط.
 *
 * التوقيتات نسب من مدة المشهد عشان تفضل متزامنة مهما كانت مدته،
 * والملفات مولّدة محليًا (scripts/generate-audio.py) في public/audio.
 */
export type SoundName =
  | 'click'
  | 'rustle'
  | 'tear'
  | 'thud'
  | 'tone'
  | 'whoosh'
  | 'pop'
  | 'riser'
  | 'impact'
  | 'shimmer'
  | 'chime'
  | 'pencil'
  | 'tick'
  | 'pin'
  | 'sweep'
  | 'whoosh-soft'
  | 'whoosh-fast'
  | 'whoosh-deep'
  | 'shuffle'
  | 'cut-hit';

export type Cue = {sound: SoundName; frame: number; volume: number};

type Layout = Skin['layout'];

/** خامة دخول المشهد لكل قالب. */
const ENTRY: Record<Layout, {sound: SoundName; volume: number}> = {
  bento: {sound: 'click', volume: 0.7},
  paper: {sound: 'rustle', volume: 0.85},
  kinetic: {sound: 'impact', volume: 0.8},
  map: {sound: 'pin', volume: 0.8},
  glass: {sound: 'shimmer', volume: 0.75},
  doodle: {sound: 'pencil', volume: 0.9},
};

/** صوت ظهور كل نقطة/بطاقة. */
const ITEM: Record<Layout, {sound: SoundName; volume: number}> = {
  bento: {sound: 'pop', volume: 0.75},
  paper: {sound: 'thud', volume: 0.55},
  kinetic: {sound: 'tick', volume: 0.9},
  map: {sound: 'pin', volume: 0.65},
  glass: {sound: 'chime', volume: 0.55},
  doodle: {sound: 'pencil', volume: 0.75},
};

/** ضربة الإثبات/الرقم الكبير. */
const PAYOFF: Record<Layout, {sound: SoundName; volume: number}> = {
  bento: {sound: 'tone', volume: 0.8},
  paper: {sound: 'tear', volume: 0.8},
  kinetic: {sound: 'thud', volume: 0.9},
  map: {sound: 'tone', volume: 0.8},
  glass: {sound: 'shimmer', volume: 0.8},
  doodle: {sound: 'tone', volume: 0.75},
};

/** فريم ضغط المؤشر في مشهد الـ cta (مطابق لـ CtaScene). */
export const CTA_PRESS_FRAME = 28;

export const cuesForScene = (
  scene: Scene,
  skin: Skin,
  fps: number,
  durationInFrames: number = Math.round(4.5 * fps),
  isFirst = false,
): Cue[] => {
  const layout = skin.layout;
  const at = (fraction: number): number => Math.round(fraction * durationInFrames);
  const cues: Cue[] = [];
  const push = (sound: SoundName, frame: number, volume: number): void => {
    if (frame >= 0 && frame < durationInFrames - 2) cues.push({sound, frame, volume});
  };

  // انتقال بين المشاهد + خامة القالب عند الدخول.
  if (!isFirst) push('whoosh', 0, 0.55);
  const entry = ENTRY[layout];
  push(entry.sound, Math.max(2, at(0.04)), entry.volume);
  // العنوان بيستقر حوالين ربع المشهد.
  push(layout === 'kinetic' ? 'whoosh' : 'pop', at(0.22), 0.5);

  const items = (scene.items ?? []).filter((item) => item.trim().length > 0);
  if (scene.type === 'feature' || scene.type === 'bullets') {
    const item = ITEM[layout];
    const count = Math.max(2, Math.min(4, items.length || 3));
    for (let i = 0; i < count; i += 1) {
      push(item.sound, at(0.34 + i * 0.15), item.volume);
    }
    const payoff = PAYOFF[layout];
    push(payoff.sound, at(0.84), payoff.volume * 0.8);
  } else if (scene.type === 'stat') {
    // الرقم بيعدّ وبيثبت: تيكات سريعة وبعدها نغمة الإثبات.
    for (let i = 0; i < 4; i += 1) push('tick', at(0.3 + i * 0.09), 0.7);
    const payoff = PAYOFF[layout];
    push(payoff.sound, at(0.68), payoff.volume);
    push('impact', at(0.68), 0.45);
  } else if (scene.type === 'cta') {
    // رايزر بيبني التوتر وبيخلص على ضغطة الزرار، وبعدها تشايم الرابط.
    const press = Math.min(CTA_PRESS_FRAME, at(0.55));
    push('riser', Math.max(0, press - Math.round(0.8 * fps)), 0.7);
    push('click', press, 0.95);
    push('impact', press, 0.6);
    push(layout === 'glass' ? 'shimmer' : 'chime', Math.min(at(0.78), press + Math.round(0.7 * fps)), 0.7);
  } else {
    // title / image: نبضة تأكيد في النص وخامة خفيفة قبل الانتقال.
    const payoff = PAYOFF[layout];
    push(payoff.sound, at(0.55), payoff.volume * 0.75);
    if (layout === 'paper') push('rustle', at(0.8), 0.5);
    if (layout === 'doodle') push('pencil', at(0.78), 0.6);
  }

  return cues.sort((a, b) => a.frame - b.frame);
};

export const SceneAudio: React.FC<{
  scene: Scene;
  skin: Skin;
  fps: number;
  durationInFrames: number;
  muted?: boolean;
  /** مستوى المؤثرات العام 0..1 من إعدادات المشروع. */
  volume?: number;
  isFirst?: boolean;
}> = ({scene, skin, fps, durationInFrames, muted, volume = 0.9, isFirst}) => {
  if (muted || volume <= 0) return null;
  const cues = cuesForScene(scene, skin, fps, durationInFrames, isFirst);
  return (
    <>
      {cues.map((cue, index) => (
        <Sequence
          key={`${cue.sound}-${cue.frame}-${index}`}
          from={cue.frame}
          durationInFrames={Math.min(45, durationInFrames - cue.frame)}
          layout="none"
          name={`sfx:${cue.sound}`}
        >
          <Audio src={staticFile(`audio/${cue.sound}.wav`)} volume={cue.volume * volume * 0.74} />
        </Sequence>
      ))}
    </>
  );
};
