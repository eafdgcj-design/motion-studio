// Supabase Edge Function: تعليق صوتي بلهجة مصرية عبر Gemini TTS.
//
// الافتراضي دلوقتي single-take: كل السطور بتتولّد في طلب TTS واحد
// متواصل وكليب واحد index 0 — طلب واحد بدل طلب لكل مشهد، فالحصة
// بتتحرق مرة واحدة مش بعدد المشاهد. اللي عايز كليب لكل سطر يبعت
// singleTake: false صراحةً (سلوك قديم، بيستهلك حصة أكتر).
// اختياري: speed (0.8..1.3) بيوجّه سرعة الإلقاء.
// المفتاح GEMINI_API_KEY عايش في أسرار الدالة بس — نفس مفتاح motion-generate.
//
// المرونة: عند 429/5xx/انقطاع شبكة بنجرّب الموديل اللي بعده في السلسلة
// فورًا، ولو الكل فشل بخطأ قابل للإعادة بنستنى backoff قصير ونعيد
// جولة تانية — كل ده داخل ميزانية وقت ثابتة. أكواد الخطأ بتفرّق بين
// الحصة (upstream_quota) والمفتاح (upstream_key) وتعطّل الخدمة
// (upstream_unavailable) وطلب مرفوض (upstream_bad_request).
//
// Deploy:  supabase functions deploy motion-voice --project-ref <ref>
// Secrets: GEMINI_API_KEY (موجود أصلًا) · GEMINI_TTS_MODEL (اختياري)

const MODEL_CHAIN: string[] = [
  Deno.env.get('GEMINI_TTS_MODEL') ?? 'gemini-2.5-flash-preview-tts',
  'gemini-2.5-pro-preview-tts',
].filter((model, index, all) => all.indexOf(model) === index);
const API_KEY = Deno.env.get('GEMINI_API_KEY');
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? '*';

const MAX_LINES = 8;
const MAX_LINE_CHARS = 240;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 6;
const VOICES = ['Kore', 'Puck', 'Charon', 'Aoede', 'Fenrir', 'Leda', 'Orus', 'Zephyr'];

// ميزانية وقت المحاولات كلها: جولتين على السلسلة بالكتير، وكل محاولة
// ليها timeout لوحدها عشان طلب معلّق مياكلش الميزانية كلها.
const TOTAL_BUDGET_MS = 55_000;
const ATTEMPT_TIMEOUT_MS = 30_000;
const MAX_ROUNDS = 2;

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

const fail = (code: string, message: string, status: number, detail?: Record<string, unknown>): Response =>
  json({error: {code, message, ...(detail ? {detail} : {})}}, status);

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

const clampSpeed = (value: unknown): number => {
  const speed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(speed) ? Math.min(1.3, Math.max(0.8, speed)) : 1;
};

/** توجيه السرعة: عند 1 مفيش سطر زيادة، فالسلوك الافتراضي زي ما كان. */
const paceLine = (speed: number): string | null => {
  if (speed > 1.02) {
    return `السرعة: أسرع من الإلقاء الطبيعي بحوالي ${Math.round((speed - 1) * 100)}٪ — إيقاع خفيف ومتحمس، بس كل كلمة واضحة ومفيش حروف بتتاكل.`;
  }
  if (speed < 0.98) {
    return `السرعة: أهدى من الإلقاء الطبيعي بحوالي ${Math.round((1 - speed) * 100)}٪ — على مهلك وبثقة، من غير ما الإيقاع يموت.`;
  }
  return null;
};

/** توجيه الأداء: مصري خفيف، حماسي، إعلاني — من غير ما يقرأ التعليمات نفسها. */
const styledPrompt = (line: string, speed = 1): string =>
  [
    'اقرأ النص اللي بين العلامتين بلهجة مصرية خفيفة وطبيعية، زي معلّق إعلانات سوشيال ميديا:',
    'حماسي وواضح، إيقاع سريع من غير استعجال، ووقفات قصيرة عند علامات الترقيم.',
    paceLine(speed),
    'متقراش التعليمات دي، اقرأ النص بس.',
    `النص: «${line}»`,
  ]
    .filter(Boolean)
    .join('\n');

/**
 * قراءة واحدة متواصلة: كل السطور في طلب TTS واحد، فالوقفات بين الجمل
 * طبيعية من نفس النفس بدل سكوت الكليبات المنفصلة. سطر لكل جملة في
 * النص، والوقفة القصيرة عند كل سطر جديد.
 */
const singleTakePrompt = (lines: string[], speed = 1): string =>
  [
    'اقرأ النص اللي بين العلامتين بلهجة مصرية خفيفة وطبيعية، زي معلّق إعلانات سوشيال ميديا، قراءة واحدة متواصلة من أوله لآخره:',
    'حماسي وواضح، إيقاع سريع من غير استعجال. وقفة قصيرة وطبيعية عند نهاية كل سطر، وكمل على طول من غير سكوت طويل ومن غير ما تبدأ من الأول.',
    paceLine(speed),
    'متقراش التعليمات دي، ومتقراش أرقام أو عناوين، اقرأ النص بس.',
    `النص: «${lines.join('\n')}»`,
  ]
    .filter(Boolean)
    .join('\n');

const base64ToBytes = (base64: string): Uint8Array => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};

/** Gemini بيرجع PCM خام 16-bit mono — بنلفّه في WAV عشان المتصفح يشغّله ويمكسه. */
const pcmToWav = (pcm: Uint8Array, sampleRate: number): Uint8Array => {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeText = (offset: number, text: string): void => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, 'RIFF');
  view.setUint32(4, 36 + pcm.length, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, pcm.length, true);
  const wav = new Uint8Array(44 + pcm.length);
  wav.set(new Uint8Array(header), 0);
  wav.set(pcm, 44);
  return wav;
};

type Clip = {index: number; wavBase64: string; seconds: number; sampleRate: number};

type FailureKind = 'quota' | 'key' | 'upstream' | 'bad_request' | 'no_audio';

type AttemptFailure = {
  model: string;
  /** حالة HTTP، أو 0 لانقطاع شبكة/timeout. */
  status: number;
  kind: FailureKind;
  /** إعادة المحاولة بعد انتظار ممكن تنجح (429 لحظي/5xx/شبكة/رد فاضي). */
  retryable: boolean;
  retryAfterMs: number | null;
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * بيقرأ تلميح الانتظار من Gemini: هيدر Retry-After (ثواني) أو
 * retryDelay في جسم الخطأ (زي "27s" أو "1.5s"). بيرجع null لو مفيش.
 */
export const parseRetryAfterMs = (headerValue: string | null, bodyText: string): number | null => {
  const headerSeconds = headerValue ? Number(headerValue) : NaN;
  if (Number.isFinite(headerSeconds) && headerSeconds >= 0) return Math.round(headerSeconds * 1000);
  const match = /"retryDelay"\s*:\s*"([\d.]+)s"/.exec(bodyText);
  if (match) {
    const seconds = Number(match[1]);
    if (Number.isFinite(seconds)) return Math.round(seconds * 1000);
  }
  return null;
};

/**
 * مدة الانتظار قبل الجولة التانية: backoff أُسّي (1.5s ثم 4s) مع jitter،
 * وبنحترم تلميح Gemini لو أطول — بس بسقف 10 ثواني، لأن تلميح أطول من
 * كده معناه غالبًا حصة يومية خلصت والانتظار جوه الدالة مش هيحلّها.
 */
export const backoffMs = (round: number, retryAfterMs: number | null, random = Math.random): number => {
  const base = round <= 1 ? 1500 : 4000;
  const jittered = base + Math.round(random() * 500);
  const hinted = retryAfterMs !== null ? Math.min(retryAfterMs, 10_000) : 0;
  return Math.max(jittered, hinted);
};

/**
 * تصنيف فشل محاولة واحدة. ملحوظات مهمة:
 * - مفتاح غلط من Gemini بييجي أحيانًا 400 مع API_KEY_INVALID مش 401،
 *   فبنبص على نص الخطأ قبل ما نصنّفه طلب مرفوض.
 * - 403 ممكن يكون الموديل مش متاح لخطة المفتاح (زي pro على المجاني)
 *   مش المفتاح نفسه بايظ، فهو مش retryable لنفس الموديل لكنه ميوقفش
 *   تجربة الموديل اللي بعده.
 * - 400/404 ممكن يكونوا خاصين بالموديل (اتشال/اتغيّر اسمه) فبنجرّب
 *   اللي بعده، بس منعيدش نفس المحاولة بعد انتظار.
 */
export const classifyFailure = (status: number, bodyText: string): {kind: FailureKind; retryable: boolean} => {
  if (/API_KEY_INVALID|API key not valid|API key expired/i.test(bodyText)) {
    return {kind: 'key', retryable: false};
  }
  if (status === 429) return {kind: 'quota', retryable: true};
  if (status === 401 || status === 403) return {kind: 'key', retryable: false};
  if (status === 0 || status >= 500) return {kind: 'upstream', retryable: true};
  return {kind: 'bad_request', retryable: false};
};

/**
 * الكود النهائي من كل المحاولات الفاشلة. الأولوية للحصة: لو موديل
 * قال 429 والتاني قال 403 (مش متاح للخطة)، السبب الحقيقي اللي
 * المستخدم يقدر يتصرف على أساسه هو الحصة مش المفتاح.
 */
export const finalErrorCode = (failures: AttemptFailure[]): {code: string; status: number} => {
  if (failures.some((f) => f.kind === 'quota')) return {code: 'upstream_quota', status: 429};
  if (failures.length > 0 && failures.every((f) => f.kind === 'key')) {
    return {code: 'upstream_key', status: 502};
  }
  if (failures.some((f) => f.kind === 'no_audio') && failures.every((f) => f.kind === 'no_audio')) {
    return {code: 'upstream_no_audio', status: 503};
  }
  if (failures.some((f) => f.kind === 'upstream')) return {code: 'upstream_unavailable', status: 503};
  if (failures.some((f) => f.kind === 'key')) return {code: 'upstream_key', status: 502};
  return {code: 'upstream_bad_request', status: 502};
};

const ERROR_MESSAGES: Record<string, string> = {
  upstream_quota:
    'حصة Gemini الصوتية خلصت مؤقتًا (جرّبنا كل الموديلات المتاحة). الحصة بتتجدد لوحدها — استنى شوية واضغط «حاول تاني»، أو قلّل عدد المشاهد/النص.',
  upstream_key: 'مفتاح Gemini مرفوض أو الموديل مش متاح لخطة المفتاح. اتأكد إن المفتاح صح ومفعّل في إعدادات الدالة.',
  upstream_unavailable: 'خدمة توليد الصوت مش متاحة دلوقتي. الفيديو هيتصدّر بالموسيقى والمؤثرات، أو حاول تاني بعد شوية.',
  upstream_no_audio: 'Gemini رد من غير صوت. حاول تاني، ولو اتكررت قلّل النص.',
  upstream_bad_request: 'Gemini رفض طلب التوليد. قلّل نص المشاهد أو حاول تاني.',
};

type SynthResult =
  | {ok: true; clip: Clip; model: string; attempts: number}
  | {ok: false; failures: AttemptFailure[]; attempts: number};

const attemptOnce = async (
  model: string,
  prompt: string,
  voice: string,
  index: number,
  timeoutMs: number,
): Promise<{clip: Clip} | {failure: AttemptFailure}> => {
  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {'content-type': 'application/json', 'x-goog-api-key': API_KEY ?? ''},
        body: JSON.stringify({
          contents: [{role: 'user', parts: [{text: prompt}]}],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {prebuiltVoiceConfig: {voiceName: voice}},
            },
          },
        }),
        signal: AbortSignal.timeout(Math.max(1000, timeoutMs)),
      },
    );
  } catch (error) {
    // انقطاع شبكة أو timeout: قبل كده الاستثناء كان بيطلع بره الدالة
    // ويرجع 500 من غير JSON. دلوقتي فشل قابل للإعادة زي أي 5xx.
    console.error(`tts ${model} network ${error instanceof Error ? error.message : String(error)}`);
    return {failure: {model, status: 0, kind: 'upstream', retryable: true, retryAfterMs: null}};
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error(`tts ${model} ${response.status} ${detail.slice(0, 200)}`);
    const {kind, retryable} = classifyFailure(response.status, detail);
    return {
      failure: {
        model,
        status: response.status,
        kind,
        retryable,
        retryAfterMs: parseRetryAfterMs(response.headers.get('retry-after'), detail),
      },
    };
  }

  const data = await response.json().catch(() => null);
  const part = data?.candidates?.[0]?.content?.parts?.find(
    (p: {inlineData?: {data?: string; mimeType?: string}}) => p.inlineData?.data,
  );
  const inline = part?.inlineData;
  if (!inline?.data) {
    console.error(`tts ${model} 200 without audio`);
    return {failure: {model, status: 200, kind: 'no_audio', retryable: true, retryAfterMs: null}};
  }
  const rateMatch = /rate=(\d+)/.exec(inline.mimeType ?? '');
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const pcm = base64ToBytes(inline.data);
  const wav = pcmToWav(pcm, sampleRate);
  return {
    clip: {
      index,
      wavBase64: bytesToBase64(wav),
      seconds: Math.round((pcm.length / 2 / sampleRate) * 100) / 100,
      sampleRate,
    },
  };
};

/**
 * توليد كليب واحد بسلسلة الموديلات: جولة أولى على كل موديل بالترتيب
 * (429/5xx بيعدّي للي بعده فورًا)، ولو الفشل كله قابل للإعادة ولسه
 * في وقت، انتظار backoff وجولة تانية. مفتاح بايظ بيوقف كل حاجة من
 * أول مرة لأنه هيبوّظ كل الموديلات بنفس الشكل.
 */
const synthesize = async (
  prompt: string,
  voice: string,
  index: number,
  deadline: number,
): Promise<SynthResult> => {
  const failures: AttemptFailure[] = [];
  let attempts = 0;
  for (let round = 1; round <= MAX_ROUNDS; round += 1) {
    for (const model of MODEL_CHAIN) {
      const remaining = deadline - Date.now();
      if (remaining <= 1000) return {ok: false, failures, attempts};
      attempts += 1;
      const result = await attemptOnce(model, prompt, voice, index, Math.min(ATTEMPT_TIMEOUT_MS, remaining));
      if ('clip' in result) return {ok: true, clip: result.clip, model, attempts};
      failures.push(result.failure);
      if (result.failure.kind === 'key' && result.failure.status !== 403) {
        // 401 أو API_KEY_INVALID: المفتاح نفسه، مفيش فايدة من باقي السلسلة.
        return {ok: false, failures, attempts};
      }
    }
    const retryable = failures.filter((f) => f.retryable);
    if (round === MAX_ROUNDS || retryable.length === 0) break;
    const hint = retryable.reduce<number | null>(
      (max, f) => (f.retryAfterMs !== null ? Math.max(max ?? 0, f.retryAfterMs) : max),
      null,
    );
    // تلميح انتظار أطول من 10 ثواني = حصة يومية غالبًا؛ منضيّعش وقت
    // الدالة في انتظار مش هيفتح الحصة، ونرجّع الخطأ على طول.
    if (hint !== null && hint > 10_000) break;
    const wait = backoffMs(round, hint);
    if (Date.now() + wait + 1000 >= deadline) break;
    await sleep(wait);
  }
  return {ok: false, failures, attempts};
};

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  if (req.method !== 'POST') return fail('method_not_allowed', 'POST بس', 405);

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (limited(ip)) {
    return fail('rate_limited', 'طلبات كتير في وقت قصير من نفس الجهاز. استنى دقايق وجرب تاني.', 429);
  }

  let payload: {lines?: unknown; voice?: unknown; speed?: unknown; singleTake?: unknown};
  try {
    payload = await req.json();
  } catch {
    return fail('invalid_json', 'الجسم مش JSON صالح.', 400);
  }

  const lines = (Array.isArray(payload.lines) ? payload.lines : [])
    .map((line) => (typeof line === 'string' ? line.trim() : ''))
    .filter((line) => line.length > 0)
    .slice(0, MAX_LINES)
    .map((line) => line.slice(0, MAX_LINE_CHARS));
  if (lines.length === 0) return fail('invalid_request', 'مفيش سطور تعليق صوتي.', 400);

  const voice = typeof payload.voice === 'string' && VOICES.includes(payload.voice) ? payload.voice : 'Kore';
  const speed = clampSpeed(payload.speed);
  // الافتراضي قراءة واحدة متواصلة (طلب واحد). كليب لكل سطر بس لو
  // العميل طلبه صراحةً بـ singleTake: false.
  const singleTake = payload.singleTake !== false;

  if (!API_KEY) {
    return fail('missing_key', 'المفتاح لسه متحطش في إعدادات الدالة (GEMINI_API_KEY).', 503);
  }

  const deadline = Date.now() + TOTAL_BUDGET_MS;
  const clips: Clip[] = [];
  let usedModel = MODEL_CHAIN[0];
  let totalAttempts = 0;
  const prompts = singleTake
    ? [singleTakePrompt(lines, speed)]
    : lines.map((line) => styledPrompt(line, speed));
  for (let i = 0; i < prompts.length; i += 1) {
    const result = await synthesize(prompts[i], voice, i, deadline);
    totalAttempts += result.attempts;
    if (!result.ok) {
      const {code, status} = finalErrorCode(result.failures);
      const retryAfterMs = result.failures.reduce<number | null>(
        (max, f) => (f.retryAfterMs !== null ? Math.max(max ?? 0, f.retryAfterMs) : max),
        null,
      );
      return fail(code, ERROR_MESSAGES[code] ?? ERROR_MESSAGES.upstream_unavailable, status, {
        modelsTried: [...new Set(result.failures.map((f) => f.model))],
        statuses: result.failures.map((f) => f.status),
        attempts: totalAttempts,
        completedClips: clips.length,
        ...(retryAfterMs !== null ? {retryAfterSeconds: Math.ceil(retryAfterMs / 1000)} : {}),
      });
    }
    usedModel = result.model;
    clips.push(result.clip);
  }

  return json({clips, voice, model: usedModel, speed, singleTake, attempts: totalAttempts});
});
