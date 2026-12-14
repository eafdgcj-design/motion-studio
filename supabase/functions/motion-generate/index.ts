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

const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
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

const PROMPT = `انت كاتب سيناريوهات موشن جرافيك قصيرة بالعربي المصري.
المستخدم هيديك فكرة فيديو. رجّع ٣ سيناريوهات مختلفة، كل واحد ٤ لـ ٦ مشاهد.
كل مشهد لازم يكون بالشكل ده بالظبط:
{"type":"title|feature|stat|bullets|cta","title":"جملة قصيرة","subtitle":"سطر صغير","items":["نقطة","نقطة"],"bigNumber":"3x"}
- "type" لازم واحد من الخمسة دول.
- "items" تستخدمها مع feature أو bullets بس (٢ لـ ٤ نقط، كل نقطة ٤ كلمات كحد أقصى)، وسيبها فاضية غير كده.
- "bigNumber" تستخدمها مع stat بس، وسيبها فاضية غير كده.
- العنوان ٧ كلمات كحد أقصى، والعربي مصري بسيط.
رجّع JSON فقط من غير أي كلام تاني بالشكل ده:
{"scripts":[{"kind":"commercial","title":"اسم السيناريو","logline":"سطر عن الفكرة","beats":[...]}]}
"kind" لازم يكون واحد من: commercial, story, creative.`;

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  if (req.method !== 'POST') return fail('method_not_allowed', 'POST بس', 405);

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (limited(ip)) return fail('rate_limited', 'طلبات كتير في وقت قصير. استنى شوية وجرب تاني.', 429);

  let payload: {idea?: unknown; language?: unknown};
  try {
    payload = await req.json();
  } catch {
    return fail('invalid_json', 'الجسم مش JSON صالح.', 400);
  }

  const idea = typeof payload.idea === 'string' ? payload.idea.trim() : '';
  if (idea.length < 3) return fail('invalid_request', 'الفكرة قصيرة أوي.', 400);
  if (idea.length > MAX_IDEA_CHARS) return fail('invalid_request', `الفكرة أطول من ${MAX_IDEA_CHARS} حرف.`, 400);

  if (!API_KEY) {
    return fail('missing_key', 'المفتاح لسه متحطش في إعدادات الدالة (GEMINI_API_KEY).', 503);
  }

  const upstream = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: 'POST',
      headers: {'content-type': 'application/json', 'x-goog-api-key': API_KEY},
      body: JSON.stringify({
        contents: [{role: 'user', parts: [{text: `${PROMPT}\n\nالفكرة: ${idea}`}]}],
        generationConfig: {
          temperature: 0.9,
          responseMimeType: 'application/json',
          maxOutputTokens: 2048,
          // No thinking pass: this is a short copywriting task, and a thought
          // part would sit next to the JSON and break parsing.
          thinkingConfig: {thinkingBudget: 0},
        },
      }),
    },
  );

  if (!upstream.ok) {
    const detail = await upstream.text();
    // Log the status only: the body can echo request content.
    console.error(`gemini ${upstream.status} ${detail.slice(0, 200)}`);
    if (upstream.status === 429) return fail('upstream_quota', 'حصة Gemini خلصت مؤقتًا. جرب بعد شوية.', 429);
    if (upstream.status === 400 || upstream.status === 403) {
      return fail('upstream_key', 'المفتاح مرفوض من Gemini. اتأكد إنه صح ومفعّل.', 502);
    }
    return fail('upstream_error', `Gemini رجّع خطأ (${upstream.status}).`, 502);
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

  return json({scripts, model: MODEL});
});
