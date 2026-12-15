import React from 'react';
import {AbsoluteFill, Sequence, interpolate, useCurrentFrame} from 'remotion';
import {Audio} from '@remotion/media';
import type {Project, StyleId} from '../schema/project';
import {sceneSeconds} from '../schema/project';
import {ProjectVideo} from './ProjectVideo';
import {BentoShowcase} from './showcase/BentoShowcase';
import {PaperShowcase} from './showcase/PaperShowcase';
import {KineticShowcase} from './showcase/KineticShowcase';
import {DocumentaryShowcase} from './showcase/DocumentaryShowcase';
import {GlassShowcase} from './showcase/GlassShowcase';
import {DoodleShowcase} from './showcase/DoodleShowcase';
import {SceneAudio} from './scenes/sceneAudio';
import {skinFor} from './scenes/skins';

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
          [0, 1, 1, 0.25],
          {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
        );
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};

export const StyledVideo: React.FC<{project: Project; muted?: boolean}> = ({project, muted}) => {
  const Component = STYLED[project.styleId];
  const skin = skinFor(project.styleId);
  if (!Component || !skin) return <ProjectVideo project={project} />;

  const fps = project.format?.fps || 30;
  const format = project.format.width > project.format.height ? 'landscape' : 'vertical';
  let cursor = 0;
  const sequences = project.scenes.map((scene) => {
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
        <SceneAudio scene={scene} skin={skin} fps={fps} durationInFrames={frames} muted={muted ?? project.audio?.muted} />
      </Sequence>
    );
    cursor += frames;
    return node;
  });

  const audio = project.audio;
  const musicUrl = audio?.musicUrl;
  const voiceUrl = audio?.voiceUrl;
  return (
    <AbsoluteFill style={{backgroundColor: skin.bg}}>
      {sequences}
      {musicUrl && !(muted ?? audio?.muted) ? (
        <Audio src={musicUrl} volume={audio?.musicVolume ?? 0.15} loop />
      ) : null}
      {voiceUrl && !(muted ?? audio?.muted) ? <Audio src={voiceUrl} volume={audio?.voiceVolume ?? 1} /> : null}
    </AbsoluteFill>
  );
};
