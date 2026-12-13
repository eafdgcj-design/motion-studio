import type {Project} from './schema/project';
import {FORMATS, SCHEMA_VERSION} from './schema/project';

/** Default props for the `Project` composition, also used as the CLI example. */
export const sampleProject: Project = {
  schemaVersion: SCHEMA_VERSION,
  id: 'project-sample',
  name: 'إعلان سكن طلابي',
  idea: 'إعلان قصير لسكن طلابي في دمنهور',
  language: 'ar',
  styleId: 'kinetic',
  format: FORMATS.vertical,
  scenes: [
    {
      id: 'scene-1',
      type: 'title',
      seconds: 3,
      title: 'سكن طلابي في دمنهور',
      subtitle: 'غرف قريبة من الجامعة',
      items: [],
      bigNumber: '',
    },
    {
      id: 'scene-2',
      type: 'feature',
      seconds: 4,
      title: 'ليه ساكني؟',
      subtitle: '',
      items: ['صور حقيقية للوحدات', 'مراجعة إدارية لكل إعلان', 'معاينة قبل الحجز'],
      bigNumber: '',
    },
    {
      id: 'scene-3',
      type: 'stat',
      seconds: 3,
      title: 'طلبة حجزوا من المنصة',
      subtitle: 'الترم اللي فات',
      items: [],
      bigNumber: '+120',
    },
    {
      id: 'scene-4',
      type: 'cta',
      seconds: 2.5,
      title: 'ابدأ دلوقتي',
      subtitle: 'كلمنا على واتساب',
      items: [],
      bigNumber: '',
    },
  ],
  script: null,
  scriptSource: 'manual',
  voice: {
    enabled: false,
    provider: 'none',
    note: 'مفيش محرك صوت متصل، الفيديو بيطلع بدون تعليق صوتي.',
  },
  createdAt: '2026-12-13T22:00:00.000Z',
  updatedAt: '2026-12-13T22:00:00.000Z',
};
