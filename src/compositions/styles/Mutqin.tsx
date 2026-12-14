import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import type {Scene} from '../../schema/project';
import type {SceneProps} from './types';
import {useEnter, useProgress, useScale} from '../anim';

/**
 * The six Mutqin styles as scene templates for the wizard flow.
 *
 * The design layer (palette, type, frame treatment) lives here; every word and
 * number comes from the Scene object, so the same template carries any topic.
 */

export type MutqinTokens = {
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  accent2: string;
  font: string;
  radius: number;
  cardBg: string;
  cardBorder: string;
  /** شكل الإطار: بطاقة، ورقة، تايبو، خريطة، زجاج، اسكتش. */
  variant: 'bento' | 'paper' | 'typo' | 'map' | 'glass' | 'doodle';
};

const Frame: React.FC<{tokens: MutqinTokens; children: React.ReactNode}> = ({tokens, children}) => {
  const frame = useCurrentFrame();
  const drift = useProgress();
  return (
    <AbsoluteFill style={{backgroundColor: tokens.bg.split('|')[0], direction: 'rtl'}}>
      {tokens.variant === 'bento' ? (
        <AbsoluteFill style={{background: 'linear-gradient(160deg, #E8EFEB 0%, #DCE7E2 100%)'}} />
      ) : null}
      {tokens.variant === 'paper' ? (
        <AbsoluteFill
          style={{
            background: 'radial-gradient(circle at 18% 12%, #FBF2DC 0%, #EEDFC2 46%, #E3D0AC 100%)',
          }}
        />
      ) : null}
      {tokens.variant === 'typo' ? (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 76% 24%, ${tokens.accent}22, transparent 55%), #381525`,
          }}
        />
      ) : null}
      {tokens.variant === 'map' ? (
        <AbsoluteFill style={{background: '#F2ECDD'}} />
      ) : null}
      {tokens.variant === 'glass' ? (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 30%, ${tokens.accent}22, transparent 60%), linear-gradient(180deg, #211E3C 0%, #141226 100%)`,
          }}
        />
      ) : null}
      {tokens.variant === 'doodle' ? (
        <AbsoluteFill
          style={{
            backgroundImage: `radial-gradient(rgba(32,57,90,0.16) 1.6px, transparent 1.7px)`,
            backgroundSize: '30px 30px',
          }}
        />
      ) : null}
      <AbsoluteFill style={{transform: `translateY(${-drift * 8}px)`}}>{children}</AbsoluteFill>
      {tokens.variant === 'map' ? (
        <AbsoluteFill
          style={{
            background:
              'radial-gradient(circle at 62% 42%, rgba(27,48,46,0.05), transparent 60%)',
            opacity: 0.8,
          }}
        />
      ) : null}
      {tokens.variant === 'glass' ? <AbsoluteFill style={{opacity: 0.5 + Math.sin(frame / 40) * 0.05}} /> : null}
    </AbsoluteFill>
  );
};

const MutqinItem: React.FC<{tokens: MutqinTokens; text: string; index: number; scale: number}> = ({
  tokens,
  text,
  index,
  scale,
}) => {
  const enter = useEnter(12 + index * 5, 190, 0.7);
  const boxed = tokens.variant === 'bento' || tokens.variant === 'paper';
  return (
    <div
      style={{
        fontFamily: tokens.font,
        fontSize: 42 * scale,
        fontWeight: 500,
        color: tokens.ink,
        background: boxed ? tokens.cardBg : 'transparent',
        border: boxed ? `1px solid ${tokens.cardBorder}` : 'none',
        borderRadius: tokens.radius * scale,
        padding: boxed ? `${18 * scale}px ${28 * scale}px` : 0,
        opacity: enter,
      }}
    >
      {text}
    </div>
  );
};

const SceneBody: React.FC<{tokens: MutqinTokens; scene: Scene; scale: number}> = ({tokens, scene, scale}) => {
  const enter = useEnter(0, 200, 0.7);
  const enter2 = useEnter(8, 200, 0.7);
  const isTypo = tokens.variant === 'typo';
  const titleSize = isTypo ? 150 : tokens.variant === 'doodle' ? 86 : 92;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        padding: `${120 * scale}px ${70 * scale}px`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: tokens.variant === 'bento' || tokens.variant === 'paper' ? 'stretch' : 'center',
        gap: 30 * scale,
        direction: 'rtl',
      }}
    >
      {scene.imageUrl ? (
        <div
          style={{
            height: '46%',
            borderRadius: tokens.radius * scale,
            backgroundImage: `url(${scene.imageUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            opacity: enter,
          }}
        />
      ) : null}
      <div
        style={{
          fontFamily: tokens.font,
          fontSize: titleSize * scale,
          fontWeight: 700,
          color: tokens.ink,
          lineHeight: 1.15,
          opacity: enter,
          transform: `translateY(${(1 - enter) * 40 * scale}px)`,
          textAlign: tokens.variant === 'bento' || tokens.variant === 'paper' ? 'right' : 'center',
          textShadow: tokens.variant === 'glass' ? '0 8px 40px rgba(0,0,0,0.5)' : 'none',
        }}
      >
        {scene.title}
      </div>
      {scene.subtitle ? (
        <div
          style={{
            fontFamily: tokens.font,
            fontSize: 46 * scale,
            fontWeight: 500,
            color: tokens.muted,
            opacity: enter2,
            lineHeight: 1.5,
            textAlign: tokens.variant === 'bento' || tokens.variant === 'paper' ? 'right' : 'center',
          }}
        >
          {scene.subtitle}
        </div>
      ) : null}
      {scene.bigNumber ? (
        <div
          style={{
            fontFamily: tokens.font,
            fontSize: 240 * scale,
            fontWeight: 700,
            color: tokens.accent,
            lineHeight: 1,
            textAlign: 'center',
            opacity: enter2,
          }}
        >
          {scene.bigNumber}
        </div>
      ) : null}
      {scene.items.length > 0 ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 20 * scale,
            marginTop: 12 * scale,
            alignItems: tokens.variant === 'bento' || tokens.variant === 'paper' ? 'stretch' : 'center',
          }}
        >
          {scene.items.map((item, index) => (
            <MutqinItem key={`${item}-${index}`} tokens={tokens} text={item} index={index} scale={scale} />
          ))}
        </div>
      ) : null}
    </div>
  );
};

const makeMutqinScene = (tokens: MutqinTokens): React.FC<SceneProps> => {
  const Component: React.FC<SceneProps> = ({scene}) => {
    const scale = useScale();
    return (
      <Frame tokens={tokens}>
        <SceneBody tokens={tokens} scene={scene} scale={scale} />
      </Frame>
    );
  };
  return Component;
};

export const BENTO_TOKENS: MutqinTokens = {
  bg: '#E8EFEB|',
  ink: '#132D2B',
  muted: 'rgba(19,45,43,0.62)',
  accent: '#006B57',
  accent2: '#006B57',
  font: "'IBM Plex Sans Arabic', sans-serif",
  radius: 28,
  cardBg: '#FAFCF9',
  cardBorder: 'rgba(19,45,43,0.14)',
  variant: 'bento',
};

export const PAPER_TOKENS: MutqinTokens = {
  bg: '#EEDFC2|',
  ink: '#172F42',
  muted: 'rgba(23,47,66,0.62)',
  accent: '#C34F41',
  accent2: '#C34F41',
  font: "'IBM Plex Sans Arabic', sans-serif",
  radius: 4,
  cardBg: '#FCF7EA',
  cardBorder: 'rgba(23,47,66,0.14)',
  variant: 'paper',
};

export const TYPO_TOKENS: MutqinTokens = {
  bg: '#381525|',
  ink: '#FFF1D9',
  muted: 'rgba(255,241,217,0.62)',
  accent: '#FF9351',
  accent2: '#FF9351',
  font: "'IBM Plex Sans Arabic', sans-serif",
  radius: 6,
  cardBg: 'transparent',
  cardBorder: 'transparent',
  variant: 'typo',
};

export const MAP_TOKENS: MutqinTokens = {
  bg: '#F2ECDD|',
  ink: '#1B302E',
  muted: 'rgba(27,48,46,0.62)',
  accent: '#AD462F',
  accent2: '#AD462F',
  font: "'IBM Plex Sans Arabic', sans-serif",
  radius: 6,
  cardBg: 'rgba(242,236,221,0.9)',
  cardBorder: 'rgba(27,48,46,0.18)',
  variant: 'map',
};

export const GLASS_TOKENS: MutqinTokens = {
  bg: '#19172D|',
  ink: '#FFF6EC',
  muted: 'rgba(255,246,236,0.66)',
  accent: '#94E5EB',
  accent2: '#FC977D',
  font: "'IBM Plex Sans Arabic', sans-serif",
  radius: 18,
  cardBg: 'rgba(148,229,235,0.08)',
  cardBorder: 'rgba(148,229,235,0.24)',
  variant: 'glass',
};

export const DOODLE_TOKENS: MutqinTokens = {
  bg: '#FAF7ED|',
  ink: '#20395A',
  muted: 'rgba(32,57,90,0.55)',
  accent: '#A73B36',
  accent2: '#FFD263',
  font: "'IBM Plex Sans Arabic', sans-serif",
  radius: 14,
  cardBg: 'rgba(250,247,237,0.9)',
  cardBorder: 'rgba(32,57,90,0.3)',
  variant: 'doodle',
};

export const BentoScene = makeMutqinScene(BENTO_TOKENS);
export const PaperScene = makeMutqinScene(PAPER_TOKENS);
export const TypoScene = makeMutqinScene(TYPO_TOKENS);
export const MapScene = makeMutqinScene(MAP_TOKENS);
export const GlassScene = makeMutqinScene(GLASS_TOKENS);
export const DoodleScene = makeMutqinScene(DOODLE_TOKENS);
