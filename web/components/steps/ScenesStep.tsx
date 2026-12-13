import React from 'react';
import type {Project, Scene, SceneType} from '../../../src/schema/project';
import {SCENE_TYPE_META, SCENE_TYPES, newScene, sceneSeconds} from '../../../src/schema/project';
import {fileToDataUrl} from '../../lib/image';
import {Badge, Button, Card, Field, SectionTitle} from '../ui';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
};

const SceneEditor: React.FC<{
  scene: Scene;
  index: number;
  total: number;
  onChange: (patch: Partial<Scene>) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}> = ({scene, index, total, onChange, onMove, onDelete}) => (
  <div className="scene-card">
    <div className="scene-head">
      <span className="scene-index">{index + 1}</span>
      <strong>{SCENE_TYPE_META[scene.type].name}</strong>
      <span className="small">{SCENE_TYPE_META[scene.type].hint}</span>
      <div className="spacer" />
      <Button variant="ghost" small onClick={() => onMove(-1)} disabled={index === 0} title="لتحت">
        ↓
      </Button>
      <Button variant="ghost" small onClick={() => onMove(1)} disabled={index === total - 1} title="لفوق">
        ↑
      </Button>
      <Button variant="ghost" small onClick={onDelete} title="احذف">
        ✕
      </Button>
    </div>
    <div className="scene-fields">
      <Field label="العنوان">
        <input className="input" value={scene.title} onChange={(event) => onChange({title: event.target.value})} />
      </Field>
      <Field label="السطر التحتي">
        <input
          className="input"
          value={scene.subtitle}
          onChange={(event) => onChange({subtitle: event.target.value})}
        />
      </Field>
      {scene.type === 'image' ? (
        <div className="full">
          <Field label="الصورة" hint="ارفع صورة من جهازك (بتتصغر تلقائيًا) أو حط رابط صورة">
            <div className="row" style={{gap: 8}}>
              <input
                className="input"
                dir="ltr"
                placeholder="https://…"
                value={scene.imageUrl?.startsWith('data:') ? '' : scene.imageUrl ?? ''}
                onChange={(event) => onChange({imageUrl: event.target.value})}
                style={{flex: 1, minWidth: 160}}
              />
              <label className="btn secondary small" style={{cursor: 'pointer', margin: 0}}>
                ارفع صورة
                <input
                  type="file"
                  accept="image/*"
                  style={{display: 'none'}}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    void fileToDataUrl(file).then((dataUrl) => onChange({imageUrl: dataUrl}));
                    event.target.value = '';
                  }}
                />
              </label>
            </div>
          </Field>
          {scene.imageUrl ? (
            <div style={{marginTop: 10, display: 'flex', gap: 10, alignItems: 'center'}}>
              <img
                src={scene.imageUrl}
                alt="معاينة"
                style={{width: 74, height: 98, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--line)'}}
              />
              <span className="small">{scene.imageUrl.startsWith('data:') ? 'صورة مرفوعة ومضمنة في المشروع' : 'صورة من رابط'}</span>
              <Button variant="ghost" small onClick={() => onChange({imageUrl: ''})}>
                شيل
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
      {scene.type === 'stat' ? (
        <Field label="الرقم الكبير">
          <input
            className="input"
            value={scene.bigNumber}
            onChange={(event) => onChange({bigNumber: event.target.value})}
          />
        </Field>
      ) : null}
      {scene.type === 'feature' || scene.type === 'bullets' ? (
        <Field label="النقاط" hint="كل نقطة في سطر" className="full">
          <textarea
            className="textarea"
            value={scene.items.join('\n')}
            onChange={(event) => onChange({items: event.target.value.split('\n')})}
          />
        </Field>
      ) : null}
      <Field label="المدة بالثواني">
        <input
          className="input"
          type="number"
          min={0.5}
          max={20}
          step={0.5}
          value={scene.seconds}
          onChange={(event) => onChange({seconds: Number(event.target.value)})}
        />
      </Field>
    </div>
  </div>
);

export const ScenesStep: React.FC<Props> = ({project, update}) => {
  const patchScene = (id: string, patch: Partial<Scene>): void =>
    update((current) => ({
      ...current,
      scenes: current.scenes.map((scene) => (scene.id === id ? {...scene, ...patch} : scene)),
    }));

  const move = (index: number, direction: -1 | 1): void =>
    update((current) => {
      const scenes = [...current.scenes];
      const target = index + direction;
      if (target < 0 || target >= scenes.length) return current;
      const [item] = scenes.splice(index, 1);
      scenes.splice(target, 0, item);
      return {...current, scenes};
    });

  const remove = (id: string): void =>
    update((current) => ({...current, scenes: current.scenes.filter((scene) => scene.id !== id)}));

  const add = (type: SceneType): void =>
    update((current) => ({...current, scenes: [...current.scenes, newScene(type)]}));

  const duration = project.scenes.reduce((sum, scene) => sum + sceneSeconds(scene), 0);

  return (
    <div className="stack">
      <Card>
        <SectionTitle
          title="المشاهد"
          subtitle="بيانات المشاهد هنا منفصلة عن كود التصميم، فالتعديل مش بيلمس الكود."
          badge={<Badge tone="ready">{duration.toFixed(1)} ثانية</Badge>}
        />
        {project.scenes.length === 0 ? (
          <div className="empty">مفيش مشاهد. ضيف مشهد من تحت.</div>
        ) : (
          <div className="stack">
            {project.scenes.map((scene, index) => (
              <SceneEditor
                key={scene.id}
                scene={scene}
                index={index}
                total={project.scenes.length}
                onChange={(patch) => patchScene(scene.id, patch)}
                onMove={(direction) => move(index, direction)}
                onDelete={() => remove(scene.id)}
              />
            ))}
          </div>
        )}
        <div className="row" style={{marginTop: 16}}>
          <span className="small">ضيف مشهد:</span>
          {SCENE_TYPES.map((type) => (
            <Button key={type} variant="secondary" small onClick={() => add(type)}>
              + {SCENE_TYPE_META[type].name}
            </Button>
          ))}
        </div>
      </Card>

      <div className="row between">
        <span className="small">
          إجمالي المدة {duration.toFixed(1)} ثانية · {Math.round(duration * project.format.fps)} إطار
        </span>
        <span className="small">كمّل من زرار «الخطوة الجاية» تحت.</span>
      </div>
    </div>
  );
};
