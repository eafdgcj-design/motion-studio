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
import type {ShowcaseFormat} from './showcase/registry';
import {StyleAudio} from './showcase/styleAudio';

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

export const styledFormat = (project: Project): ShowcaseFormat =>
  project.format.height > project.format.width ? 'vertical' : 'landscape';

export const StyledVideo: React.FC<{project: Project}> = ({project}) => {
  const Component = STYLED[project.styleId];
  if (!Component) return <ProjectVideo project={project} />;

  const fps = project.format?.fps || 30;
  const format = styledFormat(project);
  let cursor = 0;
  const sequences = project.scenes.map((scene) => {
    const frames = Math.max(1, Math.round(sceneSeconds(scene) * fps));
    const node = (
      <Sequence key={scene.id} from={cursor} durationInFrames={frames} name={scene.title || scene.type}>
        <Component
          format={format}
          scene={scene}
          durationSeconds={sceneSeconds(scene)}
          showStyleName={false}
          showCursor={false}
        />
        <StyleAudio
          styleId={project.styleId}
          timeScale={sceneSeconds(scene) / 18}
          fps={fps}
          durationInFrames={frames}
        />
      </Sequence>
    );
    cursor += frames;
    return node;
  });

  return <AbsoluteFill style={{backgroundColor: '#000'}}>{sequences}</AbsoluteFill>;
};
