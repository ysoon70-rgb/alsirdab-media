"""موسيقى السرداب حسب المزاج (دليل الأسلوب v2). موسيقى أصلية بالكود، بدون عينات.

الاستخدام: python3 score2.py score.json out.wav

score.json:
{
  "T": 83.7,                 المدة الكاملة بالثواني (الصوت + 1.5 صمت الختام)
  "mood": "crime",           mystery|crime|spy|success|discovery|survival|fraud|science
  "bpm": 72,                 اختياري، الافتراضي منتصف نطاق المزاج
  "curve": [[0,0],[3,1],[42.4,2],[55,1],[72.4,0]],   الشدة 0 خافت، 1 سرير، 2 تصاعد، 3 ذروة
  "dips": [42.2],            خفض قصير (0.6 ث) لحظة الكشف أو المنعطف
  "silence": [],             [بداية، نهاية] صمت كامل (لحظة الخطر في النجاة)
  "rises": [42.4]            صعود ناعم ينتهي عند الوقت
}
قواعد الدليل: أول 3 ثواني نغمة خافتة، السياق طبقة أو ثنتين، الدليل تصاعد تدريجي،
الكشف خفض قصير، الختام تلاشي.
"""
import json, sys, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
cfg = json.load(open(sys.argv[1]))
T = float(cfg["T"]); mood = cfg.get("mood", "mystery")
rng = np.random.default_rng(7)

MOODS = {
    #           bpm   key    scale     layers by intensity (0..3)
    "mystery":   (62, 62.0, "minor", [["drone"], ["drone", "pad", "piano"], ["drone", "pad", "piano", "pulse"], ["drone", "pad", "piano", "pulse", "strings_hi"]]),
    "crime":     (72, 65.4, "minor", [["drone"], ["drone", "pulse_soft", "pad"], ["drone", "pulse", "pad", "strings_lo"], ["drone", "pulse", "pad", "strings_lo", "strings_hi"]]),
    "spy":       (82, 61.7, "minor", [["drone"], ["piano", "perc_muted", "drone"], ["piano", "perc_muted", "bass", "pad"], ["piano", "perc_muted", "bass", "pad", "strings_hi"]]),
    "success":   (85, 73.4, "major", [["pad"], ["piano", "pad"], ["piano", "pad", "strings_lo", "pulse_soft"], ["piano", "pad", "strings_lo", "strings_hi", "pulse_soft"]]),
    "discovery": (70, 69.3, "dorian", [["drone"], ["pad", "drone"], ["pad", "drone", "strings_lo", "arp_soft"], ["pad", "drone", "strings_lo", "strings_hi", "arp_soft"]]),
    "survival":  (75, 55.0, "minor", [["drone"], ["pulse_soft", "strings_lo"], ["pulse", "strings_lo", "pad"], ["pulse", "strings_lo", "strings_hi", "pad"]]),
    "fraud":     (88, 58.3, "minor", [["clicks"], ["clicks", "bass"], ["clicks", "bass", "pad"], ["clicks", "bass", "pad", "piano"]]),
    "science":   (80, 65.4, "dorian", [["pad"], ["arp", "pad"], ["arp", "pad", "bass"], ["arp", "pad", "bass", "strings_hi"]]),
}
bpm0, ROOT, scale, LAYERS = MOODS.get(mood, MOODS["mystery"])
BPM = float(cfg.get("bpm", bpm0)); beat = 60 / BPM; bar = 4 * beat
SCALES = {"minor": [0, 2, 3, 5, 7, 8, 10], "major": [0, 2, 4, 5, 7, 9, 11], "dorian": [0, 2, 3, 5, 7, 9, 10]}
SC = SCALES[scale]
def deg(d, octv=0):
    o, i = divmod(d, 7); return ROOT * 2 ** ((SC[i] + 12 * (o + octv)) / 12)
# تتابع i - VI - iv - v (بدرجات السلم)
PROG = [0, 5, 3, 4] if scale != "major" else [0, 4, 5, 3]

n = int((T + 3.5) * SR)
dry = np.zeros((n, 2)); send = np.zeros((n, 2))
def add(sig, at, g=1.0, pan=0.0, wet=0.5):
    i = int(at * SR)
    if i < 0: sig = sig[-i:]; i = 0
    if i >= n: return
    sig = sig[:n - i]; l, r = g * np.sqrt((1 - pan) / 2), g * np.sqrt((1 + pan) / 2)
    dry[i:i + len(sig), 0] += sig * l * (1 - wet * 0.5); dry[i:i + len(sig), 1] += sig * r * (1 - wet * 0.5)
    send[i:i + len(sig), 0] += sig * l * wet; send[i:i + len(sig), 1] += sig * r * wet
def lp(x, fc): return sosfilt(butter(2, min(fc, SR / 2.2) / (SR / 2), "low", output="sos"), x)
def hp(x, fc): return sosfilt(butter(2, fc / (SR / 2), "high", output="sos"), x)
def tt(L): return np.arange(int(L * SR)) / SR
def env(L, a, r):
    t = tt(L); return np.minimum(1, t / max(a, 1e-3)) * np.clip((L - t) / max(r, 1e-3), 0, 1)
def saw(f, L, v=5, sp=0.008):
    t = tt(L); s = np.zeros_like(t)
    for k in range(v):
        d = sp * (k / max(1, v - 1) - 0.5) * 2; s += 2 * ((f * (1 + d) * t + rng.random()) % 1) - 1
    return s / v
def sine(f, L): return np.sin(2 * np.pi * f * tt(L))

def drone(f, L): return lp(saw(f / 2, L, 4, 0.003), 220) * env(L, 1.5, 1.5)
def pad(fs, L): return lp(sum(saw(f, L, 6, 0.01) for f in fs) / len(fs), 1100) * env(L, 1.2, 1.2)
def strings(fs, L, b): return lp(sum(saw(f, L, 6, 0.012) for f in fs) / len(fs), b) * env(L, 0.9, 0.9)
def piano(f, L=2.8):
    t = tt(L); return sum((0.55 ** k) * np.sin(2 * np.pi * f * (k + 1) * t) * np.exp(-t * (1.4 + k)) for k in range(5)) * np.minimum(1, t / 0.004)
def kick(f0=55, L=0.5, soft=False):
    t = tt(L); f = f0 * (0.7 + (0.6 if soft else 1.2) * np.exp(-t * 25))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (9 if soft else 6))
def click(L=0.05):
    t = tt(L); return hp(rng.standard_normal(len(t)), 3000) * np.exp(-t * 120)
def bass(f, L): return lp(saw(f, L, 2, 0.002), 300) * np.exp(-tt(L) * 1.5)

# منحنى الشدة
curve = sorted(cfg.get("curve", [[0, 0], [3, 1]]))
def level(t):
    lv = curve[0][1]
    for s0, l in curve:
        if t >= s0: lv = l
    return int(lv)

b = 0
while b * bar < T + 1:
    t0 = b * bar; lv = level(t0 + 0.01); dg = PROG[b % 4]
    root = deg(dg, -1); chord = [deg(dg), deg(dg + 2), deg(dg + 4)]
    L = bar + 0.8
    for layer in LAYERS[min(lv, 3)]:
        if layer == "drone": add(drone(root, L), t0, 0.7, 0, 0.4)
        elif layer == "pad": add(pad([c / 2 for c in chord], L), t0, 0.35, 0.3, 0.7)
        elif layer == "strings_lo": add(strings([root, root * 1.5, root * 2], L, 900), t0, 0.35, -0.35, 0.6)
        elif layer == "strings_hi": add(strings([c * 2 for c in chord], L, 2400), t0, 0.16, 0.35, 0.8)
        elif layer == "piano":
            for k, c in enumerate([chord[0] * 2, chord[2] * 2, chord[1] * 2] if lv < 2 else [chord[0] * 2, chord[2] * 2, chord[1] * 2, chord[2] * 2]):
                add(piano(c), t0 + k * bar / (3 if lv < 2 else 4), 0.22, 0.25 * (-1) ** k, 0.8)
        elif layer in ("pulse", "pulse_soft"):
            for k in range(4):
                add(kick(52, 0.5, layer == "pulse_soft"), t0 + k * beat, 0.35 if layer == "pulse" else 0.22, 0, 0.15)
        elif layer == "perc_muted":
            for k in range(8):
                add(lp(click(0.08), 1800) * 3, t0 + k * beat / 2, 0.15 if k % 2 else 0.25, 0.4 * (-1) ** k, 0.2)
        elif layer == "clicks":
            for k in range(16):
                if rng.random() < 0.7: add(click(), t0 + k * beat / 4, 0.12, 0.6 * (-1) ** k, 0.25)
        elif layer == "bass":
            for k in range(2): add(bass(root, beat * 2), t0 + k * beat * 2, 0.4, 0, 0.1)
        elif layer in ("arp", "arp_soft"):
            for k in range(8):
                f = [chord[0], chord[1], chord[2], chord[1]][k % 4] * 2
                add(sine(f, 0.6) * np.exp(-tt(0.6) * 5), t0 + k * beat / 2, 0.12 if layer == "arp_soft" else 0.18, 0.5 * (-1) ** k, 0.7)
    b += 1

# صعود ناعم (أوتار ترتفع، بدون ضجيج سينمائي)
for r in cfg.get("rises", []):
    L = min(4.0, r); t = tt(L)
    raw = saw(deg(0, 0), L, 6, 0.012) + saw(deg(4, 0), L, 6, 0.012); sw = np.zeros_like(raw)
    for i0 in range(0, len(raw), 2048):
        sw[i0:i0 + 2048] = lp(raw[i0:i0 + 2048], 400 + 2400 * (t[i0] / L) ** 2)
    add(sw * (t / L) ** 2 * 0.5, r - L, 0.5, 0, 0.7)

L = int(2.8 * SR); ti = np.arange(L) / SR
ir = np.stack([lp(rng.standard_normal(L), 5500) * np.exp(-ti * 2.3) for _ in range(2)], 1)
ir /= np.sqrt((ir ** 2).sum(0))
mix = dry + np.stack([fftconvolve(send[:, c], ir[:, c])[:n] for c in range(2)], 1) * 0.8
mix = hp(mix.T, 35).T

# منحنى الحجم: أول 3 ثواني خافتة، خفض الكشف، الصمت، تلاشي الختام
g = np.ones(n); tn = np.arange(n) / SR
g *= np.clip(0.35 + 0.65 * tn / 3.0, 0, 1)
for d in cfg.get("dips", []):
    g *= 1 - 0.85 * np.exp(-((tn - d - 0.3) / 0.35) ** 2)
for a, z in cfg.get("silence", []):
    m = (tn >= a) & (tn < z); g[m] *= 0.0
fe = T - 4.0
g *= np.clip(1 - (tn - fe) / 4.0, 0, 1) ** 1.5 * (tn >= fe) + (tn < fe)
mix *= g[:, None]
mix = mix[:int(T * SR)]
mix /= np.max(np.abs(mix)) * 1.12
with wave.open(sys.argv[2], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
print("ok", mood, BPM, T)
