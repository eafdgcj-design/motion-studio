import type {HookKind, TransitionKind, VisualType} from '../../src/schema/storyboard';
import {TRANSITIONS, VISUAL_TYPES} from '../../src/schema/storyboard';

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

/** أسماء عربية لانتقالات دخول المشهد في محرر الستوري بورد. */
export const TRANSITION_LABELS: Record<TransitionKind, {name: string; hint: string}> = {
  none: {name: 'بدون انتقال', hint: 'المشهد الأول بيفتح الفيديو على طول'},
  fade: {name: 'تلاشي ناعم', hint: 'دخول هادي بيذوب من المشهد اللي قبله'},
  blur: {name: 'تمويه زجاجي', hint: 'المشهد بيظهر من ضبابية زجاجية ناعمة'},
  sweep: {name: 'مسح ضوئي', hint: 'لمعة بتمسح الشاشة وتكشف المشهد'},
  wipe: {name: 'مسح', hint: 'ستارة بتمسح الشاشة للمشهد الجديد'},
  push: {name: 'دفع', hint: 'المشهد الجديد بيزق القديم بره الكادر'},
  zoom: {name: 'تقريب', hint: 'دخول بزوم سريع يركز على المشهد'},
  cut: {name: 'قطع حاد', hint: 'تبديل فوري على الإيقاع، من غير تمهيد'},
  shape: {name: 'أشكال', hint: 'أشكال بتغطي الشاشة وتكشف المشهد الجديد'},
  shuffle: {name: 'خلط كروت', hint: 'كروت بتتخلط وتترتب على المشهد الجديد'},
};

export const TRANSITION_OPTIONS: Array<{id: TransitionKind; name: string; hint: string}> =
  TRANSITIONS.map((id) => ({id, ...TRANSITION_LABELS[id]}));

/** الفيجوالز اللي الرندرر بيوزّع عليها صور المشروع تلقائيًا لو البيت مش معلّن imageIndex (نفس قائمة DynamicVideo). */
export const IMAGE_VISUALS: ReadonlySet<VisualType> = new Set([
  'photo',
  'phone',
  'logo',
  'slider',
  'spotlight',
  'stars',
]);

/** أسماء عربية لأنواع الهوك في محرر الستوري بورد. */
export const HOOK_LABELS: Record<HookKind, {name: string; hint: string}> = {
  question: {name: 'سؤال يلمس المشاهد', hint: 'سؤال بيخلي اللي بيقلّب يقف ويجاوب في دماغه'},
  number: {name: 'رقم صادم', hint: 'رقم أو نسبة من الفكرة نفسها، من غير اختراع'},
  result: {name: 'النتيجة المرغوبة', hint: 'اللي المشاهد هيكسبه، من أول فريم'},
  pain: {name: 'الوجع الحقيقي', hint: 'المشكلة اللي بيحسها كل يوم، بصياغة حادة'},
};
