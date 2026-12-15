import React from 'react';
import {AbsoluteFill, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {Audio} from '@remotion/media';
import type {Project, StyleId} from '../schema/project';
import {sceneSeconds, totalSeconds} from '../schema/project';
import {musicGainAt, musicTrackById} from '../schema/audioCatalog';
import {ProjectVideo} from './ProjectVideo';
import {BentoShowcase} from './showcase/BentoShowcase';
import {PaperShowcase} from './showcase/PaperShowcase';
import {KineticShowcase} from './showcase/KineticShowcase';
import {DocumentaryShowcase} from './showcase/DocumentaryShowcase';
import {GlassShowcase} from './showcase/GlassShowcase';
import {DoodleShowcase} from './showcase/DoodleShowcase';
import {SceneAudio} from './scenes/sceneAudio';
import {skinFor} from './scenes/skins';
import {DynamicVideo} from './dynamic/DynamicVideo';

/**
 * فيديو المشروع بالأنماط الستة الحقيقية.
 *
 * كل مشهد من مشاهد المشروع بيترندر بنفس كومبوزيشن «متقن» اللي في صفحة
 * الأنماط (نفس الألوان والخطوط والحركة والبيتات)، ومحتواه من المشهد نفسه
 * عبر sceneMap — مش تخطيطات عامة ملوّنة بلون النمط. مدة المشهد بتضغط
 * قوس البيتات (١٨ ثانية) على مدته، فالمعاينة والتصدير WYSIWYG.
 *
 * الأنماط القديمة (kinetic / modern / cinematic) لسه بتروح لـ ProjectVideo.
 */
const STYLED: Partial<Record<StyleId, React.ComponentType<Record<string, unknown>>>> = {
  bento: BentoShowcase as unknown as React.ComponentType<Record<string, unknown>>,
  paper: PaperShowcase as unknown as React.ComponentType<Record<string, unknown>>,
  typo: KineticShowcase as unknown as React.ComponentType<Record<string, unknown>>,
  map: DocumentaryShowcase as unknown as React.ComponentType<Record<string, unknown>>,
  glass: GlassShowcase as unknown as React.ComponentType<Record<string, unknown>>,
  doodle: DoodleShowcase as unknown as React.ComponentType<Record<string, unknown>>,
};

export const STYLED_STYLE_IDS = Object.keys(STYLED) as StyleId[];

export const isStyledStyle = (styleId: StyleId): boolean => Boolean(STYLED[styleId]);

/** دخول/خروج ناعم بين المشاهد بدل القطع المفاجئ. */
const SceneFade: React.FC<{durationInFrames: number; children: React.ReactNode}> = ({
  durationInFrames,
  children,
}) => {
  const frame = useCurrentFrame();
  const fade = Math.min(9, Math.floor(durationInFrames / 4));
  const opacity =
    fade <= 0
      ? 1
      : interpolate(
          frame,
          [0, fade, Math.max(fade, durationInFrames - fade), durationInFrames],
          [0.85, 1, 1, 0.4],
          {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
        );
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};

export const StyledVideo: React.FC<{project: Project; muted?: boolean}> = ({project, muted}) => {
  // المحرك الديناميكي: المشاهد بتتبني من الستوري بورد، والقالب لغة بصرية بس.
  // القوالب الستة الكلاسيكية زي ما هي لأي مشروع من غير ستوري بورد.
  if (project.engine === 'dynamic' && project.storyboard?.beats?.length) {
    return <DynamicVideo project={project} muted={muted} />;
  }
  const Component = STYLED[project.styleId];
  const skin = skinFor(project.styleId);
  if (!Component || !skin) return <ProjectVideo project={project} />;

  const fps = project.format?.fps || 30;
  const format = project.format.width > project.format.height ? 'landscape' : 'vertical';
  let cursor = 0;
  const sequences = project.scenes.map((scene, sceneIndex) => {
    const seconds = sceneSeconds(scene);
    const frames = Math.max(1, Math.round(seconds * fps));
    const node = (
      <Sequence key={scene.id} from={cursor} durationInFrames={frames} name={scene.title || scene.type}>
        <SceneFade durationInFrames={frames}>
          <Component
            format={format}
            scene={scene}
            durationSeconds={seconds}
            showStyleName={false}
            showCursor={false}
          />
        </SceneFade>
        <SceneAudio scene={scene} skin={skin} fps={fps} durationInFrames={frames} muted={muted ?? project.audio?.muted} volume={project.audio?.sfxVolume ?? 0.9} isFirst={sceneIndex === 0} />
      </Sequence>
    );
    cursor += frames;
    return node;
  });

  const audio = project.audio;
  const builtInTrack = musicTrackById(audio?.musicTrackId);
  // الموسيقى المرفوعة بتتقدّم، وإلا تراك المكتبة الجاهزة.
  const musicSrc = audio?.musicUrl ?? (builtInTrack ? staticFile(builtInTrack.file) : undefined);
  const voiceUrl = audio?.voiceUrl;
  const total = totalSeconds(project);
  const musicVolume = audio?.musicVolume ?? 0.8;
  return (
    <AbsoluteFill style={{backgroundColor: skin.bg}}>
      {sequences}
      {musicSrc && !(muted ?? audio?.muted) ? (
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
      {voiceUrl && !(muted ?? audio?.muted) ? <Audio src={voiceUrl} volume={audio?.voiceVolume ?? 1} /> : null}
    </AbsoluteFill>
  );
};
