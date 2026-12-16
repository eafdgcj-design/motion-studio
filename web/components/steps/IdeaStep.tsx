import React, {useRef, useState} from 'react';
import type {Project, Scene, Script} from '../../../src/schema/project';
import {fitScriptToStyle, scenesFromFittedScript} from '../../../src/schema/styleStructure';
import {FOCUS_STYLES, isFocusStyle, styleName} from '../../lib/focusStyles';
import {MAX_PROJECT_IMAGES, dataUrlToInlineImage, fileToDataUrl} from '../../lib/image';
import {SCRIPT_KIND_LABEL, generateScripts} from '../../lib/generator';
import {generateWithGemini, isGeminiConfigured} from '../../lib/geminiClient';
import {Button, Card, Chip, Field, GenerationProgress, SectionTitle} from '../ui';
import {StyleMiniPreview} from '../StyleMiniPreview';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
  onNext: () => void;
};

const TARGETS = [15, 30, 45] as const;
const SIZES = [
  {label: '9:16', hint: 'ريلز وتيك توك', value: {width: 1080, height: 1920, fps: 30}},
  {label: '1:1', hint: 'مربع', value: {width: 1080, height: 1080, fps: 30}},
  {label: '16:9', hint: 'يوتيوب', value: {width: 1920, height: 1080, fps: 30}},
];
const EXAMPLES = [
  'إعلان لسكن طلابي قريب من الجامعة، أول شهر بخصم',
  'إطلاق تطبيق توصيل أكل في مدينتي، توصيل في ٣٠ دقيقة',
  'عرض كافيه جديد: قهوة مختصة وخصم ٢٥٪ أول أسبوع',
];

/**
 * خطوة ١ — الفكرة والصور: تكتب الفكرة (أو ترفع صور منتجك)، تختار
 * اللغة البصرية والمقاس والمدة، والمولّد يبني ٣ سيناريوهات بستوري
 * بورد كامل. اختيار سيناريو بيودّيك لخطوة الستوري بورد على طول.
 */
export const IdeaStep: React.FC<Props> = ({project, update, onNext}) => {
  const [idea, setIdea] = useState(project.idea);
  const [target, setTarget] = useState<number>(project.targetSeconds ?? 30);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [source, setSource] = useState<'demo' | 'gemini' | null>(null);
  const [failure, setFailure] = useState('');
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<string[]>(() => (project.images ?? []).slice(0, MAX_PROJECT_IMAGES));
  const [imageError, setImageError] = useState('');
  const [processingImages, setProcessingImages] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const legacyStyle = !isFocusStyle(project.styleId);
  const canGenerate = !loading && !processingImages && (idea.trim().length >= 3 || images.length > 0);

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
      const inlineImages = images
        .map((image) => dataUrlToInlineImage(image))
        .filter((image): image is NonNullable<typeof image> => image !== null);
      if (images.length > 0 && inlineImages.length !== images.length) {
        setFailure('في صورة مش مقروءة. شيلها من تحت وارفعها تاني.');
        return;
      }
      // لو المستخدم رفع صور وكتب فكرة قصيرة، الصور نفسها هي الفكرة.
      const effectiveIdea =
        idea.trim().length >= 3 ? idea : 'اعمل فيديو عن المنتج أو البراند اللي ظاهر في الصور المرفوعة.';
      const live = await generateWithGemini({
        idea: effectiveIdea,
        styleId: project.styleId,
        durationSeconds: target,
        aspect,
        language: 'ar',
        images: inlineImages,
        signal: controller.signal,
      });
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
      if (controller.signal.aborted) {
        setFailure('اتلغى التوليد. تقدر تعدّل الفكرة وتجرّب تاني.');
        return;
      }
      setScripts([]);
      setSource(null);
      setFailure(`(${live.code}) ${live.message}`);
    } finally {
      abortRef.current = null;
      setLoading(false);
      update((current) => ({...current, idea, targetSeconds: target, images: [...images]}));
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
    const next = [...scenes];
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
      // الصور بتفضل في المشروع عشان بيتز الستوري بورد (imageIndex)
      // والمعاينة والتصدير يلاقوها، والكلاسيكي بياخدها على المشاهد تحت.
      images: [...images],
      scenes: withImages(scenesFromFittedScript(fitted, project.styleId, target)),
    }));
    if (advance) onNext();
  };

  const choose = (script: Script): void => applyScript(script, source ?? 'demo', true);

  const syncImages = (next: string[]): void => {
    setImages(next);
    update((current) => ({...current, images: [...next]}));
  };

  const addImages = async (files: File[]): Promise<void> => {
    const picked = files.slice(0, MAX_PROJECT_IMAGES - images.length);
    if (picked.length === 0) return;
    setProcessingImages(true);
    setImageError('');
    try {
      const results = await Promise.allSettled(picked.map((file) => fileToDataUrl(file)));
      const urls = results
        .filter((result): result is PromiseFulfilledResult<string> => result.status === 'fulfilled')
        .map((result) => result.value);
      if (urls.length > 0) syncImages([...images, ...urls].slice(0, MAX_PROJECT_IMAGES));
      const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
      if (failed) {
        setImageError(failed.reason instanceof Error ? failed.reason.message : 'في صورة مقدرناش نقراها. جرّب صورة تانية.');
      }
    } finally {
      setProcessingImages(false);
    }
  };

  return (
    <div className="stack">
      <Card>
        <SectionTitle
          title="إيه فكرة الفيديو؟"
          subtitle="اكتبها بجملة أو اتنين زي ما هتقولها لصاحبك — المنتج، الميزة، والعرض لو فيه. وارفع صور منتجك لو عندك، الذكاء الاصطناعي هيقراها ويبني عليها."
        />

        <textarea
          className="textarea"
          value={idea}
          placeholder="مثال: سكن طلابي في دمنهور قريب من الجامعة، غرف مفروشة وأول شهر بخصم ٢٠٪"
          aria-label="فكرة الفيديو"
          onChange={(event) => setIdea(event.target.value)}
        />
        {idea.trim().length < 3 ? (
          <div className="chip-group" style={{marginTop: 10}}>
            {EXAMPLES.map((example) => (
              <Chip key={example} selected={false} onClick={() => setIdea(example)}>
                {example}
              </Chip>
            ))}
          </div>
        ) : null}

        <div style={{marginTop: 20}}>
          <Field
            label={`صور منتجك أو اللوجو (اختياري — لحد ${MAX_PROJECT_IMAGES})`}
            hint="الذكاء الاصطناعي بيقرأ الصور نفسها: المنتج والألوان والنصوص اللي فيها، والصور بتظهر جوه الفيديو."
          >
            <div className="image-strip">
              {images.map((image, index) => (
                <div key={`${image.slice(0, 24)}-${index}`} className="image-thumb-wrap">
                  <img src={image} alt={`صورة مرفوعة ${index + 1}`} className="scene-thumb" />
                  <span className="thumb-index">{index + 1}</span>
                  <button
                    type="button"
                    aria-label={`شيل الصورة ${index + 1}`}
                    className="thumb-remove"
                    onClick={() => syncImages(images.filter((_, i) => i !== index))}
                  >
                    ×
                  </button>
                </div>
              ))}
              {images.length < MAX_PROJECT_IMAGES ? (
                <label className={`upload-tile ${processingImages ? 'busy' : ''}`}>
                  <span className="plus" aria-hidden="true">
                    {processingImages ? '…' : '+'}
                  </span>
                  {processingImages ? 'بنجهّز' : 'أضف صور'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={processingImages}
                    style={{display: 'none'}}
                    onChange={(event) => {
                      void addImages(Array.from(event.target.files ?? []));
                      event.target.value = '';
                    }}
                  />
                </label>
              ) : null}
            </div>
          </Field>
          {imageError ? (
            <p className="small" role="alert" style={{color: 'var(--danger)', marginTop: 8}}>
              {imageError}
            </p>
          ) : null}
        </div>
      </Card>

      <Card>
        <SectionTitle title="الشكل والمقاس والمدة" subtitle="٣ لغات بصرية مركّزة للإعلانات — الحركة بتتبني من سيناريوك، والشكل ده لونها وإحساسها." />

        {legacyStyle ? (
          <div className="notice" style={{marginBottom: 14}}>
            <span className="small" style={{color: 'var(--text)'}}>
              المشروع ده على ستايل قديم «{styleName(project.styleId)}» ولسه شغال زي ما هو. اختار واحد من التلاتة لو
              عايز الشكل الجديد، أو كمّل بيه عادي.
            </span>
          </div>
        ) : null}

        <div className="style-grid" role="radiogroup" aria-label="اللغة البصرية">
          {FOCUS_STYLES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={project.styleId === item.id}
              className={`style-tile ${project.styleId === item.id ? 'selected' : ''}`}
              onClick={() => update((current) => ({...current, styleId: item.id}))}
            >
              <StyleMiniPreview styleId={item.id} name={item.name} />
              <strong>{item.name}</strong>
              <span className="small">{item.tagline}</span>
            </button>
          ))}
        </div>

        <div className="row wrap" style={{marginTop: 18, gap: 18}}>
          <div>
            <div className="field-label" style={{marginBottom: 8}}>
              المقاس
            </div>
            <div className="chip-group">
              {SIZES.map((size) => {
                const selected = project.format.width === size.value.width && project.format.height === size.value.height;
                return (
                  <Chip key={size.label} selected={selected} onClick={() => update((current) => ({...current, format: size.value}))}>
                    <span dir="ltr">{size.label}</span> · {size.hint}
                  </Chip>
                );
              })}
            </div>
          </div>
          <div>
            <div className="field-label" style={{marginBottom: 8}}>
              المدة
            </div>
            <div className="chip-group">
              {TARGETS.map((value) => (
                <Chip
                  key={value}
                  selected={target === value}
                  onClick={() => {
                    setTarget(value);
                    update((current) => ({...current, targetSeconds: value}));
                  }}
                >
                  {value} ثانية
                </Chip>
              ))}
            </div>
          </div>
        </div>

        <div style={{marginTop: 22}}>
          <Button variant="primary" block loading={loading} disabled={!canGenerate} onClick={() => void run()}>
            {loading ? 'بنبني الستوري بورد…' : project.script ? 'ولّد سيناريوهات جديدة' : 'أنشئ الفيديو بالذكاء الاصطناعي'}
          </Button>
          {idea.trim().length < 3 && images.length === 0 ? (
            <p className="small" style={{marginTop: 8, textAlign: 'center'}}>
              اكتب فكرتك فوق أو ارفع صور منتجك، والزر هيتفعّل.
            </p>
          ) : idea.trim().length < 3 ? (
            <p className="small" style={{marginTop: 8, textAlign: 'center'}}>
              تمام، هنبني الفيديو من الصور. سطر واحد عن هدفك يخلي النتيجة أدق.
            </p>
          ) : null}
        </div>

        {loading ? (
          <div style={{marginTop: 16}}>
            <GenerationProgress
              label="بنجهّز ٣ سيناريوهات بستوري بورد كامل…"
              expected="عادةً من ١٠ لـ٣٠ ثانية"
              onCancel={() => abortRef.current?.abort()}
            />
          </div>
        ) : null}

        {failure ? (
          <div className="notice demo" style={{marginTop: 16}} role="alert">
            <div style={{fontWeight: 800, marginBottom: 10}}>مقدرناش نجيب سيناريوهات دلوقتي. جرّب تاني بعد شوية.</div>
            <div className="row wrap">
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
            subtitle={
              source === 'gemini'
                ? '٣ اتجاهات مختلفة لنفس الفكرة — دوس على اللي يعجبك وتكمّل تعديله في الستوري بورد.'
                : 'مثال جاهز — عدّله بعد الاختيار.'
            }
          />
          <div className="stack" style={{gap: 10}}>
            {scripts.map((script) => {
              const selected = project.script?.title === script.title && project.script?.kind === script.kind;
              const beats = script.storyboard?.beats.length ?? script.beats.length;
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
                      <span className="badge ready">{SCRIPT_KIND_LABEL[script.kind]}</span>
                    </div>
                    <p className="small script-logline">{script.logline}</p>
                    <div className="small" style={{marginTop: 4}}>
                      {beats} مشاهد · {target} ثانية
                    </div>
                  </div>
                  <span className="row-arrow" aria-hidden="true">
                    ‹
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
      ) : project.script ? (
        <Card className="flat">
          <div className="row between wrap">
            <div>
              <div style={{fontWeight: 800}}>السيناريو الحالي: {project.script.title}</div>
              <p className="small" style={{marginTop: 4}}>
                {(project.storyboard?.beats.length ?? project.scenes.length)} مشاهد جاهزة — كمّل من زر «الستوري بورد»
                تحت، أو ولّد اتجاهات جديدة.
              </p>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
};
