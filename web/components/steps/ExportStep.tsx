import React, {useState} from 'react';
import type {AudioSettings, Project} from '../../../src/schema/project';
import {DEFAULT_AUDIO, MUTQIN_STYLES, STYLE_META, totalFrames, totalSeconds} from '../../../src/schema/project';
import type {AudioItem} from '../../lib/audioLibrary';
import {downloadJson, projectFileName} from '../../lib/download';
import {RenderCard} from '../RenderCard';
import {Button, Card, SectionTitle} from '../ui';
import {AudioSection} from './AudioSection';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
};

export const ExportStep: React.FC<Props> = ({project, update}) => {
  const audio: AudioSettings = project.audio ?? DEFAULT_AUDIO;
  const setAudio = (patch: Partial<AudioSettings>): void =>
    update((current) => ({...current, audio: {...DEFAULT_AUDIO, ...current.audio, ...patch}}));
  const [quality, setQuality] = useState<'small' | 'full'>('full');
  const fileName = projectFileName(project.name, project.id);
  const command = `npm run render:project -- ${fileName}`;
  const style =
    MUTQIN_STYLES.find((item) => item.id === project.styleId) ?? STYLE_META.find((item) => item.id === project.styleId);

  return (
    <div className="stack">
      <Card>
        <SectionTitle title="التصدير" subtitle="اختار الجودة واضغط «تحميل الفيديو MP4» — الباقي بيتعمل لوحده." />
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

      <Card>
        <SectionTitle
          title="الصوت"
          subtitle="موسيقى خلفية من مكتبتك المحفوظة، وتعليق صوتي اختياري — الاتنين بيتحطوا في الفيديو وقت التصدير."
        />
        <div className="stack" style={{gap: 22}}>
          <AudioSection
            kind="music"
            title="موسيقى الخلفية"
            hint="بتتحفظ على جهازك وتفضل لكل المشاريع. المستوى الافتراضي 15% عشان الكلام يبان."
            accept="audio/mpeg,audio/mp3,audio/wav,audio/*"
            selectedId={audio.musicId}
            volume={audio.musicVolume}
            onPick={(item: AudioItem, url: string) => setAudio({musicId: item.id, musicUrl: url})}
            onVolume={(value) => setAudio({musicVolume: value})}
            extra={
              audio.musicId ? (
                <Button variant="ghost" small onClick={() => setAudio({musicId: null, musicUrl: undefined})}>
                  شيل الموسيقى
                </Button>
              ) : null
            }
          />
          <AudioSection
            kind="voice"
            title="التعليق الصوتي"
            hint="ارفع تسجيلك، والفيديو هيتمدّ لو التعليق أطول من المشاهد."
            accept="audio/*"
            selectedId={audio.voiceId}
            volume={audio.voiceVolume}
            onPick={(item: AudioItem, url: string) =>
              setAudio({voiceId: item.id, voiceUrl: url, voiceSeconds: item.seconds})
            }
            onVolume={(value) => setAudio({voiceVolume: value})}
            extra={
              <div className="stack" style={{gap: 6}}>
                <label className="small" style={{display: 'flex', alignItems: 'center', gap: 8}}>
                  <input
                    type="checkbox"
                    checked={audio.extendToVoice}
                    onChange={(event) => setAudio({extendToVoice: event.target.checked})}
                  />
                  مدّ الفيديو لو التعليق أطول
                </label>
                {audio.voiceId ? (
                  <Button variant="ghost" small onClick={() => setAudio({voiceId: null, voiceUrl: undefined})}>
                    شيل التعليق
                  </Button>
                ) : null}
              </div>
            }
          />
          <label className="small" style={{display: 'flex', alignItems: 'center', gap: 8}}>
            <input type="checkbox" checked={audio.muted} onChange={(event) => setAudio({muted: event.target.checked})} />
            اكتم كل الصوت في الفيديو النهائي
          </label>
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
