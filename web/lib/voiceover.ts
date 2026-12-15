import type {Project, Scene} from '../../src/schema/project';
import {sceneSeconds} from '../../src/schema/project';
import {GEMINI_ENDPOINT} from './geminiClient';

/**
 * تعليق صوتي بلهجة مصرية: سطر لكل مشهد بيتبعت لدالة motion-voice
 * (Gemini TTS على السيرفر)، والكليبات بتركّب على توقيتات المشاهد
 * في ملف WAV واحد بيتحفظ في مكتبة الصوت وبيتمكس زي أي تعليق مرفوع.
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

export const buildVoiceLines = (project: Project): string[] =>
  project.scenes.map(voiceLineForScene).filter((line) => line.length > 0);

/** بداية كل مشهد بالثواني على التايم لاين. */
export const sceneStartSeconds = (project: Project): number[] => {
  const starts: number[] = [];
  let cursor = 0;
  for (const scene of project.scenes) {
    starts.push(cursor);
    cursor += sceneSeconds(scene);
  }
  return starts;
};

export type VoiceClip = {index: number; wavBase64: string; seconds: number; sampleRate: number};

export type VoiceResult =
  | {ok: true; clips: VoiceClip[]; voice: string; model: string}
  | {ok: false; code: string; message: string};

export type VoiceRequestOptions = {
  /** سرعة الإلقاء 0.8..1.3 (1 = الطبيعي) — الدالة بتوجّه بيها الـTTS. */
  speed?: number;
  /** سطر واحد متواصل بوقفات طبيعية بدل كليب لكل مشهد. */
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
  singleTake: opts?.singleTake === true,
});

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
      | {clips?: VoiceClip[]; voice?: string; model?: string; error?: {code?: string; message?: string}}
      | null;
    if (!response.ok || !data?.clips?.length) {
      return {
        ok: false,
        code: data?.error?.code ?? `http_${response.status}`,
        message:
          data?.error?.message ??
          'توليد التعليق الصوتي مش متاح دلوقتي — الفيديو هيتصدّر بالموسيقى والمؤثرات.',
      };
    }
    return {ok: true, clips: data.clips, voice: data.voice ?? voice, model: data.model ?? 'gemini-tts'};
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {ok: false, code: 'network', message: `مش قادر أوصل لدالة الصوت: ${message}`};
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

/** توليد + تركيب في خطوة واحدة، بيرجع Blob جاهز للحفظ في المكتبة. */
export const generateVoiceoverBlob = async (
  project: Project,
  voice: string,
  signal?: AbortSignal,
  speed = 1,
): Promise<{ok: true; blob: Blob; seconds: number; model: string} | {ok: false; message: string}> => {
  const lines = buildVoiceLines(project);
  if (lines.length === 0) return {ok: false, message: 'المشاهد مفيهاش نص يتقال.'};
  // كليب لكل مشهد هنا عشان التركيب يفضل مربوط ببدايات المشاهد؛
  // الـsingleTake متاح من requestVoiceover للي عايز قراءة واحدة متواصلة.
  const result = await requestVoiceover(lines, voice, signal, {speed});
  if (!result.ok) return {ok: false, message: result.message};
  const {bytes, seconds} = assembleVoiceWav(result.clips, sceneStartSeconds(project));
  return {
    ok: true,
    blob: new Blob([bytes.buffer as ArrayBuffer], {type: 'audio/wav'}),
    seconds,
    model: result.model,
  };
};
