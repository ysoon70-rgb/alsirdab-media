// تجهيز صورة الورقة قبل القراءة: قص الورقة، تعديل الميلان، إزالة الظل، وحذف خطوط الجدول. كله داخل الجهاز.
const otsu = (h, n) => { let s = 0, b = 0, w = 0, m = -1, t = 128; for (let i = 0; i < 256; i++) s += i * h[i]; for (let i = 0; i < 256; i++) { w += h[i]; if (!w) continue; const f = n - w; if (!f) break; b += i * h[i]; const v = w * f * (b / w - (s - b) / f) ** 2; if (v > m) { m = v; t = i } } return t };
const hist = g => { const h = new Uint32Array(256); for (const v of g) h[v]++; return h };
export const gray = (d, n) => { const g = new Uint8Array(n); for (let i = 0, j = 0; i < n; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8; return g };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const ctxOf = c => c.getContext('2d', { willReadFrequently: true });

// أكبر/أصغر قيمة في نافذة، صف ثم عمود
function slide(g, w, h, r, max) {
  const o = new Uint8Array(g.length), t = new Uint8Array(g.length), q = new Int32Array(Math.max(w, h) + 1), pass = (src, dst, n, len, at) => { for (let k = 0; k < n; k++) { let a = 0, b = 0; for (let i = 0; i < len + r; i++) { if (i < len) { const v = src[at(k, i)]; while (b > a && (max ? src[at(k, q[b - 1])] <= v : src[at(k, q[b - 1])] >= v)) b--; q[b++] = i } if (i >= r) { while (q[a] < i - 2 * r) a++; dst[at(k, i - r)] = src[at(k, q[a])] } } } };
  pass(g, t, h, w, (y, x) => y * w + x); pass(t, o, w, h, (x, y) => y * w + x); return o;
}
function blur(g, w, h, r) { const o = new Uint8Array(g.length), t = new Uint8Array(g.length), P = (s, d, n, len, at) => { for (let k = 0; k < n; k++) { let sum = 0; for (let i = -r; i <= r; i++) sum += s[at(k, Math.min(len - 1, Math.max(0, i)))]; for (let i = 0; i < len; i++) { d[at(k, i)] = sum / (2 * r + 1); sum += s[at(k, Math.min(len - 1, i + r + 1))] - s[at(k, Math.max(0, i - r))] } } }; P(g, t, h, w, (y, x) => y * w + x); P(t, o, w, h, (x, y) => y * w + x); return o }

// زوايا الورقة. نجرب أكثر من طريقة (حد الورقة، ولونها) ونختار الإطار اللي داخله أفتح من خارجه على كل الجهات. null لو الورقة مالية الصورة
export function corners(src) {
  const k = 420 / Math.max(src.width, src.height), c = canvas(src.width * k, src.height * k), w = c.width, h = c.height, x = ctxOf(c); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h);
  const g = blur(slide(gray(x.getImageData(0, 0, w, h).data, w * h), w, h, 5, true), w, h, 1), n = g.length, grad = new Uint8Array(n);
  for (let y = 2; y < h - 2; y++) for (let X = 2; X < w - 2; X++) { const p = y * w + X; grad[p] = Math.min(255, Math.max(Math.abs(g[p + 2] - g[p - 2]), Math.abs(g[p + 2 * w] - g[p - 2 * w]))) }
  const t = otsu(hist(g), n), tests = [i => g[i] > t, ...[9, 13, 18, 26].map(v => i => grad[i] < v)], out = [];
  for (const on of tests) {
    const id = new Int32Array(n), st = new Int32Array(n); let m = 0, best = 0, big = 0;
    for (let y = h >> 2; y < h * .75; y += 6) for (let X = w >> 2; X < w * .75; X += 6) { const i = y * w + X; if (id[i] || !on(i)) continue; let a = 0, sp = 0; id[i] = ++m; st[sp++] = i; while (sp) { const p = st[--sp], u = p % w; a++; for (const q of [u ? p - 1 : -1, u < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < n && !id[q] && on(q)) { id[q] = m; st[sp++] = q } } if (a > big) { big = a; best = m } }
    if (big < n * .15) continue; const E = [[1e9], [-1e9], [-1e9], [1e9]]; for (let i = 0; i < n; i++) if (id[i] === best) { const X = i % w, Y = (i / w) | 0, s = X + Y, d = X - Y; if (s < E[0][0]) E[0] = [s, X, Y]; if (d > E[1][0]) E[1] = [d, X, Y]; if (s > E[2][0]) E[2] = [s, X, Y]; if (d < E[3][0]) E[3] = [d, X, Y] }
    const q = E.map(e => [e[1], e[2]]), area = Math.abs(q.reduce((s, p, i) => { const r = q[(i + 1) % 4]; return s + p[0] * r[1] - r[0] * p[1] }, 0)) / 2; if (area < n * .2 || big < area * .8 || big > area * 1.2) continue;
    const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4; let low = 1e9, sides = 0;
    q.forEach((p, i) => { const r = q[(i + 1) % 4], D = []; let nx = r[1] - p[1], ny = p[0] - r[0]; const L = Math.hypot(nx, ny); nx /= L; ny /= L; if (nx * (cx - p[0]) + ny * (cy - p[1]) < 0) { nx = -nx; ny = -ny } for (let s = .08; s < .93; s += .04) { const X = p[0] + (r[0] - p[0]) * s, Y = p[1] + (r[1] - p[1]) * s, at = d => { const u = Math.round(X + nx * d), v = Math.round(Y + ny * d); return u < 0 || v < 0 || u >= w || v >= h ? null : g[v * w + u] }, a = at(6), b = at(-9); if (a != null && b != null) D.push(a - b) } if (D.length > 6) { sides++; low = Math.min(low, D.sort((a, b) => a - b)[D.length >> 1]) } }); // جهة طالعة برا الصورة ما نحاسبها
    if (sides && low > 9) out.push({ q, s: low + sides * 4 + area / n * 10 });
  }
  if (!out.length) return null; const q = out.sort((a, b) => b.s - a.s)[0].q, edge = Math.max(w, h) * .02; if (q.every(([X, Y]) => (X < edge || X > w - edge) && (Y < edge || Y > h - edge))) return null;
  const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4; return q.map(([X, Y]) => [(X + (cx - X) * .008) / k, (Y + (cy - Y) * .008) / k]); // نكبش شوي عشان ما يدخل حد الورقة
}
// تحويل الورقة المايلة إلى مستطيل
function homo(q, W, H) {
  const A = [], S = [[0, 0], [W, 0], [W, H], [0, H]]; S.forEach(([x, y], i) => { const [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]) });
  for (let i = 0; i < 8; i++) { let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c < 9; c++) A[r][c] -= f * A[i][c] } }
  return A.map((r, i) => r[8] / r[i]);
}
export function warp(src, q, W, H) {
  const c = canvas(src.width, src.height), sw = c.width, sh = c.height; ctxOf(c).drawImage(src, 0, 0); const s = new Uint32Array(ctxOf(c).getImageData(0, 0, sw, sh).data.buffer), o = canvas(W, H), im = ctxOf(o).createImageData(W, H), d = new Uint32Array(im.data.buffer), [a, b, e, f, g, h, k, l] = homo(q, W, H);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const z = 1 / (k * x + l * y + 1), X = (a * x + b * y + e) * z, Y = (f * x + g * y + h) * z; if (X < 0 || Y < 0 || X >= sw - 1 || Y >= sh - 1) { d[i] = 0xffffffff; continue }
    const x0 = X | 0, y0 = Y | 0, u = (X - x0) * 256 | 0, v = (Y - y0) * 256 | 0, p = y0 * sw + x0, A = s[p], B = s[p + 1], C = s[p + sw], D = s[p + sw + 1], wa = (256 - u) * (256 - v), wb = u * (256 - v), wc = (256 - u) * v, wd = u * v; let r = 0xff000000;
    for (let t = 0; t < 24; t += 8) r |= ((((A >>> t) & 255) * wa + ((B >>> t) & 255) * wb + ((C >>> t) & 255) * wc + ((D >>> t) & 255) * wd) >>> 16) << t; d[i] = r;
  }
  ctxOf(o).putImageData(im, 0, 0); return o;
}
// ميلان الأسطر: الزاوية اللي تخلي الأسطر أوضح ما تكون
function skew(g, w, h) {
  const k = Math.max(1, Math.round(w / 700)), P = []; for (let y = 0; y < h; y += k) for (let x = 0; x < w; x += k) if (g[y * w + x] < 140) P.push(x / k, y / k); if (P.length < 400) return 0; const H = Math.ceil(h / k) + 200;
  const score = a => { const t = Math.tan(a * Math.PI / 180), b = new Uint32Array(H + 400); for (let i = 0; i < P.length; i += 2) { const y = Math.round(P[i + 1] - P[i] * t) + 200; if (y >= 0 && y < b.length) b[y]++ } let s = 0; for (let i = 1; i < b.length; i++) s += (b[i] - b[i - 1]) ** 2; return s };
  let best = 0, m = score(0) * 1.01; for (let a = -4; a <= 4; a += .25) { const s = score(a); if (s > m) { m = s; best = a } } for (let a = best - .2; a <= best + .2; a += .05) { const s = score(a); if (s > m) { m = s; best = a } } return best;
}
// يزيل الظل: يقسم كل نقطة على لون الورقة حولها
function flat(g, w, h) {
  const k = 8, W = Math.ceil(w / k), H = Math.ceil(h / k), s = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let j = 0; j < k; j += 2) for (let i = 0; i < k; i += 2) { const v = g[Math.min(h - 1, y * k + j) * w + Math.min(w - 1, x * k + i)]; if (v > m) m = v } s[y * W + x] = m }
  const b = blur(slide(s, W, H, 4, true), W, H, 4), o = new Uint8Array(g.length);
  for (let y = 0; y < h; y++) { const fy = Math.min(H - 1.001, Math.max(0, y / k - .5)), y0 = fy | 0, v = fy - y0; for (let x = 0; x < w; x++) { const fx = Math.min(W - 1.001, Math.max(0, x / k - .5)), x0 = fx | 0, u = fx - x0, p = y0 * W + x0, B = (b[p] * (1 - u) + b[p + 1] * u) * (1 - v) + (b[p + W] * (1 - u) + b[p + W + 1] * u) * v; o[y * w + x] = Math.min(255, g[y * w + x] / B * 262) } }
  return o;
}
// خطوط الجدول: نمسحها ونحتفظ بأماكنها، لأنها تقول لنا وين الأعمدة والصفوف
function rules(g, w, h) {
  const t = Math.min(200, otsu(hist(g), g.length) + 18), ink = new Uint8Array(g.length); for (let i = 0; i < g.length; i++) ink[i] = g[i] < t ? 1 : 0; const kill = new Uint8Array(g.length), V = new Float32Array(w), Hh = new Float32Array(h), LH = Math.round(w * .13), LV = Math.round(w * .05);
  for (let y = 1; y < h - 1; y++) for (let x = 0, r = 0, gap = 0; x <= w; x++) { const on = x < w && (ink[y * w + x] | ink[(y - 1) * w + x] | ink[(y + 1) * w + x]); if (on) { r += 1 + gap; gap = 0 } else if (r && gap < 2 && x < w) gap++; else { if (r >= LH) { for (let i = x - r - gap; i < x; i++) if (i >= 0) kill[y * w + i] |= 1; Hh[y] += r } r = 0; gap = 0 } }
  for (let x = 1; x < w - 1; x++) for (let y = 0, r = 0, gap = 0; y <= h; y++) { const p = y * w + x, on = y < h && (ink[p] | ink[p - 1] | ink[p + 1]); if (on) { r += 1 + gap; gap = 0 } else if (r && gap < 2 && y < h) gap++; else { if (r >= LV) { for (let i = y - r - gap; i < y; i++) if (i >= 0) kill[i * w + x] |= 1; V[x] += r } r = 0; gap = 0 } }
  const o = g.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (kill[y * w + x]) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h) o[Y * w + X] = 255 }
  const peaks = (A, min, d) => { const L = []; for (let i = 0; i < A.length; i++) if (A[i] > min) { const l = L.at(-1); if (l && i - l.b < d) { l.b = i; l.m = Math.max(l.m, A[i]) } else L.push({ a: i, b: i, m: A[i] }) } return L.map(l => ({ at: (l.a + l.b) / 2, len: l.m })) };
  return { g: o, vs: peaks(V, h * .12, 14), hs: peaks(Hh, w * .4, 10) };
}
export function toCanvas(g, w, h) { const c = canvas(w, h), im = ctxOf(c).createImageData(w, h), d = new Uint32Array(im.data.buffer); for (let i = 0; i < g.length; i++) d[i] = 0xff000000 | g[i] * 0x10101; ctxOf(c).putImageData(im, 0, 0); return c }

// src: صورة أو canvas. ترجع الورقة معدولة (color) ونسخة القراءة (clean)
export function prepare(src, W = 2000) {
  const q = corners(src); let c;
  if (q) { const L = (a, b) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]), r = (L(0, 3) + L(1, 2)) / (L(0, 1) + L(3, 2)); c = warp(src, q, W, Math.round(W * Math.min(2.2, Math.max(.35, r)))) }
  else { const k = W / src.width; c = canvas(W, src.height * k); const x = ctxOf(c); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height) }
  let g = gray(ctxOf(c).getImageData(0, 0, c.width, c.height).data, c.width * c.height); const a = skew(flat(g, c.width, c.height), c.width, c.height);
  if (Math.abs(a) > .08) { const d = canvas(c.width, c.height), x = ctxOf(d); x.fillStyle = '#fff'; x.fillRect(0, 0, d.width, d.height); x.translate(d.width / 2, d.height / 2); x.rotate(-a * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); c = d; g = gray(x.getImageData(0, 0, c.width, c.height).data, c.width * c.height) }
  const f = flat(g, c.width, c.height), r = rules(f, c.width, c.height); // وضوح الحبر: كم يقفز اللون عند حافة الحرف. وكم بكسل في الصورة الأصلية يقابل كل بكسل هنا
  const G = new Uint32Array(256), w = c.width; let n = 0; for (let y = 4; y < c.height - 4; y += 2) for (let x = 4; x < w - 4; x++) { const p = y * w + x; if (r.g[p] < 120) { const d = Math.max(Math.abs(r.g[p + 2] - r.g[p - 2]), Math.abs(r.g[p + 2 * w] - r.g[p - 2 * w])); G[d]++; n++ } } let s = 0, sharp = 0; for (let i = 255; i >= 0; i--) { s += G[i]; if (s > n * .3) { sharp = i; break } }
  const px = (q ? (Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) + Math.hypot(q[3][0] - q[2][0], q[3][1] - q[2][1])) / 2 : src.width) / W; return { color: c, w: c.width, h: c.height, g: r.g, vs: r.vs, hs: r.hs, angle: a, cut: !!q, sharp, px };
}
