import { readFile } from './engine.js';
import { CSS, draw, toHTML } from './catalog.js';
import { customerXlsx, ownerXlsx, catalogPdf } from './export.js';
import * as C from './calc.js';
import * as store from './store.js';
const $ = i => document.getElementById(i), css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
let rdT = false, page = 50; const CUR = { SAR: 'ريال', EGP: 'جنيه', AED: 'درهم', QAR: 'ريال قطري', USD: 'دولار', CNY: 'يوان', EUR: 'يورو' }, THE = { SAR: 'الريال السعودي', EGP: 'الجنيه المصري', AED: 'الدرهم الإماراتي', QAR: 'الريال القطري', USD: 'الدولار', CNY: 'اليوان', EUR: 'اليورو' }, SELL = ['SAR', 'EGP', 'AED', 'QAR'], KEY = { SAR: '966', EGP: '20', AED: '971', QAR: '974' }, PEG = { SAR: { USD: 3.75 }, AED: { USD: 3.67 }, QAR: { USD: 3.64 } }, TEXT = ['mg', 'cf', 'cp', 'cs', 'mn', 'ws', 'rd', 'om', 'ob', 'md', 'cb', 'store', 'phone', 'color', 'note'], DEMO = { cf: '60', cp: '5', cs: '1500', store: 'ركن البيت', note: 'أثاث وإضاءة، التوصيل داخل الرياض' };
const KIT = { cf: '', cp: '2', cs: '', store: 'مطبخ أم خالد', note: 'أكل بيت، الطلب قبل بيوم', mg: '60', rd: '1', om: 'sar', ob: '45000' };
let items = [], cats = {}, view = 'all', view2 = 'all', step = 1, logo = '', demo = true, openId = null, S, sh = 0, undo = null, G = null, mats = [], exp = [], assets = [], chs = [], mat0 = null, kind = 'shop', over = { month: 0, dep: 0 };
const N = n => n.toLocaleString('en', { maximumFractionDigits: 2 }), N0 = n => N(Math.abs(n) >= 100 ? Math.round(n) : +n.toFixed(Math.abs(n) >= 10 ? 1 : 2)), uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7), top = () => items.reduce((m, i) => Math.max(m, i.no || 0), 100);
const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) typeof v === 'function' ? e.addEventListener(x, v) : v != null && v !== false && e.setAttribute(x, v === true ? '' : v); e.append(...k.filter(q => q != null && q !== false)); return e };
let rateV = {}; const cb = () => $('cb').value || 'SAR', U = () => cb() === 'QAR' ? 'ريال' : CUR[cb()];
function settings() { const v = (k, hi = 1e9) => Math.min(hi, Math.max(0, +$(k).value || 0)); S = { mg: v('mg', 1000), cf: v('cf'), cp: v('cp', 90), cs: v('cs'), mn: v('mn'), ws: v('ws', 90), rd: $('rd').value, cats, base: cb(), rates: Object.fromEntries(Object.keys(CUR).map(c => [c, Math.max(0, +(rateV[c] ?? PEG[cb()]?.[c]) || 0)])), ch: chs.filter(c => c.name.trim() && c.pct > 0) }; over = C.overhead(exp, assets, $('om').value, v('ob')); S.fx = over.pct; S.fp = over.per; C.recost(items, mats); sh = C.share(items, S) }
const sell = i => C.sell(i, S, sh), gain = i => C.profit(i, S, sh), low = i => { const g = gain(i); return !i.off && g != null && (g <= 0 || g < S.mn) };
// بيانات الزبون: ننسخ اللي يحق له يشوفه فقط، حقل حقل
function sale() {
  settings(); const list = items.filter(i => !i.off && i.name.trim());
  return { store: $('store').value.trim() || 'متجرك', note: $('note').value.trim(), color: $('color').value, logo, cur: U(), phone: phone() || '', items: list.map(it => ({ name: it.name.trim(), desc: it.desc, cat: it.cat || '', code: $('showc').checked && it.code ? it.code : String(it.no), price: sell(it), img: it.img || '' })) };
}
function phone() {
  let p = $('phone').value.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/\D/g, '').replace(/^00/, ''); const k = KEY[cb()];
  if (/^01[0125]\d{8}$/.test(p)) p = '20' + p.slice(1); else if (k === '20' && /^1[0125]\d{8}$/.test(p)) p = '20' + p; else if (/^05\d{8}$/.test(p)) p = (k === '971' ? k : '966') + p.slice(1); else if (/^5\d{8}$/.test(p)) p = (k === '971' ? k : '966') + p; else if (k === '974' && /^[3-7]\d{7}$/.test(p)) p = k + p;
  return /^\d{10,15}$/.test(p) && !/^0/.test(p) ? p : null
}

// ---------- الحفظ
const bare = i => Object.fromEntries(Object.entries(i).filter(([k]) => k[0] !== '_')), dump = () => ({ v: 2, app: 'raff', items: items.map(bare), mats: mats.map(bare), exp: exp.map(bare), assets: assets.map(bare), chs: chs.map(bare), cats, logo, text: Object.fromEntries(TEXT.map(k => [k, $(k).value])), rates: rateV, rdT });
let svT, warned = false; const save = () => { if (demo) return; clearTimeout(svT); svT = setTimeout(async () => { if (!await store.write(dump()) && !warned) { warned = true; $('st').textContent = 'متصفحك ما يسمح بالحفظ. اسحب نسخة احتياطية قبل ما تقفل.' } }, 400) };
const pic = v => typeof v === 'string' && /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '', str = (v, n = 400) => String(v ?? '').slice(0, n);
function restore(d) {
  if (d?.app !== 'raff' || !Array.isArray(d.items)) return false; const seen = new Set();
  items = d.items.slice(0, 5000).map(i => { let id = str(i.id, 40) || uid(); if (seen.has(id)) id = uid(); seen.add(id); return { id, no: C.num(i.no), name: str(i.name), desc: str(i.desc, 1000), cat: str(i.cat, 80), code: str(i.code, 80), src: str(i.src, 80), sup: str(i.sup, 40) || undefined, file: str(i.file, 120), srcName: i.srcName == null ? undefined : str(i.srcName), srcCode: i.srcCode == null ? undefined : str(i.srcCode, 80), price: C.num(i.price), cur: CUR[i.cur] ? i.cur : '', cs: !!i.cs, moq: C.num(i.moq), qty: C.num(i.qty), mg: C.num(i.mg), cost: C.num(i.cost), fix: C.num(i.fix), box: C.num(i.box) > 1 ? C.num(i.box) : null, bx: C.num(i.bx), was: C.num(i.was), off: !!i.off, ok: !!i.ok, gone: !!i.gone, flags: Array.isArray(i.flags) ? i.flags.map(f => str(f, 120)) : [], img: pic(i.img), strip: pic(i.strip) || undefined, rec: i.rec && Array.isArray(i.rec.lines) ? { yield: C.num(i.rec.yield) || 1, waste: C.num(i.rec.waste), lines: i.rec.lines.slice(0, 200).map(l => ({ m: str(l.m, 40), q: C.num(l.q), u: C.UN[l.u] ? l.u : 'حبة' })) } : undefined } });
  const arr = (k, f) => (Array.isArray(d[k]) ? d[k] : []).slice(0, 2000).map(f); mats = arr('mats', m => ({ id: str(m.id, 40) || uid(), name: str(m.name), code: str(m.code, 80), desc: str(m.desc), price: C.num(m.price), pack: C.num(m.pack), unit: C.UN[m.unit] ? m.unit : 'حبة' })); exp = arr('exp', e => ({ name: str(e.name, 80), v: C.num(e.v) })); assets = arr('assets', a => ({ name: str(a.name, 80), price: C.num(a.price), left: C.num(a.left), years: C.num(a.years) })); chs = arr('chs', c => ({ name: str(c.name, 60), pct: C.num(c.pct) })); mat0 = null;
  let n = top(); items.forEach(i => i.no ??= ++n); cats = Object.fromEntries(Object.entries(d.cats || {}).filter(([, v]) => C.num(v) != null).map(([k, v]) => [k, +v])); logo = pic(d.logo); TEXT.forEach(k => d.text?.[k] != null && ($(k).value = d.text[k])); if (!SELL.includes($('cb').value)) $('cb').value = 'SAR'; rateV = Object.fromEntries(Object.entries(d.rates || {}).filter(([c, v]) => CUR[c] && C.num(v) > 0).map(([c, v]) => [c, String(+v)]));
  demo = false; rdT = d.rdT ?? true; view = 'all'; openId = null; return true;
}
function leaveDemo() { if (!demo) return; demo = false; rdT = false; items = []; cats = {}; mats = []; mat0 = null; if (kind !== 'shop') { exp = []; assets = []; chs = []; $('ob').value = ''; $('om').value = 'sar'; $('mg').value = '35'; $('rd').value = '5' } openId = null; for (const [k, v] of Object.entries(DEMO)) if ([v, KIT[k], String(v * X())].includes($(k).value)) $(k).value = ''; $('tr').hidden = true; md() }
function keep(text) { undo = { items: items.map(i => ({ ...bare(i), rec: i.rec && structuredClone(i.rec) })), cats: { ...cats }, mats: mats.map(bare) }; const u = $('un'); u.replaceChildren(text, E('button', { type: 'button', click: () => { items = undo.items; cats = undo.cats; mats = undo.mats; mat0 = null; undo = null; u.hidden = true; all() } }, 'تراجع')); u.hidden = false }

// ---------- الخطوات
const NEXT = { 1: 'الأسعار', 2: 'الكتالوج' };
function go(n, quiet) {
  step = n; [1, 2, 3].forEach(k => $('s' + k).hidden = k !== n); document.querySelectorAll('[data-go]').forEach(b => +b.dataset.go === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); $('hero').hidden = n > 1; if (n === 1) fitAll(); $('back').hidden = n === 1; $('next').hidden = n === 3; $('next').textContent = NEXT[n] || ''; list(); preview(); if (n === 1 && G) guard();
  if (n === 2) { autoRd(); list() }
  if (!quiet) { const h = document.querySelector('.top').offsetHeight; scrollTo(0, Math.min(scrollY, h)); $('s' + n).querySelector('h2[tabindex]').focus({ preventScroll: true }) }
}
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(+b.dataset.go))); $('next').addEventListener('click', () => go(step + 1)); $('back').addEventListener('click', () => go(step - 1));
// يخفي اللي ما يخص نوع الشغل: تاجر ما يشوف الوصفات، ومطبخ ما يشوف الشحنة
function md() { const v = $('md').value, make = v !== 'buy' || items.some(i => i.rec) || mats.length > 0; document.querySelectorAll('[data-m]').forEach(e => { const m = e.dataset.m; e.hidden = m === 'buy' ? v === 'make' : m === 'make' ? !make : v !== 'make' }); $('mds').value = v; $('new1').className = v === 'make' ? 'go' : 'sec'; $('new1').textContent = v === 'make' ? 'أضف منتج' : 'أضف بيدك' }
$('mds').addEventListener('change', () => { const v = $('mds').value; $('md').value = v; if (demo && v !== 'both' && (v === 'make') !== (kind === 'kitchen')) return demoOf(v === 'make' ? 'kitchen' : 'shop'); md(); list(); save() });

// ---------- الرسم
let pvT; const preview = () => { clearTimeout(pvT); if (step === 3) pvT = setTimeout(() => { const y = $('pv').scrollTop, D = sale(); draw($('pv'), D); $('pv').scrollTop = y; check(D) }, 120) };
function check(D) {
  const codes = $('showc').checked ? [] : items.filter(i => i.code && !D.items.some(d => (d.name + d.desc).includes(i.code))).map(i => i.code), h = JSON.stringify({ ...D, logo: '', items: D.items.map(i => ({ ...i, img: '' })) }), leak = codes.filter(c => h.includes('"' + c + '"') && !D.items.some(d => d.code === c));
  $('ex').textContent = !phone() ? 'اكتب رقم الواتساب عشان يشتغل زر الطلب.' : leak.length ? 'انتبه: فيه أرقام موديلات ظاهرة للزبون.' : $('showc').checked ? 'سعر المورد وتكاليفك غير موجودة في صفحة الزبون. رقم الموديل ظاهر لأنك اخترت هذا.' : 'سعر المورد وتكاليفك ورقم الموديل غير موجودة في صفحة الزبون، حتى في الكود.';
}
function money(it) {
  const g = gain(it), c = C.cost(it, S, sh), v = sell(it), p = it._pf, ex = it._ch; it._dt?.();
  if (it._mc && !it.rec) it._mc.textContent = it.price == null ? '' : `الكرتون فيه ${it.box} حبة، والحبة بـ${N(+C.each(it).toFixed(2))}`; else if (it._mc) it._mc.textContent = it.price == null ? (it.rec.lines.length ? 'ناقصة' : 'بدون وصفة') : N(+it.price.toFixed(2));
  if (ex) { ex.hidden = !S.ch.length || v == null; ex.textContent = v == null ? '' : S.ch.map(c => `${c.name.trim()}: ${N(C.chPrice(v, S, c.pct))} ${U()}`).join('، ') }
  paintMg(it); if (!p) return; p.className = 'pf' + (low(it) ? ' dn' : '');
  p.replaceChildren(g == null ? it.rec ? (it.rec.lines.length ? 'كمّل الوصفة: فيه مادة ناقصها السعر أو الكمية.' : 'أضف مواد الوصفة عشان نحسب تكلفتها.') : (it.price == null ? 'اكتب سعر المورد عشان نحسب ربحك.' : 'اكتب سعر الصرف عشان نحسب ربحك.') : E('span', {}, `تكلفتك ${N0(c)}`), ...(g == null ? [] : [E('b', {}, g < 0 ? `تخسر ${N0(-g)}` : `تربح ${N0(g)} (${v ? Math.round(g / v * 100) : 0}%)`)]));
}
function field(it, label, k, o = {}) {
  const i = E(o.area ? 'textarea' : 'input', { type: o.num ? 'number' : 'text', inputmode: o.num ? 'decimal' : null, step: o.num ? 'any' : null, min: o.num ? '0' : null, list: o.list, placeholder: o.ph, autocomplete: 'off' }); i.value = it[k] ?? '';
  i.addEventListener('input', () => { it[k] = o.num ? C.num(i.value) : i.value; o.then?.(); refresh() }); if (o.change) i.addEventListener('change', o.change); return E('label', { class: o.all && 'all' }, label, i, o.hint && E('small', {}, o.hint));
}
async function shrink(f, m, type, q) { const b = await createImageBitmap(f), k = Math.min(1, m / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, b.width * k); c.height = Math.max(1, b.height * k); const g = c.getContext('2d'); if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height) } g.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL(type, q) }
// ---------- المواد والوصفة
const per = m => { const c = C.unitCost(m), b = C.UN[m.unit]?.[0]; return c == null ? 'ناقص السعر أو الحجم' : b === 'g' ? `الكيلو بـ${N(+(c * 1000).toFixed(2))}` : b === 'ml' ? `اللتر بـ${N(+(c * 1000).toFixed(2))}` : b === 'm' ? `المتر بـ${N(+c.toFixed(2))}` : `الحبة بـ${N(+c.toFixed(2))}` };
const users = m => items.filter(i => i.rec?.lines.some(l => l.m === m.id));
function matFields(m, then) {
  const un = E('select', {}, ...Object.keys(C.UN).filter(u => !/ملعقة|كوب|سم/.test(u)).map(u => E('option', { value: u, selected: m.unit === u }, u))); un.addEventListener('change', () => { m.unit = un.value; items.forEach(i => i.rec?.lines.forEach(l => { if (l.m === m.id && !C.kin(m.unit).includes(l.u)) l.u = m.unit })); then?.(); refresh() });
  return E('div', { class: 'rw', focusin: () => { mat0 ??= mats.map(bare) } }, field(m, 'اسم المادة', 'name', { ph: 'دقيق', change: then }), field(m, 'السعر اللي دفعته', 'price', { num: true, ph: '32', change: () => { matNote(); then?.() } }), field(m, 'حجم العبوة', 'pack', { num: true, ph: '10', change: () => { matNote(); then?.() } }), E('label', {}, 'الوحدة', un));
}
function matNote() { settings(); const n = mat0 ? C.planMats(items, mat0, mats, S).rows.length : 0, p = $('mnote'); p.hidden = !n; if (n) p.replaceChildren(`تأثر ${say(n, 'منتج واحد', 'منتجين', 'منتجات', 'منتج')} بهذا التغيير. `, E('button', { type: 'button', click: () => { p.hidden = true; G = { mat: true, m0: mat0, cut: new Set(), pick: {} }; guard(); $('gd').focus({ preventScroll: true }); $('gd').scrollIntoView({ block: 'start' }) } }, 'شوف وش صار على ربحك')) }
function newMat(name = '') { const m = { id: uid(), name, code: '', desc: '', price: null, pack: null, unit: 'كيلو' }; mats.push(m); return m }
let openMat = null;
function matList() {
  mats.forEach(m => delete m._s); $('mats').replaceChildren(...mats.map(m => { m._s = E('small'); const nm = E('span', {}, m.name || 'مادة بدون اسم'), msg = E('small', { class: 'all', role: 'status' }), d = E('details', { class: 'mat', open: openMat === m.id }, E('summary', {}, nm, m._s), matFields(m, () => { nm.textContent = m.name || 'مادة بدون اسم' })); d.lastChild.append(E('div', { class: 'all' }, E('button', { type: 'button', click: () => { const u = users(m); if (u.length) { msg.textContent = `مستخدمة في ${u.map(i => i.name || 'منتج').join('، ')}. شيلها من الوصفة أول.`; return } keep(`انحذفت ${m.name || 'المادة'}.`); mats = mats.filter(x => x !== m); all() } }, 'احذف المادة')), msg); return d })); extras();
}
function recipe(it) {
  const box = E('div', { class: 'all' }), paint = () => {
    const R = it.rec, costs = []; if (!R) return box.replaceChildren(); let bad = null;
    const lines = R.lines.map(l => {
      const m = mats.find(m => m.id === l.m), c = E('span', { class: 'c' }), sel = E('select', { class: 'all', 'aria-label': 'المادة' }, E('option', { value: '' }, 'اختر المادة'), ...mats.map(x => E('option', { value: x.id, selected: x === m }, x.name || 'مادة بدون اسم')), E('option', { value: '+' }, '+ مادة جديدة'));
      sel.addEventListener('change', () => { if (sel.value === '+') { mat0 ??= mats.map(bare); const n = newMat(); l.m = n.id; l.u = 'جرام'; matList() } else { l.m = sel.value; const n = mats.find(x => x.id === l.m); if (n && !C.kin(n.unit).includes(l.u)) l.u = n.unit === 'كيلو' ? 'جرام' : n.unit === 'لتر' ? 'مل' : n.unit } paint(); refresh() });
      const q = E('input', { type: 'number', inputmode: 'decimal', step: 'any', min: '0', placeholder: 'الكمية', 'aria-label': 'الكمية' }); q.value = l.q ?? ''; q.addEventListener('input', () => { l.q = C.num(q.value); refresh() });
      const u = E('select', { 'aria-label': 'الوحدة' }, ...(m ? C.kin(m.unit) : [l.u]).map(k => E('option', { value: k, selected: k === l.u }, k))); u.addEventListener('change', () => { l.u = u.value; refresh() });
      costs.push(() => { const v = m && C.lineCost(l, m); c.textContent = v == null ? (m && C.unitCost(m) == null ? 'المادة ناقصها السعر أو الحجم' : '') : `${N(+v.toFixed(2))} ${U()}` });
      return E('div', { class: 'rl' }, sel, c, q, u, E('button', { type: 'button', 'aria-label': 'شيل ' + (m?.name || 'المادة'), click: () => { R.lines = R.lines.filter(x => x !== l); paint(); refresh() } }, 'شيل'), m && (C.unitCost(m) == null || !m.name) ? E('div', { class: 'all' }, matFields(m, () => { sel.selectedOptions[0].textContent = m.name || 'مادة بدون اسم'; matList() })) : null);
    });
    box.replaceChildren(E('b', {}, 'مواد الوصفة'), ...lines, E('div', { class: 'bar', style: 'margin:10px 0' }, E('button', { type: 'button', click: () => { R.lines.push({ m: '', q: null, u: 'جرام' }); paint(); refresh() } }, 'أضف مادة للوصفة')), E('div', { class: 'rw', style: 'border:0;padding:0' }, field(R, 'كم حبة تطلع منها', 'yield', { num: true, ph: '1', hint: 'كيكة تنقطع 10 قطع، اكتب 10' }), field(R, 'هدر وتلف %', 'waste', { num: true, ph: '0', hint: 'اللي يخرب أو ما ينباع' })));
    box._u = () => costs.forEach(f => f()); box._u();
  }; paint(); return box;
}
// وين يروح سعر البيع
const parts = it => { const v = sell(it), g = gain(it); if (g == null || !v) return null; const [xs, xw] = C.extra(it, S, sh); return { v, g, L: [[it.rec ? 'المواد' : it.box > 1 ? 'سعر المورد للحبة' : 'سعر المورد', C.each(it) * C.rateOf(it, S)], ['الشحنة', xs], ['تالف ومنتهي', xw], ['تكاليف القطعة', S.cf + (it.cost || 0)], ['عمولة ورسوم', v * S.cp / 100], ['مصاريف الشهر والإهلاك', v * S.fx / 100 + S.fp]] } };
function split(it) {
  const p = parts(it); if (!p) return null; const { v, g } = p, L = [...p.L.filter(x => Math.abs(x[1]) > .004), [g < 0 ? 'خسارتك' : 'ربحك', g]];
  return E('div', {}, E('b', {}, `وين يروح سعر البيع (${N(v)} ${U()})`), E('ul', { class: 'sp' }, ...L.map(([t, x], i) => E('li', { class: i === L.length - 1 && g < 0 && 'lo' }, E('span', {}, t), E('span', {}, `${N(+x.toFixed(2))} (${Math.round(x / v * 100)}%)`)))));
}
// كل 100 ريال تبيعها وين تروح: من مجموع المنتجات
function flow() {
  const P = items.filter(i => !i.off).map(parts).filter(Boolean), v = P.reduce((t, p) => t + p.v, 0), g = P.reduce((t, p) => t + p.g, 0), rec = items.some(i => i.rec), buy = items.some(i => !i.rec), names = [rec && buy ? 'المورد والمواد' : rec ? 'المواد' : 'المورد', 'الشحن', 'التالف', kind === 'kitchen' && demo ? 'التغليف' : 'التوصيل والتغليف', 'العمولات', 'المصاريف'], u = U();
  let R = v ? names.map((n, k) => [n, P.reduce((t, p) => t + p.L[k][1], 0) / v * 100]).filter(x => x[1] > .4) : []; const me = v ? Math.round(g / v * 100) : 0;
  if (R.length) { const left = 100 - me, F = R.map(x => Math.floor(x[1])); let d = left - F.reduce((a, b) => a + b, 0); R.map((x, i) => [x[1] - F[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (d > 0) { F[i]++; d-- } }); R = R.map((x, i) => [x[0], F[i]]).filter(x => x[1]) }
  const last = me < 0 ? ['تخسر', -me] : ['يبقى لك', me], cl = me < 0 ? 'lo' : 'me';
  for (const id of ['fw1', 'fw2']) { const b = $(id); b.hidden = !v; if (!v) continue; b.replaceChildren(E('div', { class: 'fb', 'aria-hidden': 'true' }, ...R.map(([, n]) => E('i', { style: `flex:${n} 0 0` }, n > 7 ? String(n) : '')), last[1] ? E('i', { class: cl, style: `flex:${Math.max(last[1], 6)} 0 0` }, String(last[1])) : null), E('ul', { class: 'fl2' }, ...R.map(([t, n]) => E('li', {}, t, E('b', {}, String(n)))), E('li', { class: cl }, last[0], E('b', {}, String(last[1]))))) }
  const say100 = me < 0 ? `تخسر ${-me} في كل 100 ${u} تبيعها` : `يبقى لك ${me} من كل 100 ${u} تبيعها`; $('hl').textContent = demo || !v ? `كل 100 ${u} تبيعها، كم يبقى لك؟` : say100; $('hl2').textContent = v ? say100 : 'أضف منتج بسعره أول'; $('hs').hidden = !demo && !!v; $('fw1').setAttribute('aria-label', say100);
}
// ---------- المصاريف والقنوات
function extraList() {
  const del = (L, x, t) => E('button', { type: 'button', click: () => { L.splice(L.indexOf(x), 1); extraList(); refresh() } }, t);
  $('exps').replaceChildren(...exp.map(e => E('div', { class: 'rw t' }, field(e, 'المصروف', 'name', { ph: 'إيجار' }), field(e, `بالشهر (${U()})`, 'v', { num: true, ph: '3000' }), del(exp, e, 'شيله'))), ...assets.map(a => { a._s = E('small', { class: 'all' }); return E('div', { class: 'rw' }, field(a, 'الجهاز أو الأصل', 'name', { ph: 'فرن' }), field(a, 'اشتريته بـ', 'price', { num: true, ph: '6000' }), field(a, 'كم سنة تستخدمه', 'years', { num: true, ph: '5' }), field(a, 'قيمته بعدها', 'left', { num: true, ph: '0' }), a._s, E('div', { class: 'all' }, del(assets, a, 'شيله'))) }));
  const chip = (t, f) => E('button', { type: 'button', click: () => { f(); extraList(); refresh(); const r = $('exps').querySelectorAll('.rw'); r[f.asset ? r.length - 1 : exp.length - 1]?.querySelector('input').focus() } }, t), as = () => assets.push({ name: '', price: null, years: null, left: null }); as.asset = true;
  $('echip').replaceChildren(...['إيجار', 'رواتب', 'كهرباء وماء', 'اشتراكات'].filter(t => !exp.some(e => e.name === t)).map(t => chip('+ ' + t, () => exp.push({ name: t, v: null }))), chip('+ مصروف ثاني', () => exp.push({ name: '', v: null })), chip('+ جهاز أو أصل', as));
  $('chs').replaceChildren(...chs.map(c => E('div', { class: 'rw t' }, field(c, 'اسم التطبيق', 'name', { ph: 'تطبيق توصيل' }), field(c, 'عمولته %', 'pct', { num: true, ph: '25' }), del(chs, c, 'شيله')))); extras();
}
function extras() {
  mats.forEach(m => m._s && (m._s.textContent = per(m))); assets.forEach(a => a._s && (a._s.textContent = C.wear(a) ? `إهلاكه ${N0(C.wear(a))} ${U()} بالشهر` : 'اكتب السعر والسنين ونحسب إهلاكه')); const pcs = $('om').value === 'pcs', has = over.month > 0, b = +$('ob').value;
  $('bxmn').textContent = mats.length ? say(mats.length, 'مادة وحدة', 'مادتين', 'مواد', 'مادة') : ''; $('bxen').textContent = has ? `${N0(over.month)} بالشهر` : ''; $('bxcn').textContent = S.ch.map(c => `${c.name.trim()} ${N(c.pct)}%`).join('، '); $('obl').textContent = pcs ? 'كم قطعة تبيع بالشهر' : `كم تبيع بالشهر (${U()})`;
  $('onote').textContent = !has ? '' : !(b > 0) ? `مصاريفك ${N0(over.month)} ${U()} بالشهر، وما دخلت في الأسعار للحين. اكتب ${pcs ? 'كم قطعة تبيع' : 'كم تبيع'} بالشهر عشان نوزعها.` : pcs ? `مصاريفك ${N0(over.month)} ${U()} بالشهر${over.dep ? `، منها إهلاك ${N0(over.dep)}` : ''}. كل قطعة تتحمل ${N(+over.per.toFixed(2))} ${U()}.` : `مصاريفك ${N0(over.month)} ${U()} بالشهر${over.dep ? `، منها إهلاك ${N0(over.dep)}` : ''}. تاخذ ${N(+over.pct.toFixed(1))} ${U()} من كل 100 ${U()} تبيعها.${over.pct + S.cp > 80 ? ' هذا عالي جداً، تأكد من رقم المبيعات.' : ''}`;
}
$('madd').addEventListener('click', () => { if (demo) startOwn(); mat0 ??= mats.map(bare); const m = newMat(); mats.unshift(mats.pop()); openMat = m.id; matList(); save(); $('mats').querySelector('input')?.focus() });
$('cadd').addEventListener('click', () => { chs.push({ name: '', pct: null }); extraList(); refresh(); [...$('chs').querySelectorAll('.rw')].at(-1).querySelector('input').focus() });
$('mfile').addEventListener('change', e => open([...e.target.files], true));
const startOwn = () => { leaveDemo(); $('st').textContent = 'شلنا المثال. هذي بياناتك أنت، وتنحفظ على جهازك.'; all() };
function matFile(L) {
  mat0 = mats.map(bare); const P = C.match(mats, L); let up = 0, add = 0; const put = (m, n) => { const k = C.packOf(`${n.name} ${n.desc}`); m.price = n.price == null ? null : +(n.price * C.rateOf(n, S)).toFixed(4); if (k) Object.assign(m, k) };
  P.pairs.forEach(({ o, n, sure }) => { if (!sure) return P.added.push(n); const a = C.unitCost(o); if (n.price != null) put(o, n); if (Math.abs((C.unitCost(o) ?? 0) - (a ?? 0)) > 1e-9) up++ }); P.added.forEach(n => { const m = newMat(n.name); m.code = n.code; m.desc = n.desc; m.unit = 'حبة'; put(m, n); add++ });
  $('bxm').open = true; const miss = mats.filter(m => C.unitCost(m) == null).length; $('st').textContent = `${[up && `تحدّث سعر ${say(up, 'مادة وحدة', 'مادتين', 'مواد', 'مادة')}`, add && `انضافت ${say(add, 'مادة وحدة', 'مادتين', 'مواد', 'مادة')}`].filter(Boolean).join('، و') || 'أسعار المواد ما تغيّرت'}.${miss ? ` فيه ${miss} ناقصها حجم العبوة أو السعر.` : ''}`; all(); if (up && C.planMats(items, mat0, mats, S).rows.length) { G = { mat: true, m0: mat0, cut: new Set(), pick: {} }; guard(); $('gd').focus({ preventScroll: true }); $('gd').scrollIntoView({ block: 'start' }) } else $('bxm').scrollIntoView({ block: 'start' });
}

function details(it) {
  const note = E('small', { role: 'status' }), cs = E('select', {}, ...Object.entries(CUR).map(([k, v]) => E('option', { value: k, selected: (it.cur || cb()) === k }, v))); cs.addEventListener('change', () => { it.cur = cs.value; it.cs = true; rates(); list(); refresh() });
  const rc = recipe(it); it._dt = () => rc._u?.();
  const mode = (on, t) => E('button', { type: 'button', 'aria-pressed': String(!!it.rec === on), click: () => { if (!!it.rec === on) return; if (on) it.rec = it.rec0 || { yield: 1, waste: null, lines: [{ m: '', q: null, u: 'جرام' }] }; else { it.rec0 = it.rec; it.rec = undefined; if (it.price != null) it.price = +it.price.toFixed(2) } it.fix = null; md(); list(); refresh() } }, t);
  return E('div', { class: 'dt' }, E('div', { class: 'all seg', role: 'group', 'aria-label': 'كيف يجيك المنتج' }, mode(false, 'أشتريه جاهز'), mode(true, 'أسويه من مواد')), rc, field(it, 'الوصف', 'desc', { all: true }), field(it, 'القسم', 'cat', { list: 'cl', change: () => { catalogs(); refresh() } }), !it.rec && field(it, 'كم حبة في الكرتون', 'box', { num: true, ph: '1', hint: 'لو سعر المورد للكرتون وتبيع بالحبة', change: () => { it.bx = null; it.fix = null; list(); refresh() } }), !it.rec && field(it, it.box > 1 ? 'كم كرتون في الشحنة' : 'الكمية في الشحنة', 'qty', { num: true, ph: String(C.qtyOf({ ...it, qty: null })), hint: 'عشان توزيع تكلفة الشحنة' }),
    !it.rec && E('label', {}, 'عملة سعر المورد', cs), !it.rec && field(it, 'كود المورد', 'code'), it.moq && E('small', { class: 'all' }, `رقم المنتج ${it.no}، وأقل كمية عند المورد ${it.moq}.`),
    E('label', { class: 'fr' }, 'الصورة', E('input', { type: 'file', accept: 'image/*', change: async e => { const f = e.target.files[0]; if (!f) return; try { it.img = await shrink(f, 700, 'image/jpeg', .85); list(); save(); preview() } catch { note.textContent = 'ما قدرت أقرا الصورة. جرّب PNG أو JPG.' } } }), E('span', { class: 'lk' }, it.img ? 'غيّرها' : 'اختر صورة'), note),
    E('div', { class: 'all bar' }, it.off ? null : E('button', { type: 'button', click: () => { it.off = true; list(); refresh() } }, 'أخفه عن الزبون'), E('button', { type: 'button', class: 'dn', click: () => { keep(`انحذف ${it.name.trim() || 'المنتج'}.`); items = items.filter(x => x !== it); all() } }, 'احذف المنتج')));
}
const thumb = it => it.img ? E('img', { class: 'im', src: it.img, alt: '' }) : null, numIn = l => E('input', { type: 'number', inputmode: 'decimal', step: 'any', min: '0', 'aria-label': l });
// الاسم الطويل ينزل سطر ثاني بدل ما ينقص
const fit = x => { if (x.offsetParent) { x.style.height = 'auto'; x.style.height = x.scrollHeight + 'px' } }, fitAll = () => { if (!window.CSS.supports('field-sizing', 'content')) $('list').querySelectorAll('.nm').forEach(fit) };
const arrow = (op, t, f) => E('button', { type: 'button', class: 'ch0', 'aria-expanded': String(op), 'aria-label': op ? 'أقفل' : t, click: f });
// الخطوة 1: المنتج نفسه وسعره عليك
let manyF = false;
function row(it) {
  const op = openId === it.id, li = E('li', { class: [(it.flags.length && !it.ok) && 'f', it.off && 'off', !it.img && 'ni'].filter(Boolean).join(' ') }), cp = numIn('سعر المورد: ' + it.name), cur = it.cur || cb(); cp.value = it.price ?? ''; it._mc = it.rec ? E('b') : null;
  cp.addEventListener('input', () => { it.price = C.num(cp.value); it.fix = null; it.ok = it.price != null; refresh() }); cp.addEventListener('change', () => { if (it.flags.length) list() });
  const link = (t, f) => E('button', { type: 'button', click: f }, t), unit = [it.box > 1 && 'للكرتون', cur !== cb() && CUR[cur]].filter(Boolean).join('، '), old = it.was != null && it.price != null && it.was !== it.price;
  li.append(...[thumb(it), E('div', { class: 'bd' }, E('textarea', { class: 'nm', rows: 1, 'aria-label': 'اسم المنتج', placeholder: 'اسم المنتج', keydown: e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur() } }, input: e => { it.name = e.target.value.replace(/\n/g, ' '); fit(e.target); refresh() } }, it.name),
    E('small', {}, [it.code, it.cat, it.rec && `من ${say(it.rec.lines.length, 'مادة وحدة', 'مادتين', 'مواد', 'مادة')}`, manyF && it.file].filter(Boolean).join('، ')), !it.rec && it.box > 1 ? (it._mc = E('small')) : null),
    E('div', { class: 'pc' }, it.rec ? it._mc : cp, unit && E('small', {}, unit), old && E('small', {}, `كان ${N(it.was)}`)), arrow(op, it.rec ? 'الوصفة والتفاصيل' : 'التفاصيل', () => { openId = op ? null : it.id; list() }),
    it.strip && !it.ok ? E('img', { class: 'sp all', src: it.strip, alt: 'قصاصة من الورقة' }) : null,
    it.gone ? E('p', { class: 'fl all' }, 'اختفى من آخر ملف للمورد') : null,
    it.flags.length ? E('p', { class: 'fl all' }, it.flags.join('، '), !it.ok && it.price != null && link('تمام', () => { it.ok = true; list(); save() })) : null,
    !it.rec && !it.box && it.bx ? E('p', { class: 'fl all bxl' }, `شكله كرتون فيه ${it.bx} حبة.`, link(`اقسمه على ${it.bx}`, () => { it.box = it.bx; it.bx = null; it.fix = null; list(); refresh() })) : null,
    it.off ? E('p', { class: 'fl all keep' }, 'مخفي عن الزبون.', link('أظهره', () => { it.off = false; it.gone = false; list(); refresh() })) : null].filter(Boolean));
  if (op) li.append(details(it)); money(it); return li;
}
// الخطوة 2: سعر البيع والربح
let openP = null;
// ربح المنتج: لو كتبت السعر بيدك نطلع نسبته، ولو كتبت النسبة نطلع السعر
const markOf = it => { if (it.fix == null) return C.marginOf(it, S); const c = C.cost(it, S, sh), g = gain(it); return c && g != null ? +(g / c * 100).toFixed(1) : null };
function paintMg(it, force) { if (!it._mp) return; if (force || document.activeElement !== it._mp) it._mp.value = markOf(it) ?? ''; if (force || document.activeElement !== it._gp) { const g = gain(it); it._gp.value = g == null ? '' : +g.toFixed(Math.abs(g) >= 100 ? 0 : 2) } const own = it.fix != null || it.mg != null, d = S.cats[it.cat] ?? S.mg; it._bk.hidden = !own; it._bk.textContent = `رجّعه إلى ${N(d)}%`; if (it._two) it._two.hidden = !own }
function rowP(it) {
  const op = openP === it.id, li = E('li', { class: [it.off && 'off', !it.img && 'ni'].filter(Boolean).join(' ') }), sp = numIn('سعر البيع: ' + it.name), box = op && E('div', { class: 'all' }); sp.value = sell(it) ?? ''; it._sp = sp; it._pf = E('p', { class: 'pf' }); it._ch = E('small'); if (box) it._dt = () => box.replaceChildren(...[split(it)].filter(Boolean));
  const mp = numIn('ربح المنتج بالمئة: ' + it.name), back = E('button', { type: 'button', click: () => { it.fix = null; it.mg = null; refresh() } }), gp = numIn(`ربح المنتج بال${U()}: ` + it.name); it._mp = mp; it._gp = gp; it._bk = back;
  mp.addEventListener('input', () => { it.mg = C.num(mp.value) == null ? null : Math.max(0, +mp.value); it.fix = null; refresh() }); mp.addEventListener('blur', () => paintMg(it, true));
  gp.addEventListener('input', () => { const v = C.num(gp.value), c = C.cost(it, S, sh); it.fix = v == null || c == null ? null : C.roundUp((v + c) / (1 - C.pcOf(S) / 100), S.rd); it.mg = null; refresh() }); gp.addEventListener('blur', () => paintMg(it, true));
  sp.addEventListener('input', () => { it.fix = C.num(sp.value); refresh() }); sp.addEventListener('blur', () => { if (sp.value === '') sp.value = sell(it) ?? '' });
  const open = E('div', { class: 'dt' }, E('label', {}, 'ربحه %', mp), E('label', {}, `ربحه بال${U()}`, gp), E('div', { class: 'all bar two', hidden: true }, back), field(it, 'تكلفة زيادة عليه', 'cost', { num: true, ph: '0', hint: `بال${U()}، لهذا المنتج بس` }), box); it._two = open.querySelector('.two');
  li.append(...[thumb(it), E('div', { class: 'bd', click: () => { openP = op ? null : it.id; list() } }, E('b', {}, it.name.trim() || 'منتج بدون اسم'), it._pf, it._ch), E('div', { class: 'pc s' }, sp), arrow(op, 'غيّر الربح', () => { openP = op ? null : it.id; list() }), op && open].filter(Boolean)); money(it); return li;
}
function list() {
  settings(); manyF = new Set(items.map(i => i.file).filter(Boolean)).size > 1; items.forEach(i => { for (const k of ['_sp', '_pf', '_ch', '_mc', '_dt', '_mp', '_gp', '_bk', '_two']) delete i[k] }); const bad = items.filter(i => i.flags.length && !i.ok), lo = items.filter(low), q = $('q').value.trim().toLowerCase(); if (view === 'bad' && !bad.length) view = 'all'; if (view2 === 'low' && !lo.length) view2 = 'all';
  $('sum').textContent = items.length ? `${say(items.length, 'منتج واحد', 'منتجين', 'منتجات', 'منتج')}${bad.length ? `، ${bad.length} منها تحتاج نظرة منك.` : '.'}` : 'ما فيه منتجات للحين.'; $('th1').hidden = $('th2').hidden = !items.length; $('th1').lastChild.textContent = items.some(i => i.rec) ? 'التكلفة' : 'سعر المورد'; $('q').hidden = items.length < 9;
  const tabs = (box, L, cur, set) => box.replaceChildren(...(L.filter(x => x[2]).length > 1 ? L.filter(x => x[2]).map(([k, t]) => E('button', { type: 'button', 'aria-pressed': String(cur === k), click: () => { set(k); list() } }, t)) : []));
  tabs($('flt'), [['all', `الكل (${items.length})`, items.length], ['bad', `تحتاج نظرة (${bad.length})`, bad.length]], view, k => view = k); tabs($('flt2'), [['all', `الكل (${items.length})`, items.length], ['low', `ربحها قليل (${lo.length})`, lo.length]], view2, k => view2 = k);
  $('q2').hidden = $('q').hidden; if ($('q2').value !== $('q').value) $('q2').value = $('q').value; const hit = (L, id) => L.filter(i => !q || i.id === id || (i.name + ' ' + i.code + ' ' + i.desc).toLowerCase().includes(q)), show = (ul, L, f) => { ul.replaceChildren(...L.slice(0, page).map(f)); if (L.length > page) ul.append(E('li', { style: 'display:block' }, E('button', { type: 'button', class: 'more', click: () => { page += 50; list() } }, `أظهر 50 زيادة (باقي ${N(L.length - page)})`))) };
  if (step === 1) show($('list'), hit(view === 'bad' ? bad : items, openId), row); if (step === 2) show($('list2'), hit(view2 === 'low' ? lo : items.filter(i => !i.off), openP), rowP); boxes(); totals(); fitAll() }
// كراتين كثيرة: زر واحد يقسمها كلها
function boxes() { const L = items.filter(i => !i.rec && !i.box && i.bx && i.price != null), b = $('bxs'); b.hidden = !L.length || demo; if (!b.hidden) b.replaceChildren(E('b', {}, `${say(L.length, 'منتج واحد شكله', 'منتجين شكلها', 'منتجات شكلها', 'منتج شكلها')} بالكرتون. تبيعها بالحبة؟`), E('div', { class: 'seg', style: 'margin-top:8px' }, E('button', { type: 'button', class: 'go', click: () => { keep('قسمنا الكراتين على الحبات.'); L.forEach(i => { i.box = i.bx; i.bx = null; i.fix = null }); list(); refresh() } }, 'اقسمها كلها'), E('button', { type: 'button', click: () => { L.forEach(i => i.bx = null); list(); save() } }, 'لا، السعر للحبة'))) }
// التقريب يناسب الأسعار: علبة بريالين ما تتقرب لأقرب 5
function autoRd() { if (rdT || demo) return; const L = items.map(i => i.price == null ? null : C.each(i) * C.rateOf(i, S)).filter(x => x > 0).sort((a, b) => a - b), m = L[L.length >> 1]; if (m) $('rd').value = m < 15 ? '0.25' : m < 60 ? '1' : '5' }
function totals() {
  const L = items.filter(i => !i.off && gain(i) != null), a = L.reduce((t, i) => t + gain(i), 0), b = L.reduce((t, i) => t + sell(i), 0), lo = L.filter(low).length;
  $('net').textContent = !L.length ? 'أضف منتج بسعره ونحسب لك ربحك الحقيقي.' : `لو بعت قطعة من كل منتج: تدخل ${N0(b)} ${U()}، ${a < 0 ? `وتخسر ${N0(-a)}` : `وربحك الحقيقي منها ${N0(a)} (${b ? Math.round(a / b * 100) : 0}%)`}.${lo ? ` انتبه، ${lo === 1 ? 'منتج واحد ربحه قليل أو خسران' : `${say(lo, '', 'منتجين', 'منتجات', 'منتج')} ربحها قليل أو خسرانة`}.` : ''}`; const k = b ? (a + b * S.fx / 100 + L.length * S.fp) / b : 0; if (L.length && over.month > 0 && k > 0) $('net').textContent += ` عشان تغطي مصاريفك لازم تبيع بـ${N(Math.ceil(over.month / k / 10) * 10)} ${U()} بالشهر.`;
  const on = items.filter(i => !i.off).length, adv = [S.cf && `${N(S.cf)} على القطعة`, S.cp && `${N(S.cp)}% من البيع`, S.cs && $('md').value !== 'make' && `شحنة ${N(S.cs)}`, S.ws && `تالف ${N(S.ws)}%`, over.month && `${N0(over.month)} بالشهر`, S.ch.length && 'تطبيقات'].filter(Boolean);
  $('mgn').textContent = `يعني تضرب تكلفتك في ${N(+(1 + S.mg / 100).toFixed(2))}`; $('advn').textContent = adv.length > 2 ? `${adv.length} مضافة` : adv.join('، '); $('next').disabled = !items.length; $('bt').replaceChildren(items.length ? say(on, 'منتج واحد', 'منتجين', 'منتجات', 'منتج') : 'أضف أول منتج عشان تكمل', b ? E('small', { class: a < 0 ? 'dn' : '' }, a < 0 ? 'خسران بالمجمل' : 'ربحك ', a < 0 ? null : E('b', {}, `${Math.round(a / b * 100)}%`), a < 0 ? null : ' من البيع') : '');
  flow(); $('csn').textContent = S.cs && sh ? `تزيد كل منتج ${N(+(sh * 100).toFixed(1))}% من سعر المورد` : 'تتوزع على المنتجات حسب قيمتها';
}
function catalogs() {
  const L = [...new Set(items.map(i => (i.cat || '').trim()).filter(Boolean))]; $('cl').replaceChildren(...L.map(c => E('option', { value: c }))); $('cd').hidden = !L.length;
  $('cats').replaceChildren(...L.map(c => { const i = E('input', { type: 'number', inputmode: 'decimal', min: '0', step: 'any', placeholder: `العام ${$('mg').value || 0}` }); i.value = cats[c] ?? ''; i.addEventListener('input', () => { const v = C.num(i.value); v == null ? delete cats[c] : cats[c] = v; refresh() }); return E('label', {}, c + ' %', i) }));
}
const rates = () => {
  const on = [...new Set(items.map(i => i.cur).filter(c => c && c !== cb()))]; $('rates').hidden = !on.length;
  $('rates').replaceChildren(...on.map(c => { const i = E('input', { type: 'number', inputmode: 'decimal', step: 'any', min: '0', placeholder: 'اكتب سعر الصرف', 'data-r': c }); i.value = rateV[c] ?? PEG[cb()]?.[c] ?? ''; i.addEventListener('input', () => { rateV[c] = i.value; refresh() }); return E('label', {}, `سعر ${THE[c]} بال${U()}`, i) }));
};
// تغيير العملة: الأرقام تبقى نفسها ويتغير اسم العملة. الملف اللي مكتوبة عملته يبقى عليها ونطلب سعر الصرف
function units() { document.querySelectorAll('[data-u]').forEach(e => e.textContent = U()); $('rd').options[2].textContent = `لأقرب ${U()}`; $('rd').options[3].textContent = `لأقرب نصف ${U()}`; $('rd').options[4].textContent = `لأقرب ربع ${U()}`; $('phone').placeholder = { EGP: '01XXXXXXXXX', QAR: '3XXXXXXX' }[cb()] || '05XXXXXXXX' }
$('cb').addEventListener('change', () => { rateV = {}; if (demo) return demoOf(kind); items.forEach(i => { if (!i.cs) i.cur = '' }); $('st').textContent = items.length ? `العملة صارت ${CUR[cb()]}. الأرقام اللي كتبتها بقت نفسها، ما حولناها.` : ''; units(); all() });
function refresh() { settings(); for (const i of items) { if (i._sp && document.activeElement !== i._sp) i._sp.value = sell(i) ?? ''; if (i._sp || i._mc || i._dt) money(i) } totals(); extras(); if (G && step === 1) guard(); save(); preview() }
function all() { md(); units(); rates(); catalogs(); settings(); matList(); extraList(); list(); save(); preview() }
['mg', 'cf', 'cp', 'cs', 'mn', 'ws', 'rd', 'om', 'ob'].forEach(k => $(k).addEventListener('input', () => { if (k === 'rd') rdT = true; if (k === 'mg') catalogs(); refresh() })); ['store', 'phone', 'color', 'note', 'showc'].forEach(k => $(k).addEventListener('input', () => { save(); preview() }));
$('q').addEventListener('input', () => { page = 50; openId = null; list() }); $('q2').addEventListener('input', () => { $('q').value = $('q2').value; page = 50; openP = null; list() });
$('logo').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { logo = await shrink(f, 240, 'image/png'); save(); preview() } catch { $('dm').textContent = 'ما قدرت أقرا الشعار. جرّب صورة PNG أو JPG.' } });
function addNew() {
  if (demo) { leaveDemo(); $('st').textContent = 'شلنا المثال. هذي منتجاتك أنت، وتنحفظ على جهازك.' } G = null; $('gd').hidden = true; $('ask').hidden = true; $('un').hidden = true; $('q').value = ''; view = 'all'; if (step !== 1) go(1, true);
  const it = { id: uid(), no: top() + 1, name: '', desc: '', cat: '', code: '', price: null, cur: '', flags: [], img: '' }; if ($('md').value === 'make') it.rec = { yield: 1, waste: null, lines: [{ m: '', q: null, u: 'جرام' }] }; items.unshift(it); openId = it.id; all(); const n = $('list').querySelector('.nm'); n?.focus({ preventScroll: true }); n?.closest('li').scrollIntoView({ block: 'start' });
}
$('new1').addEventListener('click', addNew); $('new2').addEventListener('click', addNew);

// ---------- الملف
const fresh = (r, file = '') => { const sup = uid(); if (r.items.filter(i => !i.img).length > r.items.length * .6) r.items.forEach(i => i.flags = (i.flags || []).filter(f => f !== 'بدون صورة')); // قائمة أسعار بدون صور أصلاً: ما ننبه على كل منتج
  let n = top(); return r.items.map(i => ({ ...i, id: uid(), no: ++n, desc: i.desc || '', code: i.code || '', cat: i.cat || '', bx: i.bx0 || C.boxOf(`${i.name}\n${i.desc || ''}`), flags: i.flags || [], cur: r.cur || '', cs: !!r.cur, sup, file, srcName: i.name, srcCode: i.code || '' })) };
function load(L, text) { page = 50; items = L; view = items.some(i => i.flags.length) ? 'bad' : 'all'; openId = null; $('st').textContent = text; all() }
function ask(L, name, text) {
  const hit = C.match(items, L).pairs.length, go = hit >= Math.min(items.length, L.length) * .25, done = f => () => { $('ask').hidden = true; f() };
  const cmp = E('button', { type: 'button', class: go && 'go', disabled: !hit, click: done(() => watch(L, name)) }, 'قارنه بمنتجاتي وحدّث الأسعار'), add = E('button', { type: 'button', class: !go && 'go', click: done(() => { keep(`انضافت ${L.length} منتج.`); load([...items, ...L], text) }) }, 'أضفه على منتجاتي'), re = E('button', { type: 'button', click: done(() => { keep('بدأنا بالملف الجديد وشلنا القديم.'); items = []; let n = 100; L.forEach(i => i.no = ++n); load(L, text) }) }, 'امسح القديم وابدأ به');
  $('askp').textContent = hit ? `عندك ${items.length} منتج محفوظ، ولقينا ${hit} منها في ${name}.` : `عندك ${items.length} منتج محفوظ، وما لقينا أي واحد منها في ${name}. شكله من مورد ثاني.`; $('askb').replaceChildren(...(go ? [cmp, add, re] : hit ? [add, cmp, re] : [add, re]), E('button', { type: 'button', click: done(() => matFile(L)) }, 'هذي مواد أستخدمها في منتجاتي')); G = null; $('gd').hidden = true; $('ask').hidden = false; $('ask').focus({ preventScroll: true }); $('ask').scrollIntoView({ block: 'start' });
}
// نفس المنتج في ملفين (كتالوج فيه صور، وقائمة فيها أسعار): نكمّل الناقص من الثاني بدل ما يتكرر
function join(sets) {
  let out = [], both = 0; for (const L of sets) {
    if (!out.length) { out = L; continue } const m = C.match(out, L), used = new Set();
    for (const { o, n, sure } of m.pairs) { if (!sure) continue; used.add(n); both++; const a = o.price, b = n.price; if (a == null && b != null) { o.price = b; o.cur = n.cur; o.flags = o.flags.filter(f => !/السعر/.test(f)) } else if (a != null && b != null && (a !== b || o.cur !== n.cur)) o.flags = [...o.flags, `سعره في ${n.file}: ${N(b)}`]; o.img ||= n.img; if (o.img) o.flags = o.flags.filter(f => f !== 'بدون صورة'); o.desc ||= n.desc; o.cat ||= n.cat; o.moq ??= n.moq; o.code ||= n.code; o.srcCode ||= n.srcCode }
    out = [...out, ...L.filter(x => !used.has(x))];
  } let n = top(); out.forEach(i => i.no = ++n); return { L: out, both };
}
async function open(list, asMat) {
  const F = [...(list instanceof FileList || Array.isArray(list) ? list : [list])].filter(Boolean); let poor = 0, ocr = 0; if (!F.length) return; if (step !== 1) go(1, true); $('pb').hidden = false; const bar = $('pb').firstElementChild, t0 = performance.now(), sets = [], bad = [], many = F.length > 1; let scan = 0; bar.style.width = '4%'; $('st').textContent = many ? `أفتح ${say(F.length, '', 'ملفين', 'ملفات', 'ملف')}` : 'أفتح الملف';
  try {
    const J = F.find(f => /\.json$/i.test(f.name)); if (J) { const d = JSON.parse(await J.text()); if (!demo && items.length) keep('رجعت النسخة الاحتياطية مكان منتجاتك.'); if (!restore(d)) { $('un').hidden = true; $('st').textContent = 'هذا الملف مو نسخة احتياطية من هنا.'; return } $('tr').hidden = true; $('st').textContent = `رجعت نسختك: ${items.length} منتج.`; all(); return }
    for (const [k, f] of F.entries()) try {
      const r = await readFile(f.name, await f.arrayBuffer(), (t, q) => { $('st').textContent = many ? `${f.name} (${k + 1} من ${F.length}): ${t}` : t; bar.style.width = Math.max(4, (k + q) / F.length * 100) + '%' }); scan += r.scanned || 0; poor += r.poor || 0; ocr += r.ocr ? 1 : 0;
      r.items.length ? sets.push(fresh(r, f.name)) : bad.push(f.name + (r.scanned ? '، ما قدرت أقرا الورقة. صوّرها من فوق وقريب، وبإضاءة قوية' : '، ما لقيت فيه منتجات')) } catch (e) { console.warn(e); bad.push(f.name + (/password/i.test(e.name + e.message) ? '، عليه كلمة سر' : /heic|heif/i.test(f.name + f.type) ? '، متصفحك ما يفتح صيغة HEIC. احفظ الصورة JPG وجرّب' : /network|fetch|load|import/i.test(e.message || '') ? '، النت ما كمّل تنزيل القارئ. جرّب مرة ثانية' : '، ما قدرت أفتحه')) }
    const no = bad.length ? ` ما انقرا: ${bad.join('؛ ')}.` : ''; if (!sets.length) { $('st').textContent = (many ? 'ما طلع شي من الملفات.' : '') + no + ' جرّب نسخة ثانية، أو ملف Excel.'; return }
    const { L, both } = join(sets), nm = sets.length > 1 ? say(sets.length, '', 'ملفين', 'ملفات', 'ملف') : sets[0][0].file, text = `${nm}: طلعت ${say(L.length, 'منتج واحد', 'منتجين', 'منتجات', 'منتج')} في ${((performance.now() - t0) / 1000).toFixed(1)} ثانية.${both ? ` ${both} منها كانت مكررة بين الملفات ودمجناها.` : ''}${scan && sets.length ? ` فيه ${scan} صفحة مصوّرة ما قدرت أقراها.` : ''}${no}${poor ? ' الصورة مو واضحة، فراجع كل سعر من القصاصة. والأفضل تصوّرها مرة ثانية من فوق وقريب، وبإضاءة قوية.' : ocr ? ' قريناها من صورة، فقارن كل صنف بالقصاصة اللي تحته.' : ''}`;
    $('un').hidden = true; leaveDemo(); if (!items.length) { let n = 100; L.forEach(i => i.no = ++n) } $('st').textContent = text; if (asMat) { $('ask').hidden = true; G = null; $('gd').hidden = true; settings(); matFile(L); if (no) $('st').textContent += no } else items.length ? ask(L, nm, text) : load(L, text);
  } catch (e) { console.error(e); $('st').textContent = 'ما قدرت أفتح الملف. جرّب نسخة ثانية منه، أو ملف Excel.' } finally { $('pb').hidden = true; $('file').value = ''; $('mfile').value = '' }
}
$('file').addEventListener('change', e => open([...e.target.files])); $('cam').addEventListener('change', e => { const L = [...e.target.files]; e.target.value = ''; open(L) });
const dz = $('drop'); ['dragover', 'dragleave', 'drop'].forEach(n => dz.addEventListener(n, e => { e.preventDefault(); dz.classList.toggle('on', n === 'dragover'); if (n === 'drop') open([...e.dataTransfer.files]) }));

// ---------- حارس الربح
function watch(L, name) { G = { L, name, cut: new Set(), pick: {}, hide: true, add: true }; guard(); $('gd').focus({ preventScroll: true }); $('gd').scrollIntoView({ block: 'start' }) }
const say = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n < 11 ? `${n} ${few}` : `${n} ${many}`;
function guard() {
  const P = G.P = G.mat ? C.planMats(items, G.m0, mats, S) : C.plan(items, G.L, S, G.cut), ch = P.rows.filter(r => r.kind !== 'same'), up = ch.filter(r => r.kind === 'up'), dn = ch.filter(r => r.kind === 'down'), pick = r => G.pick[r.o.id] ??= r.kind === 'down' ? 'keep' : 'new', loss = up.reduce((t, r) => t + (r.pb != null && r.pk != null ? r.pb - r.pk : 0), 0), re = () => { const y = scrollY; guard(); scrollTo(0, y) };
  const line = r => {
    const p = pick(r), b = (k, t) => E('button', { type: 'button', 'aria-pressed': String(p === k), click: () => { G.pick[r.o.id] = k; re() } }, t);
    return E('li', { class: !r.o.img && 'ni' }, r.o.img ? E('img', { src: r.o.img, alt: '' }) : E('span', { class: 'im', hidden: true }), E('div', {}, E('b', {}, r.o.name),
      r.kind !== 'same' && r.n?.strip ? E('span', { class: 'spw' }, E('img', { class: 'sp', src: r.n.strip, alt: 'قصاصة من الورقة' }), r.n.flags?.includes('راجع السعر') ? E('span', { class: 'dn' }, 'راجع السعر من القصاصة') : null) : null, r.kind === 'same' ? null : E('p', {}, r.kind === 'back' ? `صار له سعر: ${N(+r.b.toFixed(2))} ${U()}` : `${G.mat ? 'مواده كانت' : 'المورد كان'} ${N(+r.a.toFixed(2))} و${G.mat ? 'صارت' : 'صار'} ${N(+r.b.toFixed(2))} ${U()} `, r.pct != null && E('span', { class: r.pct > 0 ? 'dn' : 'upp' }, `(${r.pct > 0 ? 'زاد' : 'نقص'} ${N(+Math.abs(r.pct).toFixed(1))}%)`)),
      r.pb != null && r.pk != null && r.kind !== 'same' ? E('p', {}, `لو بقيت على ${N(r.was)}: ربحك `, E('span', { class: r.pk < r.pb ? 'dn' : 'upp' }, r.pk < 0 ? `يصير خسارة ${N0(-r.pk)}` : `${r.pk < r.pb ? 'ينزل' : 'يزيد'} من ${N0(r.pb)} إلى ${N0(r.pk)}`)) : null,
      !r.sure ? E('p', { class: 'dn' }, `تأكد: طابقناه مع "${r.n.name}" `, E('button', { type: 'button', style: 'padding:0 10px;font-size:14px', click: () => { G.cut.add(r.o.id); re() } }, 'مو نفس المنتج')) : null,
      r.kind === 'up' || r.kind === 'down' ? E('div', { class: 'ch', role: 'group', 'aria-label': 'سعر البيع: ' + r.o.name }, r.sug != null && r.sug !== r.was ? b('new', `${r.sug > r.was ? 'ارفعه' : 'نزّله'} إلى ${N(r.sug)}${r.ps != null ? `، ربحك ${N0(r.ps)}` : ''}`) : null, b('keep', `خلّه ${r.was == null ? 'مثل ما هو' : N(r.was)}`)) : r.kind === 'back' && r.sug != null ? E('p', {}, `سعر بيعك بهامشك: ${N(r.sug)} ${U()}`) : null));
  };
  const box = (k, t) => { const i = E('input', { type: 'checkbox' }); i.checked = G[k]; i.addEventListener('change', () => G[k] = i.checked); return E('label', { class: 'ck' }, i, t) }, bulk = k => () => { ch.forEach(r => G.pick[r.o.id] = k); re() }, tiny = (L, f) => E('p', { style: 'margin:0' }, L.map(f).join('، ') + '.');
  $('gd').replaceChildren(...[E('h2', {}, 'حارس الربح'), E('p', { class: 'big' }, G.mat ? `${[['زاد سعر', 1], ['نقص سعر', -1]].map(([t, k]) => { const L = P.moved.filter(m => m.pct * k > 0); return L.length ? `${t}: ${L.map(m => `${m.name} ${N(+Math.abs(m.pct).toFixed(1))}%`).join('، ')}. ` : '' }).join('')}تأثر ${say(ch.length, 'منتج واحد', 'منتجين', 'منتجات', 'منتج')}.${loss > .05 ? ` لو بعت قطعة من كل واحد بسعرك القديم، ينقص ربحك ${N0(loss)} ${U()}.` : ''}` : !ch.length ? 'أسعار المورد ما تغيّرت على منتجاتك.' : [up.length && `المورد رفع ${say(up.length, 'سعر واحد', 'سعرين', 'أسعار', 'سعر')}`, dn.length && `${up.length ? 'ونزّل' : 'المورد نزّل'} ${say(dn.length, 'سعر واحد', 'سعرين', 'أسعار', 'سعر')}`].filter(Boolean).join(' ') + '.' + (loss > .5 ? ` لو بعت قطعة من كل منتج زاد بسعرك الحالي، ينقص ربحك ${N0(loss)} ${U()}.` : '')),
    !G.mat && E('p', { class: 'm', style: 'margin:4px 0 0' }, `${P.same ? `اللي ما تغيّر سعرها: ${P.same}. ` : ''}أسماؤك وصورك وهوامشك تبقى مثل ما هي.`),
    ch.length > 1 ? E('div', { class: 'bar', style: 'margin:12px 0 0' }, E('button', { type: 'button', click: bulk('new') }, 'حدّث أسعاري كلها'), E('button', { type: 'button', click: bulk('keep') }, 'خلّ أسعاري كلها')) : null, E('ul', { class: 'r' }, ...P.rows.map(line)),
    P.noPrice.length ? E('div', {}, E('h3', {}, 'صارت بدون سعر عند المورد'), tiny(P.noPrice, i => i.name), E('p', { class: 'm', style: 'margin:0' }, 'بتظهر للزبون "السعر عند الطلب".')) : null,
    P.missing.length ? E('div', {}, E('h3', {}, `اختفت من ملف المورد (${P.missing.length})`), tiny(P.missing, i => i.name), box('hide', 'أخفها عن الزبون')) : null,
    P.added.length ? E('div', {}, E('h3', {}, `جديدة عند المورد (${P.added.length})`), tiny(P.added, i => { const v = C.auto(i, S, P.sh2); return i.name + (v == null ? '' : ` بـ${N(v)}`) }), box('add', 'أضفها بهامشي')) : null,
    E('div', { class: 'bar', style: 'margin:18px 0 0' }, E('button', { type: 'button', class: 'go', click: () => {
      if (G.mat) { keep('اعتمدنا أسعار البيع الجديدة.'); ch.forEach(r => r.o.fix = pick(r) === 'keep' ? r.was : r.o.fix != null ? r.sug : null); G = null; mat0 = null; $('mnote').hidden = true; $('gd').hidden = true; view = 'all'; all(); $('un').scrollIntoView({ block: 'center' }); return }
      const g = G, m = ch.filter(r => r.kind !== 'back' && pick(r) === 'new' && r.sug !== r.was).length, L = C.apply(items, g.P, g.pick, g); keep(m ? `اعتمدنا ملف المورد، وتغيّر سعر البيع في ${say(m, 'منتج واحد', 'منتجين', 'منتجات', 'منتج')}.` : 'اعتمدنا ملف المورد، وأسعار بيعك ما تغيّرت.'); let n = top(); L.forEach(i => { if (!items.some(o => o.id === i.id)) i.no = ++n }); items = L; G = null; $('gd').hidden = true; view = 'all'; $('st').textContent = 'منتجاتك محدّثة على آخر ملف من المورد.'; all(); $('un').scrollIntoView({ block: 'center' });
    } }, 'اعتمد التغييرات'), E('button', { type: 'button', click: () => { const m = G.mat; G = null; $('gd').hidden = true; if (m) { mat0 = null; $('mnote').hidden = true } $('st').textContent = m ? 'أسعار المواد تحدثت، وأسعار البيع تمشي مع هامشك.' : 'ما غيّرنا شي.' } }, G.mat ? 'أقفل' : 'إلغاء'))].filter(Boolean)); $('gd').hidden = false;
}
$('try').addEventListener('click', async () => { if (kind === 'kitchen') { mat0 = mats.map(bare); mats.forEach(m => { if (m.name === 'لحم مفروم') m.price = +(m.price * 7 / 6).toFixed(2); if (m.name === 'زبدة') m.price = +(m.price * 8 / 7).toFixed(2) }); all(); G = { mat: true, m0: mat0, cut: new Set(), pick: {} }; guard(); $('gd').focus({ preventScroll: true }); $('gd').scrollIntoView({ block: 'start' }); return } try { const r = await (await fetch('demo2.json')).json(); r.cur = ''; r.items.forEach(i => i.price != null && (i.price *= X())); watch(fresh(r), 'الملف الجديد') } catch { $('st').textContent = 'ما قدرت أفتح المثال. جرّب مرة ثانية.' } });

// ---------- التنزيل
// النسخة المستقلة: المتصفح نفسه ينزّل الملف
const dls = { save({ filename, data }) { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = E('a', { href: u, download: filename, hidden: true }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4) } };
let busy = false;
const fileName = (k, x) => `${k} ${$('store').value.trim() || 'متجري'}`.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) + '.' + x;
const MAKE = {
  cx: async () => [fileName('كتالوج', 'xlsx'), await customerXlsx(sale())],
  pdf: async () => [fileName('كتالوج', 'pdf'), await catalogPdf(sale(), t => $('dm').textContent = t)],
  html: async () => [fileName('كتالوج', 'html'), toHTML(sale())],
  ox: async () => { settings(); return [fileName('تسعير خاص', 'xlsx'), await ownerXlsx({ mats, exp, assets, over, base: +$('ob').value || 0, mode: $('om').value, store: $('store').value.trim() || 'متجرك', color: $('color').value, S, sh, cur: CUR, unit: U(), list: items.map(it => { const full = C.cost(it, S, sh); return { it, price: sell(it), full, base: full == null ? null : C.each(it) * C.rateOf(it, S), gain: gain(it), qty: C.qtyOf(it), own: it.mg ?? S.cats[it.cat] ?? null } }) })] },
  bk: async () => { settings(); return [fileName('نسخة احتياطية', 'json'), JSON.stringify(dump())] },
};
document.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', async () => {
  const k = b.dataset.x, tell = t => $('dm').textContent = t; if (busy) return;
  if (k === 'ox' || k === 'bk' ? !items.length : !sale().items.length) return tell('ما فيه منتجات تنسحب.');
  if (k === 'html' && !phone()) { tell('اكتب رقم الواتساب أول، السلة ترسل عليه.'); $('phone').focus(); return }
  busy = true; tell('أجهز الملف');
  try { const [filename, data] = await MAKE[k](); await dls.save({ filename, data }); tell(k === 'ox' || k === 'bk' ? 'نزل ملفك الخاص، تلقاه في التنزيلات. لا ترسله لأحد.' : 'نزل الملف، تلقاه في التنزيلات.') }
  catch (e) { console.error(e); tell('ما نزل الملف. افتح الصفحة من سفاري أو كروم وجرّب مرة ثانية.') } finally { busy = false }
}));

// ---------- البداية
const X = () => cb() === 'EGP' ? 10 : 1; // أرقام المثال بس، عشان تطلع معقولة بالجنيه
async function demoOf(k) {
  try {
    const r = await (await fetch(k === 'shop' ? 'demo.json' : 'demo3.json')).json(); if (!demo) return; kind = k; G = null; $('gd').hidden = true; mats = []; exp = []; assets = []; chs = []; mat0 = null; cats = {}; items = [];
    if (k === 'shop') { for (const [a, v] of Object.entries({ ...DEMO, cf: String(60 * X()), cs: String(1500 * X()), mg: '35', rd: '5', ob: '', om: 'sar' })) $(a).value = v; r.cur = ''; r.items.forEach(i => i.price != null && (i.price *= X())); load(fresh(r), 'هذا مثال من ملف مورد تجريبي بتكاليف افتراضية. ارفع ملفك أو أضف منتج ويتبدل.') }
    else { for (const [a, v] of Object.entries({ ...KIT, ob: String(45000 * X()) })) $(a).value = v; ({ mats, exp, assets, chs } = r); mats.forEach(m => m.price *= X()); exp.forEach(e => e.v *= X()); assets.forEach(e => { e.price *= X(); e.left *= X() }); r.items.forEach(i => { i.cur = ''; if (i.price != null) i.price *= X() }); load(r.items, 'هذا مثال مطبخ بأسعار افتراضية. أضف منتجك أو موادك ويتبدل.') }
    $('md').value = k === 'shop' ? 'buy' : 'make'; view = 'all'; md(); list(); $('tr').hidden = false;
  } catch (e) { console.error(e); $('st').textContent = ''; all() }
}
go(1, true);
(async () => {
  try { $('cb').value = { 'Africa/Cairo': 'EGP', 'Asia/Dubai': 'AED', 'Asia/Qatar': 'QAR' }[Intl.DateTimeFormat().resolvedOptions().timeZone] || 'SAR' } catch { } units(); settings(); let old = null; try { old = JSON.parse(localStorage.getItem('raff') || 'null') } catch { } const d = await store.read();
  if (!demo) return; if (d?.items?.length && restore(d)) { $('st').textContent = `رجّعنا منتجاتك المحفوظة على هذا الجهاز: ${items.length} منتج.`; all(); return }
  if (old) ['phone', 'color'].forEach(k => old[k] && ($(k).value = old[k])); await demoOf('shop');
})();
window.RAFF = { go: n => go(n, true), gain: i => gain(i), get share() { return sh }, sale, toHTML, MAKE, get items() { return items }, get S() { return S }, get G() { return G }, get demo() { return demo }, get mats() { return mats }, get over() { return over } };
