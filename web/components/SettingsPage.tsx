import React from 'react';
import {Badge, Card, SectionTitle} from './ui';
import {isGeminiConfigured} from '../lib/geminiClient';

type Props = {
  apiKey: string;
  onSave: (key: string) => void;
  projectsCount: number;
};

export const SettingsPage: React.FC<Props> = ({projectsCount}) => {

  return (
    <div className="stack">
      <Card>
        <SectionTitle
          title="مولّد السيناريو"
          subtitle="التوليد الحقيقي بيتم على الخادم، والمفتاح مش بيتكتب في الموقع ولا في المتصفح."
          badge={
            isGeminiConfigured() ? <Badge tone="ready">Gemini متصل</Badge> : <Badge tone="demo">وضع تجريبي</Badge>
          }
        />
        <div className="status-list">
          <div className="status-row">
            <span className="label">المحرك</span>
            <span>{isGeminiConfigured() ? 'Gemini (عن طريق دالة على السيرفر)' : 'قوالب الوضع التجريبي'}</span>
          </div>
          <div className="status-row">
            <span className="label">المفتاح</span>
            <span>{isGeminiConfigured() ? 'محفوظ على السيرفر — مش في المتصفح' : 'لسه مش متظبط'}</span>
          </div>
        </div>
        <p className="small" style={{marginTop: 12}}>
          لو الدالة وقعت أو المفتاح وقف، الاستوديو بيرجع للوضع التجريبي تلقائيًا ويقول كده في خطوة الفكرة.
        </p>
      </Card>

      <Card className="flat">
        <SectionTitle title="البيانات" subtitle={`${projectsCount} مشروع محفوظ في المتصفح على الجهاز ده.`} />
        <p className="small">
          مفيش سيرفر ولا قاعدة بيانات في النسخة دي. لو مسحت بيانات المتصفح، المشاريع هتتمسح — نزّل الملفات اللي محتاجها
          من صفحة المشاريع.
        </p>
      </Card>
    </div>
  );
};
