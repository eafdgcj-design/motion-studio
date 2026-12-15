import React, {useRef, useState} from 'react';
import type {Project, Scene, Script} from '../../../src/schema/project';
import {MUTQIN_STYLES, STYLE_META} from '../../../src/schema/project';
import {fitScriptToStyle, scenesFromFittedScript} from '../../../src/schema/styleStructure';
import {fileToDataUrl} from '../../lib/image';
import {SCRIPT_KIND_LABEL, generateScripts} from '../../lib/generator';
import {generateWithGemini, isGeminiConfigured} from '../../lib/geminiClient';
import {Button, Card, GenerationProgress, SectionTitle} from '../ui';
import {StyleMiniPreview} from '../StyleMiniPreview';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
  apiKey: string;
  onOpenSettings: () => void;
  onNext: () => void;
};

const TARGETS = [15, 30, 45] as const;
const SIZES = [
  {label: '9:16', hint: 'ريلز', value: {width: 1080, height: 1920, fps: 30}},
  {label: '1:1', hint: 'مربع', value: {width: 1080, height: 1080, fps: 30}},
  {label: '16:9', hint: 'يوتيوب', value: {width: 1920, height: 1080, fps: 30}},
];


export const IdeaStep: React.FC<Props> = ({project, update, apiKey, onOpenSettings, onNext}) => {
  const [idea, setIdea] = useState(project.idea);
  const [target, setTarget] = useState<number>(project.targetSeconds ?? 30);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [source, setSource] = useState<'demo' | 'gemini' | null>(null);
  const [failure, setFailure] = useState('');
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  // الاسم المعروض لازم يطابق النمط اللي فعلاً بيتبعت للمولّد، مش أول نمط في القايمة.
  const style = MUTQIN_STYLES.find((item) => item.id === project.styleId) ?? STYLE_META.find((item) => item.id === project.styleId);

  const run = async (): Promise<void> => {
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setFailure('');
    try {
      if (!isGeminiConfigured()) {
        setFailure('المولّد مش متاح في النسخة دي. تقدر تكمل بسيناريو جاهز وتعدّله بنفسك.');
        return;
      }
      const aspect: 'portrait' | 'landscape' | 'square' =
        project.format.width === project.format.height
          ? 'square'
          : project.format.width > project.format.height
            ? 'landscape'
            : 'portrait';
      const live = await generateWithGemini({idea, styleId: project.styleId, durationSeconds: target, aspect, language: 'ar', signal: controller.signal});
      if (live.ok) {
        const fitted = live.scripts.map((script) => fitScriptToStyle(script, project.styleId, target));
        setScripts(fitted);
        setSource('gemini');
        const first = fitted[0];
        if (first) {
          // طبّق الأول للمعاينة بس، وسيب المستخدم يختار بين السيناريوهات.
          applyScript(first, 'gemini', false);
          return;
        }
        setFailure('المولّد رجع من غير سيناريوهات. جرّب تاني.');
        return;
      }
      if (controller.signal.aborted) { setFailure('اتلغى التوليد. تقدر تعدّل الفكرة وتجرّب تاني.'); return; }
      setScripts([]);
      setSource(null);
      setFailure(`(${live.code}) ${live.message}`);
    } finally {
      abortRef.current = null;
      setLoading(false);
      update((current) => ({...current, idea, targetSeconds: target}));
    }
  };

  const useTemplate = async (): Promise<void> => {
    setLoading(true);
    try {
      const demo = await generateScripts(idea, '');
      const fitted = demo.scripts.map((script) => fitScriptToStyle(script, project.styleId, target));
      setScripts(fitted);
      setSource('demo');
      setFailure('');
      const first = fitted[0];
      if (first) applyScript(first, 'demo', false);
    } finally {
      setLoading(false);
    }
  };

  /** بيوزّع صور المستخدم على مشاهد العرض بالترتيب، والباقي يفضل زي ما هو. */
  const withImages = (scenes: Scene[]): Scene[] => {
    if (images.length === 0) return scenes;
    const slots = scenes.map((scene, index) => ({scene, index})).filter(({scene}) => scene.type === 'feature');
    const targets = slots.length > 0 ? slots : scenes.map((scene, index) => ({scene, index})).slice(0, 1);
    let next = [...scenes];
    targets.forEach((slot, order) => {
      const image = images[order % images.length];
      if (image) next[slot.index] = {...next[slot.index], imageUrl: image};
    });
    return next;
  };

  const applyScript = (script: Script, kind: 'demo' | 'gemini', advance = true): void => {
    const fitted = fitScriptToStyle(script, project.styleId, target);
    update((current) => ({
      ...current,
      idea,
      targetSeconds: target,
      script: fitted,
      scriptSource: kind,
      // لو السكربت جاي بستوري بورد إخراج، المعاينة والتصدير بيشتغلوا بالمحرك
      // الديناميكي (حركة من السكربت)؛ من غيره القوالب الكلاسيكية زي ما هي.
      engine: fitted.storyboard ? 'dynamic' : 'classic',
      storyboard: fitted.storyboard ?? null,
      scenes: withImages(scenesFromFittedScript(fitted, project.styleId, target)),
    }));
    if (advance) onNext();
  };

  const choose = (script: Script): void => applyScript(script, source ?? 'demo', true);

  return (
    <div className="stack">
      <Card>
        <SectionTitle title="الفكرة والشكل" subtitle="اختار الشكل والمقاس والمدة، واكتب فكرتك — والمولّد يكتب على روح الشكل." />

        <div className="grid two style-grid">
          {MUTQIN_STYLES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`style-tile ${project.styleId === item.id ? 'selected' : ''}`}
              onClick={() => update((current) => ({...current, styleId: item.id}))}
            >
              <StyleMiniPreview styleId={item.id} name={item.name} />
              <strong>{item.name}</strong>
              <span className="small">{item.tagline}</span>
            </button>
          ))}
        </div>

        <div className="row" style={{marginTop: 16, gap: 8, flexWrap: 'wrap'}}>
          <span className="small">المقاس:</span>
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

        <div className="row" style={{marginTop: 10, gap: 8, flexWrap: 'wrap'}}>
          <span className="small">المدة:</span>
          {TARGETS.map((value) => (
            <Button key={value} variant={target === value ? 'primary' : 'secondary'} small onClick={() => { setTarget(value); update((current) => ({...current, targetSeconds: value})); }}>
              {value} ثانية
            </Button>
          ))}
        </div>

        <textarea
          className="textarea"
          style={{marginTop: 14}}
          value={idea}
          placeholder={`مثال: إعلان لسكن طلابي في دمنهور قريب من الجامعة — بستايل «${style?.name ?? project.styleId}»`}
          onChange={(event) => setIdea(event.target.value)}
        />

        {project.styleId !== 'typo' && project.styleId !== 'kinetic' ? (<div className="stack" style={{marginTop: 16, gap: 8}}>
          <strong style={{fontSize: 14}}>صور مشروعك (اختياري)</strong>
          <span className="small">ارفع لحد ٤ صور أو لقطات شاشة مرة واحدة، وإحنا نوزّعها على مشاهد العرض.</span>
          <div className="row" style={{gap: 8, flexWrap: 'wrap'}}>
            {images.map((image, index) => (
              <div key={`${image.slice(0, 24)}-${index}`} style={{position: 'relative'}}>
                <img src={image} alt="" className="scene-thumb" />
                <button
                  type="button"
                  className="btn ghost small"
                  style={{position: 'absolute', top: -6, left: -6, padding: '2px 6px'}}
                  onClick={() => setImages((current) => current.filter((_, i) => i !== index))}
                >
                  ×
                </button>
              </div>
            ))}
            {images.length < 4 ? (
              <label className="btn secondary small" style={{cursor: 'pointer', display: 'flex', alignItems: 'center'}}>
                + أضف صور
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  style={{display: 'none'}}
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []).slice(0, 4 - images.length);
                    void Promise.all(files.map((file) => fileToDataUrl(file))).then((urls) =>
                      setImages((current) => [...current, ...urls].slice(0, 4)),
                    );
                    event.target.value = '';
                  }}
                />
              </label>
            ) : null}
          </div>
        </div>) : null}

        <div className="row" style={{marginTop: 16, gap: 8, flexWrap: 'wrap'}}>
          <Button variant="primary" onClick={() => void run()} disabled={loading || idea.trim().length < 3}>
            {loading ? 'بيجهّز الفيديو…' : 'أنشئ الفيديو بالذكاء الاصطناعي'}
          </Button>
          <span className="small">الشكل: {style?.name ?? project.styleId}</span>
        </div>
        {idea.trim().length < 3 ? <p className="small" style={{marginTop: 8}}>اكتب فكرتك في الخانة اللي فوق الأول، وبعدين الزر هيتفعّل.</p> : null}
        {loading ? <GenerationProgress label="بنجهّز ٣ سيناريوهات على قالبك…" expected="عادةً من ١٠ لـ٣٠ ثانية" onCancel={() => abortRef.current?.abort()} /> : null}

        {failure ? (
          <div className="notice demo" style={{marginTop: 14}}>
            <div style={{fontWeight: 700, marginBottom: 10}}>
              مقدرناش نجيب سيناريوهات دلوقتي. جرّب تاني بعد شوية.
            </div>
            <div className="row" style={{gap: 8, flexWrap: 'wrap'}}>
              <Button variant="primary" small onClick={() => void run()} disabled={loading}>
                إعادة المحاولة
              </Button>
              <Button variant="secondary" small onClick={() => void useTemplate()} disabled={loading}>
                استخدم مثال جاهز وعدّله
              </Button>
            </div>
            <details className="advanced" style={{marginTop: 12}}>
              <summary>تفاصيل</summary>
              <div className="small" style={{marginTop: 8}}>
                {failure}
              </div>
            </details>
          </div>
        ) : null}
      </Card>

      {scripts.length > 0 ? (
        <Card>
          <SectionTitle
            title="اختار سيناريو"
            subtitle={source === 'gemini' ? 'مكتوب على روح الشكل اللي اخترته.' : 'مثال جاهز — عدّله بعد الاختيار.'}
          />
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
          </div>
        </Card>
      ) : null}
    </div>
  );
};
