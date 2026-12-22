// الحسبة كلها هنا، وحارس الربح. بدون واجهة عشان تنفحص لحالها.
const r6 = v => Math.round(v * 1e6) / 1e6, r2 = v => Math.round(v * 100) / 100;
export const num = v => v === '' || v == null || !isFinite(+v) ? null : +v;
export const rateOf = (i, S) => !i.cur || i.cur === (S.base || 'SAR') ? 1 : S.rates[i.cur] || 0;
export const qtyOf = i => i.qty ?? (num(i.moq) || 1);
// ---------- المواد والوصفات: كل وحدة ترجع لأصلها (جرام، مل، حبة، متر)
export const UN = { 'جرام': ['g', 1], 'كيلو': ['g', 1000], 'مل': ['ml', 1], 'لتر': ['ml', 1000], 'ملعقة صغيرة': ['ml', 5], 'ملعقة كبيرة': ['ml', 15], 'كوب': ['ml', 240], 'حبة': ['pc', 1], 'درزن': ['pc', 12], 'متر': ['m', 1], 'سم': ['m', .01] };
export const kin = u => Object.keys(UN).filter(k => UN[k][0] === UN[u]?.[0]);
export const unitCost = m => m && m.price != null && m.pack > 0 && UN[m.unit] ? m.price / (m.pack * UN[m.unit][1]) : null;
export const lineCost = (l, m) => { const c = unitCost(m); return c == null || l.q == null || UN[l.u]?.[0] !== UN[m.unit][0] ? null : l.q * UN[l.u][1] * c };
export function recipeCost(rec, by) { if (!rec.lines.length) return null; let t = 0; for (const l of rec.lines) { const c = lineCost(l, by.get(l.m)); if (c == null) return null; t += c } return r6(t / (rec.yield > 0 ? rec.yield : 1) / (1 - Math.min(95, rec.waste || 0) / 100)) }
export function recost(items, mats) { const by = new Map(mats.map(m => [m.id, m])); for (const i of items) if (i.rec) { i.price = recipeCost(i.rec, by); i.cur = '' } return items }
const PK = /(?:(\d+)\s*[x×*]\s*)?(\d+(?:[.,]\d+)?)\s*(كيلو ?جرام|كيلو|كجم|كغم|كغ|كلغ|ك\.?ج|kg|جرام|غرام|جم|غم|gr?(?![a-z])|مللتر|ملليلتر|مل|ml|لتر|ليتر|ltr|l(?![a-z])|حبات|حبة|حبه|قطعة|قطع|بيضة|كيس|pcs?|متر|m(?![a-z]))/i;
export function packOf(t) { const m = dg(t).match(PK); if (!m) return null; const u = m[3].toLowerCase(), q = +(m[2].replace(',', '.')) * (+m[1] || 1); return { pack: q, unit: /^(كيلو|كجم|كغ|كلغ|ك\.?ج|kg)/.test(u) ? 'كيلو' : /^(جرام|غرام|جم|غم|g)/.test(u) ? 'جرام' : /^(مل|ml)/.test(u) ? 'مل' : /^(ل|l)/.test(u) ? 'لتر' : /^(متر|m)/.test(u) ? 'متر' : 'حبة' } }
// ---------- مصاريف الشهر والإهلاك: (سعر الشراء - قيمته بعدين) ÷ شهور الاستخدام
export const wear = a => a.price > 0 && a.years > 0 ? Math.max(0, a.price - (a.left || 0)) / (a.years * 12) : 0;
export function overhead(exp, assets, mode, base) { const dep = assets.reduce((t, a) => t + wear(a), 0), month = exp.reduce((t, e) => t + (e.v || 0), 0) + dep, on = base > 0 && month > 0; return { month, dep, pct: on && mode === 'sar' ? month / base * 100 : 0, per: on && mode === 'pcs' ? month / base : 0 } }
export const pcOf = S => Math.min(95, S.cp + (S.fx || 0));
// سعر تطبيق التوصيل: اللي يوصلك منه بعد عمولته يساوي اللي يوصلك من البيع المباشر
export const chPrice = (v, S, pct) => v == null ? null : roundUp(v * (1 - S.cp / 100) / (1 - Math.min(90, pct || 0) / 100), S.rd);
export const marginOf = (i, S) => i.mg ?? S.cats[i.cat] ?? S.mg;
// تكلفة الشحنة تتوزع حسب قيمة البضاعة: كل ريال شراء ياخذ نفس النصيب
// ---------- الكرتون والحبة: سعر المورد للكرتون، والبيع بالحبة
export const each = i => i.price == null ? null : i.price / (!i.rec && i.box > 1 ? i.box : 1);
const BX = [/(?<![\d.,x×*])(\d{1,3})\s*[x×*]\s*\d+(?:[.,]\d+)?\s*(?:مل|ملي|ml|لتر|ليتر|ltr|l|جم|جرام|غم|غرام|gm?|kg|كجم|كيلو)(?![\p{L}])/iu, /(?:كرتونة|كرتون|شدة|شد|باكت|صندوق|ctn|carton|case|pack)[^\d\n]{0,10}?(\d{1,3})(?![\d.,]|\s*(?:مل|ml|لتر|ليتر|ltr|جم|جرام|غم|غرام|kg|كجم|كيلو|سم|cm|%))/iu, /(\d{1,3})\s*(?:حبة|حبه|قطعة|علبة|عبوة|كيس|pcs?|pieces)\s*(?:في|لكل|\/|بال|per|-)?\s*(?:ال)?(?:كرتونة|كرتون|شدة|شد|صندوق|ctn|carton|case)/iu];
export function boxOf(t) { t = dg(t); for (const r of BX) { const n = +(t.match(r)?.[1] || 0); if (n >= 2 && n <= 500) return n } return null }
export function share(items, S) { if (!S.cs) return 0; let t = 0; for (const i of items) if (!i.off && !i.rec && i.price != null) t += i.price * rateOf(i, S) * qtyOf(i); return t > 0 ? S.cs / t : 0 }
// نصيب الحبة من الشحنة ومن التالف: لو 5% من البضاعة ينتهي، الباقي يشيل ثمنه
export const extra = (i, S, sh) => i.rec ? [0, 0] : (b => [b * sh, b * (1 + sh) * (1 / (1 - Math.min(90, S.ws || 0) / 100) - 1)])((each(i) || 0) * rateOf(i, S));
export function cost(i, S, sh) { const b = i.price == null ? 0 : each(i) * rateOf(i, S), [x, w] = extra(i, S, sh); return b > 0 ? b + S.cf + (i.cost || 0) + x + w + (S.fp || 0) : null }
export function roundUp(v, rd) { v = r6(v); const k = +rd || 1; return rd === '9' ? Math.ceil((v + 1) / 10 - 1e-9) * 10 - 1 : Math.ceil(v / k - 1e-9) * k }
export function auto(i, S, sh) { const c = cost(i, S, sh); return c == null ? null : roundUp(Math.max(c * (1 + marginOf(i, S) / 100), c + S.mn) / (1 - pcOf(S) / 100), S.rd) }
export const sell = (i, S, sh) => i.fix ?? auto(i, S, sh);
export function profit(i, S, sh, price = sell(i, S, sh)) { const c = cost(i, S, sh); return c == null || price == null ? null : r2(price * (1 - pcOf(S) / 100) - c) }

// ---------- المطابقة بين ملفين
const dg = s => String(s ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632);
const cz = s => dg(s).toUpperCase().replace(/[^A-Z0-9\u0621-\u064A]/g, '');
const nz = s => dg(s).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const tk = s => new Set(nz(s).split(' ').filter(Boolean).map(w => w.length > 4 ? w.replace(/^ال/, '') : w));
const dice = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; a.forEach(x => b.has(x) && n++); return 2 * n / (a.size + b.size) };
export function match(old, neu, cut = new Set()) {
  const O = old.filter(x => !x.rec).map(x => ({ x, c: cz(x.srcCode ?? x.code), n: nz(x.srcName ?? x.name), t: tk(x.srcName ?? x.name), d: tk(x.desc) })), W = neu.map(x => ({ x, c: cz(x.code), n: nz(x.name), t: tk(x.name), d: tk(x.desc) })), pairs = [], uo = new Set(), uw = new Set();
  const sim = (a, b) => a.d.size && b.d.size ? dice(a.t, b.t) * .7 + dice(a.d, b.d) * .3 : dice(a.t, b.t), put = (a, b, sure) => { uo.add(a); uw.add(b); pairs.push({ o: a.x, n: b.x, sure }) }, by = new Map();
  O.forEach(a => a.c && by.set(a.c, [...(by.get(a.c) || []), a]));
  for (const b of W) { if (!b.c) continue; const k = (by.get(b.c) || []).filter(a => !uo.has(a) && !cut.has(a.x.id)).sort((p, q) => sim(q, b) - sim(p, b)); if (k.length) put(k[0], b, k.length === 1 && dice(k[0].t, b.t) >= .2) }
  const cand = []; for (const a of O) if (!uo.has(a) && !cut.has(a.x.id)) for (const b of W) if (!uw.has(b) && !(a.c && b.c)) { const s = a.n && a.n === b.n ? 1 + sim(a, b) : sim(a, b); if (s >= .6) cand.push([s, a, b]) }
  cand.sort((p, q) => q[0] - p[0]); const cnt = (L, n) => L.filter(z => z.n === n).length;
  for (const [s, a, b] of cand) if (!uo.has(a) && !uw.has(b)) put(a, b, s >= 1 && cnt(O, a.n) === 1 && cnt(W, b.n) === 1);
  return { pairs, missing: O.filter(a => !uo.has(a)).map(a => a.x), added: W.filter(b => !uw.has(b)).map(b => b.x) };
}
// ---------- حارس الربح
export function plan(old, neu, S, cut) {
  const m = match(old, neu, cut), to = new Map(m.pairs.map(p => [p.o, p])), sh1 = share(old, S), tally = {};
  const map = {}, own = {}; old.forEach(o => o.sup && !o.gone && (own[o.sup] = (own[o.sup] || 0) + 1)); m.pairs.forEach(({ o, n }) => { if (!o.sup) return; tally[o.sup] = (tally[o.sup] || 0) + 1; (map[n.sup] ??= {})[o.sup] = (map[n.sup][o.sup] || 0) + 1 });
  const best = t => Object.keys(t).sort((a, b) => t[b] - t[a])[0], sup = best(tally), sups = new Set(Object.keys(tally).filter(k => k === sup || tally[k] >= (own[k] || 1) * .25)), as = n => map[n.sup] ? best(map[n.sup]) : n.sup || sup; // أكثر من مورد في نفس المرة
  m.missing = m.missing.filter(o => o.sup && sups.has(o.sup) && !o.gone); const lost = new Set(m.missing); // اللي أضفته بيدك أو من مورد ثاني ما ينحسب ناقص
  const next = old.map(o => { const p = to.get(o); return p ? { ...o, price: p.n.price, cur: p.n.cur, moq: p.n.moq ?? o.moq } : lost.has(o) ? { ...o, off: true } : o }), sh2 = share([...next, ...m.added], S), at = new Map(old.map((o, k) => [o, next[k]])), rows = [], noPrice = []; let same = 0;
  for (const { o, n, sure } of m.pairs) {
    const x = at.get(o), a = o.price == null ? null : o.price * rateOf(o, S), b = n.price == null ? null : n.price * rateOf(n, S); if (b == null) { a == null ? same++ : noPrice.push(o); continue }
    if (a != null && Math.abs(a - b) < .005) { if (sure) same++; else rows.push({ o, n, x, sure, a, b, kind: 'same' }); continue }
    const was = sell(o, S, sh1), pb = profit(o, S, sh1), c2 = cost(x, S, sh2), sug = o.fix != null && pb != null && c2 != null ? roundUp((pb + c2) / (1 - pcOf(S) / 100), S.rd) : auto(x, S, sh2);
    rows.push({ o, n, x, sure, a, b, kind: a == null ? 'back' : b > a ? 'up' : 'down', pct: a ? (b - a) / a * 100 : null, was, pb, pk: profit(x, S, sh2, was), sug, ps: profit(x, S, sh2, sug) });
  }
  rows.sort((p, q) => ((p.pk ?? 0) - (p.pb ?? 0)) - ((q.pk ?? 0) - (q.pb ?? 0))); return { ...m, rows, same, noPrice, sh2, at, sup, as };
}
export function apply(old, P, pick, { hide = true, add = true } = {}) {
  const to = new Map(P.pairs.map(p => [p.o, p])), row = new Map(P.rows.map(r => [r.o, r])), out = old.map(o => {
    const p = to.get(o); if (!p) return !P.missing.includes(o) ? o : hide ? { ...o, off: true, gone: true } : { ...o, gone: true };
    const { n } = p, r = row.get(o), z = { ...o, price: n.price, cur: n.cur, moq: n.moq ?? o.moq, img: o.img || n.img, src: n.src, code: o.code || n.code, flags: n.flags || [], gone: false, sup: o.sup || P.as(n), file: n.file ?? o.file, srcName: n.name, srcCode: n.code }; z.ok = o.ok && String(o.flags) === String(z.flags); delete z.was;
    if (o.gone) z.off = false; if (r && r.kind !== 'same') { if (o.price != null) z.was = o.price; if (r.kind !== 'back') z.fix = pick[o.id] === 'keep' ? r.was : o.fix != null ? r.sug : null } return z });
  return add ? [...out, ...P.added.map(x => ({ ...x, sup: P.as(x) }))] : out;
}
// نفس الحارس على المواد: تغيّر سعر الدقيق، أي منتج تأثر؟
export function planMats(items, m0, m1, S) {
  const A = recost(items.map(i => ({ ...i })), m0), B = recost(items.map(i => ({ ...i })), m1), s1 = share(A, S), s2 = share(B, S), rows = [];
  items.forEach((o, k) => { if (!o.rec || A[k].price == null || B[k].price == null || Math.abs(A[k].price - B[k].price) < .005) return; const a = A[k].price, b = B[k].price, was = sell(A[k], S, s1), pb = profit(A[k], S, s1), c2 = cost(B[k], S, s2), sug = o.fix != null ? roundUp((pb + c2) / (1 - pcOf(S) / 100), S.rd) : auto(B[k], S, s2); rows.push({ o, x: B[k], sure: true, a, b, kind: b > a ? 'up' : 'down', pct: (b - a) / a * 100, was, pb, pk: profit(B[k], S, s2, was), sug, ps: profit(B[k], S, s2, sug) }) });
  const old = new Map(m0.map(m => [m.id, m])), moved = m1.map(m => ({ m, a: unitCost(old.get(m.id)), b: unitCost(m) })).filter(x => x.a && x.b && Math.abs(x.a - x.b) / x.a > .0005).map(x => ({ name: x.m.name, pct: (x.b - x.a) / x.a * 100 }));
  rows.sort((p, q) => (p.pk - p.pb) - (q.pk - q.pb)); return { rows, moved, missing: [], added: [], noPrice: [], same: items.length - rows.length, pairs: [] };
}
