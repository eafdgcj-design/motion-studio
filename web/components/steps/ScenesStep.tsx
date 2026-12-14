import React, {useState} from 'react';
import type {Project, Scene, SceneType} from '../../../src/schema/project';
import {SCENE_TYPE_META, SCENE_TYPES, newScene, sceneSeconds} from '../../../src/schema/project';
import {fileToDataUrl} from '../../lib/image';
import {Button, Card, SectionTitle} from '../ui';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
};

const SceneRow: React.FC<{
  scene: Scene;
  index: number;
  total: number;
  open: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<Scene>) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}> = ({scene, index, total, open, onToggle, onChange, onMove, onDelete}) => (
  <div className={`scene-card ${open ? 'open' : ''}`}>
    <button type="button" className="scene-head" onClick={onToggle}>
      <span className="scene-index">{index + 1}</span>
      <span className="scene-title">{scene.title || SCENE_TYPE_META[scene.type].name}</span>
      <span className="small">{sceneSeconds(scene).toFixed(1)} ث</span>
      <div className="spacer" />
      <span className="chevron">{open ? '▲' : '▼'}</span>
    </button>

    {open ? (
      <div className="scene-fields">
        <label className="field full">
          <span>النص الرئيسي</span>
          <input className="input" value={scene.title} onChange={(event) => onChange({title: event.target.value})} />
        </label>
        <label className="field full">
          <span>النص الفرعي</span>
          <input
            className="input"
            value={scene.subtitle}
            onChange={(event) => onChange({subtitle: event.target.value})}
          />
        </label>

        {scene.type === 'stat' ? (
          <label className="field">
            <span>الرقم الكبير</span>
            <input
              className="input"
              value={scene.bigNumber}
              onChange={(event) => onChange({bigNumber: event.target.value})}
            />
          </label>
        ) : null}

        {scene.type === 'feature' || scene.type === 'bullets' ? (
          <label className="field full">
            <span>النقاط (كل نقطة في سطر)</span>
            <textarea
              className="textarea"
              value={scene.items.join('\n')}
              onChange={(event) => onChange({items: event.target.value.split('\n')})}
            />
          </label>
        ) : null}

        <label className="field">
          <span>المدة بالثواني</span>
          <input
            className="input"
            type="number"
            min={0.5}
            max={20}
            step={0.5}
            value={scene.seconds}
            onChange={(event) => onChange({seconds: Number(event.target.value)})}
          />
        </label>

        <div className="field">
          <span>صورة (اختياري)</span>
          <div className="row" style={{gap: 8, flexWrap: 'wrap'}}>
            <label className="btn secondary small" style={{cursor: 'pointer', margin: 0}}>
              {scene.imageUrl ? 'بدّل الصورة' : 'ارفع صورة'}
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
            {scene.imageUrl ? (
              <>
                <img src={scene.imageUrl} alt="معاينة" className="scene-thumb" />
                <Button variant="ghost" small onClick={() => onChange({imageUrl: ''})}>
                  شيل
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <div className="scene-actions full">
          <Button variant="ghost" small onClick={() => onMove(-1)} disabled={index === 0}>
            ↑ فوق
          </Button>
          <Button variant="ghost" small onClick={() => onMove(1)} disabled={index === total - 1}>
            ↓ تحت
          </Button>
          <div className="spacer" />
          <Button variant="ghost" small onClick={onDelete}>
            احذف المشهد
          </Button>
        </div>
      </div>
    ) : null}
  </div>
);

export const ScenesStep: React.FC<Props> = ({project, update}) => {
  const [openId, setOpenId] = useState<string | null>(project.scenes[0]?.id ?? null);
  const [adding, setAdding] = useState(false);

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

  const add = (type: SceneType): void => {
    const scene = newScene(type);
    update((current) => ({...current, scenes: [...current.scenes, scene]}));
    setOpenId(scene.id);
    setAdding(false);
  };

  const duration = project.scenes.reduce((sum, scene) => sum + sceneSeconds(scene), 0);

  return (
    <div className="stack">
      <Card>
        <SectionTitle title="المشاهد" subtitle={`${project.scenes.length} مشاهد · ${duration.toFixed(1)} ثانية`} />
        {project.scenes.length === 0 ? (
          <div className="empty">مفيش مشاهد لسه. ضيف أول مشهد.</div>
        ) : (
          <div className="stack" style={{gap: 10}}>
            {project.scenes.map((scene, index) => (
              <SceneRow
                key={scene.id}
                scene={scene}
                index={index}
                total={project.scenes.length}
                open={openId === scene.id}
                onToggle={() => setOpenId(openId === scene.id ? null : scene.id)}
                onChange={(patch) => patchScene(scene.id, patch)}
                onMove={(direction) => move(index, direction)}
                onDelete={() => remove(scene.id)}
              />
            ))}
          </div>
        )}

        <div style={{marginTop: 14}}>
          {adding ? (
            <div className="row" style={{gap: 8, flexWrap: 'wrap'}}>
              {SCENE_TYPES.filter((type) => type !== 'image').map((type) => (
                <Button key={type} variant="secondary" small onClick={() => add(type)}>
                  {SCENE_TYPE_META[type].name}
                </Button>
              ))}
              <Button variant="ghost" small onClick={() => setAdding(false)}>
                إلغاء
              </Button>
            </div>
          ) : (
            <Button variant="primary" onClick={() => setAdding(true)}>
              + إضافة مشهد
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
};
