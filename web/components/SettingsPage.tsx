import React, {useState} from 'react';
import {Badge, Button, Card, Field, SectionTitle} from './ui';

type Props = {
  apiKey: string;
  onSave: (key: string) => void;
  projectsCount: number;
};

export const SettingsPage: React.FC<Props> = ({apiKey, onSave, projectsCount}) => {
  const [value, setValue] = useState(apiKey);

  return (
    <div className="stack">
      <Card>
        <SectionTitle
          title="مفتاح Gemini"
          subtitle="اختياري. من غيره المولّد بيشتغل بالوضع التجريبي (قوالب جاهزة)."
          badge={apiKey ? <Badge tone="ready">محفوظ</Badge> : <Badge tone="demo">وضع تجريبي</Badge>}
        />
        <Field
          label="المفتاح"
          hint="بيتخزن في متصفحك على الجهاز ده بس، وبيتبعت لـ Google وقت التوليد. مش بيتحفظ في الكود ولا في الريبو."
        >
          <input
            className="input"
            type="password"
            dir="ltr"
            placeholder="AIza…"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </Field>
        <div className="row" style={{marginTop: 14}}>
          <Button variant="primary" onClick={() => onSave(value)}>
            احفظ
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setValue('');
              onSave('');
            }}
          >
            امسح المفتاح
          </Button>
        </div>
        <p className="small" style={{marginTop: 12}}>
          تجيب مفتاح من إيه؟ من Google AI Studio (خدمة مجانية بحد استخدام). لو حابب، اعمل مفتاح الصبح ونلزقه هنا.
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
