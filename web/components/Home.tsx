import React from 'react';
import type {Project} from '../../src/schema/project';
import {MUTQIN_STYLES, STYLE_META, createProject, totalSeconds} from '../../src/schema/project';
import {Preview} from './Preview';
import {Button} from './ui';

const heroProject: Project = createProject({
  id: 'project-hero',
  name: 'عرض تجريبي',
  styleId: 'kinetic',
  scenes: [
    {
      id: 'hero-1',
      type: 'title',
      seconds: 4.5,
      title: 'من فكرة لفيديو',
      subtitle: 'من غير برامج مونتاج',
      items: [],
      bigNumber: '',
    },
    {
      id: 'hero-2',
      type: 'feature',
      seconds: 4.5,
      title: 'إيه اللي بيحصل؟',
      subtitle: '',
      items: ['تكتب الفكرة', 'تختار النمط', 'تستلم الفيديو'],
      bigNumber: '',
    },
  ],
});

type Props = {
  projects: Project[];
  onNew: () => void;
  onOpen: (id: string) => void;
  onProjects: () => void;
  onSettings: () => void;
};

const styleName = (id: string): string =>
  MUTQIN_STYLES.find((style) => style.id === id)?.name ?? STYLE_META.find((style) => style.id === id)?.name ?? id;

const styleAccent = (id: string): string =>
  MUTQIN_STYLES.find((style) => style.id === id)?.swatch.accent ??
  STYLE_META.find((style) => style.id === id)?.swatch.accent ??
  '#2ee6c5';

export const Home: React.FC<Props> = ({projects, onNew, onOpen, onProjects, onSettings}) => {
  const recent = projects.slice(0, 4);
  return (
    <div className="stack" style={{gap: 30}}>
      <section className="home-hero">
        <div className="home-hero-copy">
          <h1>اعمل فيديو موشن من فكرة مكتوبة</h1>
          <p className="lead">اكتب فكرتك، اختار الشكل، وسيبنا نطلع الفيديو.</p>
          <Button variant="primary" className="btn-hero" onClick={onNew}>
            ابدأ فيديو جديد
          </Button>
        </div>
        <div className="hero-phone home-hero-visual">
          <Preview project={heroProject} controls={false} autoPlay initialFrame={10} />
        </div>
      </section>

      <section>
        <div className="row between" style={{marginBottom: 12}}>
          <h2>مشاريعي</h2>
          <div className="row" style={{gap: 8}}>
            {projects.length > 3 ? (
              <Button variant="ghost" small onClick={onProjects}>
                شوف الكل ({projects.length})
              </Button>
            ) : null}
            <Button variant="ghost" small onClick={onSettings}>
              الإعدادات
            </Button>
          </div>
        </div>
        {recent.length === 0 ? (
          <div className="empty">لسه مفيش مشاريع. اضغط «ابدأ فيديو جديد» ونعمل أول واحد.</div>
        ) : (
          <div className="stack">
            {recent.map((project) => (
              <button className="project-row as-button" key={project.id} onClick={() => onOpen(project.id)} type="button">
                <div
                  className="thumb"
                  style={{background: `linear-gradient(160deg, ${styleAccent(project.styleId)}, #05070f 72%)`}}
                />
                <div style={{flex: 1, minWidth: 0, textAlign: 'right'}}>
                  <div style={{fontWeight: 700}}>{project.name}</div>
                  <div className="small">
                    {styleName(project.styleId)} · {project.scenes.length} مشاهد · {totalSeconds(project).toFixed(1)} ثانية
                  </div>
                </div>
                <span className="row-arrow">‹</span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
