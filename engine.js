// محرك القراءة: ملف المورد (PDF أو Excel) -> قائمة منتجات
// كل شي يصير داخل جهاز المستخدم. ما فيه رفع لأي سيرفر.
import * as pdfjs from './lib/pdf.min.mjs';
import { unzipSync, strFromU8 } from './lib/fflate.js';
pdfjs.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.mjs', import.meta.url).href;
const O = pdfjs.OPS;

// ---------- نصوص وأرقام
const AR = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;
export const digits = s => String(s ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/٬/g, ',').replace(/٫/g, '.');
const clean = s => digits(String(s ?? '').normalize('NFKC')).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u0640]/g, '').replace(/\s+/g, ' ').trim();
const CUR = '(?:ريال(?: سعودي)?|ر\\.? ?س\\.?|SAR|SR|﷼|درهم|AED|د\\.\\s?إ\\.?|QAR|ر\\.\\s?ق\\.?|US ?\\$|USD|\\$|€|EUR|جنيه(?: مصري)?|EGP|ج\\.\\s?م\\.?|L\\.?E\\.?|¥|RMB)';
const NUM = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)';
const PRICE = new RegExp(`${NUM}\\s*${CUR}(?![\\p{L}])|(?<![\\p{L}])${CUR}\\s*${NUM}`, 'giu');
const ASK = /عند الطلب|حسب الطلب|تواصل|اتصل|on request|call for|\bTBD\b/i;
const OLD = /قبل|بدل|كان|السابق|was|old|before/i;
const MOQ = /(?:أقل|اقل|الحد الأدنى|minimum|min\.?|MOQ)[^\d]{0,25}(\d+)/i;
const DIM = /\d+\s*[x×*]\s*\d+/i;
const CODE = /\b(?=[A-Z0-9-]*[A-Z])(?=[A-Z0-9-]*\d)[A-Z0-9]{1,6}(?:-[A-Z0-9]{1,8}){1,3}\b|\b[A-Z]{1,4}\d{2,7}[A-Z]?\b/;
export const toNum = s => { const m = clean(s).match(new RegExp(NUM)); return m ? parseFloat(m[1].replace(/,/g, '')) : null };
const prices = t => [...t.matchAll(PRICE)].map(m => ({ v: parseFloat((m[1] || m[2]).replace(/,/g, '')), i: m.index }));

const HEAD = {
  name: /^(?:اسم )?(?:الصنف|المنتج|البند|البيان|الاسم)$|اسم (?:الصنف|المنتج)|^(?:product|item|name|product name|item name|description of goods)$/i,
  price: /سعر|price|cost|^القيمة$/i, code: /كود|موديل|رقم الصنف|باركود|^(?:sku|code|model|ref|item no\.?|art\.?)/i,
  desc: /وصف|مواصف|تفاصيل|description|spec|details/i, moq: /كمية|MOQ|qty|minimum/i, img: /صورة|image|photo|picture/i, size: /مقاس|أبعاد|الحجم|عبوة|العبوه|الوزن|تعبئة|التعبئه|size|dimension|packing|weight/i,
};
const headOf = t => Object.keys(HEAD).find(k => HEAD[k].test(clean(t)));

// "ر.س" لازم تكون لحالها، عشان كلمة "كرسي" ما تنحسب ريال. وإذا ما فيه عملة مكتوبة نرجع فاضي وتمشي على عملة التاجر
const currency = t => { const c = { USD: /US ?\$|USD|\$/gi, CNY: /RMB|CNY|¥/gi, EUR: /€|EUR/g, EGP: /جنيه|EGP|ج\.\s?م|(?<![A-Za-z])L\.?E\.?(?![A-Za-z])/g, AED: /درهم|AED|د\.\s?إ/g, QAR: /ريال قطري|QAR|ر\.\s?ق/g, SAR: /ريال(?! قطري)|(?<!\p{L})ر\.? ?س\.?(?!\p{L})|SAR|(?<![A-Za-z])SR(?![A-Za-z])/gu }; return Object.keys(c).map(k => [k, (t.match(c[k]) || []).length]).sort((a, b) => b[1] - a[1]).find(x => x[1])?.[0] || '' };

// في الورقة المصوّرة رموز العملات تنقرا غلط، فنثق بالكلمات بس
const curOf = t => [['EGP', /جنيه|\bEGP\b/g], ['AED', /درهم|\bAED\b/g], ['QAR', /قطري|\bQAR\b/g], ['USD', /دولار|\bUSD\b/g], ['SAR', /ريال|\bSAR\b/g]].map(([k, r]) => [k, (t.match(r) || []).length]).sort((a, b) => b[1] - a[1]).find(x => x[1])?.[0] || '';
// ---------- مصفوفات
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const box = (m, x0, y0, x1, y1) => { const p = [at(m, x0, y0), at(m, x1, y0), at(m, x0, y1), at(m, x1, y1)], X = p.map(q => q[0]), Y = p.map(q => q[1]); return { x0: Math.min(...X), y0: Math.min(...Y), x1: Math.max(...X), y1: Math.max(...Y) } };
const inter = (a, b) => b ? { x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) } : a;

// يقرا تعليمات الرسم في الصفحة: مكان كل حرف، ومكان كل صورة
async function scan(page, vp) {
  const { fnArray: F, argsArray: A } = await page.getOperatorList();
  const glyphs = [], pics = [], stack = []; let last = null;
  let s = { m: vp.transform.slice(), clip: null, pat: false, fs: 1, cs: 0, ws: 0, hs: 1, rise: 0, lead: 0 }, tm = [1, 0, 0, 1, 0, 0], lm = tm.slice(), pend = false;
  const pic = b => { b = inter(b, s.clip); b = inter(b, { x0: 0, y0: 0, x1: vp.width, y1: vp.height }); if (b.x1 - b.x0 > 28 && b.y1 - b.y0 > 28) pics.push(b) };
  for (let i = 0; i < F.length; i++) {
    const a = A[i];
    switch (F[i]) {
      case O.save: stack.push({ ...s }); break;
      case O.restore: if (stack.length) s = stack.pop(); break;
      case O.transform: s.m = mul(s.m, a); break;
      case O.paintFormXObjectBegin: stack.push({ ...s }); if (a?.[0]) s.m = mul(s.m, a[0]); break;
      case O.paintFormXObjectEnd: if (stack.length) s = stack.pop(); break;
      case O.clip: case O.eoClip: pend = true; break;
      case O.constructPath: {
        const mm = a[2]; if (!mm) { pend = false; break }
        last = box(s.m, mm[0], mm[1], mm[2], mm[3]);
        if (pend) { s.clip = inter(last, s.clip); pend = false }
        else if (s.pat && [O.fill, O.eoFill, O.fillStroke, O.eoFillStroke].includes(a[0])) pic(last);
        break;
      }
      case O.setFillColorN: s.pat = a?.[0] === 'TilingPattern' || a?.[0] === 'Shading' ? a[0] === 'TilingPattern' : false; break;
      case O.setFillRGBColor: case O.setFillColor: case O.setFillGray: case O.setFillCMYKColor: s.pat = false; break;
      case O.paintImageXObject: case O.paintInlineImageXObject: pic(box(s.m, 0, 0, 1, 1)); break;
      case O.beginText: tm = [1, 0, 0, 1, 0, 0]; lm = tm.slice(); break;
      case O.setFont: s.fs = a[1]; break;
      case O.setCharSpacing: s.cs = a[0]; break;
      case O.setWordSpacing: s.ws = a[0]; break;
      case O.setHScale: s.hs = a[0] / 100; break;
      case O.setTextRise: s.rise = a[0]; break;
      case O.setLeading: s.lead = -a[0]; break;
      case O.setTextMatrix: tm = Array.from(a.length === 1 ? a[0] : a); lm = tm.slice(); break;
      case O.moveText: lm = mul(lm, [1, 0, 0, 1, a[0], a[1]]); tm = lm.slice(); break;
      case O.setLeadingMoveText: s.lead = a[1]; lm = mul(lm, [1, 0, 0, 1, a[0], a[1]]); tm = lm.slice(); break;
      case O.nextLine: lm = mul(lm, [1, 0, 0, 1, 0, s.lead]); tm = lm.slice(); break;
      case O.showText: {
        const full = mul(s.m, tm); let x = 0;
        for (const g of a[0]) {
          if (typeof g === 'number') { x -= g / 1000 * s.fs * s.hs; continue }
          if (!g) continue;
          const w = g.width / 1000 * s.fs * s.hs, u = g.unicode || '';
          const p = at(full, x, s.rise), q = at(full, x + w, s.rise), h = Math.hypot(full[2], full[3]) * Math.abs(s.fs);
          if (u.trim()) glyphs.push({ u, c: s.clip && s.clip.x1 - s.clip.x0 < vp.width * .6 ? s.clip : null, x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), y: p[1], h });
          x += w + (s.cs + (g.isSpace ? s.ws : 0)) * s.hs;
        }
        tm = mul(tm, [1, 0, 0, 1, x, 0]);
      }
    }
  }
  return { glyphs, pics };
}

// يجمع الحروف في أسطر، ويرتب العربي من اليمين والأرقام من اليسار
function toSegments(all) {
  const cells = new Map(); for (const g of all) { const k = g.c ? [g.c.x0, g.c.x1, g.c.y0, g.c.y1].map(Math.round).join() : ''; cells.has(k) ? cells.get(k).push(g) : cells.set(k, [g]) }
  return [...cells.values()].flatMap(gs => lineUp(gs).map(s => gs[0].c ? { ...s, x0: Math.max(s.x0, gs[0].c.x0), x1: Math.min(s.x1, gs[0].c.x1) } : s)).filter(s => s.x1 > s.x0);
}
function lineUp(glyphs) {
  const lines = [];
  for (const g of glyphs.slice().sort((a, b) => a.y - b.y)) {
    const l = lines.findLast(l => Math.abs(l.y - g.y) < Math.min(l.h, g.h) * .3);
    if (l) { l.g.push(g); l.h = Math.max(l.h, g.h) } else lines.push({ y: g.y, h: g.h, g: [g] });
  }
  const out = [];
  for (const l of lines) {
    l.g.sort((a, b) => a.x0 - b.x0); let cur = [];
    const flush = () => { if (cur.length) out.push(seg(cur, l)); cur = [] };
    for (const g of l.g) { if (cur.length && g.x0 - Math.max(...cur.slice(-3).map(c => c.x1)) > l.h * 1.05) flush(); cur.push(g) }
    flush();
  }
  return out;
}
function seg(gs, l) {
  const words = []; // كلمات من اليسار لليمين
  for (const g of gs) { const w = words.at(-1); if (w && g.x0 - w.x1 < l.h * .13) { w.g.push(g); w.x1 = Math.max(w.x1, g.x1) } else words.push({ g: [g], x1: g.x1 }) }
  const txt = words.map(w => {
    const isA = w.g.some(g => AR.test(g.u) && !/[٠-٩]/.test(g.u)); if (!isA) return { a: false, t: w.g.map(g => g.u).join('') };
    let t = '', run = []; const fl = () => { t += run.reverse().map(g => g.u).join(''); run = [] };
    for (const g of w.g.slice().reverse()) { if (/[0-9٠-٩A-Za-z.,%/-]/.test(g.u) && !AR.test(g.u.replace(/[٠-٩]/g, ''))) run.push(g); else { fl(); t += g.u } } fl();
    return { a: true, t };
  });
  const rtl = txt.some(w => w.a); let order = txt;
  if (rtl) { order = []; let run = []; for (const w of txt.slice().reverse()) { if (w.a) { order.push(...run.reverse(), w); run = [] } else run.push(w) } order.push(...run.reverse()) }
  return { t: clean(order.map(w => w.t).join(' ')).replace(/ ([،,.:؛)])/g, '$1'), x0: gs[0].x0, x1: Math.max(...gs.map(g => g.x1)), y: l.y, y0: l.y - l.h * .8, y1: l.y + l.h * .25, h: l.h, w: words.map((w, i) => ({ t: txt[i].t, x0: w.g[0].x0, x1: w.x1 })) };
}

// عنوانين متلاصقين في سطر واحد ("سعر الجملة" و"الكمية"): نفصلهم إذا كل كلمة تدل على عمود مختلف
function heads(q) {
  const k = headOf(q.t), W = (q.w || []).map(w => ({ ...w, k: headOf(w.t) })); if (new Set(W.map(w => w.k).filter(Boolean)).size < 2) return k ? [{ x: mid(q), x0: q.x0, x1: q.x1, k }] : [];
  const out = []; for (const w of W.sort((a, b) => b.x0 - a.x0)) { const l = out.at(-1); if (l && (!w.k || w.k === l.k || w.k !== 'img' && l.x0 - w.x1 < q.h * .45)) { l.x0 = w.x0; l.k ??= w.k } else out.push({ k: w.k, x0: w.x0, x1: w.x1 }) }
  return out.filter(c => c.k).map(c => ({ ...c, x: mid(c) }));
}
// ---------- من الأسطر والصور إلى منتجات
// بُعد النص عن العمود: بالنص أو بالحافة، لأن الخلايا غالباً محاذاتها يمين والرأس أعرض منها
const away = (s, c) => Math.min(Math.abs(mid(s) - c.x), c.x1 == null ? 1e9 : Math.abs(s.x1 - c.x1) + .5, c.x0 == null ? 1e9 : Math.abs(s.x0 - c.x0) + .5);
const mid = b => (b.x0 + b.x1) / 2, midY = b => (b.y0 + b.y1) / 2;
function assign(mode, pics, segs) {
  const groups = pics.map(() => []), left = [];
  for (const s of segs) {
    let best = -1, bd = 1e9;
    pics.forEach((p, i) => {
      const W = p.x1 - p.x0, H = p.y1 - p.y0; let d = 1e9;
      if (mode === 'side') { const over = Math.max(p.y0 - midY(s), midY(s) - p.y1, 0); if (over < H * .28) d = over * 6 + Math.max(p.x0 - s.x1, s.x0 - p.x1, 0) }
      else {
        const dx = Math.max(p.x0 - mid(s), mid(s) - p.x1, 0); if (dx > W * .3) return;
        const dy = mode === 'below' ? s.y0 - p.y1 : p.y0 - s.y1;
        const blocked = pics.some(q => q !== p && Math.abs(mid(q) - mid(p)) < W * .5 && (mode === 'below' ? q.y0 > p.y1 - 4 && q.y0 < s.y0 : q.y1 < p.y0 + 4 && q.y1 > s.y1));
        if (dy > -s.h && dy < H * 1.6 && !blocked) d = dy + dx * 2;
      }
      if (d < bd) { bd = d; best = i }
    });
    if (best >= 0) groups[best].push(s); else left.push(s);
  }
  const ok = groups.filter(g => g.some(s => prices(s.t).length || ASK.test(s.t) || CODE.test(s.t))).length;
  return { groups, left, score: ok * 10 - left.filter(s => prices(s.t).length).length * 4 + (1 - left.length / (segs.length || 1)) * 8 };
}
function build(segs, cols) {
  const p = { name: '', desc: '', code: '', price: null, moq: null, flags: [] }, use = []; let old = null;
  segs = segs.slice().sort((a, b) => Math.abs(a.y - b.y) < 3 ? b.x1 - a.x1 : a.y - b.y);
  const found = []; let ask = false;
  // الكود: العمود المخصص له، ثم المسبوق بكلمة كود، ثم السطر اللي كله كود، ثم أي شي يشبهه
  const colOf = s => cols && cols.reduce((b, c) => { const d = away(s, c); return d < b.d ? { d, k: c.k } : b }, { d: 1e9 }).k;
  const cds = segs.filter(s => CODE.test(s.t)), codeSeg = segs.find(s => colOf(s) === 'code') || cds.find(s => /كود|موديل|code|model|item no|ref/i.test(s.t)) || cds.find(s => s.t.match(CODE)[0].length > s.t.length - 2) || cds.find(s => /-/.test(s.t.match(CODE)[0]));
  for (const s of segs) {
    const col = colOf(s);
    let t = s.t; const pr = prices(t);
    if (pr.length) { pr.forEach((q, i) => found.push({ v: q.v, old: OLD.test(t.slice(i ? pr[i - 1].i : 0, q.i + 2)) })); t = t.replace(PRICE, '').replace(/السعر|الآن|قبل|بعد|بدل|price|now|was|FOB|EXW|CIF|\/ ?(?:pcs?|unit|set|حبة|قطعة)|للحبة|[:\-–\/]/gi, '').trim(); if (t.length < 3) continue }
    else if (col === 'price' && toNum(t) != null && !DIM.test(t)) { found.push({ v: toNum(t), bare: true }); continue }
    if (ASK.test(t) && t.length < 30 && !(col === 'desc')) { ask = true; continue }
    const mq = t.match(MOQ); if (mq) { p.moq = +mq[1]; continue }
    if (col === 'moq' && /^\d+$/.test(t)) { p.moq = +t; continue }
    if (codeSeg === s) { const cd = t.match(CODE)?.[0] || t; p.code = cd; t = t.replace(cd, '').replace(/كود|موديل|رقم|code|model|item no\.?|[:#]/gi, '').trim(); if (t.length < 3) continue }
    use.push({ ...s, t, col });
  }
  const sure = found.some(f => !f.old && !f.bare), cur = found.filter(f => !f.old && !(sure && f.bare)); old = found.find(f => f.old)?.v ?? null;
  if (cur.length) p.price = cur.length > 1 ? Math.min(...cur.map(f => f.v)) : cur[0].v;
  if (cur.length > 1) p.flags.push('لقيت أكثر من سعر'); else if (old && cur.length) p.flags.push(`فيه سعر قديم ${old.toLocaleString('en')}`);
  if (p.price == null) p.flags.push(ask ? 'المورد كاتب: السعر عند الطلب' : 'ما لقيت السعر');
  const named = use.filter(s => s.col === 'name'), top = Math.max(0, ...use.map(s => s.h)), big = named.length ? named : use.filter(s => s.h > top * .97 && (use.every(q => q.h > top * .97) ? s === use[0] : true));
  p.name = big.map(s => s.t).join(' '); p.desc = use.filter(s => !big.includes(s)).map(s => s.t).join('، ').replace(/،،/g, '،');
  if (p.name.length < 3) p.flags.push('الاسم ناقص');
  return p;
}

// خلية الكود أو السعر إذا انكسرت على سطرين نرجعها سطر واحد: "CB-" وتحته "052"، أو "السعر عند" وتحته "الطلب"
function unwrap(segs, cols) {
  const near = s => cols.reduce((b, c) => { const d = away(s, c); return d < b.d ? { d, k: c.k } : b }, { d: 1e9 }).k, drop = new Set(), out = new Map();
  for (const k of ['code', 'price']) {
    let last = null; for (const s of segs.filter(s => near(s) === k).sort((a, b) => a.y - b.y)) {
      const gap = last && s.y - last.y; if (last && gap > 2 && gap < last.h * 1.9 && (k === 'code' ? /[-/_]$/.test(last.t) || /^[-/_]/.test(s.t) || !/\d/.test(last.t) && /^\d+$/.test(s.t) : !prices(last.t).length && !prices(s.t).length && (ASK.test(last.t + ' ' + s.t) || toNum(last.t) != null !== (toNum(s.t) != null)))) {
        const m = { ...last, t: k === 'code' ? last.t + s.t : last.t + ' ' + s.t, x0: Math.min(last.x0, s.x0), x1: Math.max(last.x1, s.x1), y1: s.y1 }; drop.add(s); out.set(last.o || last, m); m.o = last.o || last; last = m;
      } else last = s;
    }
  }
  return segs.filter(s => !drop.has(s)).map(s => out.get(s) || s);
}

export async function readPdf(data, onStep = () => { }) {
  const doc = await pdfjs.getDocument({ data, verbosity: 0, isEvalSupported: false }).promise, pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    onStep(`أقرا صفحة ${n} من ${doc.numPages}`, n / doc.numPages * .5);
    const page = await doc.getPage(n), vp = page.getViewport({ scale: 1 }), r = await scan(page, vp);
    pages.push({ page, vp, pics: r.pics, segs: toSegments(r.glyphs) });
  }
  // يشيل الترويسة والتذييل: نفس النص في نفس المكان في أكثر من صفحة
  const key = s => s.t.replace(/\d/g, '#') + Math.round(s.y / 4), seen = {};
  pages.forEach(p => new Set(p.segs.map(key)).forEach(k => seen[k] = (seen[k] || 0) + 1));
  const pk = b => [b.x0, b.y0, b.x1, b.y1].map(v => Math.round(v / 3)).join(), ps = {};
  pages.forEach(p => p.pics.forEach(b => ps[pk(b)] = (ps[pk(b)] || 0) + 1));
  const out = [], shots = []; let scanned = 0, carry = null;
  for (const [i, pg] of pages.entries()) {
    onStep(`أربط الصور بالمنتجات، صفحة ${i + 1}`, .5 + (i + 1) / pages.length * .5);
    if (pg.segs.length < 2 && pg.pics.length) { scanned++; shots.push([i, pg]); continue }
    const area = pg.vp.width * pg.vp.height;
    let pics = pg.pics.filter(b => (b.x1 - b.x0) * (b.y1 - b.y0) < area * .55 && !(pages.length > 2 && ps[pk(b)] > pages.length * .6 && b.y1 < pg.vp.height * .15));
    pics = pics.filter((b, j) => !pics.some((c, k) => k !== j && c.x0 <= b.x0 + 2 && c.y0 <= b.y0 + 2 && c.x1 >= b.x1 - 2 && c.y1 >= b.y1 - 2 && (k < j || c.x1 - c.x0 > b.x1 - b.x0 + 4)));
    let segs = pg.segs.filter(s => !(seen[key(s)] > 1 && (s.y > pg.vp.height * .9 || s.y < pg.vp.height * .08)));
    // عنوان القسم: أكبر خط في الصفحة ويتكرر مرة وحدة
    const tall = Math.max(0, ...segs.map(s => s.h)), ttl = segs.filter(s => s.h > tall * .97); let cat = '';
    if (ttl.length === 1 && segs.some(s => s !== ttl[0]) && tall > 1.18 * Math.max(...segs.filter(s => s !== ttl[0]).map(s => s.h)) && !prices(ttl[0].t).length) { cat = /قائمة|أسعار|كتالوج|price list|catalog/i.test(ttl[0].t) ? '' : ttl[0].t; segs = segs.filter(s => s !== ttl[0]) }
    // رأس الجدول، إذا فيه
    let cols = null, hy = -1;
    for (const s of segs) { const row = segs.filter(q => Math.abs(q.y - s.y) < 4), k = row.flatMap(heads); if (new Set(k.map(q => q.k)).size >= 3) { cols = k; hy = s.y; break } }
    if (cols) { segs = segs.filter(s => s.y > hy + 4); carry = { cols, w: pg.vp.width } }
    else if (carry && carry.w === pg.vp.width && segs.filter(s => carry.cols.some(c => c.k === 'code' && s.x0 - 40 < c.x && s.x1 + 40 > c.x) && CODE.test(s.t)).length > 1) cols = carry.cols; // جدول يكمل من صفحة قبلها
    if (cols) segs = unwrap(segs, cols);
    // صف عنوان قسم داخل الجدول: لحاله في السطر وتحت عمود الصورة
    const marks = cols ? segs.filter(s => s.t.length < 40 && !/\d/.test(s.t) && !segs.some(q => q !== s && Math.abs(q.y - s.y) < 5) && cols.reduce((b, c) => away(s, c) < b.d ? { d: away(s, c), k: c.k } : b, { d: 1e9 }).k === 'img') : [];
    segs = segs.filter(s => !marks.includes(s));
    const best = pics.length ? ['below', 'side', 'above'].filter(m => !cols || m === 'side').map(m => assign(m, pics, segs)).reduce((a, b) => b.score > a.score ? b : a) : { groups: [], left: segs, score: 0 };
    const items = [];
    best.groups.forEach((g, k) => { if (g.some(s => prices(s.t).length || ASK.test(s.t) || CODE.test(s.t))) items.push({ ...build(g, cols), box: pics[k], y: pics[k].y0, x: pics[k].x1 }) });
    // صفوف فيها سعر بدون صورة
    const rest = best.left.slice();
    for (const s of best.left) if (rest.includes(s) && (cols ? prices(s.t).length || cols.some(c => c.k === 'price' && Math.abs(c.x - mid(s)) < 30 && toNum(s.t) != null) : prices(s.t).length && s.t.length < 60)) {
      const row = rest.filter(q => Math.abs(q.y - s.y) < s.h * (cols ? 1.4 : .8)); row.forEach(q => rest.splice(rest.indexOf(q), 1));
      const it = build(row, cols); if (it.name.length > 2 && (cols || it.code || row.length > 1)) { it.flags.push('بدون صورة'); items.push({ ...it, y: s.y, x: s.x1 }) }
    }
    if (!items.length) continue;
    items.sort((a, b) => Math.abs(a.y - b.y) < 20 ? b.x - a.x : a.y - b.y);
    if (marks.length) items.forEach(it => it.cat = marks.filter(m => m.y < it.y + 12).at(-1)?.t || out.at(-1)?.cat || cat);
    const small = Math.min(...items.filter(i => i.box).map(i => i.box.x1 - i.box.x0), 300), sc = Math.max(2.2, Math.min(5, 480 / small)), vp = pg.page.getViewport({ scale: sc }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
    await pg.page.render({ canvas: cv, canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    for (const it of items) { if (it.box) it.img = crop(cv, it.box, sc); delete it.box; delete it.x; delete it.y; it.src = `صفحة ${i + 1}`; it.cat = it.cat || cat; out.push(it) }
    cv.width = 0;
  }
  // صفحات مصوّرة بالسكانر: نرسمها ونقراها قراءة صورة
  let poor = 0, txt = ''; if (shots.length) { const { readSheet } = await import('./ocr.js'); for (const [k, [i, pg]] of shots.entries()) { const vp = pg.page.getViewport({ scale: Math.min(4, 2200 / pg.vp.width) }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; await pg.page.render({ canvas: cv, canvasContext: cv.getContext('2d'), viewport: vp }).promise; const r = await readSheet(cv, (t, q) => onStep(shots.length > 1 ? `صفحة ${k + 1} من ${shots.length}: ${t}` : t, (k + q) / shots.length)); cv.width = 0; r.items.forEach(it => out.push({ ...it, src: `صفحة ${i + 1}` })); if (r.items.length) scanned--; if (r.poor) poor++; txt += ' ' + r.text } }
  return { items: out, scanned, poor, ocr: shots.length > 0 && out.some(i => i.strip), pages: pages.length, cur: currency(pages.flatMap(p => p.segs.map(s => s.t)).join(' ')) || curOf(txt) };
}
function crop(cv, b, sc) {
  const w = (b.x1 - b.x0) * sc, h = (b.y1 - b.y0) * sc, k = Math.min(1, 640 / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(cv, b.x0 * sc + 1, b.y0 * sc + 1, w - 2, h - 2, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .84);
}

// ---------- Excel
export async function readXlsx(buf, onStep = () => { }) {
  onStep('أقرا الجدول', .3);
  const wb = XLSX.read(buf, { type: 'array', cellDates: true }), out = []; let files = {}; try { files = unzipSync(new Uint8Array(buf)) } catch { }
  const xml = p => files[p] && new DOMParser().parseFromString(strFromU8(files[p]), 'application/xml');
  const rels = p => { const m = {}; xml(p)?.querySelectorAll('Relationship').forEach(r => m[r.getAttribute('Id')] = r.getAttribute('Target')); return m };
  const res = (base, t) => { if (t.startsWith('/')) return t.slice(1); const a = base.split('/').slice(0, -1); t.split('/').forEach(x => x === '..' ? a.pop() : a.push(x)); return a.join('/') };
  for (const [si, name] of wb.SheetNames.entries()) {
    const ws = wb.Sheets[name]; if (!ws['!ref']) continue;
    const r0 = XLSX.utils.decode_range(ws['!ref']).s.r, rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: true });
    let hi = -1, map = {};
    for (let r = 0; r < Math.min(rows.length, 25); r++) { const m = {}; rows[r].forEach((c, i) => { const k = headOf(c); if (k && !(k in m)) m[k] = i }); if (Object.keys(m).length >= 2 && Object.keys(m).length > Object.keys(map).length) { map = m; hi = r } }
    if (hi < 0) continue;
    // الصور المثبتة على الصفوف
    const pic = {}, sp = `xl/worksheets/sheet${si + 1}.xml`, sr = rels(`xl/worksheets/_rels/sheet${si + 1}.xml.rels`);
    for (const t of Object.values(sr)) if (/drawing\d+\.xml$/.test(t)) {
      const dp = res(sp, t), dr = rels(dp.replace(/([^/]+)$/, '_rels/$1.rels'));
      for (const a of xml(dp)?.documentElement.children || []) { const f = [...a.children].find(c => c.localName === 'from'), row = +([...f?.children || []].find(c => c.localName === 'row')?.textContent ?? -1), bl = [...a.getElementsByTagName('*')].find(e => e.localName === 'blip'), id = bl && [...bl.attributes].find(x => x.localName === 'embed')?.value, mp = id && dr[id] && res(dp, dr[id]); if (row >= 0 && mp && files[mp]) pic[row] = `data:image/${/png$/i.test(mp) ? 'png' : 'jpeg'};base64,${btoa(Array.from(files[mp], b => String.fromCharCode(b)).join(''))}` }
    }
    let cat = ''; for (let r = hi + 1; r < rows.length; r++) {
      const c = k => k in map ? clean(rows[r][map[k]]) : '', nm = c('name'), pr = c('price'), full = rows[r].map(clean).filter(Boolean); if (full.length === 1 && !pr) { cat = full[0]; continue } if (!nm && !c('code')) continue;
      if (!pr && !c('code') && !c('desc')) { cat = nm; continue } // صف عنوان قسم
      const it = { name: nm, desc: [c('desc'), c('size')].filter(Boolean).join('، '), code: c('code'), price: toNum(pr), moq: toNum(c('moq')), flags: [], img: pic[r + r0], src: `صف ${r + r0 + 1}`, cat };
      if (it.price == null) it.flags.push(ASK.test(pr) ? 'المورد كاتب: السعر عند الطلب' : 'ما لقيت السعر'); if (!it.img) it.flags.push('بدون صورة'); if (nm.length < 3) it.flags.push('الاسم ناقص');
      out.push(it);
    }
  }
  onStep('خلصت', 1); return { items: out, scanned: 0, pages: wb.SheetNames.length, cur: currency(wb.SheetNames.map(n => XLSX.utils.sheet_to_csv(wb.Sheets[n])).join(' ')) };
}
const isPic = (h, name) => h[0] === 0xff && h[1] === 0xd8 || h[0] === 0x89 && h[1] === 0x50 || h[0] === 0x52 && h[1] === 0x49 && h[8] === 0x57 || h[4] === 0x66 && h[5] === 0x74 && h[6] === 0x79 || /\.(jpe?g|png|webp|heic|heif|avif|bmp)$/i.test(name);
export async function readFile(name, buf, onStep) { const h = new Uint8Array(buf.slice(0, 12)); if (isPic(h, name)) { const { readImage } = await import('./ocr.js'), r = await readImage(new Blob([buf]), onStep); return { items: r.items, scanned: r.items.length ? 0 : 1, poor: r.poor ? 1 : 0, ocr: true, pages: 1, cur: curOf(r.text) } } return h[0] === 0x25 && h[1] === 0x50 ? readPdf(new Uint8Array(buf), onStep) : readXlsx(buf, onStep) }
