/**
 * Project schema shared by the web app, the Remotion compositions and the
 * render script. Scene data is plain JSON so a project can be saved, edited,
 * exported and rendered without touching design code.
 */

import type {Storyboard} from './storyboard';
import {storyboardSeconds} from './storyboard';

export const SCHEMA_VERSION = 1;
export type {Storyboard, StoryboardBeat} from './storyboard';

export const STYLE_IDS = [
  'kinetic',
  'modern',
  'cinematic',
  'bento',
  'paper',
  'typo',
  'map',
  'glass',
  'doodle',
] as const;
export type StyleId = (typeof STYLE_IDS)[number];

export const SCENE_TYPES = ['title', 'image', 'feature', 'stat', 'bullets', 'cta'] as const;
export type SceneType = (typeof SCENE_TYPES)[number];

export type Scene = {
  id: string;
  type: SceneType;
  seconds: number;
  title: string;
  subtitle: string;
  items: string[];
  bigNumber: string;
  /** Photo for an image scene: an https URL or a data URL baked into the project. */
  imageUrl?: string;
};

export type ScriptKind = 'commercial' | 'story' | 'creative';

export type ScriptBeat = {
  type: SceneType;
  title: string;
  subtitle: string;
  items?: string[];
  bigNumber?: string;
};

export type Script = {
  kind: ScriptKind;
  title: string;
  logline: string;
  beats: ScriptBeat[];
  /** ستوري بورد الإخراج الديناميكي: الحركة بتتبني منه مش من قالب ثابت. */
  storyboard?: Storyboard;
};

export type VoiceSettings = {
  enabled: boolean;
  /** gemini = تعليق مولّد بلهجة مصرية، upload = ملف المستخدم، none = بدون. */
  provider: 'none' | 'gemini' | 'upload';
  note: string;
};

/** إعدادات الصوت: مؤثرات لكل قالب + موسيقى جاهزة/مرفوعة + تعليق صوتي مصري. */
export type AudioSettings = {
  /** كتم كل المؤثرات والموسيقى (اختياري). */
  muted: boolean;
  /** مستوى مؤثرات الحركة 0..1. */
  sfxVolume: number;
  /** تراك من مكتبة الموسيقى الجاهزة (audioCatalog) — بيتلوب على مدة الفيديو. */
  musicTrackId: string | null;
  /** معرّف ملف موسيقى مرفوع في مكتبة IndexedDB (بيتقدّم على الجاهز). */
  musicId: string | null;
  /** مستوى الموسيقى 0..1. */
  musicVolume: number;
  /** توطية الموسيقى تلقائيًا أثناء التعليق الصوتي. */
  ducking: boolean;
  /** توليد تعليق صوتي بلهجة مصرية من نص المشاهد. */
  voiceEnabled: boolean;
  /** صوت التعليق المختار (Gemini TTS). */
  voiceName: string;
  /** معرّف ملف التعليق الصوتي في المكتبة (مولّد أو مرفوع). */
  voiceId: string | null;
  /** مستوى التعليق 0..1. */
  voiceVolume: number;
  /** سرعة التعليق 0.8..1.3 — بتتبعت لتوجيه الأداء في دالة الصوت. */
  voiceSpeed: number;
  /** لو التعليق أطول من الفيديو، الفيديو بيتمدّ عليه. */
  extendToVoice: boolean;
  /** كابشن كلمة-كلمة على الشاشة (كاراوكي) — افتراضيًا شغال. */
  captionsEnabled?: boolean;
  /** مقاس الكابشن. */
  captionSize?: 'medium' | 'large';
  /** لون تلوين الكلمة الحالية: لون النمط، أبيض، أو أصفر سوشيال. */
  captionColor?: 'accent' | 'white' | 'yellow';
  /** رابط تشغيل مؤقت (blob) — بيتحسب من المكتبة وقت الفتح، مش بيتحفظ. */
  musicUrl?: string;
  voiceUrl?: string;
  /** مدة التعليق الصوتي بالثواني (من الملف نفسه). */
  voiceSeconds?: number;
};

export const DEFAULT_AUDIO: AudioSettings = {
  muted: false,
  sfxVolume: 0.9,
  musicTrackId: null,
  musicId: null,
  musicVolume: 0.8,
  ducking: true,
  voiceEnabled: false,
  voiceName: 'Kore',
  voiceId: null,
  voiceVolume: 1,
  voiceSpeed: 1.05,
  extendToVoice: true,
  captionsEnabled: true,
  captionSize: 'large',
  captionColor: 'accent',
};

export type ProjectFormat = {
  width: number;
  height: number;
  fps: number;
};

export type Project = {
  schemaVersion: number;
  id: string;
  name: string;
  idea: string;
  language: 'ar' | 'en';
  styleId: StyleId;
  format: ProjectFormat;
  scenes: Scene[];
  /** classic = القوالب الستة الثابتة، dynamic = محرك المشاهد من الستوري بورد. */
  engine?: 'classic' | 'dynamic';
  storyboard?: Storyboard | null;
  /**
   * صور رفعها المستخدم قبل التوليد (data URLs مضغوطة، لحد ٤).
   * بيت الستوري بورد بيشاور عليها بـimageIndex (0-based) عشان تظهر
   * في المعاينة والتصدير، وGemini بيقراها وقت كتابة السيناريو.
   */
  images?: string[];
  script: Script | null;
  scriptSource: 'demo' | 'gemini' | 'manual';
  /** المدة اللي المستخدم اختارها في خطوة الفكرة (١٥/٣٠/٤٥ ثانية). */
  targetSeconds?: number;
  voice: VoiceSettings;
  audio?: AudioSettings;
  createdAt: string;
  updatedAt: string;
};

export const FORMATS: Record<'vertical' | 'square' | 'landscape', ProjectFormat> = {
  vertical: {width: 1080, height: 1920, fps: 30},
  square: {width: 1080, height: 1080, fps: 30},
  landscape: {width: 1920, height: 1080, fps: 30},
};

export const STYLE_META: Array<{
  id: StyleId;
  name: string;
  tagline: string;
  description: string;
  status: 'ready' | 'soon';
  swatch: {bg: string; accent: string; accent2: string; text: string};
}> = [
  {
    id: 'kinetic',
    name: 'حركي',
    tagline: 'كلمة كلمة',
    description: 'العنوان بيظهر كلمة كلمة بإيقاع سريع، خلفية خطوط متحركة. مناسب للإعلانات القصيرة والريلز.',
    status: 'ready',
    swatch: {bg: '#0b0f19', accent: '#f5c451', accent2: '#ff6b6b', text: '#ffffff'},
  },
  {
    id: 'modern',
    name: 'حديث',
    tagline: 'كروت نظيفة',
    description: 'كارت كبير بحواف ناعمة وتدرّج لوني، نقاط مرتبة بأرقام. مناسب للعروض وشرح المنتج.',
    status: 'ready',
    swatch: {bg: '#071018', accent: '#2ee6c5', accent2: '#3b82f6', text: '#ffffff'},
  },
  {
    id: 'cinematic',
    name: 'سينمائي',
    tagline: 'إضاءة وهدوء',
    description: 'خلفية غامقة بهالة ضوء، حركة بطيئة وخطوط رفيعة. مناسب للفيديوهات التعريفية.',
    status: 'ready',
    swatch: {bg: '#050509', accent: '#a78bfa', accent2: '#22d3ee', text: '#f5f5ff'},
  },
];

export const COMING_STYLES = [
  {id: 'retro', name: 'ريترو', note: 'قيد التنفيذ'},
];

/** أنماط «متقن» الستة — كل واحد مشهد عرض ١٨ ثانية ونسخة مشهد للويزارد. */
export const MUTQIN_STYLES: Array<{
  id: StyleId;
  showcase: string;
  name: string;
  tagline: string;
  description: string;
  swatch: {bg: string; accent: string; accent2: string; text: string};
}> = [
  {
    id: 'bento',
    showcase: 'BentoShowcase',
    name: 'شبكة بينتو',
    tagline: 'بطاقات وشبكة',
    description: 'شبكة ١٢ عمودًا و٦ صفوف، بطاقات تتبدل أماكنها والبطاقة النشطة تتوسع. مناسب لشرح رحلة أو منتج.',
    swatch: {bg: '#E8EFEB', accent: '#006B57', accent2: '#132D2B', text: '#FAFCF9'},
  },
  {
    id: 'paper',
    showcase: 'PaperShowcase',
    name: 'كولاج وقصاصات',
    tagline: 'ورق حقيقي',
    description: 'طبقات ورق على طاولة تصوير، حواف ممزقة وظلال تتحرك مع ارتفاع القصاصة. مناسب للمحتوى التحريري.',
    swatch: {bg: '#EEDFC2', accent: '#C34F41', accent2: '#172F42', text: '#172F42'},
  },
  {
    id: 'typo',
    showcase: 'KineticShowcase',
    name: 'تايبوغرافي حركي',
    tagline: 'الكلمة هي البطل',
    description: 'كلمة واحدة تكبر وتملأ الكادر، ونبضة واحدة على كلمة التأكيد. مناسب للريلز القصيرة.',
    swatch: {bg: '#381525', accent: '#FF9351', accent2: '#FFF1D9', text: '#FFF1D9'},
  },
  {
    id: 'map',
    showcase: 'DocumentaryShowcase',
    name: 'خريطة وبيانات',
    tagline: 'المكان ثم المقدار',
    description: 'خريطة بساحل وحدود، فقاعات تتناسب مساحتها مع العدد، ثم أعمدة، ثم استنتاج واحد.',
    swatch: {bg: '#F2ECDD', accent: '#AD462F', accent2: '#1B302E', text: '#1B302E'},
  },
  {
    id: 'glass',
    showcase: 'GlassShowcase',
    name: 'زجاج ثلاثي الأبعاد',
    tagline: 'طبقات إيزومتريك',
    description: 'مكعب زجاجي من ثلاث شرائح يتفكك على محوره الرأسي ويتجمع تاني. مناسب لعرض منتج.',
    swatch: {bg: '#19172D', accent: '#94E5EB', accent2: '#FC977D', text: '#FFF6EC'},
  },
  {
    id: 'doodle',
    showcase: 'DoodleShowcase',
    name: 'اسكتش ورقي',
    tagline: 'القلم بيفكر',
    description: 'ورقة منقطة وقلم يرسم واجهة، يخطئ ويصحح ويكشف الاستجابة. مناسب لشرح قرار تصميم.',
    swatch: {bg: '#FAF7ED', accent: '#A73B36', accent2: '#FFD263', text: '#20395A'},
  },
];

// الستة بيتضافوا لنفس قائمة الأنماط اللي الويزارد بيعرضها.
STYLE_META.push(
  ...MUTQIN_STYLES.map((style) => ({
    id: style.id,
    name: style.name,
    tagline: style.tagline,
    description: style.description,
    status: 'ready' as const,
    swatch: style.swatch,
  })),
);

export const SCENE_TYPE_META: Record<SceneType, {name: string; hint: string}> = {
  title: {name: 'عنوان', hint: 'عنوان كبير + سطر تحتيه'},
  image: {name: 'صورة', hint: 'صورة كاملة + تعليق قصير'},
  feature: {name: 'ميزة', hint: 'عنوان + قائمة نقاط'},
  stat: {name: 'رقم', hint: 'رقم كبير + شرح قصير'},
  bullets: {name: 'نقاط', hint: 'عنوان + نقاط مرتبة'},
  cta: {name: 'دعوة', hint: 'سطر أخير + رقم أو رابط'},
};

export const createId = (prefix = 'id'): string =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const newScene = (type: SceneType = 'title'): Scene => {
  const base: Scene = {
    id: createId('scene'),
    type,
    seconds: 4.5,
    title: '',
    subtitle: '',
    items: [],
    bigNumber: '',
  };
  switch (type) {
    case 'title':
      return {...base, title: 'عنوان جديد', subtitle: 'سطر توضيحي'};
    case 'image':
      return {...base, seconds: 4, title: 'تعليق على الصورة', subtitle: '', imageUrl: ''};
    case 'feature':
      return {...base, title: 'ليه ده مهم؟', items: ['نقطة أولى', 'نقطة تانية', 'نقطة تالتة']};
    case 'stat':
      return {...base, title: 'النتيجة', bigNumber: '3x'};
    case 'bullets':
      return {...base, title: 'التفاصيل', items: ['بند أول', 'بند تاني', 'بند تالت']};
    case 'cta':
      return {...base, title: 'ابدأ دلوقتي', subtitle: 'تواصل معنا'};
  }
};

export const createProject = (overrides: Partial<Project> = {}): Project => {
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: createId('project'),
    name: 'مشروع جديد',
    idea: '',
    language: 'ar',
    // الافتراضي واحد من ستايلات موشنا المركّزة (تايبو حركي).
    styleId: 'typo',
    format: FORMATS.vertical,
    scenes: [newScene('title'), newScene('cta')],
    script: null,
    scriptSource: 'manual',
    images: [],
    voice: {
      enabled: false,
      provider: 'none',
      note: 'التعليق الصوتي اختياري من خطوة الصوت.',
    },
    audio: {...DEFAULT_AUDIO},
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
};

export const sceneSeconds = (scene: Scene): number => {
  const value = Number.isFinite(scene.seconds) ? scene.seconds : 3;
  return Math.min(20, Math.max(0.5, value));
};

export const totalSeconds = (project: Project): number => {
  const scenes =
    project.engine === 'dynamic' && project.storyboard
      ? storyboardSeconds(project.storyboard)
      : project.scenes.reduce((sum, scene) => sum + sceneSeconds(scene), 0);
  const audio = project.audio;
  // التعليق الصوتي بيمدّ التايم لاين لو أطول من المشاهد.
  if (audio?.extendToVoice && audio.voiceId && audio.voiceSeconds) {
    return Math.max(scenes, audio.voiceSeconds + 0.4);
  }
  return scenes;
};

export const totalFrames = (project: Project): number =>
  Math.max(1, Math.round(totalSeconds(project) * (project.format?.fps || 30)));

export const scenesFromScript = (script: Script): Scene[] =>
  script.beats.map((beat) => {
    const scene = newScene(beat.type);
    return {
      ...scene,
      title: beat.title,
      subtitle: beat.subtitle ?? '',
      items: beat.items ?? [],
      bigNumber: beat.bigNumber ?? '',
      seconds: beat.type === 'cta' ? 4 : beat.type === 'feature' || beat.type === 'title' ? 5 : 4.5,
    };
  });

type Validation = {ok: true; project: Project} | {ok: false; errors: string[]};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Strict enough to catch a broken hand-edited JSON before a render starts. */
export const validateProject = (input: unknown): Validation => {
  const errors: string[] = [];
  if (!isRecord(input)) return {ok: false, errors: ['الملف مش كائن JSON صالح']};

  if (typeof input.name !== 'string' || input.name.trim() === '') errors.push('name مطلوب');
  if (typeof input.styleId !== 'string' || !STYLE_IDS.includes(input.styleId as StyleId)) {
    errors.push(`styleId لازم يكون واحد من: ${STYLE_IDS.join(', ')}`);
  }
  const format = input.format;
  if (!isRecord(format) || typeof format.width !== 'number' || typeof format.height !== 'number' || typeof format.fps !== 'number') {
    errors.push('format لازم يحتوي width و height و fps أرقام');
  }
  if (!Array.isArray(input.scenes) || input.scenes.length === 0) {
    errors.push('scenes لازم يكون مصفوفة فيها مشهد واحد على الأقل');
  } else {
    input.scenes.forEach((scene, index) => {
      if (!isRecord(scene)) {
        errors.push(`المشهد ${index + 1} مش كائن صالح`);
        return;
      }
      if (typeof scene.type !== 'string' || !SCENE_TYPES.includes(scene.type as SceneType)) {
        errors.push(`المشهد ${index + 1}: type غير معروف`);
      }
      if (typeof scene.seconds !== 'number' || !Number.isFinite(scene.seconds)) {
        errors.push(`المشهد ${index + 1}: seconds لازم يكون رقم`);
      }
      if (typeof scene.title !== 'string') errors.push(`المشهد ${index + 1}: title لازم يكون نص`);
      if (scene.items !== undefined && !Array.isArray(scene.items)) {
        errors.push(`المشهد ${index + 1}: items لازم يكون مصفوفة`);
      }
    });
  }

  if (errors.length > 0) return {ok: false, errors};

  const record = input as Record<string, unknown>;
  const format2 = record.format as Record<string, number>;
  const scenes = (record.scenes as Array<Record<string, unknown>>).map((scene) => ({
    id: typeof scene.id === 'string' && scene.id ? scene.id : createId('scene'),
    type: scene.type as SceneType,
    seconds: typeof scene.seconds === 'number' ? scene.seconds : 3,
    title: typeof scene.title === 'string' ? scene.title : '',
    subtitle: typeof scene.subtitle === 'string' ? scene.subtitle : '',
    items: Array.isArray(scene.items) ? scene.items.filter((item): item is string => typeof item === 'string') : [],
    bigNumber: typeof scene.bigNumber === 'string' ? scene.bigNumber : '',
    imageUrl: typeof scene.imageUrl === 'string' ? scene.imageUrl : '',
  }));

  return {
    ok: true,
    project: {
      schemaVersion: typeof record.schemaVersion === 'number' ? record.schemaVersion : SCHEMA_VERSION,
      id: typeof record.id === 'string' && record.id ? record.id : createId('project'),
      name: record.name as string,
      idea: typeof record.idea === 'string' ? record.idea : '',
      language: record.language === 'en' ? 'en' : 'ar',
      styleId: record.styleId as StyleId,
      format: {width: format2.width, height: format2.height, fps: format2.fps},
      scenes,
      engine: record.engine === 'dynamic' ? 'dynamic' : 'classic',
      storyboard: (record.storyboard as Storyboard | null) ?? null,
      // صور المستخدم بتفضل مع المشروع بعد الحفظ/التحميل (لحد ٤، data URL أو https).
      images: Array.isArray(record.images)
        ? record.images
            .filter(
              (image): image is string =>
                typeof image === 'string' &&
                image.length <= 700_000 &&
                (/^data:image\/(?:jpeg|png|webp);base64,/.test(image) || image.startsWith('https://')),
            )
            .slice(0, 4)
        : [],
      script: (record.script as Script | null) ?? null,
      scriptSource:
        record.scriptSource === 'gemini' || record.scriptSource === 'demo' ? record.scriptSource : 'manual',
      voice: {
        enabled: false,
        provider: 'none',
        note: typeof (record.voice as Record<string, unknown> | undefined)?.note === 'string'
          ? ((record.voice as Record<string, unknown>).note as string)
          : 'التعليق الصوتي اختياري من خطوة الصوت.',
      },
      audio: isRecord(record.audio)
        ? {...DEFAULT_AUDIO, ...(record.audio as Partial<AudioSettings>)}
        : {...DEFAULT_AUDIO},
      createdAt: typeof record.createdAt === 'string' ? record.createdAt : new Date().toISOString(),
      updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : new Date().toISOString(),
    },
  };
};
