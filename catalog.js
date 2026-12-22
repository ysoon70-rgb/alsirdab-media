// صفحة الزبون. نفس الدالة ترسم المعاينة داخل الأداة وتنكتب في ملف الكتالوج النهائي.
// تستقبل بيانات البيع فقط: ما فيها سعر المورد ولا هامش ولا اسم ملف المورد.
export const CSS = `
.kt{--c:#7a1f2b;--t:#fff;font:16px/1.6 "IBM Plex Sans Arabic",system-ui,sans-serif;color:#1b1b1d;background:#fff;direction:rtl;text-align:right;min-height:100%;padding-bottom:88px}
.kt *{box-sizing:border-box;min-width:0}.kt header{background:var(--c);color:var(--t);padding:26px 18px 20px;display:flex;gap:14px;align-items:center}
.kt header img{width:60px;height:60px;border-radius:10px;object-fit:contain;background:#fff;flex:none}.kt h1{margin:0;font-size:26px;line-height:1.2;font-weight:700}.kt header p{margin:2px 0 0;font-size:15px}
.kt nav{display:flex;gap:8px;overflow-x:auto;padding:12px 18px;border-bottom:1px solid #e4e4e8}.kt nav button{flex:none;font:inherit;font-size:15px;border:1px solid #c9c9cf;background:#fff;color:inherit;border-radius:99px;padding:0 16px;min-height:44px}
.kt nav button[aria-pressed=true]{background:var(--c);color:var(--t);border-color:var(--c)}
.kt ul{list-style:none;margin:0;padding:18px;display:grid;grid-template-columns:repeat(auto-fill,minmax(122px,1fr));gap:22px 14px}
.kt li{display:flex;flex-direction:column}.kt .ph{aspect-ratio:1;width:100%;object-fit:cover;border-radius:8px;background:#efeff1;display:block}
.kt h2{font-size:16px;line-height:1.35;margin:10px 0 2px;font-weight:700}.kt .d{font-size:14px;line-height:1.5;color:#5c5c64;margin:0 0 6px}
.kt .p{font-size:19px;font-weight:700;margin:auto 0 8px}.kt .add{font:inherit;font-weight:700;background:var(--c);color:var(--t);border:0;border-radius:8px;min-height:44px}
.kt .q{display:grid;grid-template-columns:44px 1fr 44px;align-items:center;border:1px solid var(--c);border-radius:8px;text-align:center;font-weight:700}.kt .q button{font:inherit;font-size:22px;background:none;border:0;color:var(--c);min-height:42px}
.kt .bar{position:sticky;bottom:0;margin:0 0 -88px;background:#fff;border-top:1px solid #d9d9de;padding:12px 18px;display:flex;justify-content:space-between;align-items:center;gap:12px}
.kt .bar[hidden]{display:none}.kt .bar b{display:block;font-size:19px}.kt .bar span{font-size:14px;color:#5c5c64}
.kt .wa{background:#0b7a43;color:#fff;text-decoration:none;font-weight:700;border-radius:8px;padding:0 20px;min-height:48px;display:flex;align-items:center;flex:none}
.kt button:focus-visible,.kt a:focus-visible{outline:3px solid #1d5fd1;outline-offset:2px}`;

export function draw(root, D) {
  const E = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'on' ? e.onclick = v : v != null && v !== false && e.setAttribute(x, v); e.append(...k.filter(q => q != null)); return e };
  const N = n => n.toLocaleString('en', { maximumFractionDigits: 2 }), M = v => v == null ? 'السعر عند الطلب' : N(v) + ' ' + D.cur, cart = new Map(); let cat = '';
  const lum = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(x => x <= .04 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] };
  const box = E('div', { class: 'kt' }); box.style.setProperty('--c', D.color); box.style.setProperty('--t', lum(D.color) > .4 ? '#1b1b1d' : '#fff');
  const nav = E('nav', { 'aria-label': 'الأقسام' }), ul = E('ul'), sum = E('span'), tot = E('b'), wa = E('a', { class: 'wa', target: '_blank', rel: 'noopener' }, 'أرسل الطلب واتساب'), bar = E('div', { class: 'bar', hidden: '' }, E('div', {}, sum, tot), wa);
  const cats = [...new Set(D.items.map(i => i.cat).filter(Boolean))];
  const total = () => {
    const L = [...cart].map(([i, q]) => [D.items[i], q]); bar.hidden = !L.length; const ask = L.some(([i]) => i.price == null), s = L.reduce((a, [i, q]) => a + (i.price || 0) * q, 0);
    sum.textContent = L.reduce((a, [, q]) => a + q, 0) + ' قطعة'; tot.textContent = N(s) + ' ' + D.cur + (ask ? ' + المطلوب تسعيره' : '');
    const t = ['السلام عليكم، أبي أطلب:', ...L.map(([i, q]) => `- ${i.name}${i.code ? ` (${i.code})` : ''} × ${q}${i.price == null ? '، كم سعره؟' : ` = ${N(i.price * q)} ${D.cur}`}`), `المجموع: ${N(s)} ${D.cur}`].join('\n');
    wa.href = `https://wa.me/${D.phone}?text=${encodeURIComponent(t)}`;
  };
  const ctl = (i, slot) => { const q = cart.get(i) || 0, set = v => { v ? cart.set(i, v) : cart.delete(i); ctl(i, slot); total() }; slot.replaceChildren(q ? E('div', { class: 'q' }, E('button', { type: 'button', 'aria-label': 'زيد واحد', on: () => set(q + 1) }, '+'), String(q), E('button', { type: 'button', 'aria-label': 'نقص واحد', on: () => set(q - 1) }, '−')) : E('button', { type: 'button', class: 'add', style: 'width:100%', on: () => set(1) }, 'أضف للطلب')) };
  const list = () => {
    nav.replaceChildren(...['', ...cats].map(c => E('button', { type: 'button', 'aria-pressed': String(c === cat), on: () => { cat = c; list() } }, c || 'الكل')));
    ul.replaceChildren(...D.items.map((it, i) => { if (cat && it.cat !== cat) return null; const slot = E('div'); ctl(i, slot); return E('li', {}, it.img ? E('img', { class: 'ph', src: it.img, alt: it.name, loading: 'lazy' }) : E('div', { class: 'ph', 'aria-hidden': 'true' }), E('h2', {}, it.name), it.desc ? E('p', { class: 'd' }, it.desc) : null, E('p', { class: 'p' }, M(it.price)), slot) }).filter(Boolean));
  };
  list(); total();
  box.append(E('header', {}, D.logo ? E('img', { src: D.logo, alt: '' }) : null, E('div', {}, E('h1', {}, D.store), D.note ? E('p', {}, D.note) : null)), ...(cats.length > 1 ? [nav] : []), ul, bar);
  root.replaceChildren(box);
}
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const toHTML = D => `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(D.store)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;700&display=swap"><style>body{margin:0}${CSS}</style></head><body><div id="r"></div><script>${draw.toString().replace(/^export /, '')};draw(document.getElementById('r'),${JSON.stringify(D).replace(/</g, '\\u003c')})<\/script></body></html>`;
