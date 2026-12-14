import {continueRender, delayRender, staticFile} from 'remotion';

type Face = {family: string; file: string; weight: string};

const FACES: Face[] = [
  {family: 'Noto Sans Arabic', file: 'NotoSansArabic-Regular.ttf', weight: '400'},
  {family: 'Noto Sans Arabic', file: 'NotoSansArabic-Medium.ttf', weight: '500'},
  {family: 'Noto Sans Arabic', file: 'NotoSansArabic-Bold.ttf', weight: '700'},
  {family: 'Noto Sans Arabic', file: 'NotoSansArabic-Black.ttf', weight: '900'},
  // Bento Grid asks for «خط عربي واضح مثل IBM Plex Sans Arabic», so the
  // family ships with the project instead of being fetched at render time.
  {family: 'IBM Plex Sans Arabic', file: 'IBMPlexSansArabic-Regular.ttf', weight: '400'},
  {family: 'IBM Plex Sans Arabic', file: 'IBMPlexSansArabic-Medium.ttf', weight: '500'},
  {family: 'IBM Plex Sans Arabic', file: 'IBMPlexSansArabic-SemiBold.ttf', weight: '600'},
  {family: 'IBM Plex Sans Arabic', file: 'IBMPlexSansArabic-Bold.ttf', weight: '700'},
  // Doodle & UI Sketch keeps handwriting to an arrow or a short note, so a
  // real handwritten Arabic face ships with the project.
  {family: 'Aref Ruqaa', file: 'ArefRuqaa-Regular.ttf', weight: '400'},
];

export const BODY_FONT = "'Noto Sans Arabic', 'Noto Naskh Arabic', sans-serif";
export const DISPLAY_FONT = "'Noto Sans Arabic', sans-serif";
export const PLEX_FONT = "'IBM Plex Sans Arabic', 'Noto Sans Arabic', sans-serif";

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
