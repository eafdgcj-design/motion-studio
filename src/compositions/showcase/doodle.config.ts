/**
 * Doodle & UI Sketch — paper, ink, pen rhythm and edit keys in one place.
 * Source spec: docs/specs/06-Doodle-and-UI-Sketch.md
 */

export type DoodleFormat = 'landscape' | 'vertical';

export type DoodleContent = {
  /** السؤال أعلى الشاشة. */
  question: string;
  /** سطرا السكريبت داخل إطار المعاينة. */
  scriptLines: string[];
  /** نص زر الاستماع. */
  buttonLabel: string;
  /** ملاحظة القلم على الزر البعيد. */
  farNote: string;
  /** ملاحظة نجاح الضغطة. */
  successNote: string;
  styleName: string;
  styleNameAr: string;
};

export const DOODLE = {
  palette: {
    paper: '#FAF7ED',
    ink: '#20395A',
    inkSoft: 'rgba(32,57,90,0.55)',
    yellow: '#FFD263',
    red: '#A73B36',
    dot: 'rgba(32,57,90,0.16)',
  },
  type: {
    display: "'IBM Plex Sans Arabic'",
    hand: "'Aref Ruqaa'",
    question: 64,
    label: 40,
    note: 34,
    script: 44,
  },
  /** أثر اليد: وزن الحد الخارجي 5، والأدلة الثانوية 2–3. */
  stroke: {
    outline: 5,
    guide: 2.5,
    jitter: 1.6,
  },
  /** مفاتيح التعديل: ButtonAnchor و StrokeSpeed و PenLiftFrames. */
  controls: {
    /** موضع زر الاستماع الجديد نسبةً لإطار المعاينة. */
    buttonAnchor: {x: 0.06, y: 0.62},
    strokeSpeed: 1,
    penLiftFrames: 6,
  },
  durationSeconds: 18,
  fps: 30,
  beats: {
    sketch: {start: 0, end: 4},
    search: {start: 4, end: 7},
    fix: {start: 7, end: 11},
    press: {start: 11, end: 15},
    hold: {start: 15, end: 18},
  },
} as const;

export const defaultDoodleContent: DoodleContent = {
  question: 'هتضغط فين؟',
  scriptLines: ['السكريبت كامل هنا،', 'والمستخدم عايز يسمعه'],
  buttonLabel: 'اسمع',
  farNote: 'بعيد',
  successNote: 'الضغطة وصلت',
  styleName: 'Doodle & UI Sketch',
  styleNameAr: 'اسكتش ورقي',
};
