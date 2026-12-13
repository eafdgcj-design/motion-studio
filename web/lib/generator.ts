import type {Script, ScriptBeat, ScriptKind, SceneType} from '../../src/schema/project';

export type GenerationResult = {
  scripts: Script[];
  source: 'demo' | 'gemini';
  notice: string;
};

const SCENE_TYPES: SceneType[] = ['title', 'feature', 'stat', 'bullets', 'cta'];

const shorten = (text: string, max: number): string => {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
};

/**
 * Demo Mode: deterministic Arabic templates. It produces a real, editable
 * script structure from the idea text, but it does not call any AI model.
 */
const buildDemoScripts = (idea: string): Script[] => {
  const subject = shorten(idea || 'فكرة الفيديو', 46);

  const commercial: Script = {
    kind: 'commercial',
    title: 'إعلان مباشر',
    logline: 'يعرض المشكلة بسرعة، بعدين الحل، وبعدين دعوة واضحة.',
    beats: [
      {type: 'title', title: subject, subtitle: 'الحل اللي بتدور عليه'},
      {
        type: 'feature',
        title: 'ليه تختاره؟',
        subtitle: '',
        items: ['سرعة في التنفيذ', 'جودة تشوفها بعينك', 'سعر يناسب ميزانيتك'],
      },
      {type: 'stat', title: 'أسرع من الطريقة التقليدية', subtitle: 'وقت أقل، نتيجة أوضح', bigNumber: '3x'},
      {type: 'cta', title: 'ابدأ دلوقتي', subtitle: 'كلمنا على واتساب'},
    ],
  };

  const story: Script = {
    kind: 'story',
    title: 'قصة قصيرة',
    logline: 'يبدأ من المشكلة اللي بيعيشها العميل، وبعدين يوصل للحل.',
    beats: [
      {type: 'title', title: 'المشكلة', subtitle: 'كل يوم نفس القصة'},
      {
        type: 'bullets',
        title: 'إيه اللي بيتعب الناس؟',
        subtitle: '',
        items: ['وقت بيضيع في التفاصيل', 'حلول مبعثرة في كل مكان', 'قرارات من غير معلومات'],
      },
      {
        type: 'feature',
        title: 'الحل في خطوة واحدة',
        subtitle: '',
        items: ['تحكي الفكرة بكلامك', 'تشوف النتيجة قبل التنفيذ', 'تستلم فيديو جاهز للنشر'],
      },
      {type: 'cta', title: 'جرّبها بنفسك', subtitle: 'الفكرة بس، والباقي علينا'},
    ],
  };

  const creative: Script = {
    kind: 'creative',
    title: 'فكرة إبداعية',
    logline: 'يبدأ بجملة قوية ورقم، ويبني إحساس بالفخامة والسرعة.',
    beats: [
      {type: 'title', title: 'فكرة واحدة تكفي', subtitle: subject},
      {type: 'stat', title: 'تتحول لفيديو كامل', subtitle: 'من غير مونتاج ولا برامج', bigNumber: '60 ثانية'},
      {
        type: 'bullets',
        title: 'إيه اللي بيحصل بعد كده؟',
        subtitle: '',
        items: ['نص عربي متظبط واتجاهه صح', 'حركة محسوبة على كل مشهد', 'رندر جاهز للنشر'],
      },
      {type: 'cta', title: 'ابدأ من الفكرة', subtitle: 'والباقي بيتعمل لوحده'},
    ],
  };

  return [commercial, story, creative];
};

type GeminiBeat = {
  type?: string;
  title?: string;
  subtitle?: string;
  items?: unknown;
  bigNumber?: string;
};

type GeminiScript = {
  kind?: string;
  title?: string;
  logline?: string;
  beats?: unknown;
};

const toBeat = (input: GeminiBeat): ScriptBeat | null => {
  const type = (input.type ?? '').trim() as SceneType;
  if (!SCENE_TYPES.includes(type)) return null;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title) return null;
  const items = Array.isArray(input.items)
    ? input.items.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : [];
  return {
    type,
    title,
    subtitle: typeof input.subtitle === 'string' ? input.subtitle.trim() : '',
    items,
    bigNumber: typeof input.bigNumber === 'string' ? input.bigNumber.trim() : '',
  };
};

const KINDS: ScriptKind[] = ['commercial', 'story', 'creative'];

const parseGeminiScripts = (payload: unknown): Script[] => {
  const root = payload as {scripts?: unknown} | null;
  if (!root || !Array.isArray(root.scripts)) return [];
  const scripts: Script[] = [];
  for (const raw of root.scripts as GeminiScript[]) {
    const beats = Array.isArray(raw.beats) ? raw.beats.map((beat) => toBeat(beat as GeminiBeat)) : [];
    const cleanBeats = beats.filter((beat): beat is ScriptBeat => beat !== null);
    if (cleanBeats.length === 0) continue;
    const kind = (raw.kind ?? '').trim() as ScriptKind;
    scripts.push({
      kind: KINDS.includes(kind) ? kind : 'commercial',
      title: (raw.title ?? 'سيناريو').trim(),
      logline: (raw.logline ?? '').trim(),
      beats: cleanBeats,
    });
  }
  return scripts;
};

const geminiPrompt = (idea: string): string =>
  [
    'أنت كاتب سيناريوهات لفيديوهات موشن جرافيك عمودية قصيرة (9:16) بالعربي المصري.',
    `فكرة الفيديو: "${idea}"`,
    'اكتب ٣ سيناريوهات مختلفة: واحد تجاري مباشر، واحد قصصي، واحد إبداعي.',
    'كل سيناريو من ٣ إلى ٥ مشاهد. كل مشهد من الأنواع التالية فقط:',
    'title (عنوان كبير + سطر توضيحي)، feature (عنوان + ٢-٤ نقاط)، stat (رقم كبير + عنوان)، bullets (عنوان + ٢-٤ نقاط)، cta (جملة أخيرة + سطر).',
    'خلي النص قصير جدًا: العنوان أقل من ٦ كلمات، والنقطة أقل من ٧ كلمات، لأنه بيتكتب على الشاشة.',
    'رجّع JSON فقط بالشكل: {"scripts":[{"kind":"commercial","title":"...","logline":"...","beats":[{"type":"title","title":"...","subtitle":"...","items":[],"bigNumber":""}]}]}',
  ].join('\n');

export const generateScripts = async (idea: string, apiKey: string): Promise<GenerationResult> => {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    return {
      scripts: buildDemoScripts(idea),
      source: 'demo',
      notice: 'وضع تجريبي: السيناريوهات دي جاية من قوالب جاهزة في الكود، مش من موديل ذكاء اصطناعي. حط مفتاح Gemini في الإعدادات لو عايز توليد حقيقي.',
    };
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(trimmedKey)}`,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          contents: [{parts: [{text: geminiPrompt(idea)}]}],
          generationConfig: {
            temperature: 1,
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                scripts: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    properties: {
                      kind: {type: 'STRING'},
                      title: {type: 'STRING'},
                      logline: {type: 'STRING'},
                      beats: {
                        type: 'ARRAY',
                        items: {
                          type: 'OBJECT',
                          properties: {
                            type: {type: 'STRING'},
                            title: {type: 'STRING'},
                            subtitle: {type: 'STRING'},
                            items: {type: 'ARRAY', items: {type: 'STRING'}},
                            bigNumber: {type: 'STRING'},
                          },
                          required: ['type', 'title'],
                        },
                      },
                    },
                    required: ['kind', 'title', 'beats'],
                  },
                },
              },
              required: ['scripts'],
            },
          },
        }),
      },
    );

    if (!response.ok) {
      const detail = await response.text();
      return {
        scripts: buildDemoScripts(idea),
        source: 'demo',
        notice: `Gemini رفض الطلب (${response.status}). رجعت للوضع التجريبي. ${detail.slice(0, 160)}`,
      };
    }

    const data = (await response.json()) as {
      candidates?: Array<{content?: {parts?: Array<{text?: string}>}}>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const parsed = parseGeminiScripts(JSON.parse(text) as unknown);
    if (parsed.length === 0) {
      return {
        scripts: buildDemoScripts(idea),
        source: 'demo',
        notice: 'رد Gemini مكانش بالشكل المطلوب، رجعت للوضع التجريبي.',
      };
    }
    return {
      scripts: parsed,
      source: 'gemini',
      notice: 'السيناريوهات دي اتولدت فعليًا من Gemini بالمفتاح اللي في الإعدادات.',
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'خطأ غير معروف';
    return {
      scripts: buildDemoScripts(idea),
      source: 'demo',
      notice: `مش قادر أوصل لـ Gemini (${message}). رجعت للوضع التجريبي.`,
    };
  }
};

export const SCRIPT_KIND_LABEL: Record<ScriptKind, string> = {
  commercial: 'تجاري',
  story: 'قصصي',
  creative: 'إبداعي',
};
