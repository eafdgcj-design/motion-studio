import React, {useEffect, useState} from 'react';
import type {Project} from '../../src/schema/project';
import {DEFAULT_AUDIO, totalSeconds} from '../../src/schema/project';
import {defaultTrackForStyle} from '../../src/schema/audioCatalog';
import {styleName} from '../lib/focusStyles';
import {Preview} from './Preview';
import {Button, Card} from './ui';
import {IdeaStep} from './steps/IdeaStep';
import {StoryboardStep} from './steps/StoryboardStep';
import {AudioStep} from './steps/AudioStep';
import {ExportStep} from './steps/ExportStep';

const STEPS = [
  {title: 'الفكرة والصور', next: 'شوف الستوري بورد'},
  {title: 'الستوري بورد', next: 'ظبّط الصوت'},
  {title: 'الصوت', next: 'روح للتصدير'},
  {title: 'التصدير', next: ''},
];

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
  step: number;
  setStep: (step: number) => void;
  onExit: () => void;
};

/**
 * رحلة موشنا في ٤ خطوات: الفكرة والصور ← الستوري بورد ← الصوت ←
 * التصدير. المعاينة حاضرة طول الرحلة (جنب المحتوى على الشاشات
 * الكبيرة، وفوقه على الموبايل)، وشريط الإجراء السفلي فيه فعل
 * أساسي واحد بس في كل خطوة.
 */
export const Wizard: React.FC<Props> = ({project, update, step, setStep, onExit}) => {
  const [seek, setSeek] = useState<{frame: number; nonce: number} | null>(null);
  useEffect(() => {
    window.scrollTo({top: 0, behavior: 'instant' as ScrollBehavior});
  }, [step]);

  // التراك المقترح لستايل المشروع شغال افتراضيًا من أول فتح المعالج —
  // حتى لو المستخدم قفز للتصدير على طول، الفيديو ميطلعش من غير موسيقى
  // إلا لو اختار «بدون موسيقى» بنفسه في خطوة الصوت.
  useEffect(() => {
    if (!project.audio?.musicTrackId && !project.audio?.musicId) {
      const track = defaultTrackForStyle(project.styleId);
      update((current) =>
        current.audio?.musicTrackId || current.audio?.musicId
          ? current
          : {...current, audio: {...DEFAULT_AUDIO, ...current.audio, musicTrackId: track.id}},
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  const safeStep = Math.min(Math.max(step, 0), STEPS.length - 1);
  const hasScript = Boolean(project.script);
  const canLeaveIdea = hasScript;
  const next = (): void => setStep(Math.min(STEPS.length - 1, safeStep + 1));
  const prev = (): void => setStep(Math.max(0, safeStep - 1));
  const beats = project.storyboard?.beats.length ?? project.scenes.length;

  return (
    <div>
      <div className="wizard-head">
        <Button variant="ghost" small onClick={onExit}>
          → مشاريعي
        </Button>
        <input
          className="input wizard-name"
          value={project.name}
          onChange={(event) => update((current) => ({...current, name: event.target.value}))}
          aria-label="اسم المشروع"
        />
        <span className="saved-note">بيتحفظ لوحده على جهازك</span>
      </div>

      <nav className="steps" aria-label="خطوات إنشاء الفيديو">
        {STEPS.map((item, index) => {
          const locked = index > 0 && !hasScript;
          return (
            <button
              key={item.title}
              type="button"
              disabled={locked}
              aria-current={index === safeStep ? 'step' : undefined}
              title={locked ? 'أنشئ الفيديو الأول من خطوة الفكرة' : item.title}
              className={`step-pill ${index === safeStep ? 'active' : ''} ${index < safeStep ? 'done' : ''}`}
              onClick={() => setStep(index)}
            >
              <span className="num">{index < safeStep ? '✓' : index + 1}</span>
              {item.title}
            </button>
          );
        })}
      </nav>

      <div className={`wizard-body ${safeStep === 0 ? 'step-idea' : ''}`}>
        <div>
          {safeStep === 0 ? <IdeaStep project={project} update={update} onNext={next} /> : null}
          {safeStep === 1 ? (
            <StoryboardStep
              project={project}
              update={update}
              onSeek={(frame) => setSeek({frame, nonce: Date.now()})}
            />
          ) : null}
          {safeStep === 2 ? <AudioStep project={project} update={update} /> : null}
          {safeStep === 3 ? <ExportStep project={project} /> : null}
        </div>

        <aside className="preview-panel" aria-label="معاينة الفيديو">
          <Card style={{padding: 14}}>
            <Preview project={project} autoPlay seek={seek} />
            <div className="preview-meta">
              <span>
                {styleName(project.styleId)} · {beats} مشاهد
              </span>
              <span className="mono">{totalSeconds(project).toFixed(1)}s</span>
            </div>
          </Card>
        </aside>
      </div>

      <div className="action-bar">
        <Button variant="secondary" onClick={prev} disabled={safeStep === 0}>
          السابق
        </Button>
        {safeStep < STEPS.length - 1 ? (
          safeStep === 0 && !canLeaveIdea ? (
            <span className="action-hint">أنشئ الفيديو من فوق الأول، وبعدين نكمّل للستوري بورد</span>
          ) : (
            <Button variant="primary" onClick={next}>
              {STEPS[safeStep].next} ‹
            </Button>
          )
        ) : (
          <span className="action-hint">دي آخر خطوة — حمّل الفيديو من فوق وشاركه</span>
        )}
      </div>
    </div>
  );
};
