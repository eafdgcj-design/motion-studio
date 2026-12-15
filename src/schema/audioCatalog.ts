import type {StyleId} from './project';

/**
 * كتالوج الصوت الجاهز: مكتبة موسيقى أصلية مولّدة محليًا
 * (scripts/generate-audio.py) وأصوات تعليق Gemini TTS.
 * الملفات في public/audio — بتشتغل في المعاينة والتصدير والـCLI بنفس المسار.
 */

export type MusicTrack = {
  id: string;
  title: string;
  mood: string;
  /** مسار داخل public/ — يتحول لرابط بـ staticFile أو قاعدة الموقع. */
  file: string;
  seconds: number;
  bpm: number;
  /** الأنماط اللي التراك ده أنسب لها (الأول هو الافتراضي للنمط). */
  styles: StyleId[];
};

export const MUSIC_TRACKS: MusicTrack[] = [
  {
    id: 'upbeat-corporate',
    title: 'حماس الشركات',
    mood: 'إيجابي وواثق — عروض ومنتجات',
    file: 'audio/music/upbeat-corporate.mp3',
    seconds: 17.1,
    bpm: 112,
    styles: ['bento', 'modern'],
  },
  {
    id: 'energetic-pop',
    title: 'طاقة الريلز',
    mood: 'سريع ونابض — إعلانات قصيرة',
    file: 'audio/music/energetic-pop.mp3',
    seconds: 15,
    bpm: 128,
    styles: ['typo', 'kinetic'],
  },
  {
    id: 'warm-story',
    title: 'حكاية دافية',
    mood: 'هادي وإنساني — قصص وتجارب',
    file: 'audio/music/warm-story.mp3',
    seconds: 22.9,
    bpm: 84,
    styles: ['paper'],
  },
  {
    id: 'chill-lofi',
    title: 'لوفاي هادي',
    mood: 'مريح وخفيف — محتوى يومي',
    file: 'audio/music/chill-lofi.mp3',
    seconds: 12.6,
    bpm: 76,
    styles: ['doodle'],
  },
  {
    id: 'minimal-glass',
    title: 'زجاج مينيمال',
    mood: 'نقي وواسع — تقنية وفخامة',
    file: 'audio/music/minimal-glass.mp3',
    seconds: 20.9,
    bpm: 92,
    styles: ['glass', 'cinematic'],
  },
  {
    id: 'documentary-pulse',
    title: 'نبض وثائقي',
    mood: 'جاد ومتحرك — بيانات وأماكن',
    file: 'audio/music/documentary-pulse.mp3',
    seconds: 19.2,
    bpm: 100,
    styles: ['map'],
  },
];

export const musicTrackById = (id: string | null | undefined): MusicTrack | null =>
  MUSIC_TRACKS.find((track) => track.id === id) ?? null;

/** التراك الافتراضي المقترح لكل نمط. */
export const defaultTrackForStyle = (styleId: StyleId): MusicTrack =>
  MUSIC_TRACKS.find((track) => track.styles.includes(styleId)) ?? MUSIC_TRACKS[0];

/** أصوات التعليق الصوتي (Gemini TTS) — التوجيه المصري بييجي من البرومبت. */
export const VOICE_OPTIONS: Array<{id: string; title: string; hint: string}> = [
  {id: 'Kore', title: 'كوري', hint: 'صوت نسائي واضح وحماسي'},
  {id: 'Puck', title: 'باك', hint: 'صوت شبابي خفيف ومرح'},
  {id: 'Charon', title: 'كارون', hint: 'صوت رجالي هادي وواثق'},
  {id: 'Aoede', title: 'أويدي', hint: 'صوت نسائي دافي وناعم'},
  {id: 'Fenrir', title: 'فنرير', hint: 'صوت رجالي قوي وحاضر'},
];

export const DEFAULT_VOICE = 'Kore';

/**
 * مستوى الموسيقى عند لحظة معينة: دخول وخروج ناعم، وتوطية تلقائية
 * (ducking) طول ما التعليق الصوتي شغال. نفس الحساب في المعاينة والمكساج.
 */
export const musicGainAt = (args: {
  seconds: number;
  totalSeconds: number;
  volume: number;
  voiceSeconds?: number;
  ducking?: boolean;
}): number => {
  const {seconds, totalSeconds, volume, voiceSeconds, ducking} = args;
  const fadeIn = Math.min(1, Math.max(0, seconds / 0.6));
  const fadeOut = Math.min(1, Math.max(0, (totalSeconds - seconds) / 1.4));
  let duck = 1;
  if (ducking && voiceSeconds && voiceSeconds > 0) {
    // وطّي قبل ما الكلام يبدأ بشوية وارجع بعد ما يخلص.
    const duckIn = Math.min(1, Math.max(0, (seconds - 0.05) / 0.35));
    const duckOut = Math.min(1, Math.max(0, (seconds - (voiceSeconds + 0.25)) / 0.8));
    duck = 1 - 0.72 * duckIn * (1 - duckOut);
  }
  return Math.max(0, volume * fadeIn * fadeOut * duck);
};
