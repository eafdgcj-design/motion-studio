import React from 'react';
import type {Project} from '../../src/schema/project';
import {STYLE_META, totalFrames, totalSeconds} from '../../src/schema/project';
import {Preview} from './Preview';
import {Badge, Button, Card} from './ui';
import {IdeaStep} from './steps/IdeaStep';
import {StyleStep} from './steps/StyleStep';
import {ScenesStep} from './steps/ScenesStep';
import {ExportStep} from './steps/ExportStep';

const STEPS = [
  {title: 'الفكرة', hint: 'اكتب فكرتك واختار سيناريو'},
  {title: 'النمط', hint: 'اختار الشكل البصري'},
  {title: 'المشاهد', hint: 'عدّل النصوص والتوقيت'},
  {title: 'التصدير', hint: 'نزّل المشروع واعمل الرندر'},
];

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
  step: number;
  setStep: (step: number) => void;
  onExit: () => void;
  apiKey: string;
  onOpenSettings: () => void;
};

export const Wizard: React.FC<Props> = ({project, update, step, setStep, onExit, apiKey, onOpenSettings}) => {
  const style = STYLE_META.find((item) => item.id === project.styleId);
  const next = (): void => setStep(Math.min(STEPS.length - 1, step + 1));
  const prev = (): void => setStep(Math.max(0, step - 1));

  return (
    <div>
      <div className="wizard-head">
        <Button variant="ghost" onClick={onExit}>
          ← الرئيسية
        </Button>
        <input
          className="input"
          style={{maxWidth: 320}}
          value={project.name}
          onChange={(event) => update((current) => ({...current, name: event.target.value}))}
          aria-label="اسم المشروع"
        />
        <span className="small">
          {project.scenes.length} مشاهد · {totalSeconds(project).toFixed(1)} ثانية · {totalFrames(project)} إطار
        </span>
        <div className="spacer" />
        <Badge tone="ready">بيتحفظ تلقائي</Badge>
      </div>

      <div className="steps">
        {STEPS.map((item, index) => (
          <button
            key={item.title}
            type="button"
            className={`step-pill ${index === step ? 'active' : ''} ${index < step ? 'done' : ''}`}
            onClick={() => setStep(index)}
            title={item.hint}
          >
            <span className="num">{index + 1}</span>
            {item.title}
          </button>
        ))}
      </div>

      <div className="wizard-body">
        <div>
          {step === 0 ? (
            <IdeaStep project={project} update={update} apiKey={apiKey} onOpenSettings={onOpenSettings} onNext={next} />
          ) : null}
          {step === 1 ? <StyleStep project={project} update={update} onNext={next} /> : null}
          {step === 2 ? <ScenesStep project={project} update={update} /> : null}
          {step === 3 ? <ExportStep project={project} /> : null}

          <div className="row between" style={{marginTop: 22}}>
            <Button variant="secondary" onClick={prev} disabled={step === 0}>
              الخطوة السابقة
            </Button>
            <Button variant="primary" onClick={next} disabled={step === STEPS.length - 1}>
              الخطوة الجاية
            </Button>
          </div>
        </div>

        <aside className="preview-panel">
          <Card style={{padding: 14}}>
            <Preview project={project} autoPlay />
            <div className="row between" style={{marginTop: 12}}>
              <span className="small">
                {style?.name ?? project.styleId} ·{' '}
                <span dir="ltr">
                  {project.format.width}×{project.format.height}
                </span>
              </span>
              <span className="small">{totalSeconds(project).toFixed(1)}s</span>
            </div>
            <p className="small" style={{marginTop: 8}}>
              المعاينة دي نفس الكومبوننت اللي بيتعمل بيه الرندر، فالفيديو النهائي بيطلع زيها.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
};
