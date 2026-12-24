// סמלים פנאומטיים (ISO 1219) לעמודי הקורס, ודיאגרמת מהלך-צעד שנבנית מכל רצף.
// מבוסס על פונקציות השרטוט של סימולטור הבוכנות.
const INK = '#1d2b3a', AIR = '#0a63d8', ACC = '#e2560b', MUT = '#6b7a8a', BG = '#fff';
const R = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const wrap = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" font-family="Rubik,system-ui,Arial,sans-serif" direction="ltr" stroke-linecap="round" stroke-linejoin="round">
<defs><marker id="pah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path fill="${INK}" d="M0 1L10 5L0 9z"/></marker></defs>${body}</svg>`;
const sym = (d, w = 1.6) => `<path fill="none" stroke="${INK}" stroke-width="${w}" d="${d}"/>`;
const line = (d, c = MUT, w = 2.6, dash) => `<path fill="none" stroke="${c}" stroke-width="${w}"${dash ? ' stroke-dasharray="6 4"' : ''} d="${d}"/>`;
const t = (x, y, s, o = {}) => { const he = /[\u0590-\u05FF]/.test(s), an = o.a || 'middle', a = he && an !== 'middle' ? (an === 'start' ? 'end' : 'start') : an;
  return `<text x="${x}" y="${y}" font-size="${o.size || 12}" font-weight="${o.w || 700}" fill="${o.c || MUT}" text-anchor="${a}"${he ? ' direction="rtl"' : ''}>${s}</text>`; };
const ar = (x1, y1, x2, y2) => `<path fill="none" stroke="${INK}" stroke-width="1.5" d="M${x1} ${y1}L${x2} ${y2}" marker-end="url(#pah)"/>`;
const src = (x, y) => line(`M${x} ${y}V${y + 8}`, AIR) + `<circle cx="${x}" cy="${y + 20}" r="11" fill="${BG}" stroke="${INK}" stroke-width="1.6"/><path fill="${INK}" d="M${x} ${y + 11}L${x - 6} ${y + 22}H${x + 6}Z"/>`;
const exh = (x, y) => sym(`M${x} ${y}V${y + 6}M${x - 6} ${y + 6}H${x + 6}L${x} ${y + 16}Z`);
function inner(k, bx, y, w, h, a) {
  const X = f => bx + f * w, top = y + 4, bot = y + h - 4;
  const A = (f1, y1, f2, y2) => ar(X(f1), y1, X(f2), y2), T = f => sym(`M${X(f)} ${y + h}V${y + h - 12}M${X(f) - 6} ${y + h - 12}H${X(f) + 6}`);
  if (k === 52) return a ? A(.5, bot, .3, top) + A(.7, top, .8, bot) + T(.2) : A(.5, bot, .7, top) + A(.3, top, .2, bot) + T(.8);
  return a ? A(.3, bot, .5, top) + T(.7) : A(.5, top, .7, bot) + T(.3);
}
function actu(k, ex, m, s) {
  const q = s > 0 ? 1 : 0;
  if (k === 'push') return `<path fill="${BG}" stroke="${INK}" stroke-width="1.6" d="M${ex} ${m}h${s * 10}M${ex + s * 10} ${m - 9}A9 9 0 0 ${q} ${ex + s * 10} ${m + 9}Z"/>`;
  if (k === 'spring') return sym(`M${ex} ${m}l${s * 4} -7l${s * 4} 14l${s * 4} -14l${s * 4} 14l${s * 4} -7`);
  if (k === 'lever') return sym(`M${ex} ${m}h${s * 8}l${s * 10} -15`) + `<circle cx="${ex + s * 18}" cy="${m - 15}" r="3.5" fill="${BG}" stroke="${INK}" stroke-width="1.6"/>`;
  if (k === 'roller') return sym(`M${ex} ${m}h${s * 6}`) + `<circle cx="${ex + s * 12}" cy="${m}" r="6" fill="${BG}" stroke="${INK}" stroke-width="1.6"/>`;
  if (k === 'pilot') return line(`M${ex + s * 10} ${m}h${s * 22}`, AIR, 1.8, 1) + `<path fill="${INK}" d="M${ex} ${m}L${ex + s * 10} ${m - 6}V${m + 6}Z"/>`;
  if (k === 'pedal') return sym(`M${ex} ${m}h${s * 6}M${ex + s * 6} ${m + 9}l${s * 12} -18`);
  if (k === 'sol') return `<rect x="${s > 0 ? ex : ex - 14}" y="${m - 9}" width="14" height="18" fill="${BG}" stroke="${INK}" stroke-width="1.6"/>` + sym(`M${s > 0 ? ex + 3 : ex - 11} ${m + 7}L${s > 0 ? ex + 11 : ex - 3} ${m - 7}`);
  return '';
}
// שסתום: k = 32 או 52, x0 = הקצה השמאלי של ריבוע המנוחה (הימני)
function valve(k, x0, y, w, h, L, Rt, ports = true, active = 0) {
  const bL = x0 - w, X = f => x0 + f * w;
  let s = `<rect x="${bL}" y="${y}" width="${w}" height="${h}" fill="${active ? '#e6efff' : BG}" stroke="${INK}" stroke-width="1.8"/><rect x="${x0}" y="${y}" width="${w}" height="${h}" fill="${active ? BG : '#f4f7fa'}" stroke="${INK}" stroke-width="1.8"/>`
    + inner(k, bL, y, w, h, 1) + inner(k, x0, y, w, h, 0) + (L ? actu(L, bL, y + h / 2, -1) : '') + (Rt ? actu(Rt, x0 + w, y + h / 2, 1) : '');
  if (ports) {
    const P = (f, top, n) => line(`M${X(f)} ${top ? y : y + h}v${top ? -12 : 12}`, MUT, 2) + t(X(f) + 9, top ? y - 4 : y + h + 13, n, { c: ACC, size: 12 });
    s += k === 52 ? P(.3, 1, '4') + P(.7, 1, '2') + P(.2, 0, '5') + P(.5, 0, '1') + P(.8, 0, '3') : P(.5, 1, '2') + P(.3, 0, '1') + P(.7, 0, '3');
    if (k === 52 && L === 'pilot') s += t(bL - 36, y + h / 2 - 8, '14', { c: ACC });
    if (k === 52 && Rt === 'pilot') s += t(x0 + w + 36, y + h / 2 - 8, '12', { c: ACC });
  }
  return s;
}
function cyl(x, y, single, out = .3, lab = '') {
  const L = 200, H = 46, px = x + 4 + out * (L - 30);
  return `<rect x="${x}" y="${y}" width="${L}" height="${H}" fill="${BG}" stroke="${INK}" stroke-width="2.4"/>`
    + `<rect x="${px + 10}" y="${y + H / 2 - 6}" width="${L + 40 - (px - x)}" height="12" fill="#c9d0d8" stroke="${INK}" stroke-width="1.2"/>`
    + `<rect x="${px}" y="${y + 2}" width="12" height="${H - 4}" fill="${INK}"/>`
    + (single ? (() => { const a = px + 14, b = x + L - 4, n = 9, dx = (b - a) / n; let d = `M${a} ${y + H / 2}`; for (let k = 0; k < n; k++) d += `L${a + dx * (k + .5)} ${y + H / 2 + (k % 2 ? 11 : -11)}`; return sym(d + `L${b} ${y + H / 2}`, 1.4); })() : '')
    + (lab ? t(x, y - 8, lab, { a: 'start', c: INK, size: 13 }) : '');
}

const F = {};
F.cyl1 = () => wrap(360, 150, cyl(40, 34, 1, .1, 'בוכנה חד-פעולתית (חזרה בקפיץ)') + line('M52 80V118', AIR) + t(52, 134, 'כניסת אוויר', { c: AIR }) + sym('M232 80v14M226 94h12l-6 10z') + t(262, 122, 'נשימה', {}));
F.cyl2 = () => wrap(360, 150, cyl(40, 34, 0, .45, 'בוכנה דו-פעולתית') + line('M52 80V118', AIR) + line('M228 80V118', MUT) + t(52, 134, 'תא A · יציאה', { c: AIR }) + t(228, 134, 'תא B · חזרה', {}) + t(312, 52, 'מוט', { c: INK }));
F.v32 = () => wrap(300, 120, valve(32, 150, 40, 60, 46, 'push', 'spring') + t(150, 22, 'מצב מנוחה →', { size: 11 }) + t(60, 112, 'לחצן', {}) + t(240, 112, 'קפיץ', {}));
F.v52 = () => wrap(360, 120, valve(52, 180, 40, 70, 46, 'pilot', 'pilot') + t(110, 22, 'מצב 14', { size: 11 }) + t(215, 22, 'מצב 12', { size: 11 }));
F.v52l = () => wrap(340, 120, valve(52, 170, 40, 70, 46, 'lever', null) + t(80, 110, 'ידית עם נעילה', {}));
F.acts = () => { const it = [['push', 'לחצן'], ['lever', 'ידית'], ['pedal', 'דוושה'], ['roller', 'גלגלת (מפסק גבול)'], ['spring', 'קפיץ'], ['pilot', 'פיקוד אוויר'], ['sol', 'סולנואיד (חשמלי)']];
  return wrap(360, 30 + it.length * 34, it.map(([k, n], i) => { const y = 24 + i * 34; return `<rect x="250" y="${y - 12}" width="40" height="24" fill="${BG}" stroke="${INK}" stroke-width="1.6"/>` + actu(k, 250, y, -1) + t(240 - 52, y + 4, n, { a: 'end', c: INK, size: 13 }); }).join('')); };
F.gates = () => wrap(360, 130, `<rect x="40" y="40" width="80" height="36" fill="${BG}" stroke="${INK}" stroke-width="1.8"/>` + t(80, 64, '&amp;', { c: INK, size: 18 }) + line('M20 58H40M120 58H140', AIR, 2) + line('M80 40V22', AIR, 2) + t(80, 100, 'AND: לחץ כפול', { c: INK, size: 13 }) + t(80, 118, 'מוצא רק אם X וגם Y', { size: 11 })
  + `<rect x="230" y="40" width="80" height="36" fill="${BG}" stroke="${INK}" stroke-width="1.8"/>` + t(270, 64, '≥1', { c: INK, size: 18 }) + line('M210 58H230M310 58H330', AIR, 2) + line('M270 40V22', AIR, 2) + t(270, 100, 'OR: חילופין', { c: INK, size: 13 }) + t(270, 118, 'מוצא אם X או Y', { size: 11 })
  + t(14, 54, 'X', { c: ACC }) + t(146, 54, 'Y', { c: ACC }) + t(204, 54, 'X', { c: ACC }) + t(336, 54, 'Y', { c: ACC }));
F.thr = () => { const cx = 150, cy = 72; return wrap(300, 132, line(`M60 ${cy}H${cx - 20}M${cx + 20} ${cy}H240`, AIR) + line(`M${cx - 20} ${cy}V${cy - 30}H${cx + 20}V${cy}M${cx - 20} ${cy}V${cy + 30}H${cx + 20}V${cy}`, MUT, 2)
  + sym(`M${cx - 7} ${cy - 40}Q${cx} ${cy - 30} ${cx - 7} ${cy - 20}M${cx + 7} ${cy - 40}Q${cx} ${cy - 30} ${cx + 7} ${cy - 20}`) + ar(cx - 12, cy - 18, cx + 11, cy - 42)
  + sym(`M${cx - 7} ${cy + 22}L${cx} ${cy + 34}L${cx + 7} ${cy + 22}`) + `<circle cx="${cx}" cy="${cy + 28}" r="4.5" fill="${BG}" stroke="${INK}" stroke-width="1.6"/>`
  + `<rect x="${cx - 32}" y="${cy - 50}" width="64" height="98" fill="none" stroke="${MUT}" stroke-dasharray="4 3"/>` + t(cx, cy - 56, 'מצערת חד-כיוונית', { c: INK, size: 12 })
  + t(cx + 54, cy - 26, 'חנק', { a: 'start' }) + t(cx + 54, cy + 34, 'חד-כיווני', { a: 'start' })); };
F.frl = () => wrap(360, 120, src(30, 40).replace(line(`M30 40V48`, AIR), '') + line('M41 60H330', AIR) + [['מסנן', 90], ['וסת לחץ', 170], ['משמן', 250]].map(([n, x]) => `<rect x="${x - 26}" y="38" width="52" height="44" rx="4" fill="${BG}" stroke="${INK}" stroke-width="1.8"/>` + t(x, 100, n, { c: INK, size: 13 })).join('')
  + sym('M64 60l26 -18l26 18l-26 18z') + sym('M170 46v28M162 54h16') + `<circle cx="170" cy="30" r="9" fill="${BG}" stroke="${INK}" stroke-width="1.6"/>` + sym('M170 30l5 -5') + sym('M236 60l14 -14l14 14l-14 14z') + t(30, 108, 'מדחס', { c: INK, size: 13 }) + t(330, 50, '← למעגל', { a: 'end' }));

// דיאגרמת מהלך-צעד מתוך רצף כמו A+B+B-A-. g=1 מוסיף רצועות קבוצות קסקדה.
export function parseSeq(s) {
  const toks = [...String(s).toUpperCase().replace(/[−–—]/g, '-').matchAll(/([A-Z])\s*([+\-])/g)], L = [];
  const st = toks.map(x => { let c = L.indexOf(x[1]); if (c < 0) { c = L.length; L.push(x[1]); } return { c, d: x[2] === '+' ? 1 : -1 }; });
  let g = 0, used = new Set(); for (const x of st) { if (used.has(x.c)) { g++; used = new Set(); } used.add(x.c); x.g = g; }
  return { L, st, n: g + 1, ext0: L.map((_, c) => st.find(x => x.c === c).d < 0) };
}
function stepDiag(seq, groups) {
  const M = parseSeq(seq), m = M.st.length, cw = Math.max(38, Math.min(58, 420 / m)), rh = 46, lx = 34, W = lx + m * cw + 16, H = 30 + M.L.length * rh + (groups ? 26 : 6), X = i => lx + i * cw;
  let s = '';
  if (groups) for (let g = 0; g < M.n; g++) { const ks = M.st.map((x, k) => x.g === g ? k : -1).filter(k => k >= 0), a = X(ks[0]), b = X(ks.at(-1) + 1);
    if (g % 2 === 0) s += `<rect x="${a}" y="20" width="${b - a}" height="${M.L.length * rh + 4}" fill="#eaf2fd"/>`; s += t((a + b) / 2, H - 6, R[g], { c: INK, size: 15 }); }
  for (let i = 0; i <= m; i++) s += `<line x1="${X(i)}" x2="${X(i)}" y1="20" y2="${24 + M.L.length * rh}" stroke="#d6dde5"/>` + t(X(i), 14, i === m ? `${m + 1}=1` : String(i + 1), { size: 11 });
  M.L.forEach((Lt, c) => { const y1 = 28 + c * rh, y0 = y1 + 26; let lev = M.ext0[c] ? 1 : 0, d = `M${X(0)} ${lev ? y1 : y0}`;
    M.st.forEach((x, k) => { if (x.c === c) lev = x.d > 0 ? 1 : 0; d += `L${X(k + 1)} ${lev ? y1 : y0}`; });
    s += `<line x1="${X(0)}" x2="${X(m)}" y1="${y0}" y2="${y0}" stroke="#d6dde5"/>` + t(16, y1 + 19, Lt, { c: INK, size: 16 }) + t(X(m) + 8, y1 + 4, '1', { size: 10, a: 'start' }) + t(X(m) + 8, y0 + 4, '0', { size: 10, a: 'start' }) + `<path fill="none" stroke="${AIR}" stroke-width="3" d="${d}"/>`; });
  return wrap(W + 10, H, s);
}
// בוכנה עם מידות ונתונים לחישוב: m = ext (כוח יציאה), ret (כוח חזרה), single (חד-פעולתית), vol (צריכת אוויר)
const xe = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
function cylF(o) {
  const m = o.m || 'ext', x = 104, y = 50, H = 46, single = m === 'single', rodEnd = x + 250, ret = m === 'ret';
  let s = cyl(x, y, single, ret ? .7 : .25);
  s += line(`M${x - 10} ${y}V${y + H}`, MUT, 1.2) + ar(x - 10, y + H / 2, x - 10, y + 2) + ar(x - 10, y + H / 2, x - 10, y + H - 2);
  if (o.D) s += t(x - 16, y + H / 2 + 4, xe(o.D), { a: 'end', c: INK, size: 12 });
  if (o.d) s += t(rodEnd - 22, y + H / 2 + 22, xe(o.d), { c: INK, size: 12 });
  const inA = m !== 'ret', inB = m === 'ret' || m === 'vol';
  if (inA) s += line(`M${x + 14} ${y + H}V${y + H + 34}`, AIR) + `<path fill="${AIR}" d="M${x + 14} ${y + H + 2}l-6 10h12z"/>`;
  if (inB) s += line(`M${x + 186} ${y + H}V${y + H + 34}`, AIR) + `<path fill="${AIR}" d="M${x + 186} ${y + H + 2}l-6 10h12z"/>`;
  if (single) s += sym(`M${x + 186} ${y + H}v12M${x + 180} ${y + H + 12}h12l-6 10z`);
  if (o.p) s += t(inA ? x + 14 : x + 186, y + H + 50, xe(o.p), { c: AIR, size: 13 });
  if (o.p && m === 'vol') s += t(x + 186, y + H + 50, xe(o.p), { c: AIR, size: 13 });
  if (o.F) { const fy = y + H / 2; s += ret ? `<path fill="none" stroke="${ACC}" stroke-width="2.4" d="M${rodEnd + 44} ${fy}H${rodEnd + 6}"/><path fill="${ACC}" d="M${rodEnd + 2} ${fy}l10 -6v12z"/>`
      : `<path fill="none" stroke="${ACC}" stroke-width="2.4" d="M${rodEnd + 2} ${fy}H${rodEnd + 40}"/><path fill="${ACC}" d="M${rodEnd + 46} ${fy}l-10 -6v12z"/>`;
    s += t(rodEnd + 24, fy - 12, xe(o.F), { c: ACC, size: 14 }); }
  if (o.s) s += line(`M${x + 120} ${y - 14}H${rodEnd}`, MUT, 1.2) + ar(x + 170, y - 14, x + 122, y - 14) + ar(x + 200, y - 14, rodEnd - 2, y - 14) + t(x + 185, y - 20, xe(o.s), { c: INK, size: 12 });
  if (o.e) s += t(430, 20, xe(o.e), { a: 'end', c: INK, size: 13 });
  if (o.f) s += t(x + 150, y + H + 50, xe(o.f), { c: INK, size: 12 });
  return wrap(440, 170, s);
}
// מכונת הידוק וקידוח: A מהדקת, B מקדחת
function machine() {
  let s = `<rect x="60" y="150" width="270" height="12" fill="#d6dde5" stroke="${INK}" stroke-width="1.4"/><rect x="190" y="112" width="80" height="38" fill="#ecd9b0" stroke="${INK}" stroke-width="1.4"/>`
    + `<rect x="270" y="96" width="14" height="54" fill="#c9d0d8" stroke="${INK}" stroke-width="1.4"/>`
    + `<rect x="20" y="114" width="100" height="32" fill="${BG}" stroke="${INK}" stroke-width="2"/><rect x="92" y="116" width="8" height="28" fill="${INK}"/><rect x="100" y="125" width="80" height="10" fill="#c9d0d8" stroke="${INK}" stroke-width="1.2"/><rect x="180" y="112" width="10" height="38" fill="${INK}"/>`
    + `<rect x="214" y="8" width="32" height="64" fill="${BG}" stroke="${INK}" stroke-width="2"/><rect x="216" y="40" width="28" height="8" fill="${INK}"/><rect x="225" y="48" width="10" height="34" fill="#c9d0d8" stroke="${INK}" stroke-width="1.2"/>`
    + `<rect x="220" y="82" width="20" height="10" fill="${INK}"/>` + sym('M226 92L230 108L234 92M228 98H232', 1.4)
    + `<path fill="none" stroke="${ACC}" stroke-width="2.4" d="M120 96H160"/><path fill="${ACC}" d="M166 96l-10 -6v12z"/><path fill="none" stroke="${ACC}" stroke-width="2.4" d="M266 34V64"/><path fill="${ACC}" d="M266 70l-6 -10h12z"/>`
    + t(70, 106, 'A: הידוק', { c: INK, size: 13 }) + t(300, 40, 'B: קידוח', { c: INK, size: 13 }) + t(140, 88, 'A+', { c: ACC, size: 12 }) + t(284, 56, 'B+', { c: ACC, size: 12 }) + t(230, 140, 'חלק', { size: 11 });
  return wrap(360, 175, s);
}
export function pfig(name, o) {
  const [k, ...a] = name.split(':');
  if (k === 'sd') return stepDiag(o?.seq || a[0], 0);
  if (k === 'sdg') return stepDiag(o?.seq || a[0], 1);
  if (k === 'cylf') return cylF(o || Object.fromEntries(a.map(x => { const i = x.indexOf('='); return i < 0 ? ['m', x] : [x.slice(0, i), x.slice(i + 1)]; })));
  if (k === 'mach') return machine();
  return F[k] ? F[k]() : '';
}
export const PFIG_NAMES = Object.keys(F);

// כרטיס פתיחה לסימולטור (בתוך עמוד קורס)
export const CYL = ['חד-פעולתית עם שסתום 3/2', 'דו-פעולתית עם שסתום 5/2', 'בקרת מהירות במצערות', 'מחזור אוטומטי עם מפסקי גבול', 'הפעלה בשתי ידיים (AND)', 'הפעלה משני מקומות (OR)'];
export function pneuCard(spec) {
  const [k, a, b] = spec.split(':');
  if (k === 'cyl') return `<a class="pnlink" href="pneu/cylinder.html?sc=${+a || 0}"><span class="pnico">🧪</span><span class="grow"><b>פתחו את סימולטור הבוכנות</b><small>${CYL[+a || 0] || ''} · לוחצים על השסתום ורואים את האוויר זורם</small></span><span class="go">←</span></a>`;
  if (k === 'seq') return `<a class="pnlink" href="pneu/control.html?seq=${encodeURIComponent(a)}&mode=${b || 'auto'}"><span class="pnico">⚙️</span><span class="grow"><b dir="ltr">${a.replace(/-/g, '−')}</b><small>פתחו במחולל הפיקוד · ${b === 'cascade' ? 'שיטת הקסקדה' : b === 'cutter' ? 'חותך אות' : b === 'direct' ? 'פיקוד ישיר' : 'בחירה אוטומטית'} · לחצו PB והריצו</small></span><span class="go">←</span></a>`;
  return '';
}
