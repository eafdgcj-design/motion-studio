import React from 'react';
import {Player} from '@remotion/player';
import {StyledVideo} from '../../src/compositions/StyledVideo';
import type {Project} from '../../src/schema/project';
import {totalFrames} from '../../src/schema/project';

type Props = {
  project: Project;
  controls?: boolean;
  initialFrame?: number;
  autoPlay?: boolean;
  className?: string;
  style?: React.CSSProperties;
};

/** Live Remotion preview: the same component the MP4 render uses. */
export const Preview: React.FC<Props> = ({
  project,
  controls = true,
  initialFrame = 26,
  autoPlay = false,
  className = '',
  style,
}) => {
  const landscape = project.format.width > project.format.height;
  return (
    <div
      className={`phone-frame ${landscape ? 'landscape' : ''} ${className}`}
      style={{aspectRatio: `${project.format.width} / ${project.format.height}`, ...style}}
    >
      <Player
        component={StyledVideo}
        inputProps={{project}}
        durationInFrames={totalFrames(project)}
        compositionWidth={project.format.width}
        compositionHeight={project.format.height}
        fps={project.format.fps}
        style={{width: '100%', height: '100%'}}
        controls={controls}
        autoPlay={autoPlay}
        loop
        clickToPlay={controls}
        doubleClickToFullscreen={controls}
        acknowledgeRemotionLicense
        numberOfSharedAudioTags={10}
        initialFrame={initialFrame}
      />
    </div>
  );
};
