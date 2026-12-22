// السحب: Excel مع الصور، وPDF للواتساب. مكتوبة باليد عشان ما نحمّل مكتبات ثقيلة على الجوال.
import { zipSync, strToU8 } from './lib/fflate.js';
import { UN, unitCost, lineCost, wear, chPrice } from './calc.js';
const X = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const bytes = u => Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0));
const size = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src });
const col = n => String.fromCharCode(65 + n);
const HX = c => 'FF' + c.slice(1).toUpperCase(), dark = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return r * .299 + g * .587 + b * .114 < 150 };

// أنماط الخلايا
const ST = { text: 0, title: 1, head: 2, cell: 3, bold: 4, money: 5, sale: 6, input: 7, center: 8, note: 9, hand: 10, inputP: 11, pct: 12, handP: 13, pct2: 14, unit: 15 };
const styles = c => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.##"/><numFmt numFmtId="165" formatCode="0.0%"/><numFmt numFmtId="166" formatCode="0.0000"/></numFmts>
<fonts count="6"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="18"/><color rgb="${HX(c)}"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="${dark(c) ? 'FFFFFFFF' : 'FF1B1B1D'}"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font><font><b/><sz val="13"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF5C5C64"/><name val="Arial"/></font></fonts>
<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="${HX(c)}"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3ECFA"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFD9D9DE"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="16">${[[0, 0, 0, 0, 'r'], [1, 0, 0, 0, 'r'], [2, 2, 0, 0, 'c'], [0, 0, 1, 0, 'r'], [3, 0, 1, 0, 'r'], [0, 0, 1, 164, 'c'], [4, 0, 1, 164, 'c'], [3, 3, 1, 164, 'c'], [0, 0, 1, 0, 'c'], [5, 0, 0, 0, 'r'], [4, 4, 1, 164, 'c'], [3, 3, 1, 165, 'c'], [0, 0, 1, 165, 'c'], [3, 4, 1, 165, 'c'], [0, 0, 1, 10, 'c'], [0, 0, 1, 166, 'c']].map(([f, l, b, n, a]) => `<xf numFmtId="${n}" fontId="${f}" fillId="${l}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${a === 'c' ? 'center' : 'right'}" vertical="center" wrapText="1" readingOrder="2"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

// sheets: [{name, widths, rows:[{h, c:[{v|f, s}]}], pics:[{r, src}], merge, freeze}]  الصورة دايماً في أول عمود
const xlsx = o => book(o.color, [o]);
async function book(color, sheets) {
  const cell = (c, r, i) => { if (!c) return ''; const a = `r="${col(i)}${r}" s="${c.s ?? 0}"`; return c.f ? `<c ${a}><f>${X(c.f)}</f>${c.v == null ? '' : `<v>${c.v}</v>`}</c>` : typeof c.v === 'number' ? `<c ${a}><v>${c.v}</v></c>` : c.v == null || c.v === '' ? `<c ${a}/>` : `<c ${a} t="inlineStr"><is><t xml:space="preserve">${X(c.v)}</t></is></c>` };
  const F = {}, seen = new Map(), box = 92, H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/relationships', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', CT = 'application/vnd.openxmlformats-officedocument.', put = (p, s) => F[p] = strToU8(H + s), types = [];
  for (const [q, sh] of sheets.entries()) {
    const { widths, rows, pics = [], merge = [], freeze } = sh, n = q + 1, anc = [], rel = new Map();
    for (const [k, p] of pics.entries()) {
      const im = await size(p.src); if (!im) continue; const png = p.src.startsWith('data:image/png'); let id = seen.get(p.src);
      if (!id) { id = seen.size + 1; seen.set(p.src, id); F[`xl/media/image${id}.${png ? 'png' : 'jpeg'}`] = [bytes(p.src), { level: 0 }] } rel.set(id, `<Relationship Id="rId${id}" Type="${R}/image" Target="../media/image${id}.${png ? 'png' : 'jpeg'}"/>`);
      const z = Math.min(box / im.width, box / im.height), w = Math.round(im.width * z), h = Math.round(im.height * z), e = 9525;
      anc.push(`<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${Math.round((104 - w) / 2 * e)}</xdr:colOff><xdr:row>${p.r - 1}</xdr:row><xdr:rowOff>${Math.round((100 - h) / 2 * e)}</xdr:rowOff></xdr:from><xdr:ext cx="${w * e}" cy="${h * e}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${k + 2}" name="صورة ${k + 1}" descr="${X(p.alt)}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="${R}" r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w * e}" cy="${h * e}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`);
    }
    types.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${CT}spreadsheetml.worksheet+xml"/>`);
    put(`xl/worksheets/sheet${n}.xml`, `<worksheet xmlns="${M}" xmlns:r="${R}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${col(widths.length - 1)}${rows.length}"/><sheetViews><sheetView rightToLeft="1" showGridLines="0" workbookViewId="0"${q ? '' : ' tabSelected="1"'}><pane ySplit="${freeze}" topLeftCell="A${freeze + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}" ht="${r.h || 24}" customHeight="1">${r.c.map((c, j) => cell(c, i + 1, j)).join('')}</row>`).join('')}</sheetData>${merge.length ? `<mergeCells count="${merge.length}">${merge.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${widths.length > 7 ? 'landscape' : 'portrait'}" fitToHeight="0"/>${anc.length ? '<drawing r:id="rId1"/>' : ''}</worksheet>`);
    if (!anc.length) continue; types.push(`<Override PartName="/xl/drawings/drawing${n}.xml" ContentType="${CT}drawing+xml"/>`);
    put(`xl/worksheets/_rels/sheet${n}.xml.rels`, `<Relationships xmlns="${P}"><Relationship Id="rId1" Type="${R}/drawing" Target="../drawings/drawing${n}.xml"/></Relationships>`);
    put(`xl/drawings/drawing${n}.xml`, `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${anc.join('')}</xdr:wsDr>`);
    put(`xl/drawings/_rels/drawing${n}.xml.rels`, `<Relationships xmlns="${P}">${[...rel.values()].join('')}</Relationships>`);
  }
  put('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="${CT}spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}spreadsheetml.styles+xml"/>${types.join('')}</Types>`);
  put('_rels/.rels', `<Relationships xmlns="${P}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  put('xl/workbook.xml', `<workbook xmlns="${M}" xmlns:r="${R}"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${X(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${sheets.map((s, i) => `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${X(s.name)}'!$${s.freeze}:$${s.freeze}</definedName>`).join('')}</definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`);
  put('xl/_rels/workbook.xml.rels', `<Relationships xmlns="${P}">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`);
  F['xl/styles.xml'] = strToU8(styles(color));
  return new Blob([zipSync(F)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// نسخة الزبون: تستقبل نفس بيانات صفحة الزبون، فما يقدر سعر المورد يوصلها
export function customerXlsx(D) {
  const s = ST, rows = [{ h: 34, c: [{ v: D.store, s: s.title }] }, { h: 22, c: [{ v: [D.note, D.phone && 'واتساب: +' + D.phone].filter(Boolean).join('، '), s: s.note }] }, { h: 26, c: ['الصورة', 'الرقم', 'المنتج', 'الوصف', 'القسم', `السعر (${D.cur})`].map(v => ({ v, s: s.head })) }], pics = [];
  D.items.forEach(i => { rows.push({ h: 76, c: [{ v: '', s: s.cell }, { v: /^\d+$/.test(i.code) ? +i.code : i.code, s: s.center }, { v: i.name, s: s.bold }, { v: i.desc, s: s.cell }, { v: i.cat, s: s.center }, { v: i.price ?? 'عند الطلب', s: s.sale }] }); if (i.img) pics.push({ r: rows.length, src: i.img, alt: i.name }) });
  return xlsx({ name: 'الكتالوج', color: D.color, widths: [15, 9, 30, 38, 16, 15], rows, pics, merge: ['A1:F1', 'A2:F2'], freeze: 3 });
}
// نسختك: كل التكاليف معادلات. غيّر أي خلية صفرا ويتحدث كل شي
export function ownerXlsx({ unit, store, color, S, cur, sh, list, mats, exp, assets, base, mode, over }) {
  const s = ST, on = [...new Set(list.map(x => x.it.cur).filter(c => c && c !== S.base))].slice(0, 3), FX = Object.fromEntries(on.map((c, i) => [c, 'HIJ'[i]])), a = 6, z = a + list.length - 1, lab = v => ({ v, s: s.head }), inp = v => ({ v, s: s.input }), pct = v => ({ v: v / 100, s: s.inputP }), cen = v => ({ v, s: s.center }), top = (t, n) => [{ h: 34, c: [{ v: t, s: s.title }] }, { h: 22, c: [{ v: n, s: s.note }] }], sheets = [], step = up => S.rd === '9' ? `CEILING(ROUND(${up},6)+1,10)-1` : `CEILING(ROUND(${up},6),${S.rd})`;
  // المواد
  const mr = new Map(), made = list.filter(x => x.it.rec), M = top('المواد والمشتريات', 'غيّر السعر أو حجم العبوة ويتحدث سعر كل منتج يستخدمها.'); M.push({ h: 30, c: ['المادة', `السعر اللي دفعته (${unit})`, 'حجم العبوة', 'الوحدة', 'معامل الوحدة', 'سعر الجرام أو المل أو الحبة'].map(lab) });
  mats.forEach(m => { const r = M.length + 1, k = UN[m.unit]?.[1] || 1; mr.set(m.id, r); M.push({ c: [{ v: m.name, s: s.bold }, inp(m.price ?? ''), inp(m.pack ?? ''), cen(m.unit), cen(k), { f: `IF(C${r}*E${r}=0,0,B${r}/(C${r}*E${r}))`, v: unitCost(m) ?? 0, s: s.unit }] }) });
  // الوصفات
  const rr = new Map(), K = top('الوصفات', 'الكميات وعدد الحبات والهدر كلها تتعدل من هنا.'); K.push({ h: 30, c: ['رقم المنتج', 'المنتج', 'المادة', 'الكمية', 'الوحدة', 'معامل الوحدة', `التكلفة (${unit})`, 'كم حبة تطلع', 'هدر وتلف'].map(lab) });
  made.forEach(({ it }) => { const f = K.length + 1; it.rec.lines.forEach((l, i) => { const r = K.length + 1, m = mats.find(m => m.id === l.m), k = UN[l.u]?.[1] || 1; K.push({ c: [cen(it.no), { v: i ? '' : it.name, s: s.bold }, { v: m?.name || '', s: s.cell }, inp(l.q ?? ''), cen(l.u), cen(k), m ? { f: `D${r}*F${r}*'المواد'!F${mr.get(m.id)}`, v: lineCost(l, m) ?? 0, s: s.money } : cen(''), ...(i ? [cen(''), cen('')] : [inp(it.rec.yield || 1), pct(it.rec.waste || 0)])] }) }); if (K.length >= f) rr.set(it, [f, K.length]) });
  // المصاريف
  const E = top('مصاريف الشهر والإهلاك', 'الإهلاك = (سعر الشراء ناقص قيمته بعدين) على شهور الاستخدام.'), has = exp.length + assets.length > 0; E.push({ h: 30, c: ['البند', `المبلغ بالشهر (${unit})`, 'سعر الشراء', 'قيمته بعدين', 'سنين الاستخدام'].map(lab) });
  exp.forEach(e => E.push({ c: [{ v: e.name, s: s.bold }, inp(e.v ?? 0), cen(''), cen(''), cen('')] })); assets.forEach(e => { const r = E.length + 1; E.push({ c: [{ v: 'إهلاك ' + e.name, s: s.bold }, { f: `IF(E${r}=0,0,MAX(0,C${r}-D${r})/(E${r}*12))`, v: wear(e), s: s.money }, inp(e.price ?? 0), inp(e.left ?? 0), inp(e.years ?? 0)] }) });
  const t = E.length + 1; E.push({ h: 28, c: [{ v: 'المجموع', s: s.bold }, { f: `SUM(B4:B${t - 1})`, v: over.month, s: s.sale }] }, { h: 28, c: [{ v: mode === 'pcs' ? 'كم قطعة تبيع بالشهر' : `مبيعاتك بالشهر (${unit})`, s: s.bold }, inp(base || 0)] }, { h: 28, c: [{ v: mode === 'pcs' ? `نصيب كل قطعة (${unit})` : `نصيب كل ${unit} بيع`, s: s.bold }, { f: `IF(B${t + 1}=0,0,B${t}/B${t + 1})`, v: mode === 'pcs' ? S.fp : S.fx / 100, s: mode === 'pcs' ? s.money : s.pct2 }] });
  const link = `'المصاريف'!$B$${t + 2}`, sum = Math.min(.95, (S.cp + S.fx) / 100), rows = [...top('ملف التسعير: ' + store, 'خاص فيك، لا ترسله للزبون. غيّر أي خلية صفرا وتتحدث الأسعار والأرباح كلها.'),
    { h: 48, c: [null, null, lab('هامشك فوق التكلفة'), lab(`تكلفة على كل قطعة (${unit})`), lab('نسبة من سعر البيع'), lab(`تكلفة الشحنة (${unit})`), lab(`أقل ربح (${unit})`), ...[0, 1, 2].map(i => on[i] ? lab(`سعر ${cur[on[i]]}`) : null), lab(`نصيب كل ${unit} من الشحنة`), lab(`مصاريف الشهر من كل ${unit} بيع`), lab('مصاريف الشهر من كل قطعة'), lab('مجموع النسب من البيع'), lab('تالف ومنتهي'), null, ...S.ch.map(c => lab('عمولة ' + c.name))] },
    { h: 28, c: [null, null, pct(S.mg), inp(S.cf), pct(S.cp), inp(S.cs), inp(S.mn), ...[0, 1, 2].map(i => on[i] ? inp(S.rates[on[i]] || 0) : null), { f: `IF(SUMPRODUCT(G${a}:G${z},H${a}:H${z})=0,0,$F$4/SUMPRODUCT(G${a}:G${z},H${a}:H${z}))`, v: sh, s: s.pct2 }, has && mode !== 'pcs' ? { f: link, v: S.fx / 100, s: s.pct2 } : { v: 0, s: s.pct2 }, has && mode === 'pcs' ? { f: link, v: S.fp, s: s.money } : { v: 0, s: s.money }, { f: 'MIN(0.95,$E$4+$L$4)', v: sum, s: s.pct2 }, pct(S.ws || 0), null, ...S.ch.map(c => pct(c.pct || 0))] },
    { h: 34, c: ['الصورة', 'رقمك', 'المنتج', 'القسم', 'كود المورد', 'سعر المورد أو تكلفة المواد', `بال${unit}`, 'كمية الشحنة', 'هامشك', 'تكاليف القطعة', 'التكلفة الكاملة', 'سعر البيع', 'ربحك الحقيقي', 'ربحك من البيع', 'أقل كمية', 'ملاحظة', ...S.ch.map(c => 'سعر ' + c.name)].map(lab) }], pics = [];
  list.forEach(({ it, price, base, full, gain, qty, own }) => {
    const r = rows.length + 1, out = it.cur && it.cur !== S.base, fx = out && FX[it.cur], no = { v: '', s: s.money }, q = rr.get(it), ref = q && `'الوصفات'!`;
    rows.push({ h: 76, c: [{ v: '', s: s.cell }, cen(it.no), { v: it.name, s: s.bold }, cen(it.cat), cen(it.code), base == null ? no : q ? { f: `SUM(${ref}G${q[0]}:G${q[1]})/MAX(1E-9,${ref}H${q[0]})/(1-${ref}I${q[0]})`, v: it.price, s: s.money } : { v: it.price ?? '', s: s.input }, base == null ? no : { f: (fx ? `F${r}*$${fx}$4` : out ? `F${r}*${S.rates[it.cur] || 0}` : `F${r}`) + (!it.rec && it.box > 1 ? `/${it.box}` : ''), v: base, s: s.money }, cen(it.off || it.rec ? 0 : qty * (it.box > 1 ? it.box : 1)), own == null ? { f: '$C$4', v: S.mg / 100, s: s.pct } : { v: own / 100, s: s.handP },
      ...(full == null ? [no, no] : [{ f: `$D$4+${it.cost || 0}+$M$4${it.rec ? '' : `+G${r}*((1+$K$4)/(1-$O$4)-1)`}`, v: full - base, s: s.money }, { f: `G${r}+J${r}`, v: full, s: s.money }]), price == null ? { v: '', s: s.sale } : it.fix != null ? { v: price, s: s.hand } : { f: step(`MAX(K${r}*(1+I${r}),K${r}+$G$4)/(1-$N$4)`), v: price, s: s.sale },
      ...(gain == null ? [no, no] : [{ f: `L${r}*(1-$N$4)-K${r}`, v: gain, s: s.money }, { f: `IF(L${r}=0,0,M${r}/L${r})`, v: price ? gain / price : 0, s: s.pct }]), cen(it.moq ?? ''),
      { v: [...(it.flags || []), it.rec && (base == null ? 'وصفة ناقصة' : 'ينصنع من مواد'), !it.rec && it.box > 1 && `سعر المورد للكرتون، فيه ${it.box} حبة`, out && `سعر المورد ب${cur[it.cur]}`, it.fix != null && 'سعر البيع مكتوب بيدك', it.gone && 'اختفى من ملف المورد', it.off && 'مخفي عن الزبون'].filter(Boolean).join('، '), s: s.cell },
      ...S.ch.map((c, k) => price == null ? { v: '', s: s.sale } : { f: step(`L${r}*(1-$E$4)/(1-MIN(0.9,${col(16 + k)}$4))`), v: chPrice(price, S, c.pct), s: s.sale })] });
    if (it.img) pics.push({ r, src: it.img, alt: it.name });
  });
  sheets.push({ name: 'التسعير', widths: [15, 8, 28, 15, 13, 14, 14, 12, 11, 13, 13, 13, 13, 13, 9, 28, ...S.ch.map(() => 14)], rows, pics, merge: ['A1:P1', 'A2:P2'], freeze: 5 });
  if (mats.length) sheets.push({ name: 'المواد', widths: [30, 16, 14, 14, 12, 18], rows: M, merge: ['A1:F1', 'A2:F2'], freeze: 3 }); if (K.length > 3) sheets.push({ name: 'الوصفات', widths: [11, 26, 24, 11, 14, 11, 14, 13, 11], rows: K, merge: ['A1:I1', 'A2:I2'], freeze: 3 }); if (has) sheets.push({ name: 'المصاريف', widths: [28, 20, 16, 16, 16], rows: E, merge: ['A1:E1', 'A2:E2'], freeze: 3 });
  return book(color, sheets);
}

// PDF: كل صفحة تنرسم صورة، عشان العربي يطلع صح في أي جهاز
export async function catalogPdf(D, onStep = () => { }) {
  const W = 1240, H = 1754, per = 6, fam = '"IBM Plex Sans Arabic",system-ui,sans-serif', N = n => n.toLocaleString('en', { maximumFractionDigits: 2 }); try { await Promise.all([400, 700].map(w => document.fonts.load(`${w} 30px "IBM Plex Sans Arabic"`, 'نص 1'))) } catch { }
  const logo = D.logo && await size(D.logo), on = dark(D.color) ? '#fff' : '#1b1b1d', n = Math.max(1, Math.ceil(D.items.length / per)), pages = [];
  for (let p = 0; p < n; p++) {
    onStep(`أجهز صفحة ${p + 1} من ${n}`); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.direction = 'rtl'; g.textAlign = 'right';
    const text = (t, x, y, w, font, color, lines = 1, lh = 40) => { g.font = font + ' ' + fam; g.fillStyle = color; const out = []; let l = ''; for (const q of String(t).split(' ')) { const z = l ? l + ' ' + q : q; if (g.measureText(z).width > w && l) { out.push(l); l = q } else l = z } out.push(l); if (out.length > lines) { out.length = lines; let z = out[lines - 1]; while (z && g.measureText(z + '…').width > w) z = z.slice(0, -1); out[lines - 1] = z + '…' } out.forEach((z, i) => g.fillText(z, x, y + i * lh)); return out.length };
    g.fillStyle = D.color; g.fillRect(0, 0, W, 170); let hx = W - 60; if (logo) { const z = Math.min(110 / logo.width, 110 / logo.height); g.fillStyle = '#fff'; g.fillRect(hx - 120, 25, 120, 120); g.drawImage(logo, hx - 60 - logo.width * z / 2, 85 - logo.height * z / 2, logo.width * z, logo.height * z); hx -= 146 }
    text(D.store, hx, D.note ? 84 : 102, 640, '700 50px', on); if (D.note) text(D.note, hx, 130, 640, '400 27px', on);
    if (D.phone) { g.fillStyle = '#0b7a43'; g.fillRect(60, 50, 260, 70); g.textAlign = 'center'; text('اطلب واتساب', 190, 95, 250, '700 30px', '#fff'); g.textAlign = 'right' }
    const cw = 540, ch = 500;
    for (const [k, it] of D.items.slice(p * per, p * per + per).entries()) {
      const x = k % 2 ? 60 : W - 60 - cw, y = 205 + Math.floor(k / 2) * ch, R = x + cw; g.fillStyle = '#f0f0f2'; g.fillRect(x, y, cw, 270);
      const im = it.img && await size(it.img); if (im) { const z = Math.min(cw / im.width, 270 / im.height), w = im.width * z, h = im.height * z; g.drawImage(im, x + (cw - w) / 2, y + (270 - h) / 2, w, h) }
      const a = text(it.name, R, y + 318, cw, '700 31px', '#1b1b1d', 2, 40); if (it.desc) text(it.desc, R, y + 318 + a * 40, cw, '400 24px', '#5c5c64', a > 1 ? 1 : 2, 33);
      text(it.price == null ? 'السعر عند الطلب' : N(it.price) + ' ' + D.cur, R, y + 455, cw - 130, '700 38px', '#1b1b1d'); g.textAlign = 'left'; text('رقم ' + it.code, x, y + 455, 200, '400 24px', '#5c5c64'); g.textAlign = 'right';
    }
    g.textAlign = 'center'; text(`${p + 1} / ${n}`, W / 2, H - 26, 300, '400 24px', '#5c5c64'); pages.push(bytes(c.toDataURL('image/jpeg', .87))); c.width = 0;
  }
  // كتابة ملف PDF
  const parts = [], off = []; let len = 0; const add = b => { if (typeof b === 'string') b = Uint8Array.from(b, c => c.charCodeAt(0)); parts.push(b); len += b.length }, obj = (i, ...b) => { off[i] = len; add(i + ' 0 obj\n'); b.forEach(add); add('\nendobj\n') }, pw = 595.28, ph = 841.89, k = pw / W;
  add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${n}/Kids[${pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`);
  pages.forEach((j, i) => { const b = 3 + i * 3, s = `q ${pw} 0 0 ${ph} 0 0 cm /I Do Q`; obj(b, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pw} ${ph}]/Resources<</XObject<</I ${b + 2} 0 R>>>>/Contents ${b + 1} 0 R${D.phone ? `/Annots[<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${[60 * k, ph - 120 * k, 320 * k, ph - 50 * k].map(v => v.toFixed(1)).join(' ')}]/A<</S/URI/URI(https://wa.me/${D.phone})>>>>]` : ''}>>`); obj(b + 1, `<</Length ${s.length}>>stream\n${s}\nendstream`); obj(b + 2, `<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`, j, '\nendstream') });
  const x0 = len, m = 3 + n * 3; add(`xref\n0 ${m}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${m}/Root 1 0 R>>\nstartxref\n${x0}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
