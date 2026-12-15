/**
 * مكساج الصوت في المتصفح + لزقه في الفيديو.
 *
 * رندر @remotion/web-renderer بيطلّع فيديو صامت (الميكسر بتاعه بيمكس أصول
 * «inline-audio» بس)، فبنعمل هنا الحاجة الصح: بنمكس الموسيقى والتعليق
 * والمؤثرات على لحظاتها في OfflineAudioContext، وبعدين بنلزق التراك في نفس
 * الـMP4 بـmediabunny — كله جوّه المتصفح.
 */
import {
  ALL_FORMATS,
  AudioBufferSource,
  BufferSource,
  BufferTarget,
  EncodedPacketSink,
  EncodedVideoPacketSource,
  Input,
  Mp4OutputFormat,
  Output,
  WebMOutputFormat,
} from 'mediabunny';
import type {Project} from '../../src/schema/project';
import {sceneSeconds, totalSeconds} from '../../src/schema/project';
import {cuesForScene} from '../../src/compositions/scenes/sceneAudio';
import {skinFor} from '../../src/compositions/scenes/skins';
import {musicGainAt, musicTrackById} from '../../src/schema/audioCatalog';

const SAMPLE_RATE = 48000;

const soundUrl = (name: string): string => `${window.remotion_staticBase ?? ''}/audio/${name}.wav`;

const decode = async (context: BaseAudioContext, url: string): Promise<AudioBuffer | null> => {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    return await context.decodeAudioData(await response.arrayBuffer());
  } catch {
    return null;
  }
};

export const projectHasAudio = (project: Project): boolean => {
  const audio = project.audio;
  if (audio && audio.muted) return false;
  if (audio && (audio.musicUrl || audio.musicTrackId || audio.voiceUrl)) return true;
  // حتى من غير موسيقى أو تعليق، المشاهد فيها مؤثرات حركة — لازم تتلزق في الفيديو.
  const skin = skinFor(project.styleId) ?? skinFor('typo');
  if (!skin) return false;
  const fps = project.format?.fps || 30;
  return project.scenes.some((scene) => {
    const frames = Math.max(1, Math.round(sceneSeconds(scene) * fps));
    return cuesForScene(scene, skin, fps, frames).length > 0;
  });
};

/** مكساج كامل للفيديو: موسيقى (لوب + فيد + توطية تحت الكلام) + تعليق + مؤثرات. */
export const renderProjectAudio = async (project: Project): Promise<AudioBuffer | null> => {
  const audio = project.audio;
  if (!audio || audio.muted) return null;
  const fps = project.format?.fps || 30;
  const seconds = Math.max(0.5, totalSeconds(project));
  const context = new OfflineAudioContext(2, Math.ceil(seconds * SAMPLE_RATE), SAMPLE_RATE);

  // ماستر كومبريسور خفيف عشان القمم متكليبش لما الطبقات تتجمع.
  const master = context.createDynamicsCompressor();
  master.threshold.value = -9;
  master.knee.value = 18;
  master.ratio.value = 4;
  master.attack.value = 0.004;
  master.release.value = 0.18;
  master.connect(context.destination);

  const builtInTrack = musicTrackById(audio.musicTrackId);
  const musicSrc =
    audio.musicUrl ??
    (builtInTrack ? `${window.remotion_staticBase ?? ''}/${builtInTrack.file}` : undefined);
  if (musicSrc) {
    const buffer = await decode(context, musicSrc);
    if (buffer) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = context.createGain();
      // نفس منحنى المعاينة: فيد إن/أوت + ducking تحت التعليق.
      const steps = Math.max(16, Math.ceil(seconds * 8));
      for (let i = 0; i <= steps; i += 1) {
        const at = (i / steps) * seconds;
        gain.gain.setValueAtTime(
          musicGainAt({
            seconds: at,
            totalSeconds: seconds,
            volume: audio.musicVolume ?? 0.8,
            voiceSeconds: audio.voiceUrl ? audio.voiceSeconds : undefined,
            ducking: audio.ducking ?? true,
          }),
          at,
        );
      }
      source.connect(gain).connect(master);
      source.start(0);
    }
  }

  if (audio.voiceUrl) {
    const buffer = await decode(context, audio.voiceUrl);
    if (buffer) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      gain.gain.value = audio.voiceVolume ?? 1;
      source.connect(gain).connect(master);
      source.start(0);
    }
  }

  // الأنماط القديمة (kinetic/modern/cinematic) ملهاش سكين، فبنستخدم سكين حركي
  // عشان المؤثرات تفضل موجودة بنفس منطق الدخول/الرقم/الزرار.
  const skin = skinFor(project.styleId) ?? skinFor('typo');
  const cache = new Map<string, AudioBuffer | null>();
  const sfxVolume = audio.sfxVolume ?? 0.9;
  if (skin && sfxVolume > 0) {
    let cursor = 0;
    for (let sceneIndex = 0; sceneIndex < project.scenes.length; sceneIndex += 1) {
      const scene = project.scenes[sceneIndex];
      const frames = Math.max(1, Math.round(sceneSeconds(scene) * fps));
      for (const cue of cuesForScene(scene, skin, fps, frames, sceneIndex === 0)) {
        if (!cache.has(cue.sound)) cache.set(cue.sound, await decode(context, soundUrl(cue.sound)));
        const buffer = cache.get(cue.sound);
        if (!buffer) continue;
        const source = context.createBufferSource();
        source.buffer = buffer;
        const gain = context.createGain();
        gain.gain.value = cue.volume * sfxVolume * 0.74;
        source.connect(gain).connect(master);
        source.start((cursor + cue.frame) / fps);
      }
      cursor += frames;
    }
  }

  return await context.startRendering();
};

/** بيلزق تراك الصوت في نفس ملف الفيديو (MP4/AAC أو WebM/Opus). */
export const muxAudioIntoVideo = async (
  video: Blob,
  audio: AudioBuffer,
  container: 'mp4' | 'webm',
  fps: number,
): Promise<Blob> => {
  const bytes = new Uint8Array(await video.arrayBuffer());
  const input = new Input({source: new BufferSource(bytes), formats: ALL_FORMATS});
  const videoTrack = await input.getPrimaryVideoTrack();
  if (!videoTrack) return video;
  const codec = await videoTrack.getCodec();
  if (!codec) return video;

  const target = new BufferTarget();
  const output = new Output({
    format: container === 'mp4' ? new Mp4OutputFormat({fastStart: 'in-memory'}) : new WebMOutputFormat(),
    target,
  });
  const videoSource = new EncodedVideoPacketSource(codec);
  output.addVideoTrack(videoSource, {frameRate: fps});
  const audioSource = new AudioBufferSource({
    codec: container === 'mp4' ? 'aac' : 'opus',
    bitrate: 128_000,
  });
  output.addAudioTrack(audioSource);

  await output.start();

  const decoderConfig = await videoTrack.getDecoderConfig();
  const meta = decoderConfig ? ({decoderConfig} as EncodedVideoChunkMetadata) : undefined;
  const sink = new EncodedPacketSink(videoTrack);
  let first = true;
  for await (const packet of sink.packets()) {
    await videoSource.add(packet, first ? meta : undefined);
    first = false;
  }
  await videoSource.close();
  await audioSource.add(audio);
  await audioSource.close();
  await output.finalize();

  const buffer = target.buffer;
  if (!buffer) return video;
  return new Blob([buffer as ArrayBuffer], {type: container === 'mp4' ? 'video/mp4' : 'video/webm'});
};
