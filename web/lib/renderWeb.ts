import type React from 'react';
import {canRenderMediaOnWeb, renderMediaOnWeb} from '@remotion/web-renderer';
import type {WebRendererAudioCodec, WebRendererContainer, WebRendererVideoCodec} from '@remotion/web-renderer';
import {StyledVideo} from '../../src/compositions/StyledVideo';
import type {Project} from '../../src/schema/project';
import {totalFrames} from '../../src/schema/project';
import {muxAudioIntoVideo, projectHasAudio, renderProjectAudio} from './audioMix';

/**
 * Rendering inside the browser: @remotion/web-renderer draws every frame of the
 * real ProjectVideo component to a canvas and encodes it with WebCodecs, so the
 * phone that runs the studio can produce the MP4 itself. No server, no keys.
 */

export type RenderFormat = {
  container: WebRendererContainer;
  codec: WebRendererVideoCodec;
  /** كودك الصوت اللي المتصفح قادر يرمّزه؛ null يعني الفيديو هيطلع صامت. */
  audioCodec: WebRendererAudioCodec | null;
  label: string;
  extension: 'mp4' | 'webm';
  mime: string;
};

// MP4/H.264 first because that is what phones and WhatsApp take without
// arguing; WebM is the honest fallback when the browser cannot encode H.264.
const CANDIDATES: RenderFormat[] = [
  {container: 'mp4', codec: 'h264', audioCodec: 'aac', label: 'MP4 · H.264', extension: 'mp4', mime: 'video/mp4'},
  {container: 'webm', codec: 'vp9', audioCodec: 'opus', label: 'WebM · VP9', extension: 'webm', mime: 'video/webm'},
  {container: 'webm', codec: 'vp8', audioCodec: 'opus', label: 'WebM · VP8', extension: 'webm', mime: 'video/webm'},
];

export type FormatCheck =
  | {ok: true; format: RenderFormat}
  | {ok: false; problem: string};

export const detectRenderFormat = async (
  width: number,
  height: number,
  scale: number,
): Promise<FormatCheck> => {
  if (typeof window === 'undefined' || typeof VideoEncoder === 'undefined') {
    return {ok: false, problem: 'المتصفح ده مش بيدعم WebCodecs، فمش هيقدر يعمل فيديو.'};
  }
  for (const candidate of CANDIDATES) {
    try {
      const result = await canRenderMediaOnWeb({
        container: candidate.container,
        videoCodec: candidate.codec,
        audioCodec: candidate.audioCodec,
        width,
        height,
        scale,
        muted: false,
        videoBitrate: 'high',
        audioBitrate: 'high',
      });
      if (result.canRender) {
        // المتصفح ممكن يرفض كودك الصوت لوحده؛ الفيديو بيطلع صامت بدل ما يفشل.
        return {ok: true, format: {...candidate, audioCodec: result.resolvedAudioCodec ?? null}};
      }
      console.log(
        `CANRENDER ${candidate.container}/${candidate.codec}: ${result.issues.map((issue) => `${issue.type}:${issue.message}`).join(' | ')}`,
      );
    } catch (error) {
      console.log(`CANRENDER ${candidate.container}/${candidate.codec} threw ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return {ok: false, problem: 'المتصفح مش قادر يرمّز أي صيغة فيديو مدعومة هنا.'};
};

export type RenderProgress = {
  percent: number;
  encodedFrames: number;
  remainingMs: number | null;
};

export type RenderResult = {
  blob: Blob;
  format: RenderFormat;
  ms: number;
  /** سبب فشل خلط الصوت لو حصل — بيظهر في الواجهة بدل ما يختفي. */
  audioError?: string;
};

export type CompositionRenderOptions = {
  component: React.ComponentType<Record<string, unknown>>;
  inputProps: Record<string, unknown>;
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  format: RenderFormat;
  scale: number;
  onProgress?: (progress: RenderProgress) => void;
  signal?: AbortSignal;
};

/** Renders any Remotion component in the browser — the showcases use this. */
export const renderCompositionInBrowser = async (options: CompositionRenderOptions): Promise<RenderResult> => {
  const {component, inputProps, width, height, fps, durationInFrames, format, scale, onProgress, signal} = options;
  const startedAt = performance.now();
  const {getBlob} = await renderMediaOnWeb({
    composition: {
      id: 'studio-export',
      component,
      durationInFrames,
      fps,
      width,
      height,
      defaultProps: inputProps,
    },
    inputProps,
    container: format.container,
    videoCodec: format.codec,
    ...(format.audioCodec ? {audioCodec: format.audioCodec, audioBitrate: 'high' as const} : {}),
    scale,
    videoBitrate: 'high',
    muted: !format.audioCodec,
    logLevel: 'warn',
    onProgress: (progress) => {
      if (!onProgress) return;
      onProgress({
        percent: Math.max(0, Math.min(1, progress.progress ?? 0)),
        encodedFrames: progress.encodedFrames,
        remainingMs: progress.doneIn !== null ? 0 : progress.renderEstimatedTime ?? null,
      });
    },
    signal,
  });
  const blob = await getBlob();
  return {blob, format, ms: Math.round(performance.now() - startedAt)};
};

export const renderProjectInBrowser = async (options: {
  project: Project;
  format: RenderFormat;
  /** Output scale: 1 keeps the project size, 2/3 gives 720×1280 from 1080×1920. */
  scale: number;
  onProgress?: (progress: RenderProgress) => void;
  signal?: AbortSignal;
}): Promise<RenderResult> => {
  const {project, format, scale, onProgress, signal} = options;
  const width = project.format.width;
  const height = project.format.height;
  const fps = project.format.fps || 30;
  const durationInFrames = totalFrames(project);
  const startedAt = performance.now();

  const {getBlob} = await renderMediaOnWeb({
    composition: {
      id: 'studio-export',
      component: StyledVideo,
      durationInFrames,
      fps,
      width,
      height,
      defaultProps: {project},
    },
    inputProps: {project},
    container: format.container,
    videoCodec: format.codec,
    ...(format.audioCodec ? {audioCodec: format.audioCodec, audioBitrate: 'high' as const} : {}),
    scale,
    videoBitrate: 'high',
    // الصوت بيتحط بعد الرندر بمكساج OfflineAudioContext + mediabunny،
    // فالميكسر الداخلي بتاع المتصفح مش محتاج يشتغل.
    muted: true,
    logLevel: 'warn',
    onProgress: (progress) => {
      if (!onProgress) return;
      onProgress({
        percent: Math.max(0, Math.min(1, progress.progress ?? 0)),
        encodedFrames: progress.encodedFrames,
        remainingMs: progress.doneIn !== null ? 0 : progress.renderEstimatedTime ?? null,
      });
    },
    signal,
  });

  let blob = await getBlob();
  let audioError: string | undefined;
  if (projectHasAudio(project) && format.audioCodec) {
    try {
      const audio = await renderProjectAudio(project);
      if (audio) {
        blob = await muxAudioIntoVideo(blob, audio, format.container === 'mp4' ? 'mp4' : 'webm', fps);
      } else {
        audioError = 'المكساج رجع فاضي';
      }
    } catch (error) {
      // لو اللزق فشل، الفيديو بيتسلم صامت بدل ما العملية كلها تفشل.
      audioError = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    }
  }
  return {blob, format, ms: Math.round(performance.now() - startedAt), audioError};
};

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} كيلو`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} ميجا`;
};

export const formatDuration = (ms: number): string => {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes > 0 ? `${minutes}:${String(seconds).padStart(2, '0')} د` : `${seconds} ث`;
};
