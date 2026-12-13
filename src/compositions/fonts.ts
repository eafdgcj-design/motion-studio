import {continueRender, delayRender, staticFile} from 'remotion';

type Face = {family: string; file: string; weight: string};

const FACES: Face[] = [
  {family: 'Noto Sans Arabic', file: 'NotoSansArabic-Regular.ttf', weight: '400'},
  {family: 'Noto Sans Arabic', file: 'NotoSansArabic-Medium.ttf', weight: '500'},
  {family: 'Noto Sans Arabic', file: 'NotoSansArabic-Bold.ttf', weight: '700'},
  {family: 'Noto Sans Arabic', file: 'NotoSansArabic-Black.ttf', weight: '900'},
];

export const BODY_FONT = "'Noto Sans Arabic', 'Noto Naskh Arabic', sans-serif";
export const DISPLAY_FONT = "'Noto Sans Arabic', sans-serif";

let started = false;

/**
 * Loads the bundled Arabic fonts from public/fonts.
 * delayRender keeps a real render waiting until the fonts are usable, so the
 * MP4 never falls back to a system font that renders Arabic differently.
 */
export const ensureFonts = (): void => {
  if (started || typeof document === 'undefined' || typeof FontFace === 'undefined') {
    return;
  }
  started = true;
  for (const face of FACES) {
    let handle: number | null = null;
    try {
      handle = delayRender(`font:${face.family}:${face.weight}`);
      const font = new FontFace(face.family, `url(${staticFile(`fonts/${face.file}`)}) format('truetype')`, {
        weight: face.weight,
        style: 'normal',
      });
      font
        .load()
        .then((loaded) => {
          document.fonts.add(loaded);
          if (handle !== null) continueRender(handle);
        })
        .catch(() => {
          if (handle !== null) continueRender(handle);
        });
    } catch {
      if (handle !== null) continueRender(handle);
    }
  }
};
