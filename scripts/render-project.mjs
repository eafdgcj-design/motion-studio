#!/usr/bin/env node
/**
 * Renders a project JSON file to MP4 with the real Remotion renderer.
 *
 *   npm run render:project -- examples/sample-project.json
 *   npm run render:project -- projects/my-video.json out/my-video.mp4
 *
 * The web app exports the same JSON from the "التصدير" step, so a video built
 * in the browser renders here without any further editing.
 */
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import process from 'node:process';

const STYLE_IDS = ['kinetic', 'modern', 'cinematic', 'bento', 'paper', 'typo', 'map', 'glass', 'doodle'];
const SCENE_TYPES = ['title', 'image', 'feature', 'stat', 'bullets', 'cta'];

const [, , inputArg, outputArg] = process.argv;

if (!inputArg) {
  console.error('Usage: npm run render:project -- <project.json> [out.mp4]');
  process.exit(1);
}

const inputPath = path.resolve(inputArg);
if (!existsSync(inputPath)) {
  console.error(`مش لاقي الملف: ${inputPath}`);
  process.exit(1);
}

let project;
try {
  project = JSON.parse(readFileSync(inputPath, 'utf8'));
} catch (error) {
  console.error(`الملف مش JSON صالح: ${error.message}`);
  process.exit(1);
}

const problems = [];
if (typeof project?.name !== 'string' || !project.name.trim()) problems.push('name ناقص');
if (!STYLE_IDS.includes(project?.styleId)) problems.push(`styleId لازم يكون واحد من: ${STYLE_IDS.join(', ')}`);
if (!project?.format || typeof project.format.width !== 'number' || typeof project.format.height !== 'number' || typeof project.format.fps !== 'number') {
  problems.push('format ناقص أو غير صالح');
}
if (!Array.isArray(project?.scenes) || project.scenes.length === 0) {
  problems.push('مفيش مشاهد في المشروع');
} else {
  project.scenes.forEach((scene, index) => {
    if (!SCENE_TYPES.includes(scene?.type)) problems.push(`المشهد ${index + 1}: type غير معروف`);
    if (typeof scene?.seconds !== 'number' || !Number.isFinite(scene.seconds)) problems.push(`المشهد ${index + 1}: seconds لازم رقم`);
  });
}

if (problems.length > 0) {
  console.error('المشروع فيه مشاكل:');
  for (const problem of problems) console.error(` - ${problem}`);
  process.exit(1);
}

// The Remotion CLI expects the composition props object, so wrap a bare
// project file exported from the web app as {project: {...}}.
const propsFile = path.join(os.tmpdir(), `motion-studio-props-${process.pid}.json`);
const propsPayload = project && project.project ? project : {project};
writeFileSync(propsFile, JSON.stringify(propsPayload));

const totalSeconds = project.scenes.reduce((sum, scene) => sum + Math.min(20, Math.max(0.5, scene.seconds)), 0);
const outputPath = path.resolve(outputArg ?? path.join('out', `${project.id || 'video'}.mp4`));
mkdirSync(path.dirname(outputPath), {recursive: true});

console.log(`المشروع: ${project.name}`);
console.log(`النمط: ${project.styleId} · المقاس: ${project.format.width}×${project.format.height} · المدة: ${totalSeconds.toFixed(1)} ثانية`);
console.log(`الناتج: ${outputPath}`);

const args = [
  'remotion',
  'render',
  'src/index.ts',
  'StyledProject',
  outputPath,
  `--props=${propsFile}`,
  `--concurrency=${process.env.REMOTION_CONCURRENCY ?? '1'}`,
  '--codec=h264',
  `--crf=${process.env.REMOTION_CRF ?? '16'}`,
];

if (process.env.CHROME_PATH) {
  args.push(`--browser-executable=${process.env.CHROME_PATH}`);
}

const result = spawnSync('npx', args, {stdio: 'inherit', shell: process.platform === 'win32'});

if (result.status !== 0) {
  console.error('الرندر فشل. شوف الرسالة فوق.');
  process.exit(result.status ?? 1);
}

console.log(`خلص. الفيديو في: ${outputPath}`);
