import React, {useEffect, useRef, useState} from 'react';
import type {AudioKind, AudioItem} from '../../lib/audioLibrary';
import {audioUrl, listAudio, removeAudio, saveAudio} from '../../lib/audioLibrary';
import {Button} from '../ui';

type Props = {
  kind: AudioKind;
  title: string;
  hint: string;
  accept: string;
  selectedId: string | null;
  onPick: (item: AudioItem, url: string) => void;
  extra?: React.ReactNode;
};

/**
 * ملفات صوت المستخدم المحفوظة على جهازه: رفع + استماع + اختيار.
 * مستوى الصوت بيتحكم فيه القسم الأب بس — مفيش منزلق مكرر هنا.
 */
export const AudioSection: React.FC<Props> = ({kind, title, hint, accept, selectedId, onPick, extra}) => {
  const [items, setItems] = useState<AudioItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const refresh = async (): Promise<void> => setItems(await listAudio(kind));

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const upload = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const item = await saveAudio(file, kind);
      await refresh();
      const url = await audioUrl(item.id);
      if (url) onPick(item, url);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'مش قادر أحفظ الملف');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="stack" style={{gap: 10}}>
      <div className="row between wrap">
        <strong>{title}</strong>
        <Button variant="secondary" small loading={busy} onClick={() => inputRef.current?.click()}>
          {busy ? 'بيتحفظ…' : kind === 'music' ? 'ارفع موسيقى (MP3/WAV)' : 'ارفع تسجيلك'}
        </Button>
      </div>
      <span className="small">{hint}</span>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        style={{display: 'none'}}
        onChange={(event) => void upload(event.target.files?.[0])}
      />
      {error ? (
        <span className="small" role="alert" style={{color: 'var(--danger)'}}>
          {error}
        </span>
      ) : null}
      {items.length > 0 ? (
        <div className="stack" style={{gap: 8}}>
          {items.map((item) => (
            <div key={item.id} className={`track-row ${selectedId === item.id ? 'selected' : ''}`}>
              <button
                type="button"
                className={`play-btn ${playing === item.id ? 'playing' : ''}`}
                aria-label={playing === item.id ? `إيقاف ${item.name}` : `استماع ${item.name}`}
                onClick={async () => {
                  const url = await audioUrl(item.id);
                  if (!url) return;
                  window.dispatchEvent(new Event('motion:pause-preview'));
                  audioRef.current?.pause();
                  if (playing === item.id) {
                    setPlaying(null);
                    return;
                  }
                  const audio = new Audio(url);
                  audioRef.current = audio;
                  audio.volume = 0.8;
                  audio.onended = () => setPlaying(null);
                  void audio.play();
                  setPlaying(item.id);
                }}
              >
                {playing === item.id ? '❚❚' : '▶'}
              </button>
              <span
                className="small"
                style={{flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text)'}}
              >
                {item.name} · {item.seconds ? `${item.seconds.toFixed(1)} ث` : '—'}
              </span>
              <Button
                variant={selectedId === item.id ? 'primary' : 'secondary'}
                small
                onClick={async () => {
                  const url = await audioUrl(item.id);
                  if (url) onPick(item, url);
                }}
              >
                {selectedId === item.id ? 'مستخدم' : 'استخدم'}
              </Button>
              <Button
                variant="ghost"
                small
                aria-label={`حذف ${item.name} من المكتبة`}
                onClick={async () => {
                  await removeAudio(item.id);
                  await refresh();
                }}
              >
                حذف
              </Button>
            </div>
          ))}
        </div>
      ) : null}
      {extra}
    </div>
  );
};
