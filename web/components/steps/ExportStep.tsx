import React, {useState} from 'react';
import type {Project} from '../../../src/schema/project';
import {DEFAULT_AUDIO, totalFrames, totalSeconds} from '../../../src/schema/project';
import {musicTrackById} from '../../../src/schema/audioCatalog';
import {styleName} from '../../lib/focusStyles';
import {downloadJson, projectFileName} from '../../lib/download';
import {RenderCard} from '../RenderCard';
import {Button, Card, Chip, SectionTitle} from '../ui';

type Props = {
  project: Project;
};

/**
 * خطوة ٤ — التصدير: ملخص سريع للي هيطلع، اختيار جودة واحد،
 * وزر تحميل واحد. الرندر بيتم في المتصفح على الجهاز نفسه.
 */
export const ExportStep: React.FC<Props> = ({project}) => {
  const [quality, setQuality] = useState<'small' | 'full'>('full');
  const audio = {...DEFAULT_AUDIO, ...project.audio};
  const fileName = projectFileName(project.name, project.id);
  const command = `npm run render:project -- ${fileName}`;
  const musicLabel = audio.muted
    ? 'صامت'
    : audio.musicId
      ? 'موسيقاك المرفوعة'
      : audio.musicTrackId === 'none'
        ? 'مؤثرات بس'
        : (musicTrackById(audio.musicTrackId)?.title ?? 'مؤثرات بس');
  const voiceLabel = audio.muted
    ? '—'
    : audio.voiceEnabled && audio.voiceId
      ? 'تعليق مصري جاهز'
      : audio.voiceEnabled
        ? 'مفعّل بس لسه متولّدش'
        : 'من غير تعليق';
  const beats = project.storyboard?.beats.length ?? project.scenes.length;

  return (
    <div className="stack">
      <Card>
        <SectionTitle title="جاهز يطلع" subtitle="راجع الملخص، اختار الجودة، ودوس تحميل. كل حاجة بتتعمل على جهازك." />
        <div className="status-list">
          <div className="status-row">
            <span className="label">الستايل</span>
            <span>{styleName(project.styleId)}</span>
          </div>
          <div className="status-row">
            <span className="label">المقاس</span>
            <span className="mono">
              {project.format.width}×{project.format.height}
            </span>
          </div>
          <div className="status-row">
            <span className="label">المدة</span>
            <span>
              {totalSeconds(project).toFixed(1)} ثانية · {beats} مشاهد
            </span>
          </div>
          <div className="status-row">
            <span className="label">الموسيقى</span>
            <span>{musicLabel}</span>
          </div>
          <div className="status-row">
            <span className="label">التعليق الصوتي</span>
            <span>{voiceLabel}</span>
          </div>
        </div>

        <div style={{marginTop: 18}}>
          <div className="field-label" style={{marginBottom: 8}}>
            الجودة
          </div>
          <div className="chip-group">
            <Chip selected={quality === 'small'} onClick={() => setQuality('small')}>
              720p · أسرع على الموبايل
            </Chip>
            <Chip selected={quality === 'full'} onClick={() => setQuality('full')}>
              1080p · أعلى جودة
            </Chip>
          </div>
        </div>
      </Card>

      <RenderCard project={project} forcedScale={quality === 'small' ? 2 / 3 : 1} />

      <details className="advanced">
        <summary>متقدم: رندر على كمبيوتر أو نسخة احتياطية</summary>
        <div className="stack" style={{marginTop: 12, gap: 10}}>
          <div>
            <Button variant="secondary" onClick={() => downloadJson(fileName, project)}>
              نزّل بيانات المشروع (JSON)
            </Button>
          </div>
          <div className="code-block">
            <code>{command}</code>
          </div>
          <span className="small">
            شغّل الأمر ده في فولدر المشروع بعد ما تحط الملف جنب package.json — الفيديو هيطلع في فولدر out. الموسيقى
            الجاهزة والمؤثرات بتترندر معاه، والتعليق المولّد بيشتغل من تصدير المتصفح. {totalFrames(project)} إطار ·{' '}
            {project.format.fps}fps
          </span>
        </div>
      </details>
    </div>
  );
};
