import type {Scene} from '../../schema/project';
import type {KineticContent} from './kinetic.config';
import type {DocContent, DocRecord} from './documentary.config';
import type {GlassContent} from './glass.config';
import type {DoodleContent} from './doodle.config';

/**
 * من مشهد المستخدم (عنوان/سطر/نقاط/رقم) لكل نمط من الستة.
 *
 * كل نمط بيفضل بنفس ألوانه وخطوطه وحركته، والفروق هنا بس في: أي حقل بياخد
 * أي جزء من كلام المستخدم. مفيش نص ثابت بيدخل فيديو المستخدم.
 */

const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();

const words = (text: string): string[] => clean(text).split(' ').filter(Boolean);

/** أهم كلمة/كلمتين في العنوان — بتستخدم كعنوان بطل في التايبوغرافي. */
export const keyword = (title: string, max = 2): string => {
  const list = words(title);
  if (list.length === 0) return clean(title) || 'فكرة';
  return list.slice(0, Math.min(max, list.length)).join(' ');
};

/** الجزء الباقي من العنوان بعد الكلمة البطلة. */
const rest = (title: string, max = 2): string => {
  const list = words(title);
  return list.slice(Math.min(max, list.length)).join(' ');
};

const first = (items: string[], index: number, fallback = ''): string => clean(items[index] ?? '') || fallback;

export const kineticFromScene = (scene: Scene): KineticContent => {
  const items = scene.items.map(clean).filter(Boolean);
  // مشهد الدعوة: وسيلة التواصل (subtitle) هي الضربة الأخيرة اللي بتفضل
  // على الشاشة، مش همسة بتختفي في النص — الرابط لازم يفضل مقروء لآخر فريم.
  if (scene.type === 'cta' && clean(scene.subtitle)) {
    return {
      hero: keyword(scene.title),
      whisper: rest(scene.title) || first(items, 0),
      lesson: first(items, 0) || rest(scene.title),
      accent: clean(scene.subtitle),
      styleName: 'Kinetic Typography',
      styleNameAr: 'تايبوغرافي حركي',
    };
  }
  return {
    hero: keyword(scene.title),
    whisper: clean(scene.subtitle) || rest(scene.title) || first(items, 0),
    lesson: first(items, 0) || rest(scene.title),
    accent: clean(scene.bigNumber) || first(items, 1) || words(scene.title).slice(-1)[0] || keyword(scene.title, 1),
    styleName: 'Kinetic Typography',
    styleNameAr: 'تايبوغرافي حركي',
  };
};

export type BentoSceneContent = {
  /** السطر اللي بيتكتب حرف حرف في بطاقة السكريبت. */
  prompt: string;
  /** التعليق اللي على مشهد المعاينة. */
  caption: string;
  /** النقاط اللي بتظهر كشرائح. */
  chips: string[];
  /** الرقم الكبير لو المشهد فيه رقم. */
  bigNumber: string;
};

export const bentoFromScene = (scene: Scene): BentoSceneContent => ({
  prompt: clean(scene.title),
  caption: clean(scene.subtitle) || clean(scene.bigNumber) || first(scene.items.map(clean).filter(Boolean), 0) || clean(scene.title),
  chips: scene.items.map(clean).filter(Boolean).slice(0, 4),
  bigNumber: clean(scene.bigNumber),
});

export type PaperSceneContent = {
  title: string;
  caption: string;
  items: string[];
};

export const paperFromScene = (scene: Scene): PaperSceneContent => ({
  title: clean(scene.title),
  caption: clean(scene.subtitle) || clean(scene.bigNumber),
  items: scene.items.map(clean).filter(Boolean).slice(0, 3),
});

/** أرقام عربية مشرقية/مغربية -> قيمة: «الجامعة ٣ دقايق» -> {name:'الجامعة', value:3}. */
const DIGITS: Record<string, string> = {
  '٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9',
  '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9',
};
const splitNumber = (text: string): {name: string; value: number} => {
  const found = clean(text).match(/([0-9٠-٩۰-۹]+(?:[.,٫][0-9٠-٩۰-۹]+)?)/);
  if (!found || found.index === undefined) return {name: clean(text), value: 0};
  const normalized = [...found[1]].map((ch) => DIGITS[ch] ?? ch).join('').replace('٫', '.').replace(',', '.');
  const value = Number(normalized);
  const before = clean(text).slice(0, found.index).replace(/[-–—:،]\s*$/, '').trim();
  const after = clean(text).slice(found.index + found[1].length).replace(/^[-–—:،%٪x×]\s*/, '').trim();
  return {name: before || after || clean(text), value: Number.isFinite(value) ? Math.abs(value) : 0};
};

/**
 * سجلات الخريطة: النقاط اللي فيها رقم بتتحول لسجلات حقيقية.
 * لو مفيش أرقام خالص، الأرقام بتتشال من العرض بدل ما نخترعها.
 */
export const recordsFromScene = (scene: Scene): {records: DocRecord[]; hasValues: boolean} => {
  const items = scene.items.map(clean).filter(Boolean).slice(0, 4);
  const parsed = items.map(splitNumber);
  const hasValues = parsed.some((entry) => entry.value > 0);
  const names = hasValues
    ? parsed.map((entry) => entry.name)
    : items.length > 0
      ? items
      : words(scene.title).slice(0, 3);
  const positions: Array<[number, number]> = [
    [0.62, 0.34],
    [0.3, 0.58],
    [0.74, 0.66],
    [0.46, 0.42],
  ];
  const records: DocRecord[] = names.map((name, index) => ({
    id: `rec-${index}`,
    name,
    x: positions[index % positions.length][0],
    y: positions[index % positions.length][1],
    value: hasValues ? Math.max(1, parsed[index]?.value ?? 0) : 1,
  }));
  return {records, hasValues};
};

export const documentaryFromScene = (scene: Scene, base: DocContent): DocContent => {
  const {records, hasValues} = recordsFromScene(scene);
  return {
    ...base,
    question: clean(scene.title),
    records,
    conclusion: clean(scene.subtitle) || clean(scene.bigNumber) || clean(scene.title),
    // مفيش نصوص مثال العرض في فيديو المستخدم.
    source: '',
    keyLabel: hasValues ? 'مساحة الدائرة = القيمة' : 'مساحات متساوية',
    disclaimer: '',
    unit: '',
  };
};

export const glassFromScene = (scene: Scene): GlassContent => {
  const items = scene.items.map(clean).filter(Boolean);
  return {
    title: clean(scene.title),
    edgeLabel: clean(scene.bigNumber) || clean(scene.subtitle) || keyword(scene.title, 1),
    capLabel: first(items, 0) || keyword(scene.title, 1),
    coreLabel: first(items, 1) || first(words(scene.subtitle), 0) || keyword(scene.title, 1),
    baseLabel: first(items, 2) || clean(scene.subtitle) || keyword(scene.title, 1),
    styleName: '3D Glass & Isometric',
    styleNameAr: 'زجاج ثلاثي الأبعاد',
  };
};

export const doodleFromScene = (scene: Scene): DoodleContent => {
  const items = scene.items.map(clean).filter(Boolean);
  const lines = [clean(scene.subtitle), ...items].filter(Boolean).slice(0, 3);
  return {
    question: clean(scene.title),
    scriptLines: lines.length > 0 ? lines : [clean(scene.title)],
    buttonLabel: clean(scene.bigNumber) || (scene.type === 'cta' ? keyword(scene.title, 2) : 'ابدأ'),
    farNote: scene.type === 'cta' ? '' : 'بعيد',
    successNote: clean(scene.subtitle) || 'تمام، وصلت',
    styleName: 'Doodle & UI Sketch',
    styleNameAr: 'اسكتش ورقي',
  };
};
