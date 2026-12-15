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
type SoundName = 'click' | 'rustle' | 'tear' | 'thud' | 'tone' | 'whoosh' | 'pop' | 'riser' | 'impact' | 'shimmer' | 'chime' | 'pencil' | 'tick' | 'pin';

type Cue = {sound: SoundName; at: number; volume?: number};

const CUES: Record<string, Cue[]> = {
  bento: [
    {sound: 'click', at: 0.4, volume: 0.7},
    {sound: 'pop', at: 2.2, volume: 0.7},
    {sound: 'pop', at: 4.2, volume: 0.7},
    {sound: 'click', at: 7.0, volume: 0.75},
    {sound: 'tone', at: 11.0, volume: 0.8},
    {sound: 'riser', at: 13.8, volume: 0.6},
    {sound: 'click', at: 15.0, volume: 0.9},
    {sound: 'chime', at: 15.8, volume: 0.65},
  ],
  paper: [
    {sound: 'rustle', at: 0.35, volume: 0.85},
    {sound: 'thud', at: 1.45, volume: 0.6},
    {sound: 'rustle', at: 4.5, volume: 0.6},
    {sound: 'thud', at: 7.0, volume: 0.55},
    {sound: 'tear', at: 10.0, volume: 0.85},
    {sound: 'rustle', at: 12.5, volume: 0.55},
    {sound: 'thud', at: 15.2, volume: 0.6},
    {sound: 'chime', at: 16.2, volume: 0.6},
  ],
  typo: [
    {sound: 'impact', at: 0.25, volume: 0.85},
    {sound: 'whoosh', at: 2.6, volume: 0.6},
    {sound: 'tick', at: 4.6, volume: 0.85},
    {sound: 'tick', at: 5.4, volume: 0.85},
    {sound: 'thud', at: 7.35, volume: 0.9},
    {sound: 'whoosh', at: 10.5, volume: 0.55},
    {sound: 'riser', at: 13.6, volume: 0.65},
    {sound: 'impact', at: 15.0, volume: 0.8},
  ],
  map: [
    {sound: 'pin', at: 0.6, volume: 0.8},
    {sound: 'pin', at: 3.25, volume: 0.75},
    {sound: 'whoosh', at: 6.0, volume: 0.5},
    {sound: 'pin', at: 8.5, volume: 0.7},
    {sound: 'tone', at: 11.6, volume: 0.8},
    {sound: 'riser', at: 13.8, volume: 0.55},
    {sound: 'pin', at: 15.2, volume: 0.85},
    {sound: 'chime', at: 16.0, volume: 0.6},
  ],
  glass: [
    {sound: 'shimmer', at: 0.5, volume: 0.8},
    {sound: 'chime', at: 3.2, volume: 0.6},
    {sound: 'whoosh', at: 6.4, volume: 0.5},
    {sound: 'chime', at: 9.0, volume: 0.6},
    {sound: 'shimmer', at: 11.8, volume: 0.75},
    {sound: 'riser', at: 13.4, volume: 0.55},
    {sound: 'thud', at: 14.25, volume: 0.6},
    {sound: 'shimmer', at: 15.6, volume: 0.8},
  ],
  doodle: [
    {sound: 'pencil', at: 0.3, volume: 0.9},
    {sound: 'pencil', at: 3.4, volume: 0.75},
    {sound: 'pop', at: 6.2, volume: 0.65},
    {sound: 'pencil', at: 8.8, volume: 0.75},
    {sound: 'click', at: 11.8, volume: 0.75},
    {sound: 'riser', at: 13.9, volume: 0.55},
    {sound: 'tone', at: 15.4, volume: 0.8},
    {sound: 'chime', at: 16.3, volume: 0.6},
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
            <Audio src={staticFile(`audio/${cue.sound}.wav`)} volume={(cue.volume ?? 0.5) * 0.9} />
          </Sequence>
        );
      })}
    </>
  );
};
