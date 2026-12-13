import React from 'react';
import {Composition} from 'remotion';
import {Demo} from './Demo';
import {ProjectVideo} from './compositions/ProjectVideo';
import {sampleProject} from './sample';
import type {Project} from './schema/project';
import {totalFrames} from './schema/project';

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
