// Supabase Edge Function: تعليق صوتي بلهجة مصرية عبر Gemini TTS.
//
// المتصفح يبعت سطر لكل مشهد، والدالة تولّد كل سطر لوحده بنفس الصوت
// وترجّع WAV (base64) لكل سطر، والعميل يركّبهم على توقيتات المشاهد.
// اختياري: speed (0.8..1.3) بيوجّه سرعة الإلقاء، وsingleTake بيولّد
// كل السطور في طلب واحد متواصل ويرجّع كليب واحد index 0.
// المفتاح GEMINI_API_KEY عايش في أسرار الدالة بس — نفس مفتاح motion-generate.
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

const fail = (code: string, message: string, status: number): Response =>
  json({error: {code, message}}, status);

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

const synthesize = async (
  prompt: string,
  voice: string,
  index: number,
): Promise<{clip?: Clip; model?: string; status?: number}> => {
  let lastStatus = 0;
  for (const model of MODEL_CHAIN) {
    const response = await fetch(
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
      },
    );
    lastStatus = response.status;
    if (!response.ok) {
      const detail = await response.text();
      console.error(`tts ${model} ${response.status} ${detail.slice(0, 200)}`);
      if (response.status === 400 || response.status === 401 || response.status === 403) break;
      continue;
    }
    const data = await response.json();
    const part = data?.candidates?.[0]?.content?.parts?.find(
      (p: {inlineData?: {data?: string; mimeType?: string}}) => p.inlineData?.data,
    );
    const inline = part?.inlineData;
    if (!inline?.data) continue;
    const rateMatch = /rate=(\d+)/.exec(inline.mimeType ?? '');
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    const pcm = base64ToBytes(inline.data);
    const wav = pcmToWav(pcm, sampleRate);
    return {
      model,
      clip: {
        index,
        wavBase64: bytesToBase64(wav),
        seconds: Math.round((pcm.length / 2 / sampleRate) * 100) / 100,
        sampleRate,
      },
    };
  }
  return {status: lastStatus};
};

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  if (req.method !== 'POST') return fail('method_not_allowed', 'POST بس', 405);

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (limited(ip)) return fail('rate_limited', 'طلبات كتير في وقت قصير. استنى شوية وجرب تاني.', 429);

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
  const singleTake = payload.singleTake === true;

  if (!API_KEY) {
    return fail('missing_key', 'المفتاح لسه متحطش في إعدادات الدالة (GEMINI_API_KEY).', 503);
  }

  const clips: Clip[] = [];
  let usedModel = MODEL_CHAIN[0];
  // singleTake: طلب واحد بكل السطور وكليب واحد index 0، وغير كده
  // كليب لكل سطر زي ما كان.
  const prompts = singleTake
    ? [singleTakePrompt(lines, speed)]
    : lines.map((line) => styledPrompt(line, speed));
  for (let i = 0; i < prompts.length; i += 1) {
    const result = await synthesize(prompts[i], voice, i);
    if (!result.clip) {
      const status = result.status ?? 0;
      if (status === 429) return fail('upstream_quota', 'حصة Gemini خلصت مؤقتًا. جرب بعد شوية.', 429);
      if (status === 401 || status === 403) {
        return fail('upstream_key', 'المفتاح مرفوض من Gemini. اتأكد إنه صح ومفعّل.', 502);
      }
      return fail('upstream_unavailable', 'توليد الصوت مش متاح دلوقتي. الفيديو هيتصدّر بالموسيقى والمؤثرات.', 503);
    }
    usedModel = result.model ?? usedModel;
    clips.push(result.clip);
  }

  return json({clips, voice, model: usedModel, speed, singleTake});
});
