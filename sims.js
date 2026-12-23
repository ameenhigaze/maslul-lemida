// סימולציות אינטראקטיביות ומעקב קוד שלב אחרי שלב, בתוך עמודי הקורסים.
// בעמוד כותבים שורה [[sim:ohm]] או [[trace:for]], ו-mountSims מחיה אותה.
// המצב נשמר בזיכרון, כך שרענון של המסך לא מאפס את מה שהתלמיד עשה.

const ST = new Map();
const INK = '#1d2b3a', ACC = '#ff7a1a', SKY = '#2b8fd6', OK = '#16946a', MUTE = '#8a99a8';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// מספר עם קידומת: 0.0123 A => 12.3 mA
export function fu(x, u) {
  if (!isFinite(x)) return '∞ ' + u;
  const a = Math.abs(x), [m, p] = a === 0 ? [1, ''] : a >= 1e6 ? [1e-6, 'M'] : a >= 1e3 ? [1e-3, 'k'] : a >= 1 ? [1, ''] : a >= 1e-3 ? [1e3, 'm'] : [1e6, 'µ'];
  return `${+(x * m).toPrecision(3)} ${p}${u}`;
}
const r2 = x => +x.toFixed(2);
const sl = (k, label, min, max, step) => `<label class="sl"><span>${label} <b data-v="${k}"></b></span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" dir="ltr"></label>`;
const setv = (el, k, t) => { const b = el.querySelector(`[data-v="${k}"]`); if (b) b.textContent = t; };
const $ = (el, q) => el.querySelector(q);
const zig = (x1, x2, y) => { const n = 6, w = (x2 - x1) / n; let d = `M${x1},${y}`; for (let i = 0; i < n; i++) d += ` L${x1 + w * (i + 0.5)},${y + (i % 2 ? 7 : -7)}`; return d + ` L${x2},${y}`; };
const svg = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" font-family="system-ui,Arial,sans-serif" direction="ltr">${body}</svg>`;
const txt = (x, y, t, c = INK, size = 13, extra = '') => `<text x="${x}" y="${y}" fill="${c}" stroke="none" font-size="${size}" text-anchor="middle" font-weight="700" ${extra}>${t}</text>`;

/* ===================== סימולציות ===================== */
const SIMS = {
  ohm: {
    title: 'חוק אוהם: שנו מתח והתנגדות',
    init: () => ({ V: 9, R: 30, off: 0 }),
    html: () => `${svg(320, 175, `
      <path d="M40,74 V25 H280 V150 H40 V98"/>
      <path class="flow" d="M40,74 V25 H280 V150 H40 V98" stroke="${ACC}" stroke-width="3" stroke-dasharray="3 13"/>
      <rect x="112" y="14" width="96" height="22" fill="#fff" stroke="none"/><path d="${zig(118, 202, 25)}"/>
      <line x1="26" y1="80" x2="54" y2="80"/><line x1="33" y1="91" x2="47" y2="91" stroke-width="5"/>
      ${txt(20, 72, '+', INK, 15)}
      <circle class="glow" cx="280" cy="88" r="34" fill="#ffd34d" stroke="none" opacity="0"/>
      <circle class="bulb" cx="280" cy="88" r="17" fill="#fff"/><path d="M268,76 L292,100 M292,76 L268,100"/>
      <g class="lv">${txt(160, 56, '')}</g><g class="lr"></g>`)}
      ${sl('V', 'מתח V =', 0, 12, 0.5)}${sl('R', 'התנגדות R =', 1, 100, 1)}
      <div class="simout"></div>`,
    update(el, s) {
      const I = s.V / s.R, P = s.V * I;
      setv(el, 'V', s.V + ' V'); setv(el, 'R', s.R + ' Ω');
      $(el, '.lv').innerHTML = txt(160, 56, `R = ${s.R} Ω`, ACC, 14) + txt(78, 88, `${s.V}V`, ACC, 14);
      $(el, '.glow').setAttribute('opacity', Math.min(0.85, P / 6).toFixed(2));
      $(el, '.bulb').setAttribute('fill', P > 0.05 ? `rgb(255,${Math.round(250 - Math.min(1, P / 6) * 60)},${Math.round(230 - Math.min(1, P / 6) * 200)})` : '#fff');
      $(el, '.simout').innerHTML = `<div><code>I = V / R = ${s.V} / ${s.R} = ${fu(I, 'A')}</code></div><div><code>P = V · I = ${fu(P, 'W')}</code></div>
        <p>${s.V === 0 ? 'אין מתח, ולכן אין זרם. הנורה כבויה.' : P < 0.5 ? 'הזרם קטן, והנורה מאירה חלש. נסו להקטין את R או להגדיל את V.' : P < 3 ? 'הנורה מאירה. שימו לב איך הנקודות על החוטים זזות מהר יותר כשהזרם גדל.' : 'זרם גדול: הנורה מאירה חזק מאוד!'}</p>`;
      s.I = I;
    },
    tick(el, s, dt) { s.off = (s.off - Math.min(s.I || 0, 3) * 45 * dt) % 1000; $(el, '.flow').setAttribute('stroke-dashoffset', s.off.toFixed(1)); $(el, '.flow').style.opacity = s.I > 0 ? 1 : 0; },
  },

  divider: {
    title: 'מחלק מתח: איך המתח מתחלק בין הנגדים',
    init: () => ({ Vin: 12, R1: 8, R2: 4, load: false }),
    html: () => `<div class="divbar"></div>
      ${sl('Vin', 'Vin =', 0, 12, 0.5)}${sl('R1', 'R1 =', 1, 20, 1)}${sl('R2', 'R2 =', 1, 20, 1)}
      <label class="check" style="margin-top:6px"><input type="checkbox" data-k="load"><span>לחבר עומס של 10kΩ במוצא (במקביל ל-R2)</span></label>
      <div class="simout"></div>`,
    update(el, s) {
      setv(el, 'Vin', s.Vin + ' V'); setv(el, 'R1', s.R1 + ' kΩ'); setv(el, 'R2', s.R2 + ' kΩ');
      const R2e = s.load ? s.R2 * 10 / (s.R2 + 10) : s.R2, Vout = s.Vin * R2e / (s.R1 + R2e), V1 = s.Vin - Vout, w = 280;
      const a = s.Vin ? V1 / s.Vin * w : w / 2;
      $(el, '.divbar').innerHTML = svg(320, 92, `
        ${txt(160, 16, `Vin = ${s.Vin} V`, INK, 13)}
        <rect x="20" y="26" width="${a.toFixed(1)}" height="34" rx="6" fill="#cfe3f3" stroke="none"/><rect x="${(20 + a).toFixed(1)}" y="26" width="${(w - a).toFixed(1)}" height="34" rx="6" fill="${ACC}" stroke="none"/>
        ${a > 50 ? txt(20 + a / 2, 48, `R1: ${r2(V1)}V`, INK, 12) : ''}${w - a > 56 ? txt(20 + a + (w - a) / 2, 48, `Vout: ${r2(Vout)}V`, '#fff', 12) : ''}
        ${txt(160, 82, 'המתח על R1  |  המתח על R2 (Vout)', MUTE, 11, 'font-weight="400"')}`);
      $(el, '.simout').innerHTML = `${s.load ? `<div><code>R2 ∥ 10k = ${r2(R2e)} kΩ</code></div>` : ''}<div><code>Vout = ${s.Vin} · ${r2(R2e)} / (${s.R1} + ${r2(R2e)}) = ${r2(Vout)} V</code></div>
        <p>${s.load ? 'העומס במקביל ל-R2 הקטין את ההתנגדות התחתונה, ולכן Vout ירד. זה אפקט ההעמסה.' : s.R1 === s.R2 ? 'נגדים שווים: המתח מתחלק חצי-חצי.' : s.R2 > s.R1 ? 'R2 גדול יותר, ולכן עליו נופל רוב המתח.' : 'R1 גדול יותר, ולכן עליו נופל רוב המתח, ו-Vout קטן.'}</p>`;
    },
  },

  rc: {
    title: 'טעינה ופריקה של קבל',
    init: () => ({ R: 2, C: 470, runs: [], cur: null }),
    html: () => `<div class="rcg"></div>
      ${sl('R', 'R =', 1, 10, 0.5)}${sl('C', 'C =', 100, 1000, 10)}
      <div class="acts" style="margin:6px 0"><button class="btn or sm" data-do="charge">טעינה</button><button class="btn sm" data-do="discharge">פריקה</button><button class="btn ghost sm" data-do="clear">ניקוי הגרף</button></div>
      <div class="simout"></div>`,
    act: {
      charge: s => { const v0 = s.cur ? s.cur.v : s.last ?? 0; s.cur = { mode: 'charge', t: 0, v: v0, tau: 0, pts: [[0, v0]] }; },
      discharge: s => { const v0 = s.cur ? s.cur.v : s.last ?? 9; s.cur = { mode: 'discharge', t: 0, v: v0, tau: 0, pts: [[0, v0]] }; },
      clear: s => { s.runs = []; s.cur = null; s.last = 0; },
    },
    update(el, s) {
      setv(el, 'R', s.R + ' kΩ'); setv(el, 'C', s.C + ' µF');
      const tau = s.R * 1e3 * s.C * 1e-6, E = 9, X = t => 34 + t / 20 * 270, Y = v => 150 - v / E * 125, v = s.cur ? s.cur.v : s.last ?? 0;
      const line = (pts, c, w, op) => `<polyline points="${pts.map(([t, v]) => X(t).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}" stroke="${c}" stroke-width="${w}" opacity="${op}"/>`;
      const marks = [1, 5].map(k => k * tau <= 20 ? `<line x1="${X(k * tau)}" y1="150" x2="${X(k * tau)}" y2="22" stroke="${MUTE}" stroke-width="1" stroke-dasharray="4 4"/>${txt(X(k * tau), 166, k === 1 ? 'τ' : '5τ', INK, 12)}` : '').join('');
      $(el, '.rcg').innerHTML = svg(320, 175, `<g stroke="${MUTE}" stroke-width="1.3"><line x1="34" y1="150" x2="310" y2="150"/><line x1="34" y1="150" x2="34" y2="16"/></g>
        <line x1="34" y1="${Y(E)}" x2="306" y2="${Y(E)}" stroke="${MUTE}" stroke-width="1" stroke-dasharray="5 5"/>${txt(22, Y(E) + 4, '9V', MUTE, 11)}${txt(300, 166, '20s', MUTE, 11)}${txt(22, 154, '0', MUTE, 11)}
        ${marks}${s.runs.map((r, i) => line(r.pts, r.mode === 'charge' ? SKY : '#8a5cd6', 2, 0.25 + 0.2 * i) + txt(X(Math.min(19, r.pts.at(-1)[0])) - 6, Y(r.pts.at(-1)[1]) - 6, `τ=${r.tau}s`, MUTE, 10)).join('')}
        ${s.cur ? line(s.cur.pts, ACC, 3, 1) : ''}`);
      const I = s.cur?.mode === 'discharge' ? v / (s.R * 1e3) : (E - v) / (s.R * 1e3);
      $(el, '.simout').innerHTML = `<div><code>τ = R · C = ${s.R} kΩ · ${s.C} µF = ${r2(tau)} s</code></div><div><code>Vc = ${r2(v)} V</code> טעון ${Math.round(v / E * 100)}% · <code>I = ${fu(s.cur ? I : 0, 'A')}</code></div>
        <p>${!s.cur && !s.runs.length ? 'לחצו "טעינה" וצפו בקבל נטען. אחר כך שנו את R או את C, טענו שוב, והשוו בין העקומות.' : s.cur ? (s.cur.mode === 'charge' ? 'הקבל נטען: בהתחלה מהר, ואחר כך לאט יותר ויותר. הזרם קטן ככל שהקבל מתמלא.' : 'הקבל נפרק דרך הנגד.') : 'השוו את העקומות: τ גדול יותר = טעינה איטית יותר.'}</p>`;
    },
    tick(el, s, dt) {
      const c = s.cur; if (!c) return;
      const tau = s.R * 1e3 * s.C * 1e-6, E = 9, step = dt * 4, target = c.mode === 'charge' ? E : 0;
      c.v = target + (c.v - target) * Math.exp(-step / tau); c.t += step; c.tau = r2(tau); c.pts.push([Math.min(c.t, 20), c.v]);
      if (c.t >= 20) { s.runs = [...s.runs, c].slice(-4); s.last = c.v; s.cur = null; }
      this.update(el, s);
    },
  },

  led: {
    title: 'מחשבון LED: בחרו נגד ואל תשרפו את הנורה',
    init: () => ({ col: 'red', Vs: 9, R: 470, burned: false }),
    html: () => `<div class="ledv"></div>
      <label class="sl"><span>צבע ה-LED</span><select data-k="col"><option value="red">אדום (2V)</option><option value="green">ירוק (2.2V)</option><option value="blue">כחול (3V)</option></select></label>
      ${sl('Vs', 'מתח הסוללה =', 3, 12, 0.5)}${sl('R', 'נגד R =', 0, 1000, 10)}
      <div class="simout"></div>`,
    act: { fix: s => { s.burned = false; } },
    update(el, s) {
      const LED = { red: [2, '#ff3b30'], green: [2.2, '#22c55e'], blue: [3, '#3b82f6'] }[s.col], [Vf, color] = LED;
      setv(el, 'Vs', s.Vs + ' V'); setv(el, 'R', s.R + ' Ω');
      const I = s.Vs <= Vf ? 0 : s.R === 0 ? Infinity : (s.Vs - Vf) / s.R;
      if (I > 0.03) s.burned = true;
      const k = Math.min(1, I / 0.02), Rn = (s.Vs - Vf) / 0.02, E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
      let pick = null; for (let d = 1; d <= 1e4 && !pick; d *= 10) for (const e of E12) if (e * d >= Rn) { pick = e * d; break; }
      $(el, '.ledv').innerHTML = svg(320, 120, `
        <circle cx="160" cy="58" r="48" fill="${color}" stroke="none" opacity="${s.burned ? 0 : (k * 0.45).toFixed(2)}"/>
        <path d="M140,36 v34 a20,20 0 0 0 40,0 v-34 a20,20 0 0 0 -40,0 z" fill="${s.burned ? '#777' : k > 0 ? color : '#eee'}" fill-opacity="${s.burned ? 1 : (0.25 + 0.75 * k).toFixed(2)}"/>
        <line x1="150" y1="90" x2="150" y2="116"/><line x1="170" y1="90" x2="170" y2="110"/>
        ${s.burned ? txt(160, 26, '💨', INK, 26) : ''}`);
      $(el, '.simout').innerHTML = s.burned
        ? `<div class="res wrong" style="margin:6px 0"><b>💥 ה-LED נשרפה!</b> ${isFinite(I) ? `הזרם היה ${fu(I, 'A')}, הרבה מעל 20mA.` : 'בלי נגד אין שום דבר שמגביל את הזרם.'}</div><p>הגדילו את R, ואז לחצו על "LED חדשה".</p><button class="btn sm" data-do="fix">LED חדשה</button>`
        : `<div><code>I = (Vs − VLED) / R = (${s.Vs} − ${Vf}) / ${s.R} = ${fu(I, 'A')}</code></div>
          <p>${I === 0 ? 'המתח לא מספיק כדי שה-LED תידלק.' : I < 0.005 ? 'ה-LED מאירה חלש. אפשר להקטין את R.' : I <= 0.021 ? '✓ טווח טוב: ה-LED מאירה יפה ובבטחה.' : '⚠️ זרם גבוה מדי. ה-LED מתחממת ועלולה להישרף.'}</p>
          <p class="mute" style="margin:0">הנגד המומלץ לזרם של 20mA:</p><div><code>R = (${s.Vs} − ${Vf}) / 0.02 = ${Math.round(Rn)} Ω</code></div><p class="mute" style="margin:4px 0 0">בפועל בוחרים את הערך הסטנדרטי הבא: <b dir="ltr">${pick} Ω</b></p>`;
      el.querySelectorAll('[data-do="fix"]').forEach(b => b.onclick = () => { s.burned = false; this.update(el, s); });
    },
  },

  opamp: {
    title: 'מגבר שרת: הגבר ורוויה',
    init: () => ({ mode: 'non', Rf: 40, A: 1.5, ph: 0 }),
    html: () => `<div class="opg"></div>
      <label class="sl"><span>סוג המגבר</span><select data-k="mode"><option value="non">לא מהפך</option><option value="inv">מהפך</option></select></label>
      ${sl('Rf', 'Rf =', 0, 100, 1)}${sl('A', 'שיא הכניסה =', 0, 3, 0.1)}
      <div class="simout"></div>`,
    update(el, s) {
      setv(el, 'Rf', s.Rf + ' kΩ'); setv(el, 'A', s.A + ' V');
      const R1 = 10, g = s.mode === 'inv' ? -s.Rf / R1 : 1 + s.Rf / R1, sat = 11, X = t => 30 + t * 280, Y = v => 100 - v * 6.2;
      const pts = f => Array.from({ length: 121 }, (_, i) => { const t = i / 120; return X(t).toFixed(1) + ',' + Y(f(t)).toFixed(1); }).join(' ');
      const vin = t => s.A * Math.sin(2 * Math.PI * (2 * t) + s.ph), vout = t => Math.max(-sat, Math.min(sat, g * vin(t))), peak = Math.abs(g * s.A), clip = peak > sat;
      $(el, '.opg').innerHTML = svg(320, 200, `<g stroke="${MUTE}" stroke-width="1"><line x1="30" y1="100" x2="312" y2="100"/><line x1="30" y1="12" x2="30" y2="188"/></g>
        ${[sat, -sat].map(v => `<line x1="30" y1="${Y(v)}" x2="312" y2="${Y(v)}" stroke="${clip ? '#d9423a' : MUTE}" stroke-width="1" stroke-dasharray="5 4"/>${txt(300, Y(v) + (v > 0 ? -5 : 13), v > 0 ? '+Vsat' : '−Vsat', clip ? '#d9423a' : MUTE, 10)}`).join('')}
        <polyline points="${pts(vin)}" stroke="${SKY}" stroke-width="2.5"/><polyline points="${pts(vout)}" stroke="${ACC}" stroke-width="3"/>
        ${txt(60, 22, 'כניסה', SKY, 12)}${txt(60, 38, 'מוצא', ACC, 12)}`);
      $(el, '.simout').innerHTML = `<div>הגבר: <code>${s.mode === 'inv' ? `−Rf / Rin = −${s.Rf} / 10 = ${r2(g)}` : `1 + Rf / R1 = 1 + ${s.Rf} / 10 = ${r2(g)}`}</code></div>
        <div>שיא המוצא לפי הנוסחה: <code>${r2(Math.abs(g))} · ${s.A} = ${r2(peak)} V</code></div>
        <p>${clip ? `<b style="color:#d9423a">רוויה!</b> המוצא לא יכול לעבור את ±11V, ולכן הגל נחתך למעלה ולמטה. הקטינו את Rf או את הכניסה.` : s.mode === 'inv' ? 'שימו לב: במגבר מהפך המוצא הפוך לכניסה. כשהכניסה עולה, המוצא יורד.' : 'המוצא באותה צורה כמו הכניסה, רק גדול יותר.'}</p>`;
    },
    tick(el, s, dt) { s.ph = (s.ph + dt * 1.2) % (2 * Math.PI); this.update(el, s); },
  },
};

/* ===================== מעקב קוד ===================== */
function rec() {
  const steps = [{ line: -1, v: {}, out: '', note: 'לחצו "הבא" כדי להריץ את התוכנית שורה אחרי שורה, ולראות מה קורה למשתנים.' }];
  let v = {}, out = '';
  return {
    s(line, note, ch = {}, pr) { v = { ...v, ...ch }; if (pr != null) out += pr + '\n'; steps.push({ line, v, out, note }); },
    done(note = 'התוכנית הסתיימה. אפשר לשנות את הנתונים למעלה ולהריץ שוב.') { steps.push({ line: -1, v, out, note, end: true }); return steps; },
  };
}
export const TRACES = {
  inc: {
    title: 'i++ מול ++i', order: ['i', 'a', 'b'],
    param: { type: 'range', label: 'ערך התחלתי של i', min: 0, max: 9, val: 5 },
    code: p => [`int i = ${p};`, 'int a = i++;', 'int b = ++i;', 'Console.WriteLine(i + " " + a + " " + b);'],
    gen(p) { const r = rec();
      r.s(0, `יוצרים משתנה i עם הערך ${p}.`, { i: p });
      r.s(1, `a = i++: קודם a מקבל את הערך <b>הישן</b> של i, כלומר ${p}...`, { a: p });
      r.s(1, `...ורק אחר כך i גדל ל-${p + 1}.`, { i: p + 1 });
      r.s(2, `b = ++i: קודם i גדל ל-${p + 2}...`, { i: p + 2 });
      r.s(2, `...ואז b מקבל את הערך <b>החדש</b>, ${p + 2}.`, { b: p + 2 });
      r.s(3, 'מדפיסים את שלושתם.', {}, `${p + 2} ${p} ${p + 2}`);
      return r.done(); },
  },
  if: {
    title: 'if ו-else if', order: ['grade'],
    param: { type: 'range', label: 'הציון', min: 0, max: 100, val: 75 },
    code: p => [`int grade = ${p};`, 'if (grade >= 90)', '    Console.WriteLine("מצוין");', 'else if (grade >= 70)', '    Console.WriteLine("טוב");', 'else', '    Console.WriteLine("צריך לשפר");', 'Console.WriteLine("סוף");'],
    gen(g) { const r = rec();
      r.s(0, `grade מקבל את הערך ${g}.`, { grade: g });
      r.s(1, `האם ${g} >= 90? ${g >= 90 ? '<b>כן!</b>' : 'לא, ממשיכים לבדיקה הבאה.'}`);
      if (g >= 90) r.s(2, 'מדפיסים "מצוין". כל שאר האפשרויות מדולגות.', {}, 'מצוין');
      else { r.s(3, `האם ${g} >= 70? ${g >= 70 ? '<b>כן!</b>' : 'לא, עוברים ל-else.'}`);
        if (g >= 70) r.s(4, 'מדפיסים "טוב". ה-else מדולג.', {}, 'טוב');
        else { r.s(5, 'אף תנאי לא התקיים, ולכן מגיעים ל-else.'); r.s(6, 'מדפיסים "צריך לשפר".', {}, 'צריך לשפר'); } }
      r.s(7, 'השורה הזו מחוץ לתנאי, ולכן היא רצה תמיד.', {}, 'סוף');
      return r.done('התוכנית הסתיימה. נסו ציון אחר: 95, 70, 69, 30.'); },
  },
  for: {
    title: 'לולאת for עם צובר', order: ['i', 'sum'],
    param: { type: 'range', label: 'עד כמה הלולאה סופרת', min: 1, max: 6, val: 4 },
    code: p => ['int sum = 0;', `for (int i = 1; i <= ${p}; i++)`, '{', '    sum += i;', '}', 'Console.WriteLine(sum);'],
    gen(n) { const r = rec(); let sum = 0;
      r.s(0, 'הצובר מתחיל ב-0, <b>לפני</b> הלולאה.', { sum: 0 });
      r.s(1, 'אתחול: i = 1. החלק הזה רץ רק פעם אחת.', { i: 1 });
      for (let i = 1; ; i++) {
        if (i > 1) r.s(1, `קידום: i++, ועכשיו i = ${i}.`, { i });
        if (i <= n) { r.s(1, `בדיקה: ${i} <= ${n}? כן, נכנסים לגוף הלולאה.`); r.s(3, `sum = ${sum} + ${i} = ${sum + i}`, { sum: sum + i }); sum += i; }
        else { r.s(1, `בדיקה: ${i} <= ${n}? <b>לא!</b> יוצאים מהלולאה.`); break; }
      }
      r.s(5, `מדפיסים את הסכום: ${sum}.`, {}, String(sum));
      return r.done(); },
  },
  while: {
    title: 'while: סכום הספרות של מספר', order: ['n', 'sum'],
    param: { type: 'number', label: 'המספר', min: 1, max: 99999, val: 352 },
    code: p => [`int n = ${p};`, 'int sum = 0;', 'while (n > 0)', '{', '    sum += n % 10;', '    n = n / 10;', '}', 'Console.WriteLine(sum);'],
    gen(p) { const r = rec(); let n = p, sum = 0;
      r.s(0, `n מקבל את הערך ${p}.`, { n });
      r.s(1, 'הצובר מתחיל ב-0.', { sum: 0 });
      while (true) {
        if (n <= 0) { r.s(2, `בדיקה: ${n} > 0? <b>לא!</b> נגמרו הספרות, ויוצאים מהלולאה.`); break; }
        r.s(2, `בדיקה: ${n} > 0? כן.`);
        const d = n % 10; r.s(4, `ספרת האחדות: ${n} % 10 = ${d}. sum = ${sum} + ${d} = ${sum + d}`, { sum: sum + d }); sum += d;
        const q = Math.floor(n / 10); r.s(5, `מוחקים את הספרה: ${n} / 10 = ${q}`, { n: q }); n = q;
      }
      r.s(7, `מדפיסים: ${sum}`, {}, String(sum));
      return r.done(); },
  },
  arr: {
    title: 'מציאת המקסימום במערך', order: ['a', 'i', 'max', 'pos'],
    param: { type: 'shuffle', label: 'מערך אחר', val: [6, 13, 2, 19, 9] },
    code: p => [`int[] a = { ${p.join(', ')} };`, 'int max = a[0], pos = 0;', 'for (int i = 1; i < a.Length; i++)', '{', '    if (a[i] > max)', '    {', '        max = a[i];', '        pos = i;', '    }', '}', 'Console.WriteLine(max + " " + pos);'],
    gen(p) { const r = rec(), n = p.length; let max = p[0], pos = 0;
      r.s(0, `מערך עם ${n} תאים. האינדקסים: 0 עד ${n - 1}.`, { a: p });
      r.s(1, `מתחילים מהתא הראשון: max = a[0] = ${p[0]}, pos = 0.`, { max, pos });
      for (let i = 1; i < n; i++) {
        r.s(2, `i = ${i}. בדיקה: ${i} < ${n}? כן.`, { i });
        r.s(4, `האם a[${i}] (${p[i]}) > max (${max})? ${p[i] > max ? '<b>כן!</b>' : 'לא, ממשיכים.'}`);
        if (p[i] > max) { max = p[i]; r.s(6, `max = ${max}`, { max }); pos = i; r.s(7, `pos = ${i}: זוכרים <b>איפה</b> נמצא המקסימום.`, { pos }); }
      }
      r.s(2, `i = ${n}. בדיקה: ${n} < ${n}? <b>לא!</b> יוצאים מהלולאה.`, { i: n });
      r.s(10, `מדפיסים: ${max} ${pos}`, {}, `${max} ${pos}`);
      return r.done('התוכנית הסתיימה. לחצו "מערך אחר" ונסו לנחש את התוצאה לפני שמריצים.'); },
  },
};

function varsHtml(def, st, prev) {
  return def.order.filter(k => st.v[k] !== undefined).map(k => {
    const val = st.v[k], chg = prev && JSON.stringify(prev.v[k]) !== JSON.stringify(val);
    if (Array.isArray(val)) return `<div class="var arr"><small>${k}</small><div class="cells">${val.map((x, j) => `<span class="${st.v.i === j ? 'hi' : ''}${st.v.pos === j ? ' pos' : ''}"><b>${x}</b><i>${j}</i></span>`).join('')}</div></div>`;
    return `<div class="var${chg ? ' chg' : ''}"><small>${k}</small><b>${esc(val)}</b></div>`;
  }).join('') || '<p class="mute" style="margin:0">עוד אין משתנים בזיכרון.</p>';
}
function mountTrace(el, def, s) {
  if (s.p === undefined) s.p = def.param.val;
  if (!s.steps) { s.steps = def.gen(s.p); s.k = 0; }
  const P = def.param;
  const ctl = P.type === 'shuffle' ? `<button class="btn ghost sm" data-tp="shuffle">🔀 ${P.label}</button>`
    : `<label class="sl"><span>${P.label}: <b data-v="p">${s.p}</b></span><input data-tp="p" type="${P.type}" min="${P.min}" max="${P.max}" value="${s.p}" dir="ltr"${P.type === 'number' ? ' inputmode="numeric" style="max-width:9em"' : ''}></label>`;
  el.innerHTML = `<div class="simh">▶ מעקב שלב אחרי שלב: ${def.title}</div><div class="tr-p">${ctl}</div>
    <pre class="code tr-code" dir="ltr"></pre><div class="tr-note"></div><div class="tr-vars"></div>
    <div class="tr-out"><small>פלט</small><pre dir="ltr"></pre></div>
    <div class="tr-ctl"><button class="btn ghost sm" data-t="0">⟲ מההתחלה</button><button class="btn sm" data-t="-1">→ הקודם</button><button class="btn or" data-t="1">הבא ←</button></div>`;
  const draw = () => {
    const st = s.steps[s.k], prev = s.steps[s.k - 1];
    $(el, '.tr-code').innerHTML = def.code(s.p).map((l, i) => `<span class="${i === st.line ? 'cur' : ''}"><i>${i + 1}</i>${esc(l) || ' '}</span>`).join('');
    $(el, '.tr-note').innerHTML = `<small>שלב ${s.k} מתוך ${s.steps.length - 1}</small> ${st.note}`;
    $(el, '.tr-vars').innerHTML = varsHtml(def, st, prev);
    $(el, '.tr-out pre').textContent = st.out || ' ';
    $(el, '[data-t="-1"]').disabled = s.k === 0; $(el, '[data-t="1"]').disabled = s.k === s.steps.length - 1; $(el, '[data-t="0"]').disabled = s.k === 0;
  };
  el.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { const t = +b.dataset.t; s.k = t === 0 ? 0 : Math.max(0, Math.min(s.steps.length - 1, s.k + t)); draw(); }));
  const reset = () => { s.steps = def.gen(s.p); s.k = 0; draw(); };
  const inp = $(el, '[data-tp="p"]');
  if (inp) inp.addEventListener(P.type === 'number' ? 'change' : 'input', () => { let v = Math.round(+inp.value || P.min); v = Math.max(P.min, Math.min(P.max, v)); inp.value = v; s.p = v; setv(el, 'p', v); reset(); });
  $(el, '[data-tp="shuffle"]')?.addEventListener('click', () => { s.p = Array.from({ length: 5 }, () => 1 + Math.floor(Math.random() * 30)); reset(); });
  draw();
}

/* ===================== הרכבה ===================== */
function mountSim(el, def, s) {
  el.innerHTML = `<div class="simh">⚡ ${def.title}</div>${def.html(s)}`;
  el.querySelectorAll('[data-k]').forEach(inp => {
    const k = inp.dataset.k;
    if (inp.type === 'checkbox') inp.checked = !!s[k]; else inp.value = s[k];
    inp.addEventListener(inp.type === 'checkbox' ? 'change' : 'input', () => { s[k] = inp.type === 'checkbox' ? inp.checked : inp.type === 'range' ? +inp.value : inp.value; def.update(el, s); });
  });
  el.querySelectorAll('[data-do]').forEach(b => { if (def.act?.[b.dataset.do]) b.addEventListener('click', () => { def.act[b.dataset.do](s); def.update(el, s); }); });
  def.update(el, s);
  if (def.tick) { let last = performance.now(); const loop = now => { if (!el.isConnected) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!document.hidden) def.tick(el, s, dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
}
export function mountSims(root) {
  root.querySelectorAll('[data-sim]:not([data-on]),[data-trace]:not([data-on])').forEach(el => {
    el.dataset.on = 1;
    const isSim = !!el.dataset.sim, name = el.dataset.sim || el.dataset.trace, def = (isSim ? SIMS : TRACES)[name];
    if (!def) return;
    const key = (isSim ? 's:' : 't:') + name; let s = ST.get(key); if (!s) { s = isSim ? def.init() : {}; ST.set(key, s); }
    try { (isSim ? mountSim : mountTrace)(el, def, s); } catch (err) { console.warn('sim', name, err); el.textContent = ''; }
  });
}
export const SIM_NAMES = Object.keys(SIMS), TRACE_NAMES = Object.keys(TRACES);
