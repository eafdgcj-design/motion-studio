import type {Scene} from '../../schema/project';
import type {Theme} from '../theme';

export type SceneProps = {
  scene: Scene;
  theme: Theme;
  durationInFrames: number;
};
