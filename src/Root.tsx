import React from 'react';
import {Composition} from 'remotion';
import {Demo} from './Demo';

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
    </>
  );
};
