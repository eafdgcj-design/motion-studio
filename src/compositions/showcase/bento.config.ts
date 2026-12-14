/**
 * Bento Grid UI — the single place for this style's palette, grid, type,
 * copy, timings and edit keys.
 *
 * Source spec: docs/specs/02-Bento-Grid-UI.md (Mutqin motion style series).
 * Every number below is taken from that file; nothing is rounded or softened.
 */

export type BentoFormat = 'landscape' | 'vertical';

export const BENTO = {
  /** الخلفية رمادية مخضرة، أسطح فاتحة، حبر، وأخضر داكن للحالة النشطة. */
  palette: {
    bg: '#E8EFEB',
    surface: '#FAFCF9',
    ink: '#132D2B',
    active: '#006B57',
    activeTint: 'rgba(0,107,87,0.08)',
    border: 'rgba(19,45,43,0.14)',
    muted: 'rgba(19,45,43,0.58)',
    faint: 'rgba(19,45,43,0.34)',
    onActive: '#FAFCF9',
  },

  /** زوايا 28 بكسل وإطار رفيع. */
  radius: 28,
  borderWidth: 1,

  /** شبكة 12 عمودًا و6 صفوف داخل الهوامش، فاصل 24، حافة داخلية 32. */
  grid: {
    columns: 12,
    rows: 6,
    gutter: 24,
    innerPad: 32,
    readingMargin: 0.06,
    verticalMargin: 0.045,
  },

  /** عناوين البطاقات 52–68، وأزرار الواجهة وتفاصيلها تبدأ من 38. */
  type: {
    display: "'IBM Plex Sans Arabic'",
    title: 68,
    titleMin: 52,
    body: 44,
    detail: 38,
    lineHeight: 1.45,
  },

  copy: {
    script: 'السكريبت',
    voice: 'الفويس',
    preview: 'المعاينة',
    prompt: 'من فكرة لفيديو',
    statusReady: 'جاهز',
    statusWorking: 'جاري التحضير',
    statusDone: 'اكتمل',
    styleName: 'Bento Grid',
    styleNameAr: 'شبكة بينتو',
  },

  /** مفاتيح التعديل: ActiveSpan و Gutter و ReflowFrames. */
  controls: {
    activeSpan: 7,
    gutter: 24,
    reflowFrames: 14,
  },

  /** مشهد العرض 18 ثانية. كل توقيت مربوط بزمن المشهد. */
  durationSeconds: 18,
  fps: 30,
  beats: {
    assemble: {start: 0, end: 3},
    prompt: {start: 3, end: 7},
    voice: {start: 7, end: 11},
    preview: {start: 11, end: 15},
    expand: {start: 15, end: 18},
  },
} as const;

export const bentoFrame = (seconds: number, fps: number): number => Math.round(seconds * fps);
