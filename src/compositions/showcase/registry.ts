import type React from 'react';
import type {StyleId} from '../../schema/project';
import {BentoShowcase} from './BentoShowcase';
import {PaperShowcase} from './PaperShowcase';
import {KineticShowcase} from './KineticShowcase';
import {DocumentaryShowcase} from './DocumentaryShowcase';
import {GlassShowcase} from './GlassShowcase';
import {DoodleShowcase} from './DoodleShowcase';
import {BENTO} from './bento.config';
import {PAPER} from './paper.config';
import {KINETIC} from './kinetic.config';
import {DOCUMENTARY} from './documentary.config';
import {GLASS} from './glass.config';
import {DOODLE} from './doodle.config';

export type ShowcaseFormat = 'landscape' | 'vertical';

export type ShowcaseEntry = {
  styleId: StyleId;
  name: string;
  tagline: string;
  Component: React.ComponentType<Record<string, unknown>>;
  durationInFrames: number;
  fps: number;
  /** مخفي من الاختيار والمعرض (تركيز المنتج) — الكود والرندر زي ما هما. */
  hidden?: boolean;
};

/**
 * تركيز المنتج على ٣ ستايلات للإعلانات: تايبو حركي + بينتو + زجاج.
 * الورق والاسكتش والخريطة مخفيين من الواجهة بس؛ مشاريع قديمة بيهم
 * بتفضل تترندر عادي لأن الكومبوزيشنز والسكينز موجودة.
 */
export const FOCUS_STYLE_IDS: StyleId[] = ['typo', 'bento', 'glass'];
export const HIDDEN_STYLE_IDS: StyleId[] = ['paper', 'doodle', 'map'];

/**
 * مشهد العرض لكل نمط من سلسلة متقن: نفس الكومبوزيشن اللي بيترندر من
 * سطر الأوامر، معروض ومصدَّر من الواجهة كمان.
 */
export const SHOWCASES: ShowcaseEntry[] = [
  {
    styleId: 'bento',
    name: 'شبكة بينتو',
    tagline: 'بطاقات وشبكة',
    Component: BentoShowcase as unknown as React.ComponentType<Record<string, unknown>>,
    durationInFrames: BENTO.durationSeconds * BENTO.fps,
    fps: BENTO.fps,
  },
  {
    styleId: 'paper',
    hidden: true,
    name: 'كولاج وقصاصات',
    tagline: 'ورق حقيقي',
    Component: PaperShowcase as unknown as React.ComponentType<Record<string, unknown>>,
    durationInFrames: PAPER.durationSeconds * PAPER.fps,
    fps: PAPER.fps,
  },
  {
    styleId: 'typo',
    name: 'تايبوغرافي حركي',
    tagline: 'الكلمة هي البطل',
    Component: KineticShowcase as unknown as React.ComponentType<Record<string, unknown>>,
    durationInFrames: KINETIC.durationSeconds * KINETIC.fps,
    fps: KINETIC.fps,
  },
  {
    styleId: 'map',
    hidden: true,
    name: 'خريطة وبيانات',
    tagline: 'المكان ثم المقدار',
    Component: DocumentaryShowcase as unknown as React.ComponentType<Record<string, unknown>>,
    durationInFrames: DOCUMENTARY.durationSeconds * DOCUMENTARY.fps,
    fps: DOCUMENTARY.fps,
  },
  {
    styleId: 'glass',
    name: 'زجاج ثلاثي الأبعاد',
    tagline: 'طبقات إيزومتريك',
    Component: GlassShowcase as unknown as React.ComponentType<Record<string, unknown>>,
    durationInFrames: GLASS.durationSeconds * GLASS.fps,
    fps: GLASS.fps,
  },
  {
    styleId: 'doodle',
    hidden: true,
    name: 'اسكتش ورقي',
    tagline: 'القلم بيفكر',
    Component: DoodleShowcase as unknown as React.ComponentType<Record<string, unknown>>,
    durationInFrames: DOODLE.durationSeconds * DOODLE.fps,
    fps: DOODLE.fps,
  },
];

export const showcaseSize = (format: ShowcaseFormat): {width: number; height: number} =>
  format === 'vertical' ? {width: 1080, height: 1920} : {width: 1920, height: 1080};

/** اللي بيظهر في المعرض والاختيار — المخفي برّه، والكل في SHOWCASES. */
export const VISIBLE_SHOWCASES: ShowcaseEntry[] = SHOWCASES.filter((entry) => !entry.hidden);
