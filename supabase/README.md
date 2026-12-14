# Gemini داخل الاستوديو (Supabase Edge Function)

المفتاح مبيتحطش في المتصفح ولا في الريبو. المتصفح بيكلم دالة على Supabase، والدالة هي الوحيدة اللي شايلة المفتاح في Secrets.

```
web (browser)  →  supabase/functions/motion-generate  →  Gemini API
                        ▲ GEMINI_API_KEY (secret)
```

## الملفات

- `supabase/functions/motion-generate/index.ts` — الدالة: بتستقبل `{idea}` وترجع ٣ سيناريوهات JSON، فيها CORS، تحقق من المدخلات، حد استخدام بسيط لكل IP، وأكواد أخطاء واضحة (`missing_key`, `rate_limited`, `upstream_quota`, `bad_model_output`).
- `web/lib/geminiClient.ts` — العميل في المتصفح. لو `VITE_GEMINI_ENDPOINT` فاضي، الاستوديو بيفضل في الوضع التجريبي ويقول كده في الواجهة.

## النشر

```bash
supabase functions deploy motion-generate --project-ref <project-ref>
```

أو من الداشبورد: Project → Edge Functions → Deploy a new function → الاسم `motion-generate` → الصق محتوى `index.ts`.

## المفتاح (بيتحط مرة واحدة من الداشبورد)

Project → Edge Functions → Secrets → Add new secret:

- `GEMINI_API_KEY` = المفتاح من Google AI Studio
- `GEMINI_MODEL` = `gemini-3.5-flash-lite` (اختياري)

## بعد ما الدالة تشتغل

```bash
VITE_GEMINI_ENDPOINT=https://<project-ref>.supabase.co/functions/v1/motion-generate npm run build
```

من غير المتغير ده، الواجهة بتفضل Demo Mode ومش بتحاول تتصل بأي حاجة.
