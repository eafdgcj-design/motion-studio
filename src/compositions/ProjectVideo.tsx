import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import type {Project, StyleId} from '../schema/project';
import {sceneSeconds} from '../schema/project';
import {ensureFonts} from './fonts';
import {THEMES} from './theme';
import {KineticScene} from './styles/Kinetic';
import {ModernScene} from './styles/Modern';
import {CinematicScene} from './styles/Cinematic';
import {BentoScene, PaperScene, TypoScene, MapScene, GlassScene, DoodleScene} from './styles/Mutqin';
import type {SceneProps} from './styles/types';

// In the browser Player the page already loaded these fonts through CSS, and
// delayRender() is not honoured there, so only the renderer needs this hook.
if (typeof window === 'undefined' || !(window as {remotion_isPlayer?: boolean}).remotion_isPlayer) {
  ensureFonts();
}

const STYLE_COMPONENTS: Record<StyleId, React.FC<SceneProps>> = {
  kinetic: KineticScene,
  modern: ModernScene,
  cinematic: CinematicScene,
  bento: BentoScene,
  paper: PaperScene,
  typo: TypoScene,
  map: MapScene,
  glass: GlassScene,
  doodle: DoodleScene,
};

/**
 * Renders a whole project: every scene becomes a Sequence, and the visual
 * style picks which set of scene components draws it. Same component runs in
 * the browser Player and in the headless renderer.
 */
export const ProjectVideo: React.FC<{project: Project}> = ({project}) => {
  const styleId: StyleId = project.styleId in STYLE_COMPONENTS ? project.styleId : 'modern';
  const theme = THEMES[styleId];
  const StyleScene = STYLE_COMPONENTS[styleId];
  const fps = project.format?.fps || 30;

  let cursor = 0;
  const sequences = project.scenes.map((scene) => {
    const frames = Math.max(1, Math.round(sceneSeconds(scene) * fps));
    const node = (
      <Sequence key={scene.id} from={cursor} durationInFrames={frames} name={scene.title || scene.type}>
        <StyleScene scene={scene} theme={theme} durationInFrames={frames} />
      </Sequence>
    );
    cursor += frames;
    return node;
  });

  return <AbsoluteFill style={{backgroundColor: theme.bg}}>{sequences}</AbsoluteFill>;
};
