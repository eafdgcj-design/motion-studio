import React, {useState} from 'react';
import type {Project, Script} from '../../../src/schema/project';
import {scenesFromScript} from '../../../src/schema/project';
import {SCRIPT_KIND_LABEL, generateScripts} from '../../lib/generator';
import {generateWithGemini, isGeminiConfigured} from '../../lib/geminiClient';
import {Badge, Button, Card, Field, SectionTitle} from '../ui';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
  apiKey: string;
  onOpenSettings: () => void;
  onNext: () => void;
};

export const IdeaStep: React.FC<Props> = ({project, update, apiKey, onOpenSettings, onNext}) => {
  const [idea, setIdea] = useState(project.idea);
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
          setNotice(`اتولّد بـ Gemini (${live.model}).`);
          return;
        }
        const demo = await generateScripts(idea, '');
        setScripts(demo.scripts);
        setSource('demo');
        setNotice(`Gemini مش متاح دلوقتي (${live.code}): ${live.message} دي اقتراحات الوضع التجريبي.`);
        return;
      }
      const demo = await generateScripts(idea, '');
      setScripts(demo.scripts);
      setSource('demo');
      setNotice(demo.notice);
    } finally {
      setLoading(false);
      update((current) => ({...current, idea}));
    }
  };

  const choose = (script: Script): void => {
    update((current) => ({
      ...current,
      idea,
      script,
      scriptSource: source ?? 'demo',
      scenes: scenesFromScript(script),
    }));
    onNext();
  };

  return (
    <div className="stack">
      <Card>
        <SectionTitle
          title="فكرة الفيديو"
          subtitle="اكتب الفكرة بجملة واحدة واضحة. بعدين اختار سيناريو من الاقتراحات."
          badge={
            isGeminiConfigured() ? (
              <Badge tone="ready">Gemini حقيقي</Badge>
            ) : (
              <Badge tone="demo">وضع تجريبي</Badge>
            )
          }
        />
        <Field label="الفكرة" hint="مثال: إعلان لسكن طلابي في دمنهور قريب من الجامعة">
          <textarea
            className="textarea"
            value={idea}
            placeholder="اكتب فكرتك هنا…"
            onChange={(event) => setIdea(event.target.value)}
          />
        </Field>
        <div className="row" style={{marginTop: 14}}>
          <Button variant="primary" onClick={() => void run()} disabled={loading || idea.trim().length < 3}>
            {loading ? 'بيشتغل…' : 'اقترح ٣ سيناريوهات'}
          </Button>
          {isGeminiConfigured() ? null : (
            <span className="small">
              التوليد الحقيقي بيتظبط من إعدادات الخادم — المفتاح مش بيتكتب في الموقع.
            </span>
          )}
        </div>
        {notice ? (
          <div className={`notice ${source === 'gemini' ? 'info' : 'demo'}`} style={{marginTop: 14}}>
            {notice}
          </div>
        ) : null}
      </Card>

      {scripts.length > 0 ? (
        <Card>
          <SectionTitle
            title="اختار سيناريو"
            subtitle="كل اختيار بيبني مشاهد جديدة تقدر تعدّلها في الخطوة الجاية."
          />
          <div className="grid three">
            {scripts.map((script) => (
              <button
                key={`${script.kind}-${script.title}`}
                type="button"
                className={`script-card ${
                  project.script?.title === script.title && project.script?.kind === script.kind ? 'selected' : ''
                }`}
                onClick={() => choose(script)}
              >
                <div className="row between">
                  <strong>{script.title}</strong>
                  <Badge tone="soon">{SCRIPT_KIND_LABEL[script.kind]}</Badge>
                </div>
                <p className="small" style={{marginTop: 8}}>
                  {script.logline}
                </p>
                <ul>
                  {script.beats.map((beat, index) => (
                    <li key={`${beat.title}-${index}`}>{beat.title}</li>
                  ))}
                </ul>
              </button>
            ))}
          </div>
        </Card>
      ) : null}

      {project.script ? (
        <Card className="flat">
          <div className="row between">
            <div>
              <div style={{fontWeight: 700}}>السيناريو الحالي: {project.script.title}</div>
              <p className="small" style={{marginTop: 6}}>
                {project.scenes.length} مشاهد · المصدر:{' '}
                {project.scriptSource === 'gemini' ? 'Gemini' : 'قوالب الوضع التجريبي'}
              </p>
            </div>
            <Button variant="secondary" small onClick={onNext}>
              كمّل للمشاهد
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
};
