import React, {useState} from 'react';
import type {Project, Scene} from '../../../src/schema/project';
import {SCENE_TYPE_META, sceneSeconds} from '../../../src/schema/project';
import {fileToDataUrl} from '../../lib/image';
import {Preview} from '../Preview';
import {Button, Card, SectionTitle} from '../ui';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
  onNext: () => void;
};

/** معاينة وتعديل خفيف: المشغل فوق، وتحته المشاهد مغلقة بالعنوان بس. */
export const PreviewAndEditStep: React.FC<Props> = ({project, update}) => {
  const [openId, setOpenId] = useState<string | null>(null);

  const patchScene = (id: string, patch: Partial<Scene>): void =>
    update((current) => ({
      ...current,
      scenes: current.scenes.map((scene) => (scene.id === id ? {...scene, ...patch} : scene)),
    }));

  return (
    <div className="stack">
      <Card style={{padding: 12}}>
        <Preview project={project} autoPlay />
        <div className="row between" style={{marginTop: 10, gap: 8}}>
          <span className="small">
            {project.scenes.length} مشاهد · {sceneSeconds(project.scenes[0] ?? {seconds: 0} as Scene).toFixed(0)} ث للمشهد
          </span>
<span className="small">راجع المشاهد، وبعدين دوس «الخطوة الجاية» تحت.</span>
        </div>
      </Card>

      <Card>
        <SectionTitle title="المشاهد" subtitle="دوس على أي مشهد تعدّل نصه أو تبدّل صورته — الباقي جاهز." />
        <div className="stack" style={{gap: 8}}>
          {project.scenes.map((scene, index) => {
            const open = openId === scene.id;
            return (
              <div key={scene.id} className={`scene-card ${open ? 'open' : ''}`}>
                <button
                  type="button"
                  className="scene-head"
                  onClick={() => setOpenId(open ? null : scene.id)}
                >
                  <span className="scene-index">{index + 1}</span>
                  <span className="scene-title">{scene.title || SCENE_TYPE_META[scene.type].name}</span>
                  <div className="spacer" />
                  <span className="chevron">{open ? '▲' : '▼'}</span>
                </button>
                {open ? (
                  <div className="scene-fields">
                    <label className="field full">
                      <span>النص</span>
                      <input
                        className="input"
                        value={scene.title}
                        onChange={(event) => patchScene(scene.id, {title: event.target.value})}
                      />
                    </label>
                    {project.styleId !== 'typo' && project.styleId !== 'kinetic' ? (<div className="row" style={{gap: 8, flexWrap: 'wrap'}}>
                      <label className="btn secondary small" style={{cursor: 'pointer'}}>
                        {scene.imageUrl ? 'بدّل الصورة' : 'ارفع صورة'}
                        <input
                          type="file"
                          accept="image/*"
                          style={{display: 'none'}}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void fileToDataUrl(file).then((dataUrl) => patchScene(scene.id, {imageUrl: dataUrl}));
                          }}
                        />
                      </label>
                      {scene.imageUrl ? (
                        <>
                          <img src={scene.imageUrl} alt="" className="scene-thumb" />
                          <Button variant="ghost" small onClick={() => patchScene(scene.id, {imageUrl: ''})}>
                            شيل الصورة
                          </Button>
                        </>
                      ) : null}
                    </div>) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};
