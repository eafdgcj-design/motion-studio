import type {StyleId} from '../../src/schema/project';
import {MUTQIN_STYLES, STYLE_META} from '../../src/schema/project';

/**
 * تركيز موشنا على ٣ لغات بصرية للإعلانات: تايبو حركي، بينتو، زجاج.
 * الورق والاسكتش والخريطة مخفيين من الاختيار بس — كودهم ورندرهم
 * موجودين، والمشاريع القديمة بيهم بتفضل شغالة زي ما هي.
 */
export const FOCUS_STYLE_IDS: StyleId[] = ['typo', 'bento', 'glass'];

export type FocusStyle = (typeof MUTQIN_STYLES)[number];

export const FOCUS_STYLES: FocusStyle[] = FOCUS_STYLE_IDS.map(
  (id) => MUTQIN_STYLES.find((style) => style.id === id) as FocusStyle,
).filter(Boolean);

export const isFocusStyle = (styleId: StyleId): boolean => FOCUS_STYLE_IDS.includes(styleId);

/** اسم أي ستايل (مركّز أو قديم) للعرض. */
export const styleName = (styleId: string): string =>
  MUTQIN_STYLES.find((style) => style.id === styleId)?.name ??
  STYLE_META.find((style) => style.id === styleId)?.name ??
  styleId;
