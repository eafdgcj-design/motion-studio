/**
 * 3D Glass & Isometric Depth — geometry constants, palette and beats.
 * Source spec: docs/specs/05-3D-Glass-and-Isometric-Depth.md
 *
 * The renderer here is 2D (SVG), so the object is drawn as an isometric 2.5D
 * simulation: three faces per slab, one shared axis, one light direction.
 */

export type GlassFormat = 'landscape' | 'vertical';

export type GlassContent = {
  /** عنوان أمامي على طبقة عاجية. */
  title: string;
  edgeLabel: string;
  capLabel: string;
  coreLabel: string;
  baseLabel: string;
  styleName: string;
  styleNameAr: string;
};

export const GLASS = {
  palette: {
    night: '#19172D',
    nightGlow: 'rgba(148,229,235,0.10)',
    cool: '#94E5EB',
    heart: '#FC977D',
    ivory: '#FFF6EC',
    graphite: {top: '#3B3654', right: '#211E36', left: '#2A2740'},
    ruby: {top: '#A6394F', right: '#6C1F34', left: '#87293F'},
  },
  /** الهندسة بمقياس نسبي: عرض 2.4 وعمق 2.4، سماكة الغطاء 0.22، حافة مشطوفة 0.05. */
  geometry: {
    width: 2.4,
    depth: 2.4,
    capThickness: 0.22,
    baseThickness: 0.34,
    coreThickness: 0.26,
    bevel: 0.05,
  },
  /** مفاتيح التعديل: ExplodeDistance و Roughness و LightSweep. */
  controls: {
    explodeDistance: 1,
    roughness: 0.15,
    lightSweep: 0,
  },
  durationSeconds: 18,
  fps: 30,
  beats: {
    hero: {start: 0, end: 3},
    edge: {start: 3, end: 6},
    explode: {start: 6, end: 11},
    labels: {start: 11, end: 14},
    assemble: {start: 14, end: 18},
  },
} as const;

export const defaultGlassContent: GlassContent = {
  title: 'مكعب زجاجي',
  edgeLabel: 'الحافة',
  capLabel: 'الغطاء',
  coreLabel: 'القلب',
  baseLabel: 'القاعدة',
  styleName: '3D Glass & Isometric',
  styleNameAr: 'زجاج ثلاثي الأبعاد',
};
