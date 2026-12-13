import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

type Props = {
  title: string;
  subtitle: string;
  kicker: string;
};

const ARABIC_FONT = '"Noto Sans Arabic", "Noto Naskh Arabic", sans-serif';
const LATIN_FONT = '"Inter", "Helvetica Neue", Arial, sans-serif';

export const Demo: React.FC<Props> = ({title, subtitle, kicker}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();

  // ── Animated element 1: teal glow that drifts across the frame.
  const t = frame / durationInFrames;
  const glowX = 50 + Math.sin(t * Math.PI * 2) * 16;
  const glowY = 44 + Math.cos(t * Math.PI * 2) * 10;
  const glowSize = interpolate(t, [0, 0.5, 1], [62, 74, 62]);

  // ── Animated element 2: rotating dashed ring behind the headline.
  const ringRotation = frame * 1.6;
  const ringScale = spring({frame, fps, delay: 6, config: {damping: 200}});

  // ── Animated element 3: three orbs orbiting slowly.
  const orbs = [0, 1, 2].map((i) => {
    const angle = (frame / durationInFrames) * Math.PI * 2 + (i * Math.PI * 2) / 3;
    const radius = 300 + i * 46;
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius * 0.6,
      size: 14 + i * 6,
      opacity: 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(angle * 2)),
    };
  });

  // ── Text entrances.
  const kickerIn = spring({frame, fps, delay: 2, config: {damping: 200}});
  const titleIn = spring({frame, fps, delay: 10, config: {damping: 16, stiffness: 90}});
  const subIn = spring({frame, fps, delay: 24, config: {damping: 200}});
  const lineIn = spring({frame, fps, delay: 32, config: {damping: 200}});

  const outro = interpolate(frame, [durationInFrames - 16, durationInFrames - 2], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const words = title.split(' ');

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#070d1a',
        backgroundImage: `radial-gradient(circle at ${glowX}% ${glowY}%, rgba(20,184,166,0.45) 0%, rgba(7,13,26,0) ${glowSize}%)`,
        opacity: outro,
      }}
    >
      {/* Static grid texture */}
      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.045) 1px, transparent 1px)',
          backgroundSize: '90px 90px',
        }}
      />

      {/* Element 2: rotating dashed ring */}
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
        <div
          style={{
            width: 820,
            height: 820,
            borderRadius: '50%',
            border: '3px dashed rgba(45,212,191,0.35)',
            transform: `rotate(${ringRotation}deg) scale(${ringScale})`,
          }}
        />
      </AbsoluteFill>

      {/* Element 3: orbiting orbs */}
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
        {orbs.map((orb, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              width: orb.size,
              height: orb.size,
              borderRadius: '50%',
              background: '#38bdf8',
              opacity: orb.opacity,
              transform: `translate(${orb.x}px, ${orb.y}px)`,
              boxShadow: '0 0 24px rgba(56,189,248,0.9)',
            }}
          />
        ))}
      </AbsoluteFill>

      {/* Text block */}
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: 90}}>
        <div
          style={{
            opacity: kickerIn,
            transform: `translateY(${interpolate(kickerIn, [0, 1], [24, 0])}px)`,
            border: '2px solid rgba(45,212,191,0.6)',
            borderRadius: 999,
            padding: '14px 34px',
            color: '#5eead4',
            fontSize: 30,
            letterSpacing: 8,
            fontWeight: 600,
            fontFamily: LATIN_FONT,
            marginBottom: 64,
          }}
        >
          {kicker}
        </div>

        {/* Arabic headline, RTL, word-by-word */}
        <div
          dir="rtl"
          style={{
            opacity: titleIn,
            transform: `translateY(${interpolate(titleIn, [0, 1], [80, 0])}px) scale(${interpolate(
              titleIn,
              [0, 1],
              [0.93, 1],
            )})`,
            color: '#f8fafc',
            fontFamily: ARABIC_FONT,
            fontSize: 132,
            lineHeight: 1.15,
            fontWeight: 700,
            textAlign: 'center',
          }}
        >
          {words.map((word, i) => {
            const wordIn = spring({
              frame,
              fps,
              delay: 10 + i * 5,
              config: {damping: 200},
            });
            return (
              <span
                key={i}
                style={{
                  display: 'inline-block',
                  marginLeft: 24,
                  opacity: wordIn,
                  transform: `translateY(${interpolate(wordIn, [0, 1], [40, 0])}px)`,
                }}
              >
                {word}
              </span>
            );
          })}
        </div>

        <div
          style={{
            height: 6,
            width: interpolate(lineIn, [0, 1], [0, 340]),
            background: 'linear-gradient(90deg, #14b8a6, #38bdf8)',
            borderRadius: 999,
            margin: '52px 0',
          }}
        />

        <div
          dir="ltr"
          style={{
            opacity: subIn,
            transform: `translateY(${interpolate(subIn, [0, 1], [20, 0])}px)`,
            color: '#cbd5e1',
            fontSize: 44,
            letterSpacing: 6,
            fontWeight: 500,
            fontFamily: LATIN_FONT,
            textAlign: 'center',
          }}
        >
          {subtitle}
        </div>

        <div
          style={{
            opacity: subIn,
            marginTop: 44,
            color: '#64748b',
            fontSize: 30,
            letterSpacing: 3,
            fontFamily: 'monospace',
          }}
        >
          1080 × 1920 · 30fps · 5s
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
