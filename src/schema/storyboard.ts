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
  'photo',
  'offer',
  'stars',
  'phone',
  'logo',
  'countdown',
  'slider',
  'spotlight',
  'cta',
] as const;
export type VisualType = (typeof VISUAL_TYPES)[number];

/**
 * تخطيطات البيت: نفس الفيجوال بيتركّب بأكتر من طريقة (محاذاة/مقياس/
 * اتجاه دخول/معالجة خلفية) عشان فيديوهين بنفس الستايل ميطلعوش نسخة
 * واحدة. الاختيار الافتراضي seeded من محتوى الستوري بورد + رقم البيت:
 * فكرة مختلفة = تركيبة مختلفة، ونفس المشروع ثابت كل مرة.
 */
export const LAYOUT_VARIANTS = [
  'center',
  'start',
  'end',
  'top',
  'bottom',
  'split',
  'full',
  'frame',
  'grid',
  'burst',
] as const;
export type LayoutVariant = (typeof LAYOUT_VARIANTS)[number];

/** التخطيطات المناسبة لكل فيجوال — منها بنختار بالـseed لو الموديل مبعتش. */
const LAYOUTS_FOR: Record<VisualType, LayoutVariant[]> = {
  'hero-word': ['center', 'start', 'bottom', 'split'],
  'stat-counter': ['center', 'start', 'grid'],
  checklist: ['start', 'grid', 'center'],
  comparison: ['center', 'split'],
  'map-route': ['start', 'full'],
  'card-stack': ['start', 'center', 'grid'],
  'chart-bars': ['start', 'bottom'],
  quote: ['center', 'start'],
  photo: ['full', 'frame', 'split'],
  offer: ['burst', 'center', 'start'],
  stars: ['center', 'start'],
  phone: ['split', 'center', 'end'],
  logo: ['center', 'frame'],
  countdown: ['center', 'burst', 'start'],
  slider: ['full', 'frame'],
  spotlight: ['center', 'split', 'top'],
  cta: ['center', 'bottom', 'start'],
};

/** هاش ثابت (FNV-1a) — نفس النص دايمًا نفس الرقم، من غير عشوائية. */
export const seededHash = (text: string): number => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
};

/** بذرة البيت: عنوان الستوري بورد + محتوى البيت + موضعه. */
export const beatSeed = (
  boardTitle: string,
  beat: Pick<StoryboardBeat, 'headline' | 'visual'>,
  index: number,
): number => seededHash(`${boardTitle}|${index}|${beat.visual}|${beat.headline}`);

export const layoutForBeat = (
  boardTitle: string,
  beat: Pick<StoryboardBeat, 'headline' | 'visual' | 'layout'>,
  index: number,
): LayoutVariant => {
  const declared = oneOf(beat.layout, LAYOUT_VARIANTS);
  if (declared) return declared;
  const options = LAYOUTS_FOR[beat.visual] ?? ['center'];
  return options[beatSeed(boardTitle, beat, index) % options.length];
};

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

export const TRANSITIONS = [
  'none',
  'fade',
  'blur',
  'sweep',
  'wipe',
  'push',
  'zoom',
  'cut',
  'shape',
  'shuffle',
] as const;
export type TransitionKind = (typeof TRANSITIONS)[number];

/**
 * انتقالات كل نمط بصري: الزجاجي ناعم (تمويه ولمعة)، التايبو/الكينيتيك
 * سريع وحاد (قطع ودفع وأشكال)، البينتو بيخلط الكروت، وباقي الأنماط
 * على المجموعة العامة. 'none' مش في أي مجموعة: هي افتتاحية أول بيت بس.
 */
const DEFAULT_TRANSITION_POOL: readonly TransitionKind[] = ['fade', 'wipe', 'push', 'zoom'];

export const TRANSITIONS_FOR_STYLE: Record<string, readonly TransitionKind[]> = {
  glass: ['blur', 'sweep', 'zoom', 'fade'],
  typo: ['cut', 'push', 'shape', 'wipe'],
  kinetic: ['cut', 'push', 'shape', 'wipe'],
  bento: ['shuffle', 'push', 'zoom', 'fade'],
  modern: DEFAULT_TRANSITION_POOL,
  cinematic: DEFAULT_TRANSITION_POOL,
  paper: DEFAULT_TRANSITION_POOL,
  map: DEFAULT_TRANSITION_POOL,
  doodle: DEFAULT_TRANSITION_POOL,
};

/** مجموعة انتقالات نمط، والمجهول/الغايب بياخد المجموعة العامة. */
export const transitionPoolForStyle = (styleId?: string | null): readonly TransitionKind[] =>
  styleId && Object.prototype.hasOwnProperty.call(TRANSITIONS_FOR_STYLE, styleId)
    ? TRANSITIONS_FOR_STYLE[styleId]
    : DEFAULT_TRANSITION_POOL;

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
  'sweep',
  'whoosh-soft',
  'whoosh-fast',
  'whoosh-deep',
  'shuffle',
  'cut-hit',
  'none',
] as const;
export type SfxCue = (typeof SFX_CUES)[number];

/**
 * أنواع الهوك: أول بيت لازم يوقف الإصبع في أول ثانيتين — سؤال يلمس
 * المشاهد، رقم صادم من الفكرة، نتيجة مرغوبة، أو وجع حقيقي بيحسه.
 * المخرج (Gemini) بيختار النوع حسب الفكرة، والمحرر يقدر يبدّله.
 */
export const HOOK_KINDS = ['question', 'number', 'result', 'pain'] as const;
export type HookKind = (typeof HOOK_KINDS)[number];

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
  /** صورة من صور المشروع المرفوعة (project.images) — غايبة = placeholder مصمم. */
  imageIndex?: number;
  /** نوع الهوك — أول بيت بس، وبيقود معالجة الافتتاح في الرندرر. */
  hookKind?: HookKind;
  /**
   * نص الهوك اللي بيظهر كبير من أول فريم — أول بيت بس. افتراضيًا هو
   * الـheadline نفسه، والمخرج/المستخدم يقدروا يخلوه أقصر وأقوى منه.
   */
  hookText?: string;
  /** تخطيط مفضّل (LAYOUT_VARIANTS) — غايب = اختيار seeded من المحتوى. */
  layout?: string;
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
  photo: 'zoom',
  offer: 'pop',
  stars: 'stagger',
  phone: 'slide',
  logo: 'zoom',
  countdown: 'count',
  slider: 'slide',
  spotlight: 'zoom',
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
  photo: 'shimmer',
  offer: 'impact',
  stars: 'chime',
  phone: 'pop',
  logo: 'shimmer',
  countdown: 'tick',
  slider: 'whoosh',
  spotlight: 'riser',
  cta: 'chime',
};

/**
 * استنتاج نوع الهوك من نصه لو الموديل مبعتوش: سؤال فيه «؟» أو بيبدأ
 * بأداة استفهام، رقم لو فيه عدد/نسبة، وجع لو فيه كلمات ألم/تعب
 * شائعة، وغير كده نتيجة. الاستنتاج تقريبي وهدفه معالجة الافتتاح بس.
 */
const PAIN_WORDS = /(تعب|زهق|ملل|مشكلة|ضايع|بيضيع|خسارة|غالي|صعب|لف|دوخة|وجع|ألم|فشل|بيبوظ|مكسور|بطيء|زحمة)/;
export const inferHookKind = (text: string, bigValue = ''): HookKind => {
  const value = clean(text);
  if (/[؟?]/.test(value) || /^(ليه|إزاي|ازاي|إمتى|امتى|مين|فين|إيه|ايه|هل|كام)\b/.test(value)) {
    return 'question';
  }
  if (/\d|[٠-٩]/.test(`${value} ${bigValue}`)) return 'number';
  if (PAIN_WORDS.test(value)) return 'pain';
  return 'result';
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
 * عدد البيتز بيكبر مع المدة: ١٥ث = ٣-٤، ٣٠ث = ٥-٦، ٤٥ث = ٧-٨.
 * ده سقف بس — لو الموديل بعت أقل مش بنخترع بيتز من عندنا، ولو بعت
 * أكتر بنقص من الوسط ونحافظ على الافتتاح والدعوة وتنوّع الفيجوالز.
 */
export const maxBeatsForSeconds = (targetSeconds?: number): number => {
  if (!targetSeconds || !Number.isFinite(targetSeconds)) return BEATS_MAX;
  if (targetSeconds <= 18) return 4;
  if (targetSeconds <= 37) return 6;
  return BEATS_MAX;
};

const pickBeats = (source: Record<string, unknown>[], max: number): Record<string, unknown>[] => {
  if (source.length <= max) return source;
  const first = source[0];
  const last = source[source.length - 1];
  const middle = source.slice(1, -1);
  const kept: Record<string, unknown>[] = [];
  const seenVisuals = new Set<string>([String(first.visual ?? ''), String(last.visual ?? '')]);
  // الأولوية للبيتز اللي فيجوالها جديد، وبعدين نكمّل بالترتيب الأصلي.
  for (const entry of middle) {
    if (kept.length >= max - 2) break;
    const visual = String(entry.visual ?? '');
    if (!seenVisuals.has(visual)) {
      kept.push(entry);
      seenVisuals.add(visual);
    }
  }
  for (const entry of middle) {
    if (kept.length >= max - 2) break;
    if (!kept.includes(entry)) kept.push(entry);
  }
  kept.sort((a, b) => middle.indexOf(a) - middle.indexOf(b));
  return [first, ...kept, last];
};

/**
 * بديل لفيجوال مكرر حسب محتوى البيت نفسه (مش بديل ثابت): أرقام تبقى
 * عرض/عدّاد، عناصر تبقى كروت/مقارنة/أعمدة، صورة تبقى سبوت لايت...
 * والاختيار seeded من العنوان عشان أفكار مختلفة تتبدّل بشكل مختلف.
 */
const alternativeVisual = (beat: StoryboardBeat, index: number, avoid: Set<VisualType>): VisualType => {
  const hasNumber = /\d|[٠-٩]/.test(beat.bigValue || beat.headline);
  const pool: VisualType[] = [];
  if (beat.imageIndex !== undefined) pool.push('spotlight', 'photo', 'phone');
  if (hasNumber) pool.push('offer', 'stat-counter', 'countdown', 'chart-bars');
  if (beat.items.length >= 2) pool.push('card-stack', 'comparison', 'chart-bars', 'checklist');
  if (beat.items.length === 1) pool.push('card-stack', 'checklist');
  pool.push('quote', 'stars', 'spotlight', 'hero-word');
  const fresh = pool.filter((visual) => !avoid.has(visual) && visual !== 'cta');
  const options = fresh.length > 0 ? fresh : pool.filter((visual) => visual !== 'cta');
  return options[seededHash(`${beat.headline}|${index}`) % options.length];
};

/**
 * ضد التكرار: مفيش فيجوالين زي بعض ورا بعض، ومفيش فيجوال بيظهر أكتر
 * من مرتين في الفيديو كله. اللي يتكرر بيتبدّل لبديل يناسب محتواه مع
 * الحفاظ على النص والنية — والدعوة الأخيرة ثابتة.
 */
const antiRepeat = (beats: StoryboardBeat[]): void => {
  const counts = new Map<VisualType, number>();
  beats.forEach((beat, index) => {
    const isLast = index === beats.length - 1;
    if (!isLast) {
      const previous = index > 0 ? beats[index - 1].visual : null;
      const overused = (counts.get(beat.visual) ?? 0) >= 2;
      if (beat.visual === previous || overused || beat.visual === 'cta') {
        const avoid = new Set<VisualType>([beat.visual, 'cta']);
        if (previous) avoid.add(previous);
        for (const [visual, count] of counts) if (count >= 2) avoid.add(visual);
        beat.visual = alternativeVisual(beat, index, avoid);
        beat.motion = DEFAULT_MOTION[beat.visual];
        beat.sfx = DEFAULT_SFX[beat.visual];
      }
    }
    counts.set(beat.visual, (counts.get(beat.visual) ?? 0) + 1);
  });
};

/**
 * انتقالات دخول البيتز على مجموعة النمط: أول بيت 'none' دايمًا (هو
 * الافتتاحية). اللي بعده: المعلن الصالح جوه مجموعة النمط بيعدي زي ما
 * هو، ما عدا 'none'/'fade' لأنهم قيم الافتراضي القديمة مش اختيار
 * إخراجي — دول واللي بره المجموعة أو الغايب بيتبدلوا لعنصر من
 * المجموعة seeded من العنوان ورقم البيت. وضد التكرار: مفيش انتقالين
 * زي بعض ورا بعض طول ما المجموعة تسمح (وبالتالي مفيش نفس الانتقال
 * ٣ مرات ورا بعض)، والبديل عنصر تالي من المجموعة seeded برضه.
 */
const assignTransitions = (beats: StoryboardBeat[], styleId?: string): void => {
  const pool = transitionPoolForStyle(styleId);
  beats.forEach((beat, index) => {
    if (index === 0) {
      beat.transition = 'none';
      return;
    }
    const declared = beat.transition;
    let candidate: TransitionKind =
      declared !== 'none' && declared !== 'fade' && pool.includes(declared)
        ? declared
        : pool[seededHash(`${beat.headline}|${index}|transition`) % pool.length];
    const previous = beats[index - 1].transition;
    if (candidate === previous && pool.length > 1) {
      const start = seededHash(`${beat.headline}|${index}|transition-next`) % pool.length;
      const rotated = pool.map((_, offset) => pool[(start + offset) % pool.length]);
      const beforePrevious = index >= 2 ? beats[index - 2].transition : null;
      candidate =
        rotated.find((entry) => entry !== previous && entry !== beforePrevious) ??
        rotated.find((entry) => entry !== previous) ??
        candidate;
    }
    beat.transition = candidate;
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
  opts?: {targetSeconds?: number; fallbackTitle?: string; styleId?: string},
): Storyboard | null => {
  try {
    if (!isRecord(raw) || !Array.isArray(raw.beats)) return null;

    const source = raw.beats.filter(isRecord);
    if (source.length === 0) return null;
    // السقف حسب المدة المستهدفة، والقصّ من الوسط مع حفظ التنوّع.
    const picked = pickBeats(source, maxBeatsForSeconds(opts?.targetSeconds));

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

      const imageIndexRaw = Number(entry.imageIndex);
      const imageIndex =
        Number.isInteger(imageIndexRaw) && imageIndexRaw >= 0 ? imageIndexRaw : undefined;
      const layout = oneOf(entry.layout, LAYOUT_VARIANTS) ?? undefined;

      let visual = oneOf(entry.visual, VISUAL_TYPES);
      if (!visual) {
        // الافتراضي حسب المحتوى وبذرة العنوان — مش hero ثم نقاط دايمًا.
        const seed = seededHash(`${headline}|${index}`);
        if (isLast) visual = 'cta';
        else if (imageIndex !== undefined) visual = (['photo', 'spotlight', 'phone'] as const)[seed % 3];
        else if (bigValue && /%|٪|خصم/.test(`${bigValue} ${headline}`)) visual = 'offer';
        else if (bigValue) visual = 'stat-counter';
        else if (items.length >= 2)
          visual = (['checklist', 'card-stack', 'comparison', 'chart-bars'] as const)[seed % 4];
        else if (items.length === 1) visual = seed % 2 ? 'card-stack' : 'checklist';
        else if (isFirst) visual = (['hero-word', 'spotlight', 'quote'] as const)[seed % 3];
        else visual = (['quote', 'hero-word', 'stars', 'spotlight'] as const)[seed % 4];
      }
      if (isLast) visual = 'cta'; // آخر بيت دعوة دايمًا مهما قال الموديل
      // افتتاحية hero-word هي الافتراضي اللي الموديل بيكرره: لو العنوان
      // نفسه فيه رقم/خصم أو صورة مرفقة، الافتتاح بيبقى عرض/صورة —
      // نفس النية (خطاف) بتركيبة مختلفة حسب الفكرة.
      if (isFirst && !isLast && visual === 'hero-word') {
        if (imageIndex !== undefined) visual = 'spotlight';
        else if (bigValue && /%|٪|خصم/.test(`${bigValue} ${headline}`)) visual = 'offer';
        else if (bigValue && /\d|[٠-٩]/.test(bigValue)) visual = 'stat-counter';
      }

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
        // الهوك لأول بيت بس: نصه الافتراضي هو العنوان، ونوعه بيُستنتج
        // من النص لو الموديل مبعتوش — فأي ستوري بورد قديم بياخد هوك.
        ...(isFirst && !isLast
          ? {
              hookText: clampText(entry.hookText, HEADLINE_MAX) || headline,
              hookKind:
                oneOf(entry.hookKind, HOOK_KINDS) ??
                inferHookKind(clampText(entry.hookText, HEADLINE_MAX) || headline, bigValue),
            }
          : {}),
        ...(imageIndex !== undefined ? {imageIndex} : {}),
        ...(layout ? {layout} : {}),
      });
    });

    if (beats.length === 0) return null;
    // لو بيتز فاضية اتشالت من الآخر، الجديد الأخير لازم يبقى دعوة برضه.
    beats[beats.length - 1].visual = 'cta';
    antiRepeat(beats);
    assignTransitions(beats, opts?.styleId);
    // تخطيط لكل بيت: المعلن زي ما هو، والغايب seeded من المحتوى —
    // فبيتثبّت في الستوري بورد نفسه ويفضل مستقر في كل رندر.
    const boardTitle = clampText(raw.title, TITLE_MAX) || clampText(opts?.fallbackTitle, TITLE_MAX);
    beats.forEach((beat, index) => {
      if (!beat.layout) beat.layout = layoutForBeat(boardTitle, beat, index);
    });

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

/** سكربت قديم: النقاط مش checklist دايمًا — بتتنوّع seeded من العنوان. */
const visualForScriptBeat = (type: string, title: string, index: number): VisualType => {
  if (type === 'feature' || type === 'bullets') {
    const options: VisualType[] = ['checklist', 'card-stack', 'comparison', 'chart-bars'];
    return options[seededHash(`${title}|${index}`) % options.length];
  }
  return VISUAL_FOR_BEAT_TYPE[type] ?? 'hero-word';
};

const looksLikeLink = (text: string): boolean =>
  /(https?:\/\/|www\.|\.(app|com|net|io|co|eg)\b|@)/i.test(text);

/**
 * سكربت قديم (beats بأنواع المشاهد) -> ستوري بورد، عشان المشاريع
 * والسكربتات اللي من غير إخراج Gemini تشتغل على نفس المحرك.
 */
export const storyboardFromScript = (
  script: ScriptLike,
  targetSeconds?: number,
  styleId?: string,
): Storyboard => {
  const source = Array.isArray(script?.beats) ? script.beats : [];
  const beats = source.map((beat, beatIndex) => {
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
      visual: visualForScriptBeat(beat.type, clean(beat.title), beatIndex),
      items: items.map((label) => ({label: clean(label)})),
      bigValue: clean(beat.bigNumber),
      emphasis: '',
      weight: beat.type === 'feature' || beat.type === 'bullets' ? 1.15 : 1,
    };
  });

  const board = fitStoryboard(
    {title: script?.title, logline: script?.logline, beats},
    {targetSeconds, fallbackTitle: script?.title, styleId},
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
    {targetSeconds, fallbackTitle: script?.title, styleId},
  );
  // fitStoryboard مش هيرجع null هنا لأن البيت فيه headline، بس النوع بيجبرنا.
  return fallback as Storyboard;
};

export const storyboardSeconds = (board: Storyboard): number =>
  Math.round(board.beats.reduce((sum, beat) => sum + (beat.seconds || 0), 0) * 100) / 100;

/** الحركة والمؤثر الافتراضيين لفيجوال — بيستخدمهم محرر الستوري بورد لما المستخدم يبدّل نوع البيت. */
export const defaultsForVisual = (visual: VisualType): {motion: MotionKind; sfx: SfxCue} => ({
  motion: DEFAULT_MOTION[visual],
  sfx: DEFAULT_SFX[visual],
});

/**
 * إعادة توقيت بعد تعديل المستخدم لنص التعليق: نفس توزيع fitStoryboard
 * (من طول الـspoken والوزن على المدة المستهدفة) من غير ما نلمس
 * الفيجوالز أو النصوص — التعديل اليدوي مبيتفرضش عليه ضد-تكرار.
 */
export const retimeStoryboard = (board: Storyboard, targetSeconds?: number): Storyboard => {
  const beats = board.beats.map((beat) => ({...beat, items: beat.items.map((item) => ({...item}))}));
  assignSeconds(beats, targetSeconds);
  return {...board, beats};
};
