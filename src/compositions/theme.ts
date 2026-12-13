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

export const THEMES: Record<StyleId, Theme> = {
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
