import React from 'react';
import {Sequence, staticFile} from 'remotion';
// @remotion/web-renderer بيرفض <Html5Audio>؛ حزمة media هي اللي بتشتغل
// في التصدير من المتصفح وفي الـCLI بنفس الكود.
import {Audio} from '@remotion/media';
import type {StyleId} from '../../schema/project';

/**
 * مؤثرات كل نمط، بنفس توقيتات ملفات «متقن» (١٨ ثانية)، وبتتضغط مع مدة المشهد.
 *
 * الملفات مولّدة بـffmpeg (scripts/mux-audio.mjs) ومرفوعة في public/audio،
 * فالصوت جزء من الرندر نفسه — من الـCLI ومن المتصفح — مش تركيب خارجي.
 */
type SoundName = 'click' | 'rustle' | 'tear' | 'thud' | 'tone';

type Cue = {sound: SoundName; at: number; volume?: number};

const CUES: Record<string, Cue[]> = {
  bento: [
    {sound: 'click', at: 7.0, volume: 0.55},
    {sound: 'tone', at: 11.0, volume: 0.4},
    {sound: 'click', at: 15.0, volume: 0.55},
  ],
  // أربع ضربات بس: المتصفح بيمنع تشغيل أكتر من ٥ وسوم صوت في نفس اللحظة،
  // وده كفاية لوصف حركة الورق (وقوع، لزق، تمزق، استقرار).
  paper: [
    {sound: 'rustle', at: 0.35, volume: 0.5},
    {sound: 'thud', at: 1.45, volume: 0.5},
    {sound: 'tear', at: 10.0, volume: 0.55},
    {sound: 'thud', at: 15.2, volume: 0.45},
  ],
  typo: [
    {sound: 'click', at: 0.25, volume: 0.5},
    {sound: 'thud', at: 7.35, volume: 0.55},
  ],
  map: [
    {sound: 'click', at: 3.25, volume: 0.5},
    {sound: 'tone', at: 11.6, volume: 0.4},
  ],
  glass: [
    {sound: 'rustle', at: 6.4, volume: 0.45},
    {sound: 'thud', at: 14.25, volume: 0.5},
  ],
  doodle: [
    {sound: 'rustle', at: 0.3, volume: 0.4},
    {sound: 'click', at: 11.8, volume: 0.5},
    {sound: 'tone', at: 15.4, volume: 0.4},
  ],
};

export const styleCues = (styleId: StyleId): Cue[] => CUES[styleId] ?? [];

export const StyleAudio: React.FC<{
  styleId: StyleId;
  /** مدة المشهد ÷ ١٨: بيضغط توقيتات الصوت على مدة المشهد. */
  timeScale: number;
  fps: number;
  durationInFrames: number;
}> = ({styleId, timeScale, fps, durationInFrames}) => {
  const cues = styleCues(styleId);
  return (
    <>
      {cues.map((cue, index) => {
        const from = Math.round(cue.at * timeScale * fps);
        if (from >= durationInFrames - 1) return null;
        const frames = Math.min(Math.round(1.1 * fps), durationInFrames - from);
        return (
          <Sequence key={`${cue.sound}-${index}`} from={from} durationInFrames={frames} layout="none" name={`sfx:${cue.sound}`}>
            <Audio src={staticFile(`audio/${cue.sound}.wav`)} volume={cue.volume ?? 0.5} />
          </Sequence>
        );
      })}
    </>
  );
};
