import React from 'react';
import {AbsoluteFill, Img, useCurrentFrame} from 'remotion';
import {useEnter, useProgress, useScale} from '../anim';
import type {SceneProps} from './types';
import type {Theme} from '../theme';

const Background: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 70) * 40;
  return (
    <AbsoluteFill style={{backgroundColor: theme.bg}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${22 + drift / 20}% 12%, ${theme.glowA}, transparent 52%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${78 - drift / 25}% 88%, ${theme.glowB}, transparent 50%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)',
          backgroundSize: '90px 90px',
          maskImage: 'radial-gradient(circle at 50% 40%, black, transparent 78%)',
          WebkitMaskImage: 'radial-gradient(circle at 50% 40%, black, transparent 78%)',
        }}
      />
    </AbsoluteFill>
  );
};

const Card: React.FC<{theme: Theme; scale: number; children: React.ReactNode}> = ({theme, scale, children}) => {
  const progress = useEnter(0, 200, 0.65);
  return (
    <div
      style={{
        width: '100%',
        maxWidth: 880 * scale,
        borderRadius: 56 * scale,
        border: `2px solid ${theme.cardBorder}`,
        background: theme.cardBg,
        boxShadow: `0 ${40 * scale}px ${120 * scale}px rgba(0,0,0,0.45)`,
        padding: `${70 * scale}px ${64 * scale}px`,
        opacity: progress,
        transform: `translateY(${(1 - progress) * 50 * scale}px)`,
        overflow: 'hidden',
        position: 'relative',
        textAlign: 'right',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          left: 0,
          height: 8 * scale,
          background: `linear-gradient(90deg, ${theme.accent}, ${theme.accent2})`,
        }}
      />
      {children}
    </div>
  );
};

const Heading: React.FC<{text: string; theme: Theme; scale: number; size?: number}> = ({text, theme, scale, size = 86}) => (
  <div
    style={{
      fontFamily: theme.displayFont,
      fontSize: size * scale,
      fontWeight: 900,
      color: theme.text,
      lineHeight: 1.28,
    }}
  >
    {text}
  </div>
);

const Row: React.FC<{text: string; index: number; theme: Theme; scale: number}> = ({text, index, theme, scale}) => {
  const progress = useEnter(10 + index * 6, 190, 0.7);
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 22 * scale,
        padding: `${22 * scale}px ${24 * scale}px`,
        borderRadius: 26 * scale,
        background: 'rgba(255,255,255,0.04)',
        border: '1px solid rgba(255,255,255,0.07)',
        opacity: progress,
        transform: `translateY(${(1 - progress) * 24 * scale}px)`,
      }}
    >
      <div
        style={{
          width: 46 * scale,
          height: 46 * scale,
          borderRadius: 14 * scale,
          background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`,
          color: '#04121a',
          fontFamily: theme.displayFont,
          fontSize: 26 * scale,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {index + 1}
      </div>
      <div style={{fontFamily: theme.bodyFont, fontSize: 40 * scale, fontWeight: 500, color: theme.text, lineHeight: 1.4}}>
        {text}
      </div>
    </div>
  );
};

export const ModernScene: React.FC<SceneProps> = ({scene, theme}) => {
  const scale = useScale();
  const drift = useProgress();
  const enter = useEnter(6, 200, 0.7);

  if (scene.type === 'image') {
    const zoom = 1.02 + drift * 0.06;
    return (
      <AbsoluteFill style={{backgroundColor: theme.bg, direction: 'rtl'}}>
        <Background theme={theme} />
        <AbsoluteFill style={{padding: `${110 * scale}px ${54 * scale}px`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <div
            style={{
              width: '100%',
              borderRadius: 48 * scale,
              overflow: 'hidden',
              border: `2px solid ${theme.cardBorder}`,
              boxShadow: `0 ${36 * scale}px ${110 * scale}px rgba(0,0,0,0.55)`,
              opacity: enter,
              transform: `translateY(${(1 - enter) * 40 * scale}px)`,
              background: '#000',
            }}
          >
            {scene.imageUrl ? (
              <Img src={scene.imageUrl} style={{width: '100%', height: 980 * scale, objectFit: 'cover', transform: `scale(${zoom})`}} />
            ) : (
              <div style={{width: '100%', height: 980 * scale, background: 'rgba(255,255,255,0.04)'}} />
            )}
            <div style={{padding: `${40 * scale}px ${44 * scale}px`, background: theme.cardBg}}>
              <div style={{fontFamily: theme.displayFont, fontSize: 56 * scale, fontWeight: 900, color: theme.text}}>{scene.title}</div>
              {scene.subtitle ? (
                <div style={{marginTop: 12 * scale, fontFamily: theme.bodyFont, fontSize: 34 * scale, color: theme.muted}}>{scene.subtitle}</div>
              ) : null}
            </div>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{backgroundColor: theme.bg, direction: 'rtl'}}>
      <Background theme={theme} />
      <AbsoluteFill
        style={{
          padding: `${110 * scale}px ${60 * scale}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Card theme={theme} scale={scale}>
          {scene.type === 'title' ? (
            <div style={{textAlign: 'center'}}>
              <Heading text={scene.title} theme={theme} scale={scale} size={96} />
              <div
                style={{
                  margin: `${34 * scale}px auto 0`,
                  height: 6 * scale,
                  width: 140 * scale,
                  borderRadius: 99,
                  background: `linear-gradient(90deg, ${theme.accent}, ${theme.accent2})`,
                }}
              />
              {scene.subtitle ? (
                <div
                  style={{
                    marginTop: 34 * scale,
                    fontFamily: theme.bodyFont,
                    fontSize: 42 * scale,
                    color: theme.muted,
                    lineHeight: 1.5,
                  }}
                >
                  {scene.subtitle}
                </div>
              ) : null}
            </div>
          ) : null}

          {scene.type === 'feature' || scene.type === 'bullets' ? (
            <div>
              <Heading text={scene.title} theme={theme} scale={scale} size={72} />
              <div style={{display: 'flex', flexDirection: 'column', gap: 18 * scale, marginTop: 40 * scale}}>
                {scene.items.map((item, index) => (
                  <Row key={`${item}-${index}`} text={item} index={index} theme={theme} scale={scale} />
                ))}
              </div>
              {scene.subtitle ? (
                <div style={{marginTop: 32 * scale, fontFamily: theme.bodyFont, fontSize: 34 * scale, color: theme.muted}}>
                  {scene.subtitle}
                </div>
              ) : null}
            </div>
          ) : null}

          {scene.type === 'stat' ? (
            <div style={{textAlign: 'center'}}>
              <div
                style={{
                  fontFamily: theme.displayFont,
                  fontSize: 210 * scale,
                  fontWeight: 900,
                  lineHeight: 1,
                  color: theme.accent,
                  transform: `scale(${0.85 + 0.15 * enter})`,
                  opacity: enter,
                }}
              >
                {scene.bigNumber || scene.title}
              </div>
              <div style={{marginTop: 18 * scale, fontFamily: theme.bodyFont, fontSize: 46 * scale, fontWeight: 700, color: theme.text}}>
                {scene.bigNumber ? scene.title : ''}
              </div>
              {scene.subtitle ? (
                <div style={{marginTop: 20 * scale, fontFamily: theme.bodyFont, fontSize: 36 * scale, color: theme.muted, lineHeight: 1.5}}>
                  {scene.subtitle}
                </div>
              ) : null}
            </div>
          ) : null}

          {scene.type === 'cta' ? (
            <div style={{textAlign: 'center'}}>
              <Heading text={scene.title} theme={theme} scale={scale} size={82} />
              <div
                style={{
                  display: 'inline-block',
                  marginTop: 40 * scale,
                  padding: `${24 * scale}px ${62 * scale}px`,
                  borderRadius: 999,
                  background: `linear-gradient(120deg, ${theme.accent}, ${theme.accent2})`,
                  color: '#04121a',
                  fontFamily: theme.bodyFont,
                  fontSize: 42 * scale,
                  fontWeight: 700,
                  transform: `scale(${0.92 + 0.08 * enter})`,
                  opacity: enter,
                }}
              >
                {scene.subtitle || 'ابدأ دلوقتي'}
              </div>
            </div>
          ) : null}

          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 6 * scale,
              background: `linear-gradient(90deg, ${theme.accent2}, ${theme.accent})`,
              opacity: 0.35 + drift * 0.4,
            }}
          />
        </Card>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
