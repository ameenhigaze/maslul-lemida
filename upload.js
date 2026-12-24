// קריאת קבצים של המורה (PDF, Word, PowerPoint) בדפדפן, והפיכתם לעמודים.
// שום קובץ לא נשלח לשרת: מה שנשמר הוא הטקסט והתמונות המוקטנות.
const BASE = new URL('./vendor/', import.meta.url).href;
let pdfjs = null, zipReady = null;

async function getPdf() {
  if (!pdfjs) { pdfjs = await import(BASE + 'pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = BASE + 'pdfjs/pdf.worker.min.mjs'; }
  return pdfjs;
}
function getZip() {
  return zipReady || (zipReady = new Promise((ok, bad) => {
    if (window.JSZip) return ok(window.JSZip);
    const s = document.createElement('script'); s.src = BASE + 'jszip.min.js'; s.onload = () => ok(window.JSZip); s.onerror = () => bad(new Error('zip-load')); document.head.append(s);
  }));
}
const rid = () => Math.random().toString(36).slice(2, 9);

// הקטנת תמונה ל-JPEG. מחזיר data URL.
async function shrink(src, maxW, q) {
  const img = new Image(); img.decoding = 'async';
  await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('img')); img.src = src; });
  const k = Math.min(1, maxW / img.naturalWidth), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
const blobUrl = b => URL.createObjectURL(b);

// כל התמונות יחד צריכות להיכנס במסמך אחד (עד בערך 1MB). מקטינים עד שנכנס.
export async function fitImages(raw, budget = 700000) {
  const keys = Object.keys(raw); if (!keys.length) return {};
  for (const [w, q] of [[1000, 0.7], [900, 0.6], [800, 0.55], [700, 0.5], [600, 0.45], [500, 0.4], [420, 0.35]]) {
    const out = {}; let size = 0;
    for (const k of keys) { out[k] = await shrink(raw[k], w, q); size += out[k].length; }
    if (size <= budget) return out;
  }
  // עדיין גדול מדי: משאירים רק חלק מהתמונות
  const out = {}; let size = 0;
  for (const k of keys) { const d = await shrink(raw[k], 420, 0.35); if (size + d.length > budget) break; out[k] = d; size += d.length; }
  return out;
}

/* ---------- PDF ---------- */
async function readPdf(file, wantImages) {
  const P = await getPdf(), buf = new Uint8Array(await file.arrayBuffer());
  const pdf = await P.getDocument({ data: buf, cMapUrl: BASE + 'pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: BASE + 'pdfjs/standard_fonts/' }).promise;
  const pages = [], imgs = {}, n = Math.min(pdf.numPages, 60);
  for (let i = 1; i <= n; i++) {
    const pg = await pdf.getPage(i), tc = await pg.getTextContent();
    let line = '', lines = [];
    for (const it of tc.items) { line += it.str; if (it.hasEOL) { lines.push(line); line = ''; } }
    if (line) lines.push(line);
    const text = lines.map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
    let key = null;
    if (wantImages) {
      const vp = pg.getViewport({ scale: 1 }), sc = Math.min(2, 1100 / vp.width), v2 = pg.getViewport({ scale: sc }), c = document.createElement('canvas');
      c.width = Math.round(v2.width); c.height = Math.round(v2.height);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: v2, background: '#fff' }).promise;
      key = 'p' + rid(); imgs[key] = c.toDataURL('image/jpeg', 0.85);
    }
    pages.push({ text, img: key });
  }
  return { kind: 'pdf', pages, imgs, more: pdf.numPages > n ? pdf.numPages : 0 };
}

/* ---------- Word / PowerPoint (קבצי ZIP עם XML) ---------- */
const xml = t => new DOMParser().parseFromString(t, 'application/xml');
const kids = (el, name) => [...el.children].filter(c => c.localName === name);
const all = (el, name) => [...el.getElementsByTagName('*')].filter(c => c.localName === name);
const attr = (el, name) => { for (const a of el.attributes || []) if (a.localName === name) return a.value; return null; };
async function rels(zip, path) {
  const f = zip.file(path); if (!f) return {};
  return Object.fromEntries(all(xml(await f.async('string')), 'Relationship').map(r => [attr(r, 'Id'), attr(r, 'Target')]));
}
const join = (dir, t) => { const p = (dir + t).split('/'), o = []; for (const s of p) { if (s === '..') o.pop(); else if (s && s !== '.') o.push(s); } return o.join('/'); };
async function media(zip, path, imgs) {
  const f = zip.file(path); if (!f || !/\.(png|jpe?g|gif|bmp|webp)$/i.test(path)) return null;
  const b = await f.async('blob'), k = 'i' + rid(); imgs[k] = blobUrl(b); return k;
}
// טקסט של ריצות (run) בתוך פסקה, עם הדגשה
function runs(p) {
  return all(p, 'r').map(r => { const t = all(r, 't').map(x => x.textContent).join(''); if (!t.trim()) return t; const b = all(r, 'b').some(x => attr(x, 'val') !== '0' && attr(x, 'val') !== 'false'); return b ? `**${t.trim()}** ` : t; }).join('').replace(/\*\*\s*\*\*/g, '').trim();
}

async function readDocx(file) {
  const Z = await getZip(), zip = await Z.loadAsync(file), d = xml(await zip.file('word/document.xml').async('string')), rl = await rels(zip, 'word/_rels/document.xml.rels');
  const body = all(d, 'body')[0], blocks = [], imgs = {};
  for (const el of body ? [...body.children] : []) {
    if (el.localName === 'tbl') { const rows = all(el, 'tr').map(tr => all(tr, 'tc').map(tc => all(tc, 'p').map(runs).join(' ').replace(/\|/g, '/')).join(' | ')).filter(x => x.replace(/[|\s]/g, '')); if (rows.length) blocks.push({ t: rows.map(r => '- ' + r).join('\n') }); continue; }
    if (el.localName !== 'p') continue;
    const st = (all(el, 'pStyle')[0] && attr(all(el, 'pStyle')[0], 'val')) || '', head = /heading|title|כותרת|^\d$/i.test(st), lvl = +(st.match(/(\d)/) || [])[1] || 1, list = all(el, 'numPr').length > 0;
    for (const bl of all(el, 'blip')) { const id = attr(bl, 'embed'), tg = id && rl[id]; if (tg) { const k = await media(zip, join('word/', tg), imgs); if (k) blocks.push({ t: `[[img:${k}]]` }); } }
    const t = runs(el); if (!t) continue;
    blocks.push(head ? { h: lvl, t: '## ' + t.replace(/\*\*/g, '') } : { t: (list ? '- ' : '') + t });
  }
  // חלוקה לעמודים: בכל כותרת ראשית מתחיל עמוד חדש, ועמוד ארוך מדי מתפצל
  const pages = []; let cur = [], len = 0;
  const flush = () => { if (cur.length) pages.push({ text: cur.join('\n\n') }); cur = []; len = 0; };
  const top = Math.min(9, ...blocks.filter(b => b.h).map(b => b.h));
  for (const b of blocks) { if ((b.h && b.h <= top + 0 && len > 300) || len > 2200) flush(); cur.push(b.t); len += b.t.length; }
  flush();
  return { kind: 'docx', pages, imgs };
}

async function readPptx(file) {
  const Z = await getZip(), zip = await Z.loadAsync(file), imgs = {};
  const names = Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => +a.match(/(\d+)\.xml/)[1] - +b.match(/(\d+)\.xml/)[1]);
  const pages = [];
  for (const n of names) {
    const d = xml(await zip.file(n).async('string')), rl = await rels(zip, n.replace('slides/', 'slides/_rels/') + '.rels'), out = [];
    for (const sp of all(d, 'sp')) {
      const ph = all(sp, 'ph')[0], isT = ph && /title|ctrTitle/i.test(attr(ph, 'type') || '');
      const ps = all(sp, 'p').map(p => all(p, 't').map(x => x.textContent).join('').trim()).filter(Boolean);
      if (!ps.length) continue;
      if (isT) out.unshift('## ' + ps.join(' ')); else out.push(...ps.map(x => (ps.length > 1 ? '- ' : '') + x));
    }
    for (const bl of all(d, 'blip')) { const id = attr(bl, 'embed'), tg = id && rl[id]; if (tg) { const k = await media(zip, join('ppt/slides/', tg), imgs); if (k) out.push(`[[img:${k}]]`); } }
    const notes = Object.keys(zip.files).find(f => f === n.replace('slides/slide', 'notesSlides/notesSlide'));
    pages.push({ text: out.join('\n'), notes: notes ? all(xml(await zip.file(notes).async('string')), 't').map(x => x.textContent).join(' ').replace(/^\s*\d+\s*$/, '').trim() : '' });
  }
  return { kind: 'pptx', pages: pages.filter(p => p.text), imgs };
}

// קורא קובץ. מחזיר { kind, pages:[{text, img?}], imgs:{key: url} } (התמונות עוד לא מוקטנות).
export async function readFile(file, { pdfImages = true } = {}) {
  const n = file.name.toLowerCase();
  if (n.endsWith('.pdf') || file.type === 'application/pdf') return readPdf(file, pdfImages);
  if (n.endsWith('.docx')) return readDocx(file);
  if (n.endsWith('.pptx')) return readPptx(file);
  if (/\.(doc|ppt)$/.test(n)) throw new Error('old-format');
  if (n.endsWith('.txt') || file.type.startsWith('text/')) { const t = await file.text(); return { kind: 'txt', pages: t.split(/\n{3,}/).map(x => ({ text: x.trim() })).filter(p => p.text), imgs: {} }; }
  throw new Error('unknown-format');
}
export const fileError = e => ({ 'old-format': 'זה קובץ בפורמט ישן (doc או ppt). פתחו אותו ב-Word או ב-PowerPoint ושמרו בשם בתור docx או pptx, או PDF.', 'unknown-format': 'אפשר להעלות PDF, Word (docx) או PowerPoint (pptx).' }[e?.message] || 'לא הצלחתי לקרוא את הקובץ. נסו לשמור אותו כ-PDF ולהעלות שוב.');
export const fileB64 = async file => { const b = new Uint8Array(await file.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
