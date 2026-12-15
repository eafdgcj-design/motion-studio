import React from 'react';
import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Scene, SceneType} from '../../schema/project';
import type {Skin} from './skins';
import {DoodleMark, GlowOrb, KineticLines, MapPin, PulseRing, Tape, TopoGrid, surfaceStyle} from './styleChrome';

/**
 * محرك المشاهد المتنوعة: كل نوع مشهد ليه تصميم وحركة مختلفة، جوّه جلد النمط
 * اللي المستخدم اختاره (نفس ألوانه وخطوطه). مفيش عنصر متحرك بيغطي النص:
 * هوامش ٦٪ واتجاه RTL، والحركة كلها في محور رأسي/شفافية.
 */

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const OUT = Easing.bezier(0.16, 0.84, 0.24, 1);

const chars = (text: string): number => [...text].length;

/** أيقونة هندسية بسيطة لكل نوع مشهد — بتغني الفراغ لما مفيش صورة. */
export const SceneIcon: React.FC<{type: SceneType; color: string; accent: string; size: number}> = ({
  type,
  color,
  accent,
  size,
}) => {
  const stroke = Math.max(2, size * 0.055);
  const common = {fill: 'none', stroke: color, strokeWidth: stroke, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" style={{display: 'block'}}>
      {type === 'title' ? (
        <>
          <path d="M32 8 L37 27 L56 32 L37 37 L32 56 L27 37 L8 32 L27 27 Z" {...common} />
          <circle cx="32" cy="32" r="4" fill={accent} />
        </>
      ) : null}
      {type === 'feature' ? (
        <>
          <rect x="8" y="12" width="30" height="40" rx="5" {...common} />
          <rect x="26" y="20" width="30" height="32" rx="5" fill={accent} opacity="0.18" stroke={accent} strokeWidth={stroke} />
          <path d="M20 22 h6 M20 32 h6 M20 42 h6" {...common} />
        </>
      ) : null}
      {type === 'bullets' ? (
        <>
          <rect x="8" y="8" width="22" height="22" rx="5" {...common} />
          <rect x="34" y="8" width="22" height="22" rx="5" fill={accent} opacity="0.2" stroke={accent} strokeWidth={stroke} />
          <rect x="8" y="34" width="22" height="22" rx="5" fill={accent} opacity="0.2" stroke={accent} strokeWidth={stroke} />
          <rect x="34" y="34" width="22" height="22" rx="5" {...common} />
        </>
      ) : null}
      {type === 'stat' ? (
        <>
          <path d="M10 52 h44" {...common} />
          <path d="M18 52 V34 M32 52 V20 M46 52 V28" stroke={accent} strokeWidth={stroke * 1.8} strokeLinecap="round" />
        </>
      ) : null}
      {type === 'cta' ? (
        <>
          <rect x="8" y="18" width="48" height="28" rx="14" {...common} />
          <path d="M24 32 h16 M34 26 l6 6 -6 6" stroke={accent} strokeWidth={stroke * 1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      ) : null}
      {type === 'image' ? (
        <>
          <rect x="8" y="12" width="48" height="40" rx="6" {...common} />
          <circle cx="23" cy="26" r="4" fill={accent} />
          <path d="M12 46 L26 34 L36 42 L46 30 L52 46" {...common} />
        </>
      ) : null}
    </svg>
  );
};

const Backdrop: React.FC<{skin: Skin; accentGlow: number; frame?: number; fps?: number; s?: number}> = ({
  skin,
  accentGlow,
  frame = 0,
  fps = 30,
  s = 1,
}) => (
  <AbsoluteFill>
    <AbsoluteFill style={{backgroundColor: skin.bg}} />
    {skin.texture === 'grid' ? (
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${skin.border} 1px, transparent 1px), linear-gradient(90deg, ${skin.border} 1px, transparent 1px)`,
          backgroundSize: '90px 90px',
          opacity: 0.5,
        }}
      />
    ) : null}
    {skin.texture === 'paper' ? (
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 16% 10%, #FBF2DC 0%, #EEDFC2 46%, #E3D0AC 100%)',
        }}
      />
    ) : null}
    {skin.texture === 'dots' ? (
      <AbsoluteFill
        style={{
          backgroundImage: 'radial-gradient(rgba(32,57,90,0.16) 1.6px, transparent 1.7px)',
          backgroundSize: '30px 30px',
        }}
      />
    ) : null}
    {skin.texture === 'map' ? (
      <AbsoluteFill style={{background: 'radial-gradient(circle at 70% 30%, #E4E9D9 0%, #F2ECDD 60%)'}} />
    ) : null}
    {skin.texture === 'glass' ? (
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 22%, ${skin.accent}26, transparent 60%), linear-gradient(180deg, #221F3C 0%, #141226 100%)`,
        }}
      />
    ) : null}
    {skin.texture === 'type' ? (
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 76% 24%, ${skin.accent}22, transparent 55%), #381525`,
        }}
      />
    ) : null}
    {accentGlow > 0 ? (
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 55%, ${skin.accent}${accentGlow > 0.5 ? '33' : '22'}, transparent 62%)`,
          opacity: accentGlow,
        }}
      />
    ) : null}
    {/* طبقة النمط: كل نمط بيحط مادته على كل مشهد، حتى feature/stat/cta. */}
    {skin.layout === 'glass' ? <GlowOrb skin={skin} s={s} frame={frame} fps={fps} /> : null}
    {skin.layout === 'map' ? <TopoGrid skin={skin} s={s} /> : null}
    {skin.layout === 'kinetic' ? <KineticLines skin={skin} s={s} frame={frame} /> : null}
    {skin.layout === 'paper' ? (
      <AbsoluteFill style={{pointerEvents: 'none'}}>
        <div
          style={{
            position: 'absolute',
            top: 26 * s,
            left: 40 * s,
            width: 190 * s,
            height: 46 * s,
            background: 'rgba(255,255,255,0.5)',
            transform: 'rotate(-7deg)',
            boxShadow: `0 ${4 * s}px ${10 * s}px rgba(23,47,66,0.12)`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 34 * s,
            right: 52 * s,
            width: 150 * s,
            height: 40 * s,
            background: 'rgba(255,255,255,0.42)',
            transform: 'rotate(6deg)',
            boxShadow: `0 ${4 * s}px ${10 * s}px rgba(23,47,66,0.1)`,
          }}
        />
      </AbsoluteFill>
    ) : null}
    {skin.layout === 'doodle' ? (
      <AbsoluteFill style={{pointerEvents: 'none', opacity: 0.5}}>
        <DoodleMark kind="underline" color={skin.accent2} s={s} width={260} height={70} style={{top: 60 * s, right: 40 * s}} />
        <DoodleMark kind="arrow" color={skin.accent} s={s} width={220} height={120} style={{bottom: 70 * s, left: 40 * s, opacity: 0.7}} />
      </AbsoluteFill>
    ) : null}
  </AbsoluteFill>
);

type SceneBodyProps = {scene: Scene; skin: Skin; s: number; frame: number; fps: number; frames: number};
/** أكبر حجم خط يملأ العرض بعدد أسطر محدد — عشان الكتلة تاخد الكادر مش تتمركز في النص. */
const fillSize = (text: string, maxFont: number, maxWidth: number, maxLines: number): number => {
  const n = Math.max(1, chars(text));
  const perLine = Math.ceil(n / Math.max(1, maxLines));
  return Math.max(26, Math.min(maxFont, maxWidth / (0.62 * perLine)));
};

const TitleScene: React.FC<SceneBodyProps> = ({scene, skin, s, frame, fps}) => {
  const enter = spring({frame, fps, config: {damping: 18, mass: 0.7}});
  const lines = Math.min(4, Math.max(2, Math.ceil(chars(scene.title) / 6)));
  const layout = skin.layout;
  const size = fillSize(scene.title, (layout === 'kinetic' ? 250 : 240) * s, 0.92 * 1080 * s, lines);
  const barGrow = interpolate(frame, [6, 26], [0, 1], {...CLAMP, easing: OUT});
  const pulse = interpolate(frame, [22, 26, 32], [1, 1.06, 1], CLAMP);

  const headline = (
    <div
      style={{
        fontFamily: skin.font,
        fontSize: size,
        fontWeight: layout === 'kinetic' ? 900 : 700,
        lineHeight: 1.3,
        paddingTop: 10 * s,
        color: skin.ink,
        letterSpacing: '-0.02em',
        transform: `scale(${pulse})`,
        opacity: enter,
        position: 'relative',
      }}
    >
      {scene.title}
      {layout === 'doodle' ? (
        <DoodleMark
          kind="circle"
          color={skin.accent}
          s={s}
          width={640}
          height={230}
          style={{left: '50%', top: '50%', transform: 'translate(-50%, -50%)', opacity: 0.75, zIndex: -1}}
        />
      ) : null}
      {layout === 'kinetic' ? (
        <div style={{position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)'}}>
          <PulseRing color={skin.accent} s={s} frame={frame} fps={fps} size={560} />
        </div>
      ) : null}
    </div>
  );

  const subtitle = (
    <div
      style={{
        fontFamily: skin.font,
        fontSize: 54 * s,
        fontWeight: 500,
        color: skin.muted,
        opacity: interpolate(frame, [14, 30], [0, 1], CLAMP),
        maxWidth: '92%',
        position: 'relative',
      }}
    >
      {scene.subtitle || ''}
      {layout === 'doodle' ? (
        <DoodleMark
          kind="underline"
          color={skin.accent}
          s={s}
          width={320}
          height={60}
          style={{left: '50%', bottom: -34 * s, transform: 'translateX(-50%)'}}
        />
      ) : null}
    </div>
  );

  const frameStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '6%',
    direction: 'rtl',
    textAlign: 'center',
  };

  // kinetic: مفيش أيقونة ولا صندوق — نص ضخم وخطوط هندسية ونبضة تأكيد.
  if (layout === 'kinetic') {
    return (
      <div style={frameStyle}>
        <KineticLines skin={skin} s={s} frame={frame} />
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 * s, width: '100%'}}>
          {headline}
          <div style={{height: 10 * s, width: `${barGrow * 64}%`, background: skin.accent, borderRadius: 999}} />
          {subtitle}
        </div>
      </div>
    );
  }

  // bento: شبكة غير متماثلة — بلوك عريض للعنوان + بلوك للسطر + مربع لون.
  if (layout === 'bento') {
    return (
      <div style={{...frameStyle, justifyContent: 'center'}}>
        <div style={{display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 20 * s, width: '100%', alignContent: 'center'}}>
          <div
            style={{
              gridColumn: '1 / -1',
              background: skin.surface,
              borderRadius: skin.radius * s,
              border: `${1.5 * s}px solid ${skin.border}`,
              padding: `${40 * s}px ${34 * s}px`,
              boxShadow: `0 ${14 * s}px ${30 * s}px rgba(19,45,43,0.12)`,
            }}
          >
            {headline}
          </div>
          <div
            style={{
              background: skin.surface,
              borderRadius: skin.radius * s,
              border: `${1.5 * s}px solid ${skin.border}`,
              padding: `${30 * s}px ${28 * s}px`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {subtitle}
          </div>
          <div
            style={{
              background: skin.accent,
              borderRadius: skin.radius * s,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: skin.onAccent,
              fontFamily: skin.font,
              fontSize: 74 * s,
              fontWeight: 800,
              opacity: enter,
            }}
          >
            {scene.bigNumber || '٠١'}
          </div>
        </div>
      </div>
    );
  }

  // paper: ورقة ممزقة بشريط لاصق.
  if (layout === 'paper') {
    return (
      <div style={frameStyle}>
        <div
          style={{
            position: 'relative',
            background: skin.surface,
            padding: `${64 * s}px ${54 * s}px`,
            maxWidth: '92%',
            clipPath:
              'polygon(1.2% 2.4%, 14% 0.6%, 36% 2%, 61% 0.3%, 85% 1.8%, 98.8% 0.4%, 99.4% 24%, 98.4% 52%, 99.6% 78%, 98.6% 98.4%, 74% 99.2%, 48% 98%, 24% 99.6%, 6% 98.2%, 1% 99%, 0.4% 70%, 1.8% 44%, 0.2% 22%)',
            transform: 'rotate(-1.1deg)',
            boxShadow: `0 ${24 * s}px ${48 * s}px rgba(23,47,66,0.22)`,
          }}
        >
          <Tape skin={skin} s={s} />
          <Tape skin={skin} s={s} flip />
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 * s}}>
            {headline}
            <div style={{height: 8 * s, width: `${barGrow * 60}%`, background: skin.accent, borderRadius: 999}} />
            {subtitle}
          </div>
        </div>
      </div>
    );
  }

  // glass: هالة متحركة + لوح زجاجي.
  if (layout === 'glass') {
    return (
      <div style={frameStyle}>
        <GlowOrb skin={skin} s={s} frame={frame} fps={fps} />
        <div
          style={{
            position: 'relative',
            width: '100%',
            padding: `${56 * s}px ${44 * s}px`,
            borderRadius: (skin.radius + 12) * s,
            background:
              'linear-gradient(150deg, rgba(255,255,255,0.22), rgba(255,255,255,0.07) 55%, rgba(255,255,255,0.16))',
            border: `${2 * s}px solid rgba(255,255,255,0.5)`,
            backdropFilter: `blur(${22 * s}px)`,
            boxShadow: `inset 0 ${2 * s}px ${20 * s}px rgba(255,255,255,0.3), 0 ${20 * s}px ${50 * s}px rgba(0,0,0,0.35)`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 24 * s,
          }}
        >
          {headline}
          <div style={{height: 8 * s, width: `${barGrow * 62}%`, background: skin.accent, borderRadius: 999}} />
          {subtitle}
        </div>
      </div>
    );
  }

  // doodle: ورقة اسكتش بخطوط مرسومة باليد.
  if (layout === 'doodle') {
    return (
      <div style={frameStyle}>
        <div style={{position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30 * s}}>
          {headline}
          <DoodleMark
            kind="arrow"
            color={skin.accent2}
            s={s}
            width={300}
            height={150}
            style={{right: -110 * s, top: '58%', opacity: 0.85}}
          />
          <div style={{height: 6 * s, width: `${barGrow * 56}%`, background: skin.accent, borderRadius: 999}} />
          {subtitle}
        </div>
      </div>
    );
  }

  // map: كنتور + مسار منقط + علامة موقع.
  return (
    <div style={frameStyle}>
      <TopoGrid skin={skin} s={s} />
      <MapPin skin={skin} s={s * 1.6} x={78} y={13} label={scene.subtitle ? '' : 'الموقع'} />
      <div
        style={{
          position: 'relative',
          width: '100%',
          background: skin.surface,
          border: `${2 * s}px solid ${skin.border}`,
          borderTop: `${10 * s}px solid ${skin.accent}`,
          borderRadius: 8 * s,
          padding: `${46 * s}px ${36 * s}px`,
          boxShadow: `0 ${14 * s}px ${30 * s}px rgba(27,48,46,0.16)`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 22 * s,
        }}
      >
        {headline}
        <div style={{height: 6 * s, width: `${barGrow * 58}%`, background: skin.accent2, borderRadius: 999}} />
        {subtitle}
      </div>
    </div>
  );
};

const FeatureScene: React.FC<SceneBodyProps> = ({scene, skin, s, frame, fps}) => {
  const {width, height} = useVideoConfig();
  const vertical = height > width;
  const slide = spring({frame, fps, config: {damping: 20, mass: 0.8}});
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: vertical ? 'column' : 'row-reverse',
        alignItems: 'stretch',
        gap: 34 * s,
        padding: '6%',
        direction: 'rtl',
      }}
    >
      <div
        style={{
          flex: vertical ? '0 0 54%' : '0 0 50%',
          borderRadius: skin.radius * s,
          overflow: 'hidden',
          ...surfaceStyle(skin, s),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `translateY(${(1 - slide) * 30 * s}px)`,
          opacity: slide,
        }}
      >
        {scene.imageUrl ? (
          <img src={scene.imageUrl} alt="" style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        ) : (
          <div style={{position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <div
              style={{
                position: 'absolute',
                width: (vertical ? 640 : 400) * s,
                height: (vertical ? 640 : 400) * s,
                borderRadius: 999,
                background: `${skin.accent}14`,
                border: `${2 * s}px solid ${skin.accent}22`,
              }}
            />
            <SceneIcon type="feature" color={skin.muted} accent={skin.accent} size={(vertical ? 560 : 360) * s} />
          </div>
        )}
      </div>
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 22 * s, minWidth: 0}}>
        <div
          style={{
            fontFamily: skin.font,
            fontSize: fillSize(scene.title, 150 * s, 0.88 * 1080 * s, 3),
            fontWeight: 700,
            lineHeight: 1.14,
            color: skin.ink,
          }}
        >
          {scene.title}
        </div>
        <div style={{height: 7 * s, width: 150 * s, background: skin.accent, borderRadius: 999}} />
        {scene.subtitle ? (
          <div style={{fontFamily: skin.font, fontSize: 46 * s, fontWeight: 500, color: skin.muted, lineHeight: 1.5}}>
            {scene.subtitle}
          </div>
        ) : null}
        {scene.items.slice(0, 3).map((item, index) => (
          <div
            key={`${item}-${index}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16 * s,
              fontFamily: skin.font,
              fontSize: 42 * s,
              fontWeight: 600,
              color: skin.ink,
              opacity: interpolate(frame, [10 + index * 6, 24 + index * 6], [0, 1], CLAMP),
            }}
          >
            <span style={{width: 14 * s, height: 14 * s, borderRadius: 999, background: skin.accent, flexShrink: 0}} />
            {item}
          </div>
        ))}
      </div>
    </div>
  );
};

const BulletsScene: React.FC<SceneBodyProps> = ({scene, skin, s, frame, fps}) => {
  const items = scene.items.slice(0, 4);
  const layout = skin.layout;

  const header = (
    <div style={{display: 'flex', flexDirection: 'column', gap: 16 * s, position: 'relative', zIndex: 2}}>
      <div
        style={{
          fontFamily: skin.font,
          fontSize: fillSize(scene.title, 120 * s, 0.9 * 1080 * s, 2),
          fontWeight: 700,
          color: skin.ink,
          lineHeight: 1.18,
        }}
      >
        {scene.title}
      </div>
      <div style={{height: 7 * s, width: '34%', background: skin.accent, borderRadius: 999}} />
    </div>
  );

  const badge = (index: number, size = 76) => (
    <span
      style={{
        width: size * s,
        height: size * s,
        borderRadius: layout === 'doodle' ? 999 : 16 * s,
        background: layout === 'kinetic' ? 'transparent' : skin.accent,
        color: layout === 'kinetic' ? skin.accent : skin.onAccent,
        border: layout === 'kinetic' ? `${3 * s}px solid ${skin.accent}` : 'none',
        fontFamily: skin.font,
        fontWeight: 800,
        fontSize: size * 0.5 * s,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {index + 1}
    </span>
  );

  const enterFor = (index: number) => spring({frame: frame - 8 - index * 7, fps, config: {damping: 16, mass: 0.6}});

  // ---------- bento: شبكة تملأ الكادر بالكامل (مش أربع صفوف متساوية) ----------
  if (layout === 'bento') {
    return (
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: '6%', gap: 20 * s, direction: 'rtl'}}>
        {header}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: '1.25fr 1fr',
            gridTemplateRows: items.length > 2 ? '1.15fr 0.85fr 1fr' : '1fr',
            gap: 18 * s,
            paddingTop: 6 * s,
          }}
        >
          {items.map((item, index) => {
            const enter = enterFor(index);
            const areas = [
              {gridColumn: '1 / -1', gridRow: '1'},
              {gridColumn: '2', gridRow: '2'},
              {gridColumn: '1', gridRow: '2'},
              {gridColumn: '1 / -1', gridRow: '3'},
            ];
            const area = areas[index] ?? {};
            return (
              <div
                key={`${item}-${index}`}
                style={{
                  ...area,
                  opacity: enter,
                  transform: `translateY(${(1 - enter) * 24 * s}px)`,
                  background: skin.surface,
                  borderRadius: skin.radius * s,
                  border: `${1.5 * s}px solid ${skin.border}`,
                  boxShadow: `0 ${12 * s}px ${26 * s}px rgba(19,45,43,0.12)`,
                  padding: `${30 * s}px ${28 * s}px`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 22 * s,
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    left: -8 * s,
                    bottom: -46 * s,
                    fontFamily: skin.font,
                    fontSize: 210 * s,
                    fontWeight: 800,
                    color: skin.accent,
                    opacity: 0.08,
                    lineHeight: 1,
                  }}
                >
                  {index + 1}
                </span>
                <div style={{display: 'flex', flexDirection: 'column', gap: 12 * s, flex: 1, minWidth: 0}}>
                  <span style={{fontFamily: skin.font, fontSize: 64 * s, fontWeight: 600, color: skin.ink, lineHeight: 1.34}}>
                    {item}
                  </span>
                  <div style={{height: 3 * s, width: '46%', background: skin.accent, opacity: 0.5, borderRadius: 999}} />
                </div>
                <SceneIcon type="bullets" color={skin.muted} accent={skin.accent} size={96 * s} />
                <div style={{position: 'absolute', top: 18 * s, right: 20 * s}}>{badge(index, 56)}</div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------- paper: قصاصات مبعثرة بميل مختلف ----------
  if (layout === 'paper') {
    const tilts = [-2.6, 1.8, -1.4, 2.4];
    const offsets = [0, 34, -18, 26];
    return (
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: '6%', gap: 18 * s, direction: 'rtl'}}>
        {header}
        <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 * s, paddingTop: 8 * s}}>
          {items.map((item, index) => {
            const enter = enterFor(index);
            return (
              <div
                key={`${item}-${index}`}
                style={{
                  alignSelf: index % 2 === 0 ? 'flex-start' : 'flex-end',
                  marginRight: offsets[index % offsets.length] * s,
                  transform: `rotate(${tilts[index % tilts.length]}deg) translateY(${(1 - enter) * 24 * s}px)`,
                  opacity: enter,
                  background: skin.surface,
                  padding: `${34 * s}px ${30 * s}px`,
                  width: '84%',
                  clipPath:
                    'polygon(0.8% 3%, 18% 0.6%, 42% 2.4%, 68% 0.4%, 92% 2%, 99.4% 1%, 99% 26%, 99.6% 55%, 98.8% 80%, 99.4% 99%, 74% 98%, 46% 99.4%, 22% 98%, 2% 99.2%, 0.4% 74%, 1.2% 46%, 0.2% 20%)',
                  boxShadow: `0 ${18 * s}px ${34 * s}px rgba(23,47,66,0.22)`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20 * s,
                  position: 'relative',
                }}
              >
                <Tape skin={skin} s={s} flip={index % 2 === 1} />
                {badge(index, 68)}
                <span style={{fontFamily: skin.font, fontSize: 66 * s, fontWeight: 600, color: skin.ink, lineHeight: 1.35}}>
                  {item}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------- doodle: توزيع حر + دايرة وسهم مرسومين حوالين الأرقام ----------
  if (layout === 'doodle') {
    const spots = [
      {top: '2%', right: '4%'},
      {top: '28%', left: '1%'},
      {top: '54%', right: '7%'},
      {top: '79%', left: '5%'},
    ];
    return (
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: '6%', gap: 12 * s, direction: 'rtl'}}>
        {header}
        <div style={{position: 'relative', flex: 1, marginTop: 18 * s}}>
          {items.map((item, index) => {
            const enter = enterFor(index);
            const spot = spots[index % spots.length];
            return (
              <div
                key={`${item}-${index}`}
                style={{
                  position: 'absolute',
                  ...spot,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 22 * s,
                  maxWidth: '84%',
                  opacity: enter,
                  transform: `translateY(${(1 - enter) * 22 * s}px) rotate(${index % 2 === 0 ? -1 : 1.1}deg)`,
                }}
              >
                <span style={{position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
                  <DoodleMark
                    kind="circle"
                    color={skin.accent}
                    s={s}
                    width={112}
                    height={102}
                    style={{left: '50%', top: '50%', transform: 'translate(-50%, -50%)'}}
                  />
                  <span
                    style={{
                      fontFamily: skin.font,
                      fontSize: 62 * s,
                      fontWeight: 800,
                      color: skin.accent2,
                      width: 80 * s,
                      textAlign: 'center',
                    }}
                  >
                    {index + 1}
                  </span>
                </span>
                <span style={{fontFamily: skin.font, fontSize: 84 * s, fontWeight: 600, color: skin.ink, lineHeight: 1.32, position: 'relative'}}>
                  {item}
                  {index === 2 ? (
                    <DoodleMark
                      kind="underline"
                      color={skin.accent}
                      s={s}
                      width={300}
                      height={50}
                      style={{right: 0, bottom: -30 * s, opacity: 0.9}}
                    />
                  ) : null}
                  {index === 0 ? (
                    <DoodleMark
                      kind="arrow"
                      color={skin.accent2}
                      s={s}
                      width={96}
                      height={72}
                      style={{left: 34 * s, top: -46 * s, opacity: 0.85}}
                    />
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------- map: العناصر ماشية على مسار منقط بدبوس عند كل نقطة ----------
  if (layout === 'map') {
    return (
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: '6%', gap: 12 * s, direction: 'rtl'}}>
        {header}
        <div style={{flex: 1, position: 'relative', paddingTop: 10 * s}}>
          <svg viewBox="0 0 1000 1200" width="100%" height="100%" style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
            <path
              d="M 120 40 C 620 180, 300 420, 760 560 C 980 640, 260 820, 700 1080"
              fill="none"
              stroke={skin.accent2}
              strokeWidth={7}
              strokeDasharray="26 22"
              strokeLinecap="round"
              opacity={0.75}
            />
          </svg>
          <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', gap: 16 * s}}>
            {items.map((item, index) => {
              const enter = enterFor(index);
              const left = index % 2 === 1;
              return (
                <div
                  key={`${item}-${index}`}
                  style={{
                    alignSelf: left ? 'flex-start' : 'flex-end',
                    width: '82%',
                    opacity: enter,
                    transform: `translateY(${(1 - enter) * 24 * s}px)`,
                    background: skin.surface,
                    borderRadius: 8 * s,
                    border: `${2 * s}px solid ${skin.border}`,
                    borderTop: `${8 * s}px solid ${skin.accent}`,
                    boxShadow: `0 ${12 * s}px ${26 * s}px rgba(27,48,46,0.16)`,
                    padding: `${28 * s}px ${26 * s}px`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 18 * s,
                    position: 'relative',
                  }}
                >
                  <MapPin skin={skin} s={s * 1.1} x={left ? 88 : -8} y={-42} />
                  <span
                    style={{
                      width: 60 * s,
                      height: 60 * s,
                      borderRadius: 999,
                      background: skin.accent,
                      color: skin.onAccent,
                      fontFamily: skin.font,
                      fontWeight: 800,
                      fontSize: 30 * s,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {index + 1}
                  </span>
                  <span style={{fontFamily: skin.font, fontSize: 64 * s, fontWeight: 600, color: skin.ink, lineHeight: 1.34}}>
                    {item}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ---------- glass: ألواح زجاجية شفافة + توهج ----------
  if (layout === 'glass') {
    return (
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: '6%', gap: 18 * s, direction: 'rtl'}}>
        {header}
        <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 * s, paddingTop: 8 * s}}>
          {items.map((item, index) => {
            const enter = enterFor(index);
            return (
              <div
                key={`${item}-${index}`}
                style={{
                  opacity: enter,
                  transform: `translateY(${(1 - enter) * 24 * s}px)`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 22 * s,
                  padding: `${34 * s}px ${30 * s}px`,
                  borderRadius: (skin.radius + 6) * s,
                  background:
                    'linear-gradient(150deg, rgba(255,255,255,0.22), rgba(255,255,255,0.06) 58%, rgba(255,255,255,0.16))',
                  border: `${1.5 * s}px solid rgba(255,255,255,0.42)`,
                  backdropFilter: `blur(${16 * s}px)`,
                  boxShadow: `inset 0 ${2 * s}px ${16 * s}px rgba(255,255,255,0.26), 0 ${14 * s}px ${34 * s}px rgba(0,0,0,0.28)`,
                }}
              >
                {badge(index, 68)}
                <span style={{fontFamily: skin.font, fontSize: 70 * s, fontWeight: 600, color: skin.ink, lineHeight: 1.34}}>
                  {item}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------- kinetic: بلا كروت، أسطر ضخمة بخطوط فاصلة ----------
  return (
    <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: '6%', gap: 20 * s, direction: 'rtl'}}>
      <KineticLines skin={skin} s={s} frame={frame} />
      {header}
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', paddingTop: 8 * s}}>
        {items.map((item, index) => {
          const enter = enterFor(index);
          return (
            <div
              key={`${item}-${index}`}
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: 26 * s,
                borderTop: index === 0 ? 'none' : `${3 * s}px solid ${skin.border}`,
                paddingTop: 16 * s,
                opacity: enter,
                transform: `translateX(${(1 - enter) * -30 * s}px)`,
              }}
            >
              <span style={{fontFamily: skin.font, fontSize: 46 * s, fontWeight: 800, color: skin.accent}}>{index + 1}</span>
              <span style={{fontFamily: skin.font, fontSize: 82 * s, fontWeight: 700, color: skin.ink, lineHeight: 1.25}}>
                {item}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const StatScene: React.FC<SceneBodyProps> = ({scene, skin, s, frame, fps}) => {
  const layout = skin.layout;
  const raw = scene.bigNumber || scene.title;
  const match = raw.match(/(-?\d+(?:[.,]\d+)?)/);
  const target = match ? Number(match[1].replace(',', '.')) : null;
  const suffix = match ? raw.slice((match.index ?? 0) + match[1].length) : '';
  const prefix = match ? raw.slice(0, match.index ?? 0) : '';
  const zoom = spring({frame, fps, config: {damping: 22, mass: 0.9}});
  const progress = interpolate(frame, [4, 34], [0, 1], {...CLAMP, easing: OUT});
  const value = target === null ? raw : `${prefix}${Math.round(target * progress)}${suffix}`;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8% 6%',
        direction: 'rtl',
        textAlign: 'center',
      }}
    >
      <div style={{opacity: zoom, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 * s}}>
        <SceneIcon type="stat" color={skin.muted} accent={skin.accent} size={86 * s} />
      </div>
      <div style={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', position: 'relative'}}>
        <div
          style={{
            position: 'absolute',
            width: 0.94 * 1080 * s,
            height: 0.94 * 1080 * s,
            borderRadius: 999,
            border: `${2 * s}px solid ${skin.accent}22`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            width: 0.72 * 1080 * s,
            height: 0.72 * 1080 * s,
            borderRadius: 999,
            border: `${2 * s}px solid ${skin.accent}33`,
            background: `radial-gradient(circle, ${skin.accent}18, transparent 70%)`,
          }}
        />
        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: layout === 'kinetic' ? 0 : `${38 * s}px ${58 * s}px`,
            ...(layout === 'kinetic' ? {} : surfaceStyle(skin, s)),
            transform: `scale(${0.86 + 0.14 * zoom})`,
            opacity: zoom,
          }}
        >
          <div
            style={{
              fontFamily: skin.font,
              fontSize: Math.max(60, Math.min(470 * s, (0.82 * 1080 * s) / (Math.max(1, chars(value)) * 0.82))),
              fontWeight: 700,
              lineHeight: 0.98,
              color: skin.accent,
              textShadow: `0 0 ${90 * s}px ${skin.accent}66`,
              whiteSpace: 'nowrap',
              position: 'relative',
            }}
          >
            {value}
          </div>
          {layout === 'doodle' ? (
            <DoodleMark
              kind="circle"
              color={skin.accent2}
              s={s}
              width={560}
              height={240}
              style={{left: '50%', top: '50%', transform: 'translate(-50%, -50%)', opacity: 0.85}}
            />
          ) : null}
        </div>
      </div>
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 * s, width: '100%'}}>
        <div style={{height: 7 * s, width: '38%', background: skin.accent, borderRadius: 999}} />
        <div style={{fontFamily: skin.font, fontSize: fillSize(scene.title, 92 * s, 0.9 * 1080 * s, 2), fontWeight: 700, color: skin.ink, lineHeight: 1.2}}>
          {scene.title}
        </div>
        {scene.subtitle ? (
          <div style={{fontFamily: skin.font, fontSize: 44 * s, color: skin.muted, opacity: interpolate(frame, [18, 34], [0, 1], CLAMP), lineHeight: 1.45}}>
            {scene.subtitle}
          </div>
        ) : null}
      </div>
    </div>
  );
};

const CtaScene: React.FC<SceneBodyProps> = ({scene, skin, s, frame, fps}) => {
  const enter = spring({frame, fps, config: {damping: 18, mass: 0.7}});
  const cursorIn = interpolate(frame, [12, 26], [0, 1], {...CLAMP, easing: OUT});
  const press = interpolate(frame, [26, 30, 36], [0, 1, 0], CLAMP);
  const ripple = interpolate(frame, [30, 48], [0, 1], CLAMP);
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'stretch',
        justifyContent: 'center',
        padding: '6%',
        direction: 'rtl',
      }}
    >
      <div
        style={{
          width: '100%',
          padding: `${58 * s}px ${52 * s}px`,
          borderRadius: skin.radius * s,
          ...surfaceStyle(skin, s),
          border: `${2 * s}px solid ${skin.border}`,
          boxShadow: `0 ${26 * s}px ${60 * s}px rgba(0,0,0,0.16)`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 24 * s,
          opacity: enter,
          transform: `translateY(${(1 - enter) * 30 * s}px)`,
        }}
      >
        <SceneIcon type="cta" color={skin.muted} accent={skin.accent} size={96 * s} />
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 * s, flex: 1, justifyContent: 'center'}}>
          <div style={{fontFamily: skin.font, fontSize: fillSize(scene.title, 220 * s, 0.82 * 1080 * s, 3), fontWeight: 700, color: skin.ink, textAlign: 'center', lineHeight: 1.14}}>
            {scene.title}
          </div>
          {scene.subtitle ? (
            <div style={{fontFamily: skin.font, fontSize: 48 * s, color: skin.muted, textAlign: 'center', lineHeight: 1.45}}>{scene.subtitle}</div>
          ) : null}
        </div>
        <div style={{position: 'relative', marginBottom: 14 * s}}>
          <div
            style={{
              padding: `${30 * s}px ${64 * s}px`,
              borderRadius: 999,
              background: skin.accent,
              color: skin.onAccent,
              fontFamily: skin.font,
              fontSize: 50 * s,
              fontWeight: 700,
              transform: `scale(${1 - 0.05 * press})`,
              boxShadow: `0 ${16 * s}px ${34 * s}px ${skin.accent}55`,
            }}
          >
            {scene.items[0] || 'ابدأ دلوقتي'}
          </div>
          <div
            style={{
              position: 'absolute',
              left: '52%',
              top: '58%',
              width: 50 * s,
              height: 64 * s,
              opacity: cursorIn,
              transform: `translate(${(1 - cursorIn) * 40 * s}px, ${(1 - cursorIn) * 30 * s}px) scale(${1 - 0.1 * press})`,
            }}
          >
            <svg width={50 * s} height={64 * s} viewBox="0 0 23 29">
              <path d="M2 2 L2 22.5 L7.6 17.4 L11.2 25.6 L15.4 23.7 L11.8 15.6 L19.4 15.2 Z" fill={skin.surface} stroke={skin.ink} strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </div>
          {ripple > 0 && ripple < 1 ? (
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: (90 + ripple * 240) * s,
                height: (90 + ripple * 240) * s,
                marginLeft: -(45 + ripple * 120) * s,
                marginTop: -(45 + ripple * 120) * s,
                borderRadius: 999,
                border: `${3 * s}px solid ${skin.accent}`,
                opacity: 0.55 * (1 - ripple),
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
};

const ImageScene: React.FC<SceneBodyProps> = ({scene, skin, s}) => (
  <AbsoluteFill style={{direction: 'rtl'}}>
    {scene.imageUrl ? (
      <img src={scene.imageUrl} alt="" style={{width: '100%', height: '100%', objectFit: 'cover'}} />
    ) : (
      <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <SceneIcon type="image" color={skin.muted} accent={skin.accent} size={220 * s} />
      </div>
    )}
    <div
      style={{
        position: 'absolute',
        left: '6%',
        right: '6%',
        bottom: '7%',
        padding: `${22 * s}px ${26 * s}px`,
        borderRadius: skin.radius * s,
        background: skin.surface,
        border: `${2 * s}px solid ${skin.border}`,
        fontFamily: skin.font,
        fontSize: 40 * s,
        fontWeight: 600,
        color: skin.ink,
        textAlign: 'center',
      }}
    >
      {scene.title}
    </div>
  </AbsoluteFill>
);

const BODIES: Record<SceneType, React.FC<SceneBodyProps>> = {
  title: TitleScene,
  feature: FeatureScene,
  bullets: BulletsScene,
  stat: StatScene,
  cta: CtaScene,
  image: ImageScene,
};

/** مشهد واحد: خلفية النمط + تصميم النوع + انتقال ناعم في الأول والآخر. */
export const SceneView: React.FC<{scene: Scene; skin: Skin}> = ({scene, skin}) => {
  const frame = useCurrentFrame();
  const {width, height, fps, durationInFrames} = useVideoConfig();
  const s = (height > width ? width : height) / 1080;
  const Body = BODIES[scene.type] ?? TitleScene;
  const fadeIn = interpolate(frame, [0, 10], [0, 1], CLAMP);
  const fadeOut = interpolate(frame, [durationInFrames - 10, durationInFrames], [1, 0], CLAMP);
  const drift = interpolate(frame, [0, durationInFrames], [0, -16 * s], CLAMP);
  return (
    <AbsoluteFill style={{direction: 'rtl', overflow: 'hidden'}}>
      <Backdrop skin={skin} accentGlow={scene.type === 'stat' ? 0.5 : 0} frame={frame} fps={fps} s={s} />
      <AbsoluteFill style={{opacity: fadeIn * fadeOut, transform: `translateY(${drift}px)`}}>
        <Body scene={scene} skin={skin} s={s} frame={frame} fps={fps} frames={durationInFrames} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
