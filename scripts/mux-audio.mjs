#!/usr/bin/env node
/**
 * Sound effects for the six showcase videos, generated with ffmpeg — no
 * recordings, no external assets.
 *
 *   node scripts/mux-audio.mjs out/BentoShowcase-16x9.mp4
 *
 * Cue points follow each style file: a light click on a press, a short tone
 * when the preview completes, paper rustle as a sheet lifts, and a tear.
 */
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync} from 'node:fs';
import path from 'node:path';

const CUES = {
  BentoShowcase: [['click', 7.0], ['tone', 11.0], ['click', 15.0]],
  PaperShowcase: [['rustle', 0.35], ['thud', 1.45], ['rustle', 3.2], ['rustle', 4.3], ['rustle', 5.4], ['rustle', 7.2], ['tear', 10.0], ['thud', 15.2]],
  KineticShowcase: [['click', 0.25], ['thud', 7.35]],
  DocumentaryShowcase: [['click', 3.25], ['tone', 11.6]],
  GlassShowcase: [['rustle', 6.4], ['thud', 14.25]],
  DoodleShowcase: [['rustle', 0.3], ['click', 11.8], ['tone', 15.4]],
};

const RECIPES = {
  click: ['-f', 'lavfi', '-i', 'anoisesrc=d=0.06:c=white:a=0.5', '-af', 'highpass=f=1200,lowpass=f=7000,afade=t=out:st=0.005:d=0.055,volume=0.55'],
  tone: ['-f', 'lavfi', '-i', 'sine=f=880:d=0.16', '-af', 'afade=t=in:st=0:d=0.01,afade=t=out:st=0.06:d=0.1,volume=0.32'],
  rustle: ['-f', 'lavfi', '-i', 'anoisesrc=d=0.42:c=pink:a=0.6', '-af', 'highpass=f=1800,lowpass=f=9000,afade=t=in:st=0:d=0.06,afade=t=out:st=0.18:d=0.24,volume=0.5'],
  tear: ['-f', 'lavfi', '-i', 'anoisesrc=d=0.75:c=white:a=0.7', '-af', 'highpass=f=900,lowpass=f=11000,afade=t=in:st=0:d=0.12,afade=t=out:st=0.45:d=0.3,volume=0.55'],
  thud: ['-f', 'lavfi', '-i', 'sine=f=110:d=0.28', '-af', 'afade=t=in:st=0:d=0.01,afade=t=out:st=0.08:d=0.2,volume=0.45'],
};

const [, , input] = process.argv;
if (!input) {
  console.error('Usage: node scripts/mux-audio.mjs <video.mp4>');
  process.exit(1);
}
const comp = path.basename(input).split('-')[0];
const cues = CUES[comp];
if (!cues) {
  console.error(`مفيش توقيتات صوت للنمط: ${comp}`);
  process.exit(1);
}

mkdirSync('audio', {recursive: true});
for (const [sound, args] of Object.entries(RECIPES)) {
  const file = path.join('audio', `${sound}.wav`);
  if (existsSync(file)) continue;
  spawnSync('ffmpeg', ['-y', ...args, file], {stdio: 'ignore'});
}

const cmd = ['-y', '-i', input];
for (const [sound] of cues) cmd.push('-i', path.join('audio', `${sound}.wav`));
const parts = cues.map(([, t], index) => `[${index + 1}:a]adelay=${Math.round(t * 1000)}|${Math.round(t * 1000)},volume=0.9[s${index + 1}]`);
const mix = cues.map((_, index) => `[s${index + 1}]`).join('');
parts.push(`${mix}amix=inputs=${cues.length}:normalize=0:dropout_transition=0,apad=whole_dur=18[a]`);
const out = input.replace('.mp4', '-audio.mp4');
const result = spawnSync(
  'ffmpeg',
  [...cmd, '-filter_complex', parts.join(';'), '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-t', '18', out],
  {stdio: 'inherit'},
);
process.exit(result.status ?? 1);
