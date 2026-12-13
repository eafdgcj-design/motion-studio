import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';

/** 0 -> 1 spring progress, starting `delay` frames into the scene. */
export const useEnter = (delay = 0, damping = 200, mass = 0.6): number => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return spring({frame: frame - delay, fps, config: {damping, mass}});
};

/** 0 -> 1 linear progress across the whole scene, for slow drifts. */
export const useProgress = (): number => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  return interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
};

/** Layout scale so a 1080-wide design also fills a 1920-wide frame. */
export const useScale = (): number => {
  const {width} = useVideoConfig();
  return width / 1080;
};

export const splitWords = (text: string): string[] => text.split(/\s+/).filter(Boolean);
