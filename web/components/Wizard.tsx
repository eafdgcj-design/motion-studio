import React, {useEffect} from 'react';
import type {Project} from '../../src/schema/project';
import {MUTQIN_STYLES, STYLE_META, totalSeconds} from '../../src/schema/project';
import {Preview} from './Preview';
import {Button, Card} from './ui';
import {IdeaStep} from './steps/IdeaStep';
import {PreviewAndEditStep} from './steps/PreviewAndEditStep';
import {ExportStep} from './steps/ExportStep';

const STEPS = [{title: 'الفكرة'}, {title: 'المعاينة'}, {title: 'التصدير'}];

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
  const style =
    MUTQIN_STYLES.find((item) => item.id === project.styleId) ?? STYLE_META.find((item) => item.id === project.styleId);
  useEffect(() => { window.scrollTo({top: 0, behavior: 'instant' as ScrollBehavior}); }, [step]);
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
          style={{maxWidth: 260}}
          value={project.name}
          onChange={(event) => update((current) => ({...current, name: event.target.value}))}
          aria-label="اسم المشروع"
        />
        <div className="spacer" />
      </div>

      <div className="steps">
        {STEPS.map((item, index) => (
          <button
            key={item.title}
            type="button"
            className={`step-pill ${index === step ? 'active' : ''} ${index < step ? 'done' : ''}`}
            onClick={() => setStep(index)}
          >
            <span className="num">{index + 1}</span>
            {item.title}
          </button>
        ))}
      </div>

      <div className={`wizard-body ${step === 1 ? 'single' : ''}`}>
        <div>
          {step === 0 ? (
            <IdeaStep project={project} update={update} apiKey={apiKey} onOpenSettings={onOpenSettings} onNext={next} />
          ) : null}
          {step === 1 ? <PreviewAndEditStep project={project} update={update} onNext={next} /> : null}
          {step === 2 ? <ExportStep project={project} update={update} /> : null}

          <div className="row between" style={{marginTop: 22}}>
            <Button variant="secondary" onClick={prev} disabled={step === 0}>
              الخطوة السابقة
            </Button>
{step < STEPS.length - 1 && !(step === 0 && !project.script) ? (
              <Button variant="primary" onClick={next}>الخطوة الجاية</Button>
            ) : <span className="small">{step === 0 ? 'أنشئ الفيديو الأول عشان تكمّل' : 'دي آخر خطوة — حمّل الفيديو من فوق'}</span>}
          </div>
        </div>

{step !== 1 ? (<aside className="preview-panel">
          <Card style={{padding: 14}}>
            <Preview project={project} autoPlay />
            <div className="row between" style={{marginTop: 10}}>
              <span className="small">{style?.name ?? project.styleId}</span>
              <span className="small">{(project.script ? totalSeconds(project) : project.targetSeconds ?? totalSeconds(project)).toFixed(1)} ث</span>
            </div>
          </Card>
        </aside>) : null}
      </div>
    </div>
  );
};
