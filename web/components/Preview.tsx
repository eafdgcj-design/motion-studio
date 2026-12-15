import React, {useState} from 'react';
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
  const [muted, setMuted] = useState(false);
  return (
    <div
      className={`phone-frame ${landscape ? 'landscape' : ''} ${className}`}
      style={{aspectRatio: `${project.format.width} / ${project.format.height}`, ...style}}
    >
      <button
        type="button"
        className="preview-mute"
        onClick={() => setMuted((value) => !value)}
        aria-label={muted ? 'شغّل الصوت' : 'اكتم الصوت'}
        title={muted ? 'شغّل الصوت' : 'اكتم الصوت'}
      >
        {muted ? '🔇' : '🔊'}
      </button>
      <Player
        component={StyledVideo}
        inputProps={{project, muted}}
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
