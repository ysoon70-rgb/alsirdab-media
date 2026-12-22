// قراءة ورقة الأسعار المصوّرة (سكانر أو جوال) -> قائمة منتجات. كل شي داخل جهاز المستخدم، والصورة ما تطلع منه.
import { prepare, toCanvas } from './prep.js';
import { classify, SIZE } from './indic.js';
export const _ = {}; const L = f => new URL('./lib/ocr/' + f, import.meta.url).href, pad = 24;

// ---------- القارئ: ينزل مرة وحدة ويبقى محفوظ في المتصفح
let W; const workers = say => W ??= (async () => {
  const { createWorker } = (await import('./lib/ocr/tesseract.esm.min.js')).default, o = { workerPath: L('worker.min.js'), corePath: L('').replace(/\/$/, ''), langPath: L('').replace(/\/$/, ''), workerBlobURL: false, gzip: true };
  const mk = l => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('network timeout')), 120000), bad = e => { clearTimeout(t); no(new Error('network ' + (e?.message || e))) }; createWorker(l, 1, { ...o, logger: m => W?.on?.(l, m), errorHandler: bad }).then(async w => { await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }); clearTimeout(t); ok(w) }, bad) });
  say('أجهز القارئ، أول مرة بس ياخذ وقت', .05); return Promise.all([mk('ara'), mk('eng')]);
})().catch(e => { W = null; throw e });
const wordsOf = (d, K) => (d.blocks || []).flatMap(b => b.paragraphs).flatMap(p => p.lines).flatMap(l => l.words).map(w => ({ t: w.text, c: w.confidence, x0: (w.bbox.x0 - pad) / K, x1: (w.bbox.x1 - pad) / K, y0: (w.bbox.y0 - pad) / K, y1: (w.bbox.y1 - pad) / K }));

// ---------- أدوات
const AR = /[\u0621-\u064A]/, IND = /[٠-٩]/, dg = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[٫]/g, '.').replace(/٬/g, ','), tidy = s => s.normalize('NFKC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u0640]/g, '').trim();
const nz = s => s.replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\d]/gu, '').toLowerCase();
const mid = b => (b.x0 + b.x1) / 2, my = b => (b.y0 + b.y1) / 2, med = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0, share = (a, f) => a.length ? a.filter(f).length / a.length : 0;
const lap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) / Math.min(a.x1 - a.x0, b.x1 - b.x0);
// رقم مكتوب: 1,365.80 أو 62,58 أو ٦٢٫٥٨
function num(s) { s = dg(tidy(s)).replace(/^[^\d]+|[^\d]+$/g, '').replace(/[،,](?=\d{3}(?!\d))/g, '').replace(/[،,:;']/g, '.'); return /^\d+(\.\d{1,3})?$/.test(s) ? { v: parseFloat(s), d: (s.split('.')[1] || '').length } : null }
const CUR = /^(?:ريال|.?ر\.?س\.?|[\d٠-٩]{1,2}س|SAR|SR|S\.R\.?|جنيه|ج\.?م\.?|EGP|LE|درهم|AED|QAR)$/i, CODE = /^(?=.*\d)(?=.*[A-Z])[A-Z0-9]{1,8}(?:[-/][A-Z0-9]{1,8}){0,3}$|^\d{6,14}$/;
const lev = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q } return p[b.length] };
const KEY = { price: 'سعر السعر الثمن price', tot: 'الاجمالي اجمالي المجموع مجموع القيمه الصافي total amount', vat: 'الضريبه ضريبه vat', qty: 'الكميه كميه qty quantity', box: 'العدد عدد بالكرتون التعبئه تعبئه الحبات الشده packing', no: 'مسلسل التسلسل serial', code: 'الكود كود الباركود باركود الموديل code sku item', name: 'الصنف صنف المنتج البيان الاسم اسم المنتجات الاصناف product description name', desc: 'الوصف المواصفات التفاصيل الوحده الحجم الوزن المقاس unit size' };
for (const k in KEY) KEY[k] = KEY[k].split(' ').map(nz);
const headOf = t => { const w = tidy(t).split(/\s+/).map(nz).filter(Boolean); if (w.length === 1 && w[0] === 'م') return 'no'; for (const f of [(a, b) => a === b, (a, b) => b.length > 3 && a.length > 3 && lev(a, b) <= (b.length > 6 ? 2 : 1)]) for (const k in KEY) if (w.some(a => KEY[k].some(b => f(a, b)))) return k };
const FOOT = /^(?:ال)?(?:اجمالي|مجموع|ضريبه|صافي|خصم|المبلغ|اسعار|ملاحظ|total|subtotal|vat|net|discount)/;

// يقسم مدى أفقي إلى أعمدة: القطع المتداخلة عمود واحد
function bands(B, gap) { const o = []; for (const b of B.slice().sort((a, c) => a.x0 - c.x0)) { const l = o.at(-1); if (l && b.x0 < l.x1 + gap) { l.x1 = Math.max(l.x1, b.x1); l.b.push(b) } else o.push({ x0: b.x0, x1: b.x1, b: [b] }) } return o }

export function table(ara, eng, P, ind, west) {
  const lim = w => w.x1 - w.x0 > 3 && w.y1 - w.y0 > 6 && w.y1 - w.y0 < P.h * .05 && w.x0 > -5 && w.x1 < P.w + 5; ara = ara.filter(lim).map(w => ({ ...w, t: tidy(w.t) })); eng = eng.filter(lim).map(w => ({ ...w, t: tidy(w.t) })); ara = ara.sort((a, b) => b.c - a.c).filter((w, i, A) => !A.slice(0, i).some(q => lap(q, w) > .6 && Math.abs(my(q) - my(w)) < (q.y1 - q.y0) * .6 && AR.test(q.t)));
  const lat0 = eng.filter(w => /^[A-Za-z][A-Za-z&'.-]{2,}$/.test(w.t) && w.c > 80 && !CUR.test(w.t)), EN = !ind && lat0.length > 5 && lat0.length > ara.filter(w => /[\u0621-\u064A]{3}/.test(w.t) && w.c > 78).length * 1.3; if (EN) ara = []; // ورقة إنجليزية
  // الأرقام: نقارن قراءة العربي بقراءة الإنجليزي في نفس المكان
  const same = (a, b) => lap(a, b) > .45 && Math.abs(my(a) - my(b)) < Math.max(a.y1 - a.y0, b.y1 - b.y0) * .6, same2 = (a, b) => Math.abs(my(a) - my(b)) < Math.max(a.y1 - a.y0, b.y1 - b.y0) * .7, nums = (ind || []).map(w => ({ ...w })), taken = new Set();
  const indic = ara.filter(w => IND.test(w.t) && num(w.t)).length > eng.filter(w => num(w.t) && w.c > 60).length * .7;
  if (ind) for (const w of ara) if (nums.some(q => same(q, w) || (lap(q, w) > .5 && same2(q, w)))) taken.add(w); if (ind) ara = ara.filter(w => !taken.has(w)); // خلايا قراها قارئ الأرقام الهندية
  for (const w of ara) { const n = num(w.t); if (n && IND.test(w.t) && !AR.test(w.t) && !nums.some(q => same(q, w))) { nums.push({ ...w, n, sure: w.c > 80 }); taken.add(w) } }
  const word = ara.filter(w => /[\u0621-\u064A]{2}/.test(w.t) && w.c > 25);
  for (const w of eng) { const n = num(w.t); if (!n || !/^[^A-Za-z]*$/.test(w.t) || nums.some(q => same(q, w)) || word.some(q => lap(q, w) > .3 && same2(q, w) && (w.c < 80 || q.c > w.c))) continue; if ((indic || ind) && w.c < 75) continue; const a = ara.find(q => same(q, w) && !AR.test(q.t)), m = a && num(a.t); if (w.c < 30 && !m) continue; nums.push({ ...w, n, at: m && a.c > 50 && a.t, alt: m, sure: w.c > 90 && (w.alt2 ? w.alt2.v === n.v : true) || (m?.v === n.v && w.c > 70) || (w.alt2?.v === n.v && w.c >= 85) }); if (a) taken.add(a) }
  for (const w of ara) if (!taken.has(w) && !AR.test(w.t)) { const n = num(w.t); if (n && w.c > 40 && !nums.some(q => same(q, w))) nums.push({ ...w, n, sure: w.c > 90 }) }
  for (const q of west || []) { if (EN && lat0.some(a => Math.abs(my(a) - my(q)) < 14 && Math.max(a.x0 - q.x1, q.x0 - a.x1) < 22)) continue; const w = nums.find(n => lap(n, q) > .5 && same2(n, q)); if (!w) { if (q.c > 60 && !word.some(a => lap(a, q) > .3 && same2(a, q) && a.c > 60)) nums.push({ ...q, c: Math.min(q.c, 80), sure: false }) } else if (w.n.v === q.n.v) { w.sure = true; w.c = Math.max(w.c, 85); w.x0 = q.x0; w.x1 = q.x1 } else if (w.c < 60 && q.c > 85) { w.alt = w.n; w.n = q.n; w.t = q.t; w.sure = false } else if (q.c > 85) w.sure = false }
  const codes = eng.filter(w => CODE.test(w.t.replace(/[.,]$/, '')) && !/^\d+(?:KG|G|GM|L|ML|LTR|PCS)$/i.test(w.t) && w.c > 30 && !(num(w.t) && w.t.length < 6)), txt = ara.filter(w => (AR.test(w.t) || /^م$/.test(w.t)) && !CUR.test(w.t) && !(/\d|[٠-٩]/.test(w.t) || w.c < 45 ? nums.some(n => n.c >= (w.c < 45 ? 30 : 50) && lap(n, w) > .5 && same2(n, w)) : false)), lat = EN ? eng.filter(w => /[A-Za-z]/.test(w.t) && w.c > 25 && !CUR.test(w.t)) : lat0;

  const H = med([...txt, ...nums].map(w => w.y1 - w.y0)) || 30, cut = P.vs.filter(v => v.len > P.h * .15).map(v => v.at), split = (a, b) => cut.some(x => x > Math.min(a.x1, b.x1) - 4 && x < Math.max(a.x0, b.x0) + 4);

  // الصفوف: بين خطوط الجدول لو موجودة، وإلا بقرب الكلمات من بعض
  const all = [...txt, ...nums, ...codes, ...lat], hs = P.hs.map(h => h.at).sort((a, b) => a - b), big = hs.length > 4 && hs.length > new Set(nums.map(n => Math.round(my(n) / H / 1.2))).size * .55; let rows = [];
  if (big) { const ln = [-1, ...hs, P.h + 1]; rows = ln.slice(1).map((y, i) => ({ y0: ln[i], y1: y, w: all.filter(w => my(w) > ln[i] && my(w) <= y) })).filter(r => r.w.length) }
  if (!big || rows.some(r => r.w.length > 30)) { rows = []; for (const w of all.sort((a, b) => my(a) - my(b))) { const l = rows.at(-1); if (l && my(w) - l.y < H * .62) { l.w.push(w); l.y = med(l.w.map(my)) } else rows.push({ y: my(w), w: [w] }) } }
  for (const r of rows) { r.y = med(r.w.map(my)); r.nums = r.w.filter(w => nums.includes(w)); r.txt = r.w.filter(w => txt.includes(w)); r.codes = r.w.filter(w => codes.includes(w)) }
  // رقم لحاله في خليته، مو جزء من اسم زي "1.5 لتر"
  const alone = (n, r) => !(EN ? r.w.filter(w => lat.includes(w)) : r.txt).some(t => (Math.max(t.x0 - n.x1, n.x0 - t.x1) < H * 1.1) && !split(t, n)) && !r.codes.some(c => lap(c, n) > .3);
  for (const r of rows) r.lone = r.nums.filter(n => alone(n, r)); const isHead = r => new Set((EN ? r.w.filter(w => lat.includes(w)) : r.txt).map(w => headOf(w.t)).filter(Boolean)).size > 1, data = rows.filter(r => !isHead(r) && r.lone.length && (r.txt.length || r.w.some(w => lat.includes(w)))); if (!data.length) return { items: [], conf: 0 };

  // أعمدة الأرقام
  let cols = bands(data.flatMap(r => r.lone.map(n => Object.assign(n, { r }))), 4).filter(c => new Set(c.b.map(n => n.r)).size >= Math.max(2, data.length * .3)); if (!cols.length) cols = bands(data.flatMap(r => r.lone.map(n => Object.assign(n, { r }))), 4).slice(0, 1);
  const cell = (c, r) => { const L = r.lone.filter(n => lap(n, c) > .5); return L.sort((a, b) => b.c - a.c)[0] }, body = data.filter(r => cols.some(c => cell(c, r))), y0 = body[0].y;
  const above = (c, tops) => tops.flatMap(r => r.w).filter(w => txt.includes(w) || lat.includes(w)).filter(w => lap(w, c) > .25 || (w.x0 < c.x1 + H && w.x1 > c.x0 - H && !split(w, c))).sort((a, b) => my(a) - my(b) || b.x0 - a.x0).map(w => w.t).join(' ');
  const tops = rows.filter(r => r.y < y0 && r.y > y0 - H * 6).slice(-2);
  for (const c of cols) { c.v = body.map(r => cell(c, r)?.n.v ?? null); const v = c.v.filter(x => x != null), n = c.b.map(b => b.n); c.dec = share(n, x => x.d > 0); c.med = med(v); c.fill = v.length / body.length; c.k = headOf(above(c, tops)); c.seq = v.length > 2 && share(v.slice(1), (x, i) => x) && v.slice(1).filter((x, i) => x - v[i] === 1).length >= (v.length - 1) * .7 }
  for (const c of cols) if (c.seq && c.k !== 'price') c.k = 'no';
  // فاتورة: الكمية × السعر = الإجمالي. نكتشفها بالحساب حتى لو العناوين ما انقرت
  let tri = null; const F = cols.filter(c => c.k !== 'no' && c.fill > .4); for (const q of F) for (const p of F) for (const t of F) if (q !== p && q !== t && p !== t && (q.dec < .3)) { const K = [1, ...[body.map((_, i) => q.v[i] && p.v[i] && t.v[i] ? t.v[i] / q.v[i] / p.v[i] : null).filter(Boolean)].map(med)].filter((k, i) => !i || (k > 1.02 && k < 1.3)); for (const k of K) { const ok = body.filter((_, i) => q.v[i] != null && p.v[i] != null && t.v[i] != null), hit = ok.filter(r => { const i = body.indexOf(r); return Math.abs(q.v[i] * p.v[i] * k - t.v[i]) < Math.max(.06, t.v[i] * .001) }).length, s = hit / (ok.length || 1); if (ok.length > 2 && s > .5 && hit > ok.filter(r => q.v[body.indexOf(r)] === 1).length && (!tri || s > tri.s)) tri = { q, p, t, s, k } } }
  if (tri) { tri.q.k = 'qty'; tri.p.k = 'price'; tri.t.k = 'tot' }
  const PR = cols.filter(c => c.k === 'price'), rest = cols.filter(c => !c.k || c.k === 'desc' || c.k === 'name'); let pc = tri?.p || PR.sort((a, b) => b.fill - a.fill || b.x1 - a.x1)[0] || rest.filter(c => c.dec > .4).sort((a, b) => b.fill - a.fill || a.med - b.med)[0] || rest.sort((a, b) => b.med - a.med)[0] || cols.filter(c => c.k === 'tot')[0] || cols.filter(c => c.k !== 'no').at(-1) || cols[0];
  const bc = cols.find(c => c.k === 'box' && c !== pc && c.dec < .2), qc = cols.find(c => c.k === 'qty' && c !== pc), cc = bands(rows.flatMap(r => r.codes), 4).filter(c => c.b.length >= body.length * .4).sort((a, b) => b.b.length - a.b.length)[0], skip = [...cols, cc].filter(Boolean);
  const lost = b => b.n.d === 0 && b.n.v >= 100 && !/[.,]/.test(b.t) && dotAt(P, b, String(b.n.v).length), nl = pc.b.filter(lost); if (nl.length && (nl.length + pc.b.filter(b => b.n.d === 2).length) > pc.b.length * .5) for (const b of nl) { b.n = { v: b.n.v / 100, d: 2 }; b.sure = b.c > 85 }
  const D2 = pc.b.filter(b => b.n.d === 2).map(b => b.n.v), dm = med(D2), dots = D2.length > pc.b.length * .6 || (D2.length > 1 && pc.b.filter(b => b.n.d === 0).every(b => b.n.v >= 100 && b.n.v > dm * 6 && b.n.v / 100 < Math.max(...D2) * 12));

  // عمود الاسم: أعرض عمود نص، والباقي وصف
  const last = body.at(-1).y, hdr = rows.filter(r => r.y < y0 && isHead(r)).at(-1), zone = rows.filter(r => r.y >= (hdr ? hdr.y + H * .5 : y0 - H * .5) && r.y <= (big ? Math.max(hs.at(-1), last + H * .5) : last + H * .5) && !isHead(r)), words = r => [...r.txt, ...r.w.filter(w => lat.includes(w) && !r.txt.some(t => lap(t, w) > .4 && t.c > 45)), ...r.nums.filter(n => !r.lone.includes(n) && !skip.some(c => lap(c, n) > .7 && c.b.includes(n)))].filter(w => !r.codes.some(c => c !== w && lap(c, w) > .5) && !(cc && lap(cc, w) > .6));
  let tc = bands(zone.flatMap(words), H * 1.6); if (cut.length) tc = tc.flatMap(t => { const E = [t.x0, ...cut.filter(x => x > t.x0 + H && x < t.x1 - H), t.x1]; return E.slice(1).map((x, i) => ({ x0: E[i], x1: x, b: t.b.filter(b => mid(b) > E[i] && mid(b) <= x) })) }).filter(t => t.b.length);
  tc.forEach(t => { t.k = headOf(above(t, tops)); t.n = t.b.reduce((s, b) => s + b.t.length, 0) }); const nc = tc.filter(t => t.k === 'name').sort((a, b) => b.n - a.n)[0] || tc.sort((a, b) => b.n - a.n)[0]; if (!nc) return { items: [], conf: 0 };
  const pick = (r, c) => words(r).filter(w => mid(w) >= c.x0 - 2 && mid(w) <= c.x1 + 2), line = ws => { if (EN) return ws.slice().sort((a, b) => Math.abs(my(a) - my(b)) > H * .6 ? my(a) - my(b) : a.x0 - b.x0).map(w => w.t).join(' ').replace(/^[^\p{L}\d]+|[^\p{L}\d).]+$/gu, ''); const o = []; for (const w of ws.slice().sort((a, b) => Math.abs(my(a) - my(b)) > H * .6 ? my(a) - my(b) : b.x1 - a.x1)) { const l = o.at(-1); if (l && l.l && lat.includes(w) && Math.abs(my(l.l) - my(w)) < H * .5) { l.t = w.t + ' ' + l.t; l.l = w } else o.push({ t: nums.includes(w) ? String(dg(w.at || w.t)).replace(/[،,](?=\d{1,2}$)/, '.').replace(/^[^\d]+|[^\d]+$/g, '') : w.t, l: lat.includes(w) ? w : null }) } return o.map(x => x.t).join(' ').replace(/\s+/g, ' ').replace(/^[\s.،,:|\-_*]+|[\s،,:|\-_*]+$/g, '') };
  const items = [], pitch = med(body.slice(1).map((r, i) => r.y - body[i].y)) || H * 2;
  for (const r of zone) {
    const nw = pick(r, nc), name = line(nw), p = cell(pc, r), others = tc.filter(t => t !== nc).map(t => line(pick(r, t))).filter(t => t.length > 1), lead = nz(name), lt = items.at(-1); if (FOOT.test(lead) && (!p || r.y > last - 1)) continue; if (!p && /شامله|الضريبه|الضرييه|قابله|للتغيير|الاسعار|ملاحظ|شروط|هاتف|جوال|التوقيع/.test(nz(r.txt.map(w => w.t).join(' ')))) continue;
    if (!p && !r.lone.length) { if (lt && name.length > 1 && !big && r.y - lt.y < pitch * .8) { lt.name += ' ' + name; lt.r1 = Math.max(lt.r1, ...nw.map(w => w.y1)); lt.nb.push(...nw) } if (nz(name).length < 4) continue; if (lt && !big && r.y - lt.y < pitch * .8) continue } if (!name && !p) continue;
    const i = body.indexOf(r), flags = [], cs = nw.filter(w => !nums.includes(w)).map(w => w.c), ok3 = tri && i >= 0 && Math.abs(tri.q.v[i] * tri.p.v[i] * tri.k - tri.t.v[i]) < Math.max(.06, tri.t.v[i] * .001); let v = p?.n.v ?? null, sure = p?.sure || ok3;
    if (tri && !ok3 && i >= 0 && tri.q.v[i] && tri.t.v[i]) { const s = +(tri.t.v[i] / tri.q.v[i] / tri.k).toFixed(2); if (p?.alt?.v === s) { v = s; sure = true } else sure = false }
    if (p && dots && p.n.d !== 2) { if (p.alt?.d === 2) v = p.alt.v; else if (p.alt2?.d === 2) v = p.alt2.v; else if (p.n.d === 0 && v >= 100 && v > dm * 6) v = v / 100; sure = false }
    if (v == null) flags.push('ما لقيت السعر'); else if (!sure) flags.push('راجع السعر'); if (name.length < 3) flags.push('الاسم ناقص'); else if (Math.min(100, ...cs) < 62 || med(cs) < 78) flags.push('راجع الاسم');
    const bx = bc && cell(bc, r)?.n.v; items.push({ name, desc: others.join('، '), code: cc ? r.codes.filter(c => lap(c, cc) > .5).sort((a, b) => b.c - a.c)[0]?.t.replace(/[.,]$/, '') || '' : '', price: v, moq: null, bx0: bx > 1 && bx < 1000 ? bx : null, inQty: qc ? cell(qc, r)?.n.v ?? null : null, flags, y: r.y, r1: Math.max(...r.w.map(w => w.y1)), r0: Math.min(...r.w.map(w => w.y0)), nb: nw.slice(), pb: p, c: med(cs) });
  }
  return { items, conf: med(items.map(i => i.c)), H, tri: !!tri, cols, pc, nc, y0, y1: body.at(-1).y };
}

// قصاصة من الورقة: الاسم وجنبه السعر، عشان يصحّح منها بدون ما يرجع للورقة
function strip(P, it, H) {
  const m = H * .35, box = b => { const L = b.filter(Boolean); return L.length ? { x0: Math.max(0, Math.min(...L.map(w => w.x0)) - m), x1: Math.min(P.w, Math.max(...L.map(w => w.x1)) + m) } : null }, y0 = Math.max(0, Math.min(it.r0, it.y - H * .6) - m * .6), y1 = Math.min(P.h, Math.max(it.r1, it.y + H * .6) + m * .6), a = box(it.nb), b = box([it.pb]), S = [b, a].filter(Boolean); if (!S.length) return null;
  const g = H * .5, w = S.reduce((s, q) => s + q.x1 - q.x0, 0) + g * (S.length - 1), h = y1 - y0, k = Math.min(1, 720 / w), c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; let X = 0; for (const q of S) { x.drawImage(P.color, q.x0, y0, q.x1 - q.x0, h, X * k, 0, (q.x1 - q.x0) * k, h * k); X += q.x1 - q.x0 + g } return c.toDataURL('image/jpeg', .72);
}

// ---------- الأرقام الهندية: نقطّع الخلية رقم رقم ونعرضها على القارئ الصغير
function pieces(P) {
  const { g, w, h } = P, lab = new Int32Array(g.length), st = new Int32Array(400000), C = []; let n = 0;
  for (let i = 0; i < g.length; i++) if (g[i] < 160 && !lab[i]) { let sp = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, a = 0; lab[i] = ++n; st[sp++] = i; while (sp) { const p = st[--sp], x = p % w, y = (p / w) | 0; a++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const q = p + j * w + k; if (q >= 0 && q < g.length && !lab[q] && g[q] < 160 && Math.abs((q % w) - x) < 2 && sp < st.length - 9) { lab[q] = n; st[sp++] = q } } } if (a >= 8 && x1 - x0 < w * .12 && y1 - y0 < h * .035) C.push({ x0, x1: x1 + 1, y0, y1: y1 + 1, a }) }
  P.C = C; P.D = med(C.filter(c => c.y1 - c.y0 > 9 && c.a > 40).map(c => c.y1 - c.y0)) || 24;
}
// نقطة الهللات تختفي في الصورة المهزوزة: نعرفها من النقطة نفسها، أو من الفراغ الزايد بين الرقمين
function dotAt(P, w, n) {
  const L = P.C.filter(c => mid(c) > w.x0 - 3 && mid(c) < w.x1 + 3 && my(c) > w.y0 - 4 && my(c) < w.y1 + 6), D = Math.max(0, ...L.map(c => c.y1 - c.y0)), T = L.filter(c => c.y1 - c.y0 > D * .7).sort((a, b) => a.x0 - b.x0); if (T.length !== n || n < 3) return null;
  const base = med(T.map(c => c.y1)), d = L.find(c => c.y1 - c.y0 < D * .4 && c.x1 - c.x0 < D * .4 && my(c) > base - D * .35), k = d ? T.filter(c => mid(c) < mid(d)).length : -1; if (d && k === n - 2) return true; const g = T.slice(1).map((c, i) => mid(c) - mid(T[i])), last = g[n - 3], rest = g.filter((_, i) => i !== n - 3); return last > med(rest) * 1.28 && last > Math.max(...rest) * 1.1;
}
function indic(P, ara, eng) {
  const { g, w, h } = P, C = P.C.filter(c => c.x1 - c.x0 < w * .05), Dm = med(C.filter(c => c.y1 - c.y0 > 9).map(c => c.y1 - c.y0)); if (!Dm) return null; const names = ara.filter(q => /[\u0621-\u064A]{2}/.test(q.t) && q.c > 72);
  const solid = ara.filter(q => /[\u0621-\u064A]{3}/.test(q.t) && q.c > 78), cov = new Uint16Array(w); for (const q of solid) for (let x = Math.max(0, q.x0 | 0); x < Math.min(w, q.x1); x++) cov[x]++; const mx = Math.max(...cov), zone = x => cov[Math.min(w - 1, Math.max(0, x | 0))] >= Math.max(3, mx * .22), low = ara.filter(q => /[\u0621-\u064A]{2}/.test(q.t));
  const free = C.filter(c => c.a >= Dm * Dm * .02 && !names.some(q => q.x0 < mid(c) && q.x1 > mid(c) && q.y0 - 4 < my(c) && q.y1 + 4 > my(c))), G = [];
  for (const c of free.sort((a, b) => a.x0 - b.x0)) { const l = G.findLast(q => c.x0 - q.x1 < Dm * 1.05 && c.x0 - q.x1 > -Dm * .3 && c.y0 < q.y1 + Dm * .25 && c.y1 > q.y0 - Dm * .25); if (l) { l.c.push(c); l.x1 = Math.max(l.x1, c.x1); l.y0 = Math.min(l.y0, c.y0); l.y1 = Math.max(l.y1, c.y1) } else G.push({ c: [c], x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1 }) }
  for (const q of G) { q.c.sort((a, b) => a.x0 - b.x0); for (let i = 1; i < q.c.length; i++) { const a = q.c[i - 1], b = q.c[i]; if (lap(a, b) > .6) { q.c.splice(i--, 1); q.c[i] = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), a: a.a + b.a } } } }
  const hOf = q => Math.max(...q.c.map(c => c.y1 - c.y0)), full = G.filter(q => hOf(q) > Dm * .6 && q.c.length <= 13), D = med(full.map(hOf)) || Dm, X = new Float32Array(SIZE * SIZE); let I = 0, E = 0; const out = [];
  for (let i = 0; i < G.length; i++) for (let j = 0; j < G.length; j++) { const a = G[i], b = G[j]; if (a && b && a !== b && b.x0 >= a.x1 - 2 && b.x0 - a.x1 < D * 1.15 && Math.abs(my(a) - my(b)) < D * .5 && a.c.length + b.c.length < 10 && !P.vs.some(v => v.at > a.x1 - 3 && v.at < b.x0 + 3)) { a.c.push(...b.c); a.x1 = b.x1; a.y0 = Math.min(a.y0, b.y0); a.y1 = Math.max(a.y1, b.y1); G.splice(j, 1); i = Math.max(-1, i - (j < i ? 2 : 1)); break } } // نقطة ضايعة تفصل الرقم نصين
  for (const q of G.filter(q => q.c.length <= 13)) {
    const T0 = q.c.filter(c => c.y1 - c.y0 > D * .6), mb = med(T0.map(c => c.y1)), tall = T0.filter(c => Math.abs(c.y1 - mb) < D * .17), near = full.filter(o => Math.abs(my(o) - my(q)) < D && o !== q), cy = tall.length ? (Math.min(...tall.map(c => c.y0)) + Math.max(...tall.map(c => c.y1))) / 2 : near.length ? med(near.map(my)) : my(q), Wn = D * 1.5; q.p = q.c.sort((a, b) => mid(a) - mid(b)).map(c => {
      const cx = mid(c), s = Wn / SIZE; for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { let v = 0, m = 0; for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) { const u = Math.round(cx - Wn / 2 + (x + (k + .5) / 3) * s - .5), z = Math.round(cy - Wn / 2 + (y + (j + .5) / 3) * s - .5); v += u < 0 || z < 0 || u >= w || z >= h ? 0 : 255 - g[z * w + u]; m++ } X[y * SIZE + x] = v / m } return classify(X) });
    for (const p of q.p) { for (const i of [2, 3, 4, 6, 7, 8]) if (p[i] > .7) I++; for (const i of [13, 14, 15, 16, 17, 18, 19]) if (p[i] > .7) E++ } out.push(q);
  }
  _.vote = [I, E]; const inNames = q => zone(mid(q)) || (zone(q.x0) && zone(q.x1));
  if (I < 6 || I < E * 1.5) { // أرقام إنجليزية: قراءة ثانية مستقلة. نشيل الحروف الملاصقة زي ر.س ونبقي الرقم
    const W10 = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]; return { west: out.map(q => {
      if (inNames(q)) return null; const cl = q.p.map((p, i) => { let b = 11; for (const k of W10) if (p[k] > p[b]) b = k; const c = q.c[i], small = c.y1 - c.y0 < D * .45, o = p[21] + p.slice(0, 10).reduce((a, v) => a + v, 0) * (p[b] > .5 ? 0 : 1); return small || p[10] > Math.max(p[b], o) ? { s: '.', p: small ? .95 : p[10] } : o > p[b] ? { s: 'x', p: o } : { s: String(b - 11), p: p[b] } });
      let best = null; for (let i = 0; i < cl.length;) { if (cl[i].s === 'x') { i++; continue } let j = i; while (j < cl.length && cl[j].s !== 'x') j++; if (!best || j - i > best[1] - best[0]) best = [i, j]; i = j } if (!best) return null; let [a, b] = best; while (a < b && cl[a].s === '.') a++; while (b > a && cl[b - 1].s === '.') b--; if (b <= a) return null;
      const s = cl.slice(a, b).map(c => c.s).join(''), k = s.split('.'), t = k.length > 1 && k.at(-1).length < 3 ? k.slice(0, -1).join('') + '.' + k.at(-1) : k.join(''), n = num(t); return n && { t, n, c: Math.min(...cl.slice(a, b).map(c => c.p)) * 100, x0: q.c[a].x0, x1: q.c[b - 1].x1, y0: Math.min(...q.c.slice(a, b).map(c => c.y0)), y1: Math.max(...q.c.slice(a, b).map(c => c.y1)) };
    }).filter(Boolean) };
  }
  const adv = med(out.flatMap(q => q.c.slice(1).map((c, i) => mid(c) - mid(q.c[i])))), sum = p => p.slice(0, 11).reduce((a, v) => a + v, 0);
  return out.map(q => {
    if (inNames(q)) if (low.some(o => lap(o, q) > .3 && Math.abs(my(o) - my(q)) < D) || q.p.some(p => Math.max(...p.slice(0, 11)) < .9)) return null; // داخل عمود الأسماء نثق بقراءة الحروف
    if (q.p.reduce((a, p) => a + sum(p), 0) / q.p.length < .5) return null; let s = '', c = 1;
    q.p.forEach((p, i) => { let b = 0; for (let k = 1; k < 11; k++) if (p[k] > p[b]) b = k; if (i && b !== 10 && s.at(-1) !== '.' && !s.includes('.') && mid(q.c[i]) - mid(q.c[i - 1]) > adv * 1.5) { s += '.'; c = Math.min(c, .6) } c = Math.min(c, p[b] / (sum(p) || 1), sum(p) + .25); s += b === 10 ? '.' : b });
    s = s.replace(/^\.+|\.+$/g, ''); const k = s.split('.'); if (k.length > 2) s = k.slice(0, -1).join('') + '.' + k.at(-1); if (k.length === 2 && k[1].length === 3) s = k.join(''); const v = num(s); return v && { t: s, c: c * 100, x0: q.x0, x1: q.x1, y0: q.y0, y1: q.y1, n: v, sure: c > .9 };
  }).filter(Boolean);
}

const T1 = 21.75; // ورقة مصوّرة بالعرض: أقرب جار لكل حرف يكون جنبه في الورقة المعدولة، وفوقه أو تحته في الورقة النايمة
function sideways(P) {
  const L = P.C.filter(c => Math.max(c.x1 - c.x0, c.y1 - c.y0) > P.D * .6 && c.x1 - c.x0 < P.D * 6 && c.y1 - c.y0 < P.D * 6), k = Math.max(1, Math.floor(L.length / 500)); let H = 0, V = 0;
  for (let i = 0; i < L.length; i += k) { const c = L[i]; let m = P.D * 1.2, d = 0; for (const o of L) if (o !== c) { const gx = Math.max(o.x0 - c.x1, c.x0 - o.x1), gy = Math.max(o.y0 - c.y1, c.y0 - o.y1); if (gy < 0 && gx > 0 && gx < m) { m = gx; d = 1 } else if (gx < 0 && gy > 0 && gy < m) { m = gy; d = 2 } } d === 1 ? H++ : d === 2 && V++ }
  P.lay = [H, V]; return V > 12 && V > H * 1.3;
}
const turn = (s, a) => { const c = document.createElement('canvas'), q = a % 180; c.width = q ? s.height : s.width; c.height = q ? s.width : s.height; const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(a * Math.PI / 180); x.drawImage(s, -s.width / 2, -s.height / 2); return c };
export async function readSheet(src, say = () => { }) {
  let r = await once(src, say); const good = q => q.items.length > 1 && q.conf >= 62; if (good(r)) return r;
  for (const a of r.side ? [90, 270] : [180]) { say('الورقة مقلوبة، أعدّلها', .3); const q = await once(turn(src, a), say, true); if (good(q)) return q; if (q.items.length > 1 && q.conf > (r.conf || 0) + 8) r = q } if (r.side) r = await once(src, say, true); if (r.items.length < 3 && r.conf < 72) r.items = []; return r; // صورة ما فيها ورقة أسعار
}
async function once(src, say, sure) {
  say('أعدّل الصورة وأشيل الظل', .1); await new Promise(r => setTimeout(r, 30)); const P = prepare(src), g = P.g.slice(); pieces(P); if (!sure && sideways(P)) return { items: [], conf: 0, side: true, poor: true, text: '' }; const KA = Math.min(1.5, Math.max(.6, T1 / P.D)), KE = KA * 1.33; for (let i = 0; i < g.length; i++) { const v = (g[i] - 60) * 1.7; g[i] = v < 0 ? 0 : v > 255 ? 255 : v }
  const sheet = (G, K, hide) => { const f = toCanvas(G, P.w, P.h), c = document.createElement('canvas'); c.width = Math.round(P.w * K) + pad * 2; c.height = Math.round(P.h * K) + pad * 2; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(f, pad, pad, P.w * K, P.h * K); for (const b of hide || []) x.fillRect(b.x0 * K + pad, 0, (b.x1 - b.x0) * K, c.height); f.width = 0; return c };
  const [A, B] = await workers(say), pr = { ara: 0, eng: 0 }; W.on = (l, m) => { if (m.status === 'recognizing text') { pr[l] = m.progress; say('أقرا الورقة', .25 + (pr.ara + pr.eng) * .28) } };
  const run = async (w, c, K) => { const d = (await w.recognize(c, {}, { blocks: true, text: true })).data; c.width = 0; return { t: d.text, w: wordsOf(d, K) } }, [a, e] = await Promise.all([run(A, sheet(g, KA), KA), run(B, sheet(g, KA), KA)]); let ew = e.w, ind = indic(P, a.w, ew), west = ind?.west || null; if (west) ind = null; let R = table(a.w, ew, P, ind, west);
  if (!ind && R.items.length && R.cols?.length) { // نقرا أعمدة الأرقام لحالها: أدق بكثير لما الأسماء ما تكون جنبها
    say('أتأكد من الأسعار', .85); const keep = R.cols.filter(c => c.k !== 'no').map(c => ({ x0: c.x0 - R.H * .3, x1: c.x1 + R.H * .3 })).sort((p, q) => p.x0 - q.x0), hide = []; let X = -pad; for (const k of keep) { if (k.x0 > X) hide.push({ x0: X, x1: k.x0 }); X = Math.max(X, k.x1) } hide.push({ x0: X, x1: P.w + pad }); const G2 = P.g.slice(); for (const q of P.C) if (hide.some(b => q.x1 > b.x0 && q.x0 < b.x1) && !hide.some(b => q.x0 >= b.x0 && q.x1 <= b.x1)) for (let y = Math.max(0, q.y0 - 2); y < Math.min(P.h, q.y1 + 2); y++) G2.fill(255, y * P.w + Math.max(0, q.x0 - 2), y * P.w + Math.min(P.w, q.x1 + 2)); // حرف مقصوص نصه برا العمود
    const c = await run(B, sheet(G2, KE, hide), KE), out = w => hide.some(b => mid(w) > b.x0 && mid(w) < b.x1), old = ew.filter(w => !out(w)); for (const w of c.w) { const o = old.find(q => lap(q, w) > .5 && Math.abs(my(q) - my(w)) < 14); if (o && num(o.t) && num(w.t)) { w.alt2 = num(o.t); if (w.alt2.v === num(w.t).v) w.c = Math.max(w.c, 90) } } for (const w of c.w) if (num(w.t)) { const base = med(P.C.filter(q => mid(q) > w.x0 && mid(q) < w.x1 && Math.abs(my(q) - my(w)) < R.H * .5 && q.y1 - q.y0 > P.D * .6).map(q => q.y1)); if (P.C.some(q => q.y1 - q.y0 > P.D * .7 && Math.abs(q.y1 - base) < P.D * .16 && Math.abs(my(q) - my(w)) < R.H * .4 && (Math.abs(q.x1 - w.x0) < R.H * .22 || Math.abs(q.x0 - w.x1) < R.H * .22) && hide.some(b => q.x1 > b.x0 && q.x0 < b.x1))) w.c = Math.min(w.c, 55) } ew = [...ew.filter(out), ...c.w.filter(w => !out(w)), ...old.filter(q => num(q.t) && q.c > 60 && !c.w.some(w => lap(q, w) > .4 && Math.abs(my(q) - my(w)) < 14))]; const Q = table(a.w, ew, P, null, west); if (Q.items.length >= R.items.length) R = Q;
  }
  const poor = P.sharp < 72 || P.D * P.px < 13 || (R.items.length && R.conf < 78); if (poor) for (const i of R.items) if (i.price != null && !i.flags.includes('راجع السعر')) i.flags.unshift('راجع السعر');
  _.dbg = { west, a: a.w, e: ew, ind, R, P }; say('أرتب الأصناف', .95); for (const it of R.items) { it.strip = strip(P, it, R.H); for (const k of ['y', 'r0', 'r1', 'nb', 'pb', 'c']) delete it[k] } P.color.width = 0; return { items: R.items, conf: R.conf || 0, poor, D: P.D * P.px, sharp: P.sharp, text: a.t + ' ' + e.t };
}
export async function readImage(blob, say) { const b = await createImageBitmap(blob, { imageOrientation: 'from-image' }), k = Math.min(1, 3400 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close?.(); return readSheet(c, say) }
