import React from 'react';
import type {Project} from '../../../src/schema/project';
import {COMING_STYLES, STYLE_META} from '../../../src/schema/project';
import {Badge, Button, Card, SectionTitle} from '../ui';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
  onNext: () => void;
};

export const StyleStep: React.FC<Props> = ({project, update, onNext}) => (
  <div className="stack">
    <Card>
      <SectionTitle
        title="النمط البصري"
        subtitle="كل دول أنماط حقيقية في Remotion، واختيارك بيظهر فورًا في المعاينة."
        badge={<Badge tone="ready">{`${STYLE_META.length} أنماط جاهزة`}</Badge>}
      />
      <div className="grid three">
        {STYLE_META.map((style) => (
          <button
            key={style.id}
            type="button"
            className={`script-card ${project.styleId === style.id ? 'selected' : ''}`}
            onClick={() => update((current) => ({...current, styleId: style.id}))}
          >
            <div
              style={{
                height: 78,
                borderRadius: 12,
                marginBottom: 12,
                background: `linear-gradient(140deg, ${style.swatch.accent}, ${style.swatch.accent2} 55%, ${style.swatch.bg})`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: style.swatch.text,
                fontWeight: 900,
                fontSize: 20,
                fontFamily: "'Noto Sans Arabic', sans-serif",
                textShadow: '0 2px 12px rgba(0,0,0,0.45)',
              }}
            >
              {style.tagline}
            </div>
            <div className="row between">
              <strong>{style.name}</strong>
              <Badge tone={style.status === 'ready' ? 'ready' : 'soon'}>
                {style.status === 'ready' ? 'شغال' : 'قريبًا'}
              </Badge>
            </div>
            <p className="small" style={{marginTop: 8}}>
              {style.description}
            </p>
          </button>
        ))}
      </div>
      <div className="row" style={{marginTop: 16, gap: 8}}>
        {COMING_STYLES.map((style) => (
          <span key={style.id} className="badge soon" style={{opacity: 0.75}}>
            {style.name} · {style.note}
          </span>
        ))}
      </div>
      <p className="small" style={{marginTop: 12}}>
        الأنماط اللي مكتوب عليها «قريبًا» مش موجودة في الكود، ومكنش ينفع نعرضها على إنها شغالة.
      </p>
    </Card>

    <Card className="flat">
      <SectionTitle title="مقاس الفيديو" subtitle="نفس المشروع بيتحول لأي مقاس من التلاتة." />
      <div className="row">
        {[
          {label: 'عمودي 9:16', value: {width: 1080, height: 1920, fps: 30}},
          {label: 'مربع 1:1', value: {width: 1080, height: 1080, fps: 30}},
          {label: 'أفقي 16:9', value: {width: 1920, height: 1080, fps: 30}},
        ].map((format) => {
          const selected = project.format.width === format.value.width && project.format.height === format.value.height;
          return (
            <Button
              key={format.label}
              variant={selected ? 'primary' : 'secondary'}
              small
              onClick={() => update((current) => ({...current, format: format.value}))}
            >
              {format.label}
            </Button>
          );
        })}
      </div>
    </Card>
  </div>
);
