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
  if (audio && (audio.musicUrl || audio.voiceUrl)) return true;
  // حتى من غير موسيقى أو تعليق، المشاهد فيها مؤثرات حركة — لازم تتلزق في الفيديو.
  const skin = skinFor(project.styleId) ?? skinFor('typo');
  if (!skin) return false;
  const fps = project.format?.fps || 30;
  return project.scenes.some((scene) => {
    const frames = Math.max(1, Math.round(sceneSeconds(scene) * fps));
    return cuesForScene(scene, skin, fps).some((cue) => cue.frame < frames - 2);
  });
};

/** مكساج كامل للفيديو: موسيقى (بتتكرر) + تعليق صوتي + مؤثرات الحركة على فريماتها. */
export const renderProjectAudio = async (project: Project): Promise<AudioBuffer | null> => {
  const audio = project.audio;
  if (!audio || audio.muted) return null;
  const fps = project.format?.fps || 30;
  const seconds = Math.max(0.5, totalSeconds(project));
  const context = new OfflineAudioContext(2, Math.ceil(seconds * SAMPLE_RATE), SAMPLE_RATE);

  if (audio.musicUrl) {
    const buffer = await decode(context, audio.musicUrl);
    if (buffer) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = context.createGain();
      gain.gain.value = audio.musicVolume ?? 0.15;
      source.connect(gain).connect(context.destination);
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
      source.connect(gain).connect(context.destination);
      source.start(0);
    }
  }

  // الأنماط القديمة (kinetic/modern/cinematic) ملهاش سكين، فبنستخدم سكين حركي
  // عشان المؤثرات تفضل موجودة بنفس منطق الدخول/الرقم/الزرار.
  const skin = skinFor(project.styleId) ?? skinFor('typo');
  const cache = new Map<string, AudioBuffer | null>();
  if (skin) {
    let cursor = 0;
    for (const scene of project.scenes) {
      const frames = Math.max(1, Math.round(sceneSeconds(scene) * fps));
      for (const cue of cuesForScene(scene, skin, fps)) {
        if (cue.frame >= frames - 2) continue;
        if (!cache.has(cue.sound)) cache.set(cue.sound, await decode(context, soundUrl(cue.sound)));
        const buffer = cache.get(cue.sound);
        if (!buffer) continue;
        const source = context.createBufferSource();
        source.buffer = buffer;
        const gain = context.createGain();
        gain.gain.value = cue.volume;
        source.connect(gain).connect(context.destination);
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
