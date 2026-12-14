/**
 * Kinetic Typography — palette, type scale, beats and edit keys in one place.
 * Source spec: docs/specs/01-Kinetic-Typography.md
 */

export type KineticFormat = 'landscape' | 'vertical';

export type KineticContent = {
  /** الكلمة البطلة في الركن ثم في قلب الكادر. */
  hero: string;
  /** العبارة الصغيرة التي تقترب من الكلمة على نفس الخط. */
  whisper: string;
  /** الدرس المكتوب تحت الكلمة بوزن أخف. */
  lesson: string;
  /** كلمة التأكيد بلون البرتقالي. */
  accent: string;
  styleName: string;
  styleNameAr: string;
};

export const KINETIC = {
  palette: {
    bg: '#381525',
    ink: '#FFF1D9',
    accent: '#FF9351',
    muted: 'rgba(255,241,217,0.62)',
    hairline: 'rgba(255,241,217,0.22)',
  },
  type: {
    display: "'IBM Plex Sans Arabic'",
    /** العنوان البطل 160–220 على عرض 1920. */
    heroMin: 160,
    heroMax: 220,
    /** العبارة المساعدة 68–88. */
    supportMin: 68,
    supportMax: 88,
    /** حجم «صوت» في الركن أول المشهد. */
    corner: 76,
  },
  /** مفاتيح التعديل: HeroScale و RevealFrames و PauseFrames. */
  controls: {
    heroScale: 1,
    revealFrames: 8,
    pauseFrames: 15,
  },
  durationSeconds: 18,
  fps: 30,
  beats: {
    corner: {start: 0, end: 3},
    whisper: {start: 3, end: 7},
    grow: {start: 7, end: 11},
    hold: {start: 11, end: 14},
    silence: {start: 14, end: 18},
  },
} as const;

export const defaultKineticContent: KineticContent = {
  hero: 'صوت',
  whisper: 'بيهمس لك',
  lesson: 'نفس الكلمة',
  accent: 'السكوت',
  styleName: 'Kinetic Typography',
  styleNameAr: 'تايبوغرافي حركي',
};
