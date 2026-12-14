import React, {useState} from 'react';
import type {Project} from '../../../src/schema/project';
import {STYLE_META, totalFrames, totalSeconds} from '../../../src/schema/project';
import {downloadJson, projectFileName} from '../../lib/download';
import {RenderCard} from '../RenderCard';
import {Badge, Button, Card, SectionTitle} from '../ui';

type Props = {
  project: Project;
};

export const ExportStep: React.FC<Props> = ({project}) => {
  const [copied, setCopied] = useState(false);
  const fileName = projectFileName(project.name, project.id);
  const command = `npm run render:project -- ${fileName}`;
  const style = STYLE_META.find((item) => item.id === project.styleId);

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="stack">
      <RenderCard project={project} />

      <Card>
        <SectionTitle
          title="الملخص"
          subtitle="ده اللي هيتحول لفيديو."
          badge={<Badge tone="ready">{totalSeconds(project).toFixed(1)} ثانية</Badge>}
        />
        <div className="status-list">
          <div className="status-row">
            <span className="label">الاسم</span>
            <span className="mono" style={{color: 'var(--text)'}}>
              {project.name}
            </span>
          </div>
          <div className="status-row">
            <span className="label">النمط البصري</span>
            <span>{style?.name ?? project.styleId}</span>
          </div>
          <div className="status-row">
            <span className="label">المقاس والسرعة</span>
            <span className="mono" dir="ltr">
              {project.format.width}×{project.format.height} · {project.format.fps}fps · {totalFrames(project)} إطار
            </span>
          </div>
          <div className="status-row">
            <span className="label">عدد المشاهد</span>
            <span>{project.scenes.length}</span>
          </div>
          <div className="status-row">
            <span className="label">الصوت</span>
            <Badge tone="ready">مؤثرات صوتية مع الحركة</Badge>
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle
          title="التعليق الصوتي"
          subtitle="التصميم جاهز لمزوّد صوت، لكن مفيش مزوّد متصل دلوقتي."
          badge={<Badge tone="off">مش متصل</Badge>}
        />
        <div className="stack" style={{gap: 10}}>
          {[
            {name: 'تسجيل صوتك من الموبايل', note: 'محتاج رفع ملف صوت وربطه بالمشاهد'},
            {name: 'ElevenLabs', note: 'محتاج مفتاح API واشتراك'},
            {name: 'Google Text-to-Speech', note: 'محتاج مفتاح من Google Cloud'},
          ].map((option) => (
            <div key={option.name} className="row between" style={{padding: '10px 0', borderBottom: '1px solid var(--line-soft)'}}>
              <div>
                <div style={{fontWeight: 600}}>{option.name}</div>
                <div className="small">{option.note}</div>
              </div>
              <Button variant="secondary" small disabled>
                قريبًا
              </Button>
            </div>
          ))}
        </div>
        <p className="small" style={{marginTop: 12}}>
          مفيش استنساخ صوت ولا صوت وهمي في النسخة دي. الفيديو بيطلع من غير صوت، وأي مزوّد يتوصل بعد كده هياخد مكانه في
          نفس البيانات (voice في ملف المشروع).
        </p>
      </Card>

      <Card>
        <SectionTitle
          title="الرندر على جهاز كمبيوتر"
          subtitle="نفس المشروع تقدر ترمّزه بأمر واحد على أي جهاز فيه Node — الفيديو بيطلع بنفس الكومبوننت اللي في المعاينة."
          badge={<Badge tone="demo">اختياري</Badge>}
        />
        <div className="row">
          <Button variant="primary" onClick={() => downloadJson(fileName, project)}>
            نزّل بيانات المشروع (JSON)
          </Button>
        </div>
        <div className="code-block" style={{marginTop: 14}}>
          <code>{command}</code>
          <Button variant="ghost" small onClick={() => void copy()}>
            {copied ? 'اتنسخ' : 'انسخ'}
          </Button>
        </div>
        <div className="stack small" style={{marginTop: 12, gap: 6}}>
          <span>١. نزّل الملف من الزرار اللي فوق.</span>
          <span>٢. حطه في فولدر المشروع (motion-studio) جنب package.json.</span>
          <span>٣. شغّل الأمر اللي فوق من الـTerminal بعد npm install.</span>
          <span>٤. الفيديو هيطلع في فولدر out باسم ملف المشروع.</span>
        </div>
        <p className="small" style={{marginTop: 12}}>
          الأمر بيستخدم نفس الكومبوننت اللي في المعاينة، فالناتج مطابق. الرندر بياخد تقريبًا ثانية لكل ثانية فيديو على
          جهاز بنواة واحدة.
        </p>
      </Card>
    </div>
  );
};
