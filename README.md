# استوديو الموشن — Motion Studio

مشروع [Remotion](https://www.remotion.dev/) لإنتاج فيديوهات موشن جرافيك عمودية (1080×1920) بالكود، من غير فتح أي محرر أو متصفح يدوي.

الفيديو بيطلع من سطر أوامر واحد، فممكن يشتغل بعدين على سيرفر أو GitHub Actions.

## المتطلبات

- Node.js 18 أو أحدث
- Chrome أو Chromium مثبت على الجهاز
- ffmpeg (Remotion بيجيبه معاه)

## التشغيل

```bash
npm install
```

معاينة تفاعلية في المتصفح (للتطوير بس):

```bash
npm run studio
```

إنتاج الفيديو:

```bash
npm run render
```

الناتج: `out/demo.mp4` — 1080×1920، 30 إطار/ثانية، ٥ ثواني، H.264.

صورة واحدة (للتأكد السريع من التصميم):

```bash
npm run still
```

الناتج: `out/frame.png`.

### لو Chrome مش في المسار الافتراضي

```bash
npx remotion render src/index.ts Demo out/demo.mp4 --browser-executable=/usr/bin/google-chrome
```

### على جهاز بمعالج واحد

الرندر بيستخدم عدد أنوية المعالج. لو الجهاز بطيء أو الرام قليلة، قلّل التوازي:

```bash
npx remotion render src/index.ts Demo out/demo.mp4 --concurrency=1
```

## بنية المشروع

```
motion-studio/
├── src/
│   ├── index.ts        نقطة الدخول (registerRoot)
│   ├── Root.tsx        تعريف الـCompositions والأبعاد والمدة
│   └── Demo.tsx        القالب التجريبي: نص عربي RTL + عناصر متحركة
├── remotion.config.ts  إعدادات الرندر (صيغة الصور، التوازي، الاستبدال)
├── package.json
└── tsconfig.json
```

## إضافة قالب جديد

1. اعمل ملف في `src/` فيه الكومبوننت بتاعك.
2. سجّله في `src/Root.tsx` جوّه `<Composition />` بـ`id` وأبعاد ومدة.
3. رندر: `npx remotion render src/index.ts <id> out/<name>.mp4`

كل قالب بياخد بياناته من `defaultProps`، فممكن تعمل نسخة مختلفة من نفس القالب بأرقام أو نصوص تانية من غير ما تلمس الكود.

## ملاحظات تقنية

- النص العربي محتاج خط فيه دعم عربي. الموجود في النظام هنا `Noto Sans Arabic`، والقالب بيستخدمه مع `direction: rtl`.
- الحركة كلها محسوبة من رقم الإطار (`useCurrentFrame`) و`spring` — يعني الرندر ثابت ونفس النتيجة كل مرة.
- مفيش أي اعتماد على متصفح مفتوح أو تسجيل دخول. الرندر بيشتغل headless بالكامل.

## English quick start

```bash
npm install
npm run render   # -> out/demo.mp4 (1080x1920, 30fps, 5s)
```
