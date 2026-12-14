import type {StyleId} from '../schema/project';

export type Theme = {
  bg: string;
  glowA: string;
  glowB: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  cardBg: string;
  cardBorder: string;
  displayFont: string;
  bodyFont: string;
};

const CORE_THEMES: Record<'kinetic' | 'modern' | 'cinematic', Theme> = {
  kinetic: {
    bg: '#0b0f19',
    glowA: 'rgba(245,196,81,0.22)',
    glowB: 'rgba(255,107,107,0.18)',
    text: '#ffffff',
    muted: 'rgba(255,255,255,0.72)',
    accent: '#f5c451',
    accent2: '#ff6b6b',
    cardBg: 'rgba(255,255,255,0.05)',
    cardBorder: 'rgba(255,255,255,0.12)',
    displayFont: "'Noto Sans Arabic', sans-serif",
    bodyFont: "'Noto Sans Arabic', sans-serif",
  },
  modern: {
    bg: '#071018',
    glowA: 'rgba(46,230,197,0.25)',
    glowB: 'rgba(59,130,246,0.22)',
    text: '#ffffff',
    muted: 'rgba(255,255,255,0.7)',
    accent: '#2ee6c5',
    accent2: '#3b82f6',
    cardBg: 'rgba(9,20,32,0.92)',
    cardBorder: 'rgba(46,230,197,0.22)',
    displayFont: "'Noto Sans Arabic', sans-serif",
    bodyFont: "'Noto Sans Arabic', sans-serif",
  },
  cinematic: {
    bg: '#050509',
    glowA: 'rgba(167,139,250,0.28)',
    glowB: 'rgba(34,211,238,0.18)',
    text: '#f7f6ff',
    muted: 'rgba(247,246,255,0.66)',
    accent: '#a78bfa',
    accent2: '#22d3ee',
    cardBg: 'rgba(255,255,255,0.03)',
    cardBorder: 'rgba(255,255,255,0.08)',
    displayFont: "'Noto Sans Arabic', sans-serif",
    bodyFont: "'Noto Sans Arabic', sans-serif",
  },
};

const MUTQIN_THEMES: Record<'bento' | 'paper' | 'typo' | 'map' | 'glass' | 'doodle', Theme> = {
  bento: {
    bg: '#E8EFEB',
    glowA: 'rgba(0,107,87,0.10)',
    glowB: 'rgba(19,45,43,0.06)',
    text: '#132D2B',
    muted: 'rgba(19,45,43,0.62)',
    accent: '#006B57',
    accent2: '#006B57',
    cardBg: '#FAFCF9',
    cardBorder: 'rgba(19,45,43,0.14)',
    displayFont: "'IBM Plex Sans Arabic', sans-serif",
    bodyFont: "'IBM Plex Sans Arabic', sans-serif",
  },
  paper: {
    bg: '#EEDFC2',
    glowA: 'rgba(255,255,255,0.35)',
    glowB: 'rgba(23,47,66,0.12)',
    text: '#172F42',
    muted: 'rgba(23,47,66,0.62)',
    accent: '#C34F41',
    accent2: '#172F42',
    cardBg: '#FCF7EA',
    cardBorder: 'rgba(23,47,66,0.14)',
    displayFont: "'IBM Plex Sans Arabic', sans-serif",
    bodyFont: "'IBM Plex Sans Arabic', sans-serif",
  },
  typo: {
    bg: '#381525',
    glowA: 'rgba(255,147,81,0.14)',
    glowB: 'rgba(255,241,217,0.06)',
    text: '#FFF1D9',
    muted: 'rgba(255,241,217,0.62)',
    accent: '#FF9351',
    accent2: '#FFF1D9',
    cardBg: 'transparent',
    cardBorder: 'rgba(255,241,217,0.22)',
    displayFont: "'IBM Plex Sans Arabic', sans-serif",
    bodyFont: "'IBM Plex Sans Arabic', sans-serif",
  },
  map: {
    bg: '#F2ECDD',
    glowA: 'rgba(213,219,201,0.5)',
    glowB: 'rgba(173,70,47,0.08)',
    text: '#1B302E',
    muted: 'rgba(27,48,46,0.62)',
    accent: '#AD462F',
    accent2: '#1B302E',
    cardBg: 'rgba(242,236,221,0.92)',
    cardBorder: 'rgba(27,48,46,0.18)',
    displayFont: "'IBM Plex Sans Arabic', sans-serif",
    bodyFont: "'IBM Plex Sans Arabic', sans-serif",
  },
  glass: {
    bg: '#19172D',
    glowA: 'rgba(148,229,235,0.18)',
    glowB: 'rgba(252,151,125,0.12)',
    text: '#FFF6EC',
    muted: 'rgba(255,246,236,0.66)',
    accent: '#94E5EB',
    accent2: '#FC977D',
    cardBg: 'rgba(148,229,235,0.08)',
    cardBorder: 'rgba(148,229,235,0.24)',
    displayFont: "'IBM Plex Sans Arabic', sans-serif",
    bodyFont: "'IBM Plex Sans Arabic', sans-serif",
  },
  doodle: {
    bg: '#FAF7ED',
    glowA: 'rgba(255,210,99,0.16)',
    glowB: 'rgba(32,57,90,0.06)',
    text: '#20395A',
    muted: 'rgba(32,57,90,0.55)',
    accent: '#A73B36',
    accent2: '#FFD263',
    cardBg: 'rgba(250,247,237,0.9)',
    cardBorder: 'rgba(32,57,90,0.3)',
    displayFont: "'IBM Plex Sans Arabic', sans-serif",
    bodyFont: "'IBM Plex Sans Arabic', sans-serif",
  },
};

/** كل الأنماط التسعة: التلاتة الأصلية + الستة من سلسلة متقن. */
export const THEMES: Record<StyleId, Theme> = {...CORE_THEMES, ...MUTQIN_THEMES};
