import React, {useRef} from 'react';
import type {Project} from '../../src/schema/project';
import {totalSeconds} from '../../src/schema/project';
import {isGeminiConfigured} from '../lib/geminiClient';
import {styleName} from '../lib/focusStyles';
import {downloadJson, projectFileName} from '../lib/download';
import {previewStyle} from '../lib/stylePreview';
import {Badge, Button, Card, SectionTitle} from './ui';

type Props = {
  projects: Project[];
  onNew: () => void;
  onOpen: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onImport: (file: File) => void;
};

/**
 * مشاريعي: كل اللي اتعمل محفوظ في متصفح الجهاز ده. هنا كمان
 * حالة المولّد والبيانات — مفيش صفحة إعدادات منفصلة لأن مفيش
 * حاجة تظبطها: المفتاح على السيرفر، والحفظ محلي تلقائي.
 */
export const ProjectsPage: React.FC<Props> = ({projects, onNew, onOpen, onDuplicate, onDelete, onImport}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="stack">
      <Card>
        <SectionTitle
          title="مشاريعي"
          subtitle="كل مشاريعك محفوظة في متصفح الجهاز ده وبتتحدث لوحدها. نزّل أي مشروع كملف لو عايز نسخة بره المتصفح."
          badge={isGeminiConfigured() ? <Badge tone="ready">المولّد متصل</Badge> : <Badge tone="demo">وضع تجريبي</Badge>}
        />
        <div className="row wrap">
          <Button variant="primary" onClick={onNew}>
            + فيديو جديد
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
        <p className="small" style={{marginTop: 14}}>
          {isGeminiConfigured()
            ? 'توليد السيناريو والتعليق بيتم على السيرفر، والمفتاح مش موجود في المتصفح.'
            : 'المولّد مش متظبط في النسخة دي، فالتوليد بيشتغل بأمثلة جاهزة قابلة للتعديل.'}{' '}
          لو مسحت بيانات المتصفح المشاريع هتتمسح — نزّل الملفات اللي محتاجها.
        </p>
      </Card>

      {projects.length === 0 ? (
        <div className="empty">مفيش مشاريع محفوظة لسه. ابدأ أول فيديو من الزر اللي فوق.</div>
      ) : (
        <div className="stack" style={{gap: 10}}>
          {projects.map((project) => (
            <div className="project-row" key={project.id}>
              <div className="thumb" style={previewStyle(project.styleId)} aria-hidden="true" />
              <div style={{flex: 1, minWidth: 160}}>
                <div style={{fontWeight: 800}}>{project.name}</div>
                <div className="small">
                  {styleName(project.styleId)} · {(project.storyboard?.beats.length ?? project.scenes.length)} مشاهد ·{' '}
                  {totalSeconds(project).toFixed(1)} ثانية · {new Date(project.updatedAt).toLocaleString('ar-EG')}
                </div>
              </div>
              <div className="project-actions">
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
          ))}
        </div>
      )}
    </div>
  );
};
