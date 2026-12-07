// قالب السرداب — الهوية الحركية v1 (كشّاف في سرداب)
// المبادئ: ينزل ولا يقفز، النور يكشف، الهدوء يخدم التوتر.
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

export type SceneType = 'hook' | 'turn' | 'end' | 'place' | 'evidence' | 'number' | 'quote' | 'default';
const CARD_TYPES: SceneType[] = ['place', 'evidence', 'number', 'quote'];

export type Scene = {
  start: number; // ثانية بداية المشهد في الصوت
  img: string | null; // اسم ملف داخل public أو رابط https
  kicker: string; // الشارة الصغيرة
  big: string; // العنوان الكبير
  cap: string; // السطر السفلي، والكلمة المميزة بين <b></b>
  type?: SceneType; // نوع القالب. أول مشهد hook تلقائياً، وآخر مشهد end تلقائياً
  final?: boolean; // قديم: يعادل type end
};

export type EpisodeProps = {
  fps: number;
  duration: number; // بالثواني
  audio: string | null; // اسم ملف داخل public أو رابط https
  mood: string; // mystery | crime | spy | success | discovery | survival | fraud | science
  brand: string;
  sfx?: boolean; // الهوية الصوتية (ضربة الخطّاف والمنعطف، وباب الختام)
  scenes: Scene[];
};

// ===== رموز الحركة (Tokens) =====
export const T = {
  enterLight: 8, // دخول-خفيف
  enterBase: 14, // دخول-أساسي
  reveal: 24, // كشف
  exit: 6, // خروج
  transition: 11, // انتقال-مشهد
  wordStagger: 3,
  turnBlack: 6, // قطع المنعطف للأسود
  sting: 48, // علامة الختام (1.6 ث)
};
const EXPO_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const EXPO_IN = Easing.bezier(0.7, 0, 0.84, 0);
const SINE = Easing.bezier(0.37, 0, 0.63, 1);
const WORD_SPRING = {damping: 14, stiffness: 140, mass: 0.6};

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

const src = (s: string | null) => (!s ? null : /^https?:\/\//.test(s) ? s : staticFile(s));
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const fontCss = `
@font-face{font-family:Cairo;font-weight:700;src:url(${staticFile('fonts/cairo-arabic-700-normal.woff2')}) format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E,U+0660-0669}
@font-face{font-family:Cairo;font-weight:900;src:url(${staticFile('fonts/cairo-arabic-900-normal.woff2')}) format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E,U+0660-0669}
@font-face{font-family:Cairo;font-weight:700;src:url(${staticFile('fonts/cairo-latin-700-normal.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:Cairo;font-weight:900;src:url(${staticFile('fonts/cairo-latin-900-normal.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+2000-206F}
`;

const parseCap = (cap: string) =>
  cap.split(/(<b>.*?<\/b>)/g).filter(Boolean).map((p) => ({text: p.replace(/<\/?b>/g, ''), hi: p.startsWith('<b>')}));

const CountText: React.FC<{text: string; progress: number}> = ({text, progress}) => {
  const out = text.replace(/\d+(?:[.,]\d+)?/g, (m) => {
    const dec = m.includes('.') ? m.split('.')[1].length : 0;
    return (parseFloat(m.replace(',', '.')) * progress).toFixed(dec);
  });
  return <>{out}</>;
};

// ===== الخلفية: زوم ناعم + "النور يكشف" =====
const Background: React.FC<{img: string | null; dur: number; index: number; mood: string; type: SceneType}> = ({img, dur, index, mood, type}) => {
  const frame = useCurrentFrame();
  const t = Math.min(1, frame / Math.max(1, dur));
  const scale = index % 2 === 0 ? interpolate(t, [0, 1], [1.0, 1.08]) : interpolate(t, [0, 1], [1.08, 1.0]);
  const drift = interpolate(t, [0, 1], index % 3 === 0 ? [-12, 12] : index % 3 === 1 ? [10, -10] : [0, 0]);
  const m = MOODS[mood] || MOODS.mystery;

  let opacity = 1;
  let light = 1; // سطوع: الصورة تطلع من الظلام
  if (type === 'hook') {
    light = interpolate(frame, [0, 10], [0.45, 1], {...clamp, easing: EXPO_OUT}); // أول فريم مو أسود: الخطّاف لازم يبان من أول لحظة سحب
  } else if (type === 'turn') {
    opacity = frame < T.turnBlack ? 0 : 1; // قطع حاد بعد السواد
  } else {
    opacity = interpolate(frame, [0, T.transition], [0, 1], clamp);
  }
  // بقعة النور في الخطّاف: كشّاف يمر من فوق لتحت
  const spotY = interpolate(frame, [0, 30], [-20, 45], {...clamp, easing: SINE});
  const spotA = type === 'hook' ? interpolate(frame, [0, 12, 40], [0, 0.85, 0], clamp) : 0;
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
            opacity: light,
          }}
        />
      ) : null}
      <AbsoluteFill style={{background: m.tint}} />
      {spotA > 0 ? (
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 60% 30% at 50% ${spotY}%, rgba(255,230,180,0.28), rgba(0,0,0,0) 70%)`,
            opacity: spotA,
            mixBlendMode: 'screen',
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

// غمسة للظلام وقت الانتقال (30%)
const Dip: React.FC = () => {
  const frame = useCurrentFrame();
  const a = interpolate(frame, [0, T.transition / 2, T.transition], [0, 0.3, 0], clamp);
  return <AbsoluteFill style={{background: '#000', opacity: a}} />;
};

// ===== النصوص =====
const Texts: React.FC<{scene: Scene; mood: string; dur: number; type: SceneType}> = ({scene, mood, dur, type}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const m = MOODS[mood] || MOODS.mystery;
  const hook = type === 'hook';
  const isEnd = type === 'end';
  const base = type === 'turn' ? T.turnBlack : 0; // في المنعطف النص يبدأ بعد السواد
  const f = frame - base;

  // الخروج قبل القطع، وفي الختام النص يطلع قبل العلامة
  const outStart = isEnd ? dur - T.sting - T.exit : dur - T.exit;
  const out = interpolate(frame, [outStart, outStart + T.exit], [1, 0], {...clamp, easing: EXPO_IN});

  // الشارة تنزل (دخول-خفيف)
  const kIn = interpolate(f, [2, 2 + T.enterLight], [0, 1], {...clamp, easing: EXPO_OUT});
  // العنوان كلمة كلمة: في الخطّاف أسرع عشان يكتمل قبل 1.5 ثانية
  const words = scene.big.split(/\s+/);
  const wStart = hook ? 3 : 8;
  const wStag = hook ? 2 : T.wordStagger;
  const count = interpolate(f, [wStart, wStart + T.reveal], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  // السطر السفلي بعد العنوان بـ12 فريم (دخول-أساسي)
  const capStart = wStart + words.length * wStag + 12;
  const capIn = interpolate(f, [capStart, capStart + T.enterBase], [0, 1], {...clamp, easing: EXPO_OUT});
  const hiIn = interpolate(f, [capStart + 6, capStart + 6 + T.reveal], [0, 1], {...clamp, easing: SINE});

  return (
    <AbsoluteFill style={{fontFamily: 'Cairo, sans-serif', direction: 'rtl', opacity: out}}>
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
            const p = spring({frame: f - wStart - i * wStag, fps, config: WORD_SPRING});
            return (
              <span
                key={i}
                style={{
                  display: 'inline-block',
                  color: '#fff',
                  fontWeight: 900,
                  fontSize: hook ? 112 : isEnd ? 108 : 104,
                  lineHeight: 1.15,
                  textShadow: '0 6px 30px rgba(0,0,0,0.85)',
                  transform: `translateY(${(1 - p) * -60}px)`, // ينزل من فوق
                  opacity: Math.min(1, p * 1.4),
                }}
              >
                <CountText text={w} progress={/\d/.test(w) ? count : 1} />
              </span>
            );
          })}
        </div>
      </div>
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
          transform: `translateY(${(1 - capIn) * -24}px)`,
          opacity: capIn,
        }}
      >
        {parseCap(scene.cap).map((p, i) =>
          p.hi ? (
            <span key={i} style={{color: m.accent, fontWeight: 900, position: 'relative', display: 'inline-block'}}>
              {p.text}
              <span
                style={{position: 'absolute', right: 0, bottom: -6, height: 6, width: `${hiIn * 100}%`, background: m.accent, opacity: 0.55, borderRadius: 3}}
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

// ===== علامة الختام: باب السرداب ينسكر =====
const Sting: React.FC<{brand: string; mood: string}> = ({brand, mood}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const m = MOODS[mood] || MOODS.mystery;
  const dark = interpolate(frame, [0, 14], [0, 0.82], {...clamp, easing: SINE});
  const drop = spring({frame: frame - 6, fps, config: {damping: 18, stiffness: 120, mass: 0.8}});
  const line = interpolate(frame, [16, 16 + T.reveal], [0, 1], {...clamp, easing: EXPO_OUT});
  const lightOut = interpolate(frame, [T.sting - 12, T.sting], [1, 0.25], clamp);
  return (
    <AbsoluteFill style={{fontFamily: 'Cairo, sans-serif', direction: 'rtl'}}>
      <AbsoluteFill style={{background: '#000', opacity: dark}} />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: lightOut}}>
        <div
          style={{
            color: GOLD,
            fontWeight: 900,
            fontSize: 150,
            transform: `translateY(${(1 - drop) * -220}px)`,
            opacity: Math.min(1, drop * 1.5),
            textShadow: '0 0 40px rgba(212,168,75,0.35)',
          }}
        >
          {brand}
        </div>
        <div style={{height: 6, width: 520 * line, background: m.accent, borderRadius: 3, marginTop: 10, opacity: 0.9}} />
        <div style={{color: '#e9e2d0', fontWeight: 700, fontSize: 44, marginTop: 34, opacity: line}}>ادخل الحساب… واستمتع بالقصص</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};


// ===== بطاقات المرحلة 2 =====
const BlurBg: React.FC<{img: string | null; mood: string; dur: number}> = ({img, mood, dur}) => {
  const frame = useCurrentFrame();
  const m = MOODS[mood] || MOODS.mystery;
  const s = src(img);
  const sc = interpolate(frame, [0, dur], [1.12, 1.2]);
  return (
    <AbsoluteFill style={{backgroundColor: '#0a0908', overflow: 'hidden'}}>
      {s ? <Img src={s} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(28px) brightness(0.45)', transform: `scale(${sc})`}} /> : null}
      <AbsoluteFill style={{background: m.tint}} />
    </AbsoluteFill>
  );
};

const CardShell: React.FC<{dur: number; children: React.ReactNode}> = ({dur, children}) => {
  const frame = useCurrentFrame();
  const inA = interpolate(frame, [0, T.transition], [0, 1], clamp);
  const out = interpolate(frame, [dur - T.exit, dur], [1, 0], {...clamp, easing: EXPO_IN});
  return <AbsoluteFill style={{opacity: Math.min(inA, 1), fontFamily: 'Cairo, sans-serif', direction: 'rtl'}}><AbsoluteFill style={{opacity: out}}>{children}</AbsoluteFill></AbsoluteFill>;
};

// بطاقة المكان والزمان: شبكة إحداثيات، ودبوس ذهبي ينزل، ونبضة كشّاف
const PlaceCard: React.FC<{scene: Scene; mood: string; dur: number; index: number}> = ({scene, mood, dur, index}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const m = MOODS[mood] || MOODS.mystery;
  const pin = spring({frame: frame - 6, fps, config: {damping: 12, stiffness: 160, mass: 0.7}});
  const ring = ((frame - 14) % 36) / 36;
  const grid = interpolate(frame, [0, T.reveal], [0, 1], {...clamp, easing: SINE});
  const label = interpolate(frame, [18, 18 + T.enterBase], [0, 1], {...clamp, easing: EXPO_OUT});
  const cx = 540, cy = 860;
  return (
    <CardShell dur={dur}>
      <Background img={scene.img} dur={dur} index={index} mood={mood} type="default" />
      <AbsoluteFill style={{background: 'rgba(0,0,0,0.45)'}} />
      <svg width="1080" height="1920" style={{position: 'absolute', opacity: grid * 0.5}}>
        {Array.from({length: 11}).map((_, i) => <line key={`v${i}`} x1={i * 108} y1={0} x2={i * 108} y2={1920} stroke={m.accent} strokeWidth={1} strokeOpacity={0.35} />)}
        {Array.from({length: 19}).map((_, i) => <line key={`h${i}`} x1={0} y1={i * 108} x2={1080} y2={i * 108} stroke={m.accent} strokeWidth={1} strokeOpacity={0.35} />)}
      </svg>
      <svg width="1080" height="1920" style={{position: 'absolute'}}>
        {frame > 14 ? <circle cx={cx} cy={cy} r={30 + ring * 170} fill="none" stroke={m.accent} strokeWidth={4} strokeOpacity={1 - ring} /> : null}
        <g transform={`translate(${cx}, ${cy - (1 - pin) * 500})`} opacity={Math.min(1, pin * 2)}>
          <path d="M0 0 C -46 -60 -46 -120 0 -140 C 46 -120 46 -60 0 0 Z" fill={GOLD} transform="translate(0,-4)" />
          <circle cx={0} cy={-98} r={16} fill="#0b0b0b" />
          <ellipse cx={0} cy={6} rx={26} ry={8} fill="rgba(0,0,0,0.5)" />
        </g>
      </svg>
      <div style={{position: 'absolute', top: 1010, left: 0, right: 0, textAlign: 'center', opacity: label, transform: `translateY(${(1 - label) * -24}px)`}}>
        <div style={{color: '#fff', fontWeight: 900, fontSize: 104, textShadow: '0 6px 30px rgba(0,0,0,0.85)'}}>{scene.big}</div>
        <div style={{display: 'inline-block', marginTop: 12, background: GOLD, color: '#0b0b0b', fontWeight: 900, fontSize: 40, padding: '6px 26px', borderRadius: 10}}>{scene.kicker}</div>
        <div style={{color: '#e9e2d0', fontWeight: 700, fontSize: 48, marginTop: 24, textShadow: '0 4px 22px rgba(0,0,0,0.9)'}}>
          {parseCap(scene.cap).map((p, i) => <span key={i} style={p.hi ? {color: m.accent, fontWeight: 900} : {}}>{p.text}</span>)}
        </div>
      </div>
    </CardShell>
  );
};

// بطاقة الدليل: صورة أرشيفية مطبوعة تنزل على الطاولة، وختم "دليل"
const EvidenceCard: React.FC<{scene: Scene; mood: string; dur: number}> = ({scene, mood, dur}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const m = MOODS[mood] || MOODS.mystery;
  const drop = spring({frame: frame - 2, fps, config: {damping: 16, stiffness: 120, mass: 0.9}});
  const stamp = interpolate(frame, [16, 16 + T.enterLight], [0, 1], {...clamp, easing: EXPO_OUT});
  const capIn = interpolate(frame, [22, 22 + T.enterBase], [0, 1], {...clamp, easing: EXPO_OUT});
  const zoom = interpolate(frame, [0, dur], [1, 1.04]);
  const s = src(scene.img);
  return (
    <CardShell dur={dur}>
      <BlurBg img={scene.img} mood={mood} dur={dur} />
      <div style={{position: 'absolute', top: 300, left: 0, right: 0, textAlign: 'center'}}>
        <div style={{display: 'inline-block', background: GOLD, color: '#0b0b0b', fontWeight: 900, fontSize: 38, padding: '6px 26px', borderRadius: 10, opacity: Math.min(1, drop * 2)}}>{scene.kicker || 'دليل'}</div>
      </div>
      <div
        style={{
          position: 'absolute', left: 150, top: 430, width: 780, height: 900, background: '#efe9dc', padding: 22, paddingBottom: 90,
          boxShadow: '0 40px 80px rgba(0,0,0,0.7)', transform: `translateY(${(1 - drop) * -700}px) rotate(${-2.2 + (1 - drop) * -6}deg) scale(${zoom})`,
        }}
      >
        {s ? <Img src={s} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'sepia(0.35) contrast(1.05) brightness(0.9)'}} /> : null}
        <div style={{position: 'absolute', bottom: 22, left: 0, right: 0, textAlign: 'center', color: '#2a241a', fontWeight: 900, fontSize: 46}}>{scene.big}</div>
        <div
          style={{
            position: 'absolute', top: 60, left: 40, border: `6px solid ${m.accent}`, color: m.accent, fontWeight: 900, fontSize: 64, padding: '0 24px', borderRadius: 12,
            transform: `rotate(-12deg) scale(${interpolate(stamp, [0, 1], [1.35, 1])})`, opacity: stamp * 0.9, background: 'rgba(0,0,0,0.25)',
          }}
        >
          دليل
        </div>
      </div>
      <div style={{position: 'absolute', bottom: 430, left: 90, right: 90, textAlign: 'center', color: '#fff', fontWeight: 700, fontSize: 54, textShadow: '0 4px 22px rgba(0,0,0,0.9)', opacity: capIn, transform: `translateY(${(1 - capIn) * -24}px)`}}>
        {parseCap(scene.cap).map((p, i) => <span key={i} style={p.hi ? {color: m.accent, fontWeight: 900} : {}}>{p.text}</span>)}
      </div>
    </CardShell>
  );
};

// بطاقة الرقم: رقم ضخم يعد من الصفر ووحدته تحته
const NumberCard: React.FC<{scene: Scene; mood: string; dur: number}> = ({scene, mood, dur}) => {
  const frame = useCurrentFrame();
  const m = MOODS[mood] || MOODS.mystery;
  const c = interpolate(frame, [4, 4 + T.reveal + 6], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const unitIn = interpolate(frame, [20, 20 + T.enterBase], [0, 1], {...clamp, easing: EXPO_OUT});
  const line = interpolate(frame, [26, 26 + T.reveal], [0, 1], {...clamp, easing: SINE});
  const parts = scene.big.match(/^(\D*?)(\d+(?:[.,]\d+)?)(.*)$/);
  const pre = parts ? parts[1] : '', num = parts ? parts[2] : scene.big, unit = parts ? parts[3] : '';
  return (
    <CardShell dur={dur}>
      <BlurBg img={scene.img} mood={mood} dur={dur} />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
        <div style={{background: GOLD, color: '#0b0b0b', fontWeight: 900, fontSize: 38, padding: '6px 26px', borderRadius: 10, opacity: unitIn}}>{scene.kicker}</div>
        <div style={{color: '#fff', fontWeight: 900, fontSize: 300, lineHeight: 1.05, direction: 'ltr', textShadow: '0 10px 50px rgba(0,0,0,0.8)'}}>
          <CountText text={num} progress={c} />
        </div>
        <div style={{color: m.accent, fontWeight: 900, fontSize: 84, opacity: unitIn, transform: `translateY(${(1 - unitIn) * -20}px)`}}>{(pre + ' ' + unit).trim()}</div>
        <div style={{height: 6, width: 460 * line, background: m.accent, borderRadius: 3, marginTop: 18, opacity: 0.8}} />
        <div style={{color: '#e9e2d0', fontWeight: 700, fontSize: 52, marginTop: 30, opacity: line, textAlign: 'center', padding: '0 90px'}}>
          {parseCap(scene.cap).map((p, i) => <span key={i} style={p.hi ? {color: m.accent, fontWeight: 900} : {}}>{p.text}</span>)}
        </div>
      </AbsoluteFill>
    </CardShell>
  );
};

// بطاقة الاقتباس: علامات تنصيص ذهبية، والنص سطر سطر، وتحته القائل
const QuoteCard: React.FC<{scene: Scene; mood: string; dur: number}> = ({scene, mood, dur}) => {
  const frame = useCurrentFrame();
  const m = MOODS[mood] || MOODS.mystery;
  const q = interpolate(frame, [0, T.enterBase], [0, 1], {...clamp, easing: EXPO_OUT});
  const words = scene.big.split(/\s+/);
  const byIn = interpolate(frame, [10 + words.length * 2, 10 + words.length * 2 + T.enterBase], [0, 1], {...clamp, easing: EXPO_OUT});
  return (
    <CardShell dur={dur}>
      <BlurBg img={scene.img} mood={mood} dur={dur} />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: '0 100px'}}>
        <div style={{color: m.accent, fontWeight: 900, fontSize: 220, lineHeight: 0.6, opacity: q, transform: `translateY(${(1 - q) * -40}px)`}}>”</div>
        <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 18px', marginTop: 40}}>
          {words.map((w, i) => {
            const a = interpolate(frame, [8 + i * 2, 8 + i * 2 + T.enterLight], [0, 1], {...clamp, easing: EXPO_OUT});
            return <span key={i} style={{color: '#fff', fontWeight: 900, fontSize: 82, lineHeight: 1.3, opacity: a, transform: `translateY(${(1 - a) * -20}px)`, display: 'inline-block', textShadow: '0 6px 30px rgba(0,0,0,0.85)'}}>{w}</span>;
          })}
        </div>
        <div style={{color: m.accent, fontWeight: 700, fontSize: 46, marginTop: 40, opacity: byIn}}>— {scene.cap.replace(/<\/?b>/g, '')}</div>
        <div style={{background: GOLD, color: '#0b0b0b', fontWeight: 900, fontSize: 34, padding: '4px 22px', borderRadius: 10, marginTop: 30, opacity: byIn}}>{scene.kicker}</div>
      </AbsoluteFill>
    </CardShell>
  );
};

const Card: React.FC<{scene: Scene; mood: string; dur: number; type: SceneType; index: number}> = ({scene, mood, dur, type, index}) =>
  type === 'place' ? <PlaceCard scene={scene} mood={mood} dur={dur} index={index} /> :
  type === 'evidence' ? <EvidenceCard scene={scene} mood={mood} dur={dur} /> :
  type === 'number' ? <NumberCard scene={scene} mood={mood} dur={dur} /> :
  <QuoteCard scene={scene} mood={mood} dur={dur} />;

const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        mixBlendMode: 'overlay',
        opacity: 0.16,
        backgroundImage: `url(${staticFile('noise.png')})`,
        backgroundPosition: `${(frame * 137) % 512}px ${(frame * 251) % 512}px`,
      }}
    />
  );
};

const typeOf = (s: Scene, i: number, n: number): SceneType =>
  s.type ? s.type : s.final || i === n - 1 ? 'end' : i === 0 ? 'hook' : 'default';

export const Episode: React.FC<EpisodeProps> = (props) => {
  const {fps, durationInFrames} = useVideoConfig();
  const frame = useCurrentFrame();
  const scenes = props.scenes || [];
  const n = scenes.length;
  const starts = scenes.map((s) => Math.round(s.start * fps));
  const m = MOODS[props.mood] || MOODS.mystery;
  const fadeOut = interpolate(frame, [durationInFrames - 10, durationInFrames], [1, 0], clamp);
  const a = src(props.audio);
  const sfx = props.sfx !== false;

  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <style>{fontCss}</style>
      <AbsoluteFill style={{opacity: fadeOut}}>
        {scenes.map((s, i) => {
          const type = typeOf(s, i, n);
          const overlap = i === 0 || type === 'turn' ? 0 : T.transition;
          const from = Math.max(0, starts[i] - overlap);
          const end = i < n - 1 ? starts[i + 1] : durationInFrames;
          if (CARD_TYPES.includes(type)) return null;
          return (
            <Sequence key={i} from={from} durationInFrames={end - from} name={`مشهد ${i + 1} (${type})`}>
              <Background img={s.img} dur={end - from} index={i} mood={props.mood} type={type} />
              {overlap ? <Dip /> : null}
            </Sequence>
          );
        })}
        <AbsoluteFill
          style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0) 32%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.8) 100%)'}}
        />
        <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,0.65) 100%)'}} />
        <Grain />
        {scenes.map((s, i) => {
          const type = typeOf(s, i, n);
          const from = starts[i];
          const end = i < n - 1 ? starts[i + 1] : durationInFrames;
          if (CARD_TYPES.includes(type)) {
            const cf = Math.max(0, from - T.transition);
            return (
              <Sequence key={`t${i}`} from={cf} durationInFrames={end - cf} name={`بطاقة ${i + 1} (${type})`}>
                <Card scene={s} mood={props.mood} dur={end - cf} type={type} index={i} />
              </Sequence>
            );
          }
          return (
            <Sequence key={`t${i}`} from={from} durationInFrames={end - from} name={`نص ${i + 1}`}>
              <Texts scene={s} mood={props.mood} dur={end - from} type={type} />
            </Sequence>
          );
        })}
        {/* العلامة في الزاوية وشريط التقدم */}
        <div style={{position: 'absolute', top: 120, right: 70, fontFamily: 'Cairo, sans-serif', fontWeight: 900, fontSize: 34, color: GOLD, opacity: 0.85, direction: 'rtl'}}>
          {props.brand}
        </div>
        <div style={{position: 'absolute', top: 0, right: 0, height: 8, width: `${(frame / durationInFrames) * 100}%`, background: m.accent}} />
        {/* علامة الختام */}
        <Sequence from={Math.max(0, durationInFrames - T.sting)} durationInFrames={T.sting} name="علامة الختام">
          <Sting brand={props.brand} mood={props.mood} />
        </Sequence>
      </AbsoluteFill>
      {a ? <Audio src={a} /> : null}
      {/* الهوية الصوتية */}
      {sfx
        ? scenes.map((s, i) => {
            const type = typeOf(s, i, n);
            if (type !== 'hook' && type !== 'turn') return null;
            return (
              <Sequence key={`b${i}`} from={starts[i]} durationInFrames={fps * 2} name="ضربة">
                <Audio src={staticFile('sfx/boom.wav')} volume={type === 'turn' ? 0.9 : 0.7} />
              </Sequence>
            );
          })
        : null}
      {sfx ? (
        <Sequence from={Math.max(0, durationInFrames - T.sting + 6)} durationInFrames={T.sting} name="باب">
          <Audio src={staticFile('sfx/door.wav')} volume={0.6} />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};
