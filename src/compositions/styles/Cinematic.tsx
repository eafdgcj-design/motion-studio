import React from 'react';
import {AbsoluteFill, Img, useCurrentFrame} from 'remotion';
import {useEnter, useProgress, useScale} from '../anim';
import type {SceneProps} from './types';
import type {Theme} from '../theme';

const Background: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const glow = Math.sin(frame / 90) * 6;
  return (
    <AbsoluteFill style={{backgroundColor: theme.bg}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 50% ${38 + glow}%, ${theme.glowA}, transparent 60%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 85% 80%, ${theme.glowB}, transparent 55%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: 'radial-gradient(circle at 50% 50%, transparent 45%, rgba(0,0,0,0.75) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};

const Letterbox: React.FC<{scale: number}> = ({scale}) => (
  <>
    <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 150 * scale, background: '#000'}} />
    <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 150 * scale, background: '#000'}} />
  </>
);

const Divider: React.FC<{theme: Theme; scale: number; delay: number}> = ({theme, scale, delay}) => {
  const progress = useEnter(delay, 220, 0.8);
  return (
    <div
      style={{
        width: 260 * scale * progress,
        height: 1,
        margin: `${36 * scale}px auto`,
        background: `linear-gradient(90deg, transparent, ${theme.accent}, transparent)`,
      }}
    />
  );
};

const CinematicRow: React.FC<{text: string; index: number; theme: Theme; scale: number}> = ({text, index, theme, scale}) => {
  const rowEnter = useEnter(12 + index * 9, 230, 1);
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18 * scale,
        opacity: rowEnter,
        transform: `translateY(${(1 - rowEnter) * 18 * scale}px)`,
      }}
    >
      <div style={{width: 10 * scale, height: 10 * scale, borderRadius: 99, background: theme.accent, flexShrink: 0}} />
      <div style={{fontFamily: theme.bodyFont, fontSize: 42 * scale, color: theme.text, lineHeight: 1.5}}>{text}</div>
    </div>
  );
};

export const CinematicScene: React.FC<SceneProps> = ({scene, theme}) => {
  const scale = useScale();
  const progress = useProgress();
  const enter = useEnter(4, 240, 1.1);
  const zoom = 1.04 + progress * 0.05;

  if (scene.type === 'image') {
    return (
      <AbsoluteFill style={{backgroundColor: '#000', direction: 'rtl'}}>
        {scene.imageUrl ? (
          <Img
            src={scene.imageUrl}
            style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.03 + progress * 0.07})`}}
          />
        ) : null}
        <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.05) 40%, rgba(0,0,0,0.85) 100%)'}} />
        <div style={{position: 'absolute', insetInline: 80 * scale, bottom: 190 * scale, textAlign: 'center', opacity: enter}}>
          <div style={{fontFamily: theme.bodyFont, fontSize: 58 * scale, fontWeight: 700, color: '#ffffff', lineHeight: 1.45, textShadow: '0 4px 24px rgba(0,0,0,0.7)'}}>
            {scene.title}
          </div>
          {scene.subtitle ? (
            <div style={{marginTop: 14 * scale, fontFamily: theme.bodyFont, fontSize: 34 * scale, color: 'rgba(255,255,255,0.75)'}}>{scene.subtitle}</div>
          ) : null}
        </div>
        <Letterbox scale={scale} />
      </AbsoluteFill>
    );
  }

  const body = () => {
    switch (scene.type) {
      case 'title':
        return (
          <>
            <div
              style={{
                fontFamily: theme.bodyFont,
                fontSize: 100 * scale,
                fontWeight: 700,
                color: theme.text,
                lineHeight: 1.35,
                opacity: enter,
                filter: `blur(${(1 - enter) * 10}px)`,
              }}
            >
              {scene.title}
            </div>
            <Divider theme={theme} scale={scale} delay={10} />
            {scene.subtitle ? (
              <div
                style={{
                  fontFamily: theme.bodyFont,
                  fontSize: 40 * scale,
                  color: theme.muted,
                  lineHeight: 1.6,
                  maxWidth: 760 * scale,
                  margin: '0 auto',
                  opacity: enter,
                }}
              >
                {scene.subtitle}
              </div>
            ) : null}
          </>
        );
      case 'feature':
      case 'bullets':
        return (
          <div style={{maxWidth: 820 * scale, width: '100%', textAlign: 'center'}}>
            <div
              style={{
                fontFamily: theme.displayFont,
                fontSize: 70 * scale,
                fontWeight: 700,
                color: theme.text,
                opacity: enter,
                lineHeight: 1.4,
              }}
            >
              {scene.title}
            </div>
            <Divider theme={theme} scale={scale} delay={8} />
            <div style={{display: 'flex', flexDirection: 'column', gap: 30 * scale}}>
              {scene.items.map((item, index) => (
                <CinematicRow key={`${item}-${index}`} text={item} index={index} theme={theme} scale={scale} />
              ))}
            </div>
          </div>
        );
      case 'stat':
        return (
          <div style={{textAlign: 'center'}}>
            <div
              style={{
                fontFamily: theme.displayFont,
                fontSize: 230 * scale,
                fontWeight: 700,
                color: theme.text,
                lineHeight: 1,
                opacity: enter,
                textShadow: `0 0 ${80 * scale}px ${theme.glowA}`,
              }}
            >
              {scene.bigNumber || scene.title}
            </div>
            <Divider theme={theme} scale={scale} delay={8} />
            <div style={{fontFamily: theme.bodyFont, fontSize: 44 * scale, color: theme.muted, lineHeight: 1.6}}>
              {scene.bigNumber ? scene.title : scene.subtitle}
            </div>
          </div>
        );
      case 'cta':
        return (
          <div style={{textAlign: 'center'}}>
            <div
              style={{
                fontFamily: theme.displayFont,
                fontSize: 88 * scale,
                fontWeight: 700,
                color: theme.text,
                opacity: enter,
                lineHeight: 1.4,
              }}
            >
              {scene.title}
            </div>
            <Divider theme={theme} scale={scale} delay={10} />
            <div
              style={{
                display: 'inline-block',
                padding: `${20 * scale}px ${54 * scale}px`,
                borderRadius: 999,
                border: `1px solid ${theme.accent}`,
                color: theme.accent,
                fontFamily: theme.bodyFont,
                fontSize: 40 * scale,
                fontWeight: 500,
                opacity: enter,
              }}
            >
              {scene.subtitle || 'تابعنا'}
            </div>
          </div>
        );
    }
  };

  return (
    <AbsoluteFill style={{backgroundColor: theme.bg, direction: 'rtl'}}>
      <AbsoluteFill style={{transform: `scale(${zoom})`}}>
        <Background theme={theme} />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          padding: `${200 * scale}px ${90 * scale}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}
      >
        {body()}
      </AbsoluteFill>
      <Letterbox scale={scale} />
    </AbsoluteFill>
  );
};
