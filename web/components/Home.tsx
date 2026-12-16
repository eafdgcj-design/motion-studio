import React from 'react';
import type {Project} from '../../src/schema/project';
import {createProject, totalSeconds} from '../../src/schema/project';
import {styleName} from '../lib/focusStyles';
import {Preview} from './Preview';
import {previewStyle} from '../lib/stylePreview';
import {Badge, Button} from './ui';

const heroProject: Project = createProject({
  id: 'project-hero',
  name: 'عرض تجريبي',
  styleId: 'typo',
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
      items: ['تكتب الفكرة', 'تختار الشكل', 'تستلم الفيديو'],
      bigNumber: '',
    },
  ],
});

type Props = {
  projects: Project[];
  onNew: () => void;
  onOpen: (id: string) => void;
  onProjects: () => void;
  onStyles: () => void;
};

const HOW = [
  {
    title: 'اكتب الفكرة وارفع صورك',
    text: 'جملة واحدة عن منتجك أو عرضك، وصور المنتج أو اللوجو لو عندك — الذكاء الاصطناعي بيقراها ويبني عليها.',
  },
  {
    title: 'راجع الستوري بورد',
    text: '٣ سيناريوهات بستوري بورد كامل: كل مشهد له شكل وحركة حسب معناه. عدّل أي عنوان أو سطر تعليق والمعاينة تتحدث لحظيًا.',
  },
  {
    title: 'الصوت والتصدير',
    text: 'موسيقى ومؤثرات متزامنة وتعليق صوتي بالمصري، وبعدين حمّل MP4 جاهز للنشر من موبايلك على طول.',
  },
];

export const Home: React.FC<Props> = ({projects, onNew, onOpen, onProjects, onStyles}) => {
  const recent = projects.slice(0, 4);
  return (
    <div className="stack" style={{gap: 34}}>
      <section className="home-hero">
        <div className="stack" style={{gap: 18, alignItems: 'flex-start'}}>
          <Badge tone="ready">موشن جرافيك بالذكاء الاصطناعي</Badge>
          <h1>
            فكرتك تبقى <span className="hl">فيديو موشن</span> في دقايق
          </h1>
          <p className="lead">
            اكتب الفكرة أو ارفع صور منتجك، وموشنا يبني الستوري بورد والحركة والموسيقى والتعليق بالمصري — وتستلم فيديو
            جاهز للريلز والتيك توك من غير ما تفتح برنامج مونتاج.
          </p>
          <Button variant="primary" className="hero" onClick={onNew}>
            ابدأ فيديو جديد
          </Button>
          <div className="hero-points">
            <Badge tone="off">٣ ستايلات إعلانية</Badge>
            <Badge tone="off">تعليق صوتي بالمصري</Badge>
            <Badge tone="off">صورك جوه الفيديو</Badge>
            <Badge tone="off">بيتحفظ على جهازك</Badge>
          </div>
        </div>
        <div className="home-hero-visual">
          <Preview project={heroProject} controls={false} autoPlay initialFrame={10} />
        </div>
      </section>

      <section>
        <div className="row between wrap" style={{marginBottom: 14}}>
          <h2>بيشتغل إزاي؟</h2>
          <Button variant="ghost" small onClick={onStyles}>
            شوف الستايلات ‹
          </Button>
        </div>
        <div className="how-grid">
          {HOW.map((item, index) => (
            <div key={item.title} className="how-card">
              <div className="how-num">{index + 1}</div>
              <strong style={{display: 'block', marginBottom: 6}}>{item.title}</strong>
              <p className="small">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="row between" style={{marginBottom: 14}}>
          <h2>مشاريعي</h2>
          {projects.length > 4 ? (
            <Button variant="ghost" small onClick={onProjects}>
              شوف الكل ({projects.length}) ‹
            </Button>
          ) : null}
        </div>
        {recent.length === 0 ? (
          <div className="empty">
            لسه مفيش مشاريع. دوس «ابدأ فيديو جديد» ونعمل أول واحد مع بعض.
          </div>
        ) : (
          <div className="stack" style={{gap: 10}}>
            {recent.map((project) => (
              <button className="project-row as-button" key={project.id} onClick={() => onOpen(project.id)} type="button">
                <div className="thumb" style={previewStyle(project.styleId)} aria-hidden="true" />
                <div style={{flex: 1, minWidth: 0}}>
                  <div style={{fontWeight: 800}}>{project.name}</div>
                  <div className="small">
                    {styleName(project.styleId)} · {(project.storyboard?.beats.length ?? project.scenes.length)} مشاهد ·{' '}
                    {totalSeconds(project).toFixed(1)} ثانية
                  </div>
                </div>
                <span className="row-arrow" aria-hidden="true">
                  ‹
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
