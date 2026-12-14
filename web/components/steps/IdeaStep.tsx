import React, {useState} from 'react';
import type {Project, Scene, Script} from '../../../src/schema/project';
import {scenesFromScript} from '../../../src/schema/project';
import {SCRIPT_KIND_LABEL, generateScripts} from '../../lib/generator';
import {generateWithGemini, isGeminiConfigured} from '../../lib/geminiClient';
import {Button, Card, SectionTitle} from '../ui';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
  apiKey: string;
  onOpenSettings: () => void;
  onNext: () => void;
};

const TARGETS = [15, 30, 45] as const;

/** يظبط عدد المشاهد ومدة كل مشهد على المدة اللي المستخدم اختارها. */
const shapeToTarget = (scenes: Scene[], targetSeconds: number): Scene[] => {
  if (scenes.length === 0) return scenes;
  const wanted = Math.max(3, Math.min(6, Math.round(targetSeconds / 4.5)));
  const picked = scenes.slice(0, Math.min(wanted, scenes.length));
  const per = Math.round(Math.max(3, Math.min(6, targetSeconds / picked.length)) * 2) / 2;
  return picked.map((scene) => ({...scene, seconds: per}));
};

export const IdeaStep: React.FC<Props> = ({project, update, apiKey, onOpenSettings, onNext}) => {
  const [idea, setIdea] = useState(project.idea);
  const [target, setTarget] = useState<number>(project.targetSeconds ?? 30);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [source, setSource] = useState<'demo' | 'gemini' | null>(null);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const run = async (): Promise<void> => {
    setLoading(true);
    setNotice('');
    try {
      if (isGeminiConfigured()) {
        const live = await generateWithGemini(idea);
        if (live.ok) {
          setScripts(live.scripts);
          setSource('gemini');
          setNotice('');
          return;
        }
        const demo = await generateScripts(idea, '');
        setScripts(demo.scripts);
        setSource('demo');
        setNotice('المولّد مش متاح دلوقتي، فدي اقتراحات جاهزة تقدر تعدّلها.');
        return;
      }
      const demo = await generateScripts(idea, '');
      setScripts(demo.scripts);
      setSource('demo');
      setNotice('');
    } finally {
      setLoading(false);
      update((current) => ({...current, idea}));
    }
  };

  const choose = (script: Script): void => {
    update((current) => ({
      ...current,
      idea,
      targetSeconds: target,
      script,
      scriptSource: source ?? 'demo',
      scenes: shapeToTarget(scenesFromScript(script), target),
    }));
    onNext();
  };

  return (
    <div className="stack">
      <Card>
        <SectionTitle title="فكرة الفيديو" subtitle="اكتب فكرتك في جملة، واختار المدة اللي محتاجها." />
        <textarea
          className="textarea"
          value={idea}
          placeholder="مثال: إعلان لسكن طلابي في دمنهور قريب من الجامعة"
          onChange={(event) => setIdea(event.target.value)}
        />
        <div className="row" style={{marginTop: 14, gap: 8, flexWrap: 'wrap'}}>
          <span className="small">المدة المستهدفة:</span>
          {TARGETS.map((value) => (
            <Button
              key={value}
              variant={target === value ? 'primary' : 'secondary'}
              small
              onClick={() => setTarget(value)}
            >
              {value} ثانية
            </Button>
          ))}
        </div>
        <div className="row" style={{marginTop: 16}}>
          <Button variant="primary" onClick={() => void run()} disabled={loading || idea.trim().length < 3}>
            {loading ? 'بيجهّز…' : 'اقترح ٣ سيناريوهات'}
          </Button>
        </div>
        {notice ? (
          <div className={`notice ${source === 'gemini' ? 'info' : 'demo'}`} style={{marginTop: 14}}>
            {notice}
          </div>
        ) : null}
      </Card>

      {scripts.length > 0 ? (
        <Card>
          <SectionTitle title="اختار سيناريو" subtitle="دوس على السيناريو اللي يعجبك ونكمّل." />
          <div className="stack" style={{gap: 12}}>
            {scripts.map((script) => {
              const selected = project.script?.title === script.title && project.script?.kind === script.kind;
              return (
                <button
                  key={`${script.kind}-${script.title}`}
                  type="button"
                  className={`script-row ${selected ? 'selected' : ''}`}
                  onClick={() => choose(script)}
                >
                  <div style={{flex: 1, minWidth: 0}}>
                    <div className="row between" style={{gap: 10}}>
                      <strong>{script.title}</strong>
                      <span className="small">{SCRIPT_KIND_LABEL[script.kind]}</span>
                    </div>
                    <p className="small script-logline">{script.logline}</p>
                    <div className="small">{script.beats.length} مشاهد</div>
                  </div>
                  <span className="row-arrow">‹</span>
                </button>
              );
            })}
          </div>
        </Card>
      ) : null}

      {project.script ? (
        <Card className="flat">
          <div className="row between">
            <div>
              <div style={{fontWeight: 700}}>السيناريو الحالي: {project.script.title}</div>
              <p className="small" style={{marginTop: 6}}>
                {project.scenes.length} مشاهد
              </p>
            </div>
            <Button variant="secondary" small onClick={onNext}>
              كمّل
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
};
