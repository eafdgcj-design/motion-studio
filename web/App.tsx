import React, {useEffect, useRef, useState} from 'react';
import type {Project} from '../src/schema/project';
import {createProject, validateProject} from '../src/schema/project';
import {BRAND} from './lib/brand';
import {Home} from './components/Home';
import {Wizard} from './components/Wizard';
import {ProjectsPage} from './components/ProjectsPage';
import {StyleGallery} from './components/StyleGallery';
import {LogoMark} from './components/ui';
import {deleteProject, loadProjects, saveProject} from './lib/storage';
import {loadUiFonts} from './lib/uiFonts';
import {maybeAutoRender} from './lib/autorender';
import {audioUrl} from './lib/audioLibrary';

type PageName = 'home' | 'projects' | 'styles';
export type Route = {name: PageName} | {name: 'wizard'; step: number};

/**
 * موشنا | Motionna — هيكل التطبيق: ٣ صفحات (الرئيسية، الستايلات،
 * مشاريعي) ومعالج ٤ خطوات. مفيش صفحة إعدادات: المفتاح على السيرفر
 * والحفظ محلي تلقائي، فحالة المولّد والبيانات عايشة في «مشاريعي».
 * على الموبايل التنقّل سفلي، وداخل المعالج بيحل محله شريط الإجراء.
 */
export const App: React.FC = () => {
  const [route, setRoute] = useState<Route>({name: 'home'});
  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [current, setCurrent] = useState<Project | null>(null);
  const [toast, setToast] = useState<string>('');

  useEffect(() => {
    void loadUiFonts();
    document.title = `${BRAND.full} — من فكرة لفيديو موشن`;
  }, []);

  // روابط الموسيقى/التعليق blob مش بتتحفظ، فبنعيد بناءها من المكتبة أول ما المشروع يفتح.
  useEffect(() => {
    if (!current?.audio) return;
    const {musicId, voiceId, musicUrl, voiceUrl} = current.audio;
    if ((!musicId || musicUrl) && (!voiceId || voiceUrl)) return;
    let cancelled = false;
    void (async () => {
      const [music, voice] = await Promise.all([audioUrl(musicId), audioUrl(voiceId)]);
      if (cancelled) return;
      setCurrent((value) =>
        value && value.id === current.id
          ? {
              ...value,
              audio: {...value.audio!, musicUrl: music ?? value.audio?.musicUrl, voiceUrl: voice ?? value.audio?.voiceUrl},
            }
          : value,
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [current?.id, current?.audio?.musicId, current?.audio?.voiceId]);

  // Automated browser check hook: only runs when ?autorender= is in the URL.
  const autoRenderStarted = useRef(false);
  useEffect(() => {
    if (!current || autoRenderStarted.current) return;
    if (!new URLSearchParams(window.location.search).get('autorender')) return;
    autoRenderStarted.current = true;
    void maybeAutoRender(current);
  }, [current]);

  // Deep link: /?route=styles|projects opens that page (settings القديمة بتروح لمشاريعي).
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('route');
    if (param === 'styles' || param === 'projects') setRoute({name: param});
    else if (param === 'settings') setRoute({name: 'projects'});
  }, []);

  // Share link: /?project=examples/x.json opens that project straight away.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('project');
    if (!param) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(param, {cache: 'no-store'});
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const parsed = validateProject((await response.json()) as unknown);
        if (!parsed.ok) throw new Error(parsed.errors[0]);
        if (cancelled) return;
        const opened = {...parsed.project, id: createProject().id, updatedAt: new Date().toISOString()};
        setProjects(saveProject(opened));
        setCurrent(opened);
        setRoute({name: 'wizard', step: opened.script ? 1 : 0});
        setToast('اتفتح المشروع من اللينك');
      } catch {
        if (!cancelled) setToast('مش قادر أفتح المشروع من اللينك');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const startProject = (): void => {
    const project = createProject({name: 'فيديو جديد'});
    setCurrent(project);
    setProjects(saveProject(project));
    setRoute({name: 'wizard', step: 0});
  };

  const openProject = (id: string): void => {
    const found = projects.find((project) => project.id === id);
    if (!found) return;
    setCurrent(found);
    // مشروع له سيناريو بيفتح على الستوري بورد على طول، مش من الأول.
    setRoute({name: 'wizard', step: found.script ? 1 : 0});
  };

  // الحفظ بيحصل هنا مش جوه update: لو حصل تحديثين ورا بعض في نفس اللحظة،
  // التاني كان بياخد نسخة قديمة من current ويمسح نتيجة الأول (زي السيناريو الجديد).
  useEffect(() => {
    if (current) setProjects(saveProject(current));
  }, [current]);

  const update = (updater: (project: Project) => Project): void => {
    setCurrent((prev) => (prev ? {...updater(prev), updatedAt: new Date().toISOString()} : prev));
  };

  const duplicate = (id: string): void => {
    const found = projects.find((project) => project.id === id);
    if (!found) return;
    const copy = createProject({
      ...found,
      id: createProject().id,
      name: `${found.name} — نسخة`,
      createdAt: new Date().toISOString(),
    });
    setProjects(saveProject(copy));
    setToast('اتعملت نسخة من المشروع');
  };

  const remove = (id: string): void => {
    setProjects(deleteProject(id));
    if (current?.id === id) {
      setCurrent(null);
      setRoute({name: 'projects'});
    }
    setToast('اتمسح المشروع');
  };

  const importProject = (file: File): void => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = validateProject(JSON.parse(String(reader.result)) as unknown);
        if (!parsed.ok) {
          setToast(`الملف مش صالح: ${parsed.errors[0]}`);
          return;
        }
        const imported = {...parsed.project, id: createProject().id, updatedAt: new Date().toISOString()};
        setProjects(saveProject(imported));
        setToast('اتضاف المشروع');
      } catch {
        setToast('الملف مش JSON صالح');
      }
    };
    reader.readAsText(file);
  };

  useEffect(() => {
    window.scrollTo({top: 0, behavior: 'instant' as ScrollBehavior});
  }, [route.name]);
  const navTo = (name: PageName): void => setRoute({name});
  const inWizard = route.name === 'wizard' && current !== null;

  const NAV: Array<{name: PageName; label: string; icon: string}> = [
    {name: 'home', label: 'الرئيسية', icon: '⌂'},
    {name: 'styles', label: 'الستايلات', icon: '▦'},
    {name: 'projects', label: 'مشاريعي', icon: '▤'},
  ];

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => navTo('home')} type="button" aria-label={`${BRAND.full} — الرئيسية`}>
          <LogoMark size={38} />
          <span>
            <span className="brand-name">{BRAND.nameAr}</span>
            <span className="brand-en">{BRAND.nameEn}</span>
          </span>
        </button>
        <nav className="nav" aria-label="التنقل الرئيسي">
          {NAV.map((item) => (
            <button
              key={item.name}
              className={route.name === item.name ? 'active' : ''}
              onClick={() => navTo(item.name)}
              type="button"
            >
              {item.label}
            </button>
          ))}
          <button className="nav-new" onClick={startProject} type="button">
            + فيديو جديد
          </button>
        </nav>
      </header>

      <main className="container">
        {route.name === 'home' ? (
          <Home
            projects={projects}
            onNew={startProject}
            onOpen={openProject}
            onProjects={() => navTo('projects')}
            onStyles={() => navTo('styles')}
          />
        ) : null}

        {inWizard ? (
          <Wizard
            project={current}
            update={update}
            step={route.step}
            setStep={(step) => setRoute({name: 'wizard', step})}
            onExit={() => navTo('projects')}
          />
        ) : null}

        {route.name === 'styles' ? <StyleGallery /> : null}

        {route.name === 'projects' ? (
          <ProjectsPage
            projects={projects}
            onNew={startProject}
            onOpen={openProject}
            onDuplicate={duplicate}
            onDelete={remove}
            onImport={importProject}
          />
        ) : null}
      </main>

      {!inWizard ? (
        <>
          <footer className="footer">
            {BRAND.full} · {BRAND.tagline} · كل حاجة بتتحفظ على جهازك
          </footer>
          <nav className="bottom-nav" aria-label="التنقل الرئيسي">
            <button type="button" className={route.name === 'home' ? 'active' : ''} onClick={() => navTo('home')}>
              <span className="bn-icon" aria-hidden="true">
                ⌂
              </span>
              الرئيسية
            </button>
            <button type="button" className={route.name === 'styles' ? 'active' : ''} onClick={() => navTo('styles')}>
              <span className="bn-icon" aria-hidden="true">
                ▦
              </span>
              الستايلات
            </button>
            <button type="button" className="bn-new" onClick={startProject}>
              <span className="bn-icon" aria-hidden="true">
                +
              </span>
              فيديو جديد
            </button>
            <button
              type="button"
              className={route.name === 'projects' ? 'active' : ''}
              onClick={() => navTo('projects')}
            >
              <span className="bn-icon" aria-hidden="true">
                ▤
              </span>
              مشاريعي
            </button>
          </nav>
        </>
      ) : null}

      {toast ? (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
};
