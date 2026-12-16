import React, {useRef, useState} from 'react';
import type {AudioSettings, Project} from '../../../src/schema/project';
import {DEFAULT_AUDIO} from '../../../src/schema/project';
import {MUSIC_TRACKS, VOICE_OPTIONS, defaultTrackForStyle} from '../../../src/schema/audioCatalog';
import type {AudioItem} from '../../lib/audioLibrary';
import {audioUrl, saveAudioBlob} from '../../lib/audioLibrary';
import {generateVoiceoverBlob} from '../../lib/voiceover';
import {Button, Card, GenerationProgress, SectionTitle, Switch, VolumeSlider} from '../ui';
import {AudioSection} from './AudioSection';

type Props = {
  project: Project;
  update: (updater: (project: Project) => Project) => void;
};

const trackUrl = (file: string): string => `${window.remotion_staticBase ?? ''}/${file}`;

/**
 * خطوة ٣ — الصوت: ٣ طبقات بس، كل واحدة في بلوك واضح:
 * مؤثرات الحركة، الموسيقى، والتعليق الصوتي بالمصري.
 * المعاينة فوق بتسمّعك النتيجة وهي بتتظبط.
 */
export const AudioStep: React.FC<Props> = ({project, update}) => {
  const audio: AudioSettings = {...DEFAULT_AUDIO, ...project.audio};
  const setAudio = (patch: Partial<AudioSettings>): void =>
    update((current) => ({...current, audio: {...DEFAULT_AUDIO, ...current.audio, ...patch}}));
  const [playingTrack, setPlayingTrack] = useState<string | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceError, setVoiceError] = useState<{message: string; code: string} | null>(null);
  const [voiceDone, setVoiceDone] = useState<string | null>(null);
  const playerRef = useRef<HTMLAudioElement | null>(null);
  const voiceAbortRef = useRef<AbortController | null>(null);
  const recommended = defaultTrackForStyle(project.styleId);

  const pausePreview = (): void => {
    window.dispatchEvent(new Event('motion:pause-preview'));
  };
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

  const generateVoice = async (force = false): Promise<void> => {
    const controller = new AbortController();
    voiceAbortRef.current = controller;
    setVoiceBusy(true);
    setVoiceError(null);
    // منمسحش voiceDone ولا التعليق الحالي: لو المحاولة فشلت، اللي كان
    // جاهز يفضل موجود ومستخدم زي ما هو.
    try {
      const result = await generateVoiceoverBlob(project, audio.voiceName, controller.signal, audio.voiceSpeed ?? 1.05, {
        force,
      });
      if (!result.ok) {
        setVoiceError(
          controller.signal.aborted
            ? {message: 'اتلغى توليد التعليق.', code: 'aborted'}
            : {message: result.message, code: result.code},
        );
        return;
      }
      const item = await saveAudioBlob(result.blob, `تعليق مصري — ${project.name}.wav`, 'voice');
      const url = await audioUrl(item.id);
      setAudio({voiceEnabled: true, voiceId: item.id, voiceUrl: url ?? undefined, voiceSeconds: result.seconds});
      setVoiceDone(
        result.cached
          ? `التعليق جاهز من الكاش (${result.seconds.toFixed(0)} ثانية) — نفس السكريبت والصوت والسرعة، فمستهلكناش حصة.`
          : `التعليق جاهز (${result.seconds.toFixed(0)} ثانية) — اسمعه تحت، وهيتمكس في الفيديو.`,
      );
    } catch (error) {
      setVoiceError({
        message: error instanceof Error ? error.message : 'توليد التعليق فشل، جرب تاني.',
        code: 'unknown',
      });
    } finally {
      voiceAbortRef.current = null;
      setVoiceBusy(false);
    }
  };

  return (
    <div className="stack">
      <Card>
        <SectionTitle
          title="صوت الفيديو"
          subtitle="مؤثرات متزامنة مع الحركة، موسيقى جاهزة، وتعليق بالمصري لو حابب. اسمع النتيجة من المعاينة فوق."
        />

        <div className="audio-block">
          <div>
            <strong>مؤثرات الحركة</strong>
            <p className="small" style={{marginTop: 4}}>
              وشوشات انتقال، بوب مع كل نقطة، ورايزر قبل الدعوة الأخيرة — متصممة على إيقاع مشاهدك.
            </p>
          </div>
          <VolumeSlider
            label="المستوى"
            value={audio.sfxVolume}
            disabled={audio.muted}
            onChange={(value) => setAudio({sfxVolume: value})}
          />
        </div>

        <div className="audio-block">
          <div>
            <strong>الموسيقى</strong>
            <p className="small" style={{marginTop: 4}}>
              تراكات أصلية بدون حقوق نشر، بتتقص وتتلوب على مدة الفيديو مع دخول وخروج ناعم. المقترح لستايلك:{' '}
              {recommended.title}.
            </p>
          </div>
          <div className="stack" style={{gap: 8}}>
            {MUSIC_TRACKS.map((track) => {
              const selected = audio.musicTrackId === track.id && !audio.musicId;
              return (
                <div key={track.id} className={`track-row ${selected ? 'selected' : ''}`}>
                  <button
                    type="button"
                    className={`play-btn ${playingTrack === track.id ? 'playing' : ''}`}
                    aria-label={playingTrack === track.id ? `إيقاف ${track.title}` : `استماع ${track.title}`}
                    onClick={() => previewTrack(track.id, track.file)}
                  >
                    {playingTrack === track.id ? '❚❚' : '▶'}
                  </button>
                  <span style={{flex: 1, minWidth: 0}}>
                    <span style={{fontWeight: 800, display: 'block', lineHeight: 1.4}}>{track.title}</span>
                    <span className="small">
                      {track.mood}
                      {track.id === recommended.id ? ' · مقترح لستايلك' : ''}
                    </span>
                  </span>
                  <Button
                    variant={selected ? 'primary' : 'secondary'}
                    small
                    onClick={() => selectTrack({musicTrackId: track.id, musicId: null, musicUrl: undefined})}
                  >
                    {selected ? 'مستخدم' : 'استخدم'}
                  </Button>
                </div>
              );
            })}
            <div className={`track-row ${audio.musicTrackId === 'none' && !audio.musicId ? 'selected' : ''}`}>
              <span style={{flex: 1, fontWeight: 700}}>من غير موسيقى</span>
              <Button
                variant={audio.musicTrackId === 'none' && !audio.musicId ? 'primary' : 'ghost'}
                small
                onClick={() => selectTrack({musicTrackId: 'none', musicId: null, musicUrl: undefined})}
              >
                بدون موسيقى
              </Button>
            </div>
          </div>
          <VolumeSlider
            label="مستوى الموسيقى"
            value={audio.musicVolume}
            disabled={audio.muted}
            onChange={(value) => setAudio({musicVolume: value})}
          />
          <Switch
            label="وطّي الموسيقى أثناء التعليق"
            hint={audio.voiceEnabled ? 'الموسيقى بتنزل لوحدها لما الصوت يتكلم وترجع بعدها.' : 'فعّل التعليق الصوتي تحت الأول.'}
            checked={audio.ducking}
            disabled={!audio.voiceEnabled}
            onChange={(checked) => setAudio({ducking: checked})}
          />
          <AudioSection
            kind="music"
            title="أو موسيقاك الخاصة"
            hint="بتتحفظ على جهازك لكل المشاريع، وبتتقدّم على المكتبة الجاهزة."
            accept="audio/mpeg,audio/mp3,audio/wav,audio/*"
            selectedId={audio.musicId}
            onPick={(item: AudioItem, url: string) => setAudio({musicId: item.id, musicUrl: url})}
            extra={
              audio.musicId ? (
                <div>
                  <Button variant="ghost" small onClick={() => setAudio({musicId: null, musicUrl: undefined})}>
                    شيل الموسيقى المرفوعة وارجع للمكتبة
                  </Button>
                </div>
              ) : null
            }
          />
        </div>

        <div className="audio-block">
          <Switch
            label="تعليق صوتي بلهجة مصرية"
            hint="بيقرأ سطور الستوري بورد بصوت مصري خفيف في قراءة واحدة متواصلة. نفس السكريبت والصوت والسرعة بييجوا من الكاش من غير حصة."
            checked={audio.voiceEnabled}
            onChange={(checked) =>
              setAudio(
                checked
                  ? {voiceEnabled: true}
                  : {voiceEnabled: false, voiceId: null, voiceUrl: undefined, voiceSeconds: undefined},
              )
            }
          />
          {audio.voiceEnabled ? (
            <>
              <div className="voice-grid" role="radiogroup" aria-label="صوت التعليق">
                {VOICE_OPTIONS.map((voice) => (
                  <button
                    key={voice.id}
                    type="button"
                    role="radio"
                    aria-checked={audio.voiceName === voice.id}
                    className={`voice-card ${audio.voiceName === voice.id ? 'selected' : ''}`}
                    onClick={() => setAudio({voiceName: voice.id})}
                  >
                    <strong>{voice.title}</strong>
                    <span className="small">{voice.hint}</span>
                  </button>
                ))}
              </div>
              <div className="row wrap">
                <Button variant="primary" loading={voiceBusy} onClick={() => void generateVoice()}>
                  {voiceBusy ? 'بيولّد التعليق…' : audio.voiceId ? 'ولّد التعليق من جديد' : 'ولّد التعليق الصوتي'}
                </Button>
                {audio.voiceId ? (
                  <Button variant="ghost" small onClick={() => void generateVoice(true)} disabled={voiceBusy}>
                    نسخة جديدة فعلًا (تستهلك حصة)
                  </Button>
                ) : null}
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
              {voiceBusy ? (
                <GenerationProgress
                  label="بنولّد التعليق الصوتي بالمصري…"
                  expected="عادةً من ١٠ لـ٣٠ ثانية، وممكن تطوّل لو الحصة مضغوطة وبنعيد المحاولة"
                  onCancel={() => voiceAbortRef.current?.abort()}
                />
              ) : null}
              {voiceError ? (
                <div className="notice error row wrap" role="alert" style={{alignItems: 'center'}}>
                  <span className="small" style={{color: 'var(--text)', flex: 1, minWidth: 200}}>
                    {voiceError.message}
                  </span>
                  {voiceError.code !== 'aborted' && voiceError.code !== 'upstream_key' && voiceError.code !== 'missing_key' ? (
                    <Button variant="secondary" small onClick={() => void generateVoice()} disabled={voiceBusy}>
                      حاول تاني
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {voiceDone && !voiceError ? (
                <div className="notice ok" role="status">
                  <span className="small" style={{color: 'var(--text)'}}>
                    {voiceDone}
                  </span>
                </div>
              ) : null}
              {audio.voiceUrl ? (
                <audio controls src={audio.voiceUrl} onPlay={pausePreview} aria-label="استماع للتعليق الصوتي" />
              ) : null}
              <VolumeSlider
                label="مستوى التعليق"
                value={audio.voiceVolume}
                disabled={audio.muted}
                onChange={(value) => setAudio({voiceVolume: value})}
              />
              <label className="slider-row">
                <span className="slider-label">سرعة الكلام</span>
                <input
                  type="range"
                  min={0.8}
                  max={1.3}
                  step={0.05}
                  value={audio.voiceSpeed ?? 1.05}
                  aria-label="سرعة التعليق الصوتي"
                  onChange={(event) => setAudio({voiceSpeed: Number(event.target.value)})}
                />
                <span className="slider-value mono">{(audio.voiceSpeed ?? 1.05).toFixed(2)}×</span>
              </label>
              <span className="small">أسرع شوية بيقلل السكتات بين الجمل. غيّرها وولّد التعليق من جديد عشان تسري.</span>
              <Switch
                label="مدّ الفيديو لو التعليق أطول"
                hint="لو التعليق عدّى مدة المشاهد، الفيديو بيتمدّ عليه بدل ما يتقص."
                checked={audio.extendToVoice}
                onChange={(checked) => setAudio({extendToVoice: checked})}
              />
              <AudioSection
                kind="voice"
                title="أو ارفع تسجيلك الصوتي"
                hint="تسجيلك بيتحفظ على جهازك، والفيديو هيتمدّ لو التعليق أطول من المشاهد."
                accept="audio/*"
                selectedId={audio.voiceId}
                onPick={(item: AudioItem, url: string) =>
                  setAudio({voiceEnabled: true, voiceId: item.id, voiceUrl: url, voiceSeconds: item.seconds})
                }
              />
            </>
          ) : (
            <p className="small">من غير تعليق، الفيديو بيتصدّر بالموسيقى والمؤثرات عادي — وده مناسب لو هتضيف صوتك بعدين على المنصة.</p>
          )}
        </div>

        <div className="audio-block">
          <Switch
            label="كابشن كلمة-كلمة"
            hint="الكلام بيظهر على الشاشة والكلمة الحالية بتتلون مع التعليق — أغلب المشاهدة من غير صوت، فده بيخلي الفيديو يتفهم ويشدّ. فوق منطقة أزرار تيك توك وريلز."
            checked={audio.captionsEnabled !== false}
            onChange={(checked) => setAudio({captionsEnabled: checked})}
          />
          {audio.captionsEnabled !== false ? (
            <div className="row wrap" style={{gap: 16}}>
              <label className="slider-row" style={{flex: 1, minWidth: 180}}>
                <span className="slider-label">مقاس الكابشن</span>
                <select
                  className="select"
                  value={audio.captionSize ?? 'large'}
                  aria-label="مقاس الكابشن"
                  onChange={(event) => setAudio({captionSize: event.target.value as 'medium' | 'large'})}
                >
                  <option value="large">كبير</option>
                  <option value="medium">متوسط</option>
                </select>
              </label>
              <label className="slider-row" style={{flex: 1, minWidth: 180}}>
                <span className="slider-label">لون الكلمة الحالية</span>
                <select
                  className="select"
                  value={audio.captionColor ?? 'accent'}
                  aria-label="لون الكلمة الحالية في الكابشن"
                  onChange={(event) =>
                    setAudio({captionColor: event.target.value as 'accent' | 'white' | 'yellow'})
                  }
                >
                  <option value="accent">لون الستايل</option>
                  <option value="yellow">أصفر سوشيال</option>
                  <option value="white">أبيض</option>
                </select>
              </label>
            </div>
          ) : null}
        </div>

        <div className="audio-block">
          <Switch
            label="اكتم كل الصوت"
            hint="الفيديو النهائي هيطلع صامت تمامًا."
            checked={audio.muted}
            onChange={(checked) => setAudio({muted: checked})}
          />
        </div>
      </Card>
    </div>
  );
};
