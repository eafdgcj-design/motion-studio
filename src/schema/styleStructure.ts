import type {Scene, SceneType, Script, ScriptBeat, StyleId} from './project';
import {createId} from './project';

/**
 * بنية كل نمط من الستة: تسلسل المشاهد والأدوار وحدود النص اللي التكوين
 * البصري نفسه يقدر يعرضها من غير قصّ أو فراغ.
 *
 * دي المصدر الواحد اللي بيغذّي:
 *  - برومبت Gemini (نفس التسلسل والحدود بتتبعت للموديل)،
 *  - تظبيط/قصّ السكربت الراجع قبل المعاينة والرندر (fitScriptToStyle)،
 *  - توزيع مدد المشاهد على المدة المستهدفة (fitScenesToStyle).
 * كده السكربت والقالب مبيبعدوش عن بعض.
 */

export type SceneRole = {
  type: SceneType;
  /** اسم الدور بالعربي — بيظهر في البرومبت وفي محرر المشاهد. */
  role: string;
  /** توجيه كتابة للموديل: المشهد ده وظيفته إيه في النمط ده. */
  guidance: string;
  titleMax: number;
  subtitleMax: number;
  itemsMin: number;
  itemsMax: number;
  itemMax: number;
  /** المشهد محتاج رقم كبير (stat) أو لأ. */
  needsNumber?: boolean;
  /** وزن المدة النسبي داخل الفيديو. */
  weight: number;
};

export type StyleStructure = {
  styleId: StyleId;
  /** وصف قصير لروح النمط — بيروح لبرومبت Gemini. */
  brief: string;
  /** التسلسل القياسي (٤ مشاهد). الأعداد التانية بتتشتق منه. */
  roles: SceneRole[];
};

const role = (partial: SceneRole): SceneRole => partial;

export const STYLE_STRUCTURES: Partial<Record<StyleId, StyleStructure>> = {
  typo: {
    styleId: 'typo',
    brief:
      'تايبوغرافي حركي: الكلمة هي البطل. كل مشهد جملة واحدة قصيرة جدًا بتكبر وتملأ الكادر، وكلمة تأكيد واحدة بلون مختلف. مفيش قوائم طويلة ولا شرح.',
    roles: [
      role({type: 'title', role: 'الخطاف', guidance: 'جملة صادمة قصيرة، أول كلمتين فيهم هي الكلمة البطلة', titleMax: 26, subtitleMax: 30, itemsMin: 0, itemsMax: 2, itemMax: 22, weight: 0.95}),
      role({type: 'feature', role: 'التصعيد', guidance: 'ضربتان قصيرتان متوازيتان بعد العنوان، كل واحدة فكرة — القالب بيعرض ضربتين بس', titleMax: 24, subtitleMax: 26, itemsMin: 2, itemsMax: 2, itemMax: 20, weight: 1.1}),
      role({type: 'stat', role: 'الرقم', guidance: 'رقم واحد كبير هو الرسالة، والعنوان بيشرحه في كلمات قليلة', titleMax: 26, subtitleMax: 28, itemsMin: 0, itemsMax: 0, itemMax: 0, needsNumber: true, weight: 0.9}),
      role({type: 'cta', role: 'الدعوة', guidance: 'فعل أمر واحد + وسيلة تواصل قصيرة', titleMax: 22, subtitleMax: 34, itemsMin: 0, itemsMax: 0, itemMax: 0, weight: 0.95}),
    ],
  },
  bento: {
    styleId: 'bento',
    brief:
      'شبكة بينتو: بطاقات واجهة تتبدل أماكنها. المحتوى خطوات أو مقارنة أو مزايا متوازية تنفع شرائح قصيرة في خلايا شبكة، مع رقم كبير في بطاقة ملونة.',
    roles: [
      role({type: 'title', role: 'العنوان', guidance: 'اسم المنتج/العرض + سطر قيمة واحد', titleMax: 34, subtitleMax: 40, itemsMin: 0, itemsMax: 3, itemMax: 24, weight: 0.95}),
      role({type: 'feature', role: 'المزايا', guidance: '٣ مزايا متوازية الطول تنفع شرائح في الشبكة', titleMax: 30, subtitleMax: 36, itemsMin: 3, itemsMax: 3, itemMax: 26, weight: 1.2}),
      role({type: 'stat', role: 'الرقم', guidance: 'رقم إثبات واحد في البطاقة الملونة الكبيرة', titleMax: 30, subtitleMax: 36, itemsMin: 0, itemsMax: 2, itemMax: 24, needsNumber: true, weight: 0.9}),
      role({type: 'cta', role: 'الدعوة', guidance: 'خطوة تالية واحدة واضحة + رابط/وسيلة', titleMax: 28, subtitleMax: 40, itemsMin: 0, itemsMax: 0, itemMax: 0, weight: 0.95}),
    ],
  },
  paper: {
    styleId: 'paper',
    brief:
      'كولاج ورقي: قصة متسلسلة بصوت إنساني دافي على قصاصات ورق. جمل تحكي وتنتقل من لحظة للتانية، والنقاط قصاصات منفصلة.',
    roles: [
      role({type: 'title', role: 'الافتتاحية', guidance: 'جملة قصصية تفتح المشهد، كأنها مكتوبة على قصاصة', titleMax: 36, subtitleMax: 42, itemsMin: 0, itemsMax: 2, itemMax: 26, weight: 1}),
      role({type: 'bullets', role: 'المشكلة', guidance: '٣ لحظات/أوجاع قصيرة، كل واحدة قصاصة', titleMax: 30, subtitleMax: 30, itemsMin: 3, itemsMax: 3, itemMax: 28, weight: 1.2}),
      role({type: 'feature', role: 'التحول', guidance: '٣ خطوات/نتائج بعد الحل، بصوت دافي', titleMax: 30, subtitleMax: 36, itemsMin: 3, itemsMax: 3, itemMax: 28, weight: 1.2}),
      role({type: 'cta', role: 'الخاتمة', guidance: 'جملة ختامية دافية + وسيلة تواصل', titleMax: 30, subtitleMax: 40, itemsMin: 0, itemsMax: 0, itemMax: 0, weight: 0.95}),
    ],
  },
  map: {
    styleId: 'map',
    brief:
      'خريطة وبيانات: المكان أولًا ثم المقدار. سؤال، بعده سجلات بأسماء وأرقام حقيقية من الفكرة (مسافات/أعداد/مناطق)، ثم استنتاج واحد. ممنوع اختراع أرقام مش في الفكرة؛ لو مفيش أرقام خلي النقاط أسماء أماكن/خدمات بس.',
    roles: [
      role({type: 'title', role: 'السؤال', guidance: 'سؤال المكان/المقارنة اللي الخريطة هتجاوب عليه', titleMax: 38, subtitleMax: 40, itemsMin: 0, itemsMax: 0, itemMax: 0, weight: 0.95}),
      role({type: 'bullets', role: 'السجلات', guidance: '٣ سجلات بصيغة «الاسم الرقم» (مثال: الجامعة ٣ دقايق) من الفكرة نفسها', titleMax: 30, subtitleMax: 34, itemsMin: 3, itemsMax: 3, itemMax: 30, weight: 1.25}),
      role({type: 'stat', role: 'المقدار', guidance: 'أهم رقم/مسافة كاستنتاج بصري', titleMax: 32, subtitleMax: 38, itemsMin: 0, itemsMax: 0, itemMax: 0, needsNumber: true, weight: 0.9}),
      role({type: 'cta', role: 'الاستنتاج والدعوة', guidance: 'استنتاج واحد + خطوة تالية', titleMax: 34, subtitleMax: 40, itemsMin: 0, itemsMax: 0, itemMax: 0, weight: 0.95}),
    ],
  },
  glass: {
    styleId: 'glass',
    brief:
      'زجاج ثلاثي الأبعاد: إحساس منتج فاخر. عنوان قصير على طبقة، وثلاث تسميات قصيرة جدًا لطبقات المنتج/المزايا، بلا مبالغات.',
    roles: [
      role({type: 'title', role: 'البطل', guidance: 'اسم المنتج/العرض في كلمات قليلة + سطر فاخر', titleMax: 28, subtitleMax: 36, itemsMin: 0, itemsMax: 3, itemMax: 18, weight: 1}),
      role({type: 'feature', role: 'الطبقات', guidance: '٣ تسميات قصيرة جدًا (كلمة أو كلمتين) لطبقات/مزايا المنتج', titleMax: 26, subtitleMax: 32, itemsMin: 3, itemsMax: 3, itemMax: 18, weight: 1.15}),
      role({type: 'stat', role: 'الرقم', guidance: 'رقم جودة/إثبات واحد', titleMax: 28, subtitleMax: 34, itemsMin: 0, itemsMax: 0, itemMax: 0, needsNumber: true, weight: 0.9}),
      role({type: 'cta', role: 'الدعوة', guidance: 'دعوة هادية راقية + وسيلة', titleMax: 26, subtitleMax: 38, itemsMin: 0, itemsMax: 0, itemMax: 0, weight: 0.95}),
    ],
  },
  doodle: {
    styleId: 'doodle',
    brief:
      'اسكتش ورقي: القلم بيفكر بصوت عالي. سؤال، سطور سكريبت قصيرة، تصحيح ذاتي (فكرنا… لكن)، وزر فعل واحد. لغة بسيطة زي حد بيرسم على ورقة.',
    roles: [
      role({type: 'title', role: 'السؤال', guidance: 'سؤال مباشر يخلي المشاهد يكمل', titleMax: 34, subtitleMax: 38, itemsMin: 0, itemsMax: 2, itemMax: 26, weight: 0.95}),
      role({type: 'bullets', role: 'التفكير', guidance: '٣ سطور تفكير قصيرة، آخرها تصحيح/اكتشاف', titleMax: 28, subtitleMax: 34, itemsMin: 3, itemsMax: 3, itemMax: 30, weight: 1.2}),
      role({type: 'feature', role: 'الحل', guidance: '٣ خطوات الحل بلغة بسيطة', titleMax: 28, subtitleMax: 34, itemsMin: 3, itemsMax: 3, itemMax: 28, weight: 1.15}),
      role({type: 'cta', role: 'الضغطة', guidance: 'فعل واحد على الزر + سطر أخير', titleMax: 26, subtitleMax: 38, itemsMin: 0, itemsMax: 0, itemMax: 0, weight: 0.95}),
    ],
  },
};

export const isStructuredStyle = (styleId: StyleId): boolean => Boolean(STYLE_STRUCTURES[styleId]);

/**
 * عدد المشاهد حسب المدة: كل مشهد عرض (showcase) قوس حركة كامل مضغوط،
 * فالمشهد محتاج ٥ ثواني على الأقل عشان يتنفس. ١٥ث=٣، ٣٠ث=٤، ٤٥ث=٦.
 */
export const sceneCountForTarget = (targetSeconds: number): number => {
  if (targetSeconds <= 18) return 3;
  if (targetSeconds <= 36) return 4;
  return 6;
};

/** تسلسل الأدوار لعدد مشاهد معين، مشتق من التسلسل القياسي. */
export const rolesForCount = (styleId: StyleId, count: number): SceneRole[] => {
  const structure = STYLE_STRUCTURES[styleId];
  if (!structure) return [];
  const base = structure.roles;
  if (count <= 2) return [base[0], base[base.length - 1]];
  if (count === 3) return [base[0], base[1], base[base.length - 1]];
  if (count === 4) return [...base];
  // ٥+: بنكرر أدوار الوسط (feature/bullets/stat) بزوايا مختلفة قبل الدعوة.
  const middle = base.slice(1, -1);
  const roles: SceneRole[] = [base[0]];
  let i = 0;
  while (roles.length < count - 1) {
    roles.push(middle[i % middle.length]);
    i += 1;
  }
  roles.push(base[base.length - 1]);
  return roles;
};

const clean = (text: unknown): string =>
  typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';

/** قصّ على حد كلمة، من غير ما نسيب علامة قصّ في نص الفيديو. */
export const clampText = (text: string, max: number): string => {
  const value = clean(text);
  if (max <= 0 || [...value].length <= max) return max <= 0 ? '' : value;
  const cut = [...value].slice(0, max).join('');
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max * 0.55 ? cut.slice(0, lastSpace) : cut).trim().replace(/[،,:؛-]$/, '');
};

const clampNumber = (text: string): string => {
  const value = clean(text);
  // الرقم الكبير لازم يفضل قصير ومقروء: +120 / 3x / ٩٩٪ / ٣ دقايق
  return clampText(value, 10);
};

/**
 * يظبط سكربت راجع من Gemini (أو قالب جاهز) على بنية النمط:
 * عدد مشاهد بالظبط، أنواع/أدوار بالترتيب، حدود نص، نقاط بعددها،
 * ورقم كبير بس في مشهده. اللي ناقص بيتملى من عنوان/ملخص السكربت
 * بدل ما يفضل مشهد فاضي، والزيادة بتتشال مع الحفاظ على الدعوة الأخيرة.
 */
export const fitBeatsToStyle = (script: Script, styleId: StyleId, targetSeconds: number): ScriptBeat[] => {
  const count = sceneCountForTarget(targetSeconds);
  const roles = rolesForCount(styleId, count);
  if (roles.length === 0) return script.beats;

  const source = [...script.beats];
  // لو فيه مشاهد زيادة: خد الأول والوسط والدعوة الأخيرة، مش أول N وخلاص
  // (القصّ الأعمى كان بيضيّع مشهد الدعوة).
  let picked: ScriptBeat[];
  if (source.length <= count) {
    picked = source;
  } else {
    const last = source[source.length - 1];
    const middle = source.slice(1, -1);
    picked = [source[0]];
    let i = 0;
    while (picked.length < count - 1 && i < middle.length) {
      picked.push(middle[i]);
      i += 1;
    }
    picked.push(last);
  }

  const fallbackTitle = clampText(script.title || script.logline || 'فكرة الفيديو', 34);
  const fallbackLine = clampText(script.logline || script.title || '', 40);

  return roles.map((roleDef, index) => {
    const beat = picked[index];
    const title = clampText(beat?.title || (index === 0 ? fallbackTitle : fallbackLine || fallbackTitle), roleDef.titleMax);
    const subtitle = clampText(beat?.subtitle || (index === 0 ? fallbackLine : ''), roleDef.subtitleMax);
    let items = (beat?.items ?? []).map((item) => clampText(item, roleDef.itemMax)).filter(Boolean);
    if (items.length < roleDef.itemsMin) {
      // املأ من السطر التوضيحي/العنوان بدل نقاط مخترعة عامة.
      const pool = [subtitle, title, fallbackLine].filter(Boolean);
      for (const candidate of pool) {
        if (items.length >= roleDef.itemsMin) break;
        const value = clampText(candidate, roleDef.itemMax);
        if (value && !items.includes(value)) items.push(value);
      }
    }
    items = items.slice(0, roleDef.itemsMax);
    const bigNumber = roleDef.needsNumber ? clampNumber(beat?.bigNumber || '') : '';
    return {
      type: roleDef.type,
      title: title || fallbackTitle,
      subtitle,
      items,
      bigNumber,
    };
  });
};

export const fitScriptToStyle = (script: Script, styleId: StyleId, targetSeconds: number): Script => ({
  ...script,
  title: clampText(script.title, 48) || 'سيناريو',
  logline: clampText(script.logline, 90),
  beats: fitBeatsToStyle(script, styleId, targetSeconds),
});

/**
 * سكربت مظبوط -> مشاهد بمدد موزونة مجموعها المدة المستهدفة بالظبط.
 * (قبل كده كل مشهد كان ٤–٥ ثواني ثابتة ففيديو الـ٣٠ ثانية بيطلع ١٨.)
 */
export const scenesFromFittedScript = (script: Script, styleId: StyleId, targetSeconds: number): Scene[] => {
  const fitted = fitScriptToStyle(script, styleId, targetSeconds);
  const roles = rolesForCount(styleId, fitted.beats.length);
  const weights = fitted.beats.map((beat, index) => roles[index]?.weight ?? 1);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  let assigned = 0;
  return fitted.beats.map((beat, index) => {
    const isLast = index === fitted.beats.length - 1;
    const raw = isLast
      ? targetSeconds - assigned
      : Math.round(((targetSeconds * weights[index]) / totalWeight) * 2) / 2;
    const seconds = Math.min(10, Math.max(3, raw));
    assigned += seconds;
    return {
      id: createId('scene'),
      type: beat.type,
      seconds,
      title: beat.title,
      subtitle: beat.subtitle ?? '',
      items: beat.items ?? [],
      bigNumber: beat.bigNumber ?? '',
      imageUrl: '',
    };
  });
};

/** وصف البنية لبرومبت Gemini: نفس الأدوار والحدود اللي هيتظبط عليها الرد. */
export const structurePrompt = (styleId: StyleId, targetSeconds: number): string => {
  const structure = STYLE_STRUCTURES[styleId];
  if (!structure) return '';
  const count = sceneCountForTarget(targetSeconds);
  const roles = rolesForCount(styleId, count);
  const lines = roles.map((roleDef, index) => {
    const items =
      roleDef.itemsMax > 0
        ? `items: من ${roleDef.itemsMin} لـ ${roleDef.itemsMax} نقطة، كل نقطة ${roleDef.itemMax} حرف كحد أقصى`
        : 'items: فاضية []';
    const number = roleDef.needsNumber ? 'bigNumber: رقم قصير من الفكرة (مثال +120 أو 3x)' : 'bigNumber: فاضي ""';
    return `${index + 1}. type="${roleDef.type}" (${roleDef.role}): ${roleDef.guidance}. title ${roleDef.titleMax} حرف كحد أقصى، subtitle ${roleDef.subtitleMax} حرف كحد أقصى، ${items}، ${number}.`;
  });
  return [
    `النمط البصري: ${structure.brief}`,
    `كل سيناريو ${count} مشاهد بالظبط بالترتيب والأدوار دي (متغيّرش الترتيب ولا الأنواع):`,
    ...lines,
    'الحدود دي حدود شاشة حقيقية: النص الأطول هيتقص، فاكتب أقصر منها.',
  ].join('\n');
};
