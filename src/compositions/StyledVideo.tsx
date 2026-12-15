import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import type {Project, StyleId} from '../schema/project';
import {sceneSeconds} from '../schema/project';
import {ProjectVideo} from './ProjectVideo';
import {BentoShowcase} from './showcase/BentoShowcase';
import {PaperShowcase} from './showcase/PaperShowcase';
import {KineticShowcase} from './showcase/KineticShowcase';
import {DocumentaryShowcase} from './showcase/DocumentaryShowcase';
import {GlassShowcase} from './showcase/GlassShowcase';
import {DoodleShowcase} from './showcase/DoodleShowcase';
import {Audio} from '@remotion/media';
import {SceneAudio} from './scenes/sceneAudio';
import {SceneView} from './scenes/SceneKit';
import {skinFor} from './scenes/skins';

/**
 * فيديو المشروع بالأنماط الستة الحقيقية.
 *
 * كل مشهد من مشاهد المشروع بيتحوّل لسكينة في النمط المختار: نفس كومبوزيشن
 * «متقن» اللي في صفحة الأنماط (بنفس الألوان والحركة)، ومحتواه من المشهد نفسه
 * (العنوان، السطر، النقاط، الرقم) — مش نص العرض الثابت. مدة السكينة هي مدة
 * المشهد، وخط البيتات بيتضغط عليها.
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

export const StyledVideo: React.FC<{project: Project; muted?: boolean}> = ({project, muted}) => {
  const Component = STYLED[project.styleId];
  const skin = skinFor(project.styleId);
  if (!Component || !skin) return <ProjectVideo project={project} />;

  const fps = project.format?.fps || 30;
  let cursor = 0;
  const sequences = project.scenes.map((scene) => {
    const frames = Math.max(1, Math.round(sceneSeconds(scene) * fps));
    const node = (
      <Sequence key={scene.id} from={cursor} durationInFrames={frames} name={scene.title || scene.type}>
        {/* تصميم حسب نوع المشهد، جوّه جلد النمط المختار (نفس ألوانه وخطوطه). */}
        <SceneView scene={scene} skin={skin} />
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
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {sequences}
      {musicUrl && !(muted ?? audio?.muted) ? (
        <Audio src={musicUrl} volume={audio?.musicVolume ?? 0.15} loop />
      ) : null}
      {voiceUrl && !(muted ?? audio?.muted) ? <Audio src={voiceUrl} volume={audio?.voiceVolume ?? 1} /> : null}
    </AbsoluteFill>
  );
};
