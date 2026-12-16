import type {VisualType} from '../../src/schema/storyboard';
import {VISUAL_TYPES} from '../../src/schema/storyboard';

/** أسماء عربية لأنواع الفيجوال في محرر الستوري بورد — وصف للي هيظهر فعلًا. */
export const VISUAL_LABELS: Record<VisualType, {name: string; hint: string}> = {
  'hero-word': {name: 'كلمة بطلة', hint: 'عنوان ضخم يملأ الشاشة'},
  'stat-counter': {name: 'عدّاد رقم', hint: 'رقم كبير بيعدّ لفوق'},
  checklist: {name: 'قائمة مزايا', hint: 'نقاط بعلامات صح'},
  comparison: {name: 'مقارنة', hint: 'قبل/بعد أو إحنا/غيرنا'},
  'map-route': {name: 'خريطة ومسار', hint: 'مكان وطريق مرسوم'},
  'card-stack': {name: 'كروت متراكبة', hint: 'بطاقات بتتقلب ورا بعض'},
  'chart-bars': {name: 'أعمدة بيانية', hint: 'أرقام بتطلع كأعمدة'},
  quote: {name: 'اقتباس', hint: 'جملة كبيرة بهدوء'},
  photo: {name: 'صورة كاملة', hint: 'صورتك تملأ الشاشة'},
  offer: {name: 'عرض وخصم', hint: 'رقم العرض بانفجار بصري'},
  stars: {name: 'تقييم نجوم', hint: 'نجوم وآراء عملاء'},
  phone: {name: 'موبايل وتطبيق', hint: 'لقطة شاشة جوه موبايل'},
  logo: {name: 'لوجو', hint: 'شعارك في النص'},
  countdown: {name: 'عدّ تنازلي', hint: 'أرقام بتنزل بسرعة'},
  slider: {name: 'قبل وبعد', hint: 'صورتين بمنزلق'},
  spotlight: {name: 'تسليط ضوء', hint: 'صورة أو منتج في دايرة ضوء'},
  cta: {name: 'دعوة أخيرة', hint: 'الخطوة الجاية والرابط'},
};

export const VISUAL_OPTIONS: Array<{id: VisualType; name: string; hint: string}> = VISUAL_TYPES.map(
  (id) => ({id, ...VISUAL_LABELS[id]}),
);

/** الفيجوالز اللي الرندرر بيوزّع عليها صور المشروع تلقائيًا لو البيت مش معلّن imageIndex (نفس قائمة DynamicVideo). */
export const IMAGE_VISUALS: ReadonlySet<VisualType> = new Set([
  'photo',
  'phone',
  'logo',
  'slider',
  'spotlight',
  'stars',
]);
