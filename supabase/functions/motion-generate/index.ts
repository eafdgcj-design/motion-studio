// Supabase Edge Function: the only place the Gemini API key lives.
//
// The browser calls this function; this function calls Gemini with the key from
// the project's Edge Function secrets (GEMINI_API_KEY). The key never reaches
// the frontend, the repo, or any log line here.
//
// Deploy:  supabase functions deploy motion-generate --project-ref <ref>
// Secrets: Dashboard -> Project -> Edge Functions -> Secrets
//          GEMINI_API_KEY = <key from Google AI Studio>
//          GEMINI_MODEL   = gemini-3.5-flash-lite   (optional override)

// Free-tier flash models get congested; walk down a short chain instead of
// failing the request on the first UNAVAILABLE.
const MODEL_CHAIN: string[] = [
  Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
].filter((model, index, all) => all.indexOf(model) === index);
const API_KEY = Deno.env.get('GEMINI_API_KEY');
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? '*';

const MAX_IDEA_CHARS = 500;
const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 512 * 1024;
const MAX_TOTAL_IMAGE_BYTES = 1600 * 1024;
const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type InlineImage = {mimeType: string; data: string};

/** تحقق صارم من صور العميل قبل ما توصل لـGemini: عدد ونوع وحجم base64. */
const parseImages = (raw: unknown): {images: InlineImage[]} | {error: string} => {
  if (raw === undefined || raw === null) return {images: []};
  if (!Array.isArray(raw)) return {error: 'الصور لازم تكون مصفوفة.'};
  if (raw.length > MAX_IMAGES) return {error: `أقصى عدد صور ${MAX_IMAGES}.`};
  const images: InlineImage[] = [];
  let totalBytes = 0;
  for (const entry of raw) {
    const record = (typeof entry === 'object' && entry !== null ? entry : {}) as {mimeType?: unknown; data?: unknown};
    const mimeType = typeof record.mimeType === 'string' ? record.mimeType : '';
    const data = typeof record.data === 'string' ? record.data : '';
    if (!IMAGE_MIME_TYPES.includes(mimeType)) return {error: 'نوع صورة مش مدعوم. استخدم JPG أو PNG أو WebP.'};
    if (!data || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
      return {error: 'في صورة بياناتها مش سليمة. ارفعها تاني.'};
    }
    const bytes = Math.floor((data.length * 3) / 4);
    if (bytes > MAX_IMAGE_BYTES) return {error: 'في صورة كبيرة أوي. صغّرها وجرّب تاني.'};
    totalBytes += bytes;
    if (totalBytes > MAX_TOTAL_IMAGE_BYTES) return {error: 'حجم الصور كلها كبير أوي. قلّل عددها أو صغّرها.'};
    images.push({mimeType, data});
  }
  return {images};
};
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;

// Best-effort limit per warm instance. Supabase can run several instances, so
// this is a guard against a runaway tab, not a billing wall. The real ceiling is
// the Gemini free-tier quota for the key itself.
const hits = new Map<string, number[]>();

const cors = {
  'access-control-allow-origin': ALLOWED_ORIGIN,
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {...cors, 'content-type': 'application/json; charset=utf-8'},
  });

const fail = (code: string, message: string, status: number): Response => json({error: {code, message}}, status);

const limited = (ip: string): boolean => {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((at) => now - at < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
};

// بنية كل نمط: نفس التسلسل والحدود اللي العميل بيظبط عليها الرد
// (src/schema/styleStructure.ts) — لو عدّلت هناك عدّل هنا.
type RoleDef = {type: string; role: string; guidance: string; titleMax: number; subtitleMax: number; itemsMin: number; itemsMax: number; itemMax: number; needsNumber?: boolean};
const R = (type: string, role: string, guidance: string, titleMax: number, subtitleMax: number, itemsMin: number, itemsMax: number, itemMax: number, needsNumber = false): RoleDef =>
  ({type, role, guidance, titleMax, subtitleMax, itemsMin, itemsMax, itemMax, needsNumber});

const STYLE_STRUCTURE: Record<string, {brief: string; roles: RoleDef[]}> = {
  typo: {brief: 'تايبوغرافي حركي: الكلمة هي البطل، جمل قصيرة جدًا وكلمة تأكيد واحدة.', roles: [
    R('title','الخطاف','جملة صادمة قصيرة، أول كلمتين هما الكلمة البطلة',26,30,0,2,22),
    R('feature','التصعيد','ثلاث ضربات قصيرة متوازية',24,26,2,3,20),
    R('stat','الرقم','رقم واحد كبير هو الرسالة',26,28,0,0,0,true),
    R('cta','الدعوة','فعل أمر واحد + وسيلة تواصل',22,34,0,0,0)]},
  bento: {brief: 'شبكة بينتو: بطاقات واجهة، مزايا متوازية تنفع شرائح، ورقم في بطاقة ملونة.', roles: [
    R('title','العنوان','اسم العرض + سطر قيمة',34,40,0,3,24),
    R('feature','المزايا','٣ مزايا متوازية الطول',30,36,3,3,26),
    R('stat','الرقم','رقم إثبات واحد',30,36,0,2,24,true),
    R('cta','الدعوة','خطوة تالية واحدة + وسيلة',28,40,0,0,0)]},
  paper: {brief: 'كولاج ورقي: قصة دافية على قصاصات، من المشكلة للتحول.', roles: [
    R('title','الافتتاحية','جملة قصصية تفتح المشهد',36,42,0,2,26),
    R('bullets','المشكلة','٣ لحظات/أوجاع قصيرة',30,30,3,3,28),
    R('feature','التحول','٣ خطوات/نتائج بعد الحل',30,36,3,3,28),
    R('cta','الخاتمة','جملة ختامية دافية + وسيلة',30,40,0,0,0)]},
  map: {brief: 'خريطة وبيانات: المكان أولًا ثم المقدار، سجلات بأسماء وأرقام من الفكرة نفسها، ممنوع اختراع أرقام.', roles: [
    R('title','السؤال','سؤال المكان اللي الخريطة هتجاوب عليه',38,40,0,0,0),
    R('bullets','السجلات','٣ سجلات بصيغة «الاسم الرقم» من الفكرة',30,34,3,3,30),
    R('stat','المقدار','أهم رقم/مسافة',32,38,0,0,0,true),
    R('cta','الاستنتاج والدعوة','استنتاج واحد + خطوة تالية',34,40,0,0,0)]},
  glass: {brief: 'زجاج ثلاثي الأبعاد: منتج فاخر، عنوان قصير وثلاث تسميات قصيرة جدًا.', roles: [
    R('title','البطل','اسم المنتج في كلمات قليلة + سطر فاخر',28,36,0,3,18),
    R('feature','الطبقات','٣ تسميات من كلمة أو كلمتين',26,32,3,3,18),
    R('stat','الرقم','رقم جودة/إثبات واحد',28,34,0,0,0,true),
    R('cta','الدعوة','دعوة هادية راقية + وسيلة',26,38,0,0,0)]},
  doodle: {brief: 'اسكتش ورقي: سؤال، تفكير بصوت عالي، تصحيح ذاتي، وزر فعل واحد.', roles: [
    R('title','السؤال','سؤال مباشر يخلي المشاهد يكمل',34,38,0,2,26),
    R('bullets','التفكير','٣ سطور تفكير، آخرها اكتشاف',28,34,3,3,30),
    R('feature','الحل','٣ خطوات بلغة بسيطة',28,34,3,3,28),
    R('cta','الضغطة','فعل واحد على الزر + سطر أخير',26,38,0,0,0)]},
};

const ASPECT_BRIEF: Record<string, string> = {
  portrait: 'الكادر رأسي (ريلز/ستوري): التزم بحدود الحروف بالحرف.',
  landscape: 'الكادر أفقي (يوتيوب): نفس حدود الحروف، الجملة تقدر تبقى أوضح مش أطول.',
  square: 'الكادر مربع: نفس حدود الحروف.',
};

const sceneCountFor = (durationSeconds: number): number => {
  if (durationSeconds <= 18) return 3;
  if (durationSeconds <= 36) return 4;
  return 6;
};

const rolesFor = (styleId: string, count: number): RoleDef[] => {
  const base = (STYLE_STRUCTURE[styleId] ?? STYLE_STRUCTURE.typo).roles;
  if (count <= 3) return [base[0], base[1], base[base.length - 1]];
  if (count === 4) return [...base];
  const middle = base.slice(1, -1);
  const roles: RoleDef[] = [base[0]];
  let i = 0;
  while (roles.length < count - 1) { roles.push(middle[i % middle.length]); i += 1; }
  roles.push(base[base.length - 1]);
  return roles;
};

const buildPrompt = (styleId: string, aspectBrief: string, sceneCount: number, durationSeconds: number, imageCount = 0): string => {
  const structure = STYLE_STRUCTURE[styleId] ?? STYLE_STRUCTURE.typo;
  const roles = rolesFor(styleId, sceneCount);
  const lines = roles.map((r, i) => {
    const items = r.itemsMax > 0 ? `items من ${r.itemsMin} لـ ${r.itemsMax} نقطة، كل نقطة ${r.itemMax} حرف كحد أقصى` : 'items فاضية []';
    const num = r.needsNumber ? 'bigNumber رقم قصير من الفكرة' : 'bigNumber فاضي ""';
    return `${i + 1}. type="${r.type}" (${r.role}): ${r.guidance}. title ${r.titleMax} حرف كحد أقصى، subtitle ${r.subtitleMax} حرف كحد أقصى، ${items}، ${num}.`;
  });
  const spokenChars = Math.round((durationSeconds / sceneCount) * 13);
  // لما فيه صور مرفوعة، السيناريو لازم يتبني على اللي باين فيها فعلًا
  // والصور تظهر في الفيديو عن طريق imageIndex، مش تبقى مجرد مرجع.
  const imageBrief = imageCount > 0
    ? `
المستخدم رفع ${imageCount} ${imageCount === 1 ? 'صورة' : 'صور'} قبل النص ده بالترتيب: ${Array.from({length: imageCount}, (_, i) => `الصورة ${i + 1} هي imageIndex=${i}`).join('، ')}. بص عليها كويس الأول وابنِ السيناريوهات والستوري بورد على اللي باين فيها فعلًا: المنتج أو المكان، اسم البراند واللوجو، الألوان، وأي نص أو سعر أو رقم مقروء فيها. ممنوع تخترع ادعاءات أو أسعار أو أرقام مش باينة في الصور ولا مكتوبة في الفكرة، ولو النص في الصورة مش واضح متخمنوش.
- كل بيت هيعرض صورة مرفوعة لازم يحمل "imageIndex" برقم الصورة (0-based). لازم على الأقل بيت واحد في كل سيناريو يعرض صورة مرفوعة، ويفضّل كل صورة تظهر مرة على الأقل لو عدد البيتز يسمح.
- وزّع الصور على بيتز مناسبة لمعناها: photo أو spotlight لصورة المنتج/المكان، logo للوجو، وينفع imageIndex كمان مع hero-word وcard-stack وcta لما الصورة بتقوّي البيت.
- نوّع البنية بين السيناريوهات التلاتة: ترتيب ظهور الصور والفيجوالز حوالينها مختلف في كل سيناريو، مش نفس التسلسل.
- البيتز اللي مش هتعرض صورة متكتبش فيها imageIndex خالص.
`
    : '';
  return `انت كاتب سيناريوهات ومخرج موشن جرافيك قصيرة بالعربي المصري.
المستخدم هيديك فكرة فيديو ونمط بصري ومدة. رجّع ٣ سيناريوهات مختلفة، كل واحد ${sceneCount} مشاهد بالظبط (إجمالي ${durationSeconds} ثانية) بالترتيب والأدوار دي، متغيّرش الترتيب ولا الأنواع:
النمط البصري: ${structure.brief}
شكل الكادر: ${aspectBrief}
${lines.join('\n')}
الحدود دي حدود شاشة حقيقية: النص الأطول هيتقص، فاكتب أقصر منها.
- ممنوع الكليشيه خالص، وأي جملة عامة تنفع لأي منتج: "الحل اللي بتدور عليه"، وأي عنوان يبدأ بـ"الحل"، "ابدأ دلوقتي" في أكتر من سيناريو واحد، "أسرع من الطريقة التقليدية"، "سعر يناسب ميزانيتك"، "مش بس ... ده كمان". كل جملة لازم تكون فيها حاجة من الفكرة نفسها: اسم مكان، رقم، خدمة، أو مشكلة حقيقية.
- ممنوع اختراع أرقام أو أسعار أو وعود مش موجودة في الفكرة.
- كل سيناريو مختلف عن التانيين في الزاوية والكلمات، مش نفس المشاهد بترتيب مختلف.

وكمان كل سيناريو فيه "storyboard": إخراجك البصري لنفس الحكاية، ${sceneCount} بيت بالظبط (نفس عدد المشاهد). هنا انت المخرج: اختار فيجوال كل بيت حسب معنى محتواه، مش بنمط ثابت بيتكرر:
- hero-word: خطاف أو جملة بطل واحدة تملأ الكادر (غالبًا أول بيت).
- stat-counter: رقم واحد مهم من الفكرة بيعدّ على الشاشة، وحطه في bigValue.
- chart-bars: مقارنة أرقام/فئات من الفكرة في أعمدة، items فيها label الفئة وvalue الرقم.
- checklist: خطوات أو مزايا متسلسلة، items من ٢ لـ٤.
- comparison: قبل/بعد أو اختيارين، items عنصرين بس (label الحالة وvalue نتيجتها).
- map-route: مكان أو مسافة أو مشوار، items فيها label المكان وvalue المسافة/الوقت من الفكرة.
- card-stack: خيارات أو باقات أو أسعار، items فيها label الخيار وvalue السعر/القيمة.
- quote: شهادة أو جملة على لسان عميل/شخص من الفكرة.
- offer: عرض أو خصم أو سعر من الفكرة/الصورة بس، الرقم في bigValue.
- stars: تقييم بالنجوم مذكور في الفكرة/الصورة بس، الرقم في bigValue.
- phone: خطوة على موبايل/تطبيق (حجز، طلب، تسجيل) من الفكرة.
- countdown: عدّ تنازلي أو مهلة/موعد مذكور في الفكرة بس.
- slider: قبل/بعد بصري أو مقارنة تدريجية، items عنصرين (قبل/بعد).
- spotlight: تسليط ضوء على عنصر واحد مهم (منتج/ميزة) من الفكرة أو صورة مرفوعة.
- photo: صورة مرفوعة هي البطل — بس لو فيه صور مرفوعة ومعاها imageIndex.
- logo: اللوجو المرفوع هو البطل (غالبًا أول أو آخر بيت) — بس لو فيه صور ومعاها imageIndex.
- cta: آخر بيت دايمًا، دعوة واحدة واضحة ووسيلة التواصل في subline لو موجودة في الفكرة.
- أول بيت هو الهوك ولازم يوقف الإصبع في أول ثانيتين: حط فيه "hookKind" واحد من question (سؤال يلمس المشاهد)، number (رقم/نسبة صادمة من الفكرة بس)، result (النتيجة اللي المشاهد عايزها)، pain (الوجع/المشكلة اللي بيحسها)، وحط "hookText" نص الهوك الكبير اللي هيظهر من أول فريم (٤٢ حرف كحد أقصى، أقصر وأقوى من headline أو زيه، وفيه حاجة محددة من الفكرة: مكان أو رقم أو خدمة — ممنوع العموميات زي "الحل اللي بتدور عليه"). نوّع hookKind بين السيناريوهات التلاتة. باقي البيتز من غير hookKind وhookText خالص.
كل بيت فيه: purpose وظيفته في الحكاية بكلمتين، spoken سطر التعليق الصوتي بالمصري زي ما هيتقال بالظبط (جملة طبيعية كاملة حوالي ${spokenChars} حرف، مش تكرار لعنوان الشاشة)، headline عنوان الشاشة القصير (٤٢ حرف كحد أقصى)، subline سطر توضيحي (٦٠ حرف كحد أقصى)، visual، items لحد ٤ عناصر (label ٣٤ حرف، value ١٦، note ٤٠؛ وvalue/note فاضيين "" لو مش لازمين)، bigValue الرقم الكبير في stat-counter وchart-bars وفاضي "" في غيرهم، emphasis كلمة واحدة من headline تتأكد بصريًا، motion وtransition وsfx يناسبوا الفيجوال والمحتوى، وweight من 0.5 لـ2 حسب أهمية البيت ووقته.
- نوّع الفيجوالز بين البيتز، وبين السيناريوهات التلاتة: كل سيناريو تسلسل فيجوالز مختلف عن التانيين، ومتكررش نفس الفيجوال في بيتين ورا بعض إلا لو المحتوى بيفرضه.
- "transition" هو انتقال دخول البيت من اللي قبله، واختاره حسب معنى البيت وإيقاعه مش بنمط ثابت: أول بيت دايمًا "none" لأنه الافتتاحية. مجموعة النمط الحالي هي: ${transitionPoolForStyle(styleId).join(', ')} — اختار منها بس، ومتستخدمش انتقال براها. معاني الانتقالات: blur ذوبان زجاجي ناعم للهدوء والفخامة، sweep لمعة بتمسح الشاشة وتكشف منتج أو نتيجة، zoom تقريب للتركيز على عنصر أو رقم مهم، fade تلاشي هادي لبيت تأملي أو ختامي، cut قطع حاد فوري على ضربة أو تصعيد سريع، shape أشكال بتغطي الشاشة وتكشف فكرة جديدة أو قلبة في المعنى، push المشهد الجديد بيزق القديم للتصعيد والتتابع السريع، wipe مسح سريع للانتقال لخطوة تالية، shuffle خلط كروت لما خيارات أو مزايا جديدة بتدخل وتترتب. الإيقاع السريع والضربات يناسبهم cut وpush وshape، والهادي الفاخر يناسبه blur وsweep وfade، ودخول كروت/خيارات جديدة يناسبه shuffle. متكررش نفس الانتقال ٣ مرات ورا بعض أبدًا، وتجنب تكراره في بيتين ورا بعض طول ما تقدر. وطابِق "sfx" مع الانتقال لما ينفع: sweep مع sweep، وcut-hit مع cut، وshuffle مع shuffle، وwhoosh-soft للانتقالات الناعمة، وwhoosh-fast للسريعة، وwhoosh-deep للضخمة.
- ممنوع اختراع أرقام أو أسعار أو مسافات مش في الفكرة، في bigValue وitems كمان؛ لو مفيش رقم حقيقي في الفكرة متستخدمش stat-counter ولا chart-bars.${imageBrief}
"visual" واحد من: hero-word, stat-counter, checklist, comparison, map-route, card-stack, chart-bars, quote, photo, offer, stars, phone, logo, countdown, slider, spotlight, cta. "motion" واحد من: rise, pop, slide, draw, count, flip, zoom, stagger. "transition" واحد من: none, fade, blur, sweep, wipe, push, zoom, cut, shape, shuffle (ومن مجموعة النمط الحالي بس زي ما اتقال فوق، وأول بيت none). "sfx" واحد من: whoosh, pop, riser, impact, shimmer, chime, pencil, tick, pin, click, tone, thud, rustle, tear, sweep, whoosh-soft, whoosh-fast, whoosh-deep, shuffle, cut-hit, none.
رجّع JSON فقط بالشكل: {"scripts":[{"kind":"commercial","title":"اسم السيناريو","logline":"سطر عن الفكرة","beats":[{"type":"title","title":"...","subtitle":"...","items":[],"bigNumber":""}],"storyboard":{"title":"اسم السيناريو","logline":"سطر عن الفكرة","beats":[{"purpose":"الخطاف","hookKind":"question","hookText":"...","spoken":"...","headline":"...","subline":"...","visual":"hero-word",${imageCount > 0 ? '"imageIndex":0,' : ''}"items":[{"label":"...","value":"","note":""}],"bigValue":"","emphasis":"...","motion":"rise","transition":"none","sfx":"whoosh","weight":1}]}}]}
"kind" واحد من: commercial, story, creative.`;
};

const clampText = (value: unknown, max: number): string => {
  const text = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  if (max <= 0) return '';
  if ([...text].length <= max) return text;
  const cut = [...text].slice(0, max).join('');
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.55 ? cut.slice(0, space) : cut).trim();
};

// مراية src/schema/storyboard.ts على السيرفر (نفس الـenums والحدود
// واشتقاق المدد) — الدالة متقدرش تستورد من src، فلو عدّلت هناك عدّل هنا.
const VISUAL_TYPES = [
  'hero-word', 'stat-counter', 'checklist', 'comparison', 'map-route', 'card-stack', 'chart-bars', 'quote',
  'photo', 'offer', 'stars', 'phone', 'logo', 'countdown', 'slider', 'spotlight', 'cta',
];
const MOTION_KINDS = ['rise', 'pop', 'slide', 'draw', 'count', 'flip', 'zoom', 'stagger'];
const TRANSITIONS = ['none', 'fade', 'blur', 'sweep', 'wipe', 'push', 'zoom', 'cut', 'shape', 'shuffle'];
const SFX_CUES = ['whoosh', 'pop', 'riser', 'impact', 'shimmer', 'chime', 'pencil', 'tick', 'pin', 'click', 'tone', 'thud', 'rustle', 'tear', 'sweep', 'whoosh-soft', 'whoosh-fast', 'whoosh-deep', 'shuffle', 'cut-hit', 'none'];
// مجموعات انتقالات كل نمط (مراية TRANSITIONS_FOR_STYLE في storyboard.ts).
const DEFAULT_TRANSITION_POOL = ['fade', 'wipe', 'push', 'zoom'];
const TRANSITIONS_FOR_STYLE: Record<string, string[]> = {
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
const transitionPoolForStyle = (styleId?: string | null): string[] =>
  styleId && Object.prototype.hasOwnProperty.call(TRANSITIONS_FOR_STYLE, styleId)
    ? TRANSITIONS_FOR_STYLE[styleId]
    : DEFAULT_TRANSITION_POOL;
/** هاش ثابت (FNV-1a) — نفس seededHash في storyboard.ts بالحرف. */
const seededHash = (text: string): number => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
};
const DEFAULT_MOTION: Record<string, string> = {
  'hero-word': 'rise', 'stat-counter': 'count', checklist: 'stagger', comparison: 'slide',
  'map-route': 'draw', 'card-stack': 'flip', 'chart-bars': 'rise', quote: 'rise', cta: 'pop',
  photo: 'zoom', offer: 'pop', stars: 'pop', phone: 'slide', logo: 'zoom', countdown: 'count',
  slider: 'slide', spotlight: 'zoom',
};
const DEFAULT_SFX: Record<string, string> = {
  'hero-word': 'whoosh', 'stat-counter': 'tick', checklist: 'tick', comparison: 'whoosh',
  'map-route': 'pin', 'card-stack': 'pop', 'chart-bars': 'tick', quote: 'shimmer', cta: 'chime',
  photo: 'shimmer', offer: 'impact', stars: 'chime', phone: 'click', logo: 'shimmer',
  countdown: 'tick', slider: 'whoosh', spotlight: 'riser',
};

const HOOK_KINDS = ['question', 'number', 'result', 'pain'];
const PAIN_WORDS = /(تعب|زهق|ملل|مشكلة|ضايع|بيضيع|خسارة|غالي|صعب|لف|دوخة|وجع|ألم|فشل|بيبوظ|مكسور|بطيء|زحمة)/;
const inferHookKind = (text: string, bigValue = ''): string => {
  const value = typeof text === 'string' ? text.trim() : '';
  if (/[؟?]/.test(value) || /^(ليه|إزاي|ازاي|إمتى|امتى|مين|فين|إيه|ايه|هل|كام)\b/.test(value)) return 'question';
  if (/\d|[٠-٩]/.test(`${value} ${bigValue}`)) return 'number';
  if (PAIN_WORDS.test(value)) return 'pain';
  return 'result';
};

const oneOf = (value: unknown, allowed: string[]): string | null =>
  typeof value === 'string' && allowed.includes(value) ? value : null;

type FittedBeat = Record<string, unknown> & {
  visual: string;
  spoken: string;
  headline: string;
  transition: string;
  weight: number;
  seconds: number;
};

/**
 * انتقالات دخول البيتز على مجموعة النمط (مراية assignTransitions في
 * storyboard.ts): أول بيت 'none'، والمعلن الصالح جوه المجموعة بيعدي
 * ما عدا قيم الافتراضي 'none'/'fade'، والباقي بيتبدل seeded من
 * العنوان ورقم البيت، ومفيش انتقالين زي بعض ورا بعض طول ما المجموعة
 * تسمح (فمفيش نفس الانتقال ٣ مرات ورا بعض).
 */
const assignTransitions = (beats: FittedBeat[], styleId?: string): void => {
  const pool = transitionPoolForStyle(styleId);
  beats.forEach((beat, index) => {
    if (index === 0) {
      beat.transition = 'none';
      return;
    }
    const declared = beat.transition;
    let candidate =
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

/** تظبيط ستوري بورد الموديل: enums وحدود نص وآخر بيت cta ومدد من طول الكلام. */
const fitStoryboard = (raw: unknown, fallbackTitle: string, targetSeconds: number, imageCount = 0, styleId = ''): unknown => {
  const board = (raw ?? {}) as {title?: unknown; logline?: unknown; beats?: unknown};
  const source = (Array.isArray(board.beats) ? board.beats : [])
    .filter((beat): beat is Record<string, unknown> => typeof beat === 'object' && beat !== null && !Array.isArray(beat));
  if (source.length === 0) return undefined;
  const picked = source.length <= 8 ? source : [...source.slice(0, 7), source[source.length - 1]];

  const beats: FittedBeat[] = [];
  picked.forEach((entry, index) => {
    const isFirst = index === 0;
    const isLast = index === picked.length - 1;
    let headline = clampText(entry.headline ?? entry.title, 42);
    const subline = clampText(entry.subline ?? entry.subtitle, 60);
    let spoken = clampText(entry.spoken, 240);
    const items = (Array.isArray(entry.items) ? entry.items : [])
      .map((item) => {
        const record = (typeof item === 'object' && item !== null ? item : {label: item}) as Record<string, unknown>;
        const label = clampText(record.label, 34);
        if (!label) return null;
        const fitted: {label: string; value?: string; note?: string} = {label};
        const value = clampText(record.value, 16);
        if (value) fitted.value = value;
        const note = clampText(record.note, 40);
        if (note) fitted.note = note;
        return fitted;
      })
      .filter(Boolean)
      .slice(0, 4) as Array<{label: string; value?: string; note?: string}>;
    const bigValue = clampText(entry.bigValue ?? entry.bigNumber, 16);
    if (!headline && !spoken) return;
    if (!headline) headline = clampText(spoken.split(/[.!؟،]/)[0], 42) || clampText(spoken, 42);
    if (!spoken) {
      spoken = clampText([headline, subline, ...items.map((item) => item.label)].filter(Boolean).join('، '), 240);
    }
    let visual = oneOf(entry.visual, VISUAL_TYPES);
    if (!visual) {
      visual = isLast ? 'cta' : isFirst ? 'hero-word' : bigValue ? 'stat-counter' : items.length > 0 ? 'checklist' : 'hero-word';
    }
    if (isLast) visual = 'cta';
    // imageIndex صالح بس لو فيه صورة مرفوعة بالرقم ده فعلًا.
    const imageIndexRaw = typeof entry.imageIndex === 'number' ? entry.imageIndex : Number(entry.imageIndex);
    const imageIndex =
      imageCount > 0 && Number.isInteger(imageIndexRaw) && imageIndexRaw >= 0 && imageIndexRaw < imageCount
        ? imageIndexRaw
        : null;
    // photo/logo من غير أي صورة مرفوعة مينفعوش يتعرضوا، نرجع لفيجوال آمن.
    // لو فيه صور بس الموديل نسي الرقم، بنسيب الفيجوال والضمان تحت بيعيّن صورة.
    if ((visual === 'photo' || visual === 'logo') && imageCount === 0) {
      visual = isLast ? 'cta' : 'hero-word';
    }
    const weightRaw = typeof entry.weight === 'number' ? entry.weight : Number(entry.weight);
    beats.push({
      id: `beat-${beats.length + 1}`,
      purpose: clampText(entry.purpose, 40),
      spoken,
      headline,
      subline,
      visual,
      ...(isFirst && !isLast
        ? {
            hookText: clampText(entry.hookText, 42) || headline,
            hookKind:
              oneOf(entry.hookKind, HOOK_KINDS) ??
              inferHookKind(clampText(entry.hookText, 42) || headline, bigValue),
          }
        : {}),
      ...(imageIndex !== null ? {imageIndex} : {}),
      items,
      bigValue,
      emphasis: clampText(entry.emphasis, 34),
      motion: oneOf(entry.motion, MOTION_KINDS) ?? DEFAULT_MOTION[visual],
      transition: oneOf(entry.transition, TRANSITIONS) ?? (isFirst ? 'none' : 'fade'),
      sfx: oneOf(entry.sfx, SFX_CUES) ?? DEFAULT_SFX[visual],
      weight: Number.isFinite(weightRaw) ? Math.min(2, Math.max(0.5, weightRaw)) : 1,
      seconds: 0,
    });
  });
  if (beats.length === 0) return undefined;
  beats[beats.length - 1].visual = 'cta';
  assignTransitions(beats, styleId);
  // ضمان أخير: كل صورة مرفوعة تظهر في بيت واحد على الأقل حتى لو
  // الموديل نسي يشاور عليها — بنوزع الناقص على بيتز فاضية (غير الدعوة).
  if (imageCount > 0) {
    const used = new Set(beats.map((beat) => beat.imageIndex).filter((v): v is number => typeof v === 'number'));
    // بيتز photo/logo اللي الموديل نسي رقمها تاخد صورة الأول (غير مستخدمة لو أمكن).
    for (const beat of beats) {
      if ((beat.visual === 'photo' || beat.visual === 'logo') && typeof beat.imageIndex !== 'number') {
        const free = Array.from({length: imageCount}, (_, i) => i).find((i) => !used.has(i));
        beat.imageIndex = free ?? 0;
        used.add(beat.imageIndex);
      }
    }
    for (let imageIndex = 0; imageIndex < imageCount; imageIndex += 1) {
      if (used.has(imageIndex)) continue;
      const target =
        beats.find((beat, index) => typeof beat.imageIndex !== 'number' && (index < beats.length - 1 || beats.length === 1)) ??
        beats[0];
      target.imageIndex = imageIndex;
      used.add(imageIndex);
    }
  }

  // مدد من طول الـspoken (~13 حرف/ثانية) موزعة على المدة المستهدفة
  // بنسب الوزن، بحد أدنى 2.2ث للبيت و3ث للدعوة طول ما الهدف يسمح.
  const floors = beats.map((beat) => (beat.visual === 'cta' ? 3 : 2.2));
  const shares = beats.map((beat, i) => Math.max(floors[i], [...beat.spoken].length / 13) * beat.weight);
  const floorTotal = floors.reduce((sum, floor) => sum + floor, 0);
  let seconds: number[];
  if (targetSeconds < floorTotal) {
    const total = shares.reduce((sum, share) => sum + share, 0) || 1;
    seconds = shares.map((share) => (targetSeconds * share) / total);
  } else {
    seconds = new Array<number>(beats.length).fill(0);
    let remaining = targetSeconds;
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
    const value = i === beats.length - 1 ? targetSeconds - assigned : Math.round(seconds[i] * 100) / 100;
    beat.seconds = Math.max(0.1, Math.round(value * 100) / 100);
    assigned += beat.seconds;
  });

  return {
    title: clampText(board.title, 48) || clampText(fallbackTitle, 48) || (beats[0].headline as string),
    logline: clampText(board.logline, 90),
    beats,
  };
};

/** تظبيط رد الموديل على بنية النمط قبل ما يرجع للعميل: عدد/ترتيب/حدود. */
const fitScripts = (scripts: unknown[], styleId: string, sceneCount: number, durationSeconds: number, imageCount = 0): unknown[] => {
  const roles = rolesFor(styleId, sceneCount);
  return scripts.map((raw) => {
    const entry = (raw ?? {}) as {kind?: unknown; title?: unknown; logline?: unknown; beats?: unknown; storyboard?: unknown};
    const beats = Array.isArray(entry.beats) ? entry.beats : [];
    const picked = beats.length <= sceneCount
      ? beats
      : [beats[0], ...beats.slice(1, -1).slice(0, sceneCount - 2), beats[beats.length - 1]];
    const title = clampText(entry.title, 48) || 'سيناريو';
    // الستوري بورد اختياري: لو الموديل مرجّعوش أو رجّعه بايظ بنحذفه
    // والسكربت القديم بيكمل زي ما كان (توافق خلفي).
    const storyboard = fitStoryboard(entry.storyboard, title, durationSeconds, imageCount, styleId);
    return {
      kind: ['commercial', 'story', 'creative'].includes(entry.kind as string) ? entry.kind : 'commercial',
      title,
      logline: clampText(entry.logline, 90),
      ...(storyboard ? {storyboard} : {}),
      beats: roles.map((r, i) => {
        const beat = (picked[i] ?? {}) as {title?: unknown; subtitle?: unknown; items?: unknown; bigNumber?: unknown};
        const items = (Array.isArray(beat.items) ? beat.items : [])
          .map((item) => clampText(item, r.itemMax)).filter(Boolean).slice(0, r.itemsMax);
        return {
          type: r.type,
          title: clampText(beat.title, r.titleMax) || clampText(entry.title, r.titleMax) || 'مشهد',
          subtitle: clampText(beat.subtitle, r.subtitleMax),
          items,
          bigNumber: r.needsNumber ? clampText(beat.bigNumber, 10) : '',
        };
      }),
    };
  });
};

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  if (req.method !== 'POST') return fail('method_not_allowed', 'POST بس', 405);

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (limited(ip)) return fail('rate_limited', 'طلبات كتير في وقت قصير. استنى شوية وجرب تاني.', 429);

  let payload: {idea?: unknown; language?: unknown; styleId?: unknown; durationSeconds?: unknown; aspect?: unknown; images?: unknown};
  try {
    payload = await req.json();
  } catch {
    return fail('invalid_json', 'الجسم مش JSON صالح.', 400);
  }

  const idea = typeof payload.idea === 'string' ? payload.idea.trim() : '';
  if (idea.length < 3) return fail('invalid_request', 'الفكرة قصيرة أوي.', 400);
  if (idea.length > MAX_IDEA_CHARS) return fail('invalid_request', `الفكرة أطول من ${MAX_IDEA_CHARS} حرف.`, 400);

  const styleId = typeof payload.styleId === 'string' ? payload.styleId : '';
  const aspectRaw = typeof payload.aspect === 'string' ? payload.aspect : '';
  const aspect = aspectRaw === 'landscape' || aspectRaw === 'square' ? aspectRaw : 'portrait';
  const requestedDuration = Number(payload.durationSeconds);
  const durationSeconds = Number.isFinite(requestedDuration)
    ? Math.min(60, Math.max(10, Math.round(requestedDuration)))
    : 30;
  const sceneCount = sceneCountFor(durationSeconds);

  const parsedImages = parseImages(payload.images);
  if ('error' in parsedImages) return fail('invalid_images', parsedImages.error, 400);
  const images = parsedImages.images;

  if (!API_KEY) {
    return fail('missing_key', 'المفتاح لسه متحطش في إعدادات الدالة (GEMINI_API_KEY).', 503);
  }

  let upstream: Response | null = null;
  let usedModel = MODEL_CHAIN[0];
  for (const model of MODEL_CHAIN) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {'content-type': 'application/json', 'x-goog-api-key': API_KEY},
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                // الصور الأول بنفس ترتيب imageIndex، وبعدها نص البرومبت والفكرة.
                parts: [
                  ...images.map((image) => ({inlineData: {mimeType: image.mimeType, data: image.data}})),
                  {text: `${buildPrompt(styleId, ASPECT_BRIEF[aspect], sceneCount, durationSeconds, images.length)}\n\nالفكرة: ${idea}`},
                ],
              },
            ],
            generationConfig: {
              temperature: 0.75,
              responseMimeType: 'application/json',
              // الستوري بورد ضاعف حجم الرد تقريبًا (٣ سيناريوهات × بيتز كاملة).
              maxOutputTokens: 8192,
              responseSchema: {
                type: 'OBJECT',
                properties: {
                  scripts: {
                    type: 'ARRAY',
                    items: {
                      type: 'OBJECT',
                      properties: {
                        kind: {type: 'STRING', enum: ['commercial', 'story', 'creative']},
                        title: {type: 'STRING'},
                        logline: {type: 'STRING'},
                        beats: {
                          type: 'ARRAY',
                          items: {
                            type: 'OBJECT',
                            properties: {
                              type: {type: 'STRING', enum: ['title', 'feature', 'stat', 'bullets', 'cta']},
                              title: {type: 'STRING'},
                              subtitle: {type: 'STRING'},
                              items: {type: 'ARRAY', items: {type: 'STRING'}},
                              bigNumber: {type: 'STRING'},
                            },
                            required: ['type', 'title', 'subtitle', 'items', 'bigNumber'],
                          },
                        },
                        storyboard: {
                          type: 'OBJECT',
                          properties: {
                            title: {type: 'STRING'},
                            logline: {type: 'STRING'},
                            beats: {
                              type: 'ARRAY',
                              items: {
                                type: 'OBJECT',
                                properties: {
                                  purpose: {type: 'STRING'},
                                  hookKind: {type: 'STRING', enum: ['question', 'number', 'result', 'pain']},
                                  hookText: {type: 'STRING'},
                                  spoken: {type: 'STRING'},
                                  headline: {type: 'STRING'},
                                  subline: {type: 'STRING'},
                                  visual: {type: 'STRING', enum: VISUAL_TYPES},
                                  imageIndex: {type: 'INTEGER'},
                                  items: {
                                    type: 'ARRAY',
                                    items: {
                                      type: 'OBJECT',
                                      properties: {
                                        label: {type: 'STRING'},
                                        value: {type: 'STRING'},
                                        note: {type: 'STRING'},
                                      },
                                      required: ['label', 'value', 'note'],
                                    },
                                  },
                                  bigValue: {type: 'STRING'},
                                  emphasis: {type: 'STRING'},
                                  motion: {type: 'STRING', enum: MOTION_KINDS},
                                  transition: {type: 'STRING', enum: TRANSITIONS},
                                  sfx: {type: 'STRING', enum: SFX_CUES},
                                  weight: {type: 'NUMBER'},
                                },
                                required: [
                                  'purpose', 'spoken', 'headline', 'subline', 'visual', 'items',
                                  'bigValue', 'emphasis', 'motion', 'transition', 'sfx', 'weight',
                                ],
                              },
                            },
                          },
                          required: ['title', 'logline', 'beats'],
                        },
                      },
                      required: ['kind', 'title', 'logline', 'beats', 'storyboard'],
                    },
                  },
                },
                required: ['scripts'],
              },
            },
          }),
        },
      );
      upstream = response;
      usedModel = model;
      if (response.ok) break;
      if (response.status === 400 || response.status === 401 || response.status === 403) break;
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
    if (upstream?.ok) break;
    if (upstream && (upstream.status === 400 || upstream.status === 401 || upstream.status === 403)) break;
  }

  if (!upstream || !upstream.ok) {
    const status = upstream?.status ?? 0;
    const detail = upstream ? await upstream.text() : '';
    console.error(`gemini ${status} ${detail.slice(0, 200)}`);
    if (status === 400) return fail('upstream_request', 'Gemini رفض شكل الطلب. راجع إعدادات الموديل.', 502);
    if (status === 401 || status === 403) {
      return fail('upstream_key', 'المفتاح مرفوض من Gemini. اتأكد إنه صح ومفعّل.', 502);
    }
    if (status === 429) return fail('upstream_quota', 'حصة Gemini خلصت مؤقتًا. جرب بعد شوية.', 429);
    return fail('upstream_unavailable', 'موديلات Gemini مشغولة دلوقتي. جرب تاني بعد شوية.', 503);
  }

  const data = await upstream.json();
  const text: string = data?.candidates?.[0]?.content?.parts?.map((part: {text?: string}) => part.text ?? '').join('') ?? '';

  const cleaned = text
    .replace(/^\s*```(?:json)?/i, '')
    .replace(/```\s*$/, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  const candidate = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;

  let parsed: {scripts?: unknown};
  try {
    parsed = JSON.parse(candidate);
  } catch {
    console.error(`bad_model_output len=${text.length} head=${text.slice(0, 120)}`);
    return fail('bad_model_output', 'رد الموديل مش JSON صالح.', 502);
  }

  const scripts = Array.isArray(parsed.scripts) ? parsed.scripts : null;
  if (!scripts || scripts.length === 0) return fail('bad_model_output', 'رد الموديل مفيهوش سيناريوهات.', 502);

  return json({scripts: fitScripts(scripts, styleId, sceneCount, durationSeconds, images.length), model: usedModel});
});
