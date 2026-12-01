import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  Easing,
} from 'remotion';

export type Scene = {
  start: number; // ثانية بداية المشهد في الصوت
  img: string | null; // اسم ملف داخل public أو رابط https
  kicker: string; // الشارة الصغيرة
  big: string; // العنوان الكبير
  cap: string; // السطر السفلي، والكلمة المميزة بين <b></b>
  final?: boolean; // مشهد الختام
};

export type EpisodeProps = {
  fps: number;
  duration: number; // بالثواني
  audio: string | null; // اسم ملف داخل public أو رابط https
  mood: string; // mystery | crime | spy | success | discovery | survival | fraud | science
  brand: string;
  scenes: Scene[];
};

const MOODS: Record<string, {accent: string; tint: string}> = {
  mystery: {accent: '#D4A84B', tint: 'rgba(20,30,48,0.35)'},
  crime: {accent: '#C9A24A', tint: 'rgba(48,20,20,0.35)'},
  spy: {accent: '#B9C48A', tint: 'rgba(16,40,28,0.38)'},
  success: {accent: '#E6B85C', tint: 'rgba(48,36,10,0.25)'},
  discovery: {accent: '#D9A066', tint: 'rgba(50,34,16,0.30)'},
  survival: {accent: '#9CC3E6', tint: 'rgba(10,26,48,0.35)'},
  fraud: {accent: '#A8D5A2', tint: 'rgba(20,36,24,0.35)'},
  science: {accent: '#B7A6F0', tint: 'rgba(28,20,60,0.35)'},
};

const GOLD = '#D4A84B';
const FADE = 10; // فريمات التداخل بين المشاهد

const src = (s: string | null) => (!s ? null : /^https?:\/\//.test(s) ? s : staticFile(s));

const fontCss = `
@font-face{font-family:Cairo;font-weight:700;src:url(${staticFile('fonts/cairo-arabic-700-normal.woff2')}) format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E,U+0660-0669}
@font-face{font-family:Cairo;font-weight:900;src:url(${staticFile('fonts/cairo-arabic-900-normal.woff2')}) format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E,U+0660-0669}
@font-face{font-family:Cairo;font-weight:700;src:url(${staticFile('fonts/cairo-latin-700-normal.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:Cairo;font-weight:900;src:url(${staticFile('fonts/cairo-latin-900-normal.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+2000-206F}
`;

// يحوّل "سطر <b>مميز</b>" لأجزاء
const parseCap = (cap: string) =>
  cap.split(/(<b>.*?<\/b>)/g).filter(Boolean).map((p) => ({
    text: p.replace(/<\/?b>/g, ''),
    hi: p.startsWith('<b>'),
  }));

// عدّاد للأرقام داخل العنوان: "سور 14.5 كم" يعد من 0 إلى 14.5
const CountText: React.FC<{text: string; progress: number}> = ({text, progress}) => {
  const out = text.replace(/\d+(?:[.,]\d+)?/g, (m) => {
    const dec = m.includes('.') ? m.split('.')[1].length : 0;
    const v = parseFloat(m.replace(',', '.')) * progress;
    return v.toFixed(dec);
  });
  return <>{out}</>;
};

const Background: React.FC<{img: string | null; dur: number; index: number; mood: string}> = ({img, dur, index, mood}) => {
  const frame = useCurrentFrame();
  const t = Math.min(1, frame / Math.max(1, dur));
  const zoomIn = index % 2 === 0;
  const scale = zoomIn ? interpolate(t, [0, 1], [1.0, 1.08]) : interpolate(t, [0, 1], [1.08, 1.0]);
  const drift = interpolate(t, [0, 1], index % 3 === 0 ? [-12, 12] : index % 3 === 1 ? [10, -10] : [0, 0]);
  const opacity = interpolate(frame, [0, FADE], [0, 1], {extrapolateRight: 'clamp'});
  const m = MOODS[mood] || MOODS.mystery;
  const s = src(img);
  return (
    <AbsoluteFill style={{opacity, overflow: 'hidden', backgroundColor: '#050505'}}>
      {s ? (
        <Img
          src={s}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `translateX(${drift}px) scale(${scale})`,
            willChange: 'transform',
          }}
        />
      ) : null}
      <AbsoluteFill style={{background: m.tint}} />
    </AbsoluteFill>
  );
};

const Texts: React.FC<{scene: Scene; mood: string; dur: number; isLast: boolean}> = ({scene, mood, dur, isLast}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const m = MOODS[mood] || MOODS.mystery;
  const out = isLast ? 1 : interpolate(frame, [dur - 6, dur + 2], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  const kIn = spring({frame: frame - 4, fps, config: {damping: 200}});
  const words = scene.big.split(/\s+/);
  const count = interpolate(frame, [6, 6 + 24], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const capIn = spring({frame: frame - 16, fps, config: {damping: 200}});
  const hiIn = interpolate(frame, [22, 34], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{fontFamily: 'Cairo, sans-serif', direction: 'rtl', opacity: out}}>
      {/* الشارة والعنوان */}
      <div style={{position: 'absolute', top: 230, left: 70, right: 70, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26}}>
        <div
          style={{
            background: GOLD,
            color: '#0b0b0b',
            fontWeight: 900,
            fontSize: 38,
            padding: '6px 26px',
            borderRadius: 10,
            transform: `translateY(${(1 - kIn) * -30}px)`,
            opacity: kIn,
          }}
        >
          {scene.kicker}
        </div>
        <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 22px', textAlign: 'center'}}>
          {words.map((w, i) => {
            const p = spring({frame: frame - 8 - i * 3, fps, config: {damping: 14, stiffness: 140, mass: 0.6}});
            return (
              <span
                key={i}
                style={{
                  display: 'inline-block',
                  color: '#fff',
                  fontWeight: 900,
                  fontSize: scene.final ? 112 : 104,
                  lineHeight: 1.15,
                  textShadow: '0 6px 30px rgba(0,0,0,0.85)',
                  transform: `translateY(${(1 - p) * 60}px)`,
                  opacity: Math.min(1, p * 1.4),
                }}
              >
                <CountText text={w} progress={/\d/.test(w) ? count : 1} />
              </span>
            );
          })}
        </div>
      </div>
      {/* السطر السفلي */}
      <div
        style={{
          position: 'absolute',
          bottom: 430,
          left: 90,
          right: 90,
          textAlign: 'center',
          fontWeight: 700,
          fontSize: 56,
          lineHeight: 1.35,
          color: '#fff',
          textShadow: '0 4px 22px rgba(0,0,0,0.9)',
          transform: `translateY(${(1 - capIn) * 40}px)`,
          opacity: capIn,
        }}
      >
        {parseCap(scene.cap).map((p, i) =>
          p.hi ? (
            <span key={i} style={{color: m.accent, fontWeight: 900, position: 'relative', display: 'inline-block'}}>
              {p.text}
              <span
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: -6,
                  height: 6,
                  width: `${hiIn * 100}%`,
                  background: m.accent,
                  opacity: 0.55,
                  borderRadius: 3,
                }}
              />
            </span>
          ) : (
            <span key={i}>{p.text}</span>
          ),
        )}
      </div>
    </AbsoluteFill>
  );
};

const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  // نسيج ضوضاء جاهز يتحرك كل فريم: أخف بكثير من فلتر SVG
  const x = (frame * 137) % 512;
  const y = (frame * 251) % 512;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        mixBlendMode: 'overlay',
        opacity: 0.16,
        backgroundImage: `url(${staticFile('noise.png')})`,
        backgroundPosition: `${x}px ${y}px`,
      }}
    />
  );
};

export const Episode: React.FC<EpisodeProps> = (props) => {
  const {fps, durationInFrames} = useVideoConfig();
  const frame = useCurrentFrame();
  const scenes = props.scenes || [];
  const starts = scenes.map((s) => Math.round(s.start * fps));
  const m = MOODS[props.mood] || MOODS.mystery;
  const fadeIn = interpolate(frame, [0, 8], [0, 1], {extrapolateRight: 'clamp'});
  const fadeOut = interpolate(frame, [durationInFrames - 24, durationInFrames], [1, 0], {extrapolateLeft: 'clamp'});
  const progress = frame / durationInFrames;
  const a = src(props.audio);

  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <style>{fontCss}</style>
      <AbsoluteFill style={{opacity: Math.min(fadeIn, fadeOut)}}>
        {scenes.map((s, i) => {
          const from = Math.max(0, starts[i] - (i === 0 ? 0 : FADE));
          const end = i < scenes.length - 1 ? starts[i + 1] : durationInFrames;
          const dur = end - from;
          return (
            <Sequence key={i} from={from} durationInFrames={dur} name={`مشهد ${i + 1}`}>
              <Background img={s.img} dur={dur} index={i} mood={props.mood} />
            </Sequence>
          );
        })}
        {/* تظليل علوي وسفلي وفينييت */}
        <AbsoluteFill
          style={{
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.0) 32%, rgba(0,0,0,0.0) 55%, rgba(0,0,0,0.8) 100%)',
          }}
        />
        <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,0.65) 100%)'}} />
        <Grain />
        {scenes.map((s, i) => {
          const from = starts[i];
          const end = i < scenes.length - 1 ? starts[i + 1] : durationInFrames;
          return (
            <Sequence key={`t${i}`} from={from} durationInFrames={end - from} name={`نص ${i + 1}`}>
              <Texts scene={s} mood={props.mood} dur={end - from} isLast={i === scenes.length - 1} />
            </Sequence>
          );
        })}
        {/* العلامة وشريط التقدم */}
        <div
          style={{
            position: 'absolute',
            top: 120,
            right: 70,
            fontFamily: 'Cairo, sans-serif',
            fontWeight: 900,
            fontSize: 34,
            color: GOLD,
            opacity: 0.85,
            direction: 'rtl',
            letterSpacing: 0,
          }}
        >
          {props.brand}
        </div>
        <div style={{position: 'absolute', top: 0, right: 0, height: 8, width: `${progress * 100}%`, background: m.accent}} />
      </AbsoluteFill>
      {a ? <Audio src={a} /> : null}
    </AbsoluteFill>
  );
};
