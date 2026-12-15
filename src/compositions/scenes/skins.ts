import type {StyleId} from '../../schema/project';

/**
 * جلد كل نمط من الستة: نفس ألوانه وخطوطه، عشان تصميمات المشاهد الجديدة
 * تفضل جوّه النمط اللي المستخدم اختاره مش قالب تاني بدله.
 */
export type Skin = {
  id: StyleId;
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  accent2: string;
  /** لون النص فوق لون التمييز (زر/رقم) — بيفضل مقروء في كل نمط. */
  onAccent: string;
  surface: string;
  border: string;
  font: string;
  radius: number;
  /** زخرفة الخلفية المميزة للنمط. */
  texture: 'grid' | 'paper' | 'dots' | 'map' | 'glass' | 'type';
  /** اللغة الهندسية للنمط: هي اللي بتغيّر شكل المشهد نفسه، مش اللون بس. */
  layout: 'kinetic' | 'bento' | 'paper' | 'glass' | 'doodle' | 'map';
};

export const SKINS: Record<string, Skin> = {
  bento: {
    id: 'bento',
    bg: '#E8EFEB',
    ink: '#132D2B',
    muted: 'rgba(19,45,43,0.58)',
    accent: '#006B57',
    accent2: '#132D2B',
    onAccent: '#FAFCF9',
    surface: '#FAFCF9',
    border: 'rgba(19,45,43,0.14)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 28,
    texture: 'grid',
    layout: 'bento',
  },
  paper: {
    id: 'paper',
    bg: '#EEDFC2',
    ink: '#172F42',
    muted: 'rgba(23,47,66,0.62)',
    accent: '#C34F41',
    accent2: '#172F42',
    onAccent: '#FCF7EA',
    surface: '#FCF7EA',
    border: 'rgba(23,47,66,0.18)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 6,
    texture: 'paper',
    layout: 'paper',
  },
  typo: {
    id: 'typo',
    bg: '#381525',
    ink: '#FFF1D9',
    muted: 'rgba(255,241,217,0.62)',
    accent: '#FF9351',
    accent2: '#FFF1D9',
    onAccent: '#381525',
    surface: 'rgba(255,241,217,0.06)',
    border: 'rgba(255,241,217,0.22)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 8,
    texture: 'type',
    layout: 'kinetic',
  },
  map: {
    id: 'map',
    bg: '#F2ECDD',
    ink: '#1B302E',
    muted: 'rgba(27,48,46,0.62)',
    accent: '#AD462F',
    accent2: '#1B302E',
    onAccent: '#F2ECDD',
    surface: 'rgba(242,236,221,0.94)',
    border: 'rgba(27,48,46,0.20)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 8,
    texture: 'map',
    layout: 'map',
  },
  glass: {
    id: 'glass',
    bg: '#19172D',
    ink: '#FFF6EC',
    muted: 'rgba(255,246,236,0.66)',
    accent: '#94E5EB',
    accent2: '#FC977D',
    onAccent: '#19172D',
    surface: 'rgba(148,229,235,0.08)',
    border: 'rgba(148,229,235,0.26)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 20,
    texture: 'glass',
    layout: 'glass',
  },
  doodle: {
    id: 'doodle',
    bg: '#FAF7ED',
    ink: '#20395A',
    muted: 'rgba(32,57,90,0.55)',
    accent: '#A73B36',
    accent2: '#FFD263',
    onAccent: '#FAF7ED',
    surface: 'rgba(250,247,237,0.92)',
    border: 'rgba(32,57,90,0.28)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 16,
    texture: 'dots',
    layout: 'doodle',
  },
};

export const skinFor = (styleId: StyleId): Skin | null => SKINS[styleId] ?? null;
