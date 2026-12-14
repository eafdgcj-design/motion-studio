/**
 * Documentary Map & Data — palette, geometry and beats in one place.
 * Source spec: docs/specs/04-Documentary-Map-and-Data.md
 */

export type DocFormat = 'landscape' | 'vertical';

export type DocRecord = {
  id: string;
  /** اسم الموقع كما يُكتب على الخريطة. */
  name: string;
  /** الموضع النسبي داخل مساحة الرسم، من اليسار والأعلى. */
  x: number;
  y: number;
  /** عدد الطلبات. */
  value: number;
};

export type DocContent = {
  /** السؤال الذي تجيب عنه الخريطة. */
  question: string;
  records: DocRecord[];
  unit: string;
  source: string;
  keyLabel: string;
  disclaimer: string;
  conclusion: string;
  diameterLabel: string;
  areaLabel: string;
  styleName: string;
  styleNameAr: string;
};

export const DOCUMENTARY = {
  palette: {
    paper: '#F2ECDD',
    ink: '#1B302E',
    land: '#D5DBC9',
    landEdge: 'rgba(27,48,46,0.18)',
    brick: '#AD462F',
    muted: 'rgba(27,48,46,0.62)',
    faint: 'rgba(27,48,46,0.28)',
    sea: '#EAE3D2',
  },
  type: {
    display: "'IBM Plex Sans Arabic'",
    question: 62,
    label: 34,
    small: 26,
    conclusion: 58,
  },
  /** مفاتيح التعديل: Values و MaxRadius و ChartMax. */
  controls: {
    // نصف القطر في الملف 60 بكسل على مقياس الرسم نفسه؛ الكومبوزيشن بتكبّره
    // عشان الفقاعات تبان على كادر 1920. MaxRadius مفتاح التعديل الأول.
    maxRadius: 118,
    chartMax: 80,
  },
  durationSeconds: 18,
  fps: 30,
  beats: {
    question: {start: 0, end: 3},
    bubbles: {start: 3, end: 7},
    compare: {start: 7, end: 11},
    bars: {start: 11, end: 15},
    conclusion: {start: 15, end: 18},
  },
} as const;

export const defaultDocContent: DocContent = {
  question: 'فين اتجمّعت أكتر الطلبات؟',
  records: [
    {id: 'alef', name: 'ألف', x: 0.24, y: 0.65, value: 20},
    {id: 'baa', name: 'باء', x: 0.54, y: 0.34, value: 80},
    {id: 'geem', name: 'جيم', x: 0.79, y: 0.58, value: 40},
  ],
  unit: 'طلب',
  source: 'المصدر: مثال توضيحي لأغراض الشرح',
  keyLabel: 'مساحة الدائرة = عدد الطلبات',
  disclaimer: 'مثال توضيحي • مواقع وأرقام افتراضية',
  conclusion: 'باء سجّلت 4 أضعاف ألف',
  diameterLabel: 'القطر ×2',
  areaLabel: 'المساحة ×4',
  styleName: 'Documentary Map & Data',
  styleNameAr: 'خريطة وبيانات',
};
