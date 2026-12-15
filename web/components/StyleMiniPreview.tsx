import React from 'react';
import {Thumbnail} from '@remotion/player';
import {SHOWCASES} from '../../src/compositions/showcase/registry';
import type {StyleId} from '../../src/schema/project';

/** فريم ممثّل من مشهد عرض كل نمط — نفس الكومبوزيشن الحقيقي، من غير تشغيل ستة مشغلات. */
const FRAME_BY_STYLE: Partial<Record<StyleId, number>> = {
  bento: 330,
  paper: 330,
  typo: 300,
  map: 330,
  glass: 330,
  doodle: 330,
};

export const StyleMiniPreview: React.FC<{styleId: StyleId; name: string}> = ({styleId, name}) => {
  const entry = SHOWCASES.find((item) => item.styleId === styleId);
  if (!entry) return <div className="style-tile-preview" aria-hidden="true" />;
  const Component = entry.Component;
  return (
    <div className="style-tile-preview real" role="img" aria-label={`معاينة قالب ${name}`}>
      <Thumbnail
        component={Component}
        inputProps={{format: 'vertical'}}
        frameToDisplay={FRAME_BY_STYLE[styleId] ?? 300}
        durationInFrames={entry.durationInFrames}
        compositionWidth={1080}
        compositionHeight={1920}
        fps={entry.fps}
        style={{width: '100%', height: '100%', pointerEvents: 'none'}}
      />
    </div>
  );
};
