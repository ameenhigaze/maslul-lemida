// סוגי תרגילים שנבדקים אוטומטית.
// התרגיל ששמור אצל התלמיד מכיל רק גיבובים (hash) של התשובות, כך שהטלפון יכול לבדוק בלי לדעת את התשובה.
// התשובה עצמה שמורה ב-keys (רק המורה רואה), והטלפון של המורה מאשר את הציון הסופי.

export const KINDS = {
  open: { name: 'שאלה פתוחה (הבנה, תכנון, קוד)', short: 'פתוחה' },
  choice: { name: 'שאלה אמריקאית', short: 'אמריקאית', help: 'שורה לכל תשובה. שימו כוכבית * בתחילת התשובה הנכונה.' },
  output: { name: 'מה יודפס?', short: 'מה יודפס', help: 'הקוד שהתלמיד יקרא.' },
  order: { name: 'סידור שורות קוד', short: 'סידור שורות', help: 'כתבו את הקוד בסדר הנכון. התלמיד יקבל את השורות מעורבבות.' },
  blank: { name: 'השלמת חסר בקוד', short: 'השלמה', help: 'כתבו את הקוד ושימו כל חלק חסר בסוגריים כפולים: [[int]]. כמה תשובות נכונות: [[i++|i += 1]]' },
  bug: { name: 'מצא את הבאג', short: 'מצא באג', help: 'כתבו את הקוד ושימו !! בתחילת השורה שיש בה באג.' },
  num: { name: 'שאלת חישוב (תשובה מספרית)', short: 'חישוב', help: 'התלמיד כותב מספר. מתקבלת סטייה של עד 3%.' }
};
export const isAuto = t => !!t && t !== 'open';
export const attemptFactor = n => [1, 0.7, 0.5][Math.min(Math.max(n, 1), 3) - 1];

export const normOut = s => String(s ?? '').replace(/\r/g, '').split('\n').map(l => l.trim().replace(/\s+/g, ' ')).join('\n').trim();
export const normBlank = s => String(s ?? '').replace(/\s+/g, '');
export const normLine = s => String(s ?? '').trim().replace(/\s+/g, ' ');

export async function hash(salt, v) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|' + v));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
const salty = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(36).padStart(2, '0')).join('');
function shuffle(a) {
  const orig = a.join('\n'); let r = [...a];
  for (let k = 0; k < 20; k++) { for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } if (r.join('\n') !== orig || new Set(a).size < 2) break; }
  return r;
}
// תשובה מספרית: מקבלים סטייה של עד 3%. שומרים גיבובים של כל הערכים המעוגלים ל-3 ספרות משמעותיות בטווח.
export const parseNum = v => { const t = String(v ?? '').replace(/[\u2212\u2013]/g, '-').replace(/,/g, '.').replace(/\s+/g, '').match(/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i); return t ? Number(t[0]) : NaN; };
export const sig3 = x => x === 0 ? '0' : String(Number(Number(x).toPrecision(3)));
function numRange(v) {
  if (v === 0) return ['0'];
  const lo = Math.min(v * 0.97, v * 1.03), hi = Math.max(v * 0.97, v * 1.03), out = new Set();
  let x = lo;
  for (let k = 0; k < 400 && x <= hi; k++) { const st = Math.pow(10, Math.floor(Math.log10(Math.abs(x) || 1e-12)) - 2); const s = sig3(x); if (Number(s) >= lo - 1e-12 && Number(s) <= hi + 1e-12) out.add(s); x = Number(s) + st * (Number(s) < x ? 2 : 1); }
  out.add(sig3(v)); return [...out];
}
const BLANK = /\[\[([\s\S]*?)\]\]/g;

// קלט המורה => { pub: מה שהתלמיד מקבל, answer: התשובה (רק למורה) } או { error }
export async function build(type, src) {
  const salt = salty();
  if (type === 'choice') {
    const opts = String(src.opts || '').split('\n').map(s => s.trim()).filter(Boolean);
    const right = opts.findIndex(o => o.startsWith('*'));
    if (opts.length < 2) return { error: 'צריך לפחות שתי תשובות, כל אחת בשורה.' };
    if (right < 0 || opts.filter(o => o.startsWith('*')).length > 1) return { error: 'סמנו תשובה נכונה אחת בכוכבית *.' };
    const items = opts.map(o => o.replace(/^\*\s*/, ''));
    return { pub: { items, salt, check: [await hash(salt, right)] }, answer: { index: right } };
  }
  if (type === 'output') {
    const out = normOut(src.out);
    if (!String(src.code || '').trim() || !out) return { error: 'צריך קוד ואת הפלט הנכון.' };
    return { pub: { code: src.code.replace(/\s+$/, ''), salt, check: [await hash(salt, out)] }, answer: { out } };
  }
  if (type === 'order') {
    const lines = String(src.code || '').split('\n').map(normLine).filter(Boolean);
    if (lines.length < 3) return { error: 'צריך לפחות 3 שורות קוד.' };
    const check = []; for (let i = 1; i <= lines.length; i++) check.push(await hash(salt, lines.slice(0, i).join('\n')));
    return { pub: { items: shuffle(lines), salt, check }, answer: { lines } };
  }
  if (type === 'blank') {
    const code = String(src.code || '').replace(/\s+$/, ''), alts = [...code.matchAll(BLANK)].map(m => m[1].split('|').map(normBlank).filter(Boolean));
    if (!alts.length) return { error: 'שימו לפחות חלק חסר אחד בסוגריים כפולים, למשל [[int]].' };
    if (alts.some(a => !a.length)) return { error: 'יש חלק חסר ריק בסוגריים.' };
    const check = []; for (const a of alts) check.push((await Promise.all(a.map(x => hash(salt, x)))).join(','));
    return { pub: { items: code.split(BLANK).filter((_, i) => i % 2 === 0), salt, check }, answer: { blanks: alts.map(a => a.join('|')) } };
  }
  if (type === 'num') {
    const v = parseNum(src.num ?? src.out);
    if (!isFinite(v)) return { error: 'כתבו את התשובה הנכונה כמספר.' };
    return { pub: { salt, unit: String(src.unit || '').slice(0, 12), check: await Promise.all(numRange(v).map(x => hash(salt, x))) }, answer: { num: v } };
  }
  if (type === 'bug') {
    const raw = String(src.code || '').replace(/\s+$/, '').split('\n'), idx = raw.findIndex(l => l.trimStart().startsWith('!!'));
    if (raw.length < 2) return { error: 'צריך לפחות שתי שורות קוד.' };
    if (idx < 0 || raw.filter(l => l.trimStart().startsWith('!!')).length > 1) return { error: 'סמנו שורה אחת עם !! בתחילתה.' };
    const items = raw.map(l => l.replace(/^(\s*)!!\s?/, '$1'));
    return { pub: { items, salt, check: [await hash(salt, idx)] }, answer: { index: idx } };
  }
  return { error: 'סוג לא מוכר' };
}

// בדיקה בטלפון של התלמיד (לפי הגיבובים). מחזיר { score 0..100, detail }
export async function checkLocal(e, a) {
  const h = v => hash(e.salt, v);
  if (e.type === 'choice' || e.type === 'bug') { const ok = a != null && (await h(a)) === e.check[0]; return { score: ok ? 100 : 0, detail: { ok } }; }
  if (e.type === 'output') { const ok = (await h(normOut(a))) === e.check[0]; return { score: ok ? 100 : 0, detail: { ok } }; }
  if (e.type === 'num') { const v = parseNum(a), ok = isFinite(v) && e.check.includes(await h(sig3(v))); return { score: ok ? 100 : 0, detail: { ok } }; }
  if (e.type === 'order') {
    const lines = (a || []).map(normLine); let prefix = 0;
    for (let i = 1; i <= lines.length && i <= e.check.length; i++) { if ((await h(lines.slice(0, i).join('\n'))) === e.check[i - 1]) prefix = i; else break; }
    const ok = prefix === e.check.length && lines.length === e.check.length;
    return { score: ok ? 100 : 0, detail: { ok, prefix } };
  }
  if (e.type === 'blank') {
    const marks = []; for (let i = 0; i < e.check.length; i++) marks.push(e.check[i].split(',').includes(await h(normBlank(a?.[i]))));
    const n = marks.filter(Boolean).length;
    return { score: Math.round(n / marks.length * 100), detail: { ok: n === marks.length, marks } };
  }
  return { score: 0, detail: { ok: false } };
}

// בדיקה מול התשובה האמיתית (בטלפון של המורה). זה הציון שנשמר.
export function grade(type, ans, a) {
  if (!ans) return null;
  if (type === 'choice' || type === 'bug') return Number(a) === ans.index ? 100 : 0;
  if (type === 'output') return normOut(a) === ans.out ? 100 : 0;
  if (type === 'num') { const v = parseNum(a); return isFinite(v) && Math.abs(v - ans.num) <= Math.abs(ans.num) * 0.03 + 1e-9 ? 100 : 0; }
  if (type === 'order') return (a || []).map(normLine).join('\n') === ans.lines.join('\n') ? 100 : 0;
  if (type === 'blank') { const ok = ans.blanks.filter((alts, i) => alts.split('|').includes(normBlank(a?.[i]))).length; return Math.round(ok / ans.blanks.length * 100); }
  return null;
}
