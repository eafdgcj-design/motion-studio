import React, {useCallback, useEffect, useRef, useState} from 'react';
import type {Project} from '../../src/schema/project';
import {totalFrames, totalSeconds} from '../../src/schema/project';
import {Badge, Button, Card, SectionTitle} from './ui';
import {projectFileName} from '../lib/download';
import {
  detectRenderFormat,
  formatBytes,
  formatDuration,
  renderProjectInBrowser,
} from '../lib/renderWeb';
import type {FormatCheck, RenderProgress} from '../lib/renderWeb';

type SizeOption = {
  id: 'small' | 'full';
  label: string;
  hint: string;
  scale: number;
};

const makeSizes = (project: Project): SizeOption[] => {
  const width = project.format.width;
  const height = project.format.height;
  return [
    {
      id: 'small',
      label: `${Math.round(width * (2 / 3))}×${Math.round(height * (2 / 3))}`,
      hint: 'أسرع على الموبايل',
      scale: 2 / 3,
    },
    {id: 'full', label: `${width}×${height}`, hint: 'أعلى دقة', scale: 1},
  ];
};

type Stage = 'checking' | 'idle' | 'rendering' | 'done' | 'error';

export const RenderCard: React.FC<{project: Project; forcedScale?: number}> = ({project, forcedScale}) => {
  const sizes = makeSizes(project);
  const [sizeId, setSizeId] = useState<SizeOption['id']>(() =>
    typeof window !== 'undefined' && window.innerWidth < 820 ? 'small' : 'full',
  );
  const [stage, setStage] = useState<Stage>('checking');
  const [check, setCheck] = useState<FormatCheck | null>(null);
  const [progress, setProgress] = useState<RenderProgress | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [result, setResult] = useState<{url: string; size: number; ms: number; ext: string; label: string; audioError?: string} | null>(null);
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const startedAtRef = useRef(0);

  const size = forcedScale
    ? {id: 'forced' as const, label: '', hint: '', scale: forcedScale}
    : (sizes.find((item) => item.id === sizeId) ?? sizes[0]);

  useEffect(() => {
    let cancelled = false;
    setStage('checking');
    void detectRenderFormat(project.format.width, project.format.height, size.scale).then((found) => {
      if (cancelled) return;
      setCheck(found);
      setStage(found.ok ? 'idle' : 'error');
      if (!found.ok) setError(found.problem);
    });
    return () => {
      cancelled = true;
    };
  }, [project.format.width, project.format.height, size.scale]);

  useEffect(() => {
    if (stage !== 'rendering') return;
    const timer = window.setInterval(() => setElapsedMs(performance.now() - startedAtRef.current), 250);
    return () => window.clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    return () => {
      if (result) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  const start = useCallback(async () => {
    if (!check?.ok) return;
    const controller = new AbortController();
    abortRef.current = controller;
    startedAtRef.current = performance.now();
    setElapsedMs(0);
    setProgress({percent: 0, encodedFrames: 0, remainingMs: null});
    setError('');
    setResult(null);
    setStage('rendering');
    try {
      const output = await renderProjectInBrowser({
        project,
        format: check.format,
        scale: size.scale,
        signal: controller.signal,
        onProgress: setProgress,
      });
      const url = URL.createObjectURL(output.blob);
      setResult({
        url,
        size: output.blob.size,
        ms: output.ms,
        audioError: output.audioError,
        ext: output.format.extension,
        label: output.format.label,
      });
      setStage('done');
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      if (controller.signal.aborted) {
        setStage('idle');
        setError('اتلغى الرندر.');
      } else {
        setStage('error');
        setError(message);
      }
    } finally {
      abortRef.current = null;
    }
  }, [check, project, size.scale]);

  const cancel = (): void => {
    abortRef.current?.abort();
  };

  const downloadName = `${projectFileName(project.name, project.id).replace(/\.json$/, '')}.${result?.ext ?? 'mp4'}`;
  const frames = totalFrames(project);
  const percent = Math.round((progress?.percent ?? 0) * 100);

  return (
    <Card>
      <SectionTitle
        title="حمّل الفيديو"
        subtitle="بيترندر جوه متصفحك على الجهاز نفسه — من غير كمبيوتر ومن غير سيرفر. سيب التاب مفتوح لحد ما يخلص."
        badge={
          check?.ok ? (
            <Badge tone={check.format.extension === 'mp4' ? 'ready' : 'demo'}>{check.format.label}</Badge>
          ) : stage === 'checking' ? (
            <Badge tone="off">بيفحص المتصفح</Badge>
          ) : (
            <Badge tone="off">مش مدعوم</Badge>
          )
        }
      />

      <div className="stack" style={{gap: 12}}>
        {forcedScale ? null : (
        <div className="row" style={{gap: 8, flexWrap: 'wrap'}}>
          {sizes.map((option) => (
            <Button
              key={option.id}
              variant={option.id === sizeId ? 'primary' : 'secondary'}
              small
              disabled={stage === 'rendering'}
              onClick={() => setSizeId(option.id)}
            >
              {option.label} · {option.hint}
            </Button>
          ))}
        </div>
        )}

        <div className="small">
          {totalSeconds(project).toFixed(1)} ثانية · {frames} إطار
          {check?.ok
            ? check.format.extension === 'mp4'
              ? ' · MP4 جاهز لأي موبايل وواتساب'
              : ' · المتصفح ده هيطلّع WebM بدل MP4 (واتساب ممكن ما يقبلوش)'
            : ''}
          {check?.ok && !check.format.audioCodec ? ' · تنبيه: المتصفح مش بيدعم ترميز الصوت، الفيديو هيطلع صامت' : ''}
        </div>

        {stage === 'rendering' ? (
          <div className="stack" style={{gap: 8}}>
            <div className="progress-track">
              <div className="progress-fill" style={{width: `${Math.max(3, percent)}%`}} />
            </div>
            <div className="row between small">
              <span>{percent}% — {progress?.encodedFrames ?? 0} من {frames} إطار</span>
              <span>
                عدّى {formatDuration(elapsedMs)}
                {progress?.remainingMs ? ` · فاضل تقريبًا ${formatDuration(progress.remainingMs)}` : ''}
              </span>
            </div>
            <div className="row">
              <Button variant="secondary" small onClick={cancel}>
                إلغاء
              </Button>
              <span className="small">سيب التاب مفتوح لحد ما يخلص.</span>
            </div>
          </div>
        ) : (
          <div className="row">
            <Button
              variant="primary"
              className="hero"
              loading={stage === 'checking'}
              onClick={() => void start()}
              disabled={!check?.ok || stage === 'checking'}
            >
              {stage === 'done' ? 'اعمل نسخة تانية' : 'تحميل الفيديو MP4'}
            </Button>
            {stage === 'checking' ? <span className="small">بنتأكد إن المتصفح يقدر يرمّز فيديو…</span> : null}
          </div>
        )}

        {stage === 'error' && error ? (
          <div className="notice error" role="alert">
            <span className="small" style={{color: 'var(--text)'}}>{error}</span>
          </div>
        ) : null}

        {result ? (
          <div className="stack" style={{gap: 10}}>
            <video src={result.url} controls playsInline style={{width: '100%', borderRadius: 14, background: '#000'}} />
            <div className="row between" style={{flexWrap: 'wrap', gap: 8}}>
              <a className="btn primary" href={result.url} download={downloadName}>
                حمّل الملف ({result.ext} · {formatBytes(result.size)})
              </a>
              <span className="small">
                اتعمل في {formatDuration(result.ms)} · {frames} إطار
              </span>
            </div>
            {result.audioError ? (
              <div className="notice demo" role="alert">
                <span className="small" style={{color: 'var(--text)'}}>الصوت مخرجش مع الملف: {result.audioError}</span>
              </div>
            ) : (
              <div className="notice ok" role="status">
                <span className="small" style={{color: 'var(--text)'}}>
                  الفيديو جاهز بصيغة <strong>{result.label}</strong> — حمّله من الزر اللي فوق وشاركه.
                </span>
              </div>
            )}
          </div>
        ) : null}

        {check && !check.ok ? (
          <p className="small">
            المتصفح ده مش بيقدر يرمّز فيديو من نفسه. افتح الموقع على Chrome أو Safari جديد، أو نزّل بيانات المشروع تحت
            واعمل الرندر على أي جهاز.
          </p>
        ) : null}
      </div>
    </Card>
  );
};
