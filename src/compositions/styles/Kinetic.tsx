import React from 'react';
import {AbsoluteFill, Img, useCurrentFrame} from 'remotion';
import {splitWords, useEnter, useProgress, useScale} from '../anim';
import type {SceneProps} from './types';
import type {Theme} from '../theme';

const Background: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const shift = Math.sin(frame / 45) * 60;
  const shift2 = Math.cos(frame / 60) * 80;
  return (
    <AbsoluteFill style={{backgroundColor: theme.bg}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${32 + shift / 12}% 22%, ${theme.glowA}, transparent 58%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${70 + shift2 / 14}% 78%, ${theme.glowB}, transparent 55%)`,
        }}
      />
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          style={{
            position: 'absolute',
            top: -400,
            left: `${18 + index * 30}%`,
            width: 3,
            height: '160%',
            background: `linear-gradient(180deg, transparent, ${theme.accent}55, transparent)`,
            transform: `rotate(18deg) translateX(${shift * (index + 1)}px)`,
          }}
        />
      ))}
    </AbsoluteFill>
  );
};

const Word: React.FC<{text: string; index: number; scale: number}> = ({text, index, scale}) => {
  const progress = useEnter(index * 4, 190, 0.55);
  return (
    <span
      style={{
        display: 'inline-block',
        opacity: progress,
        transform: `translateY(${(1 - progress) * 70 * scale}px) scale(${0.88 + 0.12 * progress})`,
      }}
    >
      {text}
    </span>
  );
};

const Underline: React.FC<{theme: Theme; delay: number; width: number}> = ({theme, delay, width}) => {
  const progress = useEnter(delay, 160, 0.7);
  return (
    <div
      style={{
        height: 10,
        width: width * progress,
        borderRadius: 8,
        background: `linear-gradient(90deg, ${theme.accent}, ${theme.accent2})`,
        marginTop: 34,
      }}
    />
  );
};

const Title: React.FC<{text: string; theme: Theme; scale: number}> = ({text, theme, scale}) => {
  const words = splitWords(text);
  const characters = words.join('').length;
  const size = characters > 26 ? 84 : characters > 18 ? 100 : characters > 12 ? 116 : 132;
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: `${20 * scale}px`,
        fontFamily: theme.displayFont,
        fontWeight: 900,
        fontSize: size * scale,
        lineHeight: 1.18,
        color: theme.text,
        textAlign: 'center',
      }}
    >
      {words.map((word, index) => (
        <Word key={`${word}-${index}`} text={word} index={index} scale={scale} />
      ))}
    </div>
  );
};

const Subtitle: React.FC<{text: string; theme: Theme; scale: number; delay: number}> = ({text, theme, scale, delay}) => {
  const progress = useEnter(delay, 200, 0.6);
  if (!text) return null;
  return (
    <div
      style={{
        marginTop: 40 * scale,
        fontFamily: theme.bodyFont,
        fontSize: 46 * scale,
        fontWeight: 500,
        color: theme.muted,
        textAlign: 'center',
        opacity: progress,
        transform: `translateY(${(1 - progress) * 26 * scale}px)`,
        maxWidth: 820 * scale,
        lineHeight: 1.5,
      }}
    >
      {text}
    </div>
  );
};

const ItemRow: React.FC<{text: string; index: number; theme: Theme; scale: number}> = ({text, index, theme, scale}) => {
  const progress = useEnter(8 + index * 7, 190, 0.7);
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 24 * scale,
        opacity: progress,
        transform: `translateX(${(1 - progress) * 60 * scale}px)`,
      }}
    >
      <div
        style={{
          fontFamily: theme.displayFont,
          fontSize: 34 * scale,
          fontWeight: 700,
          color: theme.bg,
          background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`,
          width: 62 * scale,
          height: 62 * scale,
          borderRadius: 18 * scale,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {String(index + 1).padStart(2, '0')}
      </div>
      <div
        style={{
          fontFamily: theme.bodyFont,
          fontSize: 44 * scale,
          fontWeight: 500,
          color: theme.text,
          lineHeight: 1.4,
        }}
      >
        {text}
      </div>
    </div>
  );
};

export const KineticScene: React.FC<SceneProps> = ({scene, theme}) => {
  const scale = useScale();
  const drift = useProgress();
  const enter = useEnter(0, 200, 0.7);
  const numberProgress = useEnter(2, 170, 0.5);

  if (scene.type === 'image') {
    const zoom = 1.06 + drift * 0.08;
    return (
      <AbsoluteFill style={{backgroundColor: '#000', direction: 'rtl'}}>
        {scene.imageUrl ? (
          <Img
            src={scene.imageUrl}
            style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})`}}
          />
        ) : null}
        <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.15) 45%, rgba(0,0,0,0.9) 100%)'}} />
        <div
          style={{
            position: 'absolute',
            insetInline: 70 * scale,
            bottom: 200 * scale,
            textAlign: 'right',
            opacity: enter,
            transform: `translateY(${(1 - enter) * 40 * scale}px)`,
          }}
        >
          <div
            style={{
              fontFamily: theme.displayFont,
              fontSize: 74 * scale,
              fontWeight: 900,
              color: '#ffffff',
              lineHeight: 1.35,
              textShadow: '0 6px 30px rgba(0,0,0,0.6)',
            }}
          >
            {scene.title}
          </div>
          {scene.subtitle ? (
            <div style={{marginTop: 18 * scale, fontFamily: theme.bodyFont, fontSize: 40 * scale, color: 'rgba(255,255,255,0.82)'}}>
              {scene.subtitle}
            </div>
          ) : null}
          <div
            style={{
              marginTop: 24 * scale,
              height: 8 * scale,
              width: 160 * scale * enter,
              borderRadius: 8,
              background: `linear-gradient(90deg, ${theme.accent}, ${theme.accent2})`,
            }}
          />
        </div>
      </AbsoluteFill>
    );
  }

  const content = () => {
    switch (scene.type) {
      case 'title':
        return (
          <>
            <Title text={scene.title} theme={theme} scale={scale} />
            <Underline theme={theme} delay={8} width={220 * scale} />
            <Subtitle text={scene.subtitle} theme={theme} scale={scale} delay={14} />
          </>
        );
      case 'feature':
      case 'bullets':
        return (
          <div style={{width: '100%', maxWidth: 860 * scale, textAlign: 'right'}}>
            <div
              style={{
                fontFamily: theme.displayFont,
                fontSize: 78 * scale,
                fontWeight: 900,
                color: theme.text,
                marginBottom: 50 * scale,
                opacity: enter,
              }}
            >
              {scene.title}
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 34 * scale}}>
              {scene.items.map((item, index) => (
                <ItemRow key={`${item}-${index}`} text={item} index={index} theme={theme} scale={scale} />
              ))}
            </div>
            {scene.subtitle ? <Subtitle text={scene.subtitle} theme={theme} scale={scale} delay={20} /> : null}
          </div>
        );
      case 'stat':
        return (
          <div style={{textAlign: 'center'}}>
            <div
              style={{
                fontFamily: theme.displayFont,
                fontSize: 260 * scale,
                fontWeight: 900,
                lineHeight: 1,
                background: `linear-gradient(120deg, ${theme.accent}, ${theme.accent2})`,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                transform: `scale(${0.7 + 0.3 * numberProgress})`,
                opacity: numberProgress,
              }}
            >
              {scene.bigNumber || scene.title}
            </div>
            <div
              style={{
                marginTop: 26 * scale,
                fontFamily: theme.bodyFont,
                fontSize: 52 * scale,
                fontWeight: 700,
                color: theme.text,
                opacity: enter,
              }}
            >
              {scene.bigNumber ? scene.title : ''}
            </div>
            <Subtitle text={scene.subtitle} theme={theme} scale={scale} delay={14} />
          </div>
        );
      case 'cta': {
        const pulse = 1 + Math.sin(drift * Math.PI * 2) * 0.02;
        return (
          <div style={{textAlign: 'center', transform: `scale(${pulse})`}}>
            <div
              style={{
                fontFamily: theme.displayFont,
                fontSize: 96 * scale,
                fontWeight: 900,
                color: theme.text,
                opacity: enter,
              }}
            >
              {scene.title}
            </div>
            <div
              style={{
                marginTop: 40 * scale,
                padding: `${22 * scale}px ${64 * scale}px`,
                borderRadius: 999,
                background: `linear-gradient(120deg, ${theme.accent}, ${theme.accent2})`,
                color: theme.bg,
                fontFamily: theme.bodyFont,
                fontSize: 44 * scale,
                fontWeight: 700,
                display: 'inline-block',
                opacity: enter,
              }}
            >
              {scene.subtitle || 'ابدأ دلوقتي'}
            </div>
          </div>
        );
      }
    }
  };

  return (
    <AbsoluteFill style={{backgroundColor: theme.bg, direction: 'rtl'}}>
      <Background theme={theme} />
      <AbsoluteFill
        style={{
          padding: `${120 * scale}px ${70 * scale}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}
      >
        {content()}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
