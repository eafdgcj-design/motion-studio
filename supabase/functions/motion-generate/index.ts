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

const buildPrompt = (styleId: string, aspectBrief: string, sceneCount: number, durationSeconds: number): string => {
  const structure = STYLE_STRUCTURE[styleId] ?? STYLE_STRUCTURE.typo;
  const roles = rolesFor(styleId, sceneCount);
  const lines = roles.map((r, i) => {
    const items = r.itemsMax > 0 ? `items من ${r.itemsMin} لـ ${r.itemsMax} نقطة، كل نقطة ${r.itemMax} حرف كحد أقصى` : 'items فاضية []';
    const num = r.needsNumber ? 'bigNumber رقم قصير من الفكرة' : 'bigNumber فاضي ""';
    return `${i + 1}. type="${r.type}" (${r.role}): ${r.guidance}. title ${r.titleMax} حرف كحد أقصى، subtitle ${r.subtitleMax} حرف كحد أقصى، ${items}، ${num}.`;
  });
  return `انت كاتب سيناريوهات موشن جرافيك قصيرة بالعربي المصري.
المستخدم هيديك فكرة فيديو ونمط بصري ومدة. رجّع ٣ سيناريوهات مختلفة، كل واحد ${sceneCount} مشاهد بالظبط (إجمالي ${durationSeconds} ثانية) بالترتيب والأدوار دي، متغيّرش الترتيب ولا الأنواع:
النمط البصري: ${structure.brief}
شكل الكادر: ${aspectBrief}
${lines.join('\n')}
الحدود دي حدود شاشة حقيقية: النص الأطول هيتقص، فاكتب أقصر منها.
- ممنوع الكليشيه خالص، وأي جملة عامة تنفع لأي منتج: "الحل اللي بتدور عليه"، وأي عنوان يبدأ بـ"الحل"، "ابدأ دلوقتي" في أكتر من سيناريو واحد، "أسرع من الطريقة التقليدية"، "سعر يناسب ميزانيتك"، "مش بس ... ده كمان". كل جملة لازم تكون فيها حاجة من الفكرة نفسها: اسم مكان، رقم، خدمة، أو مشكلة حقيقية.
- ممنوع اختراع أرقام أو أسعار أو وعود مش موجودة في الفكرة.
- كل سيناريو مختلف عن التانيين في الزاوية والكلمات، مش نفس المشاهد بترتيب مختلف.
رجّع JSON فقط بالشكل: {"scripts":[{"kind":"commercial","title":"اسم السيناريو","logline":"سطر عن الفكرة","beats":[{"type":"title","title":"...","subtitle":"...","items":[],"bigNumber":""}]}]}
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

/** تظبيط رد الموديل على بنية النمط قبل ما يرجع للعميل: عدد/ترتيب/حدود. */
const fitScripts = (scripts: unknown[], styleId: string, sceneCount: number): unknown[] => {
  const roles = rolesFor(styleId, sceneCount);
  return scripts.map((raw) => {
    const entry = (raw ?? {}) as {kind?: unknown; title?: unknown; logline?: unknown; beats?: unknown};
    const beats = Array.isArray(entry.beats) ? entry.beats : [];
    const picked = beats.length <= sceneCount
      ? beats
      : [beats[0], ...beats.slice(1, -1).slice(0, sceneCount - 2), beats[beats.length - 1]];
    return {
      kind: ['commercial', 'story', 'creative'].includes(entry.kind as string) ? entry.kind : 'commercial',
      title: clampText(entry.title, 48) || 'سيناريو',
      logline: clampText(entry.logline, 90),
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
              {role: 'user', parts: [{text: `${buildPrompt(styleId, ASPECT_BRIEF[aspect], sceneCount, durationSeconds)}\n\nالفكرة: ${idea}`}]},
            ],
            generationConfig: {
              temperature: 0.75,
              responseMimeType: 'application/json',
              maxOutputTokens: 4096,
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
                      },
                      required: ['kind', 'title', 'logline', 'beats'],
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

  return json({scripts: fitScripts(scripts, styleId, sceneCount), model: usedModel});
});
