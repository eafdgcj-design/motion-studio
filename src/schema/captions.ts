/**
 * كابشن كلمة-كلمة (كاراوكي): توقيت كل كلمة من سطور التعليق، عشان
 * أغلب مشاهدة السوشيال من غير صوت والكلمة الحالية لازم تتلون مع
 * الكلام. مفيش API محاذاة (alignment) عندنا، فالتوقيت تقديري:
 *
 * - فيه تعليق صوتي ومدته معروفة: الكلمات بتتوزع على مدة التعليق
 *   الفعلية بنسب وزنها (طول الكلمة + وقفة الترقيم)، فالكابشن ماشي
 *   مع الصوت إجمالًا وإن مكانش مربوط بكل كلمة بالفريم.
 * - مفيش تعليق: كل بيت بيوزع كلماته على مدته هو، فالكابشن ماشي مع
 *   إيقاع المشاهد والموسيقى.
 *
 * الملف نقي (من غير imports من الرندرر) عشان نفس الحساب يشتغل في
 * المعاينة والتصدير والاختبارات.
 */

import type {StoryboardBeat} from './storyboard';

export type CaptionWord = {
  text: string;
  /** بداية الكلمة بالثواني من أول الفيديو. */
  start: number;
  /** نهاية الكلمة بالثواني من أول الفيديو. */
  end: number;
  beatIndex: number;
};

export type CaptionChunk = {
  words: CaptionWord[];
  start: number;
  end: number;
};

/** وزن الكلمة في التوزيع: حروفها + وقفة لو آخرها ترقيم. */
const wordWeight = (word: string): number => {
  const letters = [...word.replace(/[ً-ٰٟـ]/g, '')].length;
  const pause = /[.!؟?…]$/.test(word) ? 4 : /[،؛:]$/.test(word) ? 2 : 0;
  return Math.max(2, letters) + pause;
};

const splitWords = (text: string): string[] => text.split(/\s+/).filter(Boolean);

/**
 * توقيت كلمات كل البيتز. `beatStarts` بدايات المشاهد بالثواني بعد أي
 * سناب على إيقاع الموسيقى (الرندرر بيبعتها)، و`voiceSeconds` مدة
 * التعليق الفعلية لو موجود — وساعتها التوزيع على خط الصوت نفسه.
 */
export const captionWords = (
  beats: StoryboardBeat[],
  beatStarts: number[],
  voiceSeconds?: number,
): CaptionWord[] => {
  const perBeat = beats.map((beat) => splitWords(beat.spoken || beat.headline || ''));
  const words: CaptionWord[] = [];

  if (voiceSeconds && voiceSeconds > 0.5) {
    // خط التعليق: بداية صغيرة للتنفس، وتوزيع شامل على المدة الفعلية.
    const lead = Math.min(0.25, voiceSeconds * 0.02);
    const span = Math.max(0.5, voiceSeconds - lead - 0.15);
    const flat = perBeat.flatMap((list, beatIndex) => list.map((text) => ({text, beatIndex})));
    const totalWeight = flat.reduce((sum, word) => sum + wordWeight(word.text), 0) || 1;
    let cursor = lead;
    for (const word of flat) {
      const duration = (span * wordWeight(word.text)) / totalWeight;
      words.push({text: word.text, start: cursor, end: cursor + duration, beatIndex: word.beatIndex});
      cursor += duration;
    }
    return words;
  }

  // من غير تعليق: كل بيت على مدته، بهامش دخول وخروج صغير.
  beats.forEach((beat, beatIndex) => {
    const list = perBeat[beatIndex];
    if (list.length === 0) return;
    const start = (beatStarts[beatIndex] ?? 0) + 0.18;
    const end = (beatStarts[beatIndex] ?? 0) + Math.max(0.6, (beat.seconds || 3) - 0.3);
    const span = Math.max(0.4, end - start);
    const totalWeight = list.reduce((sum, word) => sum + wordWeight(word), 0) || 1;
    let cursor = start;
    for (const text of list) {
      const duration = (span * wordWeight(text)) / totalWeight;
      words.push({text, start: cursor, end: cursor + duration, beatIndex});
      cursor += duration;
    }
  });
  return words;
};

/**
 * تجميع الكلمات في عبارات قصيرة تتعرض مرة واحدة (٦ كلمات/٤٠ حرف
 * كحد أقصى، وعبارة جديدة عند كل بيت وكل وقفة جملة) — العين بتقرأ
 * عبارة والتلوين بيتحرك جواها، زي كابشن الريلز الاحترافي.
 */
export const captionChunks = (words: CaptionWord[]): CaptionChunk[] => {
  const chunks: CaptionChunk[] = [];
  let current: CaptionWord[] = [];
  const flush = (): void => {
    if (current.length === 0) return;
    chunks.push({words: current, start: current[0].start, end: current[current.length - 1].end});
    current = [];
  };
  for (const word of words) {
    const chars = current.reduce((sum, entry) => sum + [...entry.text].length + 1, 0);
    const newBeat = current.length > 0 && word.beatIndex !== current[0].beatIndex;
    if (newBeat || current.length >= 6 || chars + [...word.text].length > 40) flush();
    current.push(word);
    if (/[.!؟?…]$/.test(word.text)) flush();
  }
  flush();
  return chunks;
};

/** العبارة المعروضة عند لحظة معينة، أو null لو بين العبارات/خلص الكلام. */
export const captionChunkAt = (chunks: CaptionChunk[], seconds: number): CaptionChunk | null => {
  // بحث خطي: عدد العبارات صغير (بيتز × عبارات) وبيتنادى كل فريم.
  for (const chunk of chunks) {
    if (seconds >= chunk.start - 0.05 && seconds <= chunk.end + 0.35) return chunk;
  }
  return null;
};
