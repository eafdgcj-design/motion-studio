import React from 'react';
import type {Project} from '../../../src/schema/project';
import {MUTQIN_STYLES} from '../../../src/schema/project';
import {Button, Card, SectionTitle} from '../ui';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
  onNext: () => void;
};

const SIZES = [
  {label: '9:16', hint: 'ريلز / ستوري', value: {width: 1080, height: 1920, fps: 30}},
  {label: '1:1', hint: 'مربع', value: {width: 1080, height: 1080, fps: 30}},
  {label: '16:9', hint: 'يوتيوب', value: {width: 1920, height: 1080, fps: 30}},
];

export const StyleStep: React.FC<Props> = ({project, update, onNext}) => (
  <div className="stack">
    <Card>
      <SectionTitle title="الشكل" subtitle="اختار الستايل اللي يشبه فكرتك." />
      <div className="grid two style-grid">
        {MUTQIN_STYLES.map((style) => (
          <button
            key={style.id}
            type="button"
            className={`style-tile ${project.styleId === style.id ? 'selected' : ''}`}
            onClick={() => update((current) => ({...current, styleId: style.id}))}
          >
            <div
              className="style-tile-preview"
              style={{
                background: `linear-gradient(140deg, ${style.swatch.accent}, ${style.swatch.accent2} 58%, ${style.swatch.bg})`,
                color: style.swatch.text,
              }}
            >
              <span>{style.tagline}</span>
            </div>
            <strong>{style.name}</strong>
          </button>
        ))}
      </div>
    </Card>

    <Card className="flat">
      <SectionTitle title="المقاس" subtitle="نفس المشروع بيتحول لأي مقاس." />
      <div className="row" style={{gap: 8, flexWrap: 'wrap'}}>
        {SIZES.map((size) => {
          const selected = project.format.width === size.value.width && project.format.height === size.value.height;
          return (
            <Button
              key={size.label}
              variant={selected ? 'primary' : 'secondary'}
              small
              onClick={() => update((current) => ({...current, format: size.value}))}
            >
              <span dir="ltr">{size.label}</span> · {size.hint}
            </Button>
          );
        })}
      </div>
    </Card>

    <div className="row between">
      <span className="small">اختيارك بيظهر في المعاينة على طول.</span>
      <Button variant="primary" onClick={onNext}>
        كمّل للمشاهد
      </Button>
    </div>
  </div>
);
