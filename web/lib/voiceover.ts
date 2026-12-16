import type {Project, Scene} from '../../src/schema/project';
import {sceneSeconds} from '../../src/schema/project';
import {GEMINI_ENDPOINT} from './geminiClient';

/**
 * تعليق صوتي بلهجة مصرية: سطور المشاهد بتتبعت لدالة motion-voice
 * (Gemini TTS على السيرفر) في قراءة واحدة متواصلة افتراضيًا — طلب
 * واحد بدل طلب لكل مشهد عشان الحصة متتحرقش بعدد المشاهد — وبيطلع
 * ملف WAV واحد بيتحفظ في مكتبة الصوت وبيتمكس زي أي تعليق مرفوع.
 * النتيجة بتتكاش في IndexedDB بمفتاح من (السطور + الصوت + السرعة)،
 * فإعادة توليد نفس السكريبت مش بتستهلك حصة تاني.
 * لو التوليد فشل، الفيديو بيتصدّر بالموسيقى والمؤثرات عادي.
 */

const DEFAULT_VOICE_ENDPOINT = GEMINI_ENDPOINT.replace(/motion-generate\/?$/, 'motion-voice');

export const VOICE_ENDPOINT: string =
  ((import.meta.env.VITE_VOICE_ENDPOINT as string | undefined) ?? '').trim() || DEFAULT_VOICE_ENDPOINT;

const looksLikeLink = (text: string): boolean =>
  /(https?:\/\/|www\.|\.(app|com|net|io|co|eg)\b|@)/i.test(text);

const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** سطر التعليق لكل مشهد من نصه الفعلي — من غير قراءة الروابط بصوت عالي. */
export const voiceLineForScene = (scene: Scene): string => {
  const parts: string[] = [];
  if (clean(scene.title)) parts.push(clean(scene.title));
  if (scene.type === 'stat' && clean(scene.bigNumber)) parts.push(clean(scene.bigNumber));
  if (clean(scene.subtitle) && !looksLikeLink(scene.subtitle)) parts.push(clean(scene.subtitle));
  for (const item of scene.items ?? []) {
    if (clean(item) && !looksLikeLink(item)) parts.push(clean(item));
  }
  if (scene.type === 'cta' && looksLikeLink(scene.subtitle)) {
    parts.push('الرابط قدامك على الشاشة');
  }
  return parts.join('، ').slice(0, 240);
};

export const buildVoiceLines = (project: Project): string[] => {
  // المحرك الديناميكي: سطر التعليق المكتوب في الستوري بورد هو اللي
  // بيتقال بالظبط، فتعديله في خطوة الستوري بورد يغيّر التعليق فعلًا.
  if (project.engine === 'dynamic' && project.storyboard?.beats?.length) {
    const lines = project.storyboard.beats
      .map((beat) => clean(beat.spoken).slice(0, 240))
      .filter((line) => line.length > 0);
    if (lines.length > 0) return lines;
  }
  return project.scenes.map(voiceLineForScene).filter((line) => line.length > 0);
};

/** بداية كل مشهد بالثواني على التايم لاين. */
export const sceneStartSeconds = (project: Project): number[] => {
  const starts: number[] = [];
  let cursor = 0;
  // بدايات البيتز في المحرك الديناميكي، وبدايات المشاهد في الكلاسيكي —
  // عشان كل سطر تعليق يبدأ مع مشهده في الحالتين.
  const durations =
    project.engine === 'dynamic' && project.storyboard?.beats?.length
      ? project.storyboard.beats.map((beat) => Math.max(0.1, beat.seconds || 0))
      : project.scenes.map(sceneSeconds);
  for (const seconds of durations) {
    starts.push(cursor);
    cursor += seconds;
  }
  return starts;
};

export type VoiceClip = {index: number; wavBase64: string; seconds: number; sampleRate: number};

export type VoiceResult =
  | {ok: true; clips: VoiceClip[]; voice: string; model: string}
  | {ok: false; code: string; message: string; retryAfterSeconds?: number};

export type VoiceRequestOptions = {
  /** سرعة الإلقاء 0.8..1.3 (1 = الطبيعي) — الدالة بتوجّه بيها الـTTS. */
  speed?: number;
  /**
   * قراءة واحدة متواصلة بوقفات طبيعية بدل كليب لكل مشهد.
   * الافتراضي true (طلب واحد = حصة مرة واحدة)؛ false بس لو اتطلبت صراحةً.
   */
  singleTake?: boolean;
};

const clampSpeed = (speed: number | undefined): number =>
  typeof speed === 'number' && Number.isFinite(speed) ? Math.min(1.3, Math.max(0.8, speed)) : 1;

export const buildVoiceRequest = (
  lines: string[],
  voice: string,
  opts?: VoiceRequestOptions,
): {lines: string[]; voice: string; speed: number; singleTake: boolean} => ({
  lines,
  voice,
  speed: clampSpeed(opts?.speed),
  singleTake: opts?.singleTake !== false,
});

/** رسالة عربية واضحة لكل كود خطأ، بدل رسالة السيرفر العامة. */
export const friendlyVoiceError = (code: string, serverMessage?: string, retryAfterSeconds?: number): string => {
  switch (code) {
    case 'upstream_quota': {
      const wait = retryAfterSeconds
        ? ` Gemini طالب الانتظار حوالي ${retryAfterSeconds} ثانية.`
        : ' الحصة بتتجدد لوحدها مع الوقت.';
      return `حصة Gemini الصوتية خلصت مؤقتًا — جرّبنا كل الموديلات المتاحة.${wait} اضغط «حاول تاني» بعد شوية، أو قلّل عدد المشاهد/النص. الفيديو يقدر يتصدّر بالموسيقى والمؤثرات من غير تعليق.`;
    }
    case 'rate_limited':
      return 'طلبات توليد كتير في وقت قصير من نفس الجهاز. استنى دقايق واضغط «حاول تاني» — التعليق اللي عندك لسه محفوظ.';
    case 'upstream_key':
    case 'missing_key':
      return 'مشكلة في مفتاح Gemini على السيرفر (مرفوض أو مش متظبط). دي مش حصة — المحاولة تاني دلوقتي مش هتحلّها لحد ما المفتاح يتظبط.';
    case 'upstream_no_audio':
      return 'Gemini رد من غير صوت. اضغط «حاول تاني»، ولو اتكررت قلّل نص المشاهد.';
    case 'upstream_bad_request':
      return 'Gemini رفض طلب التوليد. قلّل نص المشاهد واضغط «حاول تاني».';
    case 'network':
      return 'مش قادر أوصل لدالة الصوت — اتأكد من النت واضغط «حاول تاني».';
    default:
      return (
        serverMessage ??
        'توليد التعليق الصوتي مش متاح دلوقتي — الفيديو هيتصدّر بالموسيقى والمؤثرات، أو اضغط «حاول تاني».'
      );
  }
};

export const requestVoiceover = async (
  lines: string[],
  voice: string,
  signal?: AbortSignal,
  opts?: VoiceRequestOptions,
): Promise<VoiceResult> => {
  try {
    const response = await fetch(VOICE_ENDPOINT, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify(buildVoiceRequest(lines, voice, opts)),
      signal,
    });
    const data = (await response.json().catch(() => null)) as
      | {
          clips?: VoiceClip[];
          voice?: string;
          model?: string;
          error?: {code?: string; message?: string; detail?: {retryAfterSeconds?: number}};
        }
      | null;
    if (!response.ok || !data?.clips?.length) {
      const code = data?.error?.code ?? `http_${response.status}`;
      const retryAfterSeconds = data?.error?.detail?.retryAfterSeconds;
      return {
        ok: false,
        code,
        message: friendlyVoiceError(code, data?.error?.message, retryAfterSeconds),
        ...(retryAfterSeconds ? {retryAfterSeconds} : {}),
      };
    }
    return {ok: true, clips: data.clips, voice: data.voice ?? voice, model: data.model ?? 'gemini-tts'};
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return {ok: false, code: 'aborted', message: 'اتلغى توليد التعليق.'};
    }
    return {ok: false, code: 'network', message: friendlyVoiceError('network')};
  }
};

const base64ToBytes = (base64: string): Uint8Array => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

/** بيقرأ WAV ‏16-bit mono ويرجع العيّنات ومعدلها. */
export const parseWavPcm = (bytes: Uint8Array): {samples: Int16Array; sampleRate: number} => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let sampleRate = 24000;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    const size = view.getUint32(offset + 4, true);
    if (id === 'fmt ') sampleRate = view.getUint32(offset + 12, true);
    if (id === 'data') {
      const start = offset + 8;
      const count = Math.min(size, bytes.length - start) >> 1;
      const samples = new Int16Array(count);
      for (let i = 0; i < count; i += 1) samples[i] = view.getInt16(start + i * 2, true);
      return {samples, sampleRate};
    }
    offset += 8 + size + (size % 2);
  }
  return {samples: new Int16Array(0), sampleRate};
};

/**
 * قصّ الصمت من أول الكليب وآخره: Gemini TTS بيحط سكوت ملحوظ قبل الكلام
 * وبعده، وهو ده اللي بيخلي الإيقاع تقيل والوقفات بين المشاهد طويلة.
 * العتبة نسبية لقمة الكليب (مع أرضية مطلقة عشان ضوضاء الخلفية متتعدش
 * كلام)، وبنسيب 60ms حشو على كل طرف عشان أول/آخر حرف ميتاكلش.
 * كليب كله صمت أو فاضي بيرجع زي ما هو.
 */
export const trimSilence = (samples: Int16Array, sampleRate: number): Int16Array => {
  if (samples.length === 0 || !Number.isFinite(sampleRate) || sampleRate <= 0) return samples;
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const level = Math.abs(samples[i]);
    if (level > peak) peak = level;
  }
  if (peak === 0) return samples;
  const threshold = Math.max(120, peak * 0.02);
  let first = 0;
  while (first < samples.length && Math.abs(samples[first]) <= threshold) first += 1;
  let last = samples.length - 1;
  while (last > first && Math.abs(samples[last]) <= threshold) last -= 1;
  if (first >= samples.length) return samples;
  const pad = Math.round(sampleRate * 0.06);
  const start = Math.max(0, first - pad);
  const end = Math.min(samples.length, last + 1 + pad);
  return samples.slice(start, end);
};

const wavBytes = (samples: Int16Array, sampleRate: number): Uint8Array => {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const writeText = (offset: number, text: string): void => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) view.setInt16(44 + i * 2, samples[i], true);
  return bytes;
};

/**
 * بيركّب كليبات المشاهد على بداياتها: كل سطر يبدأ مع مشهده،
 * ولو سطر طوّل عن مشهده اللي بعده بيستنى لما يخلص.
 */
export const assembleVoiceWav = (
  clips: VoiceClip[],
  starts: number[],
): {bytes: Uint8Array; seconds: number} => {
  const parsed = clips
    .slice()
    .sort((a, b) => a.index - b.index)
    .map((clip) => {
      const {samples, sampleRate} = parseWavPcm(base64ToBytes(clip.wavBase64));
      return {samples: trimSilence(samples, sampleRate), sampleRate};
    });
  const sampleRate = parsed[0]?.sampleRate ?? 24000;
  const placements: Array<{at: number; samples: Int16Array}> = [];
  // بعد قصّ الصمت الوقفة بين كليب والتاني 60ms بس — إيقاع إعلاني سريع
  // من غير ما الجمل تلزق في بعض، وبداية شبه فورية مع أول مشهد.
  let cursor = 0.05;
  let end = 0;
  parsed.forEach((clip, i) => {
    const at = Math.max(starts[i] ?? cursor, cursor);
    placements.push({at, samples: clip.samples});
    cursor = at + clip.samples.length / sampleRate + 0.06;
    end = Math.max(end, at + clip.samples.length / sampleRate);
  });
  const total = new Int16Array(Math.ceil((end + 0.25) * sampleRate));
  for (const {at, samples} of placements) {
    const start = Math.round(at * sampleRate);
    for (let i = 0; i < samples.length && start + i < total.length; i += 1) {
      const mixed = total[start + i] + samples[i];
      total[start + i] = Math.max(-32768, Math.min(32767, mixed));
    }
  }
  return {bytes: wavBytes(total, sampleRate), seconds: Math.round((total.length / sampleRate) * 10) / 10};
};

/**
 * كاش التعليق المولّد: نفس (السطور + الصوت + السرعة + وضع القراءة)
 * بيرجع نفس الملف من IndexedDB من غير ما يلمس الحصة. قاعدة منفصلة
 * عن مكتبة الصوت لأن المكتبة بتحفظ بمعرّف عشوائي ومفيهاش بحث
 * بالمفتاح، وتعديلها مش في نطاق الشغل ده. لو IndexedDB مش متاح
 * (وضع خاص مثلًا) بنقع على كاش في الذاكرة لعمر الجلسة.
 */
export type CachedVoiceover = {blob: Blob; seconds: number; model: string};

/** المادة اللي بيتحسب منها مفتاح الكاش — تطبيع مسافات وسرعة برقمين عشريين. */
export const voiceCacheKeyMaterial = (
  lines: string[],
  voice: string,
  speed: number,
  singleTake = true,
): string =>
  JSON.stringify({
    v: 1,
    lines: lines.map((line) => line.replace(/\s+/g, ' ').trim()).filter((line) => line.length > 0),
    voice,
    speed: Math.round(clampSpeed(speed) * 100) / 100,
    singleTake,
  });

/** FNV-1a 64-bit كبديل لو crypto.subtle مش متاح (سياق غير آمن). */
export const fnv1aHex = (text: string): string => {
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= BigInt(text.charCodeAt(i));
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, '0');
};

export const voiceCacheKey = async (
  lines: string[],
  voice: string,
  speed: number,
  singleTake = true,
): Promise<string> => {
  const material = voiceCacheKeyMaterial(lines, voice, speed, singleTake);
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(material));
    const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    return `voice-v1-${hex}`;
  } catch {
    return `voice-v1-fnv-${fnv1aHex(material)}`;
  }
};

const CACHE_DB = 'motion-voice-cache';
const CACHE_STORE = 'voiceovers';
const CACHE_MAX_ENTRIES = 20;
const memoryCache = new Map<string, CachedVoiceover>();

type CacheRecord = CachedVoiceover & {key: string; createdAt: number};

const openCacheDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(CACHE_DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CACHE_STORE)) db.createObjectStore(CACHE_STORE, {keyPath: 'key'});
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB مش متاح'));
  });

const cacheTx = async <T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await openCacheDb();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(CACHE_STORE, mode);
    const request = run(transaction.objectStore(CACHE_STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('فشل الوصول لكاش التعليق'));
    transaction.oncomplete = () => db.close();
  });
};

export const getCachedVoiceover = async (key: string): Promise<CachedVoiceover | null> => {
  const inMemory = memoryCache.get(key);
  if (inMemory) return inMemory;
  try {
    const record = await cacheTx<CacheRecord | undefined>(
      'readonly',
      (store) => store.get(key) as IDBRequest<CacheRecord | undefined>,
    );
    if (!record?.blob) return null;
    const cached = {blob: record.blob, seconds: record.seconds, model: record.model};
    memoryCache.set(key, cached);
    return cached;
  } catch {
    return null;
  }
};

export const putCachedVoiceover = async (key: string, value: CachedVoiceover): Promise<void> => {
  memoryCache.set(key, value);
  try {
    await cacheTx('readwrite', (store) =>
      store.put({...value, key, createdAt: Date.now()} satisfies CacheRecord),
    );
    // تقليم: الكاش للسكريبتات الأخيرة بس، مش أرشيف دائم.
    const all = (await cacheTx<CacheRecord[]>('readonly', (store) => store.getAll() as IDBRequest<CacheRecord[]>)) ?? [];
    if (all.length > CACHE_MAX_ENTRIES) {
      const stale = all.sort((a, b) => a.createdAt - b.createdAt).slice(0, all.length - CACHE_MAX_ENTRIES);
      for (const record of stale) {
        memoryCache.delete(record.key);
        await cacheTx('readwrite', (store) => store.delete(record.key));
      }
    }
  } catch {
    // الكاش تحسين مش شرط: فشل الحفظ ميبوّظش توليد نجح أصلًا.
  }
};

export type GenerateVoiceoverResult =
  | {ok: true; blob: Blob; seconds: number; model: string; cached: boolean}
  | {ok: false; message: string; code: string; retryAfterSeconds?: number};

/**
 * توليد + تركيب في خطوة واحدة، بيرجع Blob جاهز للحفظ في المكتبة.
 * افتراضيًا قراءة واحدة متواصلة (طلب واحد) وكاش لنفس السكريبت؛
 * force: true بيتجاوز الكاش لما المستخدم عايز أداء جديد فعلًا.
 */
export const generateVoiceoverBlob = async (
  project: Project,
  voice: string,
  signal?: AbortSignal,
  speed = 1,
  opts?: {force?: boolean; singleTake?: boolean},
): Promise<GenerateVoiceoverResult> => {
  const lines = buildVoiceLines(project);
  if (lines.length === 0) return {ok: false, message: 'المشاهد مفيهاش نص يتقال.', code: 'invalid_request'};
  const singleTake = opts?.singleTake !== false;
  const cacheKey = await voiceCacheKey(lines, voice, speed, singleTake);
  if (!opts?.force) {
    const cached = await getCachedVoiceover(cacheKey);
    if (cached) return {ok: true, ...cached, cached: true};
  }
  const result = await requestVoiceover(lines, voice, signal, {speed, singleTake});
  if (!result.ok) {
    return {
      ok: false,
      message: result.message,
      code: result.code,
      ...(result.retryAfterSeconds ? {retryAfterSeconds: result.retryAfterSeconds} : {}),
    };
  }
  const {bytes, seconds} = assembleVoiceWav(result.clips, sceneStartSeconds(project));
  const blob = new Blob([bytes.buffer as ArrayBuffer], {type: 'audio/wav'});
  await putCachedVoiceover(cacheKey, {blob, seconds, model: result.model});
  return {ok: true, blob, seconds, model: result.model, cached: false};
};
