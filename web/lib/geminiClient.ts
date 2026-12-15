import type {Script, ScriptBeat, ScriptKind, SceneType, StyleId} from '../../src/schema/project';
import {fitScriptToStyle} from '../../src/schema/styleStructure';
import {fitStoryboard} from '../../src/schema/storyboard';

/**
 * Client for the Supabase Edge Function that talks to Gemini.
 *
 * The endpoint is set at build time (VITE_GEMINI_ENDPOINT) and is not a secret:
 * it is a public URL that refuses to work without the key stored on the server.
 * When it is empty the studio stays in Demo Mode, and says so in the UI.
 */
// A public URL, not a secret: the key stays in the Edge Function's secrets.
// It is the default on purpose so any rebuild of docs/ keeps the live site
// connected; VITE_GEMINI_ENDPOINT can still point somewhere else at build time.
const DEFAULT_ENDPOINT = 'https://wdphdezkayebdmmujivb.supabase.co/functions/v1/motion-generate';

export const GEMINI_ENDPOINT: string =
  ((import.meta.env.VITE_GEMINI_ENDPOINT as string | undefined) ?? '').trim() || DEFAULT_ENDPOINT;

export const isGeminiConfigured = (): boolean => GEMINI_ENDPOINT.trim().length > 0;

export type GeminiResult =
  | {ok: true; scripts: Script[]; model: string}
  | {ok: false; code: string; message: string};

/** إصلاح كلمات مصرية اتقطعت في رد الموديل، زي «بي بدور» بدل «بيدور». */
const cleanArabic = (text: string): string =>
  text
    .replace(/\s+/g, ' ')
    .replace(/(^|\s)بي\s+(?=[يتنأ])/g, '$1بي')
    .replace(/(^|\s)ها\s+(?=[يتنأ])/g, '$1ها')
    .trim();

const KINDS: ScriptKind[] = ['commercial', 'story', 'creative'];
const SCENE_TYPES: SceneType[] = ['title', 'feature', 'stat', 'bullets', 'cta'];

/** نفس إصلاح الكلمات المتقطعة على كل نصوص الستوري بورد قبل تظبيطه. */
const cleanDeep = (value: unknown, depth = 0): unknown => {
  if (typeof value === 'string') return cleanArabic(value);
  if (depth > 4 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((entry) => cleanDeep(entry, depth + 1));
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, entry]) => [key, cleanDeep(entry, depth + 1)]),
  );
};

const toScripts = (raw: unknown, targetSeconds: number): Script[] => {
  if (!Array.isArray(raw)) return [];
  const scripts: Script[] = [];
  for (const item of raw) {
    const entry = item as {kind?: unknown; title?: unknown; logline?: unknown; beats?: unknown; storyboard?: unknown};
    const beats: ScriptBeat[] = Array.isArray(entry.beats)
      ? entry.beats
          .map((beat) => {
            const b = beat as {type?: unknown; title?: unknown; subtitle?: unknown; items?: unknown; bigNumber?: unknown};
            const type = SCENE_TYPES.includes(b.type as SceneType) ? (b.type as SceneType) : 'feature';
            const title = typeof b.title === 'string' ? cleanArabic(b.title) : '';
            const items = Array.isArray(b.items)
              ? b.items.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map(cleanArabic).slice(0, 4)
              : [];
            return {
              type,
              title,
              subtitle: typeof b.subtitle === 'string' ? cleanArabic(b.subtitle) : '',
              items,
              bigNumber: typeof b.bigNumber === 'string' ? b.bigNumber : '',
            };
          })
          .filter((beat) => beat.title.length > 0)
      : [];
    if (beats.length === 0) continue;
    const kind = KINDS.includes(entry.kind as ScriptKind) ? (entry.kind as ScriptKind) : 'commercial';
    const script: Script = {
      kind,
      title: typeof entry.title === 'string' && entry.title.trim() ? cleanArabic(entry.title) : 'سيناريو',
      logline: typeof entry.logline === 'string' ? cleanArabic(entry.logline) : '',
      beats,
    };
    // الستوري بورد اختياري: لو الدالة رجّعته بنظبطه ونعلّقه على السكربت،
    // ولو مش موجود أو بايظ السكربت بيكمل زي ما كان بالظبط.
    if (entry.storyboard !== undefined) {
      const storyboard = fitStoryboard(cleanDeep(entry.storyboard), {
        targetSeconds,
        fallbackTitle: script.title,
      });
      if (storyboard) (script as any).storyboard = storyboard;
    }
    scripts.push(script);
  }
  return scripts;
};

export type GeminiRequest = {
  idea: string;
  styleId?: string;
  durationSeconds?: number;
  /** اتجاه الكادر: رأسي (ريلز/ستوري) أو أفقي (يوتيوب) — بيأثر على طول الجملة. */
  aspect?: 'portrait' | 'landscape' | 'square';
  language?: string;
  signal?: AbortSignal;
};

export const generateWithGemini = async (
  ideaOrRequest: string | GeminiRequest,
  maybeSignal?: AbortSignal,
): Promise<GeminiResult> => {
  const request: GeminiRequest =
    typeof ideaOrRequest === 'string' ? {idea: ideaOrRequest, signal: maybeSignal} : ideaOrRequest;
  const signal = request.signal ?? maybeSignal;
  const idea = request.idea;
  if (!isGeminiConfigured()) {
    return {ok: false, code: 'not_configured', message: 'الدالة لسه متظبطتش، فبنستخدم الوضع التجريبي.'};
  }
  try {
    const response = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        idea,
        styleId: request.styleId,
        durationSeconds: request.durationSeconds,
        aspect: request.aspect,
        language: request.language ?? 'ar',
      }),
      signal,
    });
    const data = (await response.json().catch(() => null)) as
      | {scripts?: unknown; model?: string; error?: {code?: string; message?: string}}
      | null;
    if (!response.ok || !data) {
      return {
        ok: false,
        code: data?.error?.code ?? `http_${response.status}`,
        message: data?.error?.message ?? `الدالة رجعت خطأ (${response.status}).`,
      };
    }
    const targetSeconds = request.durationSeconds ?? 30;
    const rawScripts = toScripts(data.scripts, targetSeconds);
    const styleId = (request.styleId ?? 'typo') as StyleId;
    // fitScriptToStyle بينشر السكربت (...script) فالستوري بورد بيعدي معاه.
    const scripts = rawScripts.map((script) => fitScriptToStyle(script, styleId, targetSeconds));
    if (scripts.length === 0) {
      return {ok: false, code: 'bad_output', message: 'رد الموديل مش مفهوم، جرب تاني.'};
    }
    return {ok: true, scripts, model: data.model ?? 'gemini'};
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {ok: false, code: 'network', message: `مش قادر أوصل للدالة: ${message}`};
  }
};
