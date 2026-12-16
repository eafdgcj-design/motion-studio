import React, {useState} from 'react';
import type {Project, Scene, SceneType} from '../../../src/schema/project';
import {SCENE_TYPE_META, createId} from '../../../src/schema/project';
import type {HookKind, Storyboard, StoryboardBeat, TransitionKind, VisualType} from '../../../src/schema/storyboard';
import {
  defaultsForVisual,
  retimeStoryboard,
  storyboardFromScript,
  transitionPoolForStyle,
} from '../../../src/schema/storyboard';
import {HOOK_LABELS, IMAGE_VISUALS, TRANSITION_LABELS, TRANSITION_OPTIONS, VISUAL_LABELS, VISUAL_OPTIONS} from '../../lib/visuals';
import {fileToDataUrl} from '../../lib/image';
import {Button, Card, Field, SectionTitle} from '../ui';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
  /** قفزة بالمعاينة لبداية البيت/المشهد اللي اتفتح. */
  onSeek: (frame: number) => void;
};

const BIG_VALUE_VISUALS: ReadonlySet<VisualType> = new Set(['stat-counter', 'offer', 'chart-bars', 'countdown']);
const ITEM_VISUALS: ReadonlySet<VisualType> = new Set([
  'checklist',
  'card-stack',
  'comparison',
  'chart-bars',
  'stars',
]);

const sceneTypeForVisual = (visual: VisualType): SceneType => {
  switch (visual) {
    case 'cta':
      return 'cta';
    case 'stat-counter':
    case 'offer':
    case 'countdown':
      return 'stat';
    case 'checklist':
    case 'card-stack':
    case 'comparison':
    case 'chart-bars':
      return 'feature';
    case 'photo':
    case 'logo':
    case 'spotlight':
    case 'phone':
    case 'slider':
    case 'stars':
      return 'image';
    default:
      return 'title';
  }
};

/**
 * المشاهد الكلاسيكية بتفضل متزامنة مع البيتز: هي نسخة الاحتياط
 * للرندر الكلاسيكي وعدّادات القوائم، فأي تعديل هنا ينعكس عليها.
 */
const scenesFromBeats = (board: Storyboard, images: string[]): Scene[] =>
  board.beats.map((beat) => ({
    id: `scene-${beat.id}`,
    type: sceneTypeForVisual(beat.visual),
    seconds: Math.max(0.5, beat.seconds || 3),
    title: beat.headline,
    subtitle: beat.subline,
    items: beat.items.map((item) => item.label),
    bigNumber: beat.bigValue,
    imageUrl: beat.imageIndex !== undefined ? (images[beat.imageIndex] ?? '') : '',
  }));

/**
 * محرر نقاط بسطر لكل نقطة. المسودة محلية عشان سطر فاضي جديد
 * ميتفلترش وانت بتكتب، والالتزام للمشروع بيحصل بالنقاط النضيفة.
 */
const ItemsEditor: React.FC<{labels: string[]; onCommit: (labels: string[]) => void}> = ({labels, onCommit}) => {
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? labels.join('\n');
  return (
    <textarea
      className="textarea short"
      value={value}
      onChange={(event) => {
        setDraft(event.target.value);
        onCommit(
          event.target.value
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .slice(0, 4),
        );
      }}
      onBlur={() => setDraft(null)}
    />
  );
};

/**
 * خطوة ٢ — الستوري بورد: كل بيت كارت قابل للتعديل (العنوان على
 * الشاشة، سطر التعليق، نوع الفيجوال، الصورة)، والمعاينة فوق
 * بتتحدث مع كل حرف. المشاريع الكلاسيكية بتتعدل كمشاهد، وتقدر
 * تتحول للمحرك الديناميكي بضغطة.
 */
export const StoryboardStep: React.FC<Props> = ({project, update, onSeek}) => {
  const [openId, setOpenId] = useState<string | null>(null);
  const board = project.engine === 'dynamic' ? project.storyboard : null;
  const images = project.images ?? [];
  const fps = project.format.fps || 30;

  const applyBoard = (next: Storyboard, retime = false): void => {
    const finalBoard = retime ? retimeStoryboard(next, project.targetSeconds) : next;
    update((current) => ({
      ...current,
      engine: 'dynamic',
      storyboard: finalBoard,
      script: current.script ? {...current.script, storyboard: finalBoard} : current.script,
      scenes: scenesFromBeats(finalBoard, current.images ?? []),
    }));
  };

  const patchBeat = (id: string, patch: Partial<StoryboardBeat>, retime = false): void => {
    if (!board) return;
    applyBoard(
      {...board, beats: board.beats.map((beat) => (beat.id === id ? {...beat, ...patch} : beat))},
      retime,
    );
  };

  const moveBeat = (index: number, direction: -1 | 1): void => {
    if (!board) return;
    const target = index + direction;
    if (target < 0 || target >= board.beats.length) return;
    const beats = [...board.beats];
    [beats[index], beats[target]] = [beats[target], beats[index]];
    applyBoard({...board, beats});
  };

  const removeBeat = (id: string): void => {
    if (!board || board.beats.length <= 2) return;
    applyBoard({ ...board, beats: board.beats.filter((beat) => beat.id !== id) }, true);
    if (openId === id) setOpenId(null);
  };

  const addBeat = (): void => {
    if (!board || board.beats.length >= 8) return;
    const beat: StoryboardBeat = {
      id: createId('beat'),
      purpose: 'مشهد جديد',
      spoken: 'اكتب سطر التعليق هنا',
      headline: 'عنوان جديد',
      subline: '',
      visual: 'hero-word',
      items: [],
      bigValue: '',
      emphasis: '',
      ...defaultsForVisual('hero-word'),
      transition: transitionPoolForStyle(project.styleId)[0],
      weight: 1,
      seconds: 3,
    };
    // البيت الجديد قبل الدعوة الأخيرة عشان الختام يفضل دعوة.
    const beats = [...board.beats.slice(0, -1), beat, board.beats[board.beats.length - 1]];
    applyBoard({...board, beats}, true);
    setOpenId(beat.id);
  };

  const convertToDynamic = (): void => {
    const script = project.script ?? {
      kind: 'commercial' as const,
      title: project.name,
      logline: project.idea,
      beats: project.scenes.map((scene) => ({
        type: scene.type,
        title: scene.title,
        subtitle: scene.subtitle,
        items: scene.items,
        bigNumber: scene.bigNumber,
      })),
    };
    const next = storyboardFromScript(script, project.targetSeconds, project.styleId);
    applyBoard(next);
  };

  const patchScene = (id: string, patch: Partial<Scene>): void =>
    update((current) => ({
      ...current,
      scenes: current.scenes.map((scene) => (scene.id === id ? {...scene, ...patch} : scene)),
    }));

  if (!board) {
    // مسار كلاسيكي: مشروع قديم أو سيناريو من غير ستوري بورد.
    let cursor = 0;
    return (
      <div className="stack">
        <Card>
          <SectionTitle
            title="المشاهد"
            subtitle="المشروع ده شغال بالقوالب الكلاسيكية. عدّل نصوص المشاهد وصورها، أو حوّله للمحرك الديناميكي عشان الحركة تتبني من السيناريو نفسه."
          />
          <Button variant="primary" onClick={convertToDynamic}>
            حوّل لستوري بورد ديناميكي
          </Button>
          <div className="stack" style={{gap: 8, marginTop: 18}}>
            {project.scenes.map((scene, index) => {
              const startFrame = Math.round(cursor * fps);
              cursor += scene.seconds;
              const open = openId === scene.id;
              return (
                <div key={scene.id} className={`beat-card ${open ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="beat-head"
                    aria-expanded={open}
                    onClick={() => {
                      setOpenId(open ? null : scene.id);
                      if (!open) onSeek(startFrame + 12);
                    }}
                  >
                    <span className="beat-index">{index + 1}</span>
                    <span style={{flex: 1, minWidth: 0}}>
                      <span className="beat-title">{scene.title || SCENE_TYPE_META[scene.type].name}</span>
                      <span className="beat-sub" style={{display: 'block'}}>
                        {SCENE_TYPE_META[scene.type].name} · {scene.seconds.toFixed(1)} ثانية
                      </span>
                    </span>
                    {scene.imageUrl ? <img src={scene.imageUrl} alt="" className="beat-thumb" /> : null}
                    <span className="chevron" aria-hidden="true">
                      {open ? '▲' : '▼'}
                    </span>
                  </button>
                  {open ? (
                    <div className="beat-fields">
                      <Field label="النص على الشاشة">
                        <input
                          className="input"
                          value={scene.title}
                          onChange={(event) => patchScene(scene.id, {title: event.target.value})}
                        />
                      </Field>
                      <Field label="سطر تحتيه">
                        <input
                          className="input"
                          value={scene.subtitle}
                          onChange={(event) => patchScene(scene.id, {subtitle: event.target.value})}
                        />
                      </Field>
                      {scene.items.length > 0 || scene.type === 'feature' || scene.type === 'bullets' ? (
                        <Field label="النقاط (سطر لكل نقطة)">
                          <ItemsEditor
                            labels={scene.items}
                            onCommit={(items) => patchScene(scene.id, {items})}
                          />
                        </Field>
                      ) : null}
                      <div className="row wrap">
                        <label className="btn secondary small" style={{cursor: 'pointer'}}>
                          {scene.imageUrl ? 'بدّل الصورة' : 'ارفع صورة للمشهد'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            style={{display: 'none'}}
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) void fileToDataUrl(file).then((dataUrl) => patchScene(scene.id, {imageUrl: dataUrl}));
                              event.target.value = '';
                            }}
                          />
                        </label>
                        {scene.imageUrl ? (
                          <Button variant="ghost" small onClick={() => patchScene(scene.id, {imageUrl: ''})}>
                            شيل الصورة
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    );
  }

  let cursor = 0;
  const total = board.beats.reduce((sum, beat) => sum + (beat.seconds || 0), 0);
  return (
    <div className="stack">
      <Card>
        <SectionTitle
          title={board.title || 'الستوري بورد'}
          subtitle={`${board.beats.length} مشاهد · ${total.toFixed(1)} ثانية. دوس على أي مشهد تعدّل عنوانه وتعليقه وشكله — المعاينة فوق بتتحدث لحظيًا.`}
        />
        <div className="stack" style={{gap: 8}}>
          {board.beats.map((beat, index) => {
            const startFrame = Math.round(cursor * fps);
            cursor += beat.seconds || 0;
            const open = openId === beat.id;
            const beatImage = beat.imageIndex !== undefined ? images[beat.imageIndex] : undefined;
            // اختيارات الانتقال من مجموعة نمط المشروع، والقيمة الحالية
            // بتفضل ظاهرة حتى لو بره المجموعة (اختيار قديم/يدوي).
            const transitionPool = transitionPoolForStyle(project.styleId);
            const transitionOptions = TRANSITION_OPTIONS.filter(
              (option) => transitionPool.includes(option.id) || option.id === beat.transition,
            );
            return (
              <div key={beat.id} className={`beat-card ${open ? 'open' : ''}`}>
                <button
                  type="button"
                  className="beat-head"
                  aria-expanded={open}
                  onClick={() => {
                    setOpenId(open ? null : beat.id);
                    if (!open) onSeek(startFrame + 12);
                  }}
                >
                  <span className="beat-index">{index + 1}</span>
                  <span style={{flex: 1, minWidth: 0}}>
                    <span className="beat-title">{beat.headline}</span>
                    <span className="beat-sub" style={{display: 'block'}}>
                      {VISUAL_LABELS[beat.visual].name}
                      {beat.purpose ? ` · ${beat.purpose}` : ''} · {(beat.seconds || 0).toFixed(1)} ث
                    </span>
                  </span>
                  {beatImage ? <img src={beatImage} alt="" className="beat-thumb" /> : null}
                  <span className="chevron" aria-hidden="true">
                    {open ? '▲' : '▼'}
                  </span>
                </button>

                {open ? (
                  <div className="beat-fields">
                    {index === 0 ? (
                      <>
                        <Field
                          label="نص الهوك (أول ثانيتين)"
                          hint="ده اللي بيظهر كبير من أول فريم عشان يوقف الإصبع. خليه أقصر وأقوى حاجة في الفيديو."
                        >
                          <input
                            className="input"
                            value={beat.hookText ?? beat.headline}
                            maxLength={60}
                            onChange={(event) =>
                              patchBeat(beat.id, {hookText: event.target.value, headline: event.target.value})
                            }
                          />
                        </Field>
                        <Field label="نوع الهوك" hint={HOOK_LABELS[beat.hookKind ?? 'question'].hint}>
                          <select
                            className="select"
                            value={beat.hookKind ?? 'question'}
                            onChange={(event) => patchBeat(beat.id, {hookKind: event.target.value as HookKind})}
                          >
                            {(Object.keys(HOOK_LABELS) as HookKind[]).map((kind) => (
                              <option key={kind} value={kind}>
                                {HOOK_LABELS[kind].name}
                              </option>
                            ))}
                          </select>
                        </Field>
                      </>
                    ) : null}
                    <Field label="العنوان على الشاشة" hint="قصير وواضح — ده اللي العين بتقراه الأول.">
                      <input
                        className="input"
                        value={beat.headline}
                        maxLength={60}
                        onChange={(event) => patchBeat(beat.id, {headline: event.target.value})}
                      />
                    </Field>
                    <Field label="سطر تحتيه (اختياري)">
                      <input
                        className="input"
                        value={beat.subline}
                        maxLength={80}
                        onChange={(event) => patchBeat(beat.id, {subline: event.target.value})}
                      />
                    </Field>
                    <Field
                      label="سطر التعليق الصوتي"
                      hint="ده اللي هيتقال بالمصري بالظبط. مدة المشهد بتتظبط على طوله تلقائيًا."
                    >
                      <textarea
                        className="textarea short"
                        value={beat.spoken}
                        maxLength={240}
                        onChange={(event) => patchBeat(beat.id, {spoken: event.target.value}, true)}
                      />
                    </Field>

                    {BIG_VALUE_VISUALS.has(beat.visual) || beat.bigValue ? (
                      <Field label="الرقم الكبير">
                        <input
                          className="input"
                          value={beat.bigValue}
                          maxLength={16}
                          placeholder="مثال: ٢٥٪ أو +120"
                          onChange={(event) => patchBeat(beat.id, {bigValue: event.target.value})}
                        />
                      </Field>
                    ) : null}

                    {ITEM_VISUALS.has(beat.visual) || beat.items.length > 0 ? (
                      <Field label="النقاط (سطر لكل نقطة، لحد ٤)">
                        <ItemsEditor
                          labels={beat.items.map((item) => item.label)}
                          onCommit={(labels) =>
                            patchBeat(beat.id, {
                              items: labels.map((label, itemIndex) => ({
                                ...beat.items[itemIndex],
                                label,
                              })),
                            })
                          }
                        />
                      </Field>
                    ) : null}

                    <Field label="شكل المشهد" hint={VISUAL_LABELS[beat.visual].hint}>
                      <div className="visual-grid" role="radiogroup" aria-label="شكل المشهد">
                        {VISUAL_OPTIONS.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            role="radio"
                            aria-checked={beat.visual === option.id}
                            className={`visual-chip ${beat.visual === option.id ? 'selected' : ''}`}
                            onClick={() =>
                              patchBeat(beat.id, {visual: option.id, ...defaultsForVisual(option.id)})
                            }
                          >
                            {option.name}
                          </button>
                        ))}
                      </div>
                    </Field>

                    <Field
                      label="انتقال دخول المشهد"
                      hint={
                        index === 0
                          ? 'ده المشهد الافتتاحي، فبيفتح الفيديو على طول من غير انتقال دخول.'
                          : TRANSITION_LABELS[beat.transition].hint
                      }
                    >
                      <select
                        className="select"
                        value={index === 0 ? 'none' : beat.transition}
                        disabled={index === 0}
                        onChange={(event) =>
                          patchBeat(beat.id, {transition: event.target.value as TransitionKind})
                        }
                      >
                        {index === 0 ? (
                          <option value="none">{TRANSITION_LABELS.none.name}</option>
                        ) : (
                          transitionOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name}
                            </option>
                          ))
                        )}
                      </select>
                    </Field>

                    {images.length > 0 ? (
                      <Field
                        label="صورة المشهد"
                        hint={
                          IMAGE_VISUALS.has(beat.visual)
                            ? 'الشكل ده بيستخدم صورة — اختار أي واحدة، أو سيبها للتوزيع التلقائي.'
                            : 'تقدر تربط صورة بالمشهد ده، وهتظهر مع شكله الحالي.'
                        }
                      >
                        <div className="image-pick">
                          <button
                            type="button"
                            className={`no-image ${beat.imageIndex === undefined ? 'selected' : ''}`}
                            aria-pressed={beat.imageIndex === undefined}
                            onClick={() => patchBeat(beat.id, {imageIndex: undefined})}
                          >
                            تلقائي / من غير صورة
                          </button>
                          {images.map((image, imageIndex) => (
                            <button
                              key={imageIndex}
                              type="button"
                              className={beat.imageIndex === imageIndex ? 'selected' : ''}
                              aria-pressed={beat.imageIndex === imageIndex}
                              aria-label={`استخدم الصورة ${imageIndex + 1}`}
                              onClick={() => patchBeat(beat.id, {imageIndex})}
                            >
                              <img src={image} alt="" />
                            </button>
                          ))}
                        </div>
                      </Field>
                    ) : null}

                    <div className="row wrap" style={{borderTop: '1px solid var(--line-soft)', paddingTop: 14}}>
                      <Button variant="ghost" small disabled={index === 0} onClick={() => moveBeat(index, -1)}>
                        ↑ قدّم
                      </Button>
                      <Button
                        variant="ghost"
                        small
                        disabled={index === board.beats.length - 1}
                        onClick={() => moveBeat(index, 1)}
                      >
                        ↓ أخّر
                      </Button>
                      <div className="spacer" />
                      <Button variant="danger" small disabled={board.beats.length <= 2} onClick={() => removeBeat(beat.id)}>
                        احذف المشهد
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {board.beats.length < 8 ? (
          <Button variant="secondary" block style={{marginTop: 14}} onClick={addBeat}>
            + أضف مشهد
          </Button>
        ) : null}
      </Card>
    </div>
  );
};
