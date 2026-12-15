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
    bg: '#F1EFE6',
    ink: '#14150F',
    muted: 'rgba(20,21,15,0.60)',
    accent: '#C5EF43',
    accent2: '#14150F',
    onAccent: '#101110',
    surface: '#FFFFFF',
    border: 'rgba(20,21,15,0.14)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 28,
    texture: 'grid',
    layout: 'bento',
  },
  paper: {
    id: 'paper',
    bg: '#EFE7D6',
    ink: '#1B1713',
    muted: 'rgba(27,23,19,0.62)',
    accent: '#D9542B',
    accent2: '#1F7A6B',
    onAccent: '#FFF7F2',
    surface: '#FBF7EE',
    border: 'rgba(27,23,19,0.18)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 6,
    texture: 'paper',
    layout: 'paper',
  },
  typo: {
    id: 'typo',
    bg: '#101110',
    ink: '#F0F2ED',
    muted: 'rgba(240,242,237,0.64)',
    accent: '#C5EF43',
    accent2: '#F0F2ED',
    onAccent: '#101110',
    surface: 'rgba(240,242,237,0.06)',
    border: 'rgba(240,242,237,0.20)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 8,
    texture: 'type',
    layout: 'kinetic',
  },
  map: {
    id: 'map',
    bg: '#F2EEE3',
    ink: '#17201C',
    muted: 'rgba(23,32,28,0.62)',
    accent: '#C0562B',
    accent2: '#2F6B4F',
    onAccent: '#F7F3E8',
    surface: 'rgba(242,238,227,0.94)',
    border: 'rgba(23,32,28,0.20)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 8,
    texture: 'map',
    layout: 'map',
  },
  glass: {
    id: 'glass',
    bg: '#0E1210',
    ink: '#F0F2ED',
    muted: 'rgba(240,242,237,0.66)',
    accent: '#C5EF43',
    accent2: '#8FE3B0',
    onAccent: '#101110',
    surface: 'rgba(197,239,67,0.08)',
    border: 'rgba(197,239,67,0.26)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 20,
    texture: 'glass',
    layout: 'glass',
  },
  doodle: {
    id: 'doodle',
    bg: '#F7F4EA',
    ink: '#1B1A16',
    muted: 'rgba(27,26,22,0.58)',
    accent: '#7A9B12',
    accent2: '#D9542B',
    onAccent: '#FFFFFF',
    surface: 'rgba(247,244,234,0.92)',
    border: 'rgba(27,26,22,0.28)',
    font: "'IBM Plex Sans Arabic', sans-serif",
    radius: 16,
    texture: 'dots',
    layout: 'doodle',
  },
};

export const skinFor = (styleId: StyleId): Skin | null => SKINS[styleId] ?? null;
