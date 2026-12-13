import React, {useRef} from 'react';
import type {Project} from '../../src/schema/project';
import {STYLE_META, totalSeconds} from '../../src/schema/project';
import {downloadJson, projectFileName} from '../lib/download';
import {Button, Card, SectionTitle} from './ui';

type Props = {
  projects: Project[];
  onNew: () => void;
  onOpen: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onImport: (file: File) => void;
};

export const ProjectsPage: React.FC<Props> = ({projects, onNew, onOpen, onDuplicate, onDelete, onImport}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="stack">
      <Card>
        <SectionTitle
          title="المشاريع"
          subtitle="كل المشاريع محفوظة في المتصفح على الجهاز ده. نزّل أي مشروع كملف لو عايز تحتفظ بيه بره."
        />
        <div className="row">
          <Button variant="primary" onClick={onNew}>
            فيديو جديد
          </Button>
          <Button variant="secondary" onClick={() => inputRef.current?.click()}>
            استورد ملف مشروع
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            style={{display: 'none'}}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onImport(file);
              event.target.value = '';
            }}
          />
        </div>
      </Card>

      {projects.length === 0 ? (
        <div className="empty">مفيش مشاريع محفوظة.</div>
      ) : (
        <div className="stack">
          {projects.map((project) => {
            const style = STYLE_META.find((item) => item.id === project.styleId);
            return (
              <div className="project-row" key={project.id}>
                <div
                  className="thumb"
                  style={{
                    background: `linear-gradient(160deg, ${style?.swatch.accent ?? '#2ee6c5'}, ${
                      style?.swatch.bg ?? '#05070f'
                    } 70%)`,
                  }}
                />
                <div style={{flex: 1, minWidth: 180}}>
                  <div style={{fontWeight: 700}}>{project.name}</div>
                  <div className="small">
                    {style?.name ?? project.styleId} · {project.scenes.length} مشاهد ·{' '}
                    {totalSeconds(project).toFixed(1)} ثانية · {new Date(project.updatedAt).toLocaleString('ar-EG')}
                  </div>
                </div>
                <div className="row" style={{gap: 6}}>
                  <Button variant="primary" small onClick={() => onOpen(project.id)}>
                    افتح
                  </Button>
                  <Button variant="secondary" small onClick={() => onDuplicate(project.id)}>
                    نسخة
                  </Button>
                  <Button
                    variant="secondary"
                    small
                    onClick={() => downloadJson(projectFileName(project.name, project.id), project)}
                  >
                    نزّل
                  </Button>
                  <Button variant="danger" small onClick={() => onDelete(project.id)}>
                    احذف
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
