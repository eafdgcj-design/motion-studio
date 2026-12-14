import React from 'react';
import type {Project} from '../../src/schema/project';
import {STYLE_META, createProject, totalSeconds} from '../../src/schema/project';
import {Preview} from './Preview';
import {isGeminiConfigured} from '../lib/geminiClient';
import {Badge, Button, Card} from './ui';

const heroProject: Project = createProject({
  id: 'project-hero',
  name: 'عرض تجريبي',
  styleId: 'kinetic',
  scenes: [
    {
      id: 'hero-1',
      type: 'title',
      seconds: 3,
      title: 'من فكرة لفيديو',
      subtitle: 'من غير برامج مونتاج',
      items: [],
      bigNumber: '',
    },
    {
      id: 'hero-2',
      type: 'feature',
      seconds: 3,
      title: 'إيه اللي بيحصل؟',
      subtitle: '',
      items: ['تكتب الفكرة', 'تختار النمط', 'تستلم MP4'],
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

export const Home: React.FC<Props> = ({projects, onNew, onOpen, onProjects, onSettings}) => {
  const recent = projects.slice(0, 3);
  return (
    <div className="stack" style={{gap: 34}}>
      <section className="hero">
        <div>
          <div className="row" style={{gap: 8, marginBottom: 16}}>
            <Badge tone="ready">محرك الرندر شغال</Badge>
            {isGeminiConfigured() ? (
              <Badge tone="ready">مولّد السيناريو: Gemini</Badge>
            ) : (
              <Badge tone="demo">مولّد السيناريو: وضع تجريبي</Badge>
            )}
          </div>
          <h1>من فكرة مكتوبة… لفيديو موشن جاهز للنشر</h1>
          <p className="lead" style={{marginTop: 18, maxWidth: 560}}>
            تكتب فكرتك بالعربي، تختار النمط البصري، تعدّل المشاهد، وتطلع فيديو MP4 حقيقي من محرك Remotion. كل حاجة
            بتتحفظ على جهازك.
          </p>
          <div className="hero-actions">
            <Button variant="primary" onClick={onNew}>
              ابدأ فيديو جديد
            </Button>
            <Button variant="secondary" onClick={onProjects}>
              المشاريع ({projects.length})
            </Button>
            <Button variant="ghost" onClick={onSettings}>
              الإعدادات
            </Button>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-phone">
            <Preview project={heroProject} controls={false} autoPlay initialFrame={10} />
          </div>
        </div>
      </section>

      <section className="grid three">
        {[
          {icon: '١', title: 'سيناريو ومشاهد', text: 'المولّد يقترح ٣ سيناريوهات، وكل سيناريو بيتحول لمشاهد قابلة للتعديل.'},
          {icon: '٢', title: '٣ أنماط بصرية حقيقية', text: 'حركي، حديث، سينمائي — كل نمط كود Remotion شغال، مش صورة.'},
          {icon: '٣', title: 'رندر MP4', text: 'نزّل بيانات المشروع وشغّل أمر واحد يطلع فيديو 1080×1920.'},
        ].map((item) => (
          <Card key={item.title} className="flat feature-card">
            <div className="feature-icon">{item.icon}</div>
            <h3>{item.title}</h3>
            <p className="small">{item.text}</p>
          </Card>
        ))}
      </section>

      <section>
        <Card>
          <div className="row between" style={{marginBottom: 6}}>
            <h2>حالة النسخة الحالية</h2>
            <span className="small">تحديث صادق، مش وعود</span>
          </div>
          <div className="status-list">
            <div className="status-row">
              <span className="label">محرك الرندر (Remotion) + قالب جاهز</span>
              <Badge tone="ready">شغال</Badge>
            </div>
            <div className="status-row">
              <span className="label">معاينة مباشرة في المتصفح</span>
              <Badge tone="ready">شغال</Badge>
            </div>
            <div className="status-row">
              <span className="label">مولّد السيناريوهات (٣ اقتراحات)</span>
              {isGeminiConfigured() ? <Badge tone="ready">Gemini</Badge> : <Badge tone="demo">وضع تجريبي</Badge>}
            </div>
            <div className="status-row">
              <span className="label">توليد سيناريو بـ Gemini</span>
              <Badge tone="soon">محتاج مفتاح</Badge>
            </div>
            <div className="status-row">
              <span className="label">التعليق الصوتي</span>
              <Badge tone="off">مش متصل</Badge>
            </div>
            <div className="status-row">
              <span className="label">رندر على السيرفر بزرار واحد</span>
              <Badge tone="off">لسه مش موجود</Badge>
            </div>
          </div>
          <p className="small" style={{marginTop: 14}}>
            الرندر بيتم على جهازك بأمر واحد من الـTerminal. الموقع بيبني المشروع وبيصدّر بياناته، ومش بيقدر يطلع MP4
            من المتصفح لوحده.
          </p>
        </Card>
      </section>

      <section>
        <div className="row between" style={{marginBottom: 14}}>
          <h2>آخر المشاريع</h2>
          {projects.length > 0 ? (
            <Button variant="ghost" onClick={onProjects} small>
              شوف الكل
            </Button>
          ) : null}
        </div>
        {recent.length === 0 ? (
          <div className="empty">لسه مفيش مشاريع. اضغط «ابدأ فيديو جديد» وتعالى نعمل أول واحد.</div>
        ) : (
          <div className="stack">
            {recent.map((project) => {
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
                  <div style={{flex: 1, minWidth: 160}}>
                    <div style={{fontWeight: 700}}>{project.name}</div>
                    <div className="small">
                      {style?.name ?? project.styleId} · {project.scenes.length} مشاهد ·{' '}
                      {totalSeconds(project).toFixed(1)} ثانية
                    </div>
                  </div>
                  <Button variant="secondary" small onClick={() => onOpen(project.id)}>
                    افتح
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
