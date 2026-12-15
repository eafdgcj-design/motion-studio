import React, {useEffect, useRef, useState} from 'react';
import type {AudioSettings, Project} from '../../../src/schema/project';
import {DEFAULT_AUDIO, MUTQIN_STYLES, STYLE_META, totalFrames, totalSeconds} from '../../../src/schema/project';
import {MUSIC_TRACKS, VOICE_OPTIONS, defaultTrackForStyle} from '../../../src/schema/audioCatalog';
import type {AudioItem} from '../../lib/audioLibrary';
import {audioUrl, saveAudioBlob} from '../../lib/audioLibrary';
import {downloadJson, projectFileName} from '../../lib/download';
import {generateVoiceoverBlob} from '../../lib/voiceover';
import {RenderCard} from '../RenderCard';
import {Button, Card, GenerationProgress, SectionTitle} from '../ui';
import {AudioSection} from './AudioSection';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
};

const trackUrl = (file: string): string => `${window.remotion_staticBase ?? ''}/${file}`;

const VolumeSlider: React.FC<{label: string; value: number; onChange: (value: number) => void}> = ({
  label,
  value,
  onChange,
}) => (
  <label className="small" style={{display: 'flex', alignItems: 'center', gap: 10}}>
    {label}
    <input
      aria-label={label}
      type="range"
      min={0}
      max={100}
      value={Math.round(value * 100)}
      onChange={(event) => onChange(Number(event.target.value) / 100)}
      style={{flex: 1}}
    />
    <span className="mono">{Math.round(value * 100)}%</span>
  </label>
);

export const ExportStep: React.FC<Props> = ({project, update}) => {
  const audio: AudioSettings = {...DEFAULT_AUDIO, ...project.audio};
  const setAudio = (patch: Partial<AudioSettings>): void =>
    update((current) => ({...current, audio: {...DEFAULT_AUDIO, ...current.audio, ...patch}}));
  const [quality, setQuality] = useState<'small' | 'full'>('full');
  const [playingTrack, setPlayingTrack] = useState<string | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceDone, setVoiceDone] = useState<string | null>(null);
  const playerRef = useRef<HTMLAudioElement | null>(null);
  const voiceAbortRef = useRef<AbortController | null>(null);
  const fileName = projectFileName(project.name, project.id);
  const command = `npm run render:project -- ${fileName}`;
  const style =
    MUTQIN_STYLES.find((item) => item.id === project.styleId) ?? STYLE_META.find((item) => item.id === project.styleId);
  const recommended = defaultTrackForStyle(project.styleId);

  // أول مرة يوصل لخطوة الصوت، التراك المقترح لقالب المشروع بيبقى شغال —
  // الفيديو مبيطلعش صامت إلا لو المستخدم اختار «بدون موسيقى» بنفسه.
  useEffect(() => {
    if (!project.audio?.musicTrackId && !project.audio?.musicId) {
      setAudio({musicTrackId: recommended.id});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  const pausePreview = (): void => { window.dispatchEvent(new Event('motion:pause-preview')); };
  const selectTrack = (patch: Partial<AudioSettings>): void => {
    const y = window.scrollY;
    setAudio(patch);
    requestAnimationFrame(() => window.scrollTo({top: y, behavior: 'instant' as ScrollBehavior}));
  };
  const previewTrack = (trackId: string, file: string): void => {
    pausePreview();
    if (playingTrack === trackId) {
      playerRef.current?.pause();
      setPlayingTrack(null);
      return;
    }
    playerRef.current?.pause();
    const player = new Audio(trackUrl(file));
    player.volume = 0.85;
    player.onended = () => setPlayingTrack(null);
    void player.play();
    playerRef.current = player;
    setPlayingTrack(trackId);
  };

  const generateVoice = async (): Promise<void> => {
    const controller = new AbortController();
    voiceAbortRef.current = controller;
    setVoiceBusy(true);
    setVoiceError(null);
    setVoiceDone(null);
    try {
      const result = await generateVoiceoverBlob(project, audio.voiceName, controller.signal, audio.voiceSpeed ?? 1.05);
      if (!result.ok) {
        setVoiceError(controller.signal.aborted ? 'اتلغى توليد التعليق.' : result.message);
        return;
      }
      const item = await saveAudioBlob(result.blob, `تعليق مصري — ${project.name}.wav`, 'voice');
      const url = await audioUrl(item.id);
      setAudio({voiceEnabled: true, voiceId: item.id, voiceUrl: url ?? undefined, voiceSeconds: result.seconds});
      setVoiceDone(`التعليق جاهز (${result.seconds.toFixed(0)} ثانية) — اسمعه تحت، وهيتمكس في الفيديو.`);
    } catch (error) {
      setVoiceError(error instanceof Error ? error.message : 'توليد التعليق فشل، جرب تاني.');
    } finally {
      voiceAbortRef.current = null;
      setVoiceBusy(false);
    }
  };

  return (
    <div className="stack">
      <Card>
        <SectionTitle title="التصدير" subtitle="اختار الجودة واضغط «تحميل الفيديو MP4» — الباقي بيتعمل لوحده." />
        <div className="status-list">
          <div className="status-row">
            <span className="label">المقاس</span>
            <span className="mono" dir="ltr">
              {project.format.width}×{project.format.height}
            </span>
          </div>
          <div className="status-row">
            <span className="label">الشكل</span>
            <span>{style?.name ?? project.styleId}</span>
          </div>
          <div className="status-row">
            <span className="label">المدة</span>
            <span>{totalSeconds(project).toFixed(1)} ثانية</span>
          </div>
        </div>
        <div className="row" style={{marginTop: 16, gap: 8, flexWrap: 'wrap'}}>
          <span className="small">الجودة:</span>
          <Button variant={quality === 'small' ? 'primary' : 'secondary'} small onClick={() => setQuality('small')}>
            720p · أسرع
          </Button>
          <Button variant={quality === 'full' ? 'primary' : 'secondary'} small onClick={() => setQuality('full')}>
            1080p · أعلى جودة
          </Button>
        </div>
      </Card>

      <Card>
        <SectionTitle
          title="الصوت"
          subtitle="ثلاث طبقات: مؤثرات مصممة لقالبك، موسيقى جاهزة بتتلوب على مدة الفيديو، وتعليق صوتي بلهجة مصرية."
        />
        <div className="stack" style={{gap: 22}}>
          <div className="stack" style={{gap: 10}}>
            <strong>مؤثرات الحركة</strong>
            <span className="small">
              وشوشات انتقال، بوب مع كل نقطة، ورايزر قبل زر الدعوة — متزامنة مع حركة قالبك.
            </span>
            <VolumeSlider label="مستوى مؤثرات الحركة" value={audio.sfxVolume} onChange={(value) => setAudio({sfxVolume: value})} />
          </div>

          <div className="stack" style={{gap: 10}}>
            <strong>مكتبة الموسيقى الجاهزة</strong>
            <span className="small">
              تراكات أصلية بدون حقوق نشر، بتتقص وتتلوب على مدة الفيديو مع دخول وخروج ناعم.
              المقترح لقالبك: {recommended.title}.
            </span>
            <div className="stack" style={{gap: 8}}>
              {MUSIC_TRACKS.map((track) => {
                const selected = audio.musicTrackId === track.id && !audio.musicId;
                return (
                  <div key={track.id} className="row between" style={{gap: 8, flexWrap: 'wrap'}}>
                    <span className="small">
                      {track.title} · {track.mood}
                      {track.id === recommended.id ? ' · مقترح' : ''}
                    </span>
                    <div className="row" style={{gap: 6}}>
                      <Button variant="ghost" small onClick={() => previewTrack(track.id, track.file)}>
                        {playingTrack === track.id ? 'إيقاف' : 'استماع'}
                      </Button>
                      <Button
                        variant={selected ? 'primary' : 'secondary'}
                        small
                        onClick={() => selectTrack({musicTrackId: track.id, musicId: null, musicUrl: undefined})}
                      >
                        {selected ? 'مستخدم' : 'استخدم'}
                      </Button>
                    </div>
                  </div>
                );
              })}
              <div className="row between" style={{gap: 8}}>
                <span className="small">من غير موسيقى خالص</span>
                <Button
                  variant={audio.musicTrackId === 'none' && !audio.musicId ? 'primary' : 'ghost'}
                  small
                  onClick={() => selectTrack({musicTrackId: 'none', musicId: null, musicUrl: undefined})}
                >
                  بدون موسيقى
                </Button>
              </div>
            </div>
            <VolumeSlider label="مستوى الموسيقى" value={audio.musicVolume} onChange={(value) => setAudio({musicVolume: value})} />
            <label className="small" style={{display: 'flex', alignItems: 'center', gap: 8}}>
              <input
                type="checkbox"
                disabled={!audio.voiceEnabled}
                checked={audio.ducking}
                onChange={(event) => setAudio({ducking: event.target.checked})}
              />
              وطّي الموسيقى تلقائيًا أثناء التعليق الصوتي{audio.voiceEnabled ? '' : ' (فعّل التعليق الصوتي الأول)'}
            </label>
          </div>

          <AudioSection
            kind="music"
            title="أو ارفع موسيقاك الخاصة"
            hint="بتتحفظ على جهازك وتفضل لكل المشاريع، وبتتقدّم على مكتبة الموسيقى الجاهزة."
            accept="audio/mpeg,audio/mp3,audio/wav,audio/*"
            selectedId={audio.musicId}
            volume={audio.musicVolume}
            onPick={(item: AudioItem, url: string) => setAudio({musicId: item.id, musicUrl: url})}
            onVolume={(value) => setAudio({musicVolume: value})}
            extra={
              audio.musicId ? (
                <Button variant="ghost" small onClick={() => setAudio({musicId: null, musicUrl: undefined})}>
                  شيل الموسيقى المرفوعة
                </Button>
              ) : null
            }
          />

          <div className="stack" style={{gap: 10}}>
            <div className="row between" style={{gap: 8, flexWrap: 'wrap'}}>
              <strong>تعليق صوتي بلهجة مصرية</strong>
              <label className="small" style={{display: 'flex', alignItems: 'center', gap: 8}}>
                <input
                  type="checkbox"
                  checked={audio.voiceEnabled}
                  onChange={(event) =>
                    setAudio(
                      event.target.checked
                        ? {voiceEnabled: true}
                        : {voiceEnabled: false, voiceId: null, voiceUrl: undefined, voiceSeconds: undefined},
                    )
                  }
                />
                مفعّل
              </label>
            </div>
            <span className="small">
              بيقرأ نص كل مشهد بصوت مصري خفيف وحماسي، وكل سطر بيبدأ مع مشهده.
              لو التوليد فشل، الفيديو بيتصدّر بالموسيقى والمؤثرات عادي.
            </span>
            {audio.voiceEnabled ? (
              <>
                <div className="voice-grid">
                  {VOICE_OPTIONS.map((voice) => (
                    <button
                      key={voice.id}
                      type="button"
                      className={`voice-card ${audio.voiceName === voice.id ? 'selected' : ''}`}
                      aria-pressed={audio.voiceName === voice.id}
                      onClick={() => setAudio({voiceName: voice.id})}
                    >
                      <strong>{voice.title}</strong>
                      <span className="small">{voice.hint}</span>
                    </button>
                  ))}
                </div>
                <div className="row" style={{gap: 8, flexWrap: 'wrap'}}>
                  <Button variant="primary" small onClick={() => void generateVoice()} disabled={voiceBusy}>
                    {voiceBusy ? 'بيولّد التعليق…' : audio.voiceId ? 'ولّد التعليق من جديد' : 'ولّد التعليق الصوتي'}
                  </Button>
                  {audio.voiceId ? (
                    <Button
                      variant="ghost"
                      small
                      onClick={() => setAudio({voiceId: null, voiceUrl: undefined, voiceSeconds: undefined})}
                    >
                      شيل التعليق
                    </Button>
                  ) : null}
                </div>
                {voiceBusy ? <GenerationProgress label="بنولّد التعليق الصوتي بالمصري…" expected="عادةً من ١٠ لـ٣٠ ثانية" onCancel={() => voiceAbortRef.current?.abort()} /> : null}
                {voiceError ? <span className="small" style={{color: '#ff8080'}}>{voiceError}</span> : null}
                {voiceDone ? <span className="small">{voiceDone}</span> : null}
                {audio.voiceUrl ? <audio controls src={audio.voiceUrl} style={{width: '100%'}} onPlay={pausePreview} aria-label="استماع للتعليق الصوتي" /> : null}
                <VolumeSlider label="مستوى التعليق" value={audio.voiceVolume} onChange={(value) => setAudio({voiceVolume: value})} />
                <label className="small" style={{display: 'grid', gap: 4}}>
                  سرعة الكلام: {(audio.voiceSpeed ?? 1.05).toFixed(2)}×
                  <input
                    type="range"
                    min={0.8}
                    max={1.3}
                    step={0.05}
                    value={audio.voiceSpeed ?? 1.05}
                    aria-label="سرعة التعليق الصوتي"
                    onChange={(event) => setAudio({voiceSpeed: Number(event.target.value)})}
                  />
                  <span className="small">أسرع شوية بيقلل السكتات بين الجمل. غيّرها وولّد التعليق من جديد.</span>
                </label>
                <label className="small" style={{display: 'flex', alignItems: 'center', gap: 8}}>
                  <input
                    type="checkbox"
                    checked={audio.extendToVoice}
                    onChange={(event) => setAudio({extendToVoice: event.target.checked})}
                  />
                  مدّ الفيديو لو التعليق أطول من المشاهد
                </label>
              </>
            ) : null}
          </div>

          <AudioSection
            kind="voice"
            title="أو ارفع تسجيلك الصوتي"
            hint="تسجيلك بيتحفظ على جهازك، والفيديو هيتمدّ لو التعليق أطول من المشاهد."
            accept="audio/*"
            selectedId={audio.voiceId}
            volume={audio.voiceVolume}
            onPick={(item: AudioItem, url: string) =>
              setAudio({voiceEnabled: true, voiceId: item.id, voiceUrl: url, voiceSeconds: item.seconds})
            }
            onVolume={(value) => setAudio({voiceVolume: value})}
          />

          <label className="small" style={{display: 'flex', alignItems: 'center', gap: 8}}>
            <input type="checkbox" checked={audio.muted} onChange={(event) => setAudio({muted: event.target.checked})} />
            اكتم كل الصوت في الفيديو النهائي
          </label>
        </div>
      </Card>

      <RenderCard project={project} forcedScale={quality === 'small' ? 2 / 3 : 1} />

      <details className="advanced">
        <summary>متقدم: تصدير المشروع لجهاز كمبيوتر</summary>
        <div className="stack" style={{marginTop: 12, gap: 10}}>
          <Button variant="secondary" onClick={() => downloadJson(fileName, project)}>
            نزّل بيانات المشروع
          </Button>
          <div className="code-block">
            <code>{command}</code>
          </div>
          <span className="small">
            شغّل الأمر ده في فولدر المشروع بعد ما تحط الملف جنب package.json — الفيديو هيطلع في فولدر out.
            الموسيقى الجاهزة والمؤثرات بتترندر معاه، والتعليق المولّد بيشتغل من تصدير المتصفح.
          </span>
          <span className="small">{totalFrames(project)} إطار · {project.format.fps}fps</span>
        </div>
      </details>
    </div>
  );
};
