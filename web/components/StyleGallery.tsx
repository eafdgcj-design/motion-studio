import React, {useCallback, useRef, useState} from 'react';
import {Player} from '@remotion/player';
import {Badge, Button, Card, SectionTitle} from './ui';
import {SHOWCASES, showcaseSize} from '../../src/compositions/showcase/registry';
import type {ShowcaseEntry, ShowcaseFormat} from '../../src/compositions/showcase/registry';
import {detectRenderFormat, formatBytes, renderCompositionInBrowser} from '../lib/renderWeb';
import type {RenderFormat, RenderProgress} from '../lib/renderWeb';

type CardState = {
  stage: 'idle' | 'rendering' | 'done' | 'error';
  progress: RenderProgress | null;
  url?: string;
  size?: number;
  error?: string;
};

const StyleCard: React.FC<{entry: ShowcaseEntry; format: ShowcaseFormat}> = ({entry, format}) => {
  const {width, height} = showcaseSize(format);
  const [state, setState] = useState<CardState>({stage: 'idle', progress: null});
  const abortRef = useRef<AbortController | null>(null);
  const Component = entry.Component;

  const start = useCallback(async () => {
    setState({stage: 'rendering', progress: null});
    const abort = new AbortController();
    abortRef.current = abort;
    try {
      const check = await detectRenderFormat(width, height, 2 / 3);
      if (!check.ok) {
        setState({stage: 'error', progress: null, error: check.problem});
        return;
      }
      const result = await renderCompositionInBrowser({
        component: Component,
        inputProps: {format},
        width,
        height,
        fps: entry.fps,
        durationInFrames: entry.durationInFrames,
        format: check.format as RenderFormat,
        scale: 2 / 3,
        signal: abort.signal,
        onProgress: (progress) => setState((current) => ({...current, progress})),
      });
      const url = URL.createObjectURL(result.blob);
      setState({stage: 'done', progress: null, url, size: result.blob.size});
    } catch (error) {
      setState({stage: 'error', progress: null, error: error instanceof Error ? error.message : 'الرندر فشل'});
    } finally {
      abortRef.current = null;
    }
  }, [Component, entry.durationInFrames, entry.fps, format, height, width]);

  return (
    <Card>
      <div className="row between" style={{marginBottom: 10}}>
        <div>
          <strong style={{fontSize: 18}}>{entry.name}</strong>
          <div className="small">{entry.tagline}</div>
        </div>
        <Badge tone="ready">١٨ ثانية</Badge>
      </div>

      <div
        className={`phone-frame ${format === 'landscape' ? 'landscape' : ''}`}
        style={{aspectRatio: `${width} / ${height}`, maxHeight: 460, margin: '0 auto'}}
      >
        <Player
          component={Component}
          inputProps={{format}}
          durationInFrames={entry.durationInFrames}
          compositionWidth={width}
          compositionHeight={height}
          fps={entry.fps}
          style={{width: '100%', height: '100%'}}
          controls
          loop
          doubleClickToFullscreen
          acknowledgeRemotionLicense
        />
      </div>

      <div className="row" style={{marginTop: 12, gap: 8, flexWrap: 'wrap'}}>
        <Button small onClick={start} disabled={state.stage === 'rendering'}>
          {state.stage === 'rendering' ? 'بيترندر…' : 'صدّر مشهد العرض MP4'}
        </Button>
        {state.stage === 'rendering' && state.progress ? (
          <span className="small">{Math.round(state.progress.percent * 100)}٪</span>
        ) : null}
        {state.stage === 'done' && state.url ? (
          <a className="button small primary" href={state.url} download={`${entry.styleId}-showcase-${format}.mp4`}>
            نزّل الفيديو{state.size ? ` · ${formatBytes(state.size)}` : ''}
          </a>
        ) : null}
        {state.stage === 'error' ? <span className="small" style={{color: '#ff8f8f'}}>{state.error}</span> : null}
      </div>
    </Card>
  );
};

/** معرض أنماط متقن: مشهد العرض لكل نمط، معاينة حقيقية وتصدير من المتصفح. */
export const StyleGallery: React.FC = () => {
  const [format, setFormat] = useState<ShowcaseFormat>('landscape');
  return (
    <div className="stack">
      <Card>
        <SectionTitle
          title="أنماط متقن"
          subtitle="ستة أنماط من سلسلة «متقن»، كل واحد مشهد عرض ١٨ ثانية بنصوص وأرقام وحركة من الملف الأصلي. المعاينة هنا هي نفس الكومبوزيشن اللي بيتصدر."
          badge={<Badge tone="ready">{SHOWCASES.length} أنماط</Badge>}
        />
        <div className="row" style={{gap: 8}}>
          <Button small variant={format === 'landscape' ? 'primary' : 'secondary'} onClick={() => setFormat('landscape')}>
            ١٦:٩ أفقي
          </Button>
          <Button small variant={format === 'vertical' ? 'primary' : 'secondary'} onClick={() => setFormat('vertical')}>
            ٩:١٦ رأسي
          </Button>
        </div>
        <p className="small" style={{marginTop: 10}}>
          التصدير بيتم على جهازك من المتصفح بنفس محرك المعاينة، بدون سيرفر.
        </p>
      </Card>

      <div className="grid two">
        {SHOWCASES.map((entry) => (
          <StyleCard key={entry.styleId} entry={entry} format={format} />
        ))}
      </div>
    </div>
  );
};
