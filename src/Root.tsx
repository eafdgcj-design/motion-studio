import React from 'react';
import {Composition} from 'remotion';
import {Demo} from './Demo';
import {ProjectVideo} from './compositions/ProjectVideo';
import {StyledVideo} from './compositions/StyledVideo';
import {sampleProject} from './sample';
import type {Project} from './schema/project';
import {totalFrames} from './schema/project';
import {BentoShowcase} from './compositions/showcase/BentoShowcase';
import type {BentoShowcaseProps} from './compositions/showcase/BentoShowcase';
import {PaperShowcase} from './compositions/showcase/PaperShowcase';
import type {PaperShowcaseProps} from './compositions/showcase/PaperShowcase';
import {BENTO} from './compositions/showcase/bento.config';
import {PAPER} from './compositions/showcase/paper.config';
import {KineticShowcase} from './compositions/showcase/KineticShowcase';
import type {KineticShowcaseProps} from './compositions/showcase/KineticShowcase';
import {DocumentaryShowcase} from './compositions/showcase/DocumentaryShowcase';
import type {DocumentaryShowcaseProps} from './compositions/showcase/DocumentaryShowcase';
import {GlassShowcase} from './compositions/showcase/GlassShowcase';
import type {GlassShowcaseProps} from './compositions/showcase/GlassShowcase';
import {DoodleShowcase} from './compositions/showcase/DoodleShowcase';
import type {DoodleShowcaseProps} from './compositions/showcase/DoodleShowcase';
import {KINETIC, defaultKineticContent} from './compositions/showcase/kinetic.config';
import {DOCUMENTARY, defaultDocContent} from './compositions/showcase/documentary.config';
import {GLASS, defaultGlassContent} from './compositions/showcase/glass.config';
import {DOODLE, defaultDoodleContent} from './compositions/showcase/doodle.config';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Demo"
        component={Demo}
        durationInFrames={150}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          title: 'استوديو الموشن',
          subtitle: 'FIRST RENDER',
          kicker: 'MOTION STUDIO',
        }}
      />
      <Composition
        id="BentoShowcase"
        component={BentoShowcase}
        durationInFrames={BENTO.durationSeconds * BENTO.fps}
        fps={BENTO.fps}
        width={1920}
        height={1080}
        defaultProps={{
          format: 'landscape',
          activeSpan: BENTO.controls.activeSpan,
          gutter: BENTO.controls.gutter,
          reflowFrames: BENTO.controls.reflowFrames,
          showCursor: true,
          showStyleName: true,
        }}
        calculateMetadata={({props}) => {
          const bento = props as BentoShowcaseProps;
          const vertical = bento.format === 'vertical';
          return {
            width: vertical ? 1080 : 1920,
            height: vertical ? 1920 : 1080,
            durationInFrames: BENTO.durationSeconds * BENTO.fps,
            fps: BENTO.fps,
          };
        }}
      />
      <Composition
        id="PaperShowcase"
        component={PaperShowcase}
        durationInFrames={PAPER.durationSeconds * PAPER.fps}
        fps={PAPER.fps}
        width={1920}
        height={1080}
        defaultProps={{
          format: 'landscape',
          edgeRoughness: PAPER.controls.edgeRoughness,
          paperLift: PAPER.controls.paperLift,
          holdFrames: PAPER.controls.holdFrames,
          showStyleName: true,
        }}
        calculateMetadata={({props}) => {
          const paper = props as PaperShowcaseProps;
          const vertical = paper.format === 'vertical';
          return {
            width: vertical ? 1080 : 1920,
            height: vertical ? 1920 : 1080,
            durationInFrames: PAPER.durationSeconds * PAPER.fps,
            fps: PAPER.fps,
          };
        }}
      />
      <Composition
        id="KineticShowcase"
        component={KineticShowcase}
        durationInFrames={KINETIC.durationSeconds * KINETIC.fps}
        fps={KINETIC.fps}
        width={1920}
        height={1080}
        defaultProps={{format: 'landscape' as const, content: defaultKineticContent}}
        calculateMetadata={({props}) => {
          const vertical = (props as KineticShowcaseProps).format === 'vertical';
          return {width: vertical ? 1080 : 1920, height: vertical ? 1920 : 1080};
        }}
      />
      <Composition
        id="DocumentaryShowcase"
        component={DocumentaryShowcase}
        durationInFrames={DOCUMENTARY.durationSeconds * DOCUMENTARY.fps}
        fps={DOCUMENTARY.fps}
        width={1920}
        height={1080}
        defaultProps={{format: 'landscape' as const, content: defaultDocContent}}
        calculateMetadata={({props}) => {
          const vertical = (props as DocumentaryShowcaseProps).format === 'vertical';
          return {width: vertical ? 1080 : 1920, height: vertical ? 1920 : 1080};
        }}
      />
      <Composition
        id="GlassShowcase"
        component={GlassShowcase}
        durationInFrames={GLASS.durationSeconds * GLASS.fps}
        fps={GLASS.fps}
        width={1920}
        height={1080}
        defaultProps={{format: 'landscape' as const, content: defaultGlassContent}}
        calculateMetadata={({props}) => {
          const vertical = (props as GlassShowcaseProps).format === 'vertical';
          return {width: vertical ? 1080 : 1920, height: vertical ? 1920 : 1080};
        }}
      />
      <Composition
        id="DoodleShowcase"
        component={DoodleShowcase}
        durationInFrames={DOODLE.durationSeconds * DOODLE.fps}
        fps={DOODLE.fps}
        width={1920}
        height={1080}
        defaultProps={{format: 'landscape' as const, content: defaultDoodleContent}}
        calculateMetadata={({props}) => {
          const vertical = (props as DoodleShowcaseProps).format === 'vertical';
          return {width: vertical ? 1080 : 1920, height: vertical ? 1920 : 1080};
        }}
      />
      <Composition
        id="StyledProject"
        component={StyledVideo}
        durationInFrames={totalFrames(sampleProject)}
        fps={sampleProject.format.fps}
        width={sampleProject.format.width}
        height={sampleProject.format.height}
        defaultProps={{project: sampleProject}}
        calculateMetadata={({props}) => {
          const project = props.project as Project;
          return {
            durationInFrames: totalFrames(project),
            fps: project.format.fps,
            width: project.format.width,
            height: project.format.height,
          };
        }}
      />
      <Composition
        id="Project"
        component={ProjectVideo}
        durationInFrames={totalFrames(sampleProject)}
        fps={sampleProject.format.fps}
        width={sampleProject.format.width}
        height={sampleProject.format.height}
        defaultProps={{project: sampleProject}}
        calculateMetadata={({props}) => {
          const project = props.project as Project;
          return {
            durationInFrames: totalFrames(project),
            fps: project.format.fps,
            width: project.format.width,
            height: project.format.height,
          };
        }}
      />
    </>
  );
};
