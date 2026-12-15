import React from 'react';
import {Sequence, staticFile} from 'remotion';
import {Audio} from '@remotion/media';
import type {Scene} from '../../schema/project';
import type {Skin} from './skins';

/**
 * مؤثرات الحركة على لحظاتها الفعلية داخل المشهد — مش توقيتات عامة.
 *
 * - دخول المشهد: rustle للورق/الاسكتش، thud لبقية الأنماط.
 * - stat: tone في لحظة ظهور الرقم الكبير.
 * - cta: click في نفس فريم ضغط المؤشر على الزرار (٢٨).
 * - feature/bullets: rustle خفيف عند دخول الكروت.
 */
type SoundName = 'click' | 'rustle' | 'tear' | 'thud' | 'tone';

type Cue = {sound: SoundName; frame: number; volume: number};

const ENTRY_SOUND: Record<string, SoundName> = {
  paper: 'rustle',
  doodle: 'rustle',
  bento: 'thud',
  glass: 'thud',
  map: 'thud',
  kinetic: 'click',
};

/** فريم ضغط المؤشر في مشهد الـ cta (مطابق لـ CtaScene). */
export const CTA_PRESS_FRAME = 28;

export const cuesForScene = (scene: Scene, skin: Skin, fps: number): Cue[] => {
  const cues: Cue[] = [{sound: ENTRY_SOUND[skin.layout] ?? 'thud', frame: 2, volume: 0.5}];
  if (scene.type === 'stat') cues.push({sound: 'tone', frame: Math.round(fps * 0.27), volume: 0.5});
  if (scene.type === 'cta') cues.push({sound: 'click', frame: CTA_PRESS_FRAME, volume: 0.75});
  if (scene.type === 'feature' || scene.type === 'bullets') {
    cues.push({sound: 'rustle', frame: Math.round(fps * 0.4), volume: 0.32});
  }
  return cues;
};

export const SceneAudio: React.FC<{
  scene: Scene;
  skin: Skin;
  fps: number;
  durationInFrames: number;
  muted?: boolean;
}> = ({scene, skin, fps, durationInFrames, muted}) => {
  if (muted) return null;
  const cues = cuesForScene(scene, skin, fps).filter((cue) => cue.frame < durationInFrames - 2);
  return (
    <>
      {cues.map((cue, index) => (
        <Sequence key={`${cue.sound}-${index}`} from={cue.frame} durationInFrames={Math.min(90, durationInFrames - cue.frame)}>
          <Audio src={staticFile(`audio/${cue.sound}.wav`)} volume={cue.volume} />
        </Sequence>
      ))}
    </>
  );
};
