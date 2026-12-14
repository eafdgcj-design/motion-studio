/**
 * Paper Collage & Cutout — the single place for this style's palette, copy,
 * timings and edit keys.
 *
 * Source spec: docs/specs/03-Paper-Collage-and-Cutout.md (Mutqin series).
 */

export type PaperFormat = 'landscape' | 'vertical';

export const PAPER = {
  palette: {
    table: '#EEDFC2',
    ink: '#172F42',
    coral: '#C34F41',
    fiber: '#F8F0DC',
    sheet: '#FCF7EA',
    tape: 'rgba(252,246,229,0.52)',
    tapeEdge: 'rgba(255,255,255,0.75)',
    shadow: 'rgba(23,47,66,0.55)',
    caption: 'rgba(23,47,66,0.62)',
  },
  copy: {
    title: 'طبقة فوق طبقة',
    styleName: 'Paper Collage & Cutout',
    styleNameAr: 'كولاج وقصاصات',
  },
  /** مفاتيح التعديل: EdgeRoughness و PaperLift و HoldFrames. */
  controls: {
    edgeRoughness: 0.55,
    paperLift: 1,
    holdFrames: 2,
  },
  durationSeconds: 18,
  fps: 30,
  beats: {
    drop: {start: 0, end: 3},
    pull: {start: 3, end: 7},
    lift: {start: 7, end: 10},
    tear: {start: 10, end: 15},
    settle: {start: 15, end: 18},
  },
} as const;

export const paperFrame = (seconds: number, fps: number): number => Math.round(seconds * fps);
