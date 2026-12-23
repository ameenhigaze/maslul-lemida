// איורים לנושאים ולקורסים, מצוירים כ-SVG: קלים, חדים בכל גודל, ולא צריכים הורדה.
// THEMES: רקע ועיטורים לכל נושא. SCENES: ציור אחד לכל קורס, במשטח של 320×150.

const MONO = 'font-family="ui-monospace,Consolas,Menlo,monospace"';
const T = (x, y, t, size = 16, fill = '#fff', extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" stroke="none" text-anchor="middle" font-weight="700"${/[\u0590-\u05FF]/.test(t) ? ' direction="rtl" unicode-bidi="embed"' : ''} ${extra}>${t}</text>`;
const M = (x, y, t, size, fill) => T(x, y, t, size, fill, MONO);
const zig = (x1, x2, y, h = 12, n = 6) => { const w = (x2 - x1) / n; let d = `M${x1},${y}`; for (let i = 0; i < n; i++) d += ` L${(x1 + w * (i + 0.5)).toFixed(1)},${y + (i % 2 ? h : -h)}`; return d + ` L${x2},${y}`; };
const wave = (x1, x2, y, a, cyc, f = Math.sin) => { let d = ''; for (let i = 0; i <= 60; i++) { const t = i / 60; d += (i ? ' L' : 'M') + (x1 + (x2 - x1) * t).toFixed(1) + ',' + (y - a * f(2 * Math.PI * cyc * t)).toFixed(1); } return d; };
const arrowHead = (x, y, ang, c, s = 9) => { const a = ang * Math.PI / 180, p = (d, r) => `${(x + r * Math.cos(a + d)).toFixed(1)},${(y + r * Math.sin(a + d)).toFixed(1)}`; return `<path d="M${p(Math.PI - 0.5, s)} L${x},${y} L${p(Math.PI + 0.5, s)}" stroke="${c}"/>`; };

export const THEMES = {
  'C#': { a: '#2b1d66', b: '#6a4bd8', acc: '#ffd166', name: 'תכנות ב-C#',
    deco: () => [['{', 22, 30, 34], ['}', 300, 128, 34], [';', 70, 135, 26], ['</>', 262, 30, 20], ['( )', 30, 92, 20], ['=', 290, 82, 26], ['[ ]', 120, 18, 18], ['++', 200, 142, 18]]
      .map(([t, x, y, s]) => M(x, y, t, s, '#ffffff1f')).join('') },
  'חשמל': { a: '#b3400c', b: '#f59e0b', acc: '#fff3b0', name: 'חשמל',
    deco: () => [[18, 10, 1], [285, 95, 1.2], [60, 105, 0.8], [250, 8, 0.7], [140, 120, 0.6]]
      .map(([x, y, s]) => `<path transform="translate(${x},${y}) scale(${s})" d="M14,0 L2,22 H12 L6,40 L24,14 H14 L20,0 Z" fill="#ffffff24" stroke="none"/>`).join('') },
  'אלקטרוניקה תקבילית': { a: '#0a4a3f', b: '#14a085', acc: '#ffd166', name: 'אלקטרוניקה תקבילית',
    deco: () => `<g stroke="#ffffff26" stroke-width="2.5" fill="none">${['M0,20 H40 L55,35 H110', 'M320,40 H270 L255,25 H215', 'M0,125 H60 L75,140 H130', 'M320,118 H285 L270,133 H230', 'M150,0 V12 L162,24']
      .map(d => `<path d="${d}"/>`).join('')}</g><g fill="#ffffff2e" stroke="none">${[[110, 35], [215, 25], [130, 140], [230, 133], [162, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5"/>`).join('')}</g>` },
  'פנאומטיקה': { a: '#0b3d5c', b: '#1597bb', acc: '#ffd166', name: 'פנאומטיקה',
    deco: () => `<g fill="none" stroke="#ffffff26" stroke-width="2">${[[24, 22, 9], [292, 120, 12], [70, 128, 6], [258, 20, 7], [150, 140, 5], [300, 60, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><g stroke="#ffffff1f" stroke-width="3" fill="none"><path d="M0,74 H34 M286,96 H320"/></g>` },
};
const themeOf = s => THEMES[s] || THEMES['C#'];

const SCENES = {
  io: (f, a) => `<rect x="95" y="16" width="130" height="84" rx="9" fill="#ffffff1c"/><rect x="104" y="25" width="112" height="66" rx="4" fill="#10142e" stroke="none"/>
    ${M(150, 50, '&gt; Hello', 15, a)}${M(142, 74, '&gt; 42', 15, f)}<rect x="168" y="62" width="9" height="15" fill="${a}" stroke="none"/>
    <path d="M152,100 v10 M168,100 v10 M138,112 h44"/><rect x="100" y="122" width="120" height="20" rx="5" fill="#ffffff1c"/>
    <path d="M110,132 h8 M124,132 h8 M138,132 h8 M152,132 h16 M174,132 h8 M188,132 h8 M202,132 h8" stroke-width="4"/>
    <path d="M70,108 V58" stroke="${a}" stroke-width="3"/>${arrowHead(70, 56, -90, a)}${T(70, 128, 'קלט', 13, a)}
    <path d="M250,40 V90" stroke="${a}" stroke-width="3"/>${arrowHead(250, 92, 90, a)}${T(250, 30, 'פלט', 13, a)}`,
  mod: (f, a) => `${M(160, 40, '17 % 5 = 2', 26, f)}${[0, 1, 2].map(i => `<rect x="${24 + i * 80}" y="70" width="72" height="34" rx="10" fill="#ffffff14"/>${[0, 1, 2, 3, 4].map(j => `<circle cx="${34 + i * 80 + j * 13}" cy="87" r="5.5" fill="${f}" stroke="none"/>`).join('')}`).join('')}
    <circle cx="272" cy="87" r="7" fill="${a}" stroke="none"/><circle cx="294" cy="87" r="7" fill="${a}" stroke="none"/>${T(283, 128, 'שארית', 14, a)}${T(144, 128, '3 קבוצות של 5', 13, '#ffffffb0')}`,
  inc: (f, a) => `<rect x="62" y="52" width="64" height="64" rx="12" fill="#ffffff1c"/>${M(94, 97, '5', 34, f)}<rect x="194" y="52" width="64" height="64" rx="12" fill="${a}" stroke="${a}"/>${M(226, 97, '6', 34, '#2b1d66')}
    <path d="M128,60 Q160,10 192,60" stroke="${a}" stroke-width="3"/>${arrowHead(193, 61, 60, a)}${M(160, 30, '+1', 16, a)}${M(94, 140, 'i', 16, '#ffffffb0')}${M(226, 140, 'i++', 16, a)}`,
  if: (f, a) => `<path d="M160,18 L206,54 L160,90 L114,54 Z" fill="#ffffff1c"/>${M(160, 60, 'if', 20, f)}
    <path d="M114,54 H62 V96"/>${arrowHead(62, 98, 90, f)}<path d="M206,54 H258 V96"/>${arrowHead(258, 98, 90, f)}
    <circle cx="62" cy="120" r="18" fill="${a}" stroke="none"/>${T(62, 127, '✓', 20, '#2b1d66')}<circle cx="258" cy="120" r="18" fill="#ffffff2a" stroke="none"/>${T(258, 127, '✗', 20, f)}
    ${M(88, 46, 'true', 12, a)}${M(232, 46, 'else', 12, '#ffffffb0')}`,
  for: (f, a) => `<path d="M118,38 A38,38 0 1 1 82,64" stroke="${a}" stroke-width="5"/>${arrowHead(118, 38, 5, a, 12)}${M(115, 84, 'i', 30, f)}
    ${[1, 2, 3, 4].map((n, k) => `<rect x="${180 + k * 32}" y="60" width="28" height="30" rx="7" fill="${k < 3 ? a : '#ffffff14'}" stroke="${k < 3 ? a : f}"/>${M(194 + k * 32, 81, n, 16, k < 3 ? '#2b1d66' : f)}`).join('')}
    ${M(240, 120, 'i = 1 → 4', 14, '#ffffffb0')}`,
  while: (f, a) => `<rect x="100" y="38" width="120" height="36" rx="18" fill="#ffffff1c"/>${M(160, 62, 'n &gt; 0 ?', 17, f)}
    <path d="M220,56 C285,56 285,126 160,126 C35,126 35,56 98,56" stroke="${a}" stroke-width="4"/>${arrowHead(99, 56, 0, a, 11)}
    <path d="M160,38 V12" stroke="#ffffffb0" stroke-dasharray="5 5"/>${arrowHead(160, 10, -90, '#ffffffb0')}${M(160, 108, 'n = n / 10', 13, a)}`,
  arr: (f, a) => `${M(126, 26, 'a[2]', 15, a)}<path d="M126,32 V44" stroke="${a}" stroke-width="3"/>${arrowHead(126, 46, 90, a, 7)}
    ${[7, 3, 9, 1, 5, 8].map((v, k) => `<rect x="${50 + k * 38}" y="52" width="34" height="40" rx="7" fill="${k === 2 ? a : '#ffffff1c'}" stroke="${k === 2 ? a : f}"/>${M(67 + k * 38, 79, v, 18, k === 2 ? '#2b1d66' : f)}${M(67 + k * 38, 112, k, 12, '#ffffffa0')}`).join('')}
    ${T(160, 142, 'האינדקס מתחיל ב-0', 12, '#ffffffb0')}`,

  'e-charge': (f, a) => `<path d="M30,82 H290" stroke-width="8" stroke="#ffffff55"/>${[64, 128, 192, 256].map(x => `<circle cx="${x}" cy="82" r="13" fill="${f}" stroke="none"/>${T(x, 88, '−', 20, '#b3400c')}`).join('')}
    <path d="M110,40 H210" stroke="${a}" stroke-width="3"/>${arrowHead(212, 40, 0, a, 10)}${T(160, 30, 'זרם I', 14, a)}<path d="M210,124 H110" stroke="#ffffffa0" stroke-width="2"/>${arrowHead(108, 124, 180, '#ffffffa0', 8)}${T(160, 144, 'אלקטרונים', 12, '#ffffffc0')}`,
  'e-ohm': (f, a) => `<path d="M40,64 H88 ${zig(88, 232, 64, 18).replace('M', 'L')} H280" stroke-width="5"/>${T(160, 122, 'V = I · R', 26, a)}${T(64, 50, 'I →', 15, '#fff3b0')}`,
  'e-series': (f, a) => `<path d="M30,38 H66 ${zig(66, 130, 38, 10).replace('M', 'L')} H190 ${zig(190, 254, 38, 10).replace('M', 'L')} H290"/>${T(290, 24, 'טור', 12, a, 'text-anchor="end"')}
    <path d="M30,108 H100 M100,86 V130 M220,86 V130 M220,108 H290"/><path d="M100,86 H128 ${zig(128, 192, 86, 9).replace('M', 'L')} H220"/><path d="M100,130 H128 ${zig(128, 192, 130, 9).replace('M', 'L')} H220"/>${T(290, 96, 'מקביל', 12, a, 'text-anchor="end"')}
    ${[[100, 108], [220, 108]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="${f}" stroke="none"/>`).join('')}`,
  'e-kirch': (f, a) => `<path d="M48,30 L150,72 M48,120 L150,78 M168,75 H280" stroke-width="4"/>${arrowHead(118, 59, 22, a, 12)}${arrowHead(118, 91, -22, a, 12)}${arrowHead(248, 75, 0, a, 12)}
    <circle cx="160" cy="75" r="11" fill="${a}" stroke="none"/>${M(62, 20, 'I₁', 16, f)}${M(62, 145, 'I₂', 16, f)}${M(270, 60, 'I₃', 16, f)}${M(220, 130, 'I₁+I₂=I₃', 15, a)}`,
  'e-power': (f, a) => `<circle cx="160" cy="60" r="52" fill="#fff3b0" fill-opacity=".25" stroke="none"/><path d="M134,72 A34,34 0 1 1 186,72 C178,82 176,88 176,96 H144 C144,88 142,82 134,72 Z" fill="${a}" stroke="${f}" stroke-width="3"/>
    <path d="M152,94 L152,74 L160,82 L168,74 L168,94" stroke="#b3400c" stroke-width="2.5"/><rect x="144" y="98" width="32" height="18" rx="4" fill="#ffffff55"/>
    ${[[-70, 80], [-35, 70], [0, 66], [35, 70], [70, 80]].map(([d, r]) => { const t = (d - 90) * Math.PI / 180; return `<path d="M${(160 + 58 * Math.cos(t)).toFixed(1)},${(60 + 58 * Math.sin(t)).toFixed(1)} L${(160 + r * Math.cos(t) * 1.15).toFixed(1)},${(60 + r * Math.sin(t) * 1.15).toFixed(1)}" stroke="${a}" stroke-width="4"/>`; }).join('')}
    ${T(160, 142, 'P = V · I', 18, f)}`,

  'a-cap': (f, a) => `<path d="M40,75 H146 M174,75 H280" stroke-width="4"/><path d="M146,28 V122 M174,28 V122" stroke-width="7"/>${[44, 75, 106].map(y => T(130, y + 6, '+', 18, a) + T(190, y + 6, '−', 20, f)).join('')}
    <path d="M220,135 C235,105 250,100 300,98" stroke="${a}" stroke-width="3" fill="none"/>`,
  'a-diode': (f, a) => `<path d="M40,80 H112 M168,80 H280" stroke-width="4"/><path d="M112,46 L112,114 L168,80 Z" fill="${a}" stroke="${f}" stroke-width="3"/><path d="M168,46 V114" stroke-width="5"/>
    <path d="M184,40 L210,14 M202,52 L228,26" stroke="${a}" stroke-width="3"/>${arrowHead(210, 14, -45, a, 8)}${arrowHead(228, 26, -45, a, 8)}${T(140, 140, 'זרם רק לכיוון אחד', 13, '#ffffffc0')}`,
  'a-rect': (f, a) => `<path d="${wave(20, 128, 75, 32, 1.5)}" stroke="${f}" stroke-width="3.5"/><path d="M140,75 H176" stroke="${a}" stroke-width="3.5"/>${arrowHead(180, 75, 0, a, 11)}
    <path d="M192,108 H302" stroke="#ffffff70" stroke-width="1.5"/><path d="${wave(192, 302, 108, 58, 1.5, t => Math.abs(Math.sin(t)))}" stroke="${a}" stroke-width="3.5"/>${T(74, 134, 'AC', 14, '#ffffffc0')}${T(247, 134, 'DC', 14, a)}`,
  'a-bjt': (f, a) => `<circle cx="160" cy="75" r="50" fill="#ffffff14"/><path d="M70,75 H140 M140,46 V104" stroke-width="5"/><path d="M140,62 L180,38 V8 M140,88 L180,112 V142" stroke-width="4"/>${arrowHead(176, 110, 32, a, 12)}
    ${T(84, 64, 'B', 18, a)}${T(204, 30, 'C', 18, a)}${T(204, 132, 'E', 18, a)}`,
  'p-air': (f, a) => `<rect x="40" y="46" width="170" height="58" fill="#ffffff1c" stroke-width="3.5"/><rect x="118" y="50" width="14" height="50" fill="${f}" stroke="none"/><rect x="132" y="69" width="150" height="12" fill="${a}" stroke="none"/>
    <path d="M60,104 V132" stroke="${a}" stroke-width="4"/>${[0, 1, 2].map(i => `<circle cx="${70 + i * 16}" cy="${66 + (i % 2) * 18}" r="5" fill="#ffffff55" stroke="none"/>`).join('')}${T(170, 32, 'F = p · A', 20, a)}${arrowHead(296, 75, 0, a, 12)}`,
  'p-valves': (f, a) => `<rect x="70" y="44" width="90" height="62" fill="#ffffff1c" stroke-width="3.5"/><rect x="160" y="44" width="90" height="62" fill="#ffffff10" stroke-width="3.5"/>
    <path d="M100,100 L130,52 M180,52 L215,100"/>${arrowHead(130, 52, -58, a, 10)}${arrowHead(215, 100, 54, a, 10)}<path d="M250,75 l8,-10 l8,20 l8,-20 l8,20 l8,-10" stroke-width="3"/><path d="M70,75 H52 M42,62 A13,13 0 0 0 42,88 Z" stroke-width="3"/>${T(160, 132, '5/2', 18, a)}`,
  'p-direct': (f, a) => `${['A', 'B'].map((L, i) => { const y = 34 + i * 54; return `${T(28, y + 22, L, 20, f)}<path d="M50,${y + 30} ${i ? 'H110 L150,' + y + ' H230 L270,' + (y + 30) + ' H300' : 'L90,' + y + ' H190 L230,' + (y + 30) + ' H300'}" stroke="${a}" stroke-width="4"/>`; }).join('')}
    ${[50, 90, 150, 230, 270].map(x => `<path d="M${x},22 V142" stroke="#ffffff33" stroke-width="1.5"/>`).join('')}`,
  'p-cascade': (f, a) => `${['I', 'II', 'III'].map((n, i) => `<path d="M50,${40 + i * 34} H290" stroke="${i === 1 ? a : '#ffffff55'}" stroke-width="${i === 1 ? 6 : 4}"/>${T(30, 46 + i * 34, n, 17, i === 1 ? a : f)}`).join('')}
    <rect x="130" y="16" width="70" height="38" rx="4" fill="#ffffff1c" stroke-width="3"/>${T(165, 41, '5/2', 15, f)}<path d="M165,54 V74" stroke="${a}" stroke-width="3"/>`,
  'a-opamp': (f, a) => `<path d="M118,22 L118,128 L216,75 Z" fill="#ffffff1c" stroke-width="3.5"/><path d="M50,48 H118 M50,102 H118 M216,75 H300" stroke-width="3.5"/>${T(130, 54, '−', 20, f)}${T(130, 108, '+', 20, f)}
    <path d="${wave(30, 96, 124, 7, 1.5)}" stroke="${a}" stroke-width="2.5"/><path d="${wave(228, 304, 42, 26, 1.5)}" stroke="${a}" stroke-width="3"/>`,
};

let uid = 0;
const svg = (w, h, body, attrs = '') => `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round" font-family="Rubik,system-ui,Arial,sans-serif" direction="ltr" ${attrs}>${body}</svg>`;
const bg = (th, w, h) => { const id = 'g' + (++uid); return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${th.a}"/><stop offset="1" stop-color="${th.b}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#${id})"/>`; };
const scene = (id, th) => `<g stroke="#fff" stroke-width="3" fill="none">${SCENES[id](`#fff`, th.acc)}</g>`;
const dataUrl = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;

/** תמונה מלאה של קורס: רקע של הנושא, עיטורים וציור. */
export function courseArt(co, cls = 'art') {
  if (!co || !SCENES[co.id]) return '';
  const th = themeOf(co.subject);
  return svg(320, 150, bg(th, 320, 150) + th.deco() + scene(co.id, th), `class="${cls}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"`);
}

/** פס כותרת לנושא, עם ציורים מכמה קורסים שלו. */
export function subjectBanner(subject, courses) {
  const th = themeOf(subject), ids = courses.filter(c => (c.subject || 'C#') === subject && SCENES[c.id]).map(c => c.id).slice(0, 4);
  const body = bg(th, 640, 120) + `<g transform="translate(0,-15)">${th.deco()}</g><g transform="translate(320,-15)">${th.deco()}</g>`;
  return svg(640, 120, body, 'class="art" preserveAspectRatio="xMinYMid slice" aria-hidden="true"')
    + `<div class="bscenes">${ids.slice(0, 3).map(id => svg(320, 150, scene(id, th), 'class="art"')).join('')}</div>`;
}

/** רקע לפס העליון או לכרטיס: מעבר צבע של הנושא, עיטורים, והציור של הקורס בצד. */
export function artBg(co) {
  if (!co || !SCENES[co.id]) return '';
  const th = themeOf(co.subject);
  const deco = dataUrl(svg(320, 150, th.deco()));
  const pic = dataUrl(svg(320, 150, `<g opacity=".55">${scene(co.id, th)}</g>`));
  return `background-image:${pic},${deco},linear-gradient(135deg,${th.a},${th.b});background-repeat:no-repeat,repeat,no-repeat;background-position:left 6px top 8px,0 0,0 0;background-size:min(42%,260px) auto,320px 150px,cover`;
}
export const ART_IDS = Object.keys(SCENES);
