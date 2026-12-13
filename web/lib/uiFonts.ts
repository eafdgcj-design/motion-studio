const FACES = [
  {file: 'NotoSansArabic-Regular.ttf', weight: '400'},
  {file: 'NotoSansArabic-Medium.ttf', weight: '500'},
  {file: 'NotoSansArabic-Bold.ttf', weight: '700'},
  {file: 'NotoSansArabic-Black.ttf', weight: '900'},
];

/** Loads the UI font from the same bundled files the renderer uses. */
export const loadUiFonts = (): Promise<void> => {
  const base = import.meta.env.BASE_URL;
  const tasks = FACES.map((face) => {
    const font = new FontFace('Noto Sans Arabic', `url(${base}fonts/${face.file}) format('truetype')`, {
      weight: face.weight,
      style: 'normal',
    });
    return font
      .load()
      .then((loaded) => {
        document.fonts.add(loaded);
      })
      .catch(() => undefined);
  });
  return Promise.all(tasks).then(() => undefined);
};
