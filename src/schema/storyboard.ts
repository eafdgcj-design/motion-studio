/**
 * ستوري بورد ديناميكي: Gemini بيخرج كل بيت (مشهد) بنفسه — بيختار نوع
 * الفيجوال والحركة والانتقال والمؤثر الصوتي حسب معنى المحتوى، بدل ما
 * القالب يفرض نفس النمط على أي سكربت. الرندرر بيقرأ البيتز دي ويرسم
 * كل واحدة حسب الـvisual بتاعها.
 *
 * الملف ده مالوش أي imports (ولا من project.ts) عشان ميعملش دورات:
 * الأنواع بنيوية بس، وأي مصدر (Gemini، سكربت قديم، JSON محفوظ) بيعدي
 * على fitStoryboard قبل ما يوصل للرندر.
 */

export const VISUAL_TYPES = [
  'hero-word',
  'stat-counter',
  'checklist',
  'comparison',
  'map-route',
  'card-stack',
  'chart-bars',
  'quote',
  'cta',
] as const;
export type VisualType = (typeof VISUAL_TYPES)[number];

export const MOTION_KINDS = [
  'rise',
  'pop',
  'slide',
  'draw',
  'count',
  'flip',
  'zoom',
  'stagger',
] as const;
export type MotionKind = (typeof MOTION_KINDS)[number];

export const TRANSITIONS = ['fade', 'wipe', 'push', 'zoom', 'none'] as const;
export type TransitionKind = (typeof TRANSITIONS)[number];

export const SFX_CUES = [
  'whoosh',
  'pop',
  'riser',
  'impact',
  'shimmer',
  'chime',
  'pencil',
  'tick',
  'pin',
  'click',
  'tone',
  'thud',
  'rustle',
  'tear',
  'none',
] as const;
export type SfxCue = (typeof SFX_CUES)[number];

export type StoryboardItem = {label: string; value?: string; note?: string};

export type StoryboardBeat = {
  id: string;
  /** وظيفة البيت في الحكاية (خطاف/مشكلة/حل/دعوة...) — للتوجيه والتحرير. */
  purpose: string;
  /** سطر التعليق الصوتي بالمصري، زي ما هيتقال بالظبط. */
  spoken: string;
  /** العنوان القصير اللي على الشاشة (مش جملة التعليق كاملة). */
  headline: string;
  subline: string;
  visual: VisualType;
  items: StoryboardItem[];
  /** الرقم الكبير لبيتز stat-counter/chart-bars، فاضي في غيرها. */
  bigValue: string;
  /** كلمة من الـheadline تتأكد بلون/حركة مختلفة. */
  emphasis: string;
  motion: MotionKind;
  transition: TransitionKind;
  sfx: SfxCue;
  /** وزن الأهمية النسبي 0.5..2 — بيأثر على توزيع المدة. */
  weight: number;
  /** مدة البيت بالثواني، مشتقة من طول الـspoken ومظبوطة على الهدف. */
  seconds: number;
};

export type Storyboard = {title: string; logline: string; beats: StoryboardBeat[]};

/** حدود شاشة حقيقية — النص الأطول هيتقص في الرندر، فبنقصه هنا على حد كلمة. */
const HEADLINE_MAX = 42;
const SUBLINE_MAX = 60;
const SPOKEN_MAX = 240;
const ITEMS_MAX = 4;
const ITEM_LABEL_MAX = 34;
const ITEM_VALUE_MAX = 16;
const ITEM_NOTE_MAX = 40;
const PURPOSE_MAX = 40;
const EMPHASIS_MAX = 34;
const BIG_VALUE_MAX = 16;
const TITLE_MAX = 48;
const LOGLINE_MAX = 90;
const BEATS_MAX = 8;

/** إيقاع التعليق المصري: ~13 حرف في الثانية، وحد أدنى يخلي البيت يتنفس. */
const CHARS_PER_SECOND = 13;
const MIN_SECONDS = 2.2;
const CTA_MIN_SECONDS = 3;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const clean = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';

/** قصّ على حد كلمة، من غير علامة قصّ تظهر في نص الفيديو. */
const clampText = (value: unknown, max: number): string => {
  const text = clean(value);
  if (max <= 0) return '';
  if ([...text].length <= max) return text;
  const cut = [...text].slice(0, max).join('');
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max * 0.55 ? cut.slice(0, lastSpace) : cut)
    .trim()
    .replace(/[،,:؛-]$/, '');
};

const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): T | null =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : null;

const clampWeight = (value: unknown): number => {
  const weight = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(weight)) return 1;
  return Math.min(2, Math.max(0.5, weight));
};

/** حركة ومؤثر افتراضيين يناسبوا الفيجوال لو الموديل مبعتهمش أو بعتهم غلط. */
const DEFAULT_MOTION: Record<VisualType, MotionKind> = {
  'hero-word': 'rise',
  'stat-counter': 'count',
  checklist: 'stagger',
  comparison: 'slide',
  'map-route': 'draw',
  'card-stack': 'flip',
  'chart-bars': 'rise',
  quote: 'rise',
  cta: 'pop',
};

const DEFAULT_SFX: Record<VisualType, SfxCue> = {
  'hero-word': 'whoosh',
  'stat-counter': 'tick',
  checklist: 'tick',
  comparison: 'whoosh',
  'map-route': 'pin',
  'card-stack': 'pop',
  'chart-bars': 'tick',
  quote: 'shimmer',
  cta: 'chime',
};

const fitItems = (raw: unknown): StoryboardItem[] => {
  if (!Array.isArray(raw)) return [];
  const items: StoryboardItem[] = [];
  for (const entry of raw) {
    // بنقبل النص الصريح كمان (سكربتات قديمة items فيها string[]).
    const record: Record<string, unknown> = isRecord(entry) ? entry : {label: entry};
    const label = clampText(record.label, ITEM_LABEL_MAX);
    if (!label) continue;
    const item: StoryboardItem = {label};
    const value = clampText(record.value, ITEM_VALUE_MAX);
    if (value) item.value = value;
    const note = clampText(record.note, ITEM_NOTE_MAX);
    if (note) item.note = note;
    items.push(item);
    if (items.length >= ITEMS_MAX) break;
  }
  return items;
};

/**
 * مدة كل بيت من طول كلامه، ولو فيه مدة مستهدفة بنوزعها بنفس النسب
 * (الوزن بيكبّر/يصغّر حصة البيت) مع احترام الحد الأدنى لكل بيت طول
 * ما الهدف يسمح. لو الهدف أصغر من مجموع الحدود الدنيا بنتناسب على
 * الهدف بالظبط — المجموع الكلي أهم من الحد الأدنى في الحالة دي.
 */
const assignSeconds = (beats: StoryboardBeat[], targetSeconds?: number): void => {
  const raw = beats.map((beat) => {
    const spokenChars = [...beat.spoken].length;
    const floor = beat.visual === 'cta' ? CTA_MIN_SECONDS : MIN_SECONDS;
    return Math.max(floor, spokenChars / CHARS_PER_SECOND);
  });
  const target =
    typeof targetSeconds === 'number' && Number.isFinite(targetSeconds) && targetSeconds > 0
      ? Math.min(180, Math.max(3, targetSeconds))
      : null;

  if (target === null) {
    beats.forEach((beat, i) => {
      beat.seconds = Math.round(raw[i] * 100) / 100;
    });
    return;
  }

  const floors = beats.map((beat) => (beat.visual === 'cta' ? CTA_MIN_SECONDS : MIN_SECONDS));
  const floorTotal = floors.reduce((sum, floor) => sum + floor, 0);
  const shares = raw.map((seconds, i) => seconds * beats[i].weight);

  let seconds: number[];
  if (target < floorTotal) {
    const total = shares.reduce((sum, share) => sum + share, 0) || 1;
    seconds = shares.map((share) => (target * share) / total);
  } else {
    // توزيع تناسبي، واللي ينزل تحت حده الأدنى بيتثبت عليه والباقي
    // بيكمل توزيع على الباقيين لحد ما الكل يستقر.
    seconds = new Array<number>(beats.length).fill(0);
    let remaining = target;
    let open = beats.map((_, i) => i);
    while (open.length > 0) {
      const total = open.reduce((sum, i) => sum + shares[i], 0) || 1;
      const below = open.filter((i) => (remaining * shares[i]) / total < floors[i]);
      if (below.length === 0) {
        for (const i of open) seconds[i] = (remaining * shares[i]) / total;
        break;
      }
      for (const i of below) {
        seconds[i] = floors[i];
        remaining -= floors[i];
      }
      open = open.filter((i) => !below.includes(i));
    }
  }

  let assigned = 0;
  beats.forEach((beat, i) => {
    const isLast = i === beats.length - 1;
    const value = isLast ? target - assigned : Math.round(seconds[i] * 100) / 100;
    beat.seconds = Math.max(0.1, Math.round(value * 100) / 100);
    assigned += beat.seconds;
  });
};

/**
 * تظبيط ستوري بورد راجع من Gemini (أو أي JSON) على حدود المحرك:
 * enums صالحة ببدائل حسب الموضع (الأول hero-word والأخير cta دايمًا)،
 * نصوص مقصوصة على حدود الشاشة، ومدد مشتقة من طول التعليق.
 * بيرجع null لو مفيش ولا بيت صالح، ومبيضربش أبدًا مهما كان الإدخال.
 */
export const fitStoryboard = (
  raw: unknown,
  opts?: {targetSeconds?: number; fallbackTitle?: string},
): Storyboard | null => {
  try {
    if (!isRecord(raw) || !Array.isArray(raw.beats)) return null;

    const source = raw.beats.filter(isRecord);
    if (source.length === 0) return null;
    // زيادة عن الحد: بنحافظ على الأول والأخير (الدعوة) ونقص من الوسط.
    const picked =
      source.length <= BEATS_MAX
        ? source
        : [...source.slice(0, BEATS_MAX - 1), source[source.length - 1]];

    const beats: StoryboardBeat[] = [];
    const usedIds = new Set<string>();
    picked.forEach((entry, index) => {
      const isFirst = index === 0;
      const isLast = index === picked.length - 1;
      // أسماء بديلة من السكربت القديم (title/subtitle/bigNumber) مقبولة.
      let headline = clampText(entry.headline ?? entry.title, HEADLINE_MAX);
      const subline = clampText(entry.subline ?? entry.subtitle, SUBLINE_MAX);
      let spoken = clampText(entry.spoken, SPOKEN_MAX);
      const items = fitItems(entry.items);
      const bigValue = clampText(entry.bigValue ?? entry.bigNumber, BIG_VALUE_MAX);

      if (!headline && !spoken) return; // بيت فاضي ملوش لازمة
      if (!headline) headline = clampText(spoken.split(/[.!؟،]/)[0], HEADLINE_MAX) || clampText(spoken, HEADLINE_MAX);
      if (!spoken) {
        spoken = clampText(
          [headline, subline, ...items.map((item) => item.label)].filter(Boolean).join('، '),
          SPOKEN_MAX,
        );
      }

      let visual = oneOf(entry.visual, VISUAL_TYPES);
      if (!visual) {
        if (isLast) visual = 'cta';
        else if (isFirst) visual = 'hero-word';
        else if (bigValue) visual = 'stat-counter';
        else if (items.length > 0) visual = 'checklist';
        else visual = 'hero-word';
      }
      if (isLast) visual = 'cta'; // آخر بيت دعوة دايمًا مهما قال الموديل

      let id = clampText(entry.id, 64).replace(/\s+/g, '-');
      if (!id || usedIds.has(id)) id = `beat-${index + 1}`;
      if (usedIds.has(id)) id = `${id}-${index + 1}`;
      usedIds.add(id);

      beats.push({
        id,
        purpose: clampText(entry.purpose, PURPOSE_MAX),
        spoken,
        headline,
        subline,
        visual,
        items,
        bigValue,
        emphasis: clampText(entry.emphasis, EMPHASIS_MAX),
        motion: oneOf(entry.motion, MOTION_KINDS) ?? DEFAULT_MOTION[visual],
        transition: oneOf(entry.transition, TRANSITIONS) ?? (isFirst ? 'none' : 'fade'),
        sfx: oneOf(entry.sfx, SFX_CUES) ?? DEFAULT_SFX[visual],
        weight: clampWeight(entry.weight),
        seconds: 0, // بتتحسب تحت بعد ما كل البيتز تتجمع
      });
    });

    if (beats.length === 0) return null;
    // لو بيتز فاضية اتشالت من الآخر، الجديد الأخير لازم يبقى دعوة برضه.
    beats[beats.length - 1].visual = 'cta';

    assignSeconds(beats, opts?.targetSeconds);

    return {
      title:
        clampText(raw.title, TITLE_MAX) ||
        clampText(opts?.fallbackTitle, TITLE_MAX) ||
        beats[0].headline,
      logline: clampText(raw.logline, LOGLINE_MAX),
      beats,
    };
  } catch {
    return null;
  }
};

type ScriptLike = {
  title: string;
  logline: string;
  beats: Array<{
    type: string;
    title: string;
    subtitle?: string;
    items?: string[];
    bigNumber?: string;
  }>;
};

const VISUAL_FOR_BEAT_TYPE: Record<string, VisualType> = {
  title: 'hero-word',
  stat: 'stat-counter',
  feature: 'checklist',
  bullets: 'checklist',
  cta: 'cta',
};

const looksLikeLink = (text: string): boolean =>
  /(https?:\/\/|www\.|\.(app|com|net|io|co|eg)\b|@)/i.test(text);

/**
 * سكربت قديم (beats بأنواع المشاهد) -> ستوري بورد، عشان المشاريع
 * والسكربتات اللي من غير إخراج Gemini تشتغل على نفس المحرك.
 */
export const storyboardFromScript = (script: ScriptLike, targetSeconds?: number): Storyboard => {
  const source = Array.isArray(script?.beats) ? script.beats : [];
  const beats = source.map((beat) => {
    const subtitle = clean(beat.subtitle);
    const items = (Array.isArray(beat.items) ? beat.items : []).filter((item) => clean(item));
    const spokenParts = [clean(beat.title)];
    if (beat.type === 'stat' && clean(beat.bigNumber)) spokenParts.push(clean(beat.bigNumber));
    if (subtitle && !looksLikeLink(subtitle)) spokenParts.push(subtitle);
    for (const item of items) {
      if (!looksLikeLink(item)) spokenParts.push(clean(item));
    }
    if (beat.type === 'cta' && looksLikeLink(subtitle)) spokenParts.push('الرابط قدامك على الشاشة');
    return {
      purpose: clean(beat.type),
      spoken: spokenParts.filter(Boolean).join('، '),
      headline: clean(beat.title),
      subline: subtitle,
      visual: VISUAL_FOR_BEAT_TYPE[beat.type] ?? 'hero-word',
      items: items.map((label) => ({label: clean(label)})),
      bigValue: clean(beat.bigNumber),
      emphasis: '',
      weight: beat.type === 'feature' || beat.type === 'bullets' ? 1.15 : 1,
    };
  });

  const board = fitStoryboard(
    {title: script?.title, logline: script?.logline, beats},
    {targetSeconds, fallbackTitle: script?.title},
  );
  if (board) return board;

  // سكربت فاضي: بيت دعوة واحد من العنوان بدل ما نرجع حاجة مكسورة.
  const fallback = fitStoryboard(
    {
      title: script?.title,
      logline: script?.logline,
      beats: [
        {
          purpose: 'cta',
          spoken: clean(script?.title) || 'فكرة الفيديو',
          headline: clean(script?.title) || 'فكرة الفيديو',
          subline: clean(script?.logline),
          visual: 'cta',
          items: [],
          bigValue: '',
          emphasis: '',
          weight: 1,
        },
      ],
    },
    {targetSeconds, fallbackTitle: script?.title},
  );
  // fitStoryboard مش هيرجع null هنا لأن البيت فيه headline، بس النوع بيجبرنا.
  return fallback as Storyboard;
};

export const storyboardSeconds = (board: Storyboard): number =>
  Math.round(board.beats.reduce((sum, beat) => sum + (beat.seconds || 0), 0) * 100) / 100;
