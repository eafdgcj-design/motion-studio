/**
 * صور المستخدم: بتتصغّر وتتضغط في المتصفح قبل ما تعيش جوه المشروع
 * (data URL) أو تتبعت لـGemini (base64)، عشان الحجم يفضل معقول
 * في الحفظ والمعاينة والتصدير وطلب التوليد.
 */

/** أقصى عدد صور يقدر المستخدم يرفعها قبل التوليد. */
export const MAX_PROJECT_IMAGES = 4;
/** أقصى بُعد (عرض أو طول) للصورة بعد التصغير. */
export const MAX_IMAGE_DIMENSION = 1024;
/** الهدف: كل صورة أقل من ~350KB بعد الضغط. */
export const TARGET_IMAGE_BYTES = 350 * 1024;

const START_QUALITY = 0.8;
const MIN_QUALITY = 0.45;

/** صورة جاهزة للإرسال لـGemini: base64 من غير بادئة data:. */
export type InlineImage = {mimeType: string; data: string};

/** حجم الـbase64 بالبايت تقريبًا من غير ما نفكّه. */
export const base64Bytes = (data: string): number => Math.floor((data.length * 3) / 4);

const dataUrlBytes = (dataUrl: string): number => {
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? base64Bytes(dataUrl.slice(comma + 1)) : dataUrl.length;
};

/**
 * بيحوّل data URL لصورة inline يقدر العميل يبعتها لدالة التوليد.
 * بيرجع null لو الشكل مش data URL صورة صالح.
 */
export const dataUrlToInlineImage = (dataUrl: string): InlineImage | null => {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  return {mimeType: match[1], data: match[2]};
};

/**
 * بيقرأ صورة مختارة ويصغّرها لـdata URL JPEG صغيرة كفاية تعيش جوه
 * JSON المشروع: أقصى بُعد 1024، جودة تبدأ 0.8 وتنزل تدريجيًا
 * (وبعدين الأبعاد نفسها) لحد ما الحجم يقرب من الهدف.
 */
export const fileToDataUrl = (file: File, maxDimension = MAX_IMAGE_DIMENSION, quality = START_QUALITY): Promise<string> =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('الملف ده مش صورة. اختار صورة JPG أو PNG أو WebP.'));
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        if (!image.width || !image.height) throw new Error('الصورة مش مقروءة');
        const cap = Math.min(maxDimension, MAX_IMAGE_DIMENSION);
        let scale = Math.min(1, cap / Math.max(image.width, image.height));
        let currentQuality = Math.min(quality, START_QUALITY);
        let best = '';
        // بنجرّب جودة أقل الأول، ولو لسه كبيرة نصغّر الأبعاد ونعيد.
        for (let attempt = 0; attempt < 8; attempt += 1) {
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          const context = canvas.getContext('2d');
          if (!context) throw new Error('canvas غير متاح');
          // خلفية بيضاء عشان الشفافية (لوجو PNG مثلًا) متبقاش سودا في JPEG.
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          best = canvas.toDataURL('image/jpeg', currentQuality);
          if (dataUrlBytes(best) <= TARGET_IMAGE_BYTES) break;
          if (currentQuality > MIN_QUALITY) {
            currentQuality = Math.max(MIN_QUALITY, currentQuality - 0.12);
          } else {
            scale *= 0.8;
          }
        }
        resolve(best);
      } catch (error) {
        reject(error instanceof Error ? error : new Error('الصورة مش مقروءة'));
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('الصورة مش مقروءة. جرّب صورة تانية.'));
    };
    image.src = url;
  });
