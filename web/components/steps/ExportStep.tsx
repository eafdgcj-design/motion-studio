import React, {useState} from 'react';
import type {Project} from '../../../src/schema/project';
import {MUTQIN_STYLES, STYLE_META, totalFrames, totalSeconds} from '../../../src/schema/project';
import {downloadJson, projectFileName} from '../../lib/download';
import {RenderCard} from '../RenderCard';
import {Button, Card, SectionTitle} from '../ui';

type Props = {
  project: Project;
};

export const ExportStep: React.FC<Props> = ({project}) => {
  const [quality, setQuality] = useState<'small' | 'full'>('full');
  const fileName = projectFileName(project.name, project.id);
  const command = `npm run render:project -- ${fileName}`;
  const style =
    MUTQIN_STYLES.find((item) => item.id === project.styleId) ?? STYLE_META.find((item) => item.id === project.styleId);

  return (
    <div className="stack">
      <Card>
        <SectionTitle title="التصدير" subtitle="راجع الملخص، اختار الجودة، واطلب الفيديو." />
        <div className="status-list">
          <div className="status-row">
            <span className="label">المقاس</span>
            <span className="mono" dir="ltr">
              {project.format.width}×{project.format.height}
            </span>
          </div>
          <div className="status-row">
            <span className="label">الشكل</span>
            <span>{style?.name ?? project.styleId}</span>
          </div>
          <div className="status-row">
            <span className="label">المدة</span>
            <span>{totalSeconds(project).toFixed(1)} ثانية</span>
          </div>
        </div>
        <div className="row" style={{marginTop: 16, gap: 8, flexWrap: 'wrap'}}>
          <span className="small">الجودة:</span>
          <Button variant={quality === 'small' ? 'primary' : 'secondary'} small onClick={() => setQuality('small')}>
            720p · أسرع
          </Button>
          <Button variant={quality === 'full' ? 'primary' : 'secondary'} small onClick={() => setQuality('full')}>
            1080p · أعلى جودة
          </Button>
        </div>
      </Card>

      <RenderCard project={project} forcedScale={quality === 'small' ? 2 / 3 : 1} />

      <details className="advanced">
        <summary>متقدم: تصدير المشروع لجهاز كمبيوتر</summary>
        <div className="stack" style={{marginTop: 12, gap: 10}}>
          <Button variant="secondary" onClick={() => downloadJson(fileName, project)}>
            نزّل بيانات المشروع
          </Button>
          <div className="code-block">
            <code>{command}</code>
          </div>
          <span className="small">
            شغّل الأمر ده في فولدر المشروع بعد ما تحط الملف جنب package.json — الفيديو هيطلع في فولدر out.
          </span>
          <span className="small">{totalFrames(project)} إطار · {project.format.fps}fps</span>
        </div>
      </details>
    </div>
  );
};
