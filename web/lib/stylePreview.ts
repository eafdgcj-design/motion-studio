import {skinFor} from '../../src/compositions/scenes/skins';
import type {StyleId} from '../../src/schema/project';

/**
 * معاينة مصغّرة لأي نمط: بتاخد ألوان السكين الحقيقية (سطح + لون التمييز)
 * بدل الجراديانت القديم، فأي كارت نمط في الواجهة بيشبه الفيديو اللي هيطلع.
 */
export const previewStyle = (styleId: string): {background: string; color: string} => {
  const skin = skinFor(styleId as StyleId) ?? skinFor('bento');
  if (!skin) return {background: '#14150F', color: '#F0F2ED'};
  return {
    background: `linear-gradient(158deg, ${skin.surface} 0%, ${skin.surface} 56%, ${skin.accent} 56%, ${skin.accent} 100%)`,
    color: skin.ink,
  };
};
