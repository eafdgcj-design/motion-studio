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
  volume: number;
  onPick: (item: AudioItem, url: string) => void;
  onVolume: (value: number) => void;
  extra?: React.ReactNode;
};

/** قسم واحد من مكتبة الصوت: رفع + قائمة محفوظة + استماع سريع + مستوى. */
export const AudioSection: React.FC<Props> = ({
  kind,
  title,
  hint,
  accept,
  selectedId,
  volume,
  onPick,
  onVolume,
  extra,
}) => {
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
      <div className="row between" style={{gap: 8, flexWrap: 'wrap'}}>
        <strong>{title}</strong>
        <Button variant="secondary" small onClick={() => inputRef.current?.click()} disabled={busy}>
          {busy ? 'بيتحفظ…' : kind === 'music' ? 'ارفع موسيقى خلفية (MP3/WAV)' : 'ارفع ملف تعليق صوتي'}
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
      {error ? <span className="small" style={{color: '#ff8080'}}>{error}</span> : null}
      {items.length === 0 ? (
        <span className="small">مفيش ملفات محفوظة لسه.</span>
      ) : (
        <div className="stack" style={{gap: 8}}>
          {items.map((item) => (
            <div key={item.id} className="row between" style={{gap: 8, flexWrap: 'wrap'}}>
              <span className="small" style={{maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                {item.name} · {item.seconds ? `${item.seconds.toFixed(1)} ث` : '—'}
              </span>
              <div className="row" style={{gap: 6}}>
                <Button
                  variant="ghost"
                  small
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
                  {playing === item.id ? 'إيقاف' : 'استماع'}
                </Button>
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
                  onClick={async () => {
                    await removeAudio(item.id);
                    await refresh();
                  }}
                >
                  حذف
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <label className="small" style={{display: 'flex', alignItems: 'center', gap: 10}}>
        المستوى
        <input
          aria-label={`${title} — المستوى`}
          type="range"
          min={0}
          max={100}
          value={Math.round(volume * 100)}
          onChange={(event) => onVolume(Number(event.target.value) / 100)}
          style={{flex: 1}}
        />
        <span className="mono">{Math.round(volume * 100)}%</span>
      </label>
      {extra}
    </div>
  );
};
