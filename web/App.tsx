import React, {useEffect, useRef, useState} from 'react';
import type {Project} from '../src/schema/project';
import {createProject, validateProject} from '../src/schema/project';
import {Home} from './components/Home';
import {Wizard} from './components/Wizard';
import {ProjectsPage} from './components/ProjectsPage';
import {SettingsPage} from './components/SettingsPage';
import {StyleGallery} from './components/StyleGallery';
import {deleteProject, getGeminiKey, loadProjects, saveProject, setGeminiKey} from './lib/storage';
import {loadUiFonts} from './lib/uiFonts';
import {maybeAutoRender} from './lib/autorender';
import {audioUrl} from './lib/audioLibrary';

export type Route =
  | {name: 'home'}
  | {name: 'projects'}
  | {name: 'settings'}
  | {name: 'styles'}
  | {name: 'wizard'; step: number};

export const App: React.FC = () => {
  const [route, setRoute] = useState<Route>({name: 'home'});
  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [current, setCurrent] = useState<Project | null>(null);
  const [apiKey, setApiKey] = useState<string>(() => getGeminiKey());
  const [toast, setToast] = useState<string>('');

  useEffect(() => {
    void loadUiFonts();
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
          ? {...value, audio: {...value.audio!, musicUrl: music ?? value.audio?.musicUrl, voiceUrl: voice ?? value.audio?.voiceUrl}}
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

  // Deep link: /?route=styles opens the style gallery directly.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('route');
    if (param === 'styles' || param === 'projects' || param === 'settings') {
      setRoute({name: param} as Route);
    }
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
        setRoute({name: 'wizard', step: 0});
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
    setRoute({name: 'wizard', step: 0});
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

  const saveKey = (key: string): void => {
    setGeminiKey(key);
    setApiKey(key.trim());
    setToast(key.trim() ? 'اتحفظ المفتاح على الجهاز ده بس' : 'اتمسح المفتاح');
  };

  useEffect(() => { window.scrollTo({top: 0, behavior: 'instant' as ScrollBehavior}); }, [route.name]);
  const navTo = (name: 'home' | 'projects' | 'settings' | 'styles'): void => setRoute({name} as Route);

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => navTo('home')} type="button">
          <span className="brand-mark">M</span>
          استوديو الموشن
        </button>
        <nav className="nav">
          <button className={route.name === 'home' ? 'active' : ''} onClick={() => navTo('home')} type="button">
            الرئيسية
          </button>
          <button className={route.name === 'styles' ? 'active' : ''} onClick={() => navTo('styles')} type="button">
            الأنماط
          </button>
          <button className={route.name === 'projects' ? 'active' : ''} onClick={() => navTo('projects')} type="button">
            المشاريع
          </button>
          <button className={route.name === 'settings' ? 'active' : ''} onClick={() => navTo('settings')} type="button">
            الإعدادات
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
            onSettings={() => navTo('settings')}
          />
        ) : null}

        {route.name === 'wizard' && current ? (
          <Wizard
            project={current}
            update={update}
            step={route.step}
            setStep={(step) => setRoute({name: 'wizard', step})}
            onExit={() => navTo('home')}
            apiKey={apiKey}
            onOpenSettings={() => navTo('settings')}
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

        {route.name === 'settings' ? (
          <SettingsPage apiKey={apiKey} onSave={saveKey} projectsCount={projects.length} />
        ) : null}
      </main>

      <footer className="footer">
        استوديو الموشن · كل حاجة بتتحفظ على جهازك
      </footer>

      {toast ? (
        <div
          style={{
            position: 'fixed',
            insetInlineStart: 20,
            bottom: 20,
            background: '#0f1728',
            border: '1px solid var(--line)',
            borderRadius: 14,
            padding: '12px 18px',
            zIndex: 50,
            boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
            fontSize: 14,
          }}
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
};
