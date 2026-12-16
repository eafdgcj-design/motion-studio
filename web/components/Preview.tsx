import React, {useEffect, useRef, useState} from 'react';
import {Player, type PlayerRef} from '@remotion/player';
import {StyledVideo} from '../../src/compositions/StyledVideo';
import type {Project} from '../../src/schema/project';
import {totalFrames} from '../../src/schema/project';

type Props = {
  project: Project;
  controls?: boolean;
  initialFrame?: number;
  autoPlay?: boolean;
  className?: string;
  style?: React.CSSProperties;
  /** قفزة لفريم معيّن (فتح بيت في الستوري بورد) — الـnonce بيفرّق تكرار نفس الفريم. */
  seek?: {frame: number; nonce: number} | null;
};

/** Live Remotion preview: the same component the MP4 render uses. */
export const Preview: React.FC<Props> = ({
  project,
  controls = true,
  initialFrame = 26,
  autoPlay = false,
  className = '',
  style,
  seek = null,
}) => {
  const landscape = project.format.width > project.format.height;
  const [muted, setMuted] = useState(false);
  const playerRef = useRef<PlayerRef>(null);
  useEffect(() => {
    const pause = (): void => playerRef.current?.pause();
    window.addEventListener('motion:pause-preview', pause);
    return () => window.removeEventListener('motion:pause-preview', pause);
  }, []);
  useEffect(() => {
    if (!seek) return;
    playerRef.current?.seekTo(Math.max(0, seek.frame));
    playerRef.current?.play();
  }, [seek]);
  const toggleMute = (): void => {
    setMuted((value) => {
      const next = !value;
      if (next) playerRef.current?.mute(); else { playerRef.current?.unmute(); playerRef.current?.setVolume(1); }
      return next;
    });
  };
  return (
    <div
      className={`phone-frame ${landscape ? 'landscape' : ''} ${className}`}
      style={{aspectRatio: `${project.format.width} / ${project.format.height}`, ...style}}
    >
      {controls ? (
      <button
        type="button"
        className="preview-mute"
        onClick={toggleMute}
        aria-label={muted ? 'شغّل الصوت' : 'اكتم الصوت'}
        title={muted ? 'شغّل الصوت' : 'اكتم الصوت'}
      >
        {muted ? 'كتم' : 'صوت'}
      </button>
      ) : null}
      <Player
        ref={playerRef}
        component={StyledVideo}
        inputProps={{project, muted}}
        durationInFrames={totalFrames(project)}
        compositionWidth={project.format.width}
        compositionHeight={project.format.height}
        fps={project.format.fps}
        style={{width: '100%', height: '100%'}}
        controls={controls}
        autoPlay={autoPlay}
        loop
        clickToPlay={controls}
        doubleClickToFullscreen={controls}
        acknowledgeRemotionLicense
        numberOfSharedAudioTags={16}
        initialFrame={initialFrame}
        initiallyMuted={false}
        initialVolume={1}
        renderPlayPauseButton={({playing}) => (
          <span role="img" aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'} title={playing ? 'إيقاف مؤقت' : 'تشغيل'} style={{fontSize: 18}}>{playing ? '❚❚' : '▶'}</span>
        )}
        renderFullscreenButton={({isFullscreen}) => (
          <span role="img" aria-label={isFullscreen ? 'الخروج من ملء الشاشة' : 'ملء الشاشة'} title={isFullscreen ? 'الخروج من ملء الشاشة' : 'ملء الشاشة'} style={{fontSize: 16}}>⛶</span>
        )}
        renderMuteButton={({muted: playerMuted}) => (
          <span role="img" aria-label={playerMuted || muted ? 'تشغيل الصوت' : 'كتم الصوت'} title={playerMuted || muted ? 'تشغيل الصوت' : 'كتم الصوت'} style={{fontSize: 13, fontWeight: 700}}>{playerMuted || muted ? 'كتم' : 'صوت'}</span>
        )}
      />
    </div>
  );
};
