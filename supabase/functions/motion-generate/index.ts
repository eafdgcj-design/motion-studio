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

const STYLE_BRIEF: Record<string, string> = {
  typo: 'kinetic/تايبوغرافي: جمل قصيرة جدًا (٣–٥ كلمات)، كلمة واحدة هي البطل، بلا تفاصيل. الأرقام بصيغة مبالغة واحدة بس.',
  bento: 'bento/شبكة بينتو: خطوات أو مقارنة بين خيارين أو ثلاث، كل نقطة قصيرة ومتوازية في الطول، تنفع تتحط في خلايا شبكة.',
  paper: 'paper/كولاج ورقي: قصة متسلسلة بصوت إنساني دافي، جمل تحكي وتنتقل من لحظة للتانية، كأنها قصاصات مكتوبة بإيد.',
  map: 'map/خريطة وبيانات: المكان أولًا بعدين المقدار. استخدم أرقام ومسافات ومناطق (مثال: "٣ دقايق من الجامعة") بدل الكلام العام.',
  glass: 'glass/زجاج: إحساس منتج فاخر، جمل قصيرة عن الملمس والجودة والتفاصيل، بلا مبالغات رخيصة.',
  doodle: 'doodle/اسكتش ورقي: خطوات تفكير، سؤال وجواب، تصحيح ذاتي ("فكرنا… لكن")، بلغة بسيطة زي حد بيرسم على ورقة.',
};

const ASPECT_BRIEF: Record<string, string> = {
  portrait: 'الكادر رأسي (ريلز/ستوري): جمل قصيرة جدًا، ٧ كلمات كحد أقصى للعنوان.',
  landscape: 'الكادر أفقي (يوتيوب): الجملة تقدر توصل ٩ كلمات، والسطر التوضيحي يوضّح أكتر.',
  square: 'الكادر مربع: جمل متوسطة، ٨ كلمات كحد أقصى للعنوان.',
};

const buildPrompt = (styleBrief: string, aspectBrief: string, sceneCount: number, durationSeconds: number): string => `انت كاتب سيناريوهات موشن جرافيك قصيرة بالعربي المصري.
المستخدم هيديك فكرة فيديو ونمط بصري ومدة. رجّع ٣ سيناريوهات مختلفة، كل واحد ${sceneCount} مشاهد بالظبط (إجمالي ${durationSeconds} ثانية).
روح السيناريو لازم تخدم النمط البصري:
${styleBrief}
شكل الكادر: ${aspectBrief}
كل مشهد لازم يكون بالشكل ده بالظبط:
{"type":"title|feature|stat|bullets|cta","title":"جملة قصيرة","subtitle":"سطر صغير","items":["نقطة","نقطة"],"bigNumber":"3x"}
- "type" لازم واحد من الخمسة دول.
- "items" تستخدمها مع feature أو bullets بس (٢ لـ ٤ نقط، كل نقطة ٤ كلمات كحد أقصى)، وسيبها فاضية غير كده.
- "bigNumber" تستخدمها مع stat بس، وسيبها فاضية غير كده.
- العنوان ٧ كلمات كحد أقصى، والعربي مصري بسيط.
- ممنوع الكليشيه خالص، وأي جملة عامة تنفع لأي منتج: "الحل اللي بتدور عليه"، وأي عنوان يبدأ بـ"الحل" أو "الحل بقى/بقا"، "ابدأ دلوقتي" في أكتر من سيناريو واحد، "أسرع من الطريقة التقليدية"، "سعر يناسب ميزانيتك"، "مش بس ... ده كمان". كل جملة لازم تكون فيها حاجة من الفكرة نفسها: اسم المكان، رقم، خدمة، أو مشكلة حقيقية للعميل.
- كل سيناريو لازم يبقى مختلف عن التانيين في الزاوية والكلمات، مش نفس المشاهد بترتيب مختلف.
رجّع JSON فقط من غير أي كلام تاني بالشكل ده:
{"scripts":[{"kind":"commercial","title":"اسم السيناريو","logline":"سطر عن الفكرة","beats":[...]}]}
"kind" لازم يكون واحد من: commercial, story, creative.`;

const styleBriefFor = (styleId: string): string => STYLE_BRIEF[styleId] ?? STYLE_BRIEF.typo;

const sceneCountFor = (durationSeconds: number): number => {
  if (durationSeconds <= 15) return 3;
  if (durationSeconds <= 30) return 4;
  return 6;
};

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  if (req.method !== 'POST') return fail('method_not_allowed', 'POST بس', 405);

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (limited(ip)) return fail('rate_limited', 'طلبات كتير في وقت قصير. استنى شوية وجرب تاني.', 429);

  let payload: {idea?: unknown; language?: unknown; styleId?: unknown; durationSeconds?: unknown; aspect?: unknown};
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
              {role: 'user', parts: [{text: `${buildPrompt(styleBriefFor(styleId), ASPECT_BRIEF[aspect], sceneCount, durationSeconds)}\n\nالفكرة: ${idea}`}]},
            ],
            generationConfig: {temperature: 0.9, responseMimeType: 'application/json', maxOutputTokens: 2048},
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

  return json({scripts, model: usedModel});
});
