import { initializeApp, getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, connectAuthEmulator, deleteUser, EmailAuthProvider, reauthenticateWithCredential,
  getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, waitForPendingWrites, terminate, clearIndexedDbPersistence, collection, doc, getDoc, setDoc as fsSetDoc, updateDoc as fsUpdateDoc, deleteDoc as fsDeleteDoc, onSnapshot, query, where, writeBatch as fsWriteBatch, connectFirestoreEmulator, getDocs,
  getMessaging, getToken, deleteToken, onMessage, messagingSupported, initializeAppCheck, ReCaptchaV3Provider, ReCaptchaEnterpriseProvider } from './vendor/firebase.js?h=42533d89db';
// כל מה שמורה יוצר מסומן בשם שלו (owner), כדי שכל מורה יראה רק את שלו.
// מראה: לפי הטלפון (ברירת מחדל), בהיר או כהה. ההחלה עצמה ב-index.html, לפני שהדף מצויר.
const THEMES = [['auto', '📱 אוטומטי'], ['light', '☀️ בהיר'], ['dark', '🌙 כהה']];
const themeCard = () => { let t = 'auto'; try { t = localStorage.getItem('theme') || 'auto'; } catch {}
  return `<section class="card"><b>מראה</b><div class="seg" role="group" aria-label="מראה">${THEMES.map(([k, l]) => `<button type="button" data-act="setTheme" data-id="${k}" class="${t === k ? 'on' : ''}" aria-pressed="${t === k}">${l}</button>`).join('')}</div></section>`; };
const OWNED = new Set(['classes', 'stages', 'exercises', 'lessons', 'keys', 'notes', 'lrev']);
const NATIVE = !!window.Capacitor?.isNativePlatform?.();
const siteUrl = () => NATIVE ? 'https://ameenhigaze.github.io/maslul-lemida/' : location.origin + location.pathname;
const stamp = (r, d) => teacher && d && typeof d === 'object' && OWNED.has(r.type === 'collection' ? r.id : r.parent?.id) ? { ...d, owner: auth.currentUser.uid } : d;
// בלי אינטרנט: כל כתיבה נשמרת מיד בטלפון ונשלחת לבד כשהחיבור חוזר (גם אחרי סגירת האפליקציה).
// השרת לא עונה כשאין חיבור, ולכן לא מחכים לו: אחרת המסך נתקע על "שולח…".
let pend = 0, strict = false;
const soft = p => { pend++; netUI(); let fin = false; const done = p.finally(() => { fin = true; pend--; netUI(); }); done.catch(err => console.warn('write', err?.code || err));
  if (strict) return done;
  return Promise.race([done, new Promise(r => setTimeout(r, navigator.onLine ? 10000 : 250))]).then(v => { if (!fin) netUI(true); return v; }); };
const setDoc = (r, d, o) => soft(fsSetDoc(r, stamp(r, d), o)), updateDoc = (r, d) => soft(fsUpdateDoc(r, d)), deleteDoc = r => soft(fsDeleteDoc(r));
const addDoc = (c, d) => { const r = doc(c); return setDoc(r, d).then(() => r); };
const writeBatch = x => { const b = fsWriteBatch(x), set = b.set.bind(b), commit = b.commit.bind(b); b.set = (r, d, o) => set(r, stamp(r, d), o); b.commit = () => soft(commit()); return b; };
import * as CFG from './firebase-config.js?v=202701021147';
import { KINDS, isAuto, attemptFactor, build, checkLocal, grade, parseNum } from './kinds.js?v=202701021147';
import { COURSES } from './courses.js?v=202701021147';
import { FIGS } from './figs.js?v=202701021147';
import { mountSims } from './sims.js?v=202701021147';
import { courseArt, subjectBanner, artBg } from './art.js?v=202701021147';
import { PRACTICE } from './practice.js?v=202701021147';
import { pfig, pneuCard, CYL } from './pneu/symbols.js?v=202701021147';
import { PREDICT } from './pneu/predict.js?v=202701021147';
import { initAI, askJSON, aiOffReason, lessonPrompt, coursePrompt, exercisesPrompt } from './ai.js?v=202701021147';
import { readFile, fitImages, fileError, fileB64 } from './upload.js?v=202701021147';
import { openBoard, closeBoard, boardOpen, openSaved } from './board.js?v=202701021147';
const { firebaseConfig } = CFG;

/* ---------- setup ---------- */
const EMU = new URLSearchParams(location.search).has('emu');
const configured = !String(firebaseConfig.apiKey).startsWith('PASTE');
const fb = initializeApp(EMU ? { apiKey: 'demo-key', authDomain: 'demo-maslul.firebaseapp.com', projectId: 'demo-maslul', appId: 'demo' } : firebaseConfig);
// App Check: רק האתר של האפליקציה (לא סקריפט או אתר אחר) יכול לגשת לנתונים ול-AI. באפליקציה מהחנות זה יוגדר בנפרד.
if (!EMU && !NATIVE && CFG.appCheck?.siteKey) try { initializeAppCheck(fb, { provider: CFG.appCheck.enterprise === false ? new ReCaptchaV3Provider(CFG.appCheck.siteKey) : new ReCaptchaEnterpriseProvider(CFG.appCheck.siteKey), isTokenAutoRefreshEnabled: true }); } catch (e) { console.warn('appcheck', e); }
const auth = getAuth(fb), db = (() => { try { return initializeFirestore(fb, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); } catch (err) { console.warn('offline cache', err); return getFirestore(fb); } })();
initAI(fb, CFG.aiModels);
if (EMU) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080); }
const DOMAIN = '@students.maslul.app';

const TAGS = ['הבנת השאלה', 'קלט/פלט', 'תכנון הפתרון', 'משתנים וטיפוסים', 'פעולות חשבון', 'תנאים if/else', 'תנאים מורכבים', 'מקרי קצה וגבולות', 'לולאות', 'מערכים', 'פעולות (methods)', 'תחביר', 'קריאות הקוד'];
const TIPS = {
  'הבנת השאלה': 'קרא שוב את השאלה וסמן מה מבקשים ממך בסוף.',
  'קלט/פלט': 'כתוב במפורש מה נקלט (כמה ערכים ומאיזה סוג) ומה מודפס.',
  'תכנון הפתרון': 'כתוב את הצעדים במילים לפני הקוד: קלט, בדיקה או חישוב, ואז פלט.',
  'משתנים וטיפוסים': 'בדוק שבחרת טיפוס מתאים (int, double, string) ושכל משתנה מאותחל.',
  'פעולות חשבון': 'בדוק את סדר הפעולות ואת החלוקה בשלמים (/ ו-%).',
  'תנאים if/else': 'עקוב אחרי התנאי עם דוגמה: מה קורה כשהוא נכון ומה כשהוא לא?',
  'תנאים מורכבים': 'בדוק את && ו-|| עם דוגמה לכל מקרה.',
  'מקרי קצה וגבולות': 'נסה את הקוד בדיוק על הגבול (למשל 18) ובערכים כמו 0 ומספר שלילי.',
  'לולאות': 'בדוק כמה פעמים הלולאה רצה ומה ערך המונה בסוף.',
  'מערכים': 'בדוק את גבולות האינדקסים: מ-0 עד Length-1.',
  'פעולות (methods)': 'בדוק מה הפעולה מקבלת ומה היא מחזירה.',
  'תחביר': 'בדוק נקודה-פסיק, סוגריים ושמות של פקודות.',
  'קריאות הקוד': 'תן שמות משמעותיים למשתנים והזח את הקוד.'
};
const PARTS = [['understanding', 'הבנת השאלה'], ['plan', 'תכנון'], ['code', 'קוד']];
const SEED = [
  ['קלט ופלט', 'Console.ReadLine ו-Console.WriteLine', [['מה יודפס?', 'קראו את הקוד וכתבו בדיוק מה יופיע על המסך.', 5, { type: 'output', tag: 'קלט/פלט', src: { code: 'Console.WriteLine("Hi");\nConsole.WriteLine(3 + 4);\nConsole.WriteLine("3" + 4);', out: 'Hi\n7\n34' } }], ['שלום אישי', 'קלטו שם של תלמיד והדפיסו "שלום" ואחריו השם.\nדוגמה: קלט דנה, פלט שלום דנה', 10], ['שני מספרים', 'קלטו שני מספרים שלמים והדפיסו את הסכום שלהם.\nדוגמה: 4 ו-7, פלט 11', 10]]],
  ['משתנים וחישובים', 'int, double, חלוקה ושארית', [['שארית', 'מה הערך של 17 % 5?', 5, { type: 'choice', tag: 'פעולות חשבון', src: { opts: '3\n*2\n3.4\n12' } }], ['השלמת ממוצע', 'השלימו את החסר כך שהממוצע יכלול ספרות אחרי הנקודה.', 5, { type: 'blank', tag: 'משתנים וטיפוסים', src: { code: 'int a = 80, b = 90, c = 85;\n[[double]] avg = (a + b + c) / [[3.0|3d|3.0d|(double)3]];\nConsole.WriteLine(avg);' } }], ['ממוצע של שלושה', 'קלטו שלושה ציונים והדפיסו את הממוצע שלהם, כולל ספרות אחרי הנקודה.\nדוגמה: 80, 90, 85, פלט 85', 15], ['ספרות של מספר', 'קלטו מספר דו-ספרתי והדפיסו את ספרת האחדות ואת ספרת העשרות.\nדוגמה: 47, פלט 7 ו-4', 15]]],
  ['תנאים if/else', 'בדיקת תנאי אחד', [['מצא את הבאג', 'גיל 18 ומעלה הוא מבוגר. בקוד יש שורה אחת שגויה. לחצו עליה.', 5, { type: 'bug', tag: 'מקרי קצה וגבולות', src: { code: 'int age = int.Parse(Console.ReadLine());\n!!if (age > 18)\n    Console.WriteLine("מבוגר");\nelse\n    Console.WriteLine("קטין");' } }], ['סדרו את הקוד', 'סדרו את השורות לתוכנית שבודקת אם מספר זוגי.', 5, { type: 'order', tag: 'תנאים if/else', src: { code: 'int n = int.Parse(Console.ReadLine());\nif (n % 2 == 0)\nConsole.WriteLine("זוגי");\nelse\nConsole.WriteLine("אי-זוגי");' } }], ['מבוגר או קטין', 'קלטו גיל. אם הגיל 18 ומעלה הדפיסו "מבוגר", אחרת הדפיסו "קטין".', 15], ['זוגי או אי-זוגי', 'קלטו מספר שלם והדפיסו האם הוא זוגי או אי-זוגי.', 15]]],
  ['תנאים מורכבים', '&&, || ו-else if', [['מחיר כרטיס', 'קלטו גיל. עד גיל 12 הכרטיס עולה 20, מגיל 65 ומעלה 25, ולכל השאר 40. הדפיסו את המחיר.', 20]]],
  ['לולאת for', 'חזרה מספר ידוע של פעמים', [['כמה זוגיים', 'קלטו 10 מספרים והדפיסו כמה מהם זוגיים.', 20]]],
  ['לולאת while', 'חזרה עד תנאי עצירה', []],
  ['מערכים', 'שמירת הרבה ערכים', []],
  ['פעולות (methods)', 'חלוקת הקוד לפעולות', []]
];

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// הסבר בעיצוב פשוט: ## כותרת, - רשימה, **הדגשה**, `קוד`, ובלוק קוד בין ```
const mdi = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
// משוואה מוצגת בשורה משלה, משמאל לימין, ואפשר לגלול אותה לצדדים
const EQ_RE = /`([^`]+)`|(?:\*\*)?[A-Za-z0-9(√πΔρλαβθωφ][A-Za-z0-9.,'’²³√πΩµμ·×÷+\-−*/()^%≈ _Δ]*?=[ ]?(?:\*\*)?(?![=>])[A-Za-z0-9(−\-√π.Δ][A-Za-z0-9.,;'’²³√πΩµμ·×÷+\-−*/()^%≈=: _Δ]*/g;
function eqParts(s) {
  const out = []; let last = 0, m; EQ_RE.lastIndex = 0;
  while ((m = EQ_RE.exec(s))) {
    const a = m.index, code = m[1] != null; let t = m[0];
    if (code) { if (!t.includes('=')) continue; } else t = t.replace(/[\s.,:*]+$/, '');
    if (!t.includes('=')) { EQ_RE.lastIndex = a + 1; continue; }
    out.push({ s: s.slice(last, a) }, { eq: code ? m[1] : t.replace(/\*\*/g, ''), code }); last = a + t.length; EQ_RE.lastIndex = Math.max(last, a + 1);
  }
  if (!out.length) return null; out.push({ s: s.slice(last) }); return out;
}
function eqh(s) {
  s = String(s ?? ''); const ps = eqParts(s); if (!ps) return mdi(s);
  return ps.map(p => p.eq != null ? `<span class="eq${p.code ? ' eqc' : ''}" dir="ltr">${p.code ? esc(p.eq) : mdi(p.eq)}</span>`
    : /^[\s.,:;!?()\-–—*]*$/.test(p.s) ? '' : (t => mdi((t.match(/\*\*/g) || []).length % 2 ? t.replace(/\*\*/g, '') : t))(p.s.replace(/^[\s.,;*]+(?!\S*\*\*)/, ''))).join('');
}
// טקסט של שאלה (כמה שורות)
const qh = s => { let h = ''; String(s ?? '').split('\n').forEach((l, i) => { const x = eqh(l); if (i && !h.endsWith('</span>') && !x.startsWith('<span class="eq')) h += '\n'; h += x; }); return h; };
const IMGS = {};
// שרטוט מעגל לשאלה: התבנית מ-figs.js, והערכים של השאלה (fl) נכתבים במקומות ⟦מפתח|ברירת מחדל⟧
// מערך שמצויר מתוך הקוד של השאלה: התאים, הערכים והאינדקסים
function arrFig(code) {
  const m = /(?:int|double|string|char|bool)\[\]\s+(\w+)\s*=\s*(?:new\s+\w+\[\]\s*)?\{([^}]*)\}/.exec(code || ''); if (!m) return '';
  const v = m[2].split(',').map(x => x.trim()).filter(Boolean), cw = 52, W = Math.max(320, 130 + v.length * cw), x0 = (W - v.length * cw) / 2 + 20;
  return `<svg viewBox="0 0 ${W} 118" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,Arial,sans-serif" stroke="#1d2b3a" stroke-width="1.8">`
    + `<text x="${x0 - 30}" y="52" font-size="15" font-weight="700" fill="#1d2b3a" stroke="none" text-anchor="middle">${esc(m[1])}</text>`
    + v.map((x, i) => `<rect x="${x0 + i * cw}" y="28" width="${cw}" height="38" fill="#e8f1fd"/><text x="${x0 + i * cw + cw / 2}" y="52" font-size="${x.length > 4 ? 12 : 16}" font-weight="700" fill="#1d2b3a" stroke="none" text-anchor="middle">${esc(x)}</text><text x="${x0 + i * cw + cw / 2}" y="84" font-size="12" fill="#6b7a8a" stroke="none" text-anchor="middle">${i}</text>`).join('')
    + `<text x="${x0 - 30}" y="84" font-size="11" fill="#6b7a8a" stroke="none" text-anchor="middle">אינדקס</text><text x="${W / 2}" y="110" font-size="12" fill="#6b7a8a" stroke="none" text-anchor="middle">המערך בתחילת התוכנית</text></svg>`;
}
const qfig = q => { if (q?.fig === 'auto:arr') { const s = arrFig((q.code || '') + '\n' + (q.prompt || '')); return s ? `<div class="cfig qfig">${s}</div>` : ''; }
  if (q?.fig?.startsWith('p:')) { const s = pfig(q.fig.slice(2), q.fl || {}); return s ? `<div class="cfig qfig">${s}</div>` : ''; }
  const s = q?.fig && FIGS[q.fig]; return s ? `<div class="cfig qfig">${s.replace(/⟦(\w+)\|([^⟧]*)⟧/g, (_, k, d) => esc(q.fl?.[k] ?? d))}</div>` : ''; };
function md(t) {
  const inline = mdi;
  return String(t || '').replace(/\r/g, '').split(/^```[a-zA-Z#]*\s*$/m).map((part, i) => {
    if (i % 2) return `<pre class="code">${esc(part.replace(/^\n|\n$/g, ''))}</pre>`;
    return part.split(/\n{2,}/).map(block => { const lines = block.split('\n').filter(l => l.trim()); if (!lines.length) return '';
      let out = '', list = [];
      const flush = () => { if (list.length) { out += `<ul>${list.map(x => `<li>${eqh(x)}</li>`).join('')}</ul>`; list = []; } };
      for (const l of lines) { const im = l.match(/^\[\[img:(\w+)\]\]$/), m = l.match(/^\s*[-*•]\s+(.*)/), h = l.match(/^#{1,4}\s+(.*)/), fg = l.match(/^\[\[fig:(\w+)\]\]$/), sm = l.match(/^\[\[(sim|trace):(\w+)\]\]$/), pf = l.match(/^\[\[pfig:([^\]]+)\]\]$/), pn = l.match(/^\[\[pneu:([^\]]+)\]\]$/);
        if (im) { flush(); const u = IMGS[im[1]]; out += /^(data:image\/|blob:)/.test(u || '') ? `<figure class="upimg"><img src="${u}" alt="" loading="lazy"></figure>` : ''; }
        else if (fg) { flush(); out += FIGS[fg[1]] ? `<div class="cfig">${FIGS[fg[1]]}</div>` : ''; }
        else if (pf) { flush(); out += `<div class="cfig pfig">${pfig(pf[1])}</div>`; }
        else if (pn) { flush(); out += pneuCard(pn[1]); }
        else if (sm) { flush(); out += `<div class="sim" data-${sm[1]}="${sm[2]}"></div>`; }
        else if (m) list.push(m[1]); else { flush(); out += h ? `<h3>${inline(h[1])}</h3>` : `<p>${eqh(l)}</p>`; } }
      flush(); return out; }).join('');
  }).join('');
}
const app = $('#app'), head = $('#head'), sheet = $('#sheet'), sbody = $('#sbody');
const val = id => (document.getElementById(id)?.value ?? '').trim();
const setStatus = m => { const s = sbody.querySelector('.status') || app.querySelector('.status'); if (s) s.textContent = m; };
/* ---------- מצב בלי אינטרנט ---------- */
let wasOff = !navigator.onLine;
function netUI(queued) {
  const el = document.getElementById('net'); if (!el) return; const off = !navigator.onLine;
  if (off) wasOff = true;
  el.hidden = !off && !(pend && wasOff);
  el.className = off ? 'off' : 'sync';
  el.textContent = off ? `📴 אין אינטרנט. אפשר להמשיך לעבוד: מה ששומרים נשמר בטלפון ויישלח לבד כשהחיבור יחזור.${pend ? ` (${pend === 1 ? 'שינוי אחד ממתין' : `${pend} שינויים ממתינים`})` : ''}` : '⏳ החיבור חזר. שולח את מה שנשמר…';
}
addEventListener('offline', () => netUI());
addEventListener('online', () => { netUI(); if (!wasOff) return; waitForPendingWrites(db).then(() => { wasOff = false; netUI(); toast('✓ החיבור חזר, וכל מה שנשמר בלי אינטרנט נשלח'); }).catch(() => {}); });
// יציאה מהחשבון מוחקת את העותק שנשמר בטלפון (טלפון משותף: התלמיד הבא לא יראה אותו)
async function wipeLocal() { try { await terminate(db); await clearIndexedDbPersistence(db); } catch (err) { console.warn('clear cache', err); } }
function toast(m) { if (!navigator.onLine && pend && /נשלח|נשמר|נשלחו/.test(m)) m = '📴 ' + m.replace(/[.!]$/, '') + ': נשמר בטלפון, ויישלח לבד כשיחזור האינטרנט'; const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3200); }
async function copy(text) { try { await navigator.clipboard.writeText(text); toast('הועתק'); } catch { toast('לא הצלחתי להעתיק'); } }
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.at ?? 0) - (b.at ?? 0);
const date = t => t ? new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' }) + ' ' + new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '';
const pillCls = sc => sc == null ? 'wait' : sc >= 85 ? 'ok' : sc >= 60 ? 'mid' : 'bad';
const scorePill = u => u.status === 'reviewed' ? `<span class="pill ${pillCls(u.score)}">${Math.round(u.score)}</span>` : u.selfScore != null ? `<span class="pill ${pillCls(u.selfScore)}">${Math.round(u.selfScore)}</span>` : '<span class="pill wait">ממתין לבדיקה</span>';
const kindTag = e => isAuto(e?.type) ? `<span class="kind">${esc(KINDS[e.type].short)}</span>` : '';
const str = v => typeof v === 'string' ? v.trim().slice(0, 1200) : '';
const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
function bars(rows, max) { max = max || Math.max(1, ...rows.map(r => r[1])); return rows.map(([l, v, shown]) => `<div class="brow"><span>${esc(l)}</span><div class="meter"><i style="width:${Math.round(v / max * 100)}%"></i></div><b>${esc(shown ?? v)}</b></div>`).join(''); }
function newCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c; do { c = Array.from({ length: 5 }, () => A[Math.floor(Math.random() * A.length)]).join(''); } while (S.classes.some(x => x.code === c)); return c; }

/* ---------- state ---------- */
let deleting = false, isAdmin = false, myT = null, S = blank(), teacher = false, teacherInfo = null, subsc = [], tab = 'students', ready = false;
let aiState = 'unknown', rulesOld = false, rulesText = '';
function blank() { return { classes: [], users: [], stages: [], exercises: [], subs: [], lessons: [], exams: [], runs: [], lrev: [], keys: {}, notes: {}, notify: null, teachers: [], got: {}, profile: undefined, myClass: null }; }
const find = (k, id) => S[k].find(x => x.id === id);
// קורס שנשלח לפני שנוספו שרטוטים: עמוד שהמורה לא שינה מתעדכן לגרסה החדשה של הקורס
const figless = t => String(t || '').replace(/\[\[fig:\w+\]\]/g, '').replace(/\s+/g, ' ').trim();
const freshPages = l => { const o = !l.base && l.course && ORIG[l.course]; if (o && Array.isArray(l.pages) && l.pages.length === o.pages.length) l.pages = l.pages.map((p, i) => p !== o.pages[i] && figless(p) === figless(o.pages[i]) ? o.pages[i] : p);
  if (o && Array.isArray(l.qs)) l.qs = l.qs.map((q, i) => !q.fig && o.qs[i]?.fig && String(q.prompt || '').trim() === String(o.qs[i].prompt || '').trim() ? { ...q, ...figOf(o.qs[i]) } : q); return l; };
const setLessons = rows => { rows.forEach(freshPages); S.lessons = rows.filter(l => l.kind !== 'exam'); S.exams = rows.filter(l => l.kind === 'exam'); if (!teacher) for (const l of S.lessons) { if (l.base) registerMine({ id: l.course, subject: l.subject, title: l.title, desc: l.desc || '', pages: l.pages || [], qs: [], checks: l.base.checks || [], pr: prDec(l.base), imgs: l.imgs || {} }); if (l.course && l.ov) applyOv(l.course, l.ov); } };
/* ---------- עריכת החומר: שינויים של המורה מעל החומר המקורי ----------
   אצל המורה: keys/co_{id} = { pages:{i}, checks:{i}, qs:{i}, pr:{i} }. אצל התלמיד: נשמר בתוך מסמך הקורס (pages, qs, ov). */
const ORIG = Object.fromEntries(COURSES.map(co => [co.id, JSON.parse(JSON.stringify({ pages: co.pages, checks: co.checks || [], qs: co.qs, pr: PRACTICE[co.id] || [] }))]));
const ovOf = cid => S.keys?.[coKey(cid)] || {};
const nEdits = ov => ['pages', 'checks', 'qs', 'pr'].reduce((a, k) => a + Object.keys(ov[k] || {}).length, 0);
function applyOv(cid, ov) {
  const co = COURSES.find(c => c.id === cid), o = ORIG[cid]; if (!co || !o) return;
  const pick = (k, i, base) => ov[k]?.[i] ?? base;
  co.pages = o.pages.map((p, i) => pick('pages', i, p)); co.qs = o.qs.map((q, i) => pick('qs', i, q));
  co.checks = o.checks.map((c, i) => pick('checks', i, c));
  if (PRACTICE[cid]) o.pr.forEach((q, i) => { PRACTICE[cid][i] = pick('pr', i, q); });
}
const lessonOv = ov => ({ checks: ov.checks || {}, pr: ov.pr || {} });
// החומר של המורה עצמו: קורס שנשמר ב-keys/my_{id} ונכנס לספרייה כמו כל קורס
const clone = x => JSON.parse(JSON.stringify(x ?? null));
// Firestore לא שומר רשימה בתוך רשימה (התשובות השגויות בשאלות חישוב), ולכן התרגול נשמר כטקסט
const prEnc = pr => ({ pr: [], prj: JSON.stringify(pr || []) }), prDec = o => o?.prj ? JSON.parse(o.prj) : (o?.pr || []);
function registerMine(t) {
  t = { ...t, pr: prDec(t) };
  const co = { id: t.id, subject: t.subject || 'החומר שלי', title: t.title, desc: t.desc || '', pages: clone(t.pages) || [], qs: clone(t.qs) || [], checks: clone(t.checks) || [], mine: true, imgs: t.imgs || {}, src: t.src };
  const i = COURSES.findIndex(c => c.id === t.id); if (i >= 0) COURSES[i] = co; else COURSES.push(co);
  ORIG[t.id] = clone({ pages: co.pages, checks: co.checks, qs: co.qs, pr: t.pr || [] });
  if ((t.pr || []).length) PRACTICE[t.id] = clone(t.pr); else delete PRACTICE[t.id];
  Object.assign(IMGS, t.imgs || {});
}
const mineOf = id => S.keys?.['my_' + id] ? { ...S.keys['my_' + id], id } : null;
async function saveMine(t) {
  t = { ...t, pr: prDec(t), at: t.at || Date.now(), upd: Date.now() }; delete t.prj;
  const used = new Set([...(t.pages || []).join('\n').matchAll(/\[\[img:(\w+)\]\]/g)].map(m => m[1])); t.imgs = Object.fromEntries(Object.entries(t.imgs || {}).filter(([k]) => used.has(k)));
  if (JSON.stringify(t).length > 980000) throw new Error('too-big');
  await setDoc(doc(db, 'keys', 'my_' + t.id), { ...t, ...prEnc(t.pr) }); S.keys['my_' + t.id] = t; registerMine(t);
  const co = COURSES.find(c => c.id === t.id), ls = S.lessons.filter(l => l.course === t.id);
  if (!ls.length) return;
  const qs = []; for (const src of co.qs) { const r = await buildQ({ opts: '', code: '', out: '', explain: '', ...src }); if (r?.error) throw new Error(r.error); qs.push(r.q); }
  const batch = writeBatch(db);
  for (const l of ls) { batch.update(doc(db, 'lessons', l.id), { title: co.title, pages: co.pages, qs, base: { checks: co.checks, ...prEnc(PRACTICE[t.id]) }, imgs: t.imgs }); batch.set(doc(db, 'keys', 'ls_' + l.id), { qs: co.qs }); }
  await batch.commit();
}
const classStages = cid => S.stages.filter(s => s.classId === cid).sort(byOrder);
const LEVELS = ['', 'בסיסית', 'בינונית', 'גבוהה'], LVL_CLS = ['', 'ok', 'mid', 'bad'];
const lvlPill = n => n ? `<span class="pill lv${n}">רמה ${LEVELS[n]}</span>` : '';
const stageFor = (g, uid) => !(g.assigned || []).length || g.assigned.includes(uid);
const whoText = (g, cid) => (g.assigned || []).length ? `${g.assigned.length === 1 ? 'תלמיד אחד' : g.assigned.length + ' תלמידים'}: ${g.assigned.map(u => find('users', u)?.name.split(' ')[0]).filter(Boolean).slice(0, 4).join(', ')}${g.assigned.length > 4 ? '…' : ''}` : 'כל הכיתה';
const stageEx = sid => S.exercises.filter(e => e.stageId === sid).sort(byOrder);
const classStudents = (cid, st = 'approved') => S.users.filter(u => u.classId === cid && u.status === st).sort((a, b) => (b.points || 0) - (a.points || 0) || a.name.localeCompare(b.name, 'he'));
const subsOf = f => S.subs.filter(f).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
function bestEarned(uid, eid) { let b = null; for (const u of S.subs) if (u.uid === uid && u.exerciseId === eid && u.status === 'reviewed') b = Math.max(b ?? 0, u.earned ?? 0); return b; }
function bestScore(uid, eid) { let b = null; for (const u of S.subs) if (u.uid === uid && u.exerciseId === eid && u.status === 'reviewed') b = Math.max(b ?? 0, u.score ?? 0); return b; }
const partAvg = subs => PARTS.map(([k, l]) => [l, avg(subs.filter(u => u.status === 'reviewed').map(u => u.parts?.[k]).filter(x => typeof x === 'number'))]);

function listen(q, key, map) {
  subsc.push(onSnapshot(q, snap => {
    const rows = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    if (map) map(rows); else S[key] = rows;
    S.got[key] = true;
    render(); if (teacher) setTimeout(teacherWork, 200);
  }, err => { console.error(key, err); toast('שגיאה בטעינת נתונים: ' + (err.code || err.message)); }));
}
function stopAll() { subsc.forEach(f => f()); subsc = []; S = blank(); }

/* ---------- header ---------- */
function band(crumbs, title, sub, figs, actions, dark, art) {
  const bp = head.parentElement, bg = art ? artBg(art) : '';
  bp.classList.remove('hero'); bp.classList.toggle('dark', !!dark || !!bg); bp.classList.toggle('art', !!bg); bp.style.cssText = bg;
  head.innerHTML = `${crumbs.length ? `<nav class="crumb">${crumbs.map(([h, t]) => `<a href="#${h}">${esc(t)}</a>`).join('<span aria-hidden="true">›</span>')}</nav>` : ''}<h1 tabindex="-1">${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}${figs?.length ? `<div class="figs">${figs.map(([v, l, hot]) => `<div class="fig${hot ? ' hot' : ''}"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>` : ''}${actions ? `<div class="bar-actions">${actions}</div>` : ''}`;
}

/* ---------- logged-out views ---------- */
function vLogin() {
  band([], 'מסלול למידה', 'לומדים לתכנת שלב אחרי שלב: מבינים את השאלה, מתכננים, ורק אז כותבים קוד.');
  return `<div class="auth"><form class="card" data-form="login"><h2>כניסה</h2>
    <label for="l-user">שם משתמש</label><input id="l-user" class="code" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" required>
    <label for="l-pass">סיסמה</label><input id="l-pass" type="password" autocomplete="current-password" required>
    <div class="acts"><button class="btn or wide">כניסה</button></div><div class="status" role="alert"></div>
    <button type="button" class="link" data-act="forgot">שכחתי שם משתמש או סיסמה</button></form>
    <div class="card"><b>תלמיד חדש?</b><p class="mute" style="margin:4px 0 8px">צריך את קוד הכיתה מהמורה.</p><a class="btn ghost wide" href="#signup">הרשמה</a></div>
    ${teacherInfo ? `<div class="card"><b>מורה?</b><p class="mute" style="margin:4px 0 8px">אפשר לפתוח חשבון מורה עם כיתות וחומר משלך. מנהל האפליקציה צריך לאשר.</p><a class="btn ghost wide" href="#tsignup">הרשמה כמורה</a></div>` : ''}
    ${teacherInfo === null ? `<div class="card"><b>המורה עוד לא נרשם.</b><p class="mute" style="margin:4px 0 8px">החשבון הראשון שנפתח כאן הוא חשבון המורה.</p><a class="btn wide" href="#setup">פתיחת חשבון מורה</a></div>` : ''}
    ${installTip()}${themeCard()}</div>`;
}
function vSignup(isTeacher, more) {
  band([['login', 'כניסה']], more ? 'הרשמה כמורה' : isTeacher ? 'פתיחת חשבון מורה' : 'הרשמה', more ? 'מנהל האפליקציה יאשר את החשבון, ואז תוכלו לפתוח כיתות ולהעלות חומר.' : isTeacher ? 'פעם אחת בלבד. החשבון הזה ינהל את כל הכיתות.' : 'נרשמים פעם אחת, והמורה מאשר אתכם לכיתה.');
  return `<div class="auth"><form class="card" data-form="${more ? 'tsignup' : isTeacher ? 'setup' : 'signup'}">
    <label for="s-name">שם מלא</label><input id="s-name" autocomplete="name" maxlength="60" required>
    <label for="s-user">שם משתמש <small>(אותיות באנגלית, מספרים, נקודה)</small></label><input id="s-user" class="code" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" required>
    <label for="s-pass">סיסמה <small>(לפחות 8 תווים, עם אות ומספר)</small></label><input id="s-pass" type="password" autocomplete="new-password" minlength="8" required>
    ${isTeacher ? '' : `<label for="s-code">קוד הכיתה <small>(מהמורה)</small></label><input id="s-code" class="code" autocapitalize="characters" autocorrect="off" spellcheck="false" required>`}
    <label class="consent"><input id="s-ok" type="checkbox" required><span>קראתי ואני מסכים/ה ל<a href="terms.html" target="_blank">תנאי השימוש</a> ול<a href="privacy.html" target="_blank">מדיניות הפרטיות</a></span></label>
    <div class="acts"><button class="btn or wide">${more ? 'שליחת בקשה' : isTeacher ? 'פתיחת חשבון מורה' : 'הרשמה'}</button></div><div class="status" role="alert"></div></form>
    <p class="mute">שמרו את שם המשתמש והסיסמה. ${isTeacher ? '' : 'אם שכחתם, המורה יכול למחוק את החשבון ותירשמו מחדש.'}</p></div>`;
}
function installTip() {
  if (NATIVE || matchMedia('(display-mode: standalone)').matches || navigator.standalone) return '';
  return `<div class="card install"><svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" style="flex:none"><path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" fill="none" stroke="#c2410c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><div><b>להוסיף למסך הבית</b><p class="mute" style="margin:4px 0 0">באייפון: לחצו על כפתור השיתוף ב-Safari ובחרו "הוסף למסך הבית". באנדרואיד: בתפריט של Chrome בחרו "הוספה למסך הבית".</p></div></div>`;
}
function vNotConfigured() {
  band([], 'מסלול למידה', 'האפליקציה עוד לא מחוברת ל-Firebase.');
  return `<div class="card">צריך להדביק את פרטי הפרויקט בקובץ <b dir="ltr">firebase-config.js</b>. ההוראות בקובץ README.md.</div>`;
}

/* ---------- student: join / waiting ---------- */
function vJoin() {
  const p = S.profile;
  band([], 'הצטרפות לכיתה', p?.status === 'rejected' ? 'המורה לא אישר את הבקשה. בדקו את הקוד ונסו שוב.' : 'הכניסו את קוד הכיתה שקיבלתם מהמורה.', null, '<button class="btn ghost" data-act="logout">יציאה</button>');
  return `<div class="auth"><form class="card" data-form="join"><label for="j-code">קוד הכיתה</label><input id="j-code" class="code" autocapitalize="characters" autocorrect="off" spellcheck="false" required><div class="acts"><button class="btn or wide">שליחת בקשה</button></div><div class="status" role="alert"></div></form>
    ${teacherInfo === null && !p ? `<div class="card"><b>זה חשבון המורה?</b><p class="mute" style="margin:4px 0 8px">עוד לא הוגדר מורה באפליקציה. אם פתחת את החשבון הזה בתור מורה, הגדר אותו כאן.</p><label for="t-name">השם שלך</label><input id="t-name" autocomplete="name"><div class="acts"><button class="btn wide" data-act="claimTeacher">הגדר אותי כמורה</button></div><div class="status" id="t-status" role="alert"></div></div>` : ''}</div>${themeCard()}`;
}
function vWaiting() {
  band([], 'ממתין לאישור המורה', `שלום ${S.profile.name}. הבקשה להצטרף ל${S.myClass?.name || 'כיתה'} נשלחה.`, null, '<button class="btn ghost" data-act="logout">יציאה</button>');
  return `<div class="card empty">ברגע שהמורה יאשר, השלבים יופיעו כאן בלי לרענן את הדף.<br><br><button class="btn ghost" data-act="cancelJoin">ביטול הבקשה וקוד אחר</button></div>${installTip()}${themeCard()}`;
}


/* ---------- תגים והכי משתפר ---------- */
// כל תשובה נכונה של התלמיד, עם הזמן שבו נענתה: שאלות סיום, "בדוק את עצמך", תרגול, חזרות והגשות שעברו.
function okTimes(uid) {
  const a = [];
  for (const r of S.runs) if (r.uid === uid) {
    for (const [k, v] of Object.entries(r.res || {})) if (/^[qcx]\d+$/.test(k) && v?.ok) a.push(v.at || r.at || 0);
    for (const x of r.res?.rv || []) if (x.ok) a.push(x.at || 0);
    for (const x of bnAns(r)) if (x.ok) a.push(x.at || 0);
  }
  for (const u of S.subs) if (u.uid === uid && u.status === 'reviewed' && (u.score ?? 0) >= 60) a.push(u.at || 0);
  return a;
}
const sunOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() - d.getDay() * DAY; };
// השבוע מול השבוע שעבר (שבוע מתחיל ביום ראשון)
function improveOf(uid, ts = okTimes(uid)) {
  const ws = sunOf(now()), pw = ws - 7 * DAY; let cur = 0, last = 0;
  for (const t of ts) { if (t >= ws) cur++; else if (t >= pw) last++; }
  return { cur, last, d: cur - last };
}
function bestStreak(days) {
  const ks = [...days].sort(); let best = 0, n = 0, prev = null;
  for (const k of ks) { const t = new Date(k + 'T12:00').getTime();
    let ok = prev != null && Math.round((t - prev) / DAY) === 1;
    if (prev != null && Math.round((t - prev) / DAY) === 2 && new Date(prev + DAY).getDay() === 6) ok = true;
    n = ok ? n + 1 : 1; best = Math.max(best, n); prev = t; }
  return best;
}
// תג "משתפר": בשבוע כלשהו לפחות 5 תשובות נכונות יותר מהשבוע שלפניו
function improvedEver(ts) {
  const w = {}; for (const t of ts) { const k = sunOf(t); w[k] = (w[k] || 0) + 1; }
  return Object.keys(w).some(k => (w[k] || 0) - (w[+k - 7 * DAY] || 0) >= 5 && w[+k - 7 * DAY]);
}
function badgeData(uid) {
  const ts = okTimes(uid), days = activeDays(uid), ls = S.lessons.filter(l => (l.assigned || []).includes(uid));
  const courses = ls.filter(l => l.pages && lessonStatus(l, uid).done).length;
  const prBest = Math.max(0, ...ls.filter(l => PRACTICE[l.course]).map(l => PRACTICE[l.course].filter((_, i) => runOf(l.id, uid)?.res?.['x' + i]?.ok).length));
  const rvs = ls.reduce((a, l) => a + (runOf(l.id, uid)?.res?.rv || []).length, 0);
  const exBest = Math.max(0, ...S.exams.map(x => runOf(x.id, uid)?.res?.sub?.score ?? 0));
  const im = improveOf(uid, ts);
  return { n: ts.length, best: Math.max(bestStreak(days), streakOf(uid, days)), courses, prBest, rvs, exBest, im, impEver: improvedEver(ts) };
}
const BADGES = [
  ['first', '🌱', 'צעד ראשון', 'תשובה נכונה ראשונה', d => [d.n, 1]],
  ['ok50', '⭐', 'חמישים', '50 תשובות נכונות', d => [d.n, 50]],
  ['ok200', '🌟', 'מאתיים', '200 תשובות נכונות', d => [d.n, 200]],
  ['st3', '🔥', 'רצף 3', '3 ימי למידה ברצף', d => [d.best, 3]],
  ['st7', '⚡', 'שבוע ברצף', '7 ימי למידה ברצף', d => [d.best, 7]],
  ['st14', '🚀', 'שבועיים ברצף', '14 ימי למידה ברצף', d => [d.best, 14]],
  ['c1', '📘', 'סיימתי קורס', 'כל שאלות הסיום בקורס נכונות', d => [d.courses, 1]],
  ['c3', '📚', 'שלושה קורסים', 'סיום של 3 קורסים', d => [d.courses, 3]],
  ['pr10', '🎯', 'תרגול מושלם', '10 מתוך 10 בתרגול של קורס', d => [d.prBest, 10]],
  ['rv5', '🧠', 'זיכרון חזק', '5 חזרות מרווחות', d => [d.rvs, 5]],
  ['ex90', '🏆', 'מצטיין במבחן', 'ציון 90 ומעלה במבחן', d => [d.exBest, 90]],
  ['imp', '📈', 'משתפר', 'לפחות 5 תשובות נכונות יותר משבוע קודם', d => [d.impEver ? 5 : Math.max(0, d.im.last ? d.im.d : 0), 5]],
];
function badgesOf(uid) { const d = badgeData(uid); return BADGES.map(([id, e, name, desc, f]) => { const [c, t] = f(d); return { id, e, name, desc, c: Math.min(c, t), t, got: c >= t }; }); }
function badgeGrid(bs) {
  return `<div class="badges">${bs.map(b => `<div class="bdg${b.got ? ' got' : ''}" title="${esc(b.desc)}"><span class="be">${b.e}</span><b>${esc(b.name)}</b><small>${b.got ? esc(b.desc) : `${b.c}/${b.t}`}</small>${b.got ? '' : `<i style="width:${Math.round(b.c / b.t * 100)}%"></i>`}</div>`).join('')}</div>`;
}
function badgesCard(uid) {
  const bs = badgesOf(uid), got = bs.filter(b => b.got);
  // תג חדש: הודעה פעם אחת. בפעם הראשונה רק זוכרים מה כבר יש.
  const key = 'bdg:' + uid, seen = localStorage.getItem(key);
  if (S.got.runs && S.got.lessons) { const ids = got.map(b => b.id).join(','); if (seen == null) localStorage.setItem(key, ids);
    else { const nw = got.filter(b => !seen.split(',').includes(b.id)); if (nw.length) { localStorage.setItem(key, ids); setTimeout(() => { toast(`🏅 תג חדש: ${nw[0].e} ${nw[0].name}!`); navigator.vibrate?.([40, 60, 40]); }, 400); } } }
  return `<section class="sec"><h2>התגים שלי <small class="mute">${got.length}/${bs.length}</small></h2><div class="card">${badgeGrid([...got, ...bs.filter(b => !b.got)])}</div></section>`;
}
function improveCard(uid) {
  const im = improveOf(uid), star = S.myClass?.star, me = star && star.wk === sunOf(now()) && star.uid === uid;
  const ann = star && star.wk === sunOf(now()) ? `<div class="star"><span>📈</span><div><b>הכי משתפר השבוע ב${esc(S.myClass.name)}: ${esc(star.name)}${me ? ' – זה את/ה! 🎉' : ''}</b><small>${star.d > 0 ? `${star.d} תשובות נכונות יותר מהשבוע שעבר` : ''}</small></div></div>` : '';
  if (!im.cur && !im.last) return ann;
  const msg = im.d > 0 ? `+${im.d} יותר מהשבוע שעבר. ממשיכים ככה! 💪` : im.d === 0 ? 'בדיוק כמו בשבוע שעבר. עוד קצת ועוקפים אותו.' : `בשבוע שעבר היו ${im.last}. עוד ${-im.d + 1} תשובות ואת/ה משתפר/ת.`;
  return `${ann}<div class="card imp"><div class="impn"><b>${im.cur}</b><small>תשובות נכונות השבוע</small></div><div class="grow"><b>${im.d > 0 ? '📈 משתפר/ת!' : 'השבוע שלי'}</b><br><small>${msg}</small></div></div>`;
}
// למורה: הכי משתפרים בכיתה (לפחות 3 תשובות נכונות השבוע, ויותר מהשבוע שעבר)
function improvers(cid) {
  return classStudents(cid).map(s => ({ s, ...improveOf(s.id) })).filter(x => x.cur >= 3 && x.d > 0).sort((a, b) => b.d - a.d || b.cur - a.cur);
}
function improversCard(c, withPub = true) {
  const im = improvers(c.id).slice(0, 3); if (!im.length) return '';
  const star = c.star && c.star.wk === sunOf(now()) ? c.star : null;
  return `<div class="card"><h3>📈 הכי משתפרים השבוע${c ? ` · ${esc(c.name)}` : ''}</h3><div class="chips hs">${im.map((x, i) => `<a class="chip" href="#s-${esc(x.s.id)}"><div class="face" style="background:${['#16946a', '#2563eb', '#7c4dff'][i]}">${esc(x.s.name.trim()[0] || '?')}<em>${['🥇', '🥈', '🥉'][i]}</em></div><b>${esc(x.s.name.split(' ')[0])}</b><small>+${x.d} · ${x.cur} השבוע</small></a>`).join('')}</div>
    ${withPub ? (star ? `<p class="mute" style="margin:8px 0 0"><small>פורסם לכיתה: ${esc(star.name)} 🎉</small> <button class="btn ghost sm" data-act="pubStar" data-id="${esc(c.id)}" data-u="">ביטול</button></p>` : `<div class="acts" style="margin-top:8px"><button class="btn or sm" data-act="pubStar" data-id="${esc(c.id)}" data-u="${esc(im[0].s.id)}">🎉 לפרסם לכיתה את ${esc(im[0].s.name.split(' ')[0])}</button></div>`) : ''}</div>`;
}

/* ---------- student: app ---------- */
function myStats() {
  const uid = auth.currentUser.uid, mates = classStudents(S.profile.classId);
  const rank = mates.findIndex(u => u.id === uid) + 1;
  const solved = S.exercises.filter(e => (bestScore(uid, e.id) ?? 0) >= 60).length;
  return { uid, mates, rank, solved };
}
function myPoints() { const p = S.profile; return S.got.runs && S.got.lessons ? (p.points || 0) - (p.cpts || 0) + lessonPtsOf(auth.currentUser.uid) : (p.points || 0); }
function nextLesson(uid) {
  const open = S.lessons.filter(l => !lessonStatus(l, uid).done);
  const started = open.filter(l => runOf(l.id, uid)).sort((a, b) => (runOf(b.id, uid).at || 0) - (runOf(a.id, uid).at || 0));
  return [started[0] || [...open].sort((a, b) => (a.sentAt?.[uid] || a.at || 0) - (b.sentAt?.[uid] || b.at || 0))[0], open];
}
function contCard(uid) {
  const [l, open] = nextLesson(uid); if (!l) return '';
  const r = runOf(l.id, uid), st = lessonStatus(l, uid), np = (l.pages || []).length, nq = (l.qs || []).length, pg = r ? Math.min(np, (r.res?.page ?? 0) + 1) : 0;
  const inQs = np && r && pg >= np && Object.keys(r.res || {}).some(k => /^q\d/.test(k));
  const where = !r ? (np ? `${np} עמודים ו-${nq} שאלות` : 'נושא חדש') : np ? (inQs ? `שאלות הסיום: ${st.ok}/${nq} נכונות` : `עמוד ${pg} מתוך ${np}`) : `${st.ok}/${nq} שאלות נכונות`;
  const pct = Math.round(((np ? pg : r ? 1 : 0) + st.ok) / ((np || 1) + nq) * 100);
  const co = courseOf(l);
  return `<a class="cont${co ? ' art' : ''}" href="#l-${esc(l.id)}"${co ? ` style="${esc(artBg(co))}"` : ''}><small>${r ? 'המשך מאיפה שעצרת' : 'מחכה לך'}${open.length === 2 ? ' · עוד נושא אחד פתוח' : open.length > 2 ? ` · עוד ${open.length - 1} נושאים פתוחים` : ''}</small><b>${esc(l.title)}</b><span>${esc(where)}</span><div class="meter"><i style="width:${pct}%"></i></div><span class="go">${r ? 'המשך' : 'להתחיל'} ←</span></a>`;
}
function vStudentHome() {
  const p = S.profile, { uid, mates, rank, solved } = myStats();
  band([], 'שלום ' + p.name.split(' ')[0], S.myClass?.name || '', [[myPoints(), 'נקודות', 1], [(rank || '–') + '/' + mates.length, 'מקום בכיתה'], [solved, 'תרגולים נפתרו'], ['🔥' + streakOf(uid), 'ימים ברצף']], '<button class="btn ghost sm" data-act="account">⚙️ החשבון</button>' + (S.ses ? ' <button class="btn ghost sm" data-act="boardsSaved">🗂️ הלוחות שלי</button>' : ''), 1, courseOf(nextLesson(uid)[0]));
  const stages = S.stages.filter(s => s.classId === p.classId && stageFor(s, uid)).sort(byOrder);
  const fresh = subsOf(u => u.status === 'reviewed' && Date.now() - (u.reviewedAt || 0) < 4 * 864e5).slice(0, 3);
  const pend = subsOf(u => u.status !== 'reviewed').length;
  let curFound = false;
  const st = stages.map((g, i) => {
    const ex = stageEx(g.id), done = ex.filter(e => (bestScore(uid, e.id) ?? 0) >= 60).length, all = ex.length && done === ex.length;
    const cur = !all && !curFound; if (cur) curFound = true;
    return `<section class="card"><div class="stage"><div class="dot ${all ? 'done' : cur ? 'cur' : ''}">${all ? '✓' : i + 1}</div><div class="grow"><b style="font-size:20px">${esc(g.title)}</b><br><small class="mute">${done}/${ex.length} תרגולים${g.desc ? ' · ' + esc(g.desc) : ''}</small>${ex.length ? `<div class="meter" style="margin-top:8px"><i style="width:${Math.round(done / ex.length * 100)}%"></i></div>` : ''}</div></div>
      ${ex.map(e => { const mine = subsOf(u => u.uid === uid && u.exerciseId === e.id), last = mine[0];
        return `<a class="row" href="#x-${esc(e.id)}"><div class="grow"><b>${esc(e.title)}</b>${kindTag(e)}<br><small>${bestEarned(uid, e.id) ?? 0}/${e.points} נקודות${mine.length ? ` · ${mine.length} ניסיונות` : ''}</small></div>${last ? scorePill(last) : '<span class="pill">לפתור</span>'}</a>`; }).join('')}</section>`;
  }).join('');
  const max = Math.max(1, ...mates.map(x => x.points || 0));
  const myLs = [...S.lessons].sort((a, b) => (lessonStatus(a, uid).done - lessonStatus(b, uid).done) || (b.at ?? 0) - (a.at ?? 0));
  return `${annCard()}${pushAsk()}${dueCard(uid)}${examCard(uid)}${reviewCard(uid)}${contCard(uid)}${homeNext(uid)}${improveCard(uid)}${streakCard(uid)}${myMonthCard(uid)}${myLs.length ? `<section class="sec" id="mycourses"><h2>הקורסים שלי</h2><div class="card">${myLs.map(l => { const x = lessonStatus(l, uid); return `<a class="row" href="#l-${esc(l.id)}">${courseArt(courseOf(l), 'art thumb')}<div class="grow"><b>${esc(l.title)}</b><br><small>${l.pages ? `קורס · ${l.pages.length} עמודים ו-${(l.qs || []).length} שאלות` : `הסבר${(l.qs || []).length ? ` ו-${l.qs.length} שאלות תרגול` : ''}`}</small></div><span class="pill ${x.cls}">${x.txt}</span></a>`; }).join('')}</div></section>` : ''}
    ${myExamsList(uid)}
    ${fresh.length ? `<section class="sec"><h2>משוב חדש</h2><div class="card">${fresh.map(subRowStudent).join('')}</div></section>` : ''}
    ${pend ? `<p class="note">${pend} הגשות ממתינות לבדיקת המורה. הנקודות יתעדכנו אחרי הבדיקה.</p>` : ''}
    ${badgesCard(uid)}
    <section class="sec"><h2>המסלול שלי</h2>${st || '<div class="card empty">המורה עוד לא פתח שלבים. הם יופיעו כאן.</div>'}</section>
    <section class="sec"><h2>הדירוג בכיתה</h2><div class="card">${mates.map((x, i) => `<div class="brow"${x.id === uid ? ' style="font-weight:700"' : ''}><span><span class="rank">${i + 1}</span>${esc(x.name)}</span><div class="meter"><i style="width:${Math.round((x.points || 0) / max * 100)}%"></i></div><b>${x.points || 0}</b></div>`).join('')}</div></section>`;
}
function subRowStudent(u) { const e = find('exercises', u.exerciseId); return `<a class="row" href="#f-${esc(u.id)}"><div class="grow"><b>${esc(e?.title || 'תרגיל')}</b><br><small>${date(u.at)}${u.attempt > 1 ? ` · ניסיון ${u.attempt}` : ''}</small></div>${scorePill(u)}</a>`; }
function vStudentEx(e) {
  const uid = auth.currentUser.uid, mine = subsOf(u => u.uid === uid && u.exerciseId === e.id), st = find('stages', e.stageId);
  band([['home', 'המסלול שלי']], e.title, `${st?.title || ''} · ${e.points} נקודות`, [[bestEarned(uid, e.id) ?? 0, 'הכי טוב שלי', 1], [mine.length, 'ניסיונות']], `<button class="btn or" data-act="solve" data-id="${esc(e.id)}">${mine.length ? 'ניסיון נוסף' : 'לפתור'}</button>`);
  return `<section class="sec"><h2>השאלה${kindTag(e)}</h2><div class="q">${qh(e.question)}</div>${qfig(e)}${isAuto(e.type) ? `<p class="mute">נבדק מיד. ניסיון ראשון: כל הנקודות, שני: 70%, משלישי והלאה: 50%.</p>` : ''}</section>
    <section class="sec"><h2>הניסיונות שלי</h2><div class="card">${mine.map(subRowStudent).join('') || '<div class="empty">עוד לא הגשת. קודם מבינים את השאלה, אחר כך מתכננים, ורק בסוף כותבים קוד.</div>'}</div></section>${mine.length ? backBtn() : ''}`;
}
function answerHtml(u, e) {
  const a = u.answer;
  if (u.type === 'choice') return `<div class="q">${esc(e?.items?.[a] ?? a)}</div>`;
  if (u.type === 'output') return `${e?.code ? `<pre class="code">${esc(e.code)}</pre>` : ''}<b>הפלט שכתבת:</b><pre class="code">${esc(a || '(ריק)')}</pre>`;
  if (u.type === 'order') return `<pre class="code">${esc((a || []).join('\n'))}</pre>`;
  if (u.type === 'blank') return `<pre class="code">${(e?.items || []).map((seg, i) => esc(seg) + (i < (e.items.length - 1) ? `<mark>${esc(a?.[i] || '___')}</mark>` : '')).join('')}</pre>`;
  if (u.type === 'bug') return `<pre class="code">${(e?.items || []).map((l, i) => i === Number(a) ? `<mark>${esc(l)}</mark>` : esc(l)).join('\n')}</pre><small class="mute">השורה המסומנת היא השורה שבחרת.</small>`;
  return '';
}
function aiFeedbackHtml() { return ''; }
function aiUseHtml(u) {
  const n = S.notes[u.id]; const sig = [u.secs != null ? `זמן עבודה: ${Math.max(1, Math.round(u.secs / 60))} דק'` : '', u.pasted != null ? `הודבקו ${u.pasted} תווים` : '', u.typed != null ? `הוקלדו ${u.typed} תווים` : ''].filter(Boolean).join(' · ');
  return sig ? `<p class="mute" style="margin:0 0 16px">${sig}</p>` : '';
  const lv = n.aiUse.level || 'נמוך', cls = lv === 'גבוה' ? 'warn high' : lv === 'בינוני' ? 'warn' : 'note';
  return `<div class="${cls}" style="margin-bottom:16px"><b>חשד לשימוש ב-AI: ${esc(lv)}</b>${(n.aiUse.reasons || []).length ? `<ul style="margin:8px 0;padding-inline-start:24px">${n.aiUse.reasons.slice(0, 4).map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}${sig ? `<small class="mute">${sig}</small><br>` : ''}<small class="mute">זו הערכה של ה-AI, לא הוכחה. כדאי לבקש מהתלמיד להסביר את הקוד.</small></div>`;
}
function vFeedback(u, forTeacher) {
  const e = find('exercises', u.exerciseId), stu = find('users', u.uid);
  if (isAuto(u.type)) {
    const sc = u.status === 'reviewed' ? u.score : u.selfScore;
    band(forTeacher ? [['home', 'ראשי'], ['c-' + u.classId, find('classes', u.classId)?.name || 'כיתה']] : [['home', 'המסלול שלי'], ['x-' + u.exerciseId, e?.title || 'תרגיל']],
      forTeacher ? `${stu?.name || 'תלמיד'} · ${e?.title || ''}` : sc >= 100 ? 'נכון!' : sc > 0 ? 'חלק נכון' : 'עוד לא',
      `${KINDS[u.type].name} · ${date(u.at)}${u.attempt > 1 ? ` · ניסיון ${u.attempt}` : ''}`,
      [[sc ?? '–', 'ציון', 1], u.status === 'reviewed' ? [`${u.earned ?? 0}/${u.points ?? e?.points ?? 0}`, 'נקודות'] : ['…', 'נקודות']],
      !forTeacher && e ? `<button class="btn or" data-act="solve" data-id="${esc(e.id)}">ניסיון נוסף</button>` : '', !forTeacher);
    return `<section class="sec"><h2>השאלה</h2><div class="q">${qh(e?.question || '')}</div></section><section class="sec"><h2>${forTeacher ? 'התשובה של התלמיד' : 'התשובה שלך'}</h2>${answerHtml(u, e)}</section>
      ${u.errors?.length ? `<section class="sec"><h2>נושא לחזרה</h2><div class="chips">${u.errors.map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div>${!forTeacher && TIPS[u.errors[0]] ? `<div class="note" style="margin-top:8px">${esc(TIPS[u.errors[0]])}</div>` : ''}</section>` : ''}
      ${u.status !== 'reviewed' ? '<p class="mute">נבדק אוטומטית. הנקודות יתעדכנו בקרוב.</p>' : ''}
      ${forTeacher ? `<div class="acts"><button class="btn danger" data-act="delSub" data-id="${esc(u.id)}">מחיקת ההגשה</button></div>` : ''}`;
  }
  const crumbs = forTeacher ? [['home', 'ראשי'], ['c-' + u.classId, find('classes', u.classId)?.name || 'כיתה']] : [['home', 'המסלול שלי'], ['x-' + u.exerciseId, e?.title || 'תרגיל']];
  band(crumbs, forTeacher ? `${stu?.name || 'תלמיד'} · ${e?.title || ''}` : (u.status === 'reviewed' ? (u.score >= 85 ? 'מצוין!' : u.score >= 60 ? 'כמעט שם!' : 'עוד קצת עבודה') : 'ההגשה נשלחה'),
    `${e?.title || ''} · ${date(u.at)}${u.attempt > 1 ? ` · ניסיון ${u.attempt}` : ''}`,
    u.status === 'reviewed' ? [[Math.round(u.score), 'ציון', 1], [`${u.earned ?? 0}/${u.points ?? e?.points ?? 0}`, 'נקודות']] : null,
    forTeacher ? `<button class="btn or" data-act="review" data-id="${esc(u.id)}">${u.status === 'reviewed' ? 'עריכת המשוב' : 'בדיקה ומשוב'}</button>` : (e ? `<button class="btn or" data-act="solve" data-id="${esc(e.id)}">ניסיון נוסף</button>` : ''), !forTeacher);
  return `${forTeacher ? aiUseHtml(u) : ''}${forTeacher || u.status !== 'reviewed' ? aiFeedbackHtml(u, !forTeacher) : ''}
    ${u.status !== 'reviewed' && !forTeacher ? '<div class="note" style="margin-bottom:16px">המורה עוד לא בדק. הציון והמשוב של המורה יופיעו כאן.</div>' : ''}
    ${u.summary ? `<div class="note" style="margin-bottom:16px"><b>${esc(u.summary)}</b></div>` : ''}
    ${PARTS.map(([k, l]) => `<section class="card fb"><h3>${l}${u.status === 'reviewed' && u.parts?.[k] != null ? `<span class="pill ${pillCls(u.parts[k])}">${u.parts[k]}</span>` : ''}</h3>${k === 'code' ? `<pre class="code">${esc(u[k] || '(ריק)')}</pre>` : `<div class="q">${esc(u[k] || '(ריק)')}</div>`}${u.feedback?.[k] ? `<p style="margin:8px 0 0">${esc(u.feedback[k])}</p>` : ''}</section>`).join('')}
    ${u.errors?.length ? `<section class="sec"><h2>סוג הטעות</h2><div class="chips">${u.errors.map(t => `<span class="pill errp" style="background:#fde8e6;color:#9b1c14">${esc(t)}</span>`).join('')}</div></section>` : ''}
    ${u.hint ? `<section class="sec"><h2>רמז להמשך</h2><div class="note">${esc(u.hint)}</div></section>` : ''}
    ${u.status === 'reviewed' && u.solution ? `<section class="sec"><h2>✅ הפתרון הנכון</h2><pre class="code" dir="ltr">${esc(u.solution)}</pre></section>` : ''}
    ${!forTeacher && u.status === 'reviewed' ? aiFeedbackHtml(u, false) : ''}
    ${forTeacher ? `<div class="acts"><button class="btn danger" data-act="delSub" data-id="${esc(u.id)}">מחיקת ההגשה</button></div>` : ''}`;
}

/* ---------- teacher views ---------- */
function helpList() {
  if (!(S.got.runs && S.got.lessons && S.got.subs)) return null;
  const out = [];
  for (const s of S.users.filter(u => u.status === 'approved')) {
    const rs = [], cls = find('classes', s.classId);
    for (const l of S.lessons.filter(l => (l.assigned || []).includes(s.id))) {
      const r = runOf(l.id, s.id); if (lessonStatus(l, s.id).done) continue;
      if (!r) { const d = daysAgo(l.sentAt?.[s.id] || l.at); if (d >= 3) rs.push([d, `לא פתח את "${l.title}" (נשלח לפני ${d} ימים)`]); continue; }
      (l.qs || []).forEach((q, i) => { const x = r.res?.['q' + i]; if (x && !x.ok && !x.pending && x.tries >= 3) rs.push([x.tries + 2, `ניסה ${x.tries} פעמים את שאלה ${i + 1} ב"${l.title}" ועוד לא הצליח`]); });
      const d = daysAgo(r.at), np = (l.pages || []).length, pg = r.res?.page ?? 0;
      if (d >= 2) rs.push([d, `תקוע ${np && pg < np - 1 ? `בעמוד ${pg + 1} מתוך ${np}` : 'בשאלות'} של "${l.title}" כבר ${d} ימים`]);
    }
    const acts = [...S.runs.filter(r => r.uid === s.id).map(r => r.at), ...S.subs.filter(u => u.uid === s.id).map(u => u.at)].filter(Boolean), last = acts.length ? Math.max(...acts) : 0;
    const hasWork = S.exercises.some(e => e.classId === s.classId && e.open && (bestScore(s.id, e.id) ?? 0) < 60), dl = daysAgo(last || s.approvedAt || s.at);
    if (hasWork && dl >= 7 && !rs.length) rs.push([dl, last ? `לא היה פעיל ${dl} ימים` : `עוד לא התחיל לעבוד (אושר לפני ${dl} ימים)`]);
    if (rs.length) out.push({ s, cls, score: rs.reduce((a, x) => a + x[0], 0), rs: rs.sort((a, b) => b[0] - a[0]) });
  }
  return out.sort((a, b) => b.score - a.score);
}
const helpRow = h => `<a class="row" href="#s-${esc(h.s.id)}"><div class="grow"><b>${esc(h.s.name)}</b> <small class="mute">${esc(h.cls?.name || '')}</small>${h.rs.slice(0, 3).map(x => `<br><small>• ${esc(x[1])}</small>`).join('')}</div><span class="pill ${h.score >= 7 ? 'bad' : 'mid'}">${h.score >= 7 ? 'דחוף' : 'לבדוק'}</span></a>`;
// ---------- דף המורה: עיצוב צבעוני עם איורים ----------
const weekStart = () => { const d = new Date(now()); d.setHours(0, 0, 0, 0); return d.getTime() - d.getDay() * DAY; };
function classArt(c) {
  const l = classLessons(c.id).find(x => x.course); if (l) return courseOf(l);
  const t = (c.topic || '') + ' ' + c.name; return COURSES.find(x => x.id === (/חשמל/.test(t) ? 'e-power' : /אלקטרוניקה|תקבילית/.test(t) ? 'a-opamp' : 'for'));
}
function classWeek(c) {
  const ws = weekStart(), ids = new Set(classStudents(c.id).map(s => s.id)); let n = 0; const act = new Set();
  for (const r of S.runs) if (ids.has(r.uid)) { for (const [k, v] of Object.entries(r.res || {})) if (/^[qx]\d+$/.test(k) && (v?.at || 0) >= ws) { n++; act.add(r.uid); } for (const x of r.res?.rv || []) if (x.at >= ws) { n += 2; act.add(r.uid); } for (const x of bnAns(r)) if (x.at >= ws) { n++; act.add(r.uid); } }
  for (const u of S.subs) if (ids.has(u.uid) && (u.at || 0) >= ws) { n++; act.add(u.uid); }
  return { n, active: act.size, all: ids.size };
}
const greet = () => { const h = new Date().getHours(); return h < 5 ? 'לילה טוב' : h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : h < 21 ? 'ערב טוב' : 'לילה טוב'; };
const heroBand = (title, sub, pills, art) => { band([], title, sub, pills, '', 1, art); head.parentElement.classList.add('hero'); };
const FACE = ['#d9423a', '#e5a400', '#7c4dff', '#16946a', '#2563eb', '#c2410c'];
function helpChip(h) {
  const t = h.rs[0][1], [e, w] = /ניסה/.test(t) ? ['🔁', 'טועה שוב'] : /תקוע/.test(t) ? ['🧱', 'תקוע'] : /לא פתח/.test(t) ? ['💤', 'לא פתח'] : ['💤', 'לא פעיל'];
  return `<a class="chip" href="#s-${esc(h.s.id)}"><div class="face" style="background:${h.score >= 7 ? '#d9423a' : '#e5a400'}">${esc(h.s.name.trim()[0] || '?')}<em>${e}</em></div><b>${esc(h.s.name.split(' ')[0])}</b><small>${w}</small></a>`;
}
function classTile(c) {
  const rev = S.subs.filter(u => u.classId === c.id && u.status !== 'reviewed').length, pend = classStudents(c.id, 'pending').length, w = classWeek(c), co = classArt(c);
  return `<a class="tile" href="#c-${esc(c.id)}" style="${esc(artBg(co))}">${rev || pend ? `<span class="badge">${pend ? `${pend} בקשות` : `${rev} לבדיקה`}</span>` : ''}<div class="tx"><b>${esc(c.name)}</b>${esc(c.topic || co?.subject || '')} · ${w.all} תלמידים<br><small>השבוע למדו ${w.active}/${w.all}</small></div></a>`;
}
function goalCard(c) {
  const w = classWeek(c), g = c.goal, d = 6 - new Date(now()).getDay();
  if (!g) return '';
  const p = Math.min(100, Math.round(w.n / g * 100));
  return `<div class="card goalc" data-act="setGoal" data-id="${esc(c.id)}" role="button" tabindex="0"><h3>🎯 יעד שבועי של ${esc(c.name)}${p >= 100 ? ' · הושג! 🎉' : ''}</h3><small>${w.n} מתוך ${g} שאלות נפתרו השבוע</small><div class="goal"><i style="width:${p}%"></i></div><small class="mute">${d ? `עוד ${d} ימים` : 'היום אחרון בשבוע'}</small></div>`;
}
function vTeacherHome() {
  const pend = S.users.filter(u => u.status === 'pending'), toReview = subsOf(u => u.status !== 'reviewed'), nAns = pendingAnswers().length, h = helpList(), cls = [...S.classes].sort(byOrder);
  heroBand(`${greet()}, ${((isAdmin ? teacherInfo?.name : myT?.name) || 'המורה').split(' ')[0]}`, new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }),
    [[toReview.length + nAns, 'לבדיקה', toReview.length + nAns > 0], [pend.length, 'ממתינים', pend.length > 0], [h ? h.length : '…', 'צריכים עזרה']], cls[0] ? classArt(cls[0]) : COURSES.find(x => x.id === 'a-opamp'));
  const alerts = [rulesOld ? '<b>צריך לעדכן את חוקי האבטחה ב-Firebase</b> כדי שהבדיקה האוטומטית, הבדיקה שלך וההתראות יעבדו.' : '', !S.notify && pushState() !== 'on' ? 'רוצה לקבל התראה בטלפון כשתלמיד מגיש?' : ''].filter(Boolean);
  return `<div class="tbody">${alerts.length ? `<div class="warn">${alerts.map(a => `<p style="margin:0 0 8px">${a}</p>`).join('')}<button class="btn sm" data-act="settings">להגדרה</button></div>` : ''}${teachersCard()}${helpReqCard()}${reqsCard()}
    ${pend.length ? `<div class="card"><h3>🙋 בקשות הצטרפות</h3>${pend.map(reqRow).join('')}</div>` : ''}
    ${h == null ? '' : `<div class="card"><h3>🆘 מי צריך עזרה</h3>${h.length ? `<div class="chips hs">${h.map(helpChip).join('')}</div><details class="more"><summary>פירוט</summary>${h.slice(0, 12).map(helpRow).join('')}</details>` : '<p class="mute" style="margin:0">אין כרגע תלמיד תקוע. כולם מתקדמים 👍</p>'}</div>`}
    ${weekCard()}
    ${cls.map(goalCard).join('')}
    ${cls.map(c => improversCard(c)).join('')}
    ${answersCard()}
    ${toReview.length ? `<div class="card"><h3>📝 הגשות שממתינות לך</h3>${toReview.slice(0, 5).map(subRowTeacher).join('')}${toReview.length > 5 ? `<p class="mute" style="margin:8px 0 0"><small>ועוד ${toReview.length - 5}. בכל כיתה בלשונית "משובים".</small></p>` : ''}</div>` : ''}
    <h3 class="tsec">הכיתות שלי</h3>${cls.map(classTile).join('') || '<div class="card empty">אין עדיין כיתות. צור כיתה, ותקבל קוד שאותו שולחים לתלמידים.</div>'}
    <div class="acts"><button class="btn or" data-act="classForm">כיתה חדשה</button>${cls.length && !cls.some(c => c.goal) ? `<button class="btn ghost" data-act="setGoal" data-id="${esc(cls[0].id)}">🎯 יעד שבועי לכיתה</button>` : ''}<button class="btn ghost" data-act="settings">⚙️ הגדרות</button><button class="btn ghost" data-act="logout">יציאה</button></div></div>`;
}
function vTClasses() {
  const cls = [...S.classes].sort(byOrder);
  heroBand('הכיתות שלי', `${cls.length} כיתות · ${S.users.filter(u => u.status === 'approved').length} תלמידים`, null, cls[0] ? classArt(cls[0]) : null);
  return `<div class="tbody">${cls.map(c => classTile(c) + goalCard(c) + improversCard(c)).join('') || '<div class="card empty">אין עדיין כיתות.</div>'}<div class="acts"><button class="btn or" data-act="classForm">כיתה חדשה</button>${cls.length ? `<button class="btn ghost" data-act="setGoal" data-id="${esc(cls[0].id)}">🎯 יעד שבועי</button>` : ''}</div></div>`;
}
function vTLibrary() {
  heroBand('ספריית הקורסים', `${COURSES.length} קורסים מוכנים, עם תרגול ומבחנים`, null, COURSES.find(x => x.id === 'e-ohm'));
  const subs = [...new Set(COURSES.map(co => co.subject || 'C#'))];
  return `<div class="tbody"><div class="card upc"><div class="grow"><b>📤 החומר שלך</b><br><small class="mute">מעלים PDF, Word או PowerPoint, והוא הופך לקורס. AI יכול לסדר אותו ולהוסיף שאלות ותרגול.</small></div><button class="btn or sm" data-act="upForm">העלאת קובץ</button></div>${subs.map(sb => `<div class="subjban">${subjectBanner(sb, COURSES)}<h3>${esc(sb === 'C#' ? 'תכנות ב-C#' : sb)}</h3><small>${COURSES.filter(co => (co.subject || 'C#') === sb).length} קורסים</small></div><div class="card">${COURSES.filter(co => (co.subject || 'C#') === sb).map(co => {
    const sent = S.lessons.filter(l => l.course === co.id), n = sent.reduce((a, l) => a + (l.assigned || []).length, 0);
    return `<div class="row">${courseArt(co, 'art thumb')}<div class="grow"><b>${esc(co.title)}</b>${co.mine ? ' <span class="pill mine">שלך</span>' : ''}<br><small>${esc(co.desc)} · ${co.pages.length} עמודים${PRACTICE[co.id] ? ` · ${PRACTICE[co.id].length} שאלות תרגול` : ''}${n ? ` · אצל ${n} תלמידים` : ''}${nEdits(ovOf(co.id)) ? ` · <b>✏️ ${nEdits(ovOf(co.id))} שינויים שלך</b>` : ''}</small></div><div class="btns2"><a class="btn ghost sm" href="#m-${esc(co.id)}">החומר</a><button class="btn ${n ? 'ghost' : 'or'} sm" data-act="libSend" data-co="${esc(co.id)}">שליחה</button></div></div>`; }).join('')}</div>`).join('')}</div>`;
}

/* ---------- המורה: כל החומר של קורס, עם עריכה ---------- */
const KQ = { choice: 'אמריקאית', output: 'מה יודפס', code: 'כתיבת קוד', blank: 'השלמה', num: 'חישוב', text: 'תשובה פתוחה' }, KP = { ch: 'אמריקאית', num: 'חישוב', out: 'מה יודפס' };
const edMark = (ov, k, i, it) => (ov[k]?.[i] != null ? ' <span class="pill edp">✏️ נערך</span>' : '') + (it?.ai ? ' <span class="pill aip">⚠️ ה-AI פתר, כדאי לבדוק</span>' : '');
const edBtns = (cid, k, i, ov) => `<div class="acts" style="margin:8px 0 0"><button class="btn ghost sm" data-act="matEdit" data-id="${esc(cid)}" data-k="${k}" data-i="${i}">✏️ עריכה</button>${mineOf(cid) ? `<button class="btn ghost sm" data-act="matDel" data-id="${esc(cid)}" data-k="${k}" data-i="${i}">🗑️ מחיקה</button>` : ''}${ov[k]?.[i] != null ? `<button class="btn ghost sm" data-act="matReset" data-id="${esc(cid)}" data-k="${k}" data-i="${i}">חזרה למקור</button>` : ''}</div>`;
const optList = (opts, a) => `<ol class="mopts">${opts.map((o, j) => `<li class="${j === a ? 'ok' : ''}">${md(o).replace(/^<p>|<\/p>$/g, '')}${j === a ? ' ✓' : ''}</li>`).join('')}</ol>`;
function vTMaterial(co) {
  const ov = ovOf(co.id), pr = PRACTICE[co.id] || [], sent = S.lessons.filter(l => l.course === co.id), n = nEdits(ov);
  band([['k-lib', 'ספרייה']], co.title, `${co.pages.length} עמודים · ${co.qs.length} שאלות סיום${pr.length ? ` · ${pr.length} שאלות תרגול` : ''}`, null, '', 1, co);
  const pages = co.pages.map((pg, i) => { const ck = co.checks?.[i];
    return `<details class="card mat"><summary><b>עמוד ${i + 1}: ${esc((pg.match(/^##\s+(.*)/m) || [])[1] || '')}</b>${edMark(ov, 'pages', i)}${edMark(ov, 'checks', i)}</summary><div class="lesson">${md(pg)}</div>${edBtns(co.id, 'pages', i, ov)}
      ${!ck && co.mine ? `<div class="acts"><button class="btn ghost sm" data-act="matEdit" data-id="${esc(co.id)}" data-k="checks" data-i="${i}" data-t="new">+ בדיקה עצמית לעמוד</button></div>` : ''}${ck ? `<div class="mq"><b>בדיקה עצמית:</b> ${md(ck.q).replace(/^<p>|<\/p>$/g, '')}${optList(ck.opts, ck.a)}<small class="mute">הסבר: ${esc(unmd(ck.why))}</small>${edBtns(co.id, 'checks', i, ov)}</div>` : ''}</details>`; }).join('');
  const qs = co.qs.map((q, i) => `<div class="mq"><b>${i + 1}.</b> <span class="kind">${KQ[q.type] || q.type}</span>${edMark(ov, 'qs', i, q)}<div>${md(q.prompt)}</div>${qfig(q)}${q.code ? (q.type === 'text' ? `<small>תשובה לדוגמה: ${esc(q.code)}</small>` : `<pre class="code">${esc(q.code)}</pre>`) : ''}
      ${q.type === 'choice' ? optList(q.opts.split('\n').map(o => o.replace(/^\*/, '')), q.opts.split('\n').findIndex(o => o.startsWith('*'))) : ''}${q.type === 'output' ? `<small>הפלט הנכון:</small><pre class="code">${esc(q.out)}</pre>` : ''}${q.type === 'num' ? `<p><b>תשובה: ${esc(q.num)} ${esc(q.unit || '')}</b></p>` : ''}
      ${q.explain ? `<small class="mute">הסבר: ${esc(unmd(q.explain))}</small>` : ''}${edBtns(co.id, 'qs', i, ov)}</div>`).join('');
  const prs = pr.map((q, i) => `<div class="mq"><b>${i + 1}.</b> <span class="kind">${KP[q.k] || q.k}</span> <span class="pill lv${q.lvl}">${LEVELS[q.lvl]}</span>${edMark(ov, 'pr', i, q)}${q.vs?.length ? ` <small class="mute">· ${q.vs.length} גרסאות עם מספרים אחרים</small>` : ''}<div>${md(q.q)}</div>${qfig(q)}${q.code ? `<pre class="code">${esc(q.code)}</pre>` : ''}
      ${q.k === 'ch' ? optList(q.opts, q.a) : `<p><b>תשובה:</b> ${q.k === 'out' ? `<pre class="code">${esc(q.a)}</pre>` : esc(q.a) + ' ' + esc(q.unit || '')}</p>`}${q.sol ? `<small class="mute">פתרון: ${esc(unmd(q.sol))}</small>` : ''}${edBtns(co.id, 'pr', i, ov)}</div>`).join('');
  const add = (k, opts) => co.mine ? `<div class="acts">${opts.map(([t, l]) => `<button class="btn ghost sm" data-act="matEdit" data-id="${esc(co.id)}" data-k="${k}" data-i="${k === 'pages' ? co.pages.length : k === 'qs' ? co.qs.length : pr.length}" data-t="${t}">+ ${l}</button>`).join('')}</div>` : '';
  const top = co.mine
    ? `<div class="card"><p style="margin:0"><b>זה החומר שלך.</b> ${co.src?.name ? `נוצר מהקובץ <bdi>${esc(co.src.name)}</bdi>${co.src.mode === 'ai' ? ' וסודר עם AI' : ', כמו שהעלית'}. ` : ''}אפשר לערוך, להוסיף ולמחוק כל דבר.</p>
      <p class="mute" style="margin:8px 0 0">${sent.length ? `השינויים מגיעים גם ל-${sent.reduce((a, l) => a + (l.assigned || []).length, 0)} התלמידים שכבר קיבלו את הקורס.` : 'הקורס עוד לא נשלח לתלמידים.'}</p>
      <div class="acts"><button class="btn or sm" data-act="libSend" data-co="${esc(co.id)}">שליחה לתלמידים</button><button class="btn sm" data-act="mineAI" data-id="${esc(co.id)}">✨ לשפר עם AI</button><button class="btn ghost sm" data-act="exFile" data-id="${esc(co.id)}" data-to="course">📄 תרגילים מקובץ</button><button class="btn ghost sm" data-act="mineInfo" data-id="${esc(co.id)}">שם ונושא</button><button class="btn danger sm" data-act="mineDel" data-id="${esc(co.id)}">מחיקת הקורס</button></div></div>`
    : `<div class="card"><p style="margin:0">כאן כל החומר של הקורס, כולל התשובות. אפשר לערוך כל עמוד, שאלה ותרגול. השינוי נשמר מעל החומר המקורי, ותמיד אפשר לחזור למקור.</p>
      <p class="mute" style="margin:8px 0 0">${sent.length ? `השינויים יגיעו גם לתלמידים שכבר קיבלו את הקורס (${sent.reduce((a, l) => a + (l.assigned || []).length, 0)} תלמידים).` : 'הקורס עוד לא נשלח. מי שיקבל אותו יראה את הגרסה הערוכה.'}</p>
      <div class="acts"><button class="btn or sm" data-act="libSend" data-co="${esc(co.id)}">שליחה לתלמידים</button>${n ? `<button class="btn danger sm" data-act="matResetAll" data-id="${esc(co.id)}">ביטול כל ${n} השינויים</button>` : ''}</div><div class="acts"><button class="btn sm" data-act="copyCourse" data-id="${esc(co.id)}">📋 עותק שלי לעריכה מלאה</button></div><p class="mute" style="margin:4px 0 0"><small>בעותק אפשר גם להוסיף ולמחוק עמודים, שאלות ותרגולים. הוא יופיע בספרייה עם הסימון "שלך".</small></p></div>`;
  return `<div class="tbody">${top}
    <section class="sec"><h2>עמודי ההסבר</h2>${pages || '<div class="card empty">אין עדיין עמודים.</div>'}${add('pages', [['page', 'עמוד']])}</section>
    <section class="sec"><h2>שאלות הסיום</h2><div class="card">${qs || '<div class="empty">אין שאלות סיום.</div>'}</div>${add('qs', [['choice', 'אמריקאית'], ['num', 'חישוב'], ['text', 'תשובה במילים']])}</section>
    ${prs || co.mine ? `<section class="sec"><h2>תרגול</h2><div class="card">${prs || '<div class="empty">אין שאלות תרגול.</div>'}</div>${add('pr', [['ch', 'אמריקאית'], ['num', 'חישוב']])}</section>` : ''}</div>`;
}
const newQ = t => ({ type: t || 'choice', prompt: '', opts: '', explain: '', ...(t === 'num' ? { num: '', unit: '' } : t === 'text' ? { code: '' } : {}) });
const newP = t => ({ lvl: 1, k: t || 'ch', q: '', opts: [], a: t === 'num' ? '' : -1, unit: '', sol: '' });
const SUBJ = () => [...new Set(COURSES.map(c => c.subject || 'C#'))];
const subjPick = cur => `<label for="u-sub">נושא <small>(באיזה חלק של הספרייה)</small></label><select id="u-sub">${[...new Set([...SUBJ(), 'החומר שלי'])].map(x => `<option${x === (cur || 'החומר שלי') ? ' selected' : ''}>${esc(x)}</option>`).join('')}<option value="+">נושא חדש…</option></select><input id="u-sub2" placeholder="שם הנושא החדש" hidden>`;
const pickedSubj = () => val('u-sub') === '+' ? val('u-sub2') : val('u-sub');
document.addEventListener('change', e => { if (e.target.id === 'u-sub') { const x = document.getElementById('u-sub2'); if (x) x.hidden = e.target.value !== '+'; } });
const rid7 = () => Math.random().toString(36).slice(2, 9);
let UP = null; // הקובץ שהמורה העלה, אחרי קריאה
const upText = d => d.pages.map((p, i) => `--- ${d.kind === 'pptx' ? 'שקף' : 'עמוד'} ${i + 1} ---\n${p.text}${p.notes ? `\n(הערות המרצה: ${p.notes})` : ''}`).join('\n\n');
const aiMsg = e => ({ off: 'ה-AI לא מופעל בפרויקט עדיין.', busy: 'ה-AI עמוס כרגע. נסו שוב בעוד דקה.' }[aiOffReason(e)] || 'ה-AI לא הצליח. נסו שוב.');
// PDF סרוק (בלי טקסט): שולחים את הקובץ עצמו ל-AI
async function askWithFile(prompt, text, file) {
  const words = text.replace(/---[^\n]*---/g, '').split(/\s+/).filter(Boolean).length;
  if (file && /\.pdf$/i.test(file.name) && words < 40) { if (file.size > 15e6) throw new Error('pdf-big'); return askJSON([{ text: prompt }, { inlineData: { mimeType: 'application/pdf', data: await fileB64(file) } }]); }
  return askJSON(prompt);
}
// מה שה-AI החזיר → קורס תקין
async function normCourse(r) {
  const pages = [], checks = [];
  for (const p of (r?.pages || []).slice(0, 12)) { const t = String(p?.md || '').trim(); if (!t) continue; pages.push(t); const c = p.check, o = (c?.opts || []).map(String).filter(Boolean);
    checks.push(c?.q && o.length >= 2 && Number.isInteger(+c.a) && +c.a >= 0 && +c.a < o.length ? { q: String(c.q), opts: o, a: +c.a, why: String(c.why || '') } : null); }
  const qs = [];
  for (const q of (r?.questions || []).slice(0, 8)) { const x = { type: ['choice', 'num', 'text'].includes(q?.type) ? q.type : 'text', prompt: String(q?.prompt || '').trim(), opts: String(q?.opts || ''), explain: String(q?.explain || ''), ...(q?.type === 'num' ? { num: parseNum(q.num), unit: String(q.unit || '') } : {}) }; if (x.type === 'text') x.code = x.explain || 'תשובה נכונה ומנומקת';
    if (!x.prompt) continue; const b = await buildQ({ code: '', out: '', ...x }); if (!b?.error) qs.push(x); }
  const pr = [];
  for (const q of (r?.practice || []).slice(0, 15)) { const k = q?.k === 'num' ? 'num' : 'ch', lvl = [1, 2, 3].includes(+q?.lvl) ? +q.lvl : 2, t = String(q?.q || '').trim(); if (!t) continue;
    if (k === 'ch') { const o = (q.opts || []).map(String).filter(Boolean); if (o.length < 2 || !(+q.a >= 0 && +q.a < o.length)) continue; pr.push({ lvl, k, q: t, opts: o, a: +q.a, sol: String(q.sol || ''), miss: {} }); }
    else { const a = parseNum(q.a); if (!isFinite(a)) continue; pr.push({ lvl, k, q: t, a, unit: String(q.unit || ''), sol: String(q.sol || ''), tol: 0.03, miss: [] }); } }
  pr.sort((a, b) => a.lvl - b.lvl);
  return { title: String(r?.title || '').trim(), desc: String(r?.desc || '').trim(), pages, checks, qs, pr };
}
// מה שה-AI הוציא מקובץ תרגילים → רשימה תקינה
function normExercises(r) {
  return (r?.exercises || []).slice(0, 40).map(x => ({ type: ['choice', 'num', 'output', 'open'].includes(x?.type) ? x.type : 'open', title: String(x?.title || '').trim(), prompt: String(x?.prompt || '').trim(), opts: String(x?.opts || ''), num: parseNum(x?.num), unit: String(x?.unit || ''), code: String(x?.code || ''), out: String(x?.out || ''), solution: String(x?.solution || x?.explain || ''), explain: String(x?.explain || x?.solution || ''), lvl: [1, 2, 3].includes(+x?.lvl) ? +x.lvl : 2, checked: x?.checked !== false }))
    .filter(x => x.prompt && (x.type !== 'choice' || /^\*/m.test(x.opts)) && (x.type !== 'num' || isFinite(x.num)) && (x.type !== 'output' || (x.code && x.out)));
}
const linesOf = (opts, a) => opts.map((o, j) => (j === a ? '*' : '') + o).join('\n');
const parseOpts = t => { const ls = t.split('\n').map(x => x.trim()).filter(Boolean), a = ls.findIndex(x => x.startsWith('*')); return { opts: ls.map(x => x.replace(/^\*/, '').trim()), a }; };
async function saveOv(cid, ov) {
  const clean = Object.fromEntries(['pages', 'checks', 'qs', 'pr'].map(k => [k, ov[k] || {}]));
  await setDoc(doc(db, 'keys', coKey(cid)), clean); S.keys[coKey(cid)] = clean; applyOv(cid, clean);
  const co = COURSES.find(c => c.id === cid), ls = S.lessons.filter(l => l.course === cid);
  let qs = null; if (ls.length) { qs = []; for (const src of co.qs) { const r = await buildQ({ opts: '', code: '', out: '', explain: '', ...src }); if (r?.error) throw new Error(r.error); qs.push(r.q); } }
  const batch = writeBatch(db);
  for (const l of ls) { batch.update(doc(db, 'lessons', l.id), { pages: co.pages, qs, ov: lessonOv(clean) }); batch.set(doc(db, 'keys', 'ls_' + l.id), { qs: co.qs }); }
  if (ls.length) await batch.commit();
}

/* ---------- מחיקת חשבון ונתונים ---------- */
async function delAll(refs) { for (let i = 0; i < refs.length; i += 400) { const bt = fsWriteBatch(db); refs.slice(i, i + 400).forEach(r => bt.delete(r)); await bt.commit(); } }
const refsOf = async q => (await getDocs(q)).docs.map(d => d.ref);
async function wipeBoard(uid) { const sref = doc(db, 'sessions', uid);
  for (const sc of ['strokes', 'msgs', 'saved']) await delAll(await refsOf(collection(sref, sc)).catch(() => []));
  await deleteDoc(sref).catch(() => {}); }
// כל מה שקשור לתלמיד. byTeacher: המורה מוחק תלמיד מהכיתה שלו.
async function wipeStudent(uid, byTeacher) {
  const mineOnly = q => byTeacher && !isAdmin ? query(q, where('owner', '==', auth.currentUser.uid)) : q;
  for (const k of ['subs', 'lessonRuns', 'lrev']) await delAll(await refsOf(mineOnly(query(collection(db, k), where('uid', '==', uid)))));
  await wipeBoard(uid);
  await deleteDoc(doc(db, 'live', uid)).catch(() => {});
  if (!byTeacher) await deleteDoc(doc(db, 'push', uid)).catch(() => {});
  await deleteDoc(doc(db, 'users', uid));
}
// מורה שמוחק את החשבון: כל מה שלו, ובסוף הרישום כמורה
async function wipeTeacher(uid) {
  const mine = k => query(collection(db, k), where('owner', '==', uid));
  for (const s of await getDocs(mine('sessions')).then(x => x.docs).catch(() => [])) await wipeBoard(s.id);
  await deleteDoc(doc(db, 'push', auth.currentUser.uid)).catch(() => {});
  for (const k of ['lrev', 'subs', 'lessonRuns', 'live', 'users', 'stages', 'exercises', 'lessons', 'keys', 'notes', 'classes']) await delAll(await refsOf(mine(k)));
  await deleteDoc(doc(db, 'config', 'notify_' + uid)).catch(() => {});
  await deleteDoc(doc(db, 'teachers', uid));
}

/* ---------- מורים: המתנה לאישור, ודף המורים של המנהל ---------- */
function vTWait() {
  const rej = myT.status === 'rejected' || myT.status === 'removed';
  band([], rej ? 'החשבון לא אושר' : 'ממתינים לאישור', myT.name);
  return `<div class="auth"><div class="card"><h2>${rej ? 'מנהל האפליקציה לא אישר את החשבון' : 'הבקשה נשלחה ✓'}</h2><p>${rej ? 'אם זו טעות, פנו למנהל האפליקציה.' : 'מנהל האפליקציה צריך לאשר את החשבון שלך כמורה. ברגע שיאשר, הדף ייפתח לבד.'}</p>
    <div class="acts"><button class="btn ghost" data-act="logout">יציאה</button><button class="btn ghost" data-act="account">מחיקת החשבון</button></div></div></div>${themeCard()}`;
}
function vTTeachers() {
  const ts = [...S.teachers].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)), pend = ts.filter(t => t.status === 'pending'), ok = ts.filter(t => t.status === 'approved'), other = ts.filter(t => !['pending', 'approved'].includes(t.status));
  heroBand('מורים', `${ok.length} מורים מאושרים${pend.length ? ` · ${pend.length} ממתינים` : ''}`, null, COURSES.find(x => x.id === 'io'));
  const row = (t, btns) => `<div class="row"><div class="grow"><b>${esc(t.name)}</b><br><small dir="ltr" style="display:inline-block">@${esc(t.username)}</small> <small class="mute">· ${date(t.at)}</small></div>${btns}</div>`;
  return `<div class="tbody"><div class="card"><p style="margin:0">כל מורה שנרשם מחכה לאישור שלך. מורה מאושר פותח כיתות משלו, מעלה חומר ושולח לתלמידים שלו. הוא לא רואה את הכיתות, התלמידים והחומר שלך, ואתה לא רואה את שלו.</p><p class="mute" style="margin:8px 0 0">מורים נרשמים בדף הכניסה, בכפתור "הרשמה כמורה".</p></div>
    <section class="sec"><h2>ממתינים לאישור</h2><div class="card">${pend.map(t => row(t, `<div class="btns2"><button class="btn or sm" data-act="tApprove" data-id="${esc(t.id)}">אישור</button><button class="btn ghost sm" data-act="tReject" data-id="${esc(t.id)}">דחייה</button></div>`)).join('') || '<div class="empty">אין בקשות חדשות.</div>'}</div></section>
    <section class="sec"><h2>מורים מאושרים</h2><div class="card">${ok.map(t => row(t, `<button class="btn ghost sm" data-act="tRemove" data-id="${esc(t.id)}">חסימה</button>`)).join('') || '<div class="empty">אין עדיין מורים נוספים.</div>'}</div></section>
    ${other.length ? `<section class="sec"><h2>נדחו או נחסמו</h2><div class="card">${other.map(t => row(t, `<div class="btns2"><button class="btn sm" data-act="tApprove" data-id="${esc(t.id)}">אישור</button><button class="btn danger sm" data-act="tDelete" data-id="${esc(t.id)}">מחיקה</button></div>`)).join('')}</div></section>` : ''}</div>`;
}
const teachersCard = () => { if (!isAdmin) return ''; const p = S.teachers.filter(t => t.status === 'pending').length, n = S.teachers.filter(t => t.status === 'approved').length;
  return `<a class="card row tcard${p ? ' hot' : ''}" href="#k-teachers"><div class="grow"><b>👩‍🏫 מורים</b><br><small>${p ? `<b>${p} ממתינים לאישור שלך</b>` : n ? `${n} מורים מאושרים` : 'אפשר לצרף מורים נוספים'}</small></div><span aria-hidden="true">‹</span></a>`; };
function vTGrades() {
  const cls = [...S.classes].sort(byOrder);
  heroBand('ציונים', 'מבחנים, תרגול וייצוא לאקסל', null, COURSES.find(x => x.id === 'arr'));
  return `<div class="tbody"><a class="card wkc" href="#k-month"><div class="grow"><h3>📅 דוח חודשי</h3><small>סיכום החודש לכל כיתה, ודוח לכל תלמיד להדפסה או לשליחה להורים</small></div><span class="go">←</span></a>${cls.map(c => { const studs = classStudents(c.id), xs = classExams(c.id), sc = xs.flatMap(x => examRows(x).filter(w => w.sub).map(w => w.sub.score));
    let pok = 0, pn = 0; for (const l of S.lessons.filter(l => l.classId === c.id && PRACTICE[l.course])) for (const s of studs) { const r = runOf(l.id, s.id); PRACTICE[l.course].forEach((_, i) => { const x = r?.res?.['x' + i]; if (x) { pn++; if (x.ok) pok++; } }); }
    const sm = studs.map(s => simSum(simOf(s.id))).reduce((a, x) => ({ n: a.n + x.n, ok: a.ok + x.ok, all: a.all + x.all }), { n: 0, ok: 0, all: 0 });
    return `<div class="card"><h3>${esc(c.name)} <small class="mute">· ${studs.length} תלמידים</small></h3>
      <div class="celstats" style="justify-content:flex-start;margin:4px 0 8px"><div><b>${avg(sc) ?? '–'}</b><small>ממוצע מבחנים</small></div><div><b>${pn ? Math.round(pok / pn * 100) + '%' : '–'}</b><small>הצלחה בתרגול</small></div>${sm.n ? `<div><b>${Math.round(sm.ok / sm.all * 100)}%</b><small>ניבוי בסימולטור</small></div>` : ''}<div><b>${xs.length}</b><small>מבחנים</small></div></div>
      ${xs.map(x => { const d = examRows(x).filter(w => w.sub), a = avg(d.map(w => w.sub.score)); return `<a class="row" href="#t-${esc(x.id)}"><div class="grow"><b>${esc(x.title)}</b><br><small>${date(x.at)} · הגישו ${d.length}/${(x.assigned || []).length}</small></div>${a != null ? `<span class="pill ${scoreCls(a)}">${a}</span>` : ''}</a>`; }).join('')}
      ${studs.length ? `<details class="more"><summary>הדירוג בכיתה</summary>${studs.slice(0, 40).map((s, i) => `<a class="row" href="#s-${esc(s.id)}"><span class="rank">${i + 1}</span><div class="grow"><b>${esc(s.name)}</b></div><span class="pill mid">${s.points || 0} נק'</span></a>`).join('')}</details>` : ''}
      <div class="acts"><button class="btn or sm" data-act="exportGrades" data-id="${esc(c.id)}">📥 ייצוא לאקסל</button><button class="btn ghost sm" data-act="examForm" data-id="${esc(c.id)}">מבחן חדש</button></div></div>`; }).join('') || '<div class="card empty">אין עדיין כיתות.</div>'}</div>`;
}
const TTABS = [['home', '🏠', 'ראשי'], ['k-live', '🟢', 'בזמן אמת'], ['k-cls', '👥', 'כיתות'], ['k-lib', '📚', 'קורסים'], ['k-grades', '📊', 'ציונים']];
function tabBar(h) {
  let nav = document.getElementById('tnav');
  if (!teacher || !auth.currentUser) { if (nav) nav.hidden = true; document.body.classList.remove('tch'); return; }
  if (!nav) { nav = document.createElement('nav'); nav.id = 'tnav'; nav.setAttribute('aria-label', 'ניווט'); document.body.appendChild(nav); }
  const cur = h.startsWith('k-') ? h : h.startsWith('c-') || h.startsWith('s-') || h.startsWith('t-') || h.startsWith('n-') || h.startsWith('e-') || h.startsWith('r-') ? (h.startsWith('t-') ? 'k-grades' : h.startsWith('n-') ? 'k-lib' : 'k-cls') : 'home';
  nav.hidden = false; document.body.classList.add('tch');
  const hn = helpReqs().length;
  nav.innerHTML = TTABS.map(([k, i, l]) => `<a href="#${k}"${k === cur ? ' class="on" aria-current="page"' : ''}><b>${i}${k === 'k-live' && hn ? `<i class="tdot">${hn}</i>` : ''}</b>${l}</a>`).join('');
}
const sameName = (a, b) => a.trim().replace(/\s+/g, ' ') === b.trim().replace(/\s+/g, ' ');
function reqRow(u) { const c = find('classes', u.classId), olds = classStudents(u.classId), twin = olds.find(o => sameName(o.name, u.name));
  return `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${esc(u.name)}</b><br><small><span dir="ltr">@${esc(u.username)}</span> · ${esc(c?.name || '')} · ${date(u.at)}</small>${twin ? `<br><small class="pill mid">אולי שכח סיסמה? יש כבר תלמיד בשם הזה</small>` : ''}</div><button class="btn or sm" data-act="approve" data-id="${esc(u.id)}">אישור</button>${olds.length ? `<button class="btn sm" data-act="recover" data-id="${esc(u.id)}">שחזור</button>` : ''}<button class="btn ghost sm" data-act="reject" data-id="${esc(u.id)}">דחייה</button></div>`; }
function subRowTeacher(u) { const s = find('users', u.uid), e = find('exercises', u.exerciseId), lv = S.notes[u.id]?.aiUse?.level; return `<a class="row" href="#r-${esc(u.id)}"><div class="grow"><b>${esc(s?.name || 'תלמיד')}</b> · ${esc(e?.title || 'תרגיל')}${kindTag(e)}<div class="chips">${(u.errors || []).slice(0, 3).map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div><small>${date(u.at)}${u.attempt > 1 ? ` · ניסיון ${u.attempt}` : ''}</small></div>${scorePill(u)}</a>`; }

function vClass(c) {
  const studs = classStudents(c.id), pend = classStudents(c.id, 'pending'), subs = S.subs.filter(u => u.classId === c.id), toReview = subs.filter(u => u.status !== 'reviewed');
  band([['home', 'ראשי']], c.name, c.topic || '', [[studs.length, 'תלמידים'], [pend.length, 'ממתינים', pend.length > 0], [toReview.length, 'לבדיקה', toReview.length > 0], [classStages(c.id).filter(s => s.open).length + '/' + classStages(c.id).length, 'שלבים פתוחים']],
    `<button class="btn ghost" data-act="annForm" data-id="${esc(c.id)}">📣 הודעה לכיתה</button><button class="btn ghost" data-act="classForm" data-id="${esc(c.id)}">עריכת הכיתה</button>`, 1, classArt(c));
  const tabs = [['students', 'תלמידים'], ['stages', 'שלבים'], ['lessons', 'נושאים'], ['review', `משובים${toReview.length ? ' (' + toReview.length + ')' : ''}`], ['map', 'מפת קשיים'], ['rank', 'דירוג']];
  let body = '';
  if (tab === 'students') {
    body = `<div class="code-box"><div class="grow"><small style="color:#c3d2e0">קוד הצטרפות לכיתה</small><br><b>${esc(c.code)}</b></div><button class="btn or sm" data-act="copyInvite" data-id="${esc(c.id)}">העתק הזמנה</button><a class="btn sm" style="background:#4fb3e8;color:#10223a" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(inviteText(c))}">וואטסאפ</a></div>
      ${pend.length ? `<section class="sec" style="margin-top:16px"><h2>בקשות הצטרפות</h2><div class="card">${pend.map(reqRow).join('')}</div></section>` : ''}
      <section class="sec" style="margin-top:16px"><h2>תלמידים בכיתה</h2><div class="card">${studs.map((s, i) => `<a class="row" href="#s-${esc(s.id)}"><span class="rank">${i + 1}</span><div class="grow"><b>${esc(s.name)}</b> ${s.level ? `<small class="lvt lv${s.level}">${LEVELS[s.level]}</small>` : ''}<br><small dir="ltr" style="display:inline-block">@${esc(s.username)}</small></div><span class="pill mid">${s.points || 0} נק'</span></a>`).join('') || '<div class="empty">עוד אין תלמידים מאושרים. שלח לתלמידים את קוד הכיתה.</div>'}</div>${studs.length ? `<div class="acts"><button class="btn sm" data-act="exportGrades" data-id="${esc(c.id)}">📥 ייצוא ציונים לאקסל</button></div>` : ''}</section>`;
  } else if (tab === 'stages') {
    const st = classStages(c.id).filter(s => !stLvl || s.level === stLvl);
    body = `<div class="acts" style="margin-top:0"><button class="btn or sm" data-act="packForm" data-id="${esc(c.id)}">➕ הוספת קורס לשלבים</button><button class="btn ghost sm" data-act="exFile" data-id="${esc(c.id)}" data-to="stage">📄 תרגילים מקובץ</button><button class="btn ghost sm" data-act="levelsForm" data-id="${esc(c.id)}">רמות התלמידים</button></div>
      <div class="seg">${[0, 1, 2, 3].map(n => `<button class="${stLvl === n ? 'on' : ''}" data-act="stLvl" data-id="${n}">${n ? LEVELS[n] : 'כל הרמות'}</button>`).join('')}</div>` + (st.map((s, i) => `<section class="card"><div class="stage"><div class="dot ${s.open ? 'done' : ''}">${i + 1}</div><div class="grow"><b style="font-size:20px">${esc(s.title)}</b>${s.level ? `<br>${lvlPill(s.level)}` : ''}${s.desc ? `<br><small class="mute">${esc(s.desc)}</small>` : ''}<br><small>👥 ${esc(whoText(s, c.id))}</small></div>
        <label class="switch" style="margin:0"><input type="checkbox" data-toggle="${esc(s.id)}"${s.open ? ' checked' : ''}><span>${s.open ? 'פתוח' : 'נעול'}</span></label></div>
        ${stageEx(s.id).map(e => { const n = new Set(S.subs.filter(u => u.exerciseId === e.id).map(u => u.uid)).size; return `<a class="row" href="#e-${esc(e.id)}"><div class="grow"><b>${esc(e.title)}</b>${kindTag(e)}<br><small>${e.points} נק' · ${n}/${studs.length} הגישו</small></div></a>`; }).join('') || '<p class="mute">אין תרגולים בשלב.</p>'}
        <div class="acts"><button class="btn sm" data-act="exForm" data-s="${esc(s.id)}">תרגול חדש</button><button class="btn ghost sm" data-act="stageForm" data-id="${esc(c.id)}" data-s="${esc(s.id)}">עריכת השלב</button></div></section>`).join('') || `<div class="card empty">אין עדיין שלבים. בוחרים קורס מכל נושא: C#, חשמל, אלקטרוניקה או פנאומטיקה, ונוצרים שלבים עם תרגולים שנבדקים אוטומטית.<div class="acts" style="justify-content:center"><button class="btn or" data-act="packForm" data-id="${esc(c.id)}">➕ הוספת קורס לשלבים</button><button class="btn ghost" data-act="seed" data-id="${esc(c.id)}">שלבי C# הקלאסיים</button></div></div>`);
    body += `<div class="acts"><button class="btn or" data-act="stageForm" data-id="${esc(c.id)}">שלב חדש</button>${classStages(c.id).length ? `<button class="btn ghost" data-act="seed" data-id="${esc(c.id)}">שלבי C# מוכנים</button>` : ''}</div>`;
  } else if (tab === 'lessons') {
    body = examsSection(c) + vLessonsTab(c);
  } else if (tab === 'review') {
    body = `${answersCard(c.id)}<div class="card">${toReview.length ? subsOf(u => u.classId === c.id && u.status !== 'reviewed').map(subRowTeacher).join('') : '<div class="empty">אין הגשות שממתינות לבדיקה.</div>'}</div>
      ${subs.some(u => u.status === 'reviewed') ? `<section class="sec"><h2>נבדקו לאחרונה</h2><div class="card">${subsOf(u => u.classId === c.id && u.status === 'reviewed').slice(0, 15).map(subRowTeacher).join('')}</div></section>` : ''}`;
  } else if (tab === 'map') {
    const pa = partAvg(subs), known = pa.filter(x => x[1] != null), weak = known.length ? [...known].sort((a, b) => a[1] - b[1])[0] : null;
    const tags = {}; for (const u of subs) for (const g of u.errors || []) tags[g] = (tags[g] || 0) + 1;
    const tr = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 6);
    body = `<section class="sec"><h2>במה הכיתה מתקשה</h2><div class="card">${weak ? `<p style="margin:0 0 8px">החלק החלש של הכיתה: <b style="color:var(--ord)">${esc(weak[0])}</b></p>${bars(pa.map(([l, v]) => [l, v ?? 0, v ?? '–']), 100)}` : '<p class="mute" style="margin:0">יופיע אחרי שתבדוק הגשות.</p>'}</div>${tr.length ? `<div class="card"><b>הטעויות הנפוצות</b>${bars(tr)}</div>` : ''}</section>
      <section class="sec"><h2>לפי תלמיד</h2><div class="card">${studs.map(s => { const mine = subs.filter(u => u.uid === s.id), p = partAvg(mine).filter(x => x[1] != null).sort((a, b) => a[1] - b[1])[0], t = {}; for (const u of mine) for (const g of u.errors || []) t[g] = (t[g] || 0) + 1; const top = Object.entries(t).sort((a, b) => b[1] - a[1])[0];
        return `<a class="row" href="#s-${esc(s.id)}"><div class="grow"><b>${esc(s.name)}</b><br><small>${p ? 'הכי חלש ב' + esc(p[0]) + ' (' + p[1] + ')' : 'אין עדיין הגשות שנבדקו'}${top ? ' · טעות חוזרת: ' + esc(top[0]) : ''}</small></div>${p ? `<span class="pill ${pillCls(p[1])}">${p[1]}</span>` : ''}</a>`; }).join('') || '<div class="empty">אין תלמידים.</div>'}</div></section>`;
  } else {
    const max = Math.max(1, ...studs.map(x => x.points || 0));
    body = `<div class="card">${studs.map((x, i) => `<div class="brow"><span><span class="rank">${i + 1}</span>${esc(x.name)}</span><div class="meter"><i style="width:${Math.round((x.points || 0) / max * 100)}%"></i></div><b>${x.points || 0}</b></div>`).join('') || '<div class="empty">אין תלמידים.</div>'}</div>`;
  }
  return `<div class="tabs">${tabs.map(([k, l]) => `<button aria-pressed="${tab === k}" data-act="tab" data-id="${k}">${esc(l)}</button>`).join('')}</div>${body}`;
}
function inviteText(c) { return `הצטרפו לכיתה ${c.name} באפליקציה "מסלול למידה":\n${siteUrl()}\n\nקוד הכיתה: ${c.code}\n\nבאייפון: אחרי שנכנסים, לוחצים על כפתור השיתוף ב-Safari ובוחרים "הוסף למסך הבית".`; }

function vExercise(e) {
  const c = find('classes', e.classId), st = find('stages', e.stageId), studs = classStudents(e.classId), sol = S.keys['ex_' + e.id]?.solution;
  band([['home', 'ראשי'], ['c-' + e.classId, c?.name || 'כיתה']], e.title, `${st?.title || ''} · ${e.points} נקודות · ${st?.open ? 'פתוח לכיתה' : 'השלב נעול'}`, null, `<button class="btn ghost" data-act="exForm" data-s="${esc(e.stageId)}" data-e="${esc(e.id)}">עריכה</button>`);
  const k = S.keys['ex_' + e.id];
  const ansView = isAuto(e.type) && k?.answer ? `<details class="card" style="margin-top:8px"><summary><b>${esc(KINDS[e.type].name)}: התשובה (רק אתה רואה)</b></summary>${k.src?.code ? `<pre class="code">${esc(k.src.code)}</pre>` : ''}${k.src?.opts ? `<pre class="code" style="direction:rtl;text-align:right">${esc(k.src.opts)}</pre>` : ''}${k.answer.out ? `<b>הפלט הנכון:</b><pre class="code">${esc(k.answer.out)}</pre>` : ''}</details>` : '';
  return `<section class="sec"><h2>השאלה${kindTag(e)}</h2><div class="q">${qh(e.question)}</div>${qfig(e)}${ansView}${sol ? `<details class="card" style="margin-top:8px"><summary><b>פתרון לדוגמה (רק אתה רואה)</b></summary><pre class="code">${esc(sol)}</pre></details>` : ''}</section>
    <section class="sec"><h2>מצב התלמידים</h2><div class="card">${studs.map(s => { const mine = subsOf(u => u.uid === s.id && u.exerciseId === e.id), last = mine[0];
      return last ? `<a class="row" href="#r-${esc(last.id)}"><div class="grow"><b>${esc(s.name)}</b><br><small>${mine.length} ניסיונות</small></div>${scorePill(last)}</a>` : `<div class="row"><div class="grow"><b>${esc(s.name)}</b><br><small>עוד לא הגיש</small></div></div>`; }).join('') || '<div class="empty">אין תלמידים.</div>'}</div></section>`;
}
function vStudentCard(s) {
  const c = find('classes', s.classId), subs = subsOf(u => u.uid === s.id), studs = classStudents(s.classId), rank = studs.findIndex(x => x.id === s.id) + 1;
  band([['home', 'ראשי'], ['c-' + s.classId, c?.name || 'כיתה']], s.name, '@' + s.username, [[s.points || 0, 'נקודות', 1], [(rank || '–') + '/' + studs.length, 'מקום'], [subs.length, 'הגשות'], ['🔥' + streakOf(s.id), 'ימים ברצף']], `<a class="btn ghost" href="#b-${esc(s.id)}">✍️ לוח משותף</a><a class="btn ghost" href="#k-mrep-${esc(s.id)}-0">📅 דוח חודשי</a>${(S.sessions || []).some(x => x.id === s.id) ? `<button class="btn ghost" data-act="boardsSaved" data-id="${esc(s.id)}">🗂️ לוחות שמורים</button>` : ''}<button class="btn ghost" data-act="studentForm" data-id="${esc(s.id)}">עריכה</button>`);
  const pa = partAvg(subs), tags = {}; for (const u of subs) for (const g of u.errors || []) tags[g] = (tags[g] || 0) + 1;
  const tr = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 8), weak = pa.filter(x => x[1] != null).sort((a, b) => a[1] - b[1])[0];
  const st = classStages(s.classId).map(g => { const ex = stageEx(g.id), d = ex.filter(e => (bestScore(s.id, e.id) ?? 0) >= 60).length; return [g.title, ex.length ? d / ex.length * 100 : 0, `${d}/${ex.length}`]; });
  return `<section class="sec"><h2>איפה ${esc(s.name.split(' ')[0])} מתקשה</h2><div class="card">${weak ? `<p style="margin:0 0 8px">החלק החלש ביותר: <b style="color:var(--ord)">${esc(weak[0])}</b></p>${bars(pa.map(([l, v]) => [l, v ?? 0, v ?? '–']), 100)}` : '<p class="mute" style="margin:0">יופיע אחרי הגשה שנבדקה.</p>'}</div>${tr.length ? `<div class="card"><b>טעויות חוזרות</b>${bars(tr)}</div>` : ''}</section>
    <section class="sec"><h2>תגים <small class="mute">${badgesOf(s.id).filter(b => b.got).length}/${BADGES.length}</small></h2><div class="card">${(() => { const im = improveOf(s.id); return `<p style="margin:0 0 8px">השבוע: <b>${im.cur}</b> תשובות נכונות · בשבוע שעבר: ${im.last} ${im.d > 0 ? `<span class="pill ok">+${im.d}</span>` : ''}</p>`; })()}${badgeGrid(badgesOf(s.id))}</div></section>
    <section class="sec"><h2>קורסים ונושאים של ${esc(s.name.split(' ')[0])}</h2><div class="card">${S.lessons.filter(l => (l.assigned || []).includes(s.id)).map(l => { const x = lessonStatus(l, s.id); return `<a class="row" href="#n-${esc(l.id)}"><div class="grow"><b>${esc(l.title)}</b><br><small>${esc(runDetail(l, s.id))}</small></div><span class="pill ${x.cls}">${x.txt}</span></a>`; }).join('') || '<div class="empty">אין נושאים אישיים.</div>'}<div class="acts"><button class="btn or sm" data-act="assignFor" data-id="${esc(s.id)}">שיוך קורסים לתלמיד</button></div></div></section>
    ${simStudent(s.id)}
    ${st.length ? `<section class="sec"><h2>התקדמות בשלבים</h2><div class="card">${bars(st, 100)}</div></section>` : ''}
    <section class="sec"><h2>הגשות</h2><div class="card">${subs.map(subRowTeacher).join('') || '<div class="empty">אין הגשות.</div>'}</div></section>`;
}

/* ---------- router ---------- */
// רענון מסך שמגיע באמצע לחיצה מחליף את הכפתור מתחת לאצבע, והלחיצה הולכת לאיבוד. מחכים שהלחיצה תסתיים.
let pDown = 0, renderLater = false;
addEventListener('pointerdown', () => { pDown = performance.now(); }, true);
const pUp = () => { if (!pDown) return; pDown = 0; if (renderLater) setTimeout(() => { if (!pDown && renderLater) { renderLater = false; render(); } }, 80); };
addEventListener('pointerup', pUp, true); addEventListener('pointercancel', pUp, true);
document.addEventListener('focusout', ev => { if (ev.target.matches?.('textarea.mnote') && renderLater) setTimeout(() => { if (renderLater && !document.activeElement?.matches?.('textarea.mnote')) { renderLater = false; render(); } }, 0); });
function render() {
  if (sheetBusy()) return;
  if ((pDown && performance.now() - pDown < 3000) || document.activeElement?.matches?.('textarea.mnote')) { renderLater = true; return; }
  renderLater = false;
  const h = decodeURIComponent(location.hash.slice(1)) || 'home', [k, ...rest] = h.split('-'), id = rest.join('-');
  let html;
  if (ready) syncBoard(k, id);
  if (!configured && !EMU) html = vNotConfigured();
  else if (!ready) { app.innerHTML = '<div class="card empty">טוען…</div>'; return; }
  else if (!auth.currentUser) html = k === 'signup' ? vSignup(false) : k === 'tsignup' && teacherInfo ? vSignup(true, true) : k === 'setup' && teacherInfo === null ? vSignup(true) : vLogin();
  else if (myT && !teacher) html = vTWait();
  else if (teacher) {
    const m = { c: ['classes', vClass], e: ['exercises', vExercise], s: ['users', vStudentCard], r: ['subs', u => vFeedback(u, true)], n: ['lessons', vLessonT], t: ['exams', vExamT] }[k], item = m && find(m[0], id);
    const mco = k === 'm' && COURSES.find(c => c.id === id);
    html = item ? m[1](item) : mco ? vTMaterial(mco) : k === 'k' && id === 'teachers' && isAdmin ? vTTeachers() : k === 'k' && id === 'cls' ? vTClasses() : k === 'k' && id === 'lib' ? vTLibrary() : k === 'k' && id === 'grades' ? vTGrades() : k === 'k' && id === 'live' ? vTLive() : k === 'k' && /^week\d*$/.test(id) ? vTWeek(+id.slice(4) || 0) : k === 'k' && /^month\d*$/.test(id) ? vTMonth(+id.slice(5) || 0) : k === 'k' && /^mrep-[^-]+-\d+$/.test(id) ? vTMonthRep(id.split('-')[1], +id.split('-')[2]) : k === 'k' && /^mcls-[^-]+-\d+$/.test(id) ? vTMonthClass(id.split('-')[1], +id.split('-')[2]) : vTeacherHome();
  } else if (S.profile === undefined) { app.innerHTML = '<div class="card empty">טוען…</div>'; return; }
  else if (!S.profile || S.profile.status === 'rejected') html = vJoin();
  else if (S.profile.status === 'pending') html = vWaiting();
  else if (k === 'x' && find('exercises', id)) html = vStudentEx(find('exercises', id));
  else if (k === 'f' && find('subs', id)) html = vFeedback(find('subs', id), false);
  else if (k === 't' && find('exams', id)) html = vExamS(find('exams', id));
  else if (k === 'l' && find('lessons', id)) { html = vLessonS(find('lessons', id)); markRead(find('lessons', id)); }
  else if (k === 'm') html = vMyMonth(+id || 0);
  else html = vStudentHome();
  if (!teacher && S.profile?.status === 'approved' && k !== 't') html = (S.ses?.status === 'open' && k !== 'b' ? '<a class="bnr" href="#b">👩‍🏫 המורה פתח איתך לוח משותף. לחצו כדי להצטרף</a>' : '') + html + (k !== 'b' ? '<div class="fabsp"></div><button class="fab" data-act="needHelp">✋ צריך עזרה</button>' : '');
  const keep = app.querySelector('#prIn'), kv = keep && !keep.disabled ? keep.value : null, kf = keep && document.activeElement === keep;
  app.innerHTML = html; mountSims(app); tabBar(h);
  if (kv) { const el = app.querySelector('#prIn'); if (el && !el.disabled && !el.value && el.dataset.k === keep.dataset.k) { el.value = kv; if (kf) el.focus({ preventScroll: true }); } }
  if (!teacher) liveTick();
}
function sheetBusy() { return !sheet.hidden && sheet.contains(document.activeElement) && document.activeElement.matches('input,textarea,select'); }
addEventListener('hashchange', () => { scrollTo(0, 0); render(); toCourses();
  // קורא מסך: אחרי מעבר עמוד, הפוקוס עובר לכותרת העמוד החדש (כדי שיוקרא שם העמוד)
  if (sheet.hidden) setTimeout(() => { const h = document.querySelector('#head h1'); if (h && !document.activeElement?.closest?.('#app input,#app textarea')) h.focus({ preventScroll: true }); }, 0); });
// Enter ורווח מפעילים גם אלמנטים שמתנהגים ככפתור (role=button)
document.addEventListener('keydown', ev => { const t = ev.target; if ((ev.key === 'Enter' || ev.key === ' ') && t?.matches?.('[role=button][data-act]')) { ev.preventDefault(); t.click(); } });

/* ---------- sheet ---------- */
// נגישות: זוכרים מאיזה כפתור נפתח החלון, ומחזירים אליו את הפוקוס כשהוא נסגר (גם אם המסך צויר מחדש).
let sheetFrom = null;
const actSel = el => el?.dataset?.act ? `[data-act="${CSS.escape(el.dataset.act)}"]${el.dataset.id != null ? `[data-id="${CSS.escape(el.dataset.id)}"]` : ''}` : null;
// כשחלון פתוח, הדף שמאחוריו לא זז (גם באייפון): נועלים את הגלילה ומחזירים אותה למקום כשהחלון נסגר
let lockY = 0;
new MutationObserver(() => { const b = document.body, open = !sheet.hidden;
  if (open && !b.classList.contains('locked')) { lockY = scrollY; b.style.top = -lockY + 'px'; b.classList.add('locked'); }
  else if (!open && b.classList.contains('locked')) { b.classList.remove('locked'); b.style.top = ''; scrollTo(0, lockY); } }).observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
function openSheet(title, html) { if (sheet.hidden) { const a = document.activeElement; sheetFrom = a && a !== document.body && !sheet.contains(a) ? { el: a, sel: actSel(a) } : null; }
  setTimeout(() => { if (!sheet.hidden && !sheet.contains(document.activeElement)) $('#sheet .x')?.focus({ preventScroll: true }); }, 0);
  setTimeout(() => liveTick(), 50); $('#stitle').textContent = title; sbody.innerHTML = html; mountSims(sbody); sheet.hidden = false; sbody.querySelector('input:not([type=password]),textarea,select')?.focus({ preventScroll: true }); }
function closeSheet() { sheet.hidden = true; sbody.innerHTML = ''; render();
  const f = sheetFrom; sheetFrom = null; if (!f) return; const el = f.el.isConnected ? f.el : f.sel && document.querySelector(f.sel); el?.focus({ preventScroll: true }); }
// Tab נשאר בתוך החלון כשהוא פתוח
document.addEventListener('keydown', ev => { if (ev.key !== 'Tab' || sheet.hidden) return; const f = [...sheet.querySelectorAll('button,a[href],input,textarea,select,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent);
  if (!f.length) return; const first = f[0], last = f[f.length - 1];
  if (!sheet.contains(document.activeElement)) { ev.preventDefault(); first.focus(); } else if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); } else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); } });

/* ---------- auth flows ---------- */
const normUser = u => u.trim().toLowerCase();
const userOk = u => /^[a-z0-9._-]{3,24}$/.test(u);
const PASS_MSG = 'סיסמה: לפחות 8 תווים, ובהם לפחות אות אחת ומספר אחד.';
const passOk = p => p.length >= 8 && /[A-Za-z\u0590-\u05FF]/.test(p) && /\d/.test(p);
function authErr(e) { const c = e?.code || ''; return c.includes('email-already-in-use') ? 'שם המשתמש הזה תפוס. בחרו שם אחר.' : c.includes('weak-password') ? PASS_MSG : c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') ? 'שם המשתמש או הסיסמה לא נכונים.' : c.includes('too-many-requests') ? 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.' : c.includes('network') ? 'אין חיבור לאינטרנט. כדי להיכנס או להירשם צריך חיבור. אחרי הכניסה אפשר לעבוד גם בלי.' : 'משהו השתבש: ' + (c || e?.message); }
// מיד אחרי פתיחת חשבון, החיבור למסד הנתונים עובר למשתמש החדש רק אחרי רגע.
// כתיבה באותו רגע נרשמת בשם "אורח" ולא מגיעה (זה מה שתקע הרשמות באייפון). מחכים שהמעבר יסתיים.
async function fsReady() {
  for (let i = 0; i < 15; i++) { try { await getDoc(doc(db, 'users', auth.currentUser.uid)); return; } catch (err) { if (!isDenied(err)) return; } await new Promise(r => setTimeout(r, 200 + i * 100)); }
}
async function findClass(code) { const r = await getDocs(query(collection(db, 'classes'), where('code', '==', code.trim().toUpperCase()))); return r.docs[0] ? { id: r.docs[0].id, ...r.docs[0].data() } : null; }
async function requestJoin(code, name, username) {
  const c = await findClass(code); if (!c) throw new Error('nocode');
  await stuWrite(d => setDoc(doc(db, 'users', auth.currentUser.uid), d), { name, username, classId: c.id, status: 'pending', points: 0, at: Date.now() }, c.owner);
  // רשת ביטחון: אם המסך לא עבר ל"ממתין לאישור", קוראים את הפרופיל ישירות מהשרת
  setTimeout(async () => { if (!auth.currentUser || teacher || S.profile?.status) return; console.warn('join: profile not seen, reading directly');
    try { const d = await getDoc(doc(db, 'users', auth.currentUser.uid)); if (d.exists()) { S.profile = { id: d.id, ...d.data() }; render(); } else location.reload(); } catch { location.reload(); } }, 4000);
  notifyT('join', '🙋 בקשת הצטרפות', `${name} מבקש/ת להצטרף לכיתה ${c.name}`, c.owner);
}
const FORMS = {
  async login() { const u = normUser(val('l-user')); if (!u) return; try { await signInWithEmailAndPassword(auth, u + DOMAIN, val('l-pass')); location.hash = 'home'; } catch (e) { setStatus(authErr(e)); } },
  async signup(f) {
    const name = val('s-name'), u = normUser(val('s-user')), code = val('s-code');
    if (!userOk(u)) return setStatus('שם משתמש: 3 עד 24 תווים, באנגלית, מספרים, נקודה, מקף או קו תחתון.');
    if (!name) return setStatus('צריך שם מלא');
    if (!passOk(val('s-pass'))) return setStatus(PASS_MSG);
    f.querySelector('button').disabled = true; setStatus('נרשמים…');
    try { await createUserWithEmailAndPassword(auth, u + DOMAIN, val('s-pass')); await fsReady(); } catch (e) { f.querySelector('button').disabled = false; return setStatus(authErr(e)); }
    try { await requestJoin(code, name, u); location.hash = 'home'; } catch (e) { pendingName = { name, username: u }; location.hash = 'home'; toast(e.message === 'nocode' ? 'החשבון נפתח, אבל קוד הכיתה לא נמצא. נסו שוב.' : 'החשבון נפתח. נסו לשלוח את קוד הכיתה שוב.'); }
  },
  async tsignup(f) {
    const name = val('s-name'), u = normUser(val('s-user'));
    if (!userOk(u)) return setStatus('שם משתמש: 3 עד 24 תווים, באנגלית, מספרים, נקודה, מקף או קו תחתון.');
    if (!name) return setStatus('צריך שם מלא');
    if (!passOk(val('s-pass'))) return setStatus(PASS_MSG);
    f.querySelector('button').disabled = true;
    try { const cred = await createUserWithEmailAndPassword(auth, u + DOMAIN, val('s-pass')); await fsReady();
      try { await setDoc(doc(db, 'teachers', cred.user.uid), { name, username: u, status: 'pending', at: Date.now() }); }
      catch (e) { await cred.user.delete().catch(() => {}); f.querySelector('button').disabled = false; return setStatus(isDenied(e) ? 'ההרשמה למורים עוד לא פתוחה: מנהל האפליקציה צריך לעדכן את חוקי האבטחה ב-Firebase.' : 'ההרשמה נכשלה.'); }
      getDoc(doc(db, 'config', 'notify')).then(d => d.exists() && ntfy(d.data().topic, 'מורה חדש מבקש להצטרף', `${name} (@${u}) נרשם כמורה וממתין לאישור שלך.`)).catch(() => {});
      await Promise.race([pushTo([teacherInfo?.uid], '👩‍🏫 מורה חדש מבקש להצטרף', `${name} (@${u}) נרשם כמורה וממתין לאישור שלך.`, '#k-teachers'), new Promise(r => setTimeout(r, 2000))]);
      location.hash = 'home'; location.reload(); }
    catch (e) { f.querySelector('button').disabled = false; setStatus(authErr(e)); }
  },
  async setup(f) {
    const name = val('s-name'), u = normUser(val('s-user'));
    if (!userOk(u)) return setStatus('שם משתמש: 3 עד 24 תווים, באנגלית, מספרים, נקודה, מקף או קו תחתון.');
    if (!name) return setStatus('צריך שם מלא');
    if (!passOk(val('s-pass'))) return setStatus(PASS_MSG);
    f.querySelector('button').disabled = true;
    try { const cred = await createUserWithEmailAndPassword(auth, u + DOMAIN, val('s-pass')); await fsReady(); await setDoc(doc(db, 'config', 'teacher'), { uid: cred.user.uid, name, username: u }); location.hash = 'home'; location.reload(); }
    catch (e) { f.querySelector('button').disabled = false; setStatus(authErr(e)); }
  },
  async join(f) {
    const code = val('j-code'), p = S.profile, nm = pendingName || { name: p?.name, username: p?.username || auth.currentUser.email.split('@')[0] };
    if (!nm.name) { openSheet('מה השם שלך?', `<label for="n-name">שם מלא</label><input id="n-name"><div class="acts"><button class="btn or" data-act="setName" data-code="${esc(code)}">המשך</button></div>`); return; }
    f.querySelector('button').disabled = true;
    try { if (p) await deleteDoc(doc(db, 'users', auth.currentUser.uid)); await requestJoin(code, nm.name, nm.username); }
    catch (e) { f.querySelector('button').disabled = false; setStatus(e.message === 'nocode' ? 'לא מצאתי כיתה עם הקוד הזה.' : 'משהו השתבש. נסו שוב.'); }
  }
};
let pendingName = null;

/* ---------- AI, auto-grading, notifications ---------- */
const isDenied = e => /permission/i.test(e?.code || e?.message || '');
async function ntfy(topic, title, message) {
  await fetch('https://ntfy.sh/', { method: 'POST', body: JSON.stringify({ topic, title, message, tags: ['memo'], click: siteUrl() }) });
}
// על מה המורה מקבל התראה בטלפון. המורה מכבה ומדליק כל אחד בהגדרות.
const NEV = [['help', 'תלמיד לוחץ "צריך עזרה"'], ['msg', 'הודעה מתלמיד בלוח המשותף, כשאתה לא בלוח'], ['join', 'תלמיד מבקש להצטרף לכיתה'], ['sub', 'הגשה של שאלה פתוחה'],
  ['stuck', 'תלמיד טעה 3 פעמים ברצף'], ['lesson', 'תלמיד סיים קורס'], ['req', 'תלמיד מבקש קורס חדש או תרגול לבגרות'], ['exam', 'תלמיד הגיש מבחן']];
const ntCache = {}, fname = () => S.profile?.name?.split(' ')[0] || 'תלמיד';
async function notifyT(kind, title, message, owner = S.myClass?.owner) {
  try {
    const id = !owner || owner === teacherInfo?.uid ? 'notify' : 'notify_' + owner;
    if (!(id in ntCache)) { const d = await getDoc(doc(db, 'config', id)); ntCache[id] = d.exists() ? d.data() : null; }
    const n = ntCache[id]; if (n?.ev?.[kind] === false) return;
    pushTo([owner || teacherInfo?.uid], title, message, kind === 'help' ? '#k-live' : '#home');
    if (n?.topic) await ntfy(n.topic, title, message);
  } catch (err) { console.warn('notify', err); }
}
/* ---------- התראות Push (דרך השרת push-worker ב-Cloudflare) ----------
   כל מכשיר נרשם פעם אחת: הכתובת שלו נשמרת ב-push/{uid} (רק המשתמש רואה). השליחה עוברת דרך השרת,
   שבודק שהשולח מורשה (מורה לתלמידים שלו, תלמיד למורה שלו). בלי הגדרה (pushConfig ריק) הכול מוסתר. */
const PUSH = EMU ? { url: localStorage.getItem('pushUrl') || '', vapidKey: 'emu' } : (CFG.pushConfig || {});
const FM = () => NATIVE ? window.Capacitor.Plugins?.FirebaseMessaging : null;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const tokKey = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return 'k' + (h >>> 0).toString(36) + t.length.toString(36); };
const pushLS = () => 'push:' + auth.currentUser?.uid;
// מצב ההתראות במכשיר הזה: none (לא מוגדר בשרת) / unsupported / install (אייפון: צריך להוסיף למסך הבית) / denied / on / off
function pushState() {
  if (!PUSH.url) return 'none';
  if (NATIVE) return FM() ? (localStorage.getItem(pushLS()) ? 'on' : 'off') : 'unsupported';
  if (!EMU && (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))) return isIOS && !standalone() ? 'install' : 'unsupported';
  if (!EMU && Notification.permission === 'denied') return 'denied';
  return localStorage.getItem(pushLS()) ? 'on' : 'off';
}
async function pushEnable() {
  const uid = auth.currentUser.uid; let token, p = 'web';
  if (EMU) token = 'emu-' + uid + '-' + Math.random().toString(36).slice(2, 7);
  else if (NATIVE) { const P = FM(); const r = await P.requestPermissions(); if (r.receive !== 'granted') throw new Error('denied'); token = (await P.getToken()).token; p = window.Capacitor.getPlatform(); }
  else { if (!(await messagingSupported())) throw new Error('unsupported'); if (await Notification.requestPermission() !== 'granted') throw new Error('denied');
    const reg = await navigator.serviceWorker.ready, m = getMessaging(fb), opt = { vapidKey: PUSH.vapidKey, serviceWorkerRegistration: reg };
    // מכשיר שכבר נרשם (למשל לחשבון אחר) יכול להחזיק רישום ישן: מנקים אותו ומנסים שוב
    try { token = await getToken(m, opt); } catch (e1) { console.warn('push getToken', e1); await deleteToken(m).catch(() => {}); await (await reg.pushManager.getSubscription())?.unsubscribe().catch(() => {}); await new Promise(r => setTimeout(r, 800)); token = await getToken(m, opt); } }
  if (!token) throw new Error('no token');
  const ref = doc(db, 'push', uid), cur = (await getDoc(ref).catch(() => null))?.data()?.tokens || {}, k = tokKey(token);
  const keep = Object.entries(cur).filter(([x]) => x !== k).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 9);
  await setDoc(ref, { tokens: { ...Object.fromEntries(keep), [k]: { t: token, p, at: now() } }, off: false, at: now() });
  localStorage.setItem(pushLS(), k); pushListen();
}
async function pushDisable() {
  const uid = auth.currentUser.uid, k = localStorage.getItem(pushLS()), ref = doc(db, 'push', uid);
  const cur = (await getDoc(ref).catch(() => null))?.data()?.tokens || {}; delete cur[k];
  await setDoc(ref, { tokens: cur, off: false, at: now() }); localStorage.removeItem(pushLS());
}
// שליחה: לא מחכים לה ולא מפריעה לפעולה אם נכשלה
function pushTo(uids, title, body, url = '') {
  const to = [...new Set(uids.filter(Boolean))]; if (!PUSH.url || !to.length || !auth.currentUser) return Promise.resolve();
  return (async () => { try { const r = await fetch(PUSH.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await auth.currentUser.getIdToken() }, body: JSON.stringify({ to, title, body: String(body || '').slice(0, 300), url }), keepalive: true });
    if (!r.ok) console.warn('push', r.status); } catch (err) { console.warn('push', err); } })();
}
// התראה שמגיעה כשהאפליקציה פתוחה: הודעה קטנה על המסך. לחיצה על התראה: פותחת את העמוד הנכון.
let pushListening = false;
function pushListen() {
  if (pushListening || !PUSH.url || EMU) return; pushListening = true;
  if (NATIVE) { const P = FM(); P?.addListener('notificationReceived', e => toast(`🔔 ${e.notification?.title || ''}: ${e.notification?.body || ''}`));
    P?.addListener('notificationActionPerformed', e => { const u = e.notification?.data?.url; if (u) location.hash = u.replace(/^#?/, '#'); }); }
  else navigator.serviceWorker?.addEventListener('message', ev => { if (ev.data?.push) toast(`🔔 ${ev.data.title}: ${ev.data.body}`); if (ev.data?.open) location.hash = ev.data.open; });
}
function pushCard(kind) {
  const st = pushState(); if (st === 'none' || st === 'unsupported') return '';
  const what = kind === 'teacher' ? 'כשתלמיד מגיש, מבקש עזרה או מצטרף' : 'כשהמורה בודק תרגיל, שולח הודעה או קורס חדש';
  return `<section class="card" id="pushcard"><b>🔔 התראות בטלפון הזה</b><p class="mute" style="margin:4px 0 8px">${what}.</p>${
    st === 'on' ? `<div class="acts"><span class="pill ok">פעיל</span><button class="btn ghost sm" data-act="pushTest">שליחת התראת ניסיון</button><button class="btn ghost sm" data-act="pushOff">כיבוי</button></div>`
    : st === 'install' ? '<p class="note" style="margin:0">באייפון, התראות עובדות אחרי שמוסיפים את האפליקציה למסך הבית (Safari ← שיתוף ← "הוסף למסך הבית") ופותחים אותה משם.</p>'
    : st === 'denied' ? '<p class="note" style="margin:0">ההתראות חסומות. אפשר להפעיל אותן בהגדרות הטלפון ← האפליקציה / האתר ← התראות.</p>'
    : '<div class="acts"><button class="btn or" data-act="pushOn">הפעלת התראות</button></div>'}<div class="status" role="status"></div></section>`;
}
function pushAsk() { if (pushState() !== 'off' || localStorage.getItem('pushAsk:' + auth.currentUser.uid)) return '';
  return `<section class="card" id="pushcard"><b>🔔 לקבל התראה כשהמורה בודק?</b><p class="mute" style="margin:4px 0 8px">התראה בטלפון כשהמורה בודק תרגיל, שולח הודעה לכיתה או קורס חדש.</p><div class="acts"><button class="btn or" data-act="pushOn">הפעלת התראות</button><button class="btn ghost" data-act="pushLater">לא עכשיו</button></div></section>`; }
function refreshPushCard() { const c = document.getElementById('pushcard'); if (!c || !c.closest('#sbody')) return render(); c.outerHTML = pushCard(teacher ? 'teacher' : 'student') || ''; }
function notifyTeacher(e) { return notifyT('sub', '📝 הגשה חדשה', `${fname()} הגיש/ה: ${e.title} (${S.myClass?.name || ''})`); }
let working = false; const tried = new Set();

/* ---------- סיכום שבועי למורה ---------- */
const dShort = t => new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
function weekRep(c, ws, we = ws + 7 * DAY, pw = ws - 7 * DAY) {
  const inW = t => t >= ws && t < we, studs = classStudents(c.id);
  const rows = studs.map(s => {
    const ts = okTimes(s.id), cur = ts.filter(inW).length, last = ts.filter(t => t >= pw && t < ws).length;
    const days = [...activeDays(s.id)].filter(k => inW(new Date(k + 'T12:00').getTime())).length;
    const fin = S.lessons.filter(l => l.pages && (l.assigned || []).includes(s.id) && lessonStatus(l, s.id).done && inW(Math.max(0, ...(l.qs || []).map((_, i) => runOf(l.id, s.id)?.res?.['q' + i]?.at || 0)))).map(l => l.title);
    return { s, cur, last, d: cur - last, days, fin };
  });
  let n = 0; const ids = new Set(studs.map(x => x.id));
  for (const r of S.runs) if (ids.has(r.uid)) { for (const [k, v] of Object.entries(r.res || {})) if (/^[qx]\d+$/.test(k) && inW(v?.at || 0)) n++; for (const x of r.res?.rv || []) if (inW(x.at || 0)) n += 2; for (const x of bnAns(r)) if (inW(x.at || 0)) n++; }
  const subs = S.subs.filter(u => ids.has(u.uid) && inW(u.at || 0)); n += subs.length;
  const exams = S.exams.filter(x => x.classId === c.id).map(x => ({ x, sc: studs.map(st => runOf(x.id, st.id)?.res?.sub).filter(u => u && inW(u.at || 0)).map(u => u.score) })).filter(e => e.sc.length);
  return { c, ws, we, rows, n, subs: subs.length, all: studs.length, active: rows.filter(r => r.days || r.cur).length, cur: rows.reduce((a, r) => a + r.cur, 0), last: rows.reduce((a, r) => a + r.last, 0),
    top: rows.filter(r => r.cur >= 3 && r.d > 0).sort((a, b) => b.d - a.d || b.cur - a.cur).slice(0, 3), idle: rows.filter(r => !r.days && !r.cur), fin: rows.flatMap(r => r.fin.map(t => [r.s, t])), exams };
}
const sgn = d => d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '±0';
const fnm = s => s.name.split(' ')[0];
const sgnH = d => `<bdi dir="ltr">${sgn(d)}</bdi>`;
function weekText(ws) {
  const reps = [...S.classes].sort(byOrder).map(c => weekRep(c, ws)).filter(r => r.all);
  const L = [`סיכום שבועי ${dShort(ws)}–${dShort(ws + 6 * DAY)}`];
  for (const r of reps) {
    L.push('', `${r.c.name}: ${r.active}/${r.all} תלמידים למדו · ${r.cur} תשובות נכונות (${sgn(r.cur - r.last)} משבוע קודם)`);
    if (r.c.goal) L.push(`🎯 יעד: ${r.n}/${r.c.goal}${r.n >= r.c.goal ? ' – הושג!' : ''}`);
    if (r.top.length) L.push('📈 משתפרים: ' + r.top.map(x => `${fnm(x.s)} ${sgn(x.d)}`).join(', '));
    if (r.fin.length) L.push(`🏁 סיימו קורס: ${r.fin.length}`);
    for (const e of r.exams) L.push(`📝 ${e.x.title}: ממוצע ${avg(e.sc)} (${e.sc.length} הגישו)`);
    if (r.idle.length) L.push(`💤 לא למדו כל השבוע: ${r.idle.length}${r.idle.length <= 5 ? ' (' + r.idle.map(x => fnm(x.s)).join(', ') + ')' : ''}`);
  }
  return reps.length ? L.join('\n') : '';
}
function weekCard() {
  const reps = [...S.classes].map(c => weekRep(c, sunOf(now()))).filter(r => r.all); if (!reps.length) return '';
  const a = reps.reduce((x, r) => x + r.active, 0), all = reps.reduce((x, r) => x + r.all, 0), cur = reps.reduce((x, r) => x + r.cur, 0), last = reps.reduce((x, r) => x + r.last, 0);
  return `<a class="card wkc" href="#k-week"><div class="grow"><h3>📊 סיכום השבוע</h3><small>${a}/${all} תלמידים למדו · ${cur} תשובות נכונות <b class="${cur >= last ? 'up' : 'dn'}">${sgnH(cur - last)}</b></small></div><span class="go">←</span></a>`;
}
function vTWeek(back) {
  const ws = sunOf(now()) - back * 7 * DAY, reps = [...S.classes].sort(byOrder).map(c => weekRep(c, ws)).filter(r => r.all);
  heroBand('סיכום שבועי', `${back ? 'שבוע ' : 'השבוע · '}${dShort(ws)}–${dShort(ws + 6 * DAY)}${back ? '' : ' (עד עכשיו)'}`, null, COURSES.find(x => x.id === 'e-power'));
  const nav = `<div class="acts" style="justify-content:space-between;margin:16px 0 4px"><a class="btn ghost sm" href="#k-week${back + 1}">→ שבוע קודם</a>${back ? `<a class="btn ghost sm" href="#k-week${back > 1 ? back - 1 : ''}">שבוע הבא ←</a>` : ''}</div>`;
  const card = r => `<div class="card"><h3>${esc(r.c.name)}</h3>
    <div class="celstats" style="justify-content:flex-start;margin:4px 0 8px"><div><b>${r.active}/${r.all}</b><small>למדו</small></div><div><b>${r.cur}</b><small>תשובות נכונות</small></div><div><b class="${r.cur >= r.last ? 'up' : 'dn'}">${sgnH(r.cur - r.last)}</b><small>משבוע קודם</small></div>${r.c.goal ? `<div><b>${r.n}/${r.c.goal}</b><small>יעד</small></div>` : ''}</div>
    ${r.top.length ? `<p class="wl">📈 <b>משתפרים:</b> ${r.top.map(x => `<a href="#s-${esc(x.s.id)}">${esc(fnm(x.s))}</a> ${sgnH(x.d)}`).join(' · ')}</p>` : ''}
    ${r.fin.length ? `<p class="wl">🏁 <b>סיימו קורס:</b> ${r.fin.map(([st, t]) => `${esc(fnm(st))} (${esc(t)})`).join(' · ')}</p>` : ''}
    ${r.exams.map(e => `<p class="wl">📝 <b>${esc(e.x.title)}:</b> ממוצע ${avg(e.sc)} · ${e.sc.length} הגישו</p>`).join('')}
    ${r.subs ? `<p class="wl">📤 <b>הגשות:</b> ${r.subs}</p>` : ''}
    ${r.idle.length ? `<p class="wl">💤 <b>לא למדו כל השבוע (${r.idle.length}):</b> ${r.idle.map(x => `<a href="#s-${esc(x.s.id)}">${esc(fnm(x.s))}</a>`).join(' · ')}</p>` : '<p class="wl">✅ כל התלמידים למדו השבוע</p>'}
    <details class="more"><summary>לפי תלמיד</summary>${[...r.rows].sort((a, b) => b.cur - a.cur).map(x => `<a class="row" href="#s-${esc(x.s.id)}"><div class="grow"><b>${esc(x.s.name)}</b><br><small>${x.days} ימי למידה · ${x.cur} נכונות (שבוע קודם ${x.last})</small></div><span class="pill ${x.d > 0 ? 'ok' : x.cur ? 'mid' : 'wait'}">${sgnH(x.d)}</span></a>`).join('')}</details></div>`;
  return `<div class="tbody">${nav}${reps.map(card).join('') || '<div class="card empty">אין עדיין תלמידים.</div>'}
    <div class="acts">${S.notify?.topic ? `<button class="btn or sm" data-act="weekSend" data-id="${ws}">📲 שליחה לטלפון</button>` : `<button class="btn ghost sm" data-act="settings">להפעלת התראות</button>`}<button class="btn ghost sm" data-act="weekCopy" data-id="${ws}">העתקה (לוואטסאפ)</button></div>
    <p class="mute"><small>בתחילת כל שבוע, בפעם הראשונה שפותחים את האפליקציה כמורה, הסיכום של השבוע שעבר נשלח לטלפון${S.notify?.topic ? '' : ' (אחרי שמפעילים התראות)'}.</small></p></div>`;
}
/* ---------- דוח חודשי: לכיתה, ולכל תלמיד (להדפסה, PDF, או שליחה להורים) ---------- */
const monthOf = back => { const d = new Date(now()); d.setHours(0, 0, 0, 0); d.setDate(1); d.setMonth(d.getMonth() - back); const ms = d.getTime(); d.setMonth(d.getMonth() + 1); const me = d.getTime(); d.setMonth(d.getMonth() - 2); return { ms, me, pms: d.getTime() }; };
const monthName = t => new Date(t).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
const ymKey = t => { const d = new Date(t); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0'); };
function stuMonth(uid, back) {
  const { ms, me, pms } = monthOf(back), inM = t => t >= ms && t < me, inP = t => t >= pms && t < ms;
  let ans = 0, ok = 0;
  for (const r of S.runs) if (r.uid === uid) {
    if (S.exams.some(x => x.id === r.lessonId)) continue; // במבחן אין משוב, הוא נספר בנפרד
    for (const [k, v] of Object.entries(r.res || {})) if (/^[qcx]\d+$/.test(k) && v && typeof v === 'object' && inM(v.at || r.at || 0)) { ans++; if (v.ok) ok++; }
    for (const x of [...(r.res?.rv || []), ...bnAns(r)]) if (inM(x.at || 0)) { ans++; if (x.ok) ok++; }
  }
  const ts = okTimes(uid), cur = ts.filter(inM).length, last = ts.filter(inP).length;
  const dayList = [...activeDays(uid)].filter(k => inM(new Date(k + 'T12:00').getTime())).sort();
  let best = 0, run = 0, prev = null; for (const k of dayList) { const t = new Date(k + 'T12:00').getTime(); run = prev && Math.round((t - prev) / DAY) <= (new Date(prev).getDay() === 5 ? 2 : 1) ? run + 1 : 1; best = Math.max(best, run); prev = t; }
  const lastAt = l => Math.max(0, ...(l.qs || []).map((_, i) => runOf(l.id, uid)?.res?.['q' + i]?.at || 0));
  const fin = S.lessons.filter(l => l.pages && (l.assigned || []).includes(uid) && lessonStatus(l, uid).done && inM(lastAt(l))).map(l => l.title);
  const exams = S.exams.map(x => ({ t: x.title, u: runOf(x.id, uid)?.res?.sub })).filter(e => e.u && inM(e.u.at || 0)).map(e => ({ t: e.t, sc: e.u.score }));
  const subs = S.subs.filter(u => u.uid === uid && inM(u.at || 0)), rev = subs.filter(u => u.status === 'reviewed' && typeof u.score === 'number');
  const tags = {}; for (const u of rev) for (const g of u.errors || []) tags[g] = (tags[g] || 0) + 1;
  return { ms, me, days: dayList.length, best, ans, ok, acc: ans ? Math.round(ok / ans * 100) : null, cur, last, d: cur - last, fin, exams, subs: subs.length, subAvg: avg(rev.map(u => u.score)), tags: Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 3) };
}
// משפט פתיחה חם ומדויק לפי הנתונים
function monthLine(s, m) {
  const f = fnm(s);
  if (!m.days && !m.ans && !m.subs) return `${f} לא למד/ה באפליקציה החודש.`;
  const parts = [`${f} למד/ה ${m.days} ${m.days === 1 ? 'יום' : 'ימים'} החודש`];
  if (m.cur) parts.push(m.cur === 1 ? 'ענה/תה נכון על שאלה אחת' : `ענה/תה נכון על ${m.cur} שאלות`);
  let t = parts.join(' ו') + '.';
  if (m.last && m.d > 0) t += ` זה שיפור של ${m.d} לעומת החודש הקודם.`; else if (m.d < 0 && m.last) t += ` בחודש הקודם היו ${m.last}.`;
  if (m.fin.length) t += ` סיים/ה ${m.fin.length === 1 ? 'קורס אחד' : m.fin.length + ' קורסים'}.`;
  return t;
}
function monthText(s, m, note) {
  const L = [`דוח חודשי · ${s.name} · ${monthName(m.ms)}`, '', monthLine(s, m), '',
    `📅 ימי למידה: ${m.days}${m.best > 1 ? ` (רצף הכי ארוך: ${m.best})` : ''}`, `✅ תשובות נכונות: ${m.cur} (${sgn(m.d)} מהחודש הקודם)`];
  if (m.acc != null) L.push(`🎯 דיוק בתרגול: ${m.acc}% (${m.ok} מתוך ${m.ans})`);
  if (m.fin.length) L.push(`🏁 קורסים שהושלמו: ${m.fin.join(', ')}`);
  for (const e of m.exams) L.push(`📝 ${e.t}: ${e.sc}`);
  if (m.subAvg != null) L.push(`📤 תרגילים פתוחים: ${m.subs}, ציון ממוצע ${m.subAvg}`);
  if (m.tags.length) L.push(`🔎 כדאי לחזק: ${m.tags.map(x => x[0]).join(', ')}`);
  if (note) L.push('', `הערת המורה: ${note}`);
  return L.join('\n');
}
function monthCardHtml(s, m, note, teacherView, c) {
  const tiles = [[m.days, 'ימי למידה'], [m.cur, 'תשובות נכונות'], [sgnH(m.d), 'מהחודש הקודם', m.d >= 0 ? 'up' : 'dn'], [m.acc != null ? m.acc + '%' : '–', 'דיוק בתרגול'], [m.best || 0, 'רצף הכי ארוך']];
  return `<section class="card mrep"><div class="mhead"><div><h3>${esc(s.name)}</h3><small class="mute">${esc(c?.name || '')} · ${esc(monthName(m.ms))}</small></div><span class="mlogo">מסלול למידה</span></div>
    <p class="mline">${esc(monthLine(s, m))}</p>
    <div class="celstats mtiles">${tiles.map(([v, l, cl]) => `<div><b class="${cl || ''}">${v}</b><small>${l}</small></div>`).join('')}</div>
    ${m.fin.length ? `<p class="wl">🏁 <b>קורסים שהושלמו:</b> ${m.fin.map(esc).join(' · ')}</p>` : ''}
    ${m.exams.length ? `<p class="wl">📝 <b>מבחנים:</b> ${m.exams.map(e => `${esc(e.t)} <b>${e.sc}</b>`).join(' · ')}</p>` : ''}
    ${m.subAvg != null ? `<p class="wl">📤 <b>תרגילים פתוחים:</b> ${m.subs}, ציון ממוצע <b>${m.subAvg}</b></p>` : m.subs ? `<p class="wl">📤 <b>תרגילים פתוחים:</b> ${m.subs} (ממתינים לבדיקה)</p>` : ''}
    ${m.tags.length ? `<p class="wl">🔎 <b>כדאי לחזק:</b> ${m.tags.map(x => esc(x[0])).join(' · ')}</p>` : ''}
    ${teacherView ? `<label for="mn-${esc(s.id)}" class="noprint">הערה של המורה <small>(תופיע בדוח ובהעתקה)</small></label><textarea id="mn-${esc(s.id)}" class="mnote noprint" data-uid="${esc(s.id)}" data-ym="${ymKey(m.ms)}" maxlength="600" placeholder="למשל: התקדמות יפה בלולאות. כדאי לתרגל עוד מערכים.">${esc(note || '')}</textarea>${note ? `<p class="wl printonly"><b>הערת המורה:</b> ${esc(note)}</p>` : ''}` : note ? `<p class="wl"><b>הערת המורה:</b> ${esc(note)}</p>` : ''}
  </section>`;
}
const mNote = (uid, ms) => S.notes['mrep_' + uid + '_' + ymKey(ms)]?.t || '';
const monthNav = (base, back) => `<div class="acts noprint" style="justify-content:space-between;margin:16px 0 4px"><a class="btn ghost sm" href="#${base}${back + 1}">→ חודש קודם</a>${back ? `<a class="btn ghost sm" href="#${base}${back > 1 ? back - 1 : 0}">חודש הבא ←</a>` : ''}</div>`;
function vTMonth(back) {
  const { ms, me, pms } = monthOf(back), reps = [...S.classes].sort(byOrder).map(c => weekRep(c, ms, me, pms)).filter(r => r.all);
  heroBand('דוח חודשי', `${monthName(ms)}${back ? '' : ' (עד עכשיו)'}`, null, COURSES.find(x => x.id === 'e-power'));
  const card = r => `<div class="card"><h3>${esc(r.c.name)}</h3>
    <div class="celstats" style="justify-content:flex-start;margin:4px 0 8px"><div><b>${r.active}/${r.all}</b><small>למדו</small></div><div><b>${r.cur}</b><small>תשובות נכונות</small></div><div><b class="${r.cur >= r.last ? 'up' : 'dn'}">${sgnH(r.cur - r.last)}</b><small>מהחודש הקודם</small></div></div>
    ${r.top.length ? `<p class="wl">📈 <b>משתפרים:</b> ${r.top.map(x => `${esc(fnm(x.s))} ${sgnH(x.d)}`).join(' · ')}</p>` : ''}
    ${r.exams.map(e => `<p class="wl">📝 <b>${esc(e.x.title)}:</b> ממוצע ${avg(e.sc)} · ${e.sc.length} הגישו</p>`).join('')}
    ${r.idle.length ? `<p class="wl">💤 <b>לא למדו כל החודש (${r.idle.length}):</b> ${r.idle.map(x => esc(fnm(x.s))).join(' · ')}</p>` : ''}
    <div class="acts"><a class="btn or sm" href="#k-mcls-${esc(r.c.id)}-${back}">📄 דוחות התלמידים (להדפסה)</a></div>
    <details class="more"><summary>דוח לכל תלמיד</summary>${[...r.rows].sort((a, b) => b.cur - a.cur).map(x => `<a class="row" href="#k-mrep-${esc(x.s.id)}-${back}"><div class="grow"><b>${esc(x.s.name)}</b><br><small>${x.days} ימי למידה · ${x.cur} נכונות</small></div><span class="pill ${x.d > 0 ? 'ok' : x.cur ? 'mid' : 'wait'}">${sgnH(x.d)}</span></a>`).join('')}</details></div>`;
  return `<div class="tbody">${monthNav('k-month', back)}${reps.map(card).join('') || '<div class="card empty">אין עדיין תלמידים.</div>'}
    <p class="mute"><small>בתחילת כל חודש, בפעם הראשונה שפותחים את האפליקציה כמורה, סיכום החודש שעבר נשלח לטלפון${S.notify?.topic ? '' : ' (אחרי שמפעילים התראות)'}.</small></p></div>`;
}
function vTMonthRep(uid, back) {
  const s = find('users', uid); if (!s) return vTeacherHome(); const c = find('classes', s.classId), m = stuMonth(uid, back);
  band([['home', 'ראשי'], ['k-month' + (back || ''), 'דוח חודשי'], ['s-' + uid, s.name]], 'דוח חודשי', `${s.name} · ${monthName(m.ms)}`);
  return `<div class="tbody">${monthNav(`k-mrep-${uid}-`, back)}${monthCardHtml(s, m, mNote(uid, m.ms), true, c)}
    <div class="acts noprint"><button class="btn or sm" data-act="mPrint">🖨️ הדפסה / PDF</button><button class="btn ghost sm" data-act="mCopy" data-id="${esc(uid)}" data-b="${back}">העתקה (לוואטסאפ להורים)</button></div></div>`;
}
function vTMonthClass(cid, back) {
  const c = find('classes', cid); if (!c) return vTeacherHome(); const { ms } = monthOf(back), studs = classStudents(cid);
  band([['home', 'ראשי'], ['k-month' + (back || ''), 'דוח חודשי']], 'דוחות חודשיים · ' + c.name, monthName(ms));
  return `<div class="tbody">${monthNav(`k-mcls-${cid}-`, back)}<div class="acts noprint"><button class="btn or sm" data-act="mPrint">🖨️ הדפסת כל הדוחות / PDF</button></div><p class="mute noprint"><small>כל דוח מודפס בעמוד נפרד. אפשר לכתוב הערה לכל תלמיד, והיא נשמרת.</small></p>
    ${studs.map(s => monthCardHtml(s, stuMonth(s.id, back), mNote(s.id, ms), true, c)).join('') || '<div class="card empty">אין תלמידים בכיתה.</div>'}</div>`;
}
function vMyMonth(back) {
  const uid = auth.currentUser.uid, p = S.profile, m = stuMonth(uid, back);
  band([['home', 'המסלול שלי']], 'החודש שלי', monthName(m.ms) + (back ? '' : ' (עד עכשיו)'));
  return `<div class="tbody">${monthNav('m-', back)}${monthCardHtml({ ...p, id: uid }, m, '', false, S.myClass)}</div>`;
}
function myMonthCard(uid) { const m = stuMonth(uid, 0); if (!m.days && !m.ans) return '';
  return `<a class="card wkc" href="#m-0"><div class="grow"><h3>📅 החודש שלי</h3><small>${m.days} ימי למידה · ${m.cur} תשובות נכונות${m.acc != null ? ` · דיוק ${m.acc}%` : ''}</small></div><span class="go">←</span></a>`; }
let noteT = null;
document.addEventListener('input', ev => { const t = ev.target; if (!t.matches?.('textarea.mnote')) return; clearTimeout(noteT); const uid = t.dataset.uid, ym = t.dataset.ym, v = t.value.trim().slice(0, 600);
  noteT = setTimeout(() => { const id = 'mrep_' + uid + '_' + ym; S.notes[id] = { ...(S.notes[id] || {}), t: v }; setDoc(doc(db, 'notes', id), { t: v, at: now() }, { merge: true }).catch(err => console.warn('month note', err)); }, 600); });
async function monthlyPush() {
  if (!S.notify?.topic || !S.got.runs || !S.got.lessons || !S.got.subs || !S.got.users || monthlyPush.done) return;
  const { ms, me, pms } = monthOf(1); if ((S.notify.monthSent || 0) >= ms) return;
  monthlyPush.done = true; const reps = [...S.classes].sort(byOrder).map(c => weekRep(c, ms, me, pms)).filter(r => r.all); if (!reps.length) return;
  const L = [`דוח חודשי · ${monthName(ms)}`]; for (const r of reps) { L.push('', `${r.c.name}: ${r.active}/${r.all} תלמידים למדו · ${r.cur} תשובות נכונות (${sgn(r.cur - r.last)} מהחודש הקודם)`); if (r.top.length) L.push('📈 משתפרים: ' + r.top.map(x => `${fnm(x.s)} ${sgn(x.d)}`).join(', ')); if (r.idle.length) L.push(`💤 לא למדו כל החודש: ${r.idle.length}`); }
  L.push('', 'הדוחות לכל תלמיד (להדפסה או להורים) נמצאים באפליקציה: ציונים ← דוח חודשי.');
  try { await setDoc(doc(db, 'config', notifyId()), { monthSent: ms }, { merge: true }); S.notify.monthSent = ms; await ntfy(S.notify.topic, 'דוח חודשי – מסלול למידה', L.join('\n')); } catch (err) { console.warn('monthly', err); }
}
async function weeklyPush() {
  if (!S.notify?.topic || !S.got.runs || !S.got.lessons || !S.got.subs || !S.got.users || weeklyPush.done) return;
  const ws = sunOf(now()), prev = ws - 7 * DAY; if ((S.notify.weekSent || 0) >= prev) return;
  weeklyPush.done = true; const txt = weekText(prev); if (!txt) return;
  try { await setDoc(doc(db, 'config', notifyId()), { weekSent: prev }, { merge: true }); S.notify.weekSent = prev; await ntfy(S.notify.topic, 'סיכום שבועי – מסלול למידה', txt); } catch (err) { console.warn('weekly', err); }
}

async function teacherWork() {
  if (!teacher || working || !S.got.subs || !S.got.keys || !S.got.exercises) return;
  working = true;
  try {
    const touched = new Set();
    for (const u of S.subs.filter(u => u.status !== 'reviewed' && isAuto(u.type) && !tried.has('g' + u.id))) {
      tried.add('g' + u.id);
      const e = find('exercises', u.exerciseId), k = S.keys['ex_' + u.exerciseId], sc = e && grade(u.type, k?.answer, u.answer);
      if (sc == null) continue;
      const points = e.points ?? 10, data = { status: 'reviewed', score: sc, points, earned: Math.round(sc / 100 * points * attemptFactor(u.attempt || 1)), errors: sc < 100 && e.tag ? [e.tag] : [], reviewedAt: Date.now(), auto: true };
      try { await updateDoc(doc(db, 'subs', u.id), data); Object.assign(u, data); touched.add(u.uid); pushTo([u.uid], '✅ התרגיל נבדק', `${e.title}: ציון ${sc}`, '#f-' + u.id); } catch (err) { console.warn('auto grade', err); }
    }
    for (const uid of touched) await recalcPoints(uid);
    if (S.got.runs && S.got.lessons && S.got.users) for (const s of S.users.filter(u => u.status === 'approved' && (u.cpts || 0) !== lessonPtsOf(u.id))) { try { await recalcPoints(s.id); } catch (err) { console.warn('points', err); } }
  } finally { working = false; }
  weeklyPush(); monthlyPush();
}

/* ---------- actions ---------- */
async function recalcPoints(uid) {
  const best = {}; for (const u of S.subs) if (u.uid === uid && u.status === 'reviewed') best[u.exerciseId] = Math.max(best[u.exerciseId] ?? 0, u.earned ?? 0);
  const total = Object.values(best).reduce((a, b) => a + b, 0), c = S.got.runs && S.got.lessons ? lessonPtsOf(uid) : (find('users', uid)?.cpts || 0);
  await updateDoc(doc(db, 'users', uid), { points: total + c, cpts: c });
}
const A = {
  async needHelp() {
    const uid = auth.currentUser.uid, box = !sheet.hidden ? sbody : document.querySelector('#prIn')?.closest('.card');
    const ctx = box ? [box.querySelector('.q')?.innerText, box.querySelector('pre')?.innerText].filter(Boolean).join('\n\n').trim().slice(0, 1200) : '', where = liveWhereNow();
    try { await stuWrite(d => setDoc(doc(db, 'sessions', uid), d, { merge: true }), { uid, classId: S.profile.classId, name: S.profile.name, status: 'help', help: now(), where, ctx, sAt: now() }); }
    catch (err) { console.warn(err); return toast(isDenied(err) ? 'הבקשה לא נשלחה: המורה צריך לעדכן את חוקי האבטחה' : 'הבקשה לא נשלחה. בדקו את החיבור.'); }
    notifyT('help', '✋ ' + fname() + ' מבקש/ת עזרה', where + (ctx ? '\n' + ctx.slice(0, 200) : ''));
    toast('המורה קיבל את הבקשה. אפשר כבר לכתוב על הלוח.');
    if (!sheet.hidden) { sheet.hidden = true; sbody.innerHTML = ''; } location.hash = 'b';
  },
  setGoal(cid) { const cls = [...S.classes].sort(byOrder);
    openSheet('🎯 יעד שבועי', `<p class="mute" style="margin-top:0">כמה שאלות הכיתה צריכה לפתור יחד השבוע? נספרות שאלות תרגול, שאלות סיום, חזרות והגשות. היעד מתחיל מחדש בכל יום ראשון.</p>
      <label for="g-c">כיתה</label><select id="g-c">${cls.map(c => `<option value="${esc(c.id)}"${c.id === cid ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <label for="g-n">היעד</label><select id="g-n">${[0, 30, 50, 100, 150, 200, 300, 500, 800].map(v => `<option value="${v}"${(find('classes', cid)?.goal || 100) === v ? ' selected' : ''}>${v ? v + ' שאלות' : 'בלי יעד'}</option>`).join('')}</select>
      <div class="acts"><button class="btn or" data-act="saveGoal">שמירה</button></div><div class="status" role="alert"></div>`); },
  async pubStar(cid, b) { const c = find('classes', cid), uid = b.dataset.u, x = uid && improvers(cid).find(w => w.s.id === uid);
    try { await updateDoc(doc(db, 'classes', cid), { star: x ? { uid, name: x.s.name.split(' ')[0], d: x.d, wk: sunOf(now()) } : null }); if (c) c.star = x ? { uid, name: x.s.name.split(' ')[0], d: x.d, wk: sunOf(now()) } : null; render(); toast(x ? `פורסם: ${x.s.name.split(' ')[0]} הכי משתפר השבוע 🎉` : 'הפרסום בוטל'); } catch (err) { toast('השמירה נכשלה: ' + (err.code || err.message)); } },
  async weekSend(ws) { try { await ntfy(S.notify.topic, 'סיכום שבועי – מסלול למידה', weekText(+ws)); toast('נשלח לטלפון'); } catch { toast('השליחה נכשלה'); } },
  weekCopy(ws) { copy(weekText(+ws)); },
  async pushOn(_, b) { b.disabled = true; try { await pushEnable(); toast('ההתראות הופעלו'); } catch (err) { b.disabled = false; toast(err.message === 'denied' ? 'לא אישרת התראות. אפשר להפעיל בהגדרות הטלפון.' : `לא הצלחתי להפעיל התראות (${String(err.code || err.name || err.message || err).slice(0, 80)})`); console.warn(err); } refreshPushCard(); },
  async pushOff() { try { await pushDisable(); toast('ההתראות כובו בטלפון הזה'); } catch (err) { console.warn(err); } refreshPushCard(); },
  pushLater() { localStorage.setItem('pushAsk:' + auth.currentUser.uid, '1'); document.getElementById('pushcard')?.remove(); },
  pushTest() { pushTo([auth.currentUser.uid], '🔔 התראת ניסיון', 'ההתראות עובדות. ככה ייראו התראות מהאפליקציה.', '#home'); toast('נשלחה. היא תגיע בעוד רגע.'); },
  mPrint() { document.activeElement?.blur();
    for (const t of document.querySelectorAll('textarea.mnote')) { let p = t.nextElementSibling; if (!p?.classList.contains('printonly')) { p = document.createElement('p'); p.className = 'wl printonly'; t.after(p); } const v = t.value.trim(); p.innerHTML = v ? `<b>הערת המורה:</b> ${esc(v)}` : ''; }
    setTimeout(() => print(), 50); },
  mCopy(uid, b) { const s = find('users', uid), back = +b.dataset.b, m = stuMonth(uid, back); copy(monthText(s, m, document.getElementById('mn-' + uid)?.value.trim() || mNote(uid, m.ms))); },
  async saveGoal() { const cid = $('#g-c').value, g = +$('#g-n').value; try { await updateDoc(doc(db, 'classes', cid), { goal: g }); closeSheet(); toast(g ? `היעד נשמר: ${g} שאלות השבוע` : 'היעד בוטל'); } catch (err) { setStatus('השמירה נכשלה: ' + (err.code || err.message)); } },
  libSend(_, b) { const cls = [...S.classes].sort(byOrder), co = b.dataset.co; if (!cls.length) { toast('קודם צריך ליצור כיתה'); return; }
    if (cls.length === 1) return A.sendCourse(cls[0].id, { dataset: { co } });
    openSheet('לאיזו כיתה לשלוח?', `<div class="card">${cls.map(c => `<div class="row"><div class="grow"><b>${esc(c.name)}</b><br><small>${classStudents(c.id).length} תלמידים</small></div><button class="btn or sm" data-act="sendCourse" data-id="${esc(c.id)}" data-co="${esc(co)}">שליחה</button></div>`).join('')}</div>`); },

  // ---- מבחנים ----
  async exStart(id) { const ex = find('exams', id), uid = auth.currentUser.uid; if (runOf(id, uid)?.res?.start) return render();
    exState[id] = { k: 0 }; await saveRun(ex, null, null, { set: { plan: examPlan(ex, uid).map(p => p.join(':')), start: now(), a: {} } }); render(); scrollTo(0, 0); },
  async exPick(id, b) { const ex = find('exams', id), s = exState[id] || (exState[id] = { k: 0 }); b.parentElement.querySelectorAll('.opt').forEach(o => o.classList.toggle('picked', o === b)); navigator.vibrate?.(15);
    await exSave(ex, s.k, b.dataset.o); render(); },
  async exGo(id, b) { const ex = find('exams', id), s = exState[id] || (exState[id] = { k: 0 }), v = exReadInput(ex), from = s.k;
    s.k = +b.dataset.k; render(); scrollTo(0, 0); if (v != null) await exSave(ex, from, v).catch(err => { console.warn(err); toast('השמירה נכשלה'); }); },
  async exAsk(id) { const ex = find('exams', id), s = exState[id] || (exState[id] = { k: 0 }), v = exReadInput(ex); if (v != null) await exSave(ex, s.k, v);
    const r = runOf(id, auth.currentUser.uid), left = (r.res.plan || []).filter((_, j) => r.res.a?.[j] == null || String(r.res.a[j]).trim() === '').length; render();
    openSheet('הגשת המבחן', `<p style="margin-top:0">${left ? `<b>לא ענית על ${left} ${left === 1 ? 'שאלה' : 'שאלות'}.</b> ` : 'ענית על כל השאלות. '}אחרי ההגשה אי אפשר לשנות תשובות.</p><p class="mute">נשאר זמן: ${mmss(exEnd(ex, r) - now())}</p><div class="acts"><button class="btn or" data-act="exSubmit" data-id="${esc(id)}">להגיש עכשיו</button><button class="btn ghost" data-act="closeSheet">חזרה למבחן</button></div>`); },
  async exSubmit(id, b, auto) { const ex = find('exams', id), uid = auth.currentUser.uid, r = runOf(id, uid); if (!r || r.res.sub || exBusy) return; exBusy = true;
    try { const s = exState[id]; if (s && $('#prIn')) { const v = exReadInput(ex); if (v != null) r.res.a = { ...(r.res.a || {}), [s.k]: v }; }
      const g = exGrade(planOf(r), r.res.a); await saveRun(ex, null, null, { set: { a: r.res.a || {}, sub: { at: now(), score: g.score, ok: g.ok, auto: !!auto } } });
      if (!sheet.hidden) closeSheet(); delete exState[id]; toast(auto ? `הזמן נגמר והמבחן הוגש. הציון: ${g.score}` : `המבחן הוגש. הציון: ${g.score}`); render(); scrollTo(0, 0); }
    finally { exBusy = false; } },
  examForm(cid, b) { const x = b.dataset.x ? find('exams', b.dataset.x) : null, u = b.dataset.u, cs = new Set(x?.courses || (u ? S.lessons.filter(l => l.course && (l.assigned || []).includes(u) && lessonStatus(l, u).done).map(l => l.course) : []));
    const subs = [...new Set(COURSES.filter(co => PRACTICE[co.id]).map(co => co.subject || 'C#'))];
    openSheet(x ? 'עריכת מבחן' : 'מבחן חדש', `<label for="x-title">שם המבחן</label><input id="x-title" value="${esc(x?.title || (u ? 'תרגול מסכם לבגרות' : 'מבחן בסגנון בגרות'))}">
      <label>נושאים <small>(אפשר כמה)</small></label>${subs.map(sb => `<p class="mute" style="margin:8px 0 4px"><b>${esc(sb === 'C#' ? 'תכנות ב-C#' : sb)}</b></p><div class="checks">${COURSES.filter(co => PRACTICE[co.id] && (co.subject || 'C#') === sb).map(co => `<label class="check"><input type="checkbox" name="xc" value="${esc(co.id)}"${cs.has(co.id) ? ' checked' : ''}><span>${esc(co.title)}</span></label>`).join('')}</div>`).join('')}
      <div class="grid2"><div><label for="x-n">מספר שאלות</label><select id="x-n">${[5, 8, 10, 12, 15, 20].map(v => `<option${(x?.n || 10) === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
      <div><label for="x-m">זמן (דקות)</label><select id="x-m">${[10, 15, 20, 30, 45, 60, 90].map(v => `<option${(x?.mins || 30) === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div></div>
      <label class="switch"><input type="checkbox" id="x-sol"${x?.showSol === false ? '' : ' checked'}><span>אחרי ההגשה התלמיד רואה פתרונות מלאים</span></label>
      <label>מי נבחן</label>${studentPicker(cid, new Set(x?.assigned || (u ? [u] : classStudents(cid).map(s => s.id))))}
      <div class="acts"><button class="btn or" data-act="saveExam" data-id="${esc(cid)}" data-x="${esc(x?.id || '')}">${x ? 'שמירה' : 'שליחה לתלמידים'}</button></div><div class="status" role="alert"></div>`); },
  async saveExam(cid, b) { const courses = [...sbody.querySelectorAll('input[name=xc]:checked')].map(i => i.value), title = val('x-title'), assigned = pickedStudents(), lid = b.dataset.x;
    if (!title) return setStatus('צריך שם למבחן'); if (!courses.length) return setStatus('בחר לפחות נושא אחד'); if (!assigned.length) return setStatus('בחר תלמידים');
    const old = lid && find('exams', lid), data = { kind: 'exam', title, courses, n: +$('#x-n').value, mins: +$('#x-m').value, showSol: $('#x-sol').checked, assigned, classId: cid, sentAt: sentFor(old, assigned), open: old ? old.open !== false : true };
    b.disabled = true;
    try { let id = lid; if (lid) await updateDoc(doc(db, 'lessons', lid), data); else id = (await addDoc(collection(db, 'lessons'), { ...data, at: Date.now() })).id;
      closeSheet(); location.hash = 't-' + id; toast(lid ? 'נשמר' : `המבחן נשלח ל-${assigned.length} תלמידים`); }
    catch (err) { b.disabled = false; setStatus(isDenied(err) ? 'צריך לעדכן את חוקי האבטחה ב-Firebase.' : 'השמירה נכשלה: ' + (err.code || err.message)); } },
  async examOpen(id) { const ex = find('exams', id); await updateDoc(doc(db, 'lessons', id), { open: ex.open === false }); toast(ex.open === false ? 'המבחן נפתח מחדש' : 'המבחן נסגר. מי שבאמצע, המבחן שלו יוגש כשיפתח את האפליקציה.'); },
  async delExam(id, b) { if (!sure(b)) return; const ex = find('exams', id), batch = writeBatch(db);
    S.runs.filter(r => r.lessonId === id).forEach(r => batch.delete(doc(db, 'lessonRuns', r.id))); batch.delete(doc(db, 'lessons', id)); await batch.commit(); location.hash = 'c-' + (ex?.classId || ''); },
  exportExam(id) { const ex = find('exams', id), rows = examRows(ex), cs = ex.courses || [];
    downloadCSV(`${ex.title} - ${find('classes', ex.classId)?.name || ''}`, [['שם', 'שם משתמש', 'ציון', 'נכונות', 'שאלות', 'הוגש', 'זמן (דקות)', ...cs.map(c => 'נושא: ' + coTitle(c) + ' (%)')],
      ...rows.map(w => { const per = cs.map(c => { let a = 0, n = 0; w.plan.forEach(([cc], k) => { if (cc === c) { n++; if (w.sub?.ok?.[k]) a++; } }); return w.sub && n ? Math.round(a / n * 100) : ''; });
        return [w.s.name, w.s.username, w.sub ? w.sub.score : w.st === 'run' ? 'באמצע' : 'לא התחיל', w.sub ? w.sub.ok.filter(Boolean).length : '', w.plan.length || ex.n, w.sub ? date(w.sub.at) : '', w.sub ? Math.round((Math.min(w.sub.at, exEnd(ex, w.r)) - w.r.res.start) / 60000) : '', ...per]; })]); },
  exportGrades(cid) { downloadCSV(`ציונים - ${find('classes', cid)?.name || ''} - ${new Date().toLocaleDateString('he-IL').replace(/\./g, '-')}`, gradeRows(cid)); },
  closeSheet() { closeSheet(); },

  close: closeSheet,
  tab(id) { tab = id; render(); },
  async logout() {
    try { await Promise.race([waitForPendingWrites(db), new Promise((_, j) => setTimeout(j, navigator.onLine ? 6000 : 1500))]); }
    catch { if (!confirm('יש שינויים שעוד לא נשלחו, כי אין אינטרנט. אם תצאו עכשיו הם יימחקו. לצאת בכל זאת?')) return; }
    await signOut(auth); await wipeLocal(); location.hash = 'login'; location.reload(); },
  qcAdd(t, b) { const ta = document.getElementById(b.closest('.qc').dataset.t); if (!ta) return; ta.value = ta.value.trim() ? ta.value.trim() + '\n' + t : t; ta.focus(); },
  async qcSave(_, b) { const box = b.closest('.qc'), tid = box.dataset.t, t = (document.getElementById(tid)?.value || '').trim();
    if (!t) return toast('כתבו קודם משוב בתיבה, ואז שמרו אותו');
    const list = qcList(), has = list.includes(t), next = has ? list.filter(x => x !== t) : [t, ...list].slice(0, 30);
    try { await setDoc(doc(db, 'notes', qcId()), { list: next, at: Date.now() }); S.notes[qcId()] = { list: next }; box.outerHTML = qcChips(tid); toast(has ? 'ההערה הוסרה מהרשימה' : 'נשמר כהערה מוכנה ⭐'); }
    catch (err) { toast(isDenied(err) ? 'צריך לעדכן את חוקי האבטחה.' : 'השמירה נכשלה'); } },
  dueForm(lid) { const l = find('lessons', lid);
    openSheet('תאריך הגשה: ' + l.title, `${dueInput(l)}<p class="mute">יומיים לפני התאריך התלמידים יראו תזכורת במסך הראשי, ואתה תראה כאן מי עוד לא סיים.</p>
      <div class="acts"><button class="btn or" data-act="dueSave" data-id="${esc(lid)}">שמירה</button>${l.due ? `<button class="btn ghost" data-act="dueClear" data-id="${esc(lid)}">ביטול התאריך</button>` : ''}</div><div class="status" role="alert"></div>`); },
  async dueSave(lid) { const due = dueVal(); if (!due) return setStatus('בחרו תאריך.'); try { await updateDoc(doc(db, 'lessons', lid), { due }); closeSheet(); toast('נשמר: ' + dueTxt(due)); } catch (err) { setStatus('השמירה נכשלה'); } },
  async dueClear(lid) { try { await updateDoc(doc(db, 'lessons', lid), { due: null }); closeSheet(); toast('התאריך בוטל'); } catch { setStatus('השמירה נכשלה'); } },
  annForm(cid) { const c = find('classes', cid);
    openSheet('הודעה לכל הכיתה', `<p class="mute" style="margin-top:0">ההודעה תופיע בראש המסך של כל התלמידים ב${esc(c.name)}, עד שיסמנו "הבנתי".</p>
      <label for="an-t">ההודעה</label><textarea id="an-t" maxlength="400" style="min-height:100px" placeholder="למשל: מחר מבחן על לולאות. לחזור על קורס לולאת for.">${esc(c.ann?.t || '')}</textarea>
      <div class="acts"><button class="btn or" data-act="annSave" data-id="${esc(cid)}">שליחה לכיתה</button>${c.ann?.t ? `<button class="btn ghost" data-act="annClear" data-id="${esc(cid)}">הסרת ההודעה</button>` : ''}</div><div class="status" role="alert"></div>`); },
  async annSave(cid) { const t = val('an-t').slice(0, 400); if (!t) return setStatus('כתבו הודעה.'); try { await updateDoc(doc(db, 'classes', cid), { ann: { t, at: Date.now() } }); pushTo(classStudents(cid).map(x => x.id), '📣 הודעה מהמורה', t.slice(0, 160), '#home'); closeSheet(); toast('ההודעה נשלחה לכיתה'); } catch { setStatus('השליחה נכשלה'); } },
  async annClear(cid) { try { await updateDoc(doc(db, 'classes', cid), { ann: null }); closeSheet(); toast('ההודעה הוסרה'); } catch { setStatus('השמירה נכשלה'); } },
  annSeen(cid) { try { localStorage.setItem('ann_' + cid, String(S.myClass?.ann?.at || '')); } catch {} render(); },
  setTheme(k, b) { try { localStorage.setItem('theme', k); } catch {} window.applyTheme?.(); b.closest('.seg')?.querySelectorAll('button').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); },
  account() {
    const who = teacher ? (isAdmin ? teacherInfo?.name : myT?.name) : (S.profile?.name || myT?.name || '');
    openSheet('החשבון שלי', `<section class="card"><b>${esc(who || '')}</b><p class="mute" style="margin:4px 0 8px" dir="ltr">@${esc(auth.currentUser.email.split('@')[0])}</p>
      <div class="acts"><button class="btn ghost sm" data-act="logout">יציאה</button><a class="btn ghost sm" href="privacy.html" target="_blank">מדיניות פרטיות</a><a class="btn ghost sm" href="terms.html" target="_blank">תנאי שימוש</a></div></section>${themeCard()}${pushCard('student')}
      <section class="card danger"><b>🗑️ מחיקת החשבון</b>${isAdmin ? `<p class="mute" style="margin:8px 0 0">אתה מנהל האפליקציה, ולכן אי אפשר למחוק את החשבון שלך מכאן: בלעדיו אף מורה לא יוכל להיות מאושר. אפשר למחוק כיתות ותלמידים אחד-אחד.</p>`
        : `<p style="margin:8px 0 8px">${teacher ? 'יימחקו לצמיתות החשבון, כל הכיתות, התלמידים ברשימות שלך, ההגשות, החומר שהעלית והמשובים. לתלמידים יישאר חשבון, והם יוכלו להצטרף לכיתה אחרת.' : 'יימחקו לצמיתות החשבון, ההגשות, ההתקדמות, המשובים והשיחות עם המורה. אי אפשר לשחזר אחר כך.'}</p>
        <label for="del-pass">כדי לאשר, הקלידו את הסיסמה</label><input id="del-pass" type="password" autocomplete="current-password">
        <div class="acts"><button class="btn danger" data-act="deleteAccount">מחיקת החשבון לצמיתות</button></div>`}<div class="status" id="del-status"></div></section>`);
  },
  async deleteAccount(_, b) {
    const st = document.getElementById('del-status'), pass = val('del-pass'), u = auth.currentUser;
    if (!pass) return (st.textContent = 'הקלידו את הסיסמה.');
    if (!navigator.onLine) return (st.textContent = 'כדי למחוק את החשבון צריך חיבור לאינטרנט.');
    b.disabled = true; st.textContent = 'בודק את הסיסמה…';
    try { await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, pass)); }
    catch (err) { b.disabled = false; return (st.textContent = authErr(err)); }
    st.textContent = 'מוחק…'; deleting = true; strict = true;
    try {
      if (teacher) await wipeTeacher(u.uid); else if (myT) await deleteDoc(doc(db, 'teachers', u.uid)); else await wipeStudent(u.uid, false);
      await deleteUser(u); strict = false;
    } catch (err) { console.warn(err); b.disabled = false; deleting = false; strict = false; return (st.textContent = isDenied(err) ? 'המחיקה נחסמה: מנהל האפליקציה צריך לעדכן את חוקי האבטחה. נסו שוב מאוחר יותר.' : 'המחיקה לא הושלמה. בדקו את החיבור ונסו שוב.'); }
    closeSheet(); await wipeLocal(); location.hash = 'login'; sessionStorage.setItem('deleted', '1'); location.reload();
  },
  async approve(id) { await updateDoc(doc(db, 'users', id), { status: 'approved', approvedAt: Date.now() }); toast('אושר'); },
  forgot() { openSheet('שכחתי שם משתמש או סיסמה', `<p><b>שכחתי את שם המשתמש</b><br>פנו למורה. המורה רואה את שם המשתמש שלכם ברשימת הכיתה.</p>
    <p><b>שכחתי את הסיסמה</b></p><ol style="padding-inline-start:24px;margin:0 0 16px"><li>לחצו "הרשמה" ופתחו חשבון חדש עם <b>שם משתמש חדש</b>.</li><li>כתבו את <b>אותו שם מלא</b> שהיה לכם, ואת קוד הכיתה.</li><li>בקשו מהמורה לבחור "שחזור". כל הנקודות והתשובות שלכם יעברו לחשבון החדש.</li></ol>
    <div class="acts"><a class="btn or wide" href="#signup" data-act="closeForgot">להרשמה</a></div>`); },
  closeForgot() { sheet.hidden = true; sbody.innerHTML = ''; location.hash = 'signup'; },
  recover(id) { const u = find('users', id), olds = classStudents(u.classId), twin = olds.find(o => sameName(o.name, u.name));
    openSheet('שחזור חשבון', `<p class="mute" style="margin-top:0"><b>${esc(u.name)}</b> <span dir="ltr">@${esc(u.username)}</span> פתח חשבון חדש. בחר את החשבון הישן שלו. הנקודות והתשובות יעברו לחשבון החדש, והחשבון הישן ייסגר.</p>
      ${[...olds].sort((a, b) => (b === twin) - (a === twin)).map(o => `<button class="row" style="width:100%;text-align:start;background:none;border:0;border-bottom:1px solid #e3edf5;font:inherit;cursor:pointer" data-act="doRecover" data-id="${esc(id)}" data-from="${esc(o.id)}"><div class="grow"><b>${esc(o.name)}</b>${o === twin ? ' <span class="pill mid">אותו שם</span>' : ''}<br><small dir="ltr" style="display:inline-block">@${esc(o.username)}</small></div><span class="pill">${o.points || 0} נק'</span></button>`).join('')}`); },
  async doRecover(id, b) { if (!sure(b)) return; const from = b.dataset.from, old = find('users', from), batch = writeBatch(db);
    S.subs.filter(x => x.uid === from).forEach(x => { batch.update(doc(db, 'subs', x.id), { uid: id }); x.uid = id; });
    batch.update(doc(db, 'users', id), { status: 'approved', approvedAt: Date.now(), points: old.points || 0, recoveredFrom: old.username });
    batch.update(doc(db, 'users', from), { status: 'merged', mergedInto: id });
    await batch.commit(); await recalcPoints(id); closeSheet(); toast('החשבון שוחזר. התלמיד יכול להמשיך מאיפה שעצר'); },
  async reject(id) { await updateDoc(doc(db, 'users', id), { status: 'rejected' }); toast('נדחה'); },
  async claimTeacher(_, b) { const name = val('t-name'), st = document.getElementById('t-status'); if (!name) { st.textContent = 'כתוב את השם שלך'; return; } b.disabled = true;
    try { await setDoc(doc(db, 'config', 'teacher'), { uid: auth.currentUser.uid, name, username: auth.currentUser.email.split('@')[0] }); location.hash = 'home'; location.reload(); }
    catch (e) { b.disabled = false; st.textContent = 'לא הצלחתי: ' + (e.code || e.message); } },
  async cancelJoin() { await deleteDoc(doc(db, 'users', auth.currentUser.uid)); },
  async setName(_, b) { const name = val('n-name'); if (!name) return; pendingName = { name, username: auth.currentUser.email.split('@')[0] }; closeSheet(); try { await requestJoin(b.dataset.code, pendingName.name, pendingName.username); } catch { toast('לא מצאתי כיתה עם הקוד הזה.'); } },
  copyInvite(id) { copy(inviteText(find('classes', id))); },
  classForm(id) { const c = id && find('classes', id); openSheet(c ? 'עריכת כיתה' : 'כיתה חדשה', `<label for="f-name">שם הכיתה</label><input id="f-name" value="${esc(c?.name || '')}" placeholder="למשל י'1"><label for="f-topic">נושא</label><input id="f-topic" value="${esc(c?.topic || 'C#')}">${c ? `<p class="mute">קוד הכיתה: <b dir="ltr">${esc(c.code)}</b></p>` : '<p class="mute">קוד הצטרפות ייווצר אוטומטית.</p>'}<div class="acts"><button class="btn or" data-act="saveClass" data-id="${esc(id || '')}">שמירה</button>${c ? `<button class="btn ghost" data-act="newCode" data-id="${esc(id)}">קוד חדש</button><button class="btn danger" data-act="delClass" data-id="${esc(id)}">מחיקה</button>` : ''}</div><div class="status"></div>`); },
  async saveClass(id) { const name = val('f-name'), topic = val('f-topic'); if (!name) return setStatus('צריך שם'); if (id) await updateDoc(doc(db, 'classes', id), { name, topic }); else { const r = await addDoc(collection(db, 'classes'), { name, topic, code: newCode(), order: S.classes.length + 1, at: Date.now() }); tab = 'stages'; location.hash = 'c-' + r.id; } closeSheet(); },
  async newCode(id) { await updateDoc(doc(db, 'classes', id), { code: newCode() }); closeSheet(); toast('נוצר קוד חדש. הקוד הישן כבר לא עובד.'); },
  async delClass(id, b) { if (!sure(b)) return; if (S.users.some(u => u.classId === id) || S.stages.some(s => s.classId === id)) return setStatus('יש בכיתה תלמידים או שלבים. מחק אותם קודם.'); await deleteDoc(doc(db, 'classes', id)); closeSheet(); location.hash = 'home'; },
  async seed(cid, b) {
    b.disabled = true; const batch = writeBatch(db);
    for (const [i, [title, desc, exs]] of SEED.entries()) { const sr = doc(collection(db, 'stages')); batch.set(sr, { title, desc, classId: cid, open: i === 0, order: i + 1, at: Date.now() });
      for (const [j, [t, q, p, auto]] of exs.entries()) { const er = doc(collection(db, 'exercises')), base = { title: t, question: q, points: p, stageId: sr.id, classId: cid, open: i === 0, order: j + 1, at: Date.now() };
        if (auto) { const r = await build(auto.type, auto.src); batch.set(er, { ...base, type: auto.type, tag: auto.tag, ...r.pub }); batch.set(doc(db, 'keys', 'ex_' + er.id), { solution: '', answer: r.answer, src: auto.src }); }
        else batch.set(er, { ...base, type: 'open' }); } }
    await batch.commit(); toast('נוספו 8 שלבים. שלב 1 כבר פתוח לכיתה.');
  },
  who(v, b) { const w = document.getElementById('who'); w.dataset.v = v; w.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.id === v)); document.getElementById('whoPick').hidden = v !== 'some'; },
  stLvl(v) { stLvl = +v; render(); },
  packForm(cid) { const subs = [...new Set(COURSES.filter(co => PRACTICE[co.id]).map(co => co.subject || 'C#'))], has = classStages(cid).length > 0;
    openSheet('הוספת קורס לשלבים', `<p class="mute" style="margin-top:0">בוחרים קורס אחד או יותר, מכל נושא. לכל קורס ורמה נוצר שלב עם תרגולים שנבדקים אוטומטית.</p>
      <label>קורסים</label>${subs.map(sb => `<div class="row" style="border:0;padding:8px 0 4px"><b class="grow">${esc(sb === 'C#' ? 'תכנות ב-C#' : sb)}</b><button type="button" class="btn ghost sm" data-act="packSub" data-id="${esc(sb)}">בחירת הכל</button></div><div class="checks">${COURSES.filter(co => PRACTICE[co.id] && (co.subject || 'C#') === sb).map(co => `<label class="check"><input type="checkbox" name="pc" value="${esc(co.id)}" data-sb="${esc(sb)}"><span>${esc(co.title)} <small class="mute">· ${PRACTICE[co.id].length} תרגולים</small></span></label>`).join('')}</div>`).join('')}
      <label>רמות</label><div class="checks row3">${[1, 2, 3].map(n => `<label class="check"><input type="checkbox" name="pl" value="${n}" checked><span>${LEVELS[n]}</span></label>`).join('')}</div>
      <label>כמה תרגולים</label><div class="seg" id="p-cp" data-v="1">${[[1, 'רגיל'], [2, 'פי 2'], [3, 'פי 3']].map(([n, t]) => `<button type="button" class="${n === 1 ? 'on' : ''}" data-act="packCp" data-id="${n}">${t}</button>`).join('')}</div>
      <p class="mute" style="margin:4px 0 0">"פי 2" ו"פי 3" מוסיפים לכל שאלה גרסאות עם מספרים אחרים, כשיש לה כאלה.</p>
      ${has ? `<label>איפה לשים את השלבים החדשים?</label><div class="seg" id="p-pos" data-v="end"><button type="button" class="on" data-act="packPos" data-id="end">אחרי השלבים הקיימים</button><button type="button" data-act="packPos" data-id="start">לפני כל השלבים</button></div>` : ''}
      ${whoBox(cid, [])}
      <label class="switch"><input type="checkbox" id="p-open" checked><span>לפתוח מיד</span></label>
      <label class="switch"><input type="checkbox" id="p-course" checked><span>לשלוח לתלמידים גם את הקורס עצמו (ההסבר, הדוגמאות והתרגול)</span></label>
      <div class="acts"><button class="btn or" data-act="savePack" data-id="${esc(cid)}">יצירת השלבים</button></div><div class="status" role="alert"></div>`); },
  packSub(sb) { const xs = [...sbody.querySelectorAll(`input[name=pc][data-sb="${CSS.escape(sb)}"]`)], on = !xs.every(x => x.checked); xs.forEach(x => { x.checked = on; }); },
  packCp(v, b) { const w = document.getElementById('p-cp'); w.dataset.v = v; w.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); },
  packPos(v, b) { const w = document.getElementById('p-pos'); w.dataset.v = v; w.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); },
  async savePack(cid, b) { const lv = [...sbody.querySelectorAll('input[name=pl]:checked')].map(i => +i.value), cs = [...sbody.querySelectorAll('input[name=pc]:checked')].map(i => COURSES.find(c => c.id === i.value)), assigned = whoPicked(), open = $('#p-open').checked;
    const cp = +(document.getElementById('p-cp')?.dataset.v || 1), first = document.getElementById('p-pos')?.dataset.v === 'start', sendCo = $('#p-course').checked;
    if (!lv.length || !cs.length) return setStatus('בחר לפחות קורס אחד ורמה אחת'); if (assigned && !assigned.length) return setStatus('בחר לפחות תלמיד אחד, או "כל הכיתה"');
    b.disabled = true; setStatus('יוצר שלבים…');
    try { const old = classStages(cid), nNew = cs.length * lv.length;
      if (first && old.length) { const sb = writeBatch(db); [...old].sort(byOrder).forEach((x, j) => sb.update(doc(db, 'stages', x.id), { order: nNew + j + 1 })); await sb.commit(); }
      let order = first ? 0 : old.reduce((m, x) => Math.max(m, x.order ?? 0), 0), n = 0, k = 0;
      for (const co of cs) for (const l of lv) { const batch = writeBatch(db), c = await addPack(cid, co, l, assigned || [], open, batch, ++order, cp); if (c) { await batch.commit(); n += c; k++; } }
      let sent = 0;
      if (sendCo) { const all = classStudents(cid).map(x => x.id), us = assigned?.length ? assigned : all;
        if (us.length) for (const co of cs) { const l = classLessons(cid).find(x => x.course === co.id);
          if (l) { const as = [...new Set([...(l.assigned || []), ...us])]; await updateDoc(doc(db, 'lessons', l.id), { assigned: as, sentAt: sentFor(l, as) }); } else await newCourseLesson(cid, co, us); sent++; } }
      closeSheet(); toast(`נוצרו ${k} שלבים עם ${n} תרגולים${sent ? ` · ${sent} קורסים נשלחו לתלמידים` : ''}`); } catch (err) { b.disabled = false; setStatus('היצירה נכשלה: ' + (err.code || err.message)); } },
  levelsForm(cid) { const studs = classStudents(cid);
    openSheet('רמות התלמידים', `<p class="mute" style="margin-top:0">הרמה עוזרת לבחור מהר תלמידים לשלב או לקורס. היא לא מוצגת לתלמידים באפליקציה.</p>${studs.map(s => `<div class="row"><div class="grow"><b>${esc(s.name)}</b></div><div class="seg sm" data-u="${esc(s.id)}" data-v="${s.level || 0}">${[0, 1, 2, 3].map(n => `<button type="button" class="${(s.level || 0) === n ? 'on' : ''}" data-act="lvlPick" data-id="${n}">${n ? LEVELS[n] : '–'}</button>`).join('')}</div></div>`).join('') || '<p class="mute">אין תלמידים.</p>'}
      <div class="acts"><button class="btn or" data-act="saveLevels" data-id="${esc(cid)}">שמירה</button></div><div class="status" role="alert"></div>`); },
  lvlPick(v, b) { const g = b.parentElement; g.dataset.v = v; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); },
  async saveLevels(cid, b) { const batch = writeBatch(db); let n = 0;
    sbody.querySelectorAll('.seg[data-u]').forEach(g => { const s = find('users', g.dataset.u), v = +g.dataset.v; if ((s.level || 0) !== v) { batch.update(doc(db, 'users', s.id), { level: v }); n++; } });
    b.disabled = true; try { await batch.commit(); closeSheet(); toast(n ? `עודכנו ${n} תלמידים` : 'לא היה שינוי'); } catch (err) { b.disabled = false; setStatus(isDenied(err) ? 'צריך לעדכן את חוקי האבטחה ב-Firebase.' : 'השמירה נכשלה.'); } },
  matEdit(cid, b) { const k = b.dataset.k, i = +b.dataset.i, nt = b.dataset.t || '', co = COURSES.find(c => c.id === cid), ta = (id, v, rows = 4, code) => `<textarea id="${id}" rows="${rows}"${code ? ' class="code" dir="ltr" spellcheck="false"' : ''}>${esc(v ?? '')}</textarea>`;
    let f = '';
    if (k === 'pages') f = `<p class="mute" style="margin-top:0">כותבים בטקסט רגיל. <b>**מודגש**</b>, \`קוד\`, כותרת בשורה שמתחילה ב-##, ושורה שמתחילה ב-"- " היא רשימה. איורים וסימולציות מופיעים כ-[[...]], עדיף לא לגעת בהם.</p>${ta('m-t', co.pages[i], 16)}`;
    if (k === 'checks') { const c = co.checks[i] || { q: '', opts: [], a: -1, why: '' }; f = `<label for="m-q">השאלה</label>${ta('m-q', c.q, 2)}<label for="m-o">התשובות <small>(כל תשובה בשורה, כוכבית * לפני הנכונה)</small></label>${ta('m-o', linesOf(c.opts, c.a), 4)}<label for="m-w">הסבר אחרי התשובה</label>${ta('m-w', c.why, 3)}`; }
    if (k === 'qs') { const q = co.qs[i] || newQ(nt); f = `<p class="mute" style="margin-top:0">סוג: ${KQ[q.type] || q.type}</p><label for="m-q">השאלה</label>${ta('m-q', q.prompt, 3)}${q.type === 'choice' ? `<label for="m-o">התשובות <small>(כוכבית * לפני הנכונה)</small></label>${ta('m-o', q.opts, 4)}` : ''}${q.code != null ? `<label for="m-c">${q.type === 'text' ? 'תשובה לדוגמה <small>(מוצגת לך כשאתה בודק)</small>' : 'קוד'}</label>${ta('m-c', q.code, q.type === 'text' ? 3 : 6, q.type !== 'text')}` : ''}${q.type === 'output' ? `<label for="m-a">הפלט הנכון</label>${ta('m-a', q.out, 3, 1)}` : ''}${q.type === 'num' ? `<label for="m-a">התשובה (מספר)</label><div class="grid2"><input id="m-a" dir="ltr" inputmode="decimal" value="${esc(q.num)}"><input id="m-u" value="${esc(q.unit || '')}" placeholder="יחידה"></div>` : ''}<label for="m-w">הסבר <small>(לתלמיד אחרי התשובה, ול-AI בבדיקה)</small></label>${ta('m-w', q.explain, 3)}`; }
    if (k === 'pr') { const q = (PRACTICE[cid] || [])[i] || newP(nt); f = `<label for="m-l">רמה</label><select id="m-l">${[1, 2, 3].map(n => `<option value="${n}"${q.lvl === n ? ' selected' : ''}>${LEVELS[n]}</option>`).join('')}</select><label for="m-q">השאלה</label>${ta('m-q', q.q, 3)}${q.code != null || q.k === 'out' ? `<label for="m-c">קוד</label>${ta('m-c', q.code, 6, 1)}` : ''}${q.k === 'ch' ? `<label for="m-o">התשובות <small>(כוכבית * לפני הנכונה)</small></label>${ta('m-o', linesOf(q.opts, q.a), 4)}` : q.k === 'out' ? `<label for="m-a">הפלט הנכון</label>${ta('m-a', q.a, 3, 1)}` : `<label for="m-a">התשובה (מספר)</label><div class="grid2"><input id="m-a" dir="ltr" inputmode="decimal" value="${esc(q.a)}"><input id="m-u" value="${esc(q.unit || '')}" placeholder="יחידה"></div>`}<label for="m-w">פתרון מלא</label>${ta('m-w', q.sol, 4)}${q.vs?.length ? '<p class="mute">אחרי עריכה כל התלמידים יקבלו את הגרסה שלך, בלי הגרסאות עם המספרים האחרים.</p>' : ''}`; }
    openSheet((nt && nt !== 'new' ? 'הוספה · ' : 'עריכה · ') + { pages: 'עמוד ' + (i + 1), checks: 'בדיקה עצמית', qs: 'שאלת סיום ' + (i + 1), pr: 'תרגול ' + (i + 1) }[k], f + `<div class="acts"><button class="btn or" data-act="matSave" data-id="${esc(cid)}" data-k="${k}" data-i="${i}" data-t="${esc(nt)}">שמירה</button></div><div class="status" role="alert"></div>`); },
  async copyCourse(cid, b) { const co = COURSES.find(c => c.id === cid); if (!co) return; b.disabled = true; b.textContent = 'מעתיק…';
    try { const id = 'c' + Date.now().toString(36); await saveMine({ id, title: co.title + ' (שלי)', subject: co.subject || 'C#', desc: co.desc || '', pages: clone(co.pages), checks: clone(co.checks || []), qs: clone(co.qs), pr: clone(PRACTICE[co.id] || []), imgs: {}, src: { from: co.id } });
      toast('נוצר עותק. אפשר לערוך בו הכל.'); location.hash = 'm-' + id; }
    catch (err) { b.disabled = false; toast(err.message === 'too-big' ? 'הקורס גדול מדי להעתקה' : 'ההעתקה נכשלה: ' + (err.code || err.message)); } },
  async matSave(cid, b) { const k = b.dataset.k, i = +b.dataset.i, nt = b.dataset.t || '', co = COURSES.find(c => c.id === cid), v = id => document.getElementById(id)?.value ?? '', ov = JSON.parse(JSON.stringify(ovOf(cid)));
    let item;
    if (k === 'pages') { item = v('m-t').trim(); if (!item) return setStatus('העמוד ריק'); }
    if (k === 'checks') { const o = parseOpts(v('m-o')); if (!v('m-q').trim() || o.opts.length < 2 || o.a < 0) return setStatus('צריך שאלה, לפחות 2 תשובות, וכוכבית * לפני הנכונה'); item = { q: v('m-q').trim(), opts: o.opts, a: o.a, why: v('m-w').trim() }; }
    if (k === 'qs') { const q = co.qs[i] || newQ(nt); item = { ...q, prompt: v('m-q').trim(), explain: v('m-w').trim() };
      if (q.type === 'choice') { const o = parseOpts(v('m-o')); if (o.opts.length < 2 || o.a < 0) return setStatus('צריך לפחות 2 תשובות וכוכבית * לפני הנכונה'); item.opts = v('m-o').trim(); }
      if (q.code != null) item.code = v('m-c'); if (q.type === 'output') item.out = v('m-a');
      if (q.type === 'num') { const x = parseNum(v('m-a')); if (!isFinite(x)) return setStatus('התשובה צריכה להיות מספר'); item.num = x; item.unit = v('m-u').trim(); }
      const r = await buildQ({ opts: '', code: '', out: '', explain: '', ...item }); if (r?.error) return setStatus(r.error); }
    if (k === 'pr') { const q = (PRACTICE[cid] || [])[i] || newP(nt); item = { ...q, lvl: +v('m-l'), q: v('m-q').trim(), sol: v('m-w').trim(), vs: [], miss: q.k === 'num' ? [] : {} };
      if (document.getElementById('m-c')) item.code = v('m-c');
      if (q.k === 'ch') { const o = parseOpts(v('m-o')); if (o.opts.length < 2 || o.a < 0) return setStatus('צריך לפחות 2 תשובות וכוכבית * לפני הנכונה'); item.opts = o.opts; item.a = o.a; }
      else if (q.k === 'out') item.a = v('m-a').replace(/\s+$/, '');
      else { const x = parseNum(v('m-a')); if (!isFinite(x)) return setStatus('התשובה צריכה להיות מספר'); item.a = x; item.unit = v('m-u').trim(); } }
    if (item && typeof item === 'object') delete item.ai;
    if (k === 'qs' && !item.prompt) return setStatus('צריך לכתוב שאלה'); if (k === 'pr' && !item.q) return setStatus('צריך לכתוב שאלה');
    b.disabled = true; setStatus('שומר…');
    try { if (mineOf(cid)) { const t = clone(mineOf(cid)); (t[k] || (t[k] = []))[i] = item; t.checks = Array.from({ length: t.pages.length }, (_, j) => t.checks?.[j] || null); await saveMine(t); }
      else { (ov[k] || (ov[k] = {}))[i] = item; await saveOv(cid, ov); } closeSheet(); toast('נשמר'); render(); } catch (err) { b.disabled = false; setStatus(isDenied(err) ? 'צריך לעדכן את חוקי האבטחה ב-Firebase.' : err.message === 'too-big' ? 'הקורס גדול מדי (בגלל התמונות). מחקו תמונה או עמוד.' : 'השמירה נכשלה: ' + (err.code || err.message)); } },
  async matDel(cid, b) { const k = b.dataset.k, i = +b.dataset.i; if (!confirm(k === 'pages' ? 'למחוק את העמוד (וגם את הבדיקה העצמית שלו)?' : 'למחוק?')) return; const t = clone(mineOf(cid));
    if (k === 'checks') t.checks[i] = null; else { t[k].splice(i, 1); if (k === 'pages') t.checks.splice(i, 1); }
    await saveMine(t); toast('נמחק'); render(); },
  async mineDel(cid) { const ls = S.lessons.filter(l => l.course === cid); if (!confirm(ls.length ? `הקורס נשלח ל-${ls.reduce((a, l) => a + (l.assigned || []).length, 0)} תלמידים. למחוק אותו גם מהם?` : 'למחוק את הקורס?')) return;
    for (const l of ls) { await deleteDoc(doc(db, 'lessons', l.id)); await deleteDoc(doc(db, 'keys', 'ls_' + l.id)).catch(() => {}); }
    await deleteDoc(doc(db, 'keys', 'my_' + cid)); delete S.keys['my_' + cid]; const i = COURSES.findIndex(c => c.id === cid); if (i >= 0) COURSES.splice(i, 1); location.hash = 'k-lib'; toast('הקורס נמחק'); },
  mineInfo(cid) { const t = mineOf(cid); openSheet('שם ונושא', `<label for="u-title">שם הקורס</label><input id="u-title" value="${esc(t.title)}"><label for="u-desc">תיאור קצר</label><input id="u-desc" value="${esc(t.desc || '')}">${subjPick(t.subject)}<div class="acts"><button class="btn or" data-act="mineInfoSave" data-id="${esc(cid)}">שמירה</button></div><div class="status" role="alert"></div>`); },
  async mineInfoSave(cid) { const t = clone(mineOf(cid)); t.title = val('u-title') || t.title; t.desc = val('u-desc'); t.subject = pickedSubj() || t.subject; await saveMine(t); closeSheet(); render(); },
  async matReset(cid, b) { if (!confirm('לחזור לגרסה המקורית?')) return; const ov = JSON.parse(JSON.stringify(ovOf(cid))); delete ov[b.dataset.k]?.[b.dataset.i]; await saveOv(cid, ov); toast('חזר למקור'); render(); },
  async matResetAll(cid) { if (!confirm('לבטל את כל השינויים שלך בקורס הזה?')) return; await saveOv(cid, {}); toast('כל הקורס חזר למקור'); render(); },
  upForm() { UP = null;
    openSheet('העלאת חומר משלך', `<p class="mute" style="margin-top:0">מעלים מצגת, מסמך או PDF, והם הופכים לקורס באפליקציה. אחר כך בוחרים: להשאיר כמו שהעליתם, או ש-AI יסדר את החומר ויוסיף שאלות ותרגול.</p>
      <label for="u-file">הקובץ <small>(PDF, Word או PowerPoint)</small></label><input type="file" id="u-file" accept=".pdf,.docx,.pptx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation">
      <label for="u-title">שם הקורס <small>(לא חובה)</small></label><input id="u-title" placeholder="אם ריק, לפי שם הקובץ">${subjPick()}
      <label for="u-notes">הערות ל-AI <small>(לא חובה)</small></label><textarea id="u-notes" rows="2" placeholder="למשל: לכיתה י', להוסיף דוגמאות מספריות"></textarea>
      <div class="acts"><button class="btn or" data-act="upRead">קריאת הקובץ</button></div><div class="status" role="alert"></div>`); },
  async upRead(_, b) { const file = document.getElementById('u-file').files?.[0]; if (!file) return setStatus('בחרו קובץ');
    b.disabled = true; setStatus('קורא את הקובץ…');
    try { const d = await readFile(file); UP = { file, d, title: val('u-title'), fname: file.name.replace(/\.[^.]+$/, ''), subject: pickedSubj() || 'החומר שלי', notes: val('u-notes') };
      const words = d.pages.reduce((a, p) => a + p.text.split(/\s+/).filter(Boolean).length, 0), ni = Object.keys(d.imgs).length, unit = d.kind === 'pptx' ? 'שקפים' : 'עמודים';
      const scanned = d.kind === 'pdf' && words < 40;
      openSheet('מה לעשות עם החומר?', `<div class="card" style="margin:0 0 16px"><b><bdi>${esc(file.name)}</bdi></b><br><small class="mute">${d.pages.length} ${unit}${d.more ? ` (מתוך ${d.more}, רק 60 הראשונים)` : ''} · ${words} מילים${d.kind !== 'pdf' && ni ? ` · ${ni} תמונות` : ''}</small>${scanned ? '<p class="mute" style="margin:8px 0 0">נראה שזה PDF סרוק (תמונה בלי טקסט). ה-AI יקרא אותו ישירות.</p>' : ''}</div>
        <button class="pick ai" data-act="upGo" data-id="ai"><b>✨ AI יסדר ויעדכן את החומר <span class="pill">מומלץ</span></b><small>יחלק לעמודים ברורים, ישלים הסברים, יוסיף בדיקה עצמית לכל עמוד, שאלות סיום ותרגול לפי רמות. אחר כך אפשר לערוך כל דבר.</small></button>
        <button class="pick" data-act="upGo" data-id="raw"><b>להשאיר כמו שהעליתי</b><small>${d.kind === 'pdf' ? 'כל עמוד ב-PDF יוצג כמו שהוא.' : d.kind === 'pptx' ? 'כל שקף יהיה עמוד, עם הטקסט והתמונות שלו.' : 'הטקסט והתמונות כמו שהם, מחולקים לעמודים.'} אפשר להוסיף שאלות בעצמכם, או לשפר עם AI גם אחר כך.</small></button>
        <div class="status" role="alert"></div>`);
    } catch (err) { console.warn(err); b.disabled = false; setStatus(fileError(err)); } },
  async upGo(mode) { if (!UP) return; const { file, d } = UP; sbody.querySelectorAll('button').forEach(x => { x.disabled = true; });
    const t = { id: 'my' + rid7(), subject: UP.subject, title: UP.title || UP.fname, desc: '', pages: [], checks: [], qs: [], pr: [], imgs: {}, src: { name: file.name, kind: d.kind, mode, text: upText(d).slice(0, 40000) } };
    try {
      let raw = {};
      if (mode === 'raw') {
        setStatus('מכין את העמודים…');
        t.pages = d.pages.map((p, i) => { const first = p.text.split('\n')[0].replace(/^#+\s*/, '').replace(/\*\*/g, '').slice(0, 60);
          if (d.kind === 'pdf') return `## ${first || 'עמוד ' + (i + 1)}\n\n[[img:${p.img}]]`;
          return /^##\s/.test(p.text) ? p.text : `## ${d.kind === 'pptx' ? 'שקף' : 'חלק'} ${i + 1}\n\n${p.text}`; });
        t.checks = t.pages.map(() => null); raw = d.imgs; t.desc = `${d.pages.length} ${d.kind === 'pptx' ? 'שקפים' : 'עמודים'} מהקובץ`;
      } else {
        setStatus('✨ ה-AI קורא ומסדר את החומר… (זה יכול לקחת דקה)');
        const text = upText(d), r = await normCourse(await askWithFile(coursePrompt({ title: UP.title, subject: UP.subject, text, notes: UP.notes, imgs: d.kind !== 'pdf' && Object.keys(d.imgs).length > 0 }), text, file));
        if (!r.pages.length) throw new Error('ai-empty');
        Object.assign(t, { pages: r.pages, checks: r.checks, qs: r.qs, pr: r.pr, desc: r.desc }); if (!UP.title && r.title) t.title = r.title;
        if (d.kind !== 'pdf') raw = d.imgs;
      }
      const used = new Set([...t.pages.join('\n').matchAll(/\[\[img:(\w+)\]\]/g)].map(m => m[1])), want = Object.fromEntries(Object.entries(raw).filter(([k]) => used.has(k)));
      if (Object.keys(want).length) setStatus('מקטין תמונות…');
      for (const budget of [Math.min(800000, 960000 - JSON.stringify(t).length), 400000, 200000, 0]) {
        t.imgs = budget > 0 && Object.keys(want).length ? await fitImages(want, budget) : {};
        try { await saveMine(t); break; } catch (err) { if (err.message !== 'too-big' || budget === 0) throw err; }
      }
      closeSheet(); UP = null; location.hash = 'm-' + t.id; toast(mode === 'ai' ? 'הקורס מוכן. עברו עליו ותקנו מה שצריך' : 'החומר עלה. אפשר להוסיף שאלות');
    } catch (err) { console.warn(err); sbody.querySelectorAll('button').forEach(x => { x.disabled = false; });
      setStatus(err.message === 'too-big' ? 'החומר גדול מדי. נסו קובץ קטן יותר או חלקו אותו לכמה קורסים.' : err.message === 'pdf-big' ? 'ה-PDF הסרוק גדול מדי ל-AI (עד 15MB).' : err.message === 'ai-empty' ? 'ה-AI לא הצליח לבנות קורס מהקובץ. נסו "להשאיר כמו שהעליתי".' : isDenied(err) ? 'צריך לעדכן את חוקי האבטחה ב-Firebase.' : mode === 'ai' ? aiMsg(err) + ' אפשר גם "להשאיר כמו שהעליתי".' : 'השמירה נכשלה: ' + (err.code || err.message)); } },
  async mineAI(cid, b) { const t0 = mineOf(cid); if (!confirm('ה-AI יכתוב את הקורס מחדש מהחומר המקורי: עמודים, בדיקות עצמיות, שאלות ותרגול. השינויים שעשית יוחלפו. להמשיך?')) return;
    b.disabled = true; toast('✨ ה-AI מסדר את החומר… (עד דקה)');
    try { const text = t0.src?.text || t0.pages.join('\n\n'), r = await normCourse(await askJSON(coursePrompt({ title: t0.title, subject: t0.subject, text, imgs: Object.keys(t0.imgs || {}).length > 0 })));
      if (!r.pages.length) throw new Error('ai-empty');
      await saveMine({ ...clone(t0), pages: r.pages, checks: r.checks, qs: r.qs, pr: r.pr, desc: r.desc || t0.desc, src: { ...(t0.src || {}), mode: 'ai' }, imgs: t0.imgs || {} }); toast('הקורס עודכן'); render(); }
    catch (err) { b.disabled = false; toast(err.message === 'ai-empty' ? 'ה-AI לא הצליח. נסו שוב.' : aiMsg(err)); } },
  exFile(id, b) { const to = b.dataset.to; UP = null;
    openSheet('תרגילים מקובץ', `<p class="mute" style="margin-top:0">מעלים דף תרגילים (PDF, Word, PowerPoint) או מדביקים אותם כאן. ה-AI מזהה כל תרגיל ואת התשובה שלו. אם אין תשובה בקובץ, ה-AI פותר ומסמן שכדאי לבדוק.</p>
      <label for="u-file">קובץ</label><input type="file" id="u-file" accept=".pdf,.docx,.pptx,.txt"><label for="u-paste">או הדבקה של התרגילים</label><textarea id="u-paste" rows="4" placeholder="1. ...&#10;2. ..."></textarea>
      ${to === 'stage' ? `<label for="u-lvl">רמת השלב</label><select id="u-lvl">${[0, 1, 2, 3].map(n => `<option value="${n}">${n ? LEVELS[n] : 'ללא'}</option>`).join('')}</select>${whoBox(id, [])}` : ''}
      <label for="u-notes">הערות ל-AI <small>(לא חובה)</small></label><input id="u-notes" placeholder="למשל: רק תרגילים 1 עד 5">
      <div class="acts"><button class="btn or" data-act="exRead" data-id="${esc(id)}" data-to="${to}">זיהוי התרגילים</button></div><div class="status" role="alert"></div>`); },
  async exRead(id, b) { const to = b.dataset.to, file = document.getElementById('u-file').files?.[0], paste = document.getElementById('u-paste').value.trim(); if (!file && !paste) return setStatus('בחרו קובץ או הדביקו תרגילים');
    const keep = to === 'stage' ? { lvl: +val('u-lvl') || 0, who: whoPicked() } : {}; if (keep.who && !keep.who.length) return setStatus('בחרו לפחות תלמיד אחד, או "כל הכיתה"');
    b.disabled = true; setStatus(file ? 'קורא את הקובץ…' : '');
    try { let text = paste; if (file) { const d = await readFile(file, { pdfImages: false }); text = upText(d) + (paste ? '\n\n' + paste : ''); }
      setStatus('✨ ה-AI מזהה את התרגילים…');
      const subj = to === 'course' ? COURSES.find(c => c.id === id)?.subject : S.classes.find(c => c.id === id)?.subject;
      const r = await askWithFile(exercisesPrompt({ subject: subj, text, notes: val('u-notes') }), text, file), xs = normExercises(r);
      if (!xs.length) throw new Error('ai-empty');
      UP = { xs, to, id, keep, title: String(r.title || 'תרגילים').slice(0, 60) };
      const TN = { choice: 'אמריקאית', num: 'חישוב', output: 'מה יודפס', open: 'פתוחה' };
      openSheet(`נמצאו ${xs.length} תרגילים`, `<p class="mute" style="margin-top:0">סמנו מה להוסיף. אחר כך אפשר לערוך כל תרגיל.</p>${to === 'stage' ? `<label for="u-st">שם השלב</label><input id="u-st" value="${esc(UP.title)}">` : ''}
        <div class="checks">${xs.map((x, i) => `<label class="check exp"><input type="checkbox" name="ux" value="${i}" checked><span><b>${esc(x.title || 'תרגיל ' + (i + 1))}</b> <span class="kind">${TN[x.type]}</span> <span class="pill lv${x.lvl}">${LEVELS[x.lvl]}</span>${x.checked ? '' : ' <span class="pill aip">⚠️ ה-AI פתר</span>'}<br><small>${esc(x.prompt.slice(0, 140))}${x.prompt.length > 140 ? '…' : ''}</small><br><small class="mute">תשובה: ${esc(x.type === 'choice' ? (x.opts.split('\n').find(o => o.startsWith('*')) || '').slice(1) : x.type === 'num' ? x.num + ' ' + x.unit : x.type === 'output' ? x.out : x.solution.slice(0, 100))}</small></span></label>`).join('')}</div>
        <div class="acts"><button class="btn or" data-act="exAdd">${to === 'stage' ? 'יצירת השלב' : 'הוספה לקורס'}</button></div><div class="status" role="alert"></div>`);
    } catch (err) { console.warn(err); b.disabled = false; setStatus(err.message === 'ai-empty' ? 'לא מצאתי תרגילים. נסו קובץ אחר או הדביקו את הטקסט.' : /format/.test(err.message) ? fileError(err) : aiMsg(err)); } },
  async exAdd(_, b) { if (!UP?.xs) return; const xs = [...sbody.querySelectorAll('input[name=ux]:checked')].map(i => UP.xs[+i.value]); if (!xs.length) return setStatus('לא סומן אף תרגיל');
    b.disabled = true; setStatus('שומר…');
    try {
      if (UP.to === 'course') { const t = clone(mineOf(UP.id)); t.pr = t.pr || []; t.qs = t.qs || [];
        for (const x of xs) { const ai = x.checked ? {} : { ai: true };
          if (x.type === 'choice') { const o = parseOpts(x.opts); t.pr.push({ lvl: x.lvl, k: 'ch', q: x.prompt, opts: o.opts, a: o.a, sol: x.explain, miss: {}, ...ai }); }
          else if (x.type === 'num') t.pr.push({ lvl: x.lvl, k: 'num', q: x.prompt, a: x.num, unit: x.unit, sol: x.explain, tol: 0.03, miss: [], ...ai });
          else if (x.type === 'output') t.qs.push({ type: 'output', prompt: x.prompt, code: x.code, out: x.out, opts: '', explain: x.explain, ...ai });
          else t.qs.push({ type: 'text', prompt: x.prompt + (x.code ? '\n\n```\n' + x.code + '\n```' : ''), opts: '', code: x.solution || 'תשובה נכונה ומנומקת', explain: x.solution, ...ai }); }
        t.pr.sort((a, c) => a.lvl - c.lvl); await saveMine(t); closeSheet(); toast(`נוספו ${xs.length} תרגילים`); UP = null; render(); return; }
      const cid = UP.id, sr = doc(collection(db, 'stages')), batch = writeBatch(db), open = false;
      batch.set(sr, { title: val('u-st') || UP.title, desc: `${xs.length} תרגילים מקובץ`, level: UP.keep.lvl, assigned: UP.keep.who || [], classId: cid, open, order: classStages(cid).reduce((m, x) => Math.max(m, x.order ?? 0), 0) + 1, at: Date.now() });
      for (const [j, x] of xs.entries()) { const er = doc(collection(db, 'exercises')), base = { title: x.title || `תרגיל ${j + 1}`, question: x.prompt + (x.type === 'open' && x.code ? '\n\n' + x.code : ''), points: [10, 5, 10, 15][x.lvl], stageId: sr.id, classId: cid, open, order: j + 1, at: Date.now() };
        let r = null, src = null;
        if (x.type !== 'open') { src = x.type === 'choice' ? { opts: x.opts, code: '', out: '' } : x.type === 'num' ? { num: x.num, unit: x.unit, opts: '', code: '', out: String(x.num) } : { code: x.code, out: x.out, opts: '' }; r = await build(x.type, src); }
        if (!r || r.error) { batch.set(er, { ...base, type: 'open' }); batch.set(doc(db, 'keys', 'ex_' + er.id), { solution: x.solution }); continue; }
        batch.set(er, { ...base, type: x.type, tag: '', items: [], code: '', ...r.pub, ...(x.type === 'num' ? { unit: x.unit } : {}) }); batch.set(doc(db, 'keys', 'ex_' + er.id), { solution: x.solution, answer: r.answer, src }); }
      await batch.commit(); closeSheet(); UP = null; toast('השלב נוצר והוא נעול. בדקו אותו ופתחו לתלמידים');
    } catch (err) { b.disabled = false; setStatus('השמירה נכשלה: ' + (err.code || err.message)); } },
  async tApprove(id) { await updateDoc(doc(db, 'teachers', id), { status: 'approved', approvedAt: Date.now() }); toast('המורה אושר'); },
  async tReject(id) { if (!confirm('לדחות את הבקשה?')) return; await updateDoc(doc(db, 'teachers', id), { status: 'rejected' }); toast('נדחה'); },
  async tRemove(id) { if (!confirm('לחסום את המורה? הוא לא יוכל להיכנס כמורה. הכיתות והחומר שלו נשמרים, ואפשר לאשר אותו שוב.')) return; await updateDoc(doc(db, 'teachers', id), { status: 'removed' }); toast('המורה נחסם'); },
  async tDelete(id) { if (!confirm('למחוק את הבקשה?')) return; await deleteDoc(doc(db, 'teachers', id)); },
  stageForm(cid, b) { const sid = b.dataset.s, s = sid && find('stages', sid); openSheet(s ? 'עריכת שלב' : 'שלב חדש', `<label for="f-name">שם השלב</label><input id="f-name" value="${esc(s?.title || '')}" placeholder="למשל לולאת for"><label for="f-desc">תיאור קצר <small>(לא חובה)</small></label><input id="f-desc" value="${esc(s?.desc || '')}">
      <label for="f-lvl">רמת קושי</label><select id="f-lvl">${[0, 1, 2, 3].map(n => `<option value="${n}"${(s?.level || 0) === n ? ' selected' : ''}>${n ? LEVELS[n] : 'ללא'}</option>`).join('')}</select>
      ${whoBox(cid, s?.assigned)}<div class="acts"><button class="btn or" data-act="saveStage" data-id="${esc(cid)}" data-s="${esc(sid || '')}">שמירה</button>${s ? `<button class="btn danger" data-act="delStage" data-id="${esc(sid)}">מחיקה</button>` : ''}</div><div class="status"></div>`); },
  async saveStage(cid, b) { const title = val('f-name'), desc = val('f-desc'), sid = b.dataset.s, level = +val('f-lvl') || 0, assigned = whoPicked(); if (!title) return setStatus('צריך שם'); if (assigned && !assigned.length) return setStatus('בחר לפחות תלמיד אחד, או "כל הכיתה"'); if (sid) await updateDoc(doc(db, 'stages', sid), { title, desc, level, assigned: assigned || [] }); else await addDoc(collection(db, 'stages'), { title, desc, level, assigned: assigned || [], classId: cid, open: false, order: classStages(cid).reduce((m, x) => Math.max(m, x.order ?? 0), 0) + 1, at: Date.now() }); closeSheet(); },
  async delStage(id, b) { if (!sure(b)) return; if (stageEx(id).length) return setStatus('יש בשלב תרגולים. מחק אותם קודם.'); await deleteDoc(doc(db, 'stages', id)); closeSheet(); },
  exForm(_, b) { const s = find('stages', b.dataset.s), eid = b.dataset.e, e = eid && find('exercises', eid);
    const k = S.keys['ex_' + eid], type = e?.type || 'open';
    openSheet(e ? 'עריכת תרגול' : 'תרגול חדש', `<p class="mute" style="margin:0">${esc(s?.title || '')}</p>
      <label for="f-type">סוג התרגול</label><select id="f-type">${Object.entries(KINDS).map(([kk, v]) => `<option value="${kk}"${kk === type ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select>
      <label for="f-title">כותרת</label><input id="f-title" value="${esc(e?.title || '')}"><label for="f-q">השאלה <small data-k="auto">(הוראה קצרה לתלמיד)</small></label><textarea id="f-q" style="min-height:100px">${esc(e?.question || '')}</textarea>
      <div data-k="choice"><label for="f-opts">התשובות</label><p class="mute" style="margin:0 0 8px">${KINDS.choice.help}</p><textarea id="f-opts" placeholder="3\n*2\n3.4">${esc(k?.src?.opts || '')}</textarea></div>
      <div data-k="code"><label for="f-code">קוד</label><p class="mute" id="f-help" style="margin:0 0 8px"></p><textarea id="f-code" class="code" spellcheck="false" autocapitalize="off" autocorrect="off" style="min-height:150px">${esc(k?.src?.code || '')}</textarea></div>
      <div data-k="numk"><label for="f-num">התשובה הנכונה (מספר)</label><div class="grid2"><input id="f-num" inputmode="decimal" dir="ltr" value="${esc(k?.src?.num ?? '')}"><input id="f-unit" placeholder="יחידה, למשל V" value="${esc(k?.src?.unit || e?.unit || '')}"></div></div>
      <div data-k="output"><label for="f-out">הפלט הנכון</label><textarea id="f-out" class="code" spellcheck="false" autocapitalize="off" autocorrect="off">${esc(k?.src?.out || '')}</textarea></div>
      <div data-k="auto"><label for="f-tag">נושא לחזרה אם טועים <small>(למפת הקשיים)</small></label><select id="f-tag"><option value="">ללא</option>${TAGS.map(t => `<option${t === e?.tag ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      <label for="f-pts">ניקוד</label><input id="f-pts" type="number" inputmode="numeric" min="1" max="100" value="${esc(e?.points ?? 10)}">
      <div data-k="open"><label for="f-sol">פתרון לדוגמה <small>(רק אתה רואה. עוזר ל-AI לבדוק)</small></label><textarea id="f-sol" class="code" spellcheck="false">${esc(k?.solution || '')}</textarea></div><div class="acts"><button class="btn or" data-act="saveEx" data-id="${esc(eid || '')}" data-s="${esc(b.dataset.s)}">שמירה</button>${e ? `<button class="btn danger" data-act="delEx" data-id="${esc(eid)}">מחיקה</button>` : ''}</div><div class="status"></div>`); exKind(type); },
  async saveEx(eid, b) { const type = val('f-type') || 'open', title = val('f-title'), points = Math.max(1, Math.round(Number(val('f-pts')) || 10)), solution = document.getElementById('f-sol').value, s = find('stages', b.dataset.s);
    let question = val('f-q'); if (isAuto(type) && !question) question = KINDS[type].name;
    if (!title || !question) return setStatus('צריך כותרת ושאלה');
    let data = { title, question, points, type }, key = { solution };
    if (isAuto(type)) { const src = { opts: document.getElementById('f-opts').value, code: document.getElementById('f-code').value, out: document.getElementById('f-out').value, ...(type === 'num' ? { num: val('f-num'), unit: val('f-unit') } : {}) }, r = await build(type, src);
      if (r.error) return setStatus(r.error);
      data = { ...data, tag: val('f-tag'), items: [], code: '', ...r.pub, ...(type === 'num' ? { unit: val('f-unit') } : {}) }; key = { solution: '', answer: r.answer, src }; }
    b.disabled = true;
    if (eid) await updateDoc(doc(db, 'exercises', eid), data); else { const r = await addDoc(collection(db, 'exercises'), { ...data, stageId: s.id, classId: s.classId, open: !!s.open, order: stageEx(s.id).length + 1, at: Date.now() }); eid = r.id; }
    await setDoc(doc(db, 'keys', 'ex_' + eid), key); closeSheet(); },
  async delEx(id, b) { if (!sure(b)) return; if (S.subs.some(u => u.exerciseId === id)) return setStatus('יש הגשות לתרגול הזה, ולכן אי אפשר למחוק אותו.'); await deleteDoc(doc(db, 'exercises', id)); await deleteDoc(doc(db, 'keys', 'ex_' + id)); const c = find('exercises', id)?.classId; closeSheet(); location.hash = 'c-' + (c || ''); },
  studentForm(id) { const s = find('users', id); openSheet('עריכת תלמיד', `<label for="f-name">שם</label><input id="f-name" value="${esc(s.name)}"><label for="f-class">כיתה</label><select id="f-class">${S.classes.map(c => `<option value="${esc(c.id)}"${c.id === s.classId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select><label for="f-lvl">רמה</label><select id="f-lvl">${[0, 1, 2, 3].map(n => `<option value="${n}"${(s.level || 0) === n ? ' selected' : ''}>${n ? LEVELS[n] : 'ללא'}</option>`).join('')}</select><p class="mute">שכח סיסמה? מחק את התלמיד, והוא יירשם מחדש עם שם משתמש אחר. ההגשות שלו יימחקו.</p><div class="acts"><button class="btn or" data-act="saveStudent" data-id="${esc(id)}">שמירה</button><button class="btn danger" data-act="delStudent" data-id="${esc(id)}">מחיקת התלמיד</button></div><div class="status"></div>`); },
  async saveStudent(id) { await updateDoc(doc(db, 'users', id), { name: val('f-name') || find('users', id).name, classId: val('f-class'), level: +val('f-lvl') || 0 }); closeSheet(); },
  async delStudent(id, b) { if (!sure(b)) return; const c = find('users', id)?.classId; try { await wipeStudent(id, true); } catch (err) { console.warn(err); return toast(isDenied(err) ? 'צריך לעדכן את חוקי האבטחה (הגדרות ← העתקת החוקים).' : 'המחיקה נכשלה. נסו שוב.'); } closeSheet(); location.hash = 'c-' + c; },
  async delSub(id, b) { if (!sure(b)) return; const u = find('subs', id); await deleteDoc(doc(db, 'subs', id)); S.subs = S.subs.filter(x => x.id !== id); await recalcPoints(u.uid); location.hash = 'c-' + u.classId; },
  solve(eid) {
    const e = find('exercises', eid); if (isAuto(e.type)) return solveAuto(e);
    let step = 0; const ans = { understanding: '', plan: '', code: '' }, t0 = Date.now(), sig = { pasted: 0, typed: 0 };
    sbody.onpaste = ev => { sig.pasted += (ev.clipboardData?.getData('text') || '').length; };
    sbody.oninput = ev => { if (ev.inputType === 'insertText' && ev.data) sig.typed += ev.data.length; else if (ev.inputType === 'insertLineBreak') sig.typed++; };
    const guide = [
      ['הבנת השאלה', 'understanding', 'מה הקלט? מה הפלט? תנו דוגמה אחת: "אם הקלט הוא ___, הפלט יהיה ___".', 'קלט: \nפלט: \nדוגמה: '],
      ['תכנון', 'plan', 'כתבו את הצעדים במילים, לפי הסדר. בלי קוד עדיין.', '1. \n2. \n3. '],
      ['קוד', 'code', 'עכשיו כתבו את הקוד ב-C# לפי התכנון.', '']
    ];
    const draw = () => { const [t, k, help, ph] = guide[step];
      openSheet(e.title, `<details class="card"><summary><b>השאלה</b></summary><div class="q" style="margin-top:8px">${qh(e.question)}</div></details>
        <div class="steps">${guide.map((g, i) => `<span class="${i < step ? 'done' : i === step ? 'on' : ''}">${i + 1}. ${g[0]}</span>`).join('')}</div>
        <label for="a-txt">${t}</label><p class="mute" style="margin:0 0 8px">${help}</p>
        <textarea id="a-txt"${k === 'code' ? ' class="code" spellcheck="false" autocapitalize="off" autocorrect="off"' : ''} placeholder="${esc(ph)}">${esc(ans[k])}</textarea>${k === 'code' && isCs(find('classes', e.classId)?.subject, e.question) ? runBox('a-txt') : ''}
        <div class="acts">${step ? '<button class="btn ghost" data-act="stepBack">הקודם</button>' : ''}<button class="btn or" data-act="${step < 2 ? 'stepNext' : 'submitAns'}" data-id="${esc(eid)}">${step < 2 ? 'הבא' : 'שליחה למורה'}</button></div><div class="status" role="alert"></div>`); };
    const save = () => { ans[guide[step][1]] = document.getElementById('a-txt')?.value.trim() ?? ''; };
    A.stepNext = () => { save(); if (!ans[guide[step][1]]) return setStatus('כתבו משהו בשלב הזה לפני שממשיכים.'); step++; draw(); };
    A.stepBack = () => { save(); step--; draw(); };
    A.submitAns = async (_, b) => { save(); if (!ans.code) return setStatus('כתבו את הקוד לפני השליחה.'); b.disabled = true;
      const attempt = S.subs.filter(u => u.exerciseId === eid).length + 1;
      const base = { uid: auth.currentUser.uid, exerciseId: eid, classId: e.classId, ...ans, status: 'pending', attempt, at: Date.now() };
      try { let r; try { r = await stuWrite(d => addDoc(collection(db, 'subs'), d), { ...base, type: 'open', secs: Math.round((Date.now() - t0) / 1000), pasted: sig.pasted, typed: sig.typed }); } catch (err) { if (!isDenied(err)) throw err; r = await stuWrite(d => addDoc(collection(db, 'subs'), d), base); }
        sbody.onpaste = sbody.oninput = null; sheet.hidden = true; sbody.innerHTML = ''; location.hash = 'f-' + r.id; toast('נשלח למורה');
        notifyTeacher(e); }
      catch (err) { b.disabled = false; setStatus('השליחה נכשלה. בדקו את החיבור ונסו שוב.'); } };
    draw();
  },
  boardsSaved(sid) { const st = teacher ? find('users', sid) : null; if (teacher && !st) return;
    openSaved({ db, sid: teacher ? sid : auth.currentUser.uid, me: auth.currentUser.uid, toast, other: teacher ? st.name.split(' ')[0] : 'המורה', title: teacher ? 'לוחות שמורים · ' + st.name : 'הלוחות השמורים שלי' }); },
  settings() {
    const t = S.notify?.topic; if (!rulesText) fetch('firestore.rules', { cache: 'no-store' }).then(r => r.text()).then(x => { rulesText = x; }).catch(() => {});
    openSheet('הגדרות', `<section class="card"><b>החשבון שלי</b><p class="mute" style="margin:8px 0 8px">${esc((isAdmin ? teacherInfo?.name : myT?.name) || '')} · <span dir="ltr">@${esc(auth.currentUser.email.split('@')[0])}</span></p>
      <div class="acts"><button class="btn ghost sm" data-act="logout">יציאה</button><button class="btn ghost sm" data-act="account">מחיקת החשבון</button><a class="btn ghost sm" href="privacy.html" target="_blank">מדיניות פרטיות</a><a class="btn ghost sm" href="terms.html" target="_blank">תנאי שימוש</a></div></section>${themeCard()}${pushCard('teacher')}
      <section class="card"><b>AI לכתיבת חומר</b><p class="mute" style="margin:8px 0 0">ה-AI עוזר רק לך: לכתוב נושאים ולסדר קבצים. את התשובות של התלמידים בודק רק אתה.</p><p style="margin:8px 0">${aiState === 'on' ? '✅ פועל.' : aiState === 'off' ? '⛔ עוד לא מופעל בפרויקט.' : 'עוד לא נבדק.'}</p>
      ${aiState !== 'on' ? `<p class="mute" style="margin:0 0 8px">הפעלה חד-פעמית: ב-Firebase, בתפריט הצד, פותחים <b dir="ltr">AI Logic</b>, לוחצים <b dir="ltr">Get started</b> ובוחרים <b dir="ltr">Gemini Developer API</b> (חינמי).</p>` : ''}
      <button class="btn sm" data-act="aiTest">בדיקת חיבור ל-AI</button><div class="status" id="ai-status"></div></section>
      <section class="card"><b>התראות בטלפון</b>${t ? `<ol style="padding-inline-start:24px;margin:8px 0"><li>מתקינים את האפליקציה החינמית <b dir="ltr">ntfy</b>: <a href="https://apps.apple.com/app/ntfy/id1625396347" target="_blank" rel="noopener">אייפון</a> · <a href="https://play.google.com/store/apps/details?id=io.heckel.ntfy" target="_blank" rel="noopener">אנדרואיד</a>.</li><li>באפליקציה לוחצים <b>+</b> ומוסיפים את הנושא הזה (בלי לשנות את השרת):</li></ol>
        <div class="code-box"><div class="grow"><b dir="ltr" style="font-size:16px;letter-spacing:0;word-break:break-all">${esc(t)}</b></div><button class="btn or sm" data-act="copyTopic">העתקה</button></div>
        <div class="acts"><button class="btn sm" data-act="testNotify">שליחת התראת בדיקה</button><button class="btn ghost sm" data-act="newTopic">נושא חדש</button><button class="btn ghost sm" data-act="stopNotify">כיבוי</button></div>
        <p style="margin:16px 0 4px"><b>על מה לקבל התראה</b></p><div class="tgl">${NEV.map(([k, l]) => `<label><input type="checkbox" data-nev="${k}"${S.notify?.ev?.[k] === false ? '' : ' checked'}> ${l}</label>`).join('')}</div><p class="mute" style="margin:0">ההתראה כוללת את השם הפרטי של התלמיד ומה קרה. היא עוברת דרך השירות ntfy.sh. אם התראת הבדיקה לא מגיעה: בדוק שבאפליקציה ntfy הוספת בדיוק את הנושא שלמעלה, ושבהגדרות הטלפון מותרות התראות מ-ntfy.</p>`
        : `<p class="mute" style="margin:8px 0 8px">תקבל התראה בטלפון כשתלמיד מבקש עזרה, שולח הודעה, מבקש להצטרף, מגיש, נתקע, מסיים קורס או מגיש מבחן, גם כשהאפליקציה סגורה. משתמשים באפליקציה החינמית ntfy.</p><button class="btn or sm" data-act="newTopic">הפעלת התראות</button>`}<div class="status" id="n-status"></div></section>
      <section class="card"><b>חוקי האבטחה ב-Firebase</b><p class="mute" style="margin:8px 0 8px">${rulesOld ? '⚠️ צריך לעדכן אותם.' : 'אם משהו לא נשמר, כדאי לעדכן.'} מעתיקים, ואז ב-Firebase: Firestore Database ← Rules ← מדביקים במקום הכל ← Publish.</p><button class="btn sm" data-act="copyRules">העתקת החוקים</button></section>`); },
  async aiTest() { const st = document.getElementById('ai-status'); st.textContent = 'בודק…';
    try { await askJSON('החזר JSON בלבד: {"ok":true}'); aiState = 'on'; st.textContent = '✅ ה-AI מחובר ועובד.'; tried.clear(); setTimeout(teacherWork, 100); }
    catch (err) { const r = aiOffReason(err); if (r === 'off') aiState = 'off'; st.textContent = r === 'off' ? '⛔ ה-AI עוד לא מופעל בפרויקט. הפעל אותו לפי ההוראות למעלה.' : r === 'busy' ? 'יותר מדי בקשות כרגע. נסה שוב בעוד דקה.' : 'שגיאה: ' + String(err?.message || err).slice(0, 160); } },
  copyTopic() { copy(S.notify?.topic || ''); },
  async newTopic() { const topic = 'maslul-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(36).padStart(2, '0')).join('').slice(0, 18);
    try { await setDoc(doc(db, 'config', notifyId()), { topic, at: Date.now() }); S.notify = { topic }; A.settings(); } catch (err) { if (isDenied(err)) { rulesOld = true; document.getElementById('n-status').textContent = 'צריך קודם לעדכן את חוקי האבטחה (למטה).'; } else throw err; } },
  async stopNotify(_, b) { if (!sure(b)) return; await deleteDoc(doc(db, 'config', notifyId())); S.notify = null; A.settings(); },
  async testNotify() { const st = document.getElementById('n-status'); try { await ntfy(S.notify.topic, 'בדיקה ממסלול למידה', 'אם אתה רואה את זה, ההתראות עובדות.'); st.textContent = 'נשלח. ההתראה אמורה להגיע לטלפון תוך כמה שניות.'; } catch { st.textContent = 'השליחה נכשלה. בדוק את החיבור.'; } },
  copyRules() { if (rulesText) copy(rulesText); else toast('רגע, טוען… נסה שוב'); },
  review(id) {
    const u = find('subs', id), e = find('exercises', u.exerciseId), sol = S.keys['ex_' + u.exerciseId]?.solution;
    const sug = null, pre = k => u[k];
    const st = { parts: { ...(u.parts || sug?.parts || {}) }, errors: new Set(u.errors || sug?.errors || []) };
    const scoreBtns = k => `<div class="scores" data-part="${k}">${[0, 40, 60, 80, 100].map(v => `<button type="button" data-act="pickScore" data-id="${k}" data-v="${v}" aria-pressed="${st.parts[k] === v}">${v}</button>`).join('')}</div>`;
    openSheet('בדיקה ומשוב', `${sug ? '<div class="note" style="margin-bottom:16px"><b>מולא מראש לפי הצעת ה-AI.</b> בדוק, שנה מה שצריך ושמור.</div>' : ''}${aiUseHtml(u)}<details class="card"><summary><b>השאלה${sol ? ' והפתרון לדוגמה' : ''}</b></summary><div class="q" style="margin-top:8px">${qh(e?.question || '')}</div>${sol ? `<pre class="code">${esc(sol)}</pre>` : ''}</details>
      ${PARTS.map(([k, l]) => `<section class="card"><b>${l}</b>${k === 'code' ? `<pre class="code" dir="ltr" id="rv-code">${esc(u[k] || '(ריק)')}</pre>${u[k] && isCs(find('classes', u.classId)?.subject, u[k]) ? runBox('rv-code') : ''}` : `<div class="q" style="margin:8px 0">${esc(u[k] || '(ריק)')}</div>`}<label for="fb-${k}">ציון</label>${scoreBtns(k)}<label for="fb-${k}">משוב על ה${l === 'קוד' ? 'קוד' : l}</label><textarea id="fb-${k}" style="min-height:70px">${esc(u.feedback?.[k] || sug?.feedback?.[k] || '')}</textarea></section>`).join('')}
      <label>סוג הטעות <small>(בחר כמה שצריך)</small></label><div class="tagpick">${TAGS.map(t => `<button type="button" data-act="pickTag" data-id="${esc(t)}" aria-pressed="${st.errors.has(t)}">${esc(t)}</button>`).join('')}</div>
      <label for="fb-sum">משפט מסכם לתלמיד</label><input id="fb-sum" value="${esc(pre('summary') || '')}">
      <label for="fb-hint">רמז להמשך</label>${qcChips('fb-hint')}<textarea id="fb-hint" style="min-height:60px">${esc(pre('hint') || '')}</textarea>
      <label for="fb-sol">הפתרון הנכון <small>(התלמיד יראה אותו אחרי הבדיקה)</small></label><textarea id="fb-sol" class="code" spellcheck="false" autocapitalize="off" autocorrect="off" style="min-height:120px">${esc(u.solution ?? sol ?? '')}</textarea>${isCs(find('classes', u.classId)?.subject, u.code) ? runBox('fb-sol') : ''}
      <div class="acts"><button class="btn or" data-act="saveReview" data-id="${esc(id)}">שמירה ושליחה לתלמיד</button></div><div class="status" role="alert"></div>`);
    A.pickScore = (k, b) => { st.parts[k] = Number(b.dataset.v); b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    A.pickTag = (t, b) => { if (st.errors.has(t)) st.errors.delete(t); else { st.errors.add(t); const h = document.getElementById('fb-hint'); if (h && !h.value.trim() && TIPS[t]) h.value = TIPS[t]; } b.setAttribute('aria-pressed', st.errors.has(t)); };
    A.saveReview = async (_, b) => {
      if (PARTS.some(([k]) => typeof st.parts[k] !== 'number')) return setStatus('בחר ציון לכל אחד משלושת החלקים.');
      const score = Math.round((st.parts.understanding + st.parts.plan + st.parts.code * 2) / 4), points = e?.points ?? u.points ?? 10;
      b.disabled = true;
      const data = { status: 'reviewed', parts: st.parts, score, points, earned: Math.round(score / 100 * points), errors: [...st.errors], feedback: { understanding: val('fb-understanding'), plan: val('fb-plan'), code: val('fb-code') }, summary: val('fb-sum'), hint: val('fb-hint'), solution: document.getElementById('fb-sol')?.value.replace(/\s+$/, '') || '', reviewedAt: Date.now() };
      try { await updateDoc(doc(db, 'subs', id), data); Object.assign(u, data); await recalcPoints(u.uid); pushTo([u.uid], '📝 המורה בדק את התרגיל', `${e?.title || 'תרגיל'}: ציון ${score}`, '#f-' + id); sheet.hidden = true; sbody.innerHTML = ''; toast(`נשמר · ציון ${score}`); const next = subsOf(x => x.classId === u.classId && x.status !== 'reviewed' && x.id !== id)[0]; location.hash = next ? 'r-' + next.id : 'c-' + u.classId; render(); }
      catch (err) { b.disabled = false; setStatus('השמירה נכשלה: ' + (err.code || err.message)); }
    };
  }
};
function exKind(t) {
  const show = { open: ['open'], num: ['numk', 'auto'], choice: ['choice', 'auto'], output: ['code', 'output', 'auto'], order: ['code', 'auto'], blank: ['code', 'auto'], bug: ['code', 'auto'] }[t] || ['open'];
  sbody.querySelectorAll('[data-k]').forEach(el => { el.hidden = !show.includes(el.dataset.k); });
  const h = document.getElementById('f-help'); if (h) h.textContent = KINDS[t]?.help || '';
}
function solveAuto(e, opt = {}) {
  const st = { pick: null, order: [], blanks: [], out: '', t0: Date.now(), res: null };
  const n = (e.items || []).length;
  const readInputs = () => { sbody.querySelectorAll('input.blank').forEach(i => { st.blanks[+i.dataset.b] = i.value; }); const o = document.getElementById('a-out'); if (o) st.out = o.value; };
  const myTries = () => opt.tries ? opt.tries() : S.subs.filter(u => u.exerciseId === e.id && u.uid === auth.currentUser.uid).length;
  const body = () => {
    if (e.type === 'choice') return `<div class="opts">${e.items.map((o, i) => `<button class="opt" data-act="autoPick" data-id="${i}" aria-pressed="${st.pick === i}">${esc(o)}</button>`).join('')}</div>`;
    if (e.type === 'bug') return `<p class="mute" style="margin:8px 0 4px">לחצו על השורה שיש בה באג:</p><div class="lines">${e.items.map((l, i) => `<button class="line" data-act="autoPick" data-id="${i}" aria-pressed="${st.pick === i}">${esc(l) || ' '}</button>`).join('')}</div>`;
    if (e.type === 'output') return `<pre class="code">${esc(e.code)}</pre><label for="a-out">מה יודפס?</label><textarea id="a-out" class="code" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="כל שורה של פלט בשורה נפרדת">${esc(st.out)}</textarea>`;
    if (e.type === 'num') return `<label for="a-out">התשובה שלכם${e.unit ? ` (ב-${esc(e.unit)})` : ''}</label><div class="numrow"><input id="a-out" inputmode="decimal" autocomplete="off" dir="ltr" value="${esc(st.out)}" placeholder="מספר בלבד"><b>${esc(e.unit || '')}</b></div><p class="mute" style="margin:4px 0 0">אפשר לעגל. מקבלים סטייה קטנה.</p>`;
    if (e.type === 'blank') return `<p class="mute" style="margin:8px 0 4px">השלימו את החסר:</p><pre class="code">${e.items.map((seg, i) => esc(seg) + (i < n - 1 ? `<input class="blank${st.res?.detail?.marks ? (st.res.detail.marks[i] ? ' good' : ' wrong') : ''}" data-b="${i}" value="${esc(st.blanks[i] || '')}" size="${Math.max(3, (st.blanks[i] || '').length + 1)}" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="חסר ${i + 1}">` : '')).join('')}</pre>`;
    if (e.type === 'order') { const left = e.items.map((l, i) => i).filter(i => !st.order.includes(i));
      return `<label>הסדר שלך</label><div class="lines">${st.order.map(i => `<button class="line picked" data-act="autoUnpick" data-id="${i}">${esc(e.items[i])}</button>`).join('') || '<div class="ph">לחצו על השורות למטה לפי הסדר הנכון</div>'}</div>
        ${left.length ? `<label>שורות</label><div class="lines">${left.map(i => `<button class="line" data-act="autoPickLine" data-id="${i}">${esc(e.items[i])}</button>`).join('')}</div>` : ''}`; }
    return '';
  };
  const resHtml = () => { const r = st.res; if (!r) return ''; const f = attemptFactor(r.attempt);
    if (opt.lesson) { if (r.detail.ok) return '<div class="res good"><b>✓ נכון! כל הכבוד.</b></div>';
      const extra = e.type === 'blank' ? `${r.detail.marks.filter(Boolean).length} מתוך ${r.detail.marks.length} נכונים.` : e.type === 'order' ? (r.detail.prefix ? `${r.detail.prefix} השורות הראשונות במקום הנכון.` : '') : e.type === 'num' ? 'בדקו את הנוסחה, את היחידות ואת החישוב.' : '';
      return `<div class="res wrong"><b>✗ עוד לא.</b> ${extra}</div>${e.explain ? `<div class="card ai lesson"><h3>דרך הפתרון</h3>${md(e.explain)}</div>` : ''}<p class="mute">קראו את ההסבר ונסו שוב.</p>`; }
    if (r.detail.ok) return `<div class="res good"><b>✓ נכון!</b> ${r.attempt > 1 ? `ניסיון ${r.attempt}, ` : ''}${Math.round(e.points * f)} נקודות יתווספו לך.</div>`;
    const extra = e.type === 'blank' ? `${r.detail.marks.filter(Boolean).length} מתוך ${r.detail.marks.length} נכונים. המסומנים באדום עוד לא.` : e.type === 'order' ? (r.detail.prefix ? `${r.detail.prefix} השורות הראשונות במקום הנכון.` : 'כבר השורה הראשונה לא במקום.') : 'נסו לעקוב אחרי הקוד שורה אחרי שורה.';
    return `<div class="res wrong"><b>✗ עוד לא.</b> ${extra}${e.tag && TIPS[e.tag] ? `<br><small>${esc(TIPS[e.tag])}</small>` : ''}<br><small>הניסיון הבא שווה עד ${Math.round(e.points * attemptFactor(r.attempt + 1))} נקודות.</small></div>`; };
  const draw = () => openSheet(e.title, `<div class="q">${qh(e.question)}</div>${qfig(e)}${body()}${resHtml()}<div class="acts">${st.res?.detail.ok ? '<button class="btn or" data-act="close">סיום</button>' : `<button class="btn or" data-act="autoCheck">${st.res ? 'בדיקה שוב' : 'בדיקה'}</button>`}</div><div class="status" role="alert"></div>`);
  A.autoPick = i => { readInputs(); st.pick = +i; st.res = null; draw(); };
  A.autoPickLine = i => { st.order.push(+i); st.res = null; draw(); };
  A.autoUnpick = i => { st.order = st.order.filter(x => x !== +i); st.res = null; draw(); };
  A.autoCheck = async (_, b) => {
    readInputs();
    if (e.type === 'num' && !isFinite(parseNum(st.out))) return setStatus('כתבו מספר, למשל 2.5 או -5.');
    const answer = e.type === 'choice' || e.type === 'bug' ? st.pick : e.type === 'output' || e.type === 'num' ? st.out : e.type === 'order' ? st.order.map(i => e.items[i]) : Array.from({ length: n - 1 }, (_, i) => (st.blanks[i] || '').trim());
    if (answer == null || (e.type === 'output' && !st.out.trim()) || (e.type === 'order' && st.order.length < n) || (e.type === 'blank' && answer.some(x => !x))) return setStatus(e.type === 'order' ? 'סדרו את כל השורות לפני הבדיקה.' : e.type === 'blank' ? 'מלאו את כל החסרים.' : 'בחרו או כתבו תשובה.');
    b.disabled = true; const r = await checkLocal(e, answer), attempt = myTries() + 1;
    if (opt.onSave) { try { await opt.onSave(answer, r); } catch (err) { console.warn(err); } st.res = { ...r, attempt }; return draw(); }
    try { await stuWrite(d => addDoc(collection(db, 'subs'), d), { uid: auth.currentUser.uid, exerciseId: e.id, classId: e.classId, type: e.type, answer, selfScore: r.score, status: 'pending', attempt, at: Date.now(), secs: Math.round((Date.now() - st.t0) / 1000) }); }
    catch (err) { b.disabled = false; return setStatus(isDenied(err) ? 'המורה צריך לעדכן הגדרות באפליקציה. נסו שוב מאוחר יותר.' : 'השליחה נכשלה. בדקו את החיבור ונסו שוב.'); }
    st.res = { ...r, attempt }; draw();
  };
  draw();
}
/* ---------- נושאים ללמידה אישית ---------- */
const LQ = { choice: 'שאלה אמריקאית', output: 'מה יודפס?', blank: 'השלמת חסר', order: 'סידור שורות', bug: 'מצא את הבאג', code: 'כתיבת קוד (נבדק ב-AI)', num: 'חישוב: תשובה מספרית', text: 'הסבר במילים (נבדק ב-AI)' };
const classLessons = cid => S.lessons.filter(l => l.classId === cid).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
const runOf = (lid, uid) => S.runs.find(r => r.lessonId === lid && r.uid === uid);
const DAY = 864e5, daysAgo = t => t ? Math.floor((Date.now() - t) / DAY) : 0;
const courseOf = l => l?.course ? COURSES.find(c => c.id === l.course) : null;
const firstTry = x => (x?.okTry || x?.tries || 1) === 1;
// נקודות על נושאים וקורסים: עד 10 לכל שאלה (לפי מספר הניסיונות), 2 לכל "בדוק את עצמך" נכון בניסיון הראשון, ו-10 בונוס על סיום. סבבי הבונוס אחרי התרגול: bonusPts.
function coursePts(l, r) {
  if (!r) return 0; const qs = l.qs || []; let p = 0, all = qs.length > 0;
  qs.forEach((_, i) => { const x = r.res?.['q' + i]; if (x?.ok) p += Math.round(10 * attemptFactor(x.okTry || x.tries || 1)); else all = false; });
  for (const k in r.res || {}) if (/^c\d+$/.test(k) && r.res[k]?.first) p += 2;
  return p + (all ? 10 : 0) + practicePts(l, r) + reviewPts(r) + bonusPts(r);
}
const lessonPtsOf = uid => S.lessons.filter(l => (l.assigned || []).includes(uid)).reduce((a, l) => a + coursePts(l, runOf(l.id, uid)), 0);
const sentFor = (l, us) => { const old = l?.sentAt || {}, now = Date.now(); return Object.fromEntries(us.map(u => [u, old[u] || now])); };
const qStat = x => !x ? 'עוד לא ניסית' : x.pending ? '⏳ נשלח למורה, ממתין לבדיקה' : x.ok ? (x.rev ? '✓ המורה אישר: נכון' : '✓ פתרת נכון') : x.rev ? '✗ המורה בדק: עוד לא. ראו משוב' : `✗ עוד לא · ${x.tries} ניסיונות`;
function lessonStatus(l, uid) {
  const r = runOf(l.id, uid), n = (l.qs || []).length, ok = n ? (l.qs || []).filter((_, i) => r?.res?.['q' + i]?.ok).length : 0;
  if (!r) return { done: false, txt: 'חדש', cls: 'mid', ok };
  if (n && ok === n) return { done: true, txt: '✓ סיים', cls: 'ok', ok };
  return { done: !n, txt: n ? `${ok}/${n} נכון` : 'קרא', cls: n ? 'wait' : 'ok', ok };
}
function runDetail(l, uid) {
  const r = runOf(l.id, uid); if (!r) return 'עוד לא פתח';
  const np = (l.pages || []).length, pg = Math.min(np, (r.res?.page ?? 0) + 1);
  const pr = PRACTICE[l.course], px = pr ? pr.filter((_, i) => r.res?.['x' + i]) : [];
  return [np ? `קרא ${pg}/${np} עמודים` : 'קרא את ההסבר', ...(l.qs || []).map((q, i) => { const x = r.res?.['q' + i]; return `שאלה ${i + 1}: ${x ? (x.pending ? '⏳ לבדיקה' : (x.ok ? '✓' : '✗') + ` (${x.tries} ניסיונות)`) : 'לא ניסה'}`; }), ...(px.length ? [`תרגול: ${pr.filter((_, i) => r.res['x' + i]?.ok).length}/${pr.length}`] : []), ...(bnAns(r).length ? [`בונוס: ${bnAns(r).filter(x => x.ok).length}/${bnAns(r).length}`] : [])].join(' · ');
}
function vLessonsTab(c) {
  const ls = classLessons(c.id), mine = ls.filter(l => !l.course);
  return `<section class="sec"><h2>ספריית קורסים</h2><p class="mute" style="margin-top:0">קורסי למידה עצמית מוכנים: הסבר בכמה עמודים, ובסוף שאלות שה-AI בודק ונותן עליהן משוב. בחר קורס ובחר מי ילמד אותו.</p>
    ${[...new Set(COURSES.map(co => co.subject || 'C#'))].map(sub => `<div class="subjban">${subjectBanner(sub, COURSES)}<h3>${esc(sub === 'C#' ? 'תכנות ב-C#' : sub)}</h3><small>${COURSES.filter(co => (co.subject || 'C#') === sub).length} קורסים</small></div><div class="card">${COURSES.filter(co => (co.subject || 'C#') === sub).map(co => { const l = ls.find(x => x.course === co.id), n = (l?.assigned || []).length, done = l ? (l.assigned || []).filter(u => lessonStatus(l, u).done).length : 0;
      return `<div class="row">${courseArt(co, 'art thumb')}<div class="grow"><b>${esc(co.title)}</b><br><small>${esc(co.desc)} · ${co.pages.length} עמודים · ${co.qs.length} שאלות${n ? ` · <a href="#n-${esc(l.id)}">נשלח ל-${n}, ${done} סיימו</a>` : ''}</small></div><button class="btn ${n ? 'ghost' : 'or'} sm" data-act="sendCourse" data-id="${esc(c.id)}" data-co="${esc(co.id)}">${n ? 'עוד תלמידים' : 'שליחה'}</button></div>`; }).join('')}</div>`).join('')}</section>
    <section class="sec"><h2>נושאים שכתבת</h2><p class="mute" style="margin-top:0">אפשר גם לכתוב נושא משלך, לבד או עם AI.</p>
    <div class="card">${mine.map(l => { const done = (l.assigned || []).filter(u => lessonStatus(l, u).done).length;
      return `<a class="row" href="#n-${esc(l.id)}"><div class="grow"><b>${esc(l.title)}</b><br><small>${(l.assigned || []).length} תלמידים · ${done} סיימו · ${(l.qs || []).length} שאלות</small></div></a>`;  }).join('') || '<div class="empty">אין עדיין נושאים משלך.</div>'}</div></section>
    <div class="acts"><button class="btn or" data-act="lessonForm" data-id="${esc(c.id)}">נושא חדש</button><button class="btn" data-act="upForm">📤 העלאת חומר מקובץ</button>${ls.length ? `<button class="btn" data-act="bulkAssign" data-id="${esc(c.id)}">שליחת כמה נושאים לכמה תלמידים</button>` : ''}</div>`;
}
function vLessonT(l) {
  const c = find('classes', l.classId), studs = classStudents(l.classId), as = new Set(l.assigned || []);
  const mine = studs.filter(s => as.has(s.id)), done = mine.filter(s => lessonStatus(l, s.id).done).length, opened = mine.filter(s => runOf(l.id, s.id)).length;
  band([['home', 'ראשי'], ['c-' + l.classId, c?.name || 'כיתה']], l.title, 'נושא ללמידה אישית', [[mine.length, 'תלמידים'], [opened, 'פתחו'], [done, 'סיימו', 1]],
    `<button class="btn or" data-act="assignLesson" data-id="${esc(l.id)}">בחירת תלמידים</button><button class="btn ghost" data-act="dueForm" data-id="${esc(l.id)}">⏰ תאריך הגשה</button><button class="btn ghost" data-act="lessonForm" data-id="${esc(l.classId)}" data-l="${esc(l.id)}">עריכה</button>`, 0, courseOf(l));
  const late = l.due ? mine.filter(s => !lessonStatus(l, s.id).done) : [];
  return `${l.due ? `<div class="card duecard"><b>⏰ ${esc(dueTxt(l.due).replace('להגיש', 'הגשה'))}</b>${late.length ? `<br><small>עוד לא סיימו (${late.length}): ${esc(late.map(s => s.name).join(', '))}</small>` : '<br><small>כולם סיימו 🎉</small>'}</div>` : ''}<section class="sec"><h2>התלמידים שקיבלו את הנושא</h2><div class="card">${mine.map(s => { const st = lessonStatus(l, s.id);
      const r = runOf(l.id, s.id), answers = (l.qs || []).map((q, i) => [q, i, r?.res?.['q' + i]]).filter(x => x[2]?.ans);
      return `<a class="row" href="#s-${esc(s.id)}"><div class="grow"><b>${esc(s.name)}</b><br><small>${esc(runDetail(l, s.id))}</small></div><span class="pill ${st.cls}">${st.txt}</span></a>${answers.length ? `<details style="margin:-4px 0 8px"><summary><small>התשובות שכתב</small></summary>${answers.map(([q, i, x]) => `<p style="margin:8px 0 4px"><b>שאלה ${i + 1}</b> ${x.pending ? '⏳' : x.ok ? '✓' : '✗'} <button class="btn ghost sm" data-act="lrevOpen" data-id="${esc(r.id)}" data-q="${i}">${x.pending ? 'בדיקה' : 'עריכת הבדיקה'}</button></p><pre class="code">${esc(x.ans)}</pre>${x.rev?.fb ? `<p class="mute" style="margin:0">${esc(x.rev.fb)}</p>` : ''}`).join('')}</details>` : ''}`; }).join('') || '<div class="empty">עוד לא בחרת תלמידים. לחץ "בחירת תלמידים".</div>'}</div></section>
    ${courseStats(l, mine)}${practiceStats(l, mine)}${simStats(l, mine)}
    ${l.pages ? `<section class="sec"><h2>עמודי הקורס</h2>${l.pages.map((pg, i) => `<details class="card"><summary><b>עמוד ${i + 1}: ${esc((pg.match(/^##\s+(.*)/m) || [])[1] || '')}</b></summary><div class="lesson">${md(pg)}</div></details>`).join('')}</section>` : `<section class="sec"><h2>ההסבר</h2><div class="card lesson">${md(l.body)}</div></section>`}
    ${(l.qs || []).length ? `<section class="sec"><h2>שאלות התרגול</h2>${l.qs.map((q, i) => `<div class="card"><b>שאלה ${i + 1} · ${esc(LQ[q.type] || '')}</b><div class="q" style="margin:8px 0">${qh(q.prompt)}</div>${q.code ? `<pre class="code">${esc(q.code)}</pre>` : ''}${q.explain ? `<details><summary>דרך הפתרון (מוצג לתלמיד אחרי טעות)</summary><div class="lesson">${md(q.explain)}</div></details>` : ''}</div>`).join('')}</section>` : ''}`;
}
function courseStats(l, mine) {
  const runs = mine.map(s => runOf(l.id, s.id)).filter(Boolean); if (!runs.length) return '';
  const np = (l.pages || []).length, pages = (l.pages || []).map((_, i) => { const ck = runs.map(r => r.res?.['c' + i]).filter(Boolean), fp = ck.length ? Math.round(ck.filter(x => x.first).length / ck.length * 100) : null;
    return { i, reached: runs.filter(r => i === 0 || (r.res?.page ?? 0) >= i).length, fp, n: ck.length }; });
  const hard = pages.filter(x => x.n >= 2 && x.fp < 60).sort((a, b) => a.fp - b.fp)[0];
  const qrows = (l.qs || []).map((q, i) => { const xs = runs.map(r => r.res?.['q' + i]).filter(Boolean), f = xs.filter(x => x.ok && firstTry(x)).length;
    return [`שאלה ${i + 1}`, xs.length ? f / xs.length * 100 : 0, xs.length ? Math.round(f / xs.length * 100) + '%' : '–']; });
  return `<section class="sec"><h2>איפה תלמידים נעצרים</h2>${np ? `<div class="card"><p class="mute" style="margin:0 0 8px">כמה תלמידים הגיעו לכל עמוד, ובסוגריים: כמה צדקו ב"בדוק את עצמך" בניסיון הראשון.</p>
    ${bars(pages.map(x => [`עמוד ${x.i + 1}${x.fp != null ? ` (${x.fp}%)` : ''}`, x.reached, `${x.reached}/${mine.length}`]), mine.length)}
    ${hard ? `<p class="note" style="margin:8px 0 0">עמוד ${hard.i + 1} מבלבל: רק ${hard.fp}% צדקו בבדיקה בניסיון הראשון. כדאי לעבור עליו בכיתה.</p>` : ''}</div>` : ''}
    ${qrows.length ? `<div class="card"><b>הצלחה בניסיון הראשון בשאלות הסיום</b>${bars(qrows, 100)}</div>` : ''}</section>`;
}
const cpage = {}, ckState = {};
let stLvl = 0;
/* ---------- רצף ימים, חזרה מרווחת ותרגול מדורג ---------- */
// בבדיקות (?emu) אפשר "להריץ קדימה" ימים עם localStorage.skewDays.
const now = () => Date.now() + (EMU ? (+localStorage.getItem('skewDays') || 0) * DAY : 0);
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function activeDays(uid) {
  const s = new Set();
  for (const r of S.runs) if (r.uid === uid) { (r.res?.days || []).forEach(d => s.add(d)); }
  for (const u of S.subs) if (u.uid === uid && u.at) s.add(dayKey(u.at));
  return s;
}
// רצף: ימים רצופים עם פעילות. שבת בלי פעילות לא שוברת את הרצף, ואם היום עוד לא למדו, הרצף של אתמול עדיין נספר.
function streakOf(uid, days = activeDays(uid)) {
  let n = 0, t = now(); if (!days.has(dayKey(t))) t -= DAY;
  for (let k = 0; k < 400; k++, t -= DAY) { if (days.has(dayKey(t))) n++; else if (new Date(t).getDay() !== 6) break; }
  return n;
}
const WEEK_GOAL = 4, HEB_DAYS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];
function weekOf(uid, days = activeDays(uid)) {
  const t = now(), sun = t - new Date(t).getDay() * DAY;
  return HEB_DAYS.map((l, i) => ({ l, on: days.has(dayKey(sun + i * DAY)), today: i === new Date(t).getDay(), future: i > new Date(t).getDay() }));
}
function streakCard(uid) {
  const days = activeDays(uid), st = streakOf(uid, days), wk = weekOf(uid, days), cnt = wk.filter(d => d.on).length, todayOn = wk.find(d => d.today).on;
  return `<section class="card streak"><div class="srow"><div class="flame${st ? '' : ' off'}">🔥</div><div class="grow"><b>${st ? `${st} ${st === 1 ? 'יום' : 'ימים'} ברצף` : 'מתחילים רצף חדש'}</b><br><small class="mute">${todayOn ? 'למדת היום. כל הכבוד!' : st ? 'למדו משהו היום כדי לשמור על הרצף.' : 'למדו היום כדי להתחיל רצף.'}</small></div></div>
    <div class="week">${wk.map(d => `<span class="${d.on ? 'on' : ''}${d.today ? ' today' : ''}${d.future ? ' fut' : ''}">${d.on ? '✓' : d.l}<i>${d.l}</i></span>`).join('')}</div>
    <small class="mute">יעד השבוע: ${Math.min(cnt, WEEK_GOAL)}/${WEEK_GOAL} ימי למידה${cnt >= WEEK_GOAL ? ' ✓ הושג!' : ''} · שבת לא שוברת את הרצף</small></section>`;
}

// חזרה מרווחת: 3 ימים אחרי סיום קורס, ואז שבוע, ואז שבועיים. בכל חזרה 2 שאלות מהקורס.
const REV = [3, 7, 14], REV_PTS = 3;
const doneAt = r => Math.max(0, ...Object.keys(r?.res || {}).filter(k => /^q\d+$/.test(k)).map(k => r.res[k].at || 0));
function reviewDue(l, uid) {
  const co = courseOf(l); if (!co || !lessonStatus(l, uid).done) return null;
  const r = runOf(l.id, uid), rv = r?.res?.rv || []; if (rv.length >= REV.length) return null;
  const due = (rv.length ? rv.at(-1).at : doneAt(r)) + REV[rv.length] * DAY;
  return { n: rv.length, due, ready: now() >= due };
}
function reviewPool(co) {
  return [...(co.checks || []).map(c => ({ q: c.q, opts: c.opts, a: c.a, why: c.why })),
    ...(PRACTICE[co.id] || []).filter(q => q.k === 'ch').map(q => ({ q: q.q, code: q.code, opts: q.opts, a: q.a, why: q.sol, miss: q.miss }))];
}
function pickReview(l, n) {
  const pool = reviewPool(courseOf(l)); let h = 0; for (const ch of l.id + ':' + n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const a = h % pool.length, b = (a + 1 + (h >> 8) % (pool.length - 1)) % pool.length;
  return [pool[a], pool[b]];
}
function reviewCard(uid) {
  const due = S.lessons.map(l => [l, reviewDue(l, uid)]).filter(([, d]) => d?.ready); if (!due.length) return '';
  return `<section class="card review"><h3>🔁 חזרה מרווחת</h3><p class="mute" style="margin:4px 0 8px">שתי שאלות קצרות מקורס שסיימתם, כדי שלא תשכחו. ${REV_PTS} נקודות לכל תשובה נכונה.</p>
    ${due.map(([l, d]) => `<div class="row">${courseArt(courseOf(l), 'art thumb')}<div class="grow"><b>${esc(l.title)}</b><br><small>חזרה ${d.n + 1} מתוך ${REV.length} · 2 שאלות</small></div><button class="btn or sm" data-act="review" data-id="${esc(l.id)}">לחזרה</button></div>`).join('')}</section>`;
}
let rvState = null;
function drawReview() {
  const s = rvState, l = find('lessons', s.lid), q = s.qs[s.i], pick = s.picks[s.i];
  openSheet(`חזרה: ${l.title}`, `<p class="mute" style="margin-top:0">שאלה ${s.i + 1} מתוך 2</p><div class="q">${qh(q.q)}</div>${qfig(q)}${q.code ? `<pre class="code" dir="ltr">${esc(q.code)}</pre>` : ''}
    <div class="opts">${q.opts.map((o, i) => `<button class="opt${pick != null && i === q.a ? ' good' : pick === i ? ' wrong' : ''}" data-act="reviewPick" data-o="${i}"${pick != null ? ' disabled' : ''}>${mdi(o)}</button>`).join('')}</div>
    ${pick == null ? '' : pick === q.a ? `<div class="res good"><b>✓ נכון! +${REV_PTS}</b><div class="lesson">${md(q.why)}</div></div>` : `<div class="res wrong"><b>✗ לא נכון.</b> ${q.miss?.[pick] ? eqh(q.miss[pick]) : ''}<div class="lesson" style="margin-top:8px"><b>התשובה הנכונה:</b> ${mdi(q.opts[q.a])}</div><div class="lesson">${md(q.why)}</div></div>`}
    ${pick != null ? `<div class="acts"><button class="btn or wide" data-act="reviewNext">${s.i ? 'סיום החזרה' : 'לשאלה הבאה'}</button></div>` : ''}`);
}

// תרגול מדורג: 10 שאלות מהקלה למאתגרת. על טעות מוצג מיד איפה הטעות, התיקון והפתרון המלא.
const LVL = { 1: ['קל', 'ok'], 2: ['בינוני', 'mid'], 3: ['מאתגר', 'bad'] }, LVL_PTS = { 1: 3, 2: 4, 3: 5 };
const normOut = s => String(s ?? '').replace(/\r/g, '').split('\n').map(x => x.trimEnd()).join('\n').trim();
const fmtNum = x => String(+(+x).toPrecision(4)).replace('-', '−');
function prCheck(q, ans) {
  if (q.k === 'ch') return { ok: +ans === q.a, why: q.miss?.[ans] };
  if (q.k === 'out') {
    const a = normOut(ans), e = normOut(q.a), ok = a === e;
    if (ok) return { ok };
    const m = Object.entries(q.miss || {}).find(([k]) => normOut(k) === a);
    if (m) return { ok, why: m[1] };
    const al = a.split('\n'), el = e.split('\n'), k = el.findIndex((x, i) => x !== al[i]);
    const why = k < 0 ? `כתבת יותר שורות ממה שהתוכנית מדפיסה. היא מדפיסה ${el.length} ${el.length === 1 ? 'שורה' : 'שורות'} בלבד.`
      : al[k] === undefined ? `חסרה שורה: התוכנית מדפיסה גם את \`${el[k]}\`.`
      : al[k].replace(/\s+/g, '') === el[k].replace(/\s+/g, '') ? `בשורה ${k + 1} הרווחים לא נכונים: התוכנית מדפיסה \`${el[k]}\`.`
      : `ההבדל מתחיל בשורה ${k + 1}: כתבת \`${al[k] || ' '}\`, אבל התוכנית מדפיסה \`${el[k]}\`.`;
    return { ok, why };
  }
  const x = parseNum(ans); if (x == null || isNaN(x)) return { ok: false, bad: true };
  const tol = q.tol ?? 0.03, near = (v, t) => Math.abs(x - v) <= t * Math.abs(v) + 1e-9;
  if (near(q.a, tol)) return { ok: true };
  const m = (q.miss || []).find(([v]) => near(v, Math.max(tol, 1e-6)));
  if (m) return { ok: false, why: m[1] };
  const ratio = q.a ? x / q.a : 0;
  const why = q.a && near(-q.a, Math.max(tol, 1e-6)) ? 'המספר נכון, אבל **הסימן** הפוך.'
    : [1e3, 1e-3, 1e6, 1e-6].some(f => Math.abs(ratio / f - 1) <= Math.max(tol, 0.01)) ? `התשובה שלך גדולה או קטנה פי ${Math.abs(Math.log10(Math.abs(ratio))) > 4 ? 'מיליון' : 'אלף'} מהנכונה. כנראה טעות **ביחידות** או בקידומת (m, k, µ).`
    : 'החישוב לא יוצא נכון. השוו את הצעדים שלכם לפתרון המלא למטה, צעד אחרי צעד.';
  return { ok: false, why };
}
const prAns = (q, ans) => q.k === 'ch' ? q.opts[ans] : q.k === 'num' ? `${ans} ${q.unit || ''}` : ans;
const prRight = q => q.k === 'ch' ? mdi(q.opts[q.a]) : q.k === 'num' ? `<code dir="ltr">${fmtNum(q.a)} ${esc(q.unit || '')}</code>` : `<pre class="code" dir="ltr">${esc(q.a)}</pre>`;
const prState = {};
function practicePts(l, r) { const pr = PRACTICE[l.course]; if (!pr || !r) return 0; return pr.reduce((a, q, i) => a + (r.res?.['x' + i]?.ok ? LVL_PTS[q.lvl] : 0), 0); }
const reviewPts = r => (r?.res?.rv || []).reduce((a, x) => a + (x.ok || 0) * REV_PTS, 0);
function prFeedback(q, ok, ans, chk, pts) {
  if (ok) return `<div class="res good"><b>✓ נכון!${pts ? ` +${pts} נקודות` : ''}</b><details style="margin-top:8px"><summary>הפתרון המלא</summary><div class="lesson">${md(q.sol)}</div></details></div>`;
  return `<div class="res wrong fix"><b>✗ לא נכון.</b>
    <div class="fixrow"><span>התשובה שלך</span>${q.k === 'out' ? `<pre class="code" dir="ltr">${esc(ans) || ' '}</pre>` : `<div>${q.k === 'ch' ? mdi(prAns(q, ans)) : `<code dir="ltr">${esc(prAns(q, ans))}</code>`}</div>`}</div>
    ${chk.why ? `<div class="fixrow"><span>📍 איפה הטעות</span><div>${eqh(chk.why)}</div></div>` : ''}
    <div class="fixrow"><span>✅ התיקון: התשובה הנכונה</span><div>${prRight(q)}</div></div>
    <div class="fixrow"><span>📝 הפתרון המלא</span><div class="lesson">${md(q.sol)}</div></div></div>`;
}
// תיבת התשובה של שאלת תרגול. fb: המשוב אחרי שענו
function qInput(lid, q, fb, act, key) {
  const done = !!fb;
  return q.k === 'ch' ? `<div class="opts">${q.opts.map((o, j) => `<button class="opt${done && j === q.a ? ' good' : done && +fb.ans === j && !fb.ok ? ' wrong' : ''}" data-act="${act}" data-id="${esc(lid)}" data-o="${j}"${done ? ' disabled' : ''}>${mdi(o)}</button>`).join('')}</div>`
    : q.k === 'out' ? `<textarea id="prIn" class="code" dir="ltr" rows="${Math.max(3, q.a.split('\n').length + 1)}" data-k="${esc(key)}" placeholder="כתבו בדיוק את מה שיופיע במסך" ${done ? 'disabled' : ''} autocapitalize="off" autocorrect="off" spellcheck="false">${done ? esc(fb.ans) : ''}</textarea>`
    : `<div class="numrow"><input id="prIn" data-k="${esc(key)}" inputmode="decimal" dir="ltr" placeholder="התשובה" value="${done ? esc(fb.ans) : ''}" ${done ? 'disabled' : ''}>${q.unit ? `<span>${esc(q.unit)}</span>` : ''}</div>`;
}
function vPractice(l, r) {
  const pr = PRACTICE[l.course] || [], res = r?.res || {}, st = prState[l.id] || (prState[l.id] = {}), n = pr.length;
  const answered = pr.map((_, i) => res['x' + i]), firstOpen = answered.findIndex(x => !x);
  const retry = st.retry;
  let i = retry ? retry.list[retry.k] : st.show ?? (firstOpen < 0 ? null : firstOpen);
  const dots = `<div class="prdots">${pr.map((q, j) => { const x = answered[j]; return `<span class="${x ? (x.ok ? 'ok' : 'bad') : ''}${j === i ? ' cur' : ''} l${q.lvl}" title="${LVL[q.lvl][0]}">${j + 1}</span>`; }).join('')}</div>`;
  if (i == null) {
    const ok = answered.filter(x => x?.ok).length, wrong = pr.map((_, j) => j).filter(j => !answered[j]?.ok);
    const byL = [1, 2, 3].map(v => { const js = pr.map((q, j) => [q, j]).filter(([q]) => q.lvl === v); return `<div><b>${js.filter(([, j]) => answered[j]?.ok).length}/${js.length}</b><small>${LVL[v][0]}</small></div>`; }).join('');
    return `${dots}<section class="card celebrate" style="background:linear-gradient(160deg,#eefaf4,#eaf7ff);border-color:#bfe6d3" data-okc><div class="trophy">${ok >= 8 ? '🥇' : ok >= 5 ? '💪' : '🌱'}</div><h2>סיימת את התרגול!</h2><p class="mute" style="margin:0">${ok} מתוך ${n} נכונות בניסיון הראשון · +${practicePts(l, r)} נקודות</p>
      <div class="celstats">${byL}</div>
      ${wrong.length ? `<button class="btn or" data-act="prRetry" data-id="${esc(l.id)}">לתרגל שוב את ${wrong.length} השאלות שטעיתי</button><p class="mute" style="margin:8px 0 0;font-size:14px">בתרגול החוזר לא מקבלים נקודות, אבל זו הדרך הכי טובה לסגור פערים.</p>` : '<p style="margin:8px 0 0"><b>כל התשובות נכונות. מצוין!</b></p>'}${backBtn()}</section>${nextBox(l, r)}
      <div class="acts"><button class="btn ghost" data-act="coursePage" data-id="${esc(l.id)}" data-p="${l.pages.length}">חזרה לשאלות הסיום</button></div>`;
  }
  const fb = retry ? retry.fb : st.fb, done = !!fb, q = done && fb.vi != null ? qInst(l.course, i, fb.vi) : prQ(l, i, auth.currentUser.uid, retry ? 1 + (st.rn || 0) : 0), [lname, lcls] = LVL[q.lvl];
  const input = qInput(l.id, q, fb, 'prAnswer', `pr:${l.id}:${i}:${retry ? 'r' : ''}`);
  return `${dots}<section class="card prq" data-q="${esc(l.course)}:${i}:${q.vi}"><div class="prhead"><span class="pill ${lcls}">רמה: ${lname}</span><small class="mute">${retry ? `תרגול חוזר · ${retry.k + 1}/${retry.list.length}` : `שאלה ${i + 1} מתוך ${n}`} · ${LVL_PTS[q.lvl]} נק'</small></div>
    <div class="q">${qh(q.q)}</div>${qfig(q)}${q.code ? `<pre class="code" dir="ltr">${esc(q.code)}</pre>` : ''}${input}
    ${!done && q.k !== 'ch' ? `<div class="acts"><button class="btn or wide" data-act="prAnswer" data-id="${esc(l.id)}">בדיקה</button></div>` : ''}
    ${done ? prFeedback(q, fb.ok, fb.ans, fb, retry ? 0 : LVL_PTS[q.lvl]) : ''}
    ${done ? `<div class="acts"><button class="btn or wide" data-act="prNext" data-id="${esc(l.id)}">${retry ? (retry.k + 1 < retry.list.length ? 'לשאלה הבאה' : 'סיום') : firstOpen < 0 || (firstOpen === i && i === n - 1) ? 'לסיכום' : 'לשאלה הבאה'} ←</button></div>` : ''}</section>`;
}
function practiceCard(l, r) {
  const pr = PRACTICE[l.course]; if (!pr) return '';
  const ok = pr.filter((_, i) => r?.res?.['x' + i]?.ok).length, n = pr.filter((_, i) => r?.res?.['x' + i]).length;
  return `<section class="card prcard"><div class="row" style="border:0;padding:0"><div class="prico">🏋️</div><div class="grow"><b>תרגול מדורג: ${pr.length} שאלות</b><br><small>מקל למאתגר. על כל טעות תראו איפה טעיתם ואת הפתרון המלא.${n ? ` · ענית על ${n}, ${ok} נכונות` : ''}</small></div>
    <button class="btn ${n === pr.length ? 'ghost' : 'or'} sm" data-act="coursePage" data-id="${esc(l.id)}" data-p="${l.pages.length + 1}">${n === pr.length ? 'לסיכום' : n ? 'להמשיך' : 'להתחיל'}</button></div></section>`;
}

// סטטיסטיקה לקורס: רק המורה רואה (התלמידים לא יכולים לקרוא ריצות של אחרים).
function practiceStats(l, mine) {
  const pr = PRACTICE[l.course]; if (!pr || !mine.length) return '';
  const rows = mine.map(s => { const r = runOf(l.id, s.id), x = pr.map((_, i) => r?.res?.['x' + i]); return { s, r, x, n: x.filter(Boolean).length, ok: x.filter(v => v?.ok).length, rv: r?.res?.rv || [] }; });
  const started = rows.filter(w => w.n), pct = (a, b) => b ? Math.round(a / b * 100) : null;
  const lv = [1, 2, 3].map(v => { let a = 0, b = 0; rows.forEach(w => pr.forEach((q, i) => { if (q.lvl === v && w.x[i]) { b++; if (w.x[i].ok) a++; } })); return [v, pct(a, b)]; });
  const qs = pr.map((q, i) => { const ans = rows.map(w => w.x[i]).filter(Boolean), ok = ans.filter(a => a.ok).length, wrong = {};
    for (const a of ans) if (!a.ok) { const why = q.k === 'ch' ? q.miss?.[a.ans] : prCheck(qInst(l.course, i, a.v || 0), a.ans).why, k = why ? missKey(why) : 'a:' + normOut(a.ans);
      const w = wrong[k] || (wrong[k] = [q.k === 'ch' ? normOut(q.opts[a.ans]) : normOut(a.ans), 0, why]); w[1]++; }
    const top = Object.values(wrong).sort((a, b) => b[1] - a[1])[0];
    return { q, i, n: ans.length, ok, p: pct(ok, ans.length), top, topWhy: top?.[2] }; });
  const hard = qs.filter(x => x.n >= 2).sort((a, b) => a.p - b.p)[0];
  const bar = p => `<div class="meter" style="margin:4px 0 0"><i style="width:${p ?? 0}%;background:${p == null ? 'transparent' : p >= 70 ? 'var(--ok)' : p >= 40 ? '#e5a400' : 'var(--bad)'}"></i></div>`;
  return `<section class="sec"><h2>📊 סטטיסטיקת התרגול <span class="pill">רק אתה רואה</span></h2>
    <div class="card"><div class="celstats" style="justify-content:flex-start;margin:0">
      <div><b>${started.length}/${mine.length}</b><small>התחילו לתרגל</small></div>
      <div><b>${started.length ? (started.reduce((a, w) => a + w.ok, 0) / started.length).toFixed(1) : '–'}</b><small>ממוצע נכונות (מתוך ${pr.length})</small></div>
      ${lv.map(([v, p]) => `<div><b>${p == null ? '–' : p + '%'}</b><small>הצלחה ב${LVL[v][0]}</small></div>`).join('')}</div>
      ${hard && hard.p < 60 ? `<p class="note" style="margin:8px 0 0">⚠️ הכי קשה לכיתה: <b>שאלה ${hard.i + 1}</b> (${LVL[hard.q.lvl][0]}), רק ${hard.p}% צדקו.${hard.top ? ` התשובה השגויה הנפוצה: <code dir="ltr">${esc(hard.top[0].slice(0, 40))}</code>.` : ''} כדאי לעבור עליה בכיתה.</p>` : ''}</div>
    <h3 class="subh">לפי תלמיד</h3><div class="card">${rows.map(w => `<a class="row" href="#s-${esc(w.s.id)}"><div class="grow"><b>${esc(w.s.name)}</b> <small class="mute">🔥 ${streakOf(w.s.id)}</small><br><small>${w.n ? `תרגול: ${w.ok}/${pr.length} נכונות${w.n < pr.length ? ` (ענה על ${w.n})` : ''}` : 'עוד לא התחיל לתרגל'} · חזרות: ${w.rv.length}/${REV.length}${w.rv.length ? ` (${w.rv.reduce((a, x) => a + (x.ok || 0), 0)}/${w.rv.length * 2} נכונות)` : ''}</small>
      <div class="prdots mini">${pr.map((q, i) => `<span class="${w.x[i] ? (w.x[i].ok ? 'ok' : 'bad') : ''} l${q.lvl}"></span>`).join('')}</div></div><span class="pill ${w.n ? (w.ok >= 8 ? 'ok' : w.ok >= 5 ? 'mid' : 'bad') : ''}">${w.n ? Math.round(w.ok / pr.length * 100) + '%' : '–'}</span></a>`).join('')}</div>
    <h3 class="subh">לפי שאלה</h3><div class="card">${qs.map(x => `<div class="row" style="display:block"><div style="display:flex;gap:8px;align-items:center"><b>שאלה ${x.i + 1}</b><span class="pill ${LVL[x.q.lvl][1]}">${LVL[x.q.lvl][0]}</span><span class="grow"></span><small>${x.n ? `${x.p}% צדקו (${x.ok}/${x.n})` : 'אין תשובות'}</small></div>
      <small class="mute">${mdi(x.q.q)}${x.q.code ? ` <code dir="ltr">${esc(x.q.code.split('\n')[0].slice(0, 45))}${x.q.code.includes('\n') ? ' …' : ''}</code>` : ''}</small>${bar(x.p)}
      ${x.top ? `<small>טעות נפוצה (${x.top[1]}), למשל <code dir="ltr">${esc(x.top[0].slice(0, 50))}</code>${x.topWhy ? ` · ${mdi(x.topWhy)}` : ''}</small>` : ''}</div>`).join('')}</div></section>`;
}

/* ---------- סימולטור הבוכנות: ציוני "למידה עם ניבוי" ---------- */
// הסימולטור משאיר תוצאה ב-localStorage, והאפליקציה שומרת אותה ברשומת הקורס של התלמיד: res.m0 עד res.m5 (מספר המעגל).
// f = מה ניבא בכל שאלה בפעם הראשונה (0 = נכון), b = הציון הטוב ביותר, n = כמה פעמים השלים, at0/at = פעם ראשונה/אחרונה.
const simOk = f => (f || []).filter(x => x === 0).length;
const simCircuits = l => [...new Set([...(l?.pages || []).join('\n').matchAll(/\[\[pneu:cyl:(\d)\]\]/g)].map(m => +m[1]))];
let simBusy = false;
async function drainSim() {
  const uid = auth.currentUser?.uid; if (simBusy || teacher || !uid || !S.got.runs || !S.got.lessons) return;
  const read = () => { try { const q = JSON.parse(localStorage.getItem('pneu-out') || '[]'); return Array.isArray(q) ? q : []; } catch { return []; } };
  const mine = read().filter(x => x.uid === uid); if (!mine.length) return;
  simBusy = true;
  try {
    for (const x of mine) {
      const valid = PREDICT[x.sc] && Array.isArray(x.p) && x.p.length === PREDICT[x.sc].length && x.p.every(v => [0, 1, 2].includes(v));
      if (valid) {
        const l = S.lessons.find(l => simCircuits(l).includes(x.sc)) || S.lessons.find(l => simCircuits(l).length); if (!l) continue;
        const k = 'm' + x.sc, cur = runOf(l.id, uid)?.res?.[k];
        if (!cur || cur.at < x.at) await saveRun(l, null, null, { set: { [k]: { f: cur?.f || x.p, b: Math.max(cur?.b || 0, simOk(x.p)), n: (cur?.n || 0) + 1, at0: cur?.at0 || x.at, at: x.at } } });
      }
      localStorage.setItem('pneu-out', JSON.stringify(read().filter(y => !(y.uid === uid && y.at === x.at && y.sc === x.sc))));
    }
  } catch (err) { console.warn('sim result', err); } finally { simBusy = false; }
}
addEventListener('storage', e => { if (e.key === 'pneu-out') drainSim(); });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
// כל המעגלים של תלמיד, מכל הקורסים שלו.
function simOf(uid) {
  const out = {};
  for (const r of S.runs) if (r.uid === uid) for (const sc in PREDICT) { const m = r.res?.['m' + sc]; if (!m) continue; const o = out[sc];
    out[sc] = !o ? { ...m } : { f: m.at0 < o.at0 ? m.f : o.f, b: Math.max(m.b, o.b), n: m.n + o.n, at0: Math.min(m.at0, o.at0), at: Math.max(m.at, o.at) }; }
  return out;
}
const simSum = m => { const v = Object.values(m), all = Object.keys(m).reduce((a, sc) => a + PREDICT[sc].length, 0); return { n: v.length, ok: v.reduce((a, x) => a + simOk(x.f), 0), all }; };
const simCls = (ok, all) => ok >= all * .75 ? 'ok' : ok >= all * .5 ? 'mid' : 'bad';
function simStudent(uid) {
  const m = simOf(uid), ks = Object.keys(m); if (!ks.length) return '';
  return `<section class="sec"><h2>סימולטור הבוכנות: ניבויים</h2><div class="card">${ks.map(sc => { const x = m[sc], ok = simOk(x.f), all = PREDICT[sc].length, bad = PREDICT[sc].filter((_, i) => x.f[i] !== 0);
    return `<div class="row" style="display:block"><div style="display:flex;gap:8px;align-items:center"><b class="grow">${esc(CYL[sc])}</b><span class="pill ${simCls(ok, all)}">${ok}/${all}</span></div><small class="mute">${date(x.at0)}${x.n > 1 ? ` · השלים ${x.n} פעמים · הציון הטוב ביותר ${x.b}/${all}` : ''}</small>${bad.length ? `<br><small>טעה בניבוי: ${bad.map(q => esc(q.q)).join(' · ')}</small>` : ''}</div>`; }).join('')}</div></section>`;
}
function simStats(l, mine) {
  const cs = simCircuits(l); if (!cs.length || !mine.length) return '';
  const rows = mine.map(s => ({ s, m: simOf(s.id) }));
  return `<section class="sec"><h2>סימולטור הבוכנות: ניבויים <span class="pill">רק אתה רואה</span></h2>
    <p class="mute" style="margin-top:0">הציון הוא מספר הניבויים הנכונים בפעם הראשונה שהתלמיד השלים את המעגל במצב "למידה עם ניבוי".</p>
    ${cs.map(sc => { const Q = PREDICT[sc], done = rows.filter(w => w.m[sc]);
      return `<div class="card"><b>${esc(CYL[sc])}</b> <small class="mute">· השלימו ${done.length}/${mine.length}</small>
        ${rows.map(w => { const x = w.m[sc], ok = simOk(x?.f); return `<a class="row" href="#s-${esc(w.s.id)}"><div class="grow"><b>${esc(w.s.name)}</b>${x?.n > 1 ? `<br><small>השלים ${x.n} פעמים · הציון הטוב ביותר ${x.b}/${Q.length}</small>` : ''}</div><span class="pill ${x ? simCls(ok, Q.length) : ''}">${x ? `${ok}/${Q.length}` : 'עוד לא'}</span></a>`; }).join('')}
        ${done.length ? `<details class="more"><summary>לפי שאלה</summary>${Q.map((q, i) => { const p = done.map(w => w.m[sc].f[i]), ok = p.filter(v => v === 0).length, w = [1, 2].map(v => [v, p.filter(y => y === v).length]).sort((a, b) => b[1] - a[1])[0];
          return `<div class="row" style="display:block"><div style="display:flex;gap:8px"><span class="grow">${esc(q.q)}</span><small><b>${ok}/${done.length}</b> צדקו</small></div>${w[1] ? `<small class="mute">טעות נפוצה (${w[1]}): ${esc(q.o[w[0]])}</small>` : ''}</div>`; }).join('')}</details>` : ''}</div>`; }).join('')}</section>`;
}

// מספרים משתנים: לכל שאלת חישוב יש כמה גרסאות. כל תלמיד מקבל גרסה משלו, ובתרגול חוזר גרסה חדשה.
const hsh = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const rngOf = seed => () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function qInst(cid, i, vi) { const q = PRACTICE[cid]?.[i]; if (!q) return null; const v = vi ? q.vs?.[vi - 1] : null; return v ? { ...q, ...v, vi } : { ...q, vi: 0 }; }
const viFor = (q, seed) => q?.vs ? seed % (q.vs.length + 1) : 0;
const prQ = (l, i, uid, att = 0) => qInst(l.course, i, viFor(PRACTICE[l.course][i], hsh(uid + ':' + l.course + ':' + i) + att));
const missKey = why => why.replace(/`[^`]*`/g, '`#`').replace(/[−-]?\d+(\.\d+)?/g, '#');

// ---------- מבחן בגרות ----------
// מסמך lessons עם kind:'exam'. כל תלמיד מקבל שאלות משלו (גם מספרים משלו), בלי משוב עד ההגשה.
const EX_W = LVL_PTS, exState = {}; let exBusy = false;
const myExams = uid => S.exams.filter(x => (x.assigned || []).includes(uid));
function examPlan(ex, uid) {
  const rnd = rngOf(hsh(ex.id + ':' + uid)), cs = (ex.courses || []).filter(c => PRACTICE[c]);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const by = {}; for (const c of cs) for (const v of [1, 2, 3]) by[c + v] = shuffle(PRACTICE[c].map((q, i) => i).filter(i => PRACTICE[c][i].lvl === v));
  const n = Math.min(ex.n || 10, cs.reduce((a, c) => a + PRACTICE[c].length, 0)), n1 = Math.round(n * 0.3), n3 = Math.round(n * 0.3), want = { 1: n1, 3: n3, 2: n - n1 - n3 };
  const picks = []; let ci = Math.floor(rnd() * cs.length);
  for (const v of [1, 2, 3]) for (let k = 0, miss = 0; k < want[v] && miss < cs.length * 3;) { const c = cs[ci++ % cs.length], i = by[c + v].pop(); if (i == null) { miss++; continue; } picks.push([c, i]); k++; miss = 0; }
  for (const c of cs) for (const v of [2, 1, 3]) while (picks.length < n && by[c + v].length) picks.push([c, by[c + v].pop()]);
  picks.sort((a, b) => cs.indexOf(a[0]) - cs.indexOf(b[0]) || PRACTICE[a[0]][a[1]].lvl - PRACTICE[b[0]][b[1]].lvl);
  return picks.map(([c, i]) => [c, i, viFor(PRACTICE[c][i], Math.floor(rnd() * 1e6))]);
}
const planOf = r => (r?.res?.plan || []).map(x => { const [c, i, vi] = String(x).split(':'); return [c, +i, +vi]; });
const exEnd = (ex, r) => (r?.res?.start || 0) + (ex.mins || 30) * 60000;
function exGrade(plan, ans) {
  let got = 0, all = 0; const ok = plan.map(([c, i, vi], k) => { const q = qInst(c, i, vi), w = EX_W[q.lvl], a = ans?.[k]; all += w;
    const good = a != null && String(a).trim() !== '' && prCheck(q, a).ok === true; if (good) got += w; return good; });
  return { ok, score: all ? Math.round(got / all * 100) : 0 };
}
const exStatus = (ex, uid) => { const r = runOf(ex.id, uid); return r?.res?.sub ? 'done' : r?.res?.start ? 'run' : 'new'; };
const coTitle = c => COURSES.find(x => x.id === c)?.title || c;
const scoreCls = s => s >= 85 ? 'ok' : s >= 55 ? 'mid' : 'bad';
function examCard(uid) {
  const xs = myExams(uid).filter(x => exStatus(x, uid) !== 'done' && x.open !== false); if (!xs.length) return '';
  return `<section class="card examcard"><h3>📝 ${xs.length === 1 ? 'מבחן מחכה לך' : `${xs.length} מבחנים מחכים לך`}</h3>${xs.map(x => `<a class="row" href="#t-${esc(x.id)}"><div class="grow"><b>${esc(x.title)}</b><br><small>${x.n} שאלות · ${x.mins} דקות · ${(x.courses || []).map(coTitle).map(esc).join(', ')}</small></div><span class="pill ${exStatus(x, uid) === 'run' ? 'mid' : 'bad'}">${exStatus(x, uid) === 'run' ? 'בתהליך' : 'להתחיל'}</span></a>`).join('')}</section>`;
}
function myExamsList(uid) {
  const xs = myExams(uid).filter(x => exStatus(x, uid) === 'done'); if (!xs.length) return '';
  return `<section class="sec"><h2>המבחנים שלי</h2><div class="card">${xs.map(x => { const s = runOf(x.id, uid).res.sub.score; return `<a class="row" href="#t-${esc(x.id)}"><div class="grow"><b>${esc(x.title)}</b><br><small>${date(runOf(x.id, uid).res.sub.at)}</small></div><span class="pill ${scoreCls(s)}">${s}</span></a>`; }).join('')}</div></section>`;
}
function exInput(q, k, val, key) {
  if (q.k === 'ch') return `<div class="opts">${q.opts.map((o, j) => `<button class="opt${val != null && +val === j ? ' picked' : ''}" data-act="exPick" data-id="${esc(key)}" data-o="${j}">${mdi(o)}</button>`).join('')}</div>`;
  if (q.k === 'out') return `<textarea id="prIn" data-k="${esc(key + ':' + k)}" class="code" dir="ltr" rows="${Math.max(3, String(q.a).split('\n').length + 1)}" placeholder="כתבו בדיוק את מה שיופיע במסך" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(val ?? '')}</textarea>`;
  return `<div class="numrow"><input id="prIn" data-k="${esc(key + ':' + k)}" inputmode="decimal" dir="ltr" placeholder="התשובה" value="${esc(val ?? '')}">${q.unit ? `<span>${esc(q.unit)}</span>` : ''}</div>`;
}
const mmss = ms => { ms = Math.max(0, ms); const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60; return `${m}:${String(s).padStart(2, '0')}`; };
function vExamS(ex) {
  const uid = auth.currentUser.uid, r = runOf(ex.id, uid), res = r?.res || {}, st = exStatus(ex, uid);
  const topics = (ex.courses || []).map(coTitle);
  if (st === 'new') {
    band([['home', 'המסלול שלי']], ex.title, 'מבחן', [[ex.n, 'שאלות'], [ex.mins, 'דקות', 1]], '', 1);
    if (ex.open === false) return '<div class="card empty">המבחן נסגר על ידי המורה.</div>';
    return `<section class="card exintro"><h2>לפני שמתחילים</h2><ul class="lesson">
      <li>${ex.n} שאלות מהנושאים: <b>${topics.map(esc).join(', ')}</b>. מהקלה למאתגרת.</li>
      <li>יש לכם <b>${ex.mins} דקות</b>. השעון מתחיל ברגע שלוחצים "להתחיל", וממשיך לרוץ גם אם יוצאים מהאפליקציה.</li>
      <li>אין משוב בזמן המבחן. אפשר לעבור בין השאלות ולשנות תשובות עד ההגשה.</li>
      <li>כשהזמן נגמר, המבחן מוגש אוטומטית.</li>
      <li>לכל תלמיד יש שאלות ומספרים משלו.</li></ul>
      <div class="acts"><button class="btn or wide" data-act="exStart" data-id="${esc(ex.id)}">להתחיל את המבחן</button></div></section>`;
  }
  const plan = planOf(r), ans = res.a || {};
  if (st === 'run' && (now() >= exEnd(ex, r) || ex.open === false)) { setTimeout(() => A.exSubmit(ex.id, null, true), 0); return '<div class="card empty">מגישים את המבחן…</div>'; }
  if (st === 'run') {
    const s = exState[ex.id] || (exState[ex.id] = { k: 0 }), k = Math.min(s.k, plan.length - 1), [c, i, vi] = plan[k], q = qInst(c, i, vi), left = plan.filter((_, j) => ans[j] == null || String(ans[j]).trim() === '').length;
    band([], ex.title, coTitle(c), [[`${k + 1}/${plan.length}`, 'שאלה'], [plan.length - left, 'נענו']], '', 1);
    return `<div class="extimer"><span>⏱️ נשאר</span><b id="exTimer" data-end="${exEnd(ex, r)}" data-id="${esc(ex.id)}">${mmss(exEnd(ex, r) - now())}</b></div>
      <div class="prdots">${plan.map((p, j) => `<span class="${ans[j] != null && String(ans[j]).trim() !== '' ? 'ans' : ''}${j === k ? ' cur' : ''} l${PRACTICE[p[0]][p[1]].lvl}" data-act="exGo" data-id="${esc(ex.id)}" data-k="${j}" role="button" tabindex="0" aria-label="שאלה ${j + 1}${ans[j] != null && String(ans[j]).trim() !== '' ? ', נענתה' : ', לא נענתה'}"${j === k ? ' aria-current="step"' : ''}>${j + 1}</span>`).join('')}</div>
      <section class="card prq" data-q="${esc(c)}:${i}:${vi}"><div class="prhead"><span class="pill ${LVL[q.lvl][1]}">רמה: ${LVL[q.lvl][0]}</span><small class="mute">${esc(coTitle(c))} · ${EX_W[q.lvl]} נק'</small></div>
      <div class="q">${qh(q.q)}</div>${qfig(q)}${q.code ? `<pre class="code" dir="ltr">${esc(q.code)}</pre>` : ''}${exInput(q, k, ans[k], ex.id)}
      <div class="acts exnav">${k > 0 ? `<button class="btn ghost" data-act="exGo" data-id="${esc(ex.id)}" data-k="${k - 1}">→ הקודמת</button>` : ''}<span class="grow"></span>${k < plan.length - 1 ? `<button class="btn or" data-act="exGo" data-id="${esc(ex.id)}" data-k="${k + 1}">הבאה ←</button>` : ''}</div></section>
      <div class="acts"><button class="btn wide${k === plan.length - 1 ? ' or' : ''}" data-act="exAsk" data-id="${esc(ex.id)}">הגשת המבחן</button></div>`;
  }
  const sub = res.sub, ok = sub.ok || [], byC = {};
  plan.forEach(([c, i, vi], k) => { const w = EX_W[PRACTICE[c][i].lvl], b = byC[c] || (byC[c] = [0, 0, 0, 0]); b[1] += w; b[3]++; if (ok[k]) { b[0] += w; b[2]++; } });
  band([['home', 'המסלול שלי']], ex.title, 'הציון שלך', [[sub.score, 'ציון', 1], [`${ok.filter(Boolean).length}/${plan.length}`, 'שאלות נכונות'], [mmss(Math.min(sub.at, exEnd(ex, r)) - res.start), 'זמן']], '', 1);
  const show = ex.showSol !== false;
  return `<section class="card celebrate exres"><div class="trophy">${sub.score >= 85 ? '🏅' : sub.score >= 55 ? '👍' : '🌱'}</div><h2>${sub.score}</h2><p class="mute" style="margin:0">${sub.score >= 85 ? 'מצוין!' : sub.score >= 55 ? 'עברת. יש עוד מה לחזק.' : 'כדאי לחזור על החומר ולתרגל עוד.'}</p></section>
    <section class="sec"><h2>לפי נושא</h2><div class="card">${bars(Object.entries(byC).map(([c, b]) => [coTitle(c), b[1] ? b[0] / b[1] * 100 : 0, `${b[2]}/${b[3]}`]), 100)}</div>
    ${Object.entries(byC).filter(([, b]) => b[1] && b[0] / b[1] < 0.6).length ? `<p class="note">כדאי לחזור על: <b>${Object.entries(byC).filter(([, b]) => b[1] && b[0] / b[1] < 0.6).map(([c]) => esc(coTitle(c))).join(', ')}</b>. אפשר לפתוח את הקורס ולעשות שוב את התרגול.</p>` : ''}</section>
    ${show ? `<section class="sec"><h2>השאלות והפתרונות</h2>${plan.map(([c, i, vi], k) => { const q = qInst(c, i, vi), a = res.a?.[k], has = a != null && String(a).trim() !== '';
      return `<details class="card exq"><summary><span class="pill ${ok[k] ? 'ok' : 'bad'}">${ok[k] ? '✓' : '✗'}</span> <b>שאלה ${k + 1}</b> <small class="mute">${esc(coTitle(c))} · ${LVL[q.lvl][0]}</small></summary>
        <div class="q" style="margin-top:8px">${qh(q.q)}</div>${qfig(q)}${q.code ? `<pre class="code" dir="ltr">${esc(q.code)}</pre>` : ''}
        ${has ? prFeedback(q, ok[k], a, ok[k] ? {} : prCheck(q, a), 0) : `<div class="res wrong fix"><b>לא ענית על השאלה.</b><div class="fixrow"><span>✅ התשובה הנכונה</span><div>${prRight(q)}</div></div><div class="fixrow"><span>📝 הפתרון המלא</span><div class="lesson">${md(q.sol)}</div></div></div>`}</details>`; }).join('')}</section>` : '<p class="note">המורה יפרסם את הפתרונות בכיתה.</p>'}`;
}
function exReadInput(ex) {
  const el = $('#prIn'), s = exState[ex.id]; if (!el || !s) return null;
  const r = runOf(ex.id, auth.currentUser.uid), cur = r?.res?.a?.[s.k] ?? '', v = el.value;
  el.value = ''; return v === cur ? null : v;
}
async function exSave(ex, k, v) { const r = runOf(ex.id, auth.currentUser.uid); await saveRun(ex, null, null, { set: { a: { ...(r?.res?.a || {}), [k]: v } } }); }
setInterval(() => { const t = document.getElementById('exTimer'); if (!t) return; const left = +t.dataset.end - now(); t.textContent = mmss(left); t.classList.toggle('low', left < 60000);
  if (left <= 0 && !t.dataset.done) { t.dataset.done = 1; A.exSubmit(t.dataset.id, null, true); } }, 1000);

// מורה: מבחנים בכיתה, תוצאות, וייצוא לאקסל
const classExams = cid => S.exams.filter(x => x.classId === cid).sort((a, b) => (b.at || 0) - (a.at || 0));
function examRows(ex) {
  return classStudents(ex.classId).filter(s => (ex.assigned || []).includes(s.id)).map(s => { const r = runOf(ex.id, s.id), sub = r?.res?.sub;
    return { s, r, sub, plan: planOf(r), st: sub ? 'done' : r?.res?.start ? 'run' : 'new' }; });
}
function examsSection(c) {
  const xs = classExams(c.id);
  return `<section class="sec"><h2>📝 מבחנים</h2><p class="mute" style="margin-top:0">מבחן בסגנון בגרות מתוך הקורסים: כל תלמיד מקבל שאלות ומספרים משלו, עם שעון, בלי משוב עד ההגשה. הציון נבדק אוטומטית.</p>
    <div class="card">${xs.map(x => { const rows = examRows(x), d = rows.filter(w => w.sub), a = avg(d.map(w => w.sub.score));
      return `<a class="row" href="#t-${esc(x.id)}"><div class="grow"><b>${esc(x.title)}</b>${x.open === false ? ' <span class="pill">סגור</span>' : ''}<br><small>${x.n} שאלות · ${x.mins} דק' · הגישו ${d.length}/${rows.length}</small></div>${a != null ? `<span class="pill ${scoreCls(a)}">ממוצע ${a}</span>` : ''}</a>`; }).join('') || '<div class="empty">עוד אין מבחנים.</div>'}</div>
    <div class="acts"><button class="btn or" data-act="examForm" data-id="${esc(c.id)}">מבחן חדש</button></div></section>`;
}
function vExamT(ex) {
  const c = find('classes', ex.classId), rows = examRows(ex), done = rows.filter(w => w.sub), sc = done.map(w => w.sub.score), a = avg(sc);
  band([['home', 'ראשי'], ['c-' + ex.classId, c?.name || 'כיתה']], ex.title, `מבחן · ${ex.n} שאלות · ${ex.mins} דקות · ${(ex.courses || []).map(coTitle).join(', ')}`,
    [[`${done.length}/${rows.length}`, 'הגישו'], [a ?? '–', 'ממוצע', 1], [sc.length ? Math.max(...sc) : '–', 'הגבוה'], [sc.length ? Math.min(...sc) : '–', 'הנמוך']],
    `<button class="btn or" data-act="exportExam" data-id="${esc(ex.id)}">ייצוא לאקסל</button><button class="btn ghost" data-act="examOpen" data-id="${esc(ex.id)}">${ex.open === false ? 'פתיחה מחדש' : 'סגירת המבחן'}</button>`);
  const byC = {}, byQ = {};
  for (const w of done) w.plan.forEach(([cc, i, vi], k) => { const b = byC[cc] || (byC[cc] = [0, 0]); b[1]++; const okk = w.sub.ok?.[k]; if (okk) b[0]++;
    const key = cc + '#' + i, x = byQ[key] || (byQ[key] = { cc, i, n: 0, ok: 0, m: {} }); x.n++; if (okk) x.ok++;
    else { const q = qInst(cc, i, vi), an = w.r.res.a?.[k], has = an != null && String(an).trim() !== '', why = !has ? 'לא ענו' : q.k === 'ch' ? q.miss?.[an] : prCheck(q, an).why, mk = why ? missKey(why) : 'אחר'; (x.m[mk] || (x.m[mk] = { n: 0, why })).n++; } });
  const pct = (p, q) => q ? Math.round(p / q * 100) : 0, hist = [[0, 54], [55, 69], [70, 84], [85, 100]].map(([lo, hi]) => [`${lo}–${hi}`, sc.filter(s => s >= lo && s <= hi).length]);
  const qs = Object.values(byQ).sort((x, y) => x.ok / x.n - y.ok / y.n);
  return `<section class="sec"><h2>התלמידים</h2><div class="card">${rows.map(w => `<a class="row" href="#s-${esc(w.s.id)}"><div class="grow"><b>${esc(w.s.name)}</b><br><small>${w.sub ? `הגיש ${date(w.sub.at)} · ${w.sub.ok.filter(Boolean).length}/${w.plan.length} נכונות · ${mmss(Math.min(w.sub.at, exEnd(ex, w.r)) - w.r.res.start)} דק'` : w.st === 'run' ? `באמצע המבחן · ענה על ${Object.values(w.r.res.a || {}).filter(v => String(v).trim()).length}/${w.plan.length}` : 'עוד לא התחיל'}</small></div><span class="pill ${w.sub ? scoreCls(w.sub.score) : ''}">${w.sub ? w.sub.score : w.st === 'run' ? '⏱️' : '–'}</span></a>`).join('') || '<div class="empty">לא נבחרו תלמידים.</div>'}</div></section>
    ${done.length ? `<section class="sec"><h2>התפלגות הציונים</h2><div class="card">${bars(hist)}</div></section>
    <section class="sec"><h2>לפי נושא</h2><div class="card">${bars(Object.entries(byC).map(([cc, b]) => [coTitle(cc), pct(b[0], b[1]), pct(b[0], b[1]) + '%']), 100)}</div></section>
    <section class="sec"><h2>לפי שאלה <span class="pill">מהקשה לקלה</span></h2><div class="card">${qs.map(x => { const q = PRACTICE[x.cc][x.i], top = Object.values(x.m).sort((p, r) => r.n - p.n)[0];
      return `<div class="row" style="display:block"><div style="display:flex;gap:8px;align-items:center"><b>${esc(coTitle(x.cc))} · שאלה ${x.i + 1}</b><span class="pill ${LVL[q.lvl][1]}">${LVL[q.lvl][0]}</span><span class="grow"></span><small>${pct(x.ok, x.n)}% (${x.ok}/${x.n})</small></div><small class="mute">${mdi(q.q)}${q.code ? ` <code dir="ltr">${esc(q.code.split('\n')[0].slice(0, 45))}</code>` : ''}</small>
        ${top ? `<br><small>טעות נפוצה (${top.n}): ${top.why ? mdi(top.why) : 'לא ענו'}</small>` : ''}</div>`; }).join('')}</div></section>` : ''}
    <div class="acts"><button class="btn ghost" data-act="examForm" data-id="${esc(ex.classId)}" data-x="${esc(ex.id)}">עריכה ותלמידים</button><button class="btn ghost" data-act="delExam" data-id="${esc(ex.id)}">מחיקת המבחן</button></div>`;
}

// ייצוא ל-CSV שנפתח באקסל בעברית (BOM + פסיקים)
function downloadCSV(name, rows) {
  const q = v => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name.replace(/[\\/:*?"<>|]/g, '') + '.csv'; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('הקובץ ירד. פותחים אותו באקסל.');
}
function gradeRows(cid) {
  const xs = classExams(cid).slice().reverse(), studs = classStudents(cid);
  const head = ['שם', 'שם משתמש', 'סה"כ נקודות', 'נקודות מקורסים', 'קורסים שהסתיימו', 'קורסים שנשלחו', 'תרגול: תשובות נכונות', 'תרגול: נענו', 'תרגילים שנפתרו', 'ימים ברצף', 'סימולטור: מעגלים שהושלמו', 'סימולטור: ניבויים נכונים (%)', ...xs.map(x => 'מבחן: ' + x.title), 'ממוצע מבחנים'];
  return [head, ...studs.map(s => { const ls = S.lessons.filter(l => (l.assigned || []).includes(s.id)); let pok = 0, pn = 0;
    for (const l of ls) { const r = runOf(l.id, s.id); (PRACTICE[l.course] || []).forEach((_, i) => { const x = r?.res?.['x' + i]; if (x) { pn++; if (x.ok) pok++; } }); }
    const scores = xs.map(x => runOf(x.id, s.id)?.res?.sub?.score ?? null), sm = simSum(simOf(s.id));
    return [s.name, s.username, s.points || 0, lessonPtsOf(s.id), ls.filter(l => lessonStatus(l, s.id).done).length, ls.length, pok, pn,
      S.exercises.filter(e => e.classId === cid && (bestScore(s.id, e.id) ?? 0) >= 60).length, streakOf(s.id), sm.n, sm.n ? Math.round(sm.ok / sm.all * 100) : '',
      ...xs.map((x, j) => scores[j] ?? ((x.assigned || []).includes(s.id) ? 'לא הגיש' : '')), avg(scores.filter(v => v != null)) ?? ''];
  })];
}

const confetti = () => `<div class="confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${['#ff7a1a', '#4fb3e8', '#16946a', '#f5c518', '#d9423a'][i % 5]};animation-delay:${(i % 9) * 0.12}s;animation-duration:${2.2 + (i % 5) * 0.35}s"></i>`).join('')}</div>`;
function celebrate(l, r, uid) {
  const key = 'cel_' + l.id + '_' + uid, qs = l.qs || [], np = (l.pages || []).length;
  if (!localStorage.getItem(key) && sheet.hidden) { localStorage.setItem(key, Date.now()); navigator.vibrate?.([60, 40, 120]); }
  const boom = sheet.hidden && Date.now() - Number(localStorage.getItem(key) || 0) < 6000;
  const first = qs.filter((_, i) => firstTry(r?.res?.['q' + i])).length, cks = Object.keys(r?.res || {}).filter(k => /^c\d+$/.test(k) && r.res[k]?.first).length;
  return `<section class="card celebrate">${boom ? confetti() : ''}${courseArt(courseOf(l), 'art celart')}<div class="trophy">🏆</div><h2>סיימת את הקורס!</h2><p class="mute" style="margin:0">${esc(l.title)}</p>
    <div class="celstats"><div><b>+${coursePts(l, r)}</b><small>נקודות</small></div><div><b>${first}/${qs.length}</b><small>נכון בניסיון ראשון</small></div>${np ? `<div><b>${cks}/${np}</b><small>בדוק את עצמך מהניסיון הראשון</small></div>` : ''}</div>
    ${reviewDue(l, uid) && !reviewDue(l, uid).ready ? `<p class="mute" style="margin:0 0 8px;font-size:14px">🔁 חזרה קצרה על הקורס תחכה לך בעוד ${Math.max(1, Math.ceil((reviewDue(l, uid).due - now()) / DAY))} ימים.</p>` : ''}
    ${backBtn()}</section>${nextBox(l, r)}`;
}
function vCourse(l) {
  const uid = auth.currentUser.uid, r = runOf(l.id, uid), qs = l.qs || [], np = l.pages.length, st = lessonStatus(l, uid);
  let p = cpage[l.id]; if (p == null && sessionStorage.getItem('cp:' + l.id) != null) p = cpage[l.id] = Math.min(+sessionStorage.getItem('cp:' + l.id), np); if (p == null) p = cpage[l.id] = st.done || r?.res?.page >= np - 1 && r?.res?.q0 ? np : Math.min(r?.res?.page ?? 0, np - 1);
  if (!S.got.runs) delete cpage[l.id]; // ההתקדמות עוד לא נטענה: לא לקבוע עמוד עד שהיא מגיעה
  band([['home', 'המסלול שלי']], l.title, 'קורס למידה עצמית', [[Math.min(p + 1, np) + '/' + np, 'עמודים'], [st.ok + '/' + qs.length, 'שאלות נכונות', 1]], '', 1, courseOf(l));
  const steps = `<div class="steps" style="flex-wrap:wrap">${l.pages.map((_, i) => `<span class="${i < p ? 'done' : i === p ? 'on' : ''}">${i + 1}</span>`).join('')}<span class="${p === np ? 'on' : st.done ? 'done' : ''}">שאלות</span>${PRACTICE[l.course] ? `<span class="${p === np + 1 ? 'on' : PRACTICE[l.course].every((_, i) => r?.res?.['x' + i]) ? 'done' : ''}">תרגול</span>` : ''}</div><div class="meter" style="margin:8px 0 16px"><i style="width:${Math.round(Math.min(p, np) / np * 100)}%"></i></div>`;
  const co = courseOf(l);
  if (p === np + 1 && PRACTICE[l.course]) return steps + vPractice(l, r);
  if (p === np + 2 && PRACTICE[l.course]) return steps + vBonus(l, r);
  const sentAll = !st.done && qs.length > 0 && qs.every((_, i) => { const x = r?.res?.['q' + i]; return x?.ok || x?.pending; });
  if (p < np) { const ck = co?.checks?.[p], cs = ckState[l.id + ':' + p], passed = !ck || r?.res?.['c' + p]?.ok || cs?.ok;
    const check = ck ? `<section class="card selfcheck"><h3>🧠 בדוק את עצמך</h3><div class="q">${qh(ck.q)}</div><div class="opts">${ck.opts.map((o, i) => `<button class="opt${passed && i === ck.a ? ' good' : !passed && cs?.pick === i ? ' wrong' : ''}" data-act="selfCheck" data-id="${esc(l.id)}" data-p="${p}" data-o="${i}"${passed ? ' disabled' : ''}>${mdi(o)}</button>`).join('')}</div>
      ${passed ? `<div class="res good"><b>✓ נכון!</b> ${eqh(ck.why)}</div>` : cs ? '<div class="res wrong"><b>✗ לא בדיוק.</b> קראו שוב את העמוד ונסו תשובה אחרת.</div>' : '<p class="mute" style="margin:0">ענו נכון כדי להמשיך לעמוד הבא.</p>'}</section>` : '';
    return `${steps}<section class="card lesson">${md(l.pages[p])}</section>${check}
    <div class="acts" style="justify-content:space-between">${p ? `<button class="btn ghost" data-act="coursePage" data-id="${esc(l.id)}" data-p="${p - 1}">הקודם</button>` : '<span></span>'}<button class="btn or" data-act="coursePage" data-id="${esc(l.id)}" data-p="${p + 1}"${passed ? '' : ' disabled'}>${p === np - 1 ? 'לשאלות הסיום' : 'הבא'}</button></div>`; }
  return `${steps}${st.done ? celebrate(l, r, uid) : sentAll ? `<section class="card"><b>ענית על כל השאלות.</b><p class="mute" style="margin:4px 0 0">חלק מהתשובות מחכות לבדיקת המורה.</p>${backBtn()}</section>` : `<p class="note" style="margin-top:0">שאלות הסיום. פתרו את כולן. אם תטעו, תקבלו הסבר ואפשר לנסות שוב.</p>`}
    ${qs.map((q, i) => { const x = r?.res?.['q' + i];
      return `<div class="card"><div class="row" style="border:0;padding:0"><div class="grow"><b>שאלה ${i + 1}</b> <span class="kind">${esc(LQ[q.type] || '')}</span><br><small>${qStat(x)}</small></div><button class="btn ${x?.ok || x?.pending ? 'ghost' : 'or'} sm" data-act="lessonQ" data-id="${esc(l.id)}" data-q="${i}">${x ? (x.pending ? 'לצפייה' : x.rev ? 'לצפייה במשוב' : x.ok ? 'שוב' : 'לנסות שוב') : 'לפתור'}</button></div>
        ${x?.rev?.fb && !x.pending ? `<p class="mute" style="margin:8px 0 0">👩‍🏫 ${esc(x.rev.fb)}</p>` : ''}${x && !x.ok && !x.pending && !x.rev && q.explain ? `<details style="margin-top:8px"><summary><b>דרך הפתרון</b></summary><div class="lesson">${md(q.explain)}</div></details>` : ''}</div>`; }).join('')}
    ${practiceCard(l, r)}
    <div class="acts"><button class="btn ghost" data-act="coursePage" data-id="${esc(l.id)}" data-p="0">חזרה להסבר</button><button class="btn ghost" data-act="goCourses">הקורסים שלי</button></div>`;
}
function vLessonS(l) {
  if (l.pages?.length) return vCourse(l);
  const uid = auth.currentUser.uid, r = runOf(l.id, uid), qs = l.qs || [];
  band([['home', 'המסלול שלי']], l.title, 'נושא שהמורה בחר בשבילך', qs.length ? [[lessonStatus(l, uid).ok + '/' + qs.length, 'שאלות נכונות', 1]] : null, '', 1);
  return `<section class="card lesson">${md(l.body)}</section>${qs.length && lessonStatus(l, uid).done ? `<section class="card celebrate"><div class="trophy">🏆</div><h2>סיימת את הנושא!</h2>${backBtn()}</section>${nextBox(l, r)}` : ''}
    ${qs.length ? `<section class="sec"><h2>תרגול</h2><p class="mute" style="margin-top:0">אחרי שקראתם את ההסבר, נסו לפתור. אם תטעו, תקבלו הסבר על דרך הפתרון.</p>${qs.map((q, i) => { const x = r?.res?.['q' + i];
      return `<div class="card"><div class="row" style="border:0;padding:0"><div class="grow"><b>שאלה ${i + 1}</b> <span class="kind">${esc(LQ[q.type] || '')}</span><br><small>${qStat(x)}</small></div><button class="btn ${x?.ok || x?.pending ? 'ghost' : 'or'} sm" data-act="lessonQ" data-id="${esc(l.id)}" data-q="${i}">${x ? (x.pending ? 'לצפייה' : x.rev ? 'לצפייה במשוב' : x.ok ? 'שוב' : 'לנסות שוב') : 'לפתור'}</button></div>
        ${x?.rev?.fb && !x.pending ? `<p class="mute" style="margin:8px 0 0">👩‍🏫 ${esc(x.rev.fb)}</p>` : ''}${x && !x.ok && !x.pending && !x.rev && q.explain ? `<details style="margin-top:8px"><summary><b>דרך הפתרון</b></summary><div class="lesson">${md(q.explain)}</div></details>` : ''}</div>`; }).join('')}</section>` : ''}`;
}
// ההתקדמות של התלמיד נשמרת קודם בזיכרון. עדכון שמגיע מהמסד יכול להביא עותק ישן יותר (לפני השמירה האחרונה),
// ואז תשובה שנענתה הרגע הייתה נעלמת בשמירה הבאה. לכן עותק ישן מהשמירה האחרונה שלנו לא מחליף אותה.
const myRuns = {};
const freshRuns = snap => snap.docs.map(d => { const r = { ...d.data(), id: d.id }, m = myRuns[r.id]; if (m && (r.at || 0) < m.at) return { ...r, ...m }; if (m) delete myRuns[r.id]; return r; });
async function saveRun(l, i, ok, extra = {}) {
  const uid = auth.currentUser.uid, id = l.id + '_' + uid, run = runOf(l.id, uid), res = { ...(run?.res || {}) }, isL = S.lessons.includes(l), was = isL && lessonStatus(l, uid).done;
  if (i != null) { const cur = res['q' + i] || { tries: 0, ok: false }; res['q' + i] = { tries: cur.tries + 1, ok: cur.ok || !!ok, at: now(), ...extra }; if (!cur.ok && ok) res['q' + i].okTry = cur.tries + 1; else if (cur.okTry) res['q' + i].okTry = cur.okTry; }
  if (extra.page != null && i == null) res.page = Math.max(res.page ?? 0, extra.page);
  if (extra.check) res['c' + extra.check[0]] = extra.check[1];
  if (extra.set) Object.assign(res, extra.set);
  res.days = [...new Set([...(res.days || []), dayKey(now())])].slice(-200);
  const data = { uid, lessonId: l.id, classId: l.classId, read: true, res, at: Math.max(now(), (run?.at || 0) + 1) };
  if (run) Object.assign(run, data); else S.runs.push({ id, ...data });
  myRuns[id] = data;
  liveEvt(l, i, ok, extra);
  if (isL && !was && lessonStatus(l, uid).done) notifyT('lesson', '🏆 קורס הושלם', `${fname()} סיים/ה את "${l.title}"`);
  if (extra.set?.sub) notifyT('exam', '📝 מבחן הוגש', `${fname()} הגיש/ה את המבחן "${l.title}". הציון: ${extra.set.sub.score}`);
  await stuWrite(d => setDoc(doc(db, 'lessonRuns', id), d), data);
}

/* ---------- מה עכשיו: אחרי סיום קורס או תרגול ----------
   חזרה לקורסים, עוד תרגול בנושא (סבבי בונוס), הקורס הבא, או בקשה מהמורה.
   הכול נשמר בהתקדמות של התלמיד (lessonRuns): res.bn = סבבי בונוס, res.req = בקשות. */
const BN_N = 5, BN_MAX = 3, BN_PTS = 2, BN_ALL = 5, REQ_AGAIN = 3;
const bnRounds = r => (r?.res?.bn || []).slice(0, BN_MAX), bnDone = b => b.a.length >= b.qs.length;
function bnAns(r) { return bnRounds(r).flatMap(b => b.a); }
const bnPtsOf = b => { const ok = b.a.filter(x => x.ok).length; return ok * BN_PTS + (bnDone(b) && ok === b.qs.length ? BN_ALL : 0); };
function bonusPts(r) { return bnRounds(r).reduce((a, b) => a + bnPtsOf(b), 0); }
const bnLeft = (l, r) => { const n = (PRACTICE[l.course] || []).length, used = bnRounds(r).flatMap(b => b.qs).length; return Math.min(BN_MAX - bnRounds(r).length, Math.ceil(Math.max(0, n - used) / BN_N)); };
// חמש שאלות לסבב: קודם מה שטעו בו, אחר כך שאלות שיש להן מספרים חדשים. שאלה לא חוזרת בין סבבים.
function bnPick(l, r, uid) {
  const pr = PRACTICE[l.course] || [], used = new Set(bnRounds(r).flatMap(b => b.qs.map(x => +x.split(':')[0]))), n = bnRounds(r).length, x = i => r?.res?.['x' + i];
  const rank = i => (x(i)?.ok ? 2 : 0) + (pr[i].vs?.length ? 0 : 1);
  return pr.map((_, i) => i).filter(i => !used.has(i)).sort((a, b) => rank(a) - rank(b) || hsh(uid + a + ':' + n) - hsh(uid + b + ':' + n)).slice(0, BN_N)
    .sort((a, b) => pr[a].lvl - pr[b].lvl || a - b)
    .map(i => { const t = (pr[i].vs?.length || 0) + 1, seen = x(i)?.v ?? viFor(pr[i], hsh(uid + ':' + l.course + ':' + i)); return i + ':' + (seen + 1) % t; });
}
const bnFb = {};
const backBtn = () => '<button class="btn wide backc" data-act="goCourses">📚 חזרה לקורסים שלי</button>';
function vBonus(l, r) {
  const rs = bnRounds(r), b = rs.at(-1), fb = bnFb[l.id];
  if (!b) return `${nextBox(l, r)}<div class="acts">${backBtn()}</div>`;
  const k = fb ? fb.k : b.a.length, dots = `<div class="prdots">${b.qs.map((_, j) => `<span class="${b.a[j] ? (b.a[j].ok ? 'ok' : 'bad') : ''}${j === k ? ' cur' : ''}">${j + 1}</span>`).join('')}</div>`;
  if (k >= b.qs.length) { const ok = b.a.filter(x => x.ok).length;
    return `${dots}<section class="card celebrate"><div class="trophy">${ok === b.qs.length ? '🌟' : ok >= 3 ? '💪' : '🌱'}</div><h2>+${bnPtsOf(b)} נקודות בונוס</h2><p class="mute" style="margin:0">סבב ${rs.length}: ${ok} מתוך ${b.qs.length} נכונות${ok === b.qs.length ? `, כולל ${BN_ALL} על סבב מושלם` : ''}</p>${backBtn()}</section>${nextBox(l, r)}`; }
  const [qi, vi] = b.qs[k].split(':').map(Number), q = qInst(l.course, qi, vi);
  if (!q) return `${dots}<section class="card">המורה הסיר את השאלה הזאת.<div class="acts"><button class="btn or wide" data-act="bnSkip" data-id="${esc(l.id)}">לשאלה הבאה ←</button></div></section>`;
  return `${dots}<section class="card prq"><div class="prhead"><span class="pill mid">⭐ סבב בונוס ${rs.length}</span><small class="mute">שאלה ${k + 1} מתוך ${b.qs.length} · ${BN_PTS} נק'</small></div>
    <div class="q">${qh(q.q)}</div>${qfig(q)}${q.code ? `<pre class="code" dir="ltr">${esc(q.code)}</pre>` : ''}${qInput(l.id, q, fb, 'bnAnswer', `bn:${l.id}:${rs.length}:${k}`)}
    ${fb ? `${prFeedback(q, fb.ok, fb.ans, fb, BN_PTS)}<div class="acts"><button class="btn or wide" data-act="bnNext" data-id="${esc(l.id)}">${k + 1 < b.qs.length ? 'לשאלה הבאה' : 'לסיכום'} ←</button></div>`
      : q.k !== 'ch' ? `<div class="acts"><button class="btn or wide" data-act="bnAnswer" data-id="${esc(l.id)}">בדיקה</button></div>` : ''}</section>`;
}
async function bnSave(l, ans, k) {
  const r = runOf(l.id, auth.currentUser.uid), rs = bnRounds(r), b = rs.at(-1);
  await saveRun(l, null, null, { set: { bn: [...rs.slice(0, -1), { ...b, a: [...b.a, ans] }] }, bn: { k, ok: ans.ok } });
}
// הקורס הבא בספרייה באותו מקצוע, שהתלמיד עוד לא קיבל
function libNext(l) {
  const i = COURSES.findIndex(c => c.id === l?.course); if (i < 0) return null;
  const has = new Set(S.lessons.map(x => x.course)); return COURSES.slice(i + 1).find(c => !c.mine && c.subject === COURSES[i].subject && !has.has(c.id)) || null;
}
// בקשה פתוחה עד שהמורה שולח קורס (או מבחן) חדש. at: מתי נשלחה
const reqAt = (x, uid) => x.sentAt?.[uid] || x.at || 0;
function reqOf(uid, kind) {
  let q = null; for (const r of S.runs) if (r.uid === uid) { const x = r.res?.req?.[kind]; if (x?.at > (q?.at || 0)) q = x; }
  return q && !(kind === 'exam' ? S.exams : S.lessons).some(x => (x.assigned || []).includes(uid) && reqAt(x, uid) > q.at) ? q : null;
}
const nbRow = (ico, title, sub, btn) => `<div class="row"><div class="prico">${ico}</div><div class="grow"><b>${title}</b><br><small>${sub}</small></div>${btn}</div>`;
function nextBox(l, r, home) {
  const uid = auth.currentUser.uid, rows = [], go = (p, t, c = 'or') => `<button class="btn ${c} sm" data-act="coursePage" data-id="${esc(l.id)}" data-p="${p}">${t}</button>`;
  const done = lessonStatus(l, uid).done, pr = PRACTICE[l.course], np = (l.pages || []).length;
  if (!home && np) {
    const left = (pr || []).filter((_, i) => !r?.res?.['x' + i]), last = bnRounds(r).at(-1), n = bnLeft(l, r);
    if (!done) rows.push(nbRow('🏁', 'שאלות הסיום', 'נשארו שאלות סיום בקורס הזה.', go(np, 'להמשיך')));
    if (left.length) rows.push(nbRow('⭐', 'עוד תרגול בנושא', `${left.length} שאלות על ${esc(l.title)}. עד ${left.reduce((a, q) => a + LVL_PTS[q.lvl], 0)} נקודות בונוס.`, go(np + 1, 'לתרגול')));
    else if (last && !bnDone(last)) rows.push(nbRow('⭐', 'סבב הבונוס מחכה', `נשארו ${last.qs.length - last.a.length} שאלות בסבב.`, go(np + 2, 'להמשיך')));
    else if (n > 0) rows.push(nbRow('⭐', 'עוד תרגול בנושא', `סבב של ${BN_N} שאלות. עד ${BN_N * BN_PTS + BN_ALL} נקודות בונוס. ${n === 1 ? 'נשאר סבב אחד' : `נשארו ${n} סבבים`}.`, `<button class="btn or sm" data-act="bnStart" data-id="${esc(l.id)}">לסבב</button>`));
    else if (pr) rows.push(nbRow('🌟', 'סיימת את כל סבבי הבונוס', `צברת בהם ${bonusPts(r)} נקודות.`, ''));
  }
  const next = S.lessons.filter(x => x.id !== l.id && !lessonStatus(x, uid).done).sort((a, b) => !!runOf(b.id, uid) - !!runOf(a.id, uid) || reqAt(a, uid) - reqAt(b, uid))[0];
  const exam = myExams(uid).find(x => exStatus(x, uid) !== 'done' && x.open !== false);
  if (next) rows.push(nbRow('📘', `הקורס הבא: ${esc(next.title)}`, runOf(next.id, uid) ? 'כבר התחלת אותו.' : 'המורה כבר פתח לך אותו.', `<a class="btn sm" href="#l-${esc(next.id)}">ללמוד</a>`));
  else if (done) {
    const lib = libNext(l), ask = (kind, ico, title, sub, extra = '') => { const q = reqOf(uid, kind), sent = q && now() - q.at < REQ_AGAIN * DAY;
      rows.push(nbRow(ico, title, sent ? `✓ הבקשה נשלחה למורה (${date(q.at)}).` : sub, sent ? '' : `<button class="btn sm" data-act="askReq" data-id="${esc(l.id)}" data-kind="${kind}"${extra}>לבקש</button>`)); };
    ask('course', '🙋', 'בקשה לקורס חדש', lib ? `סיימת את כל הקורסים שקיבלת. הבא בתור: ${esc(lib.title)}.` : 'סיימת את כל הקורסים שקיבלת.', lib ? ` data-co="${esc(lib.id)}"` : '');
    if (exam) rows.push(nbRow('🎓', esc(exam.title), `${exam.n} שאלות, ${exam.mins} דקות.`, `<a class="btn sm" href="#t-${esc(exam.id)}">להתחיל</a>`));
    else ask('exam', '🎓', 'תרגול מסכם לבגרות', 'המורה יכין לך שאלות מכל מה שלמדת.');
  }
  return rows.length ? `<section class="card nextbox"><h3>מה עכשיו?</h3>${rows.join('')}</section>` : '';
}
// במסך הקורסים: כשאין יותר קורסים פתוחים
function homeNext(uid) {
  if (!S.got.lessons || !S.got.runs || !S.lessons.length || S.lessons.some(l => !lessonStatus(l, uid).done)) return '';
  const l = [...S.lessons].sort((a, b) => doneAt(runOf(b.id, uid)) - doneAt(runOf(a.id, uid)))[0]; return nextBox(l, runOf(l.id, uid), true);
}
// ---------- המורה: הבקשות של התלמידים ----------
const reqNote = (uid, kind) => `req_${uid}_${kind}`;
function openReqs() {
  if (!S.got.runs || !S.got.lessons) return [];
  return S.users.filter(u => u.status === 'approved').flatMap(s => ['course', 'exam'].map(kind => ({ s, kind, q: reqOf(s.id, kind) }))).filter(x => x.q && x.q.at > (S.notes[reqNote(x.s.id, x.kind)]?.at || 0)).sort((a, b) => b.q.at - a.q.at);
}
function reqsCard() {
  const rs = openReqs(); if (!rs.length) return '';
  return `<div class="card"><h3>📨 בקשות מתלמידים</h3>${rs.map(({ s, kind, q }) => { const co = kind === 'course' && COURSES.find(c => c.id === q.co), id = esc(s.id);
    return `<div class="row"><div class="grow"><a href="#s-${id}"><b>${esc(s.name)}</b></a> <small class="mute">${agoT(q.at)}</small><br><small>${kind === 'exam' ? 'מבקש/ת תרגול מסכם לבגרות' : `סיים/ה הכול ומבקש/ת קורס חדש${co ? `. הבא בתור: ${esc(co.title)}` : ''}`}</small>
      <div class="reqb">${kind === 'exam' ? `<button class="btn or sm" data-act="examForm" data-id="${esc(s.classId)}" data-u="${id}">הכנת תרגול</button>` : `${co ? `<button class="btn or sm" data-act="reqSend" data-id="${id}" data-co="${esc(co.id)}">לשלוח את הקורס</button>` : ''}<button class="btn ${co ? 'ghost' : 'or'} sm" data-act="assignFor" data-id="${id}">${co ? 'קורס אחר' : 'בחירת קורס'}</button>`}<button class="btn ghost sm" data-act="reqDone" data-id="${id}" data-kind="${kind}">הסרה</button></div></div></div>`; }).join('')}</div>`;
}
let goC = false;
Object.assign(A, {
  goCourses() { goC = true; if (['', '#home'].includes(location.hash)) { render(); toCourses(); } else location.hash = 'home'; },
  async bnStart(lid) { const l = find('lessons', lid), uid = auth.currentUser.uid, r = runOf(lid, uid), last = bnRounds(r).at(-1); if (!l) return;
    delete bnFb[lid]; cpage[lid] = l.pages.length + 2;
    let p; if (!last || bnDone(last)) { const qs = bnPick(l, r, uid); if (!qs.length || bnLeft(l, r) < 1) return; p = saveRun(l, null, null, { set: { bn: [...bnRounds(r), { at: now(), qs, a: [] }] } }); }
    render(); scrollTo(0, 0); await p?.catch(err => { console.warn(err); toast('השמירה נכשלה. בדקו את החיבור.'); }); },
  bnAnswer(lid, el) { const l = find('lessons', lid), b = bnRounds(runOf(lid, auth.currentUser.uid)).at(-1); if (!b || bnFb[lid] || bnDone(b)) return;
    const k = b.a.length, [i, vi] = b.qs[k].split(':').map(Number), q = qInst(l.course, i, vi), ans = q.k === 'ch' ? el.dataset.o : $('#prIn')?.value ?? '';
    if (!String(ans).trim()) return toast('כתבו תשובה'); const chk = prCheck(q, ans); if (chk.bad) return toast('כתבו מספר, למשל 2.5');
    bnFb[lid] = { k, ok: !!chk.ok, ans: String(ans), why: chk.why }; navigator.vibrate?.(chk.ok ? 30 : [20, 40, 20]);
    const p = bnSave(l, { ok: !!chk.ok, at: now() }, k); render(); p.catch(err => { console.warn(err); toast('השמירה נכשלה. בדקו את החיבור.'); }); },
  bnNext(lid) { delete bnFb[lid]; render(); scrollTo(0, 0); },
  bnSkip(lid) { const l = find('lessons', lid), b = bnRounds(runOf(lid, auth.currentUser.uid)).at(-1), p = bnSave(l, { ok: false, at: now() }, b.a.length); render(); return p; },
  async askReq(lid, b) { const l = find('lessons', lid), uid = auth.currentUser.uid, kind = b.dataset.kind, old = runOf(lid, uid)?.res, co = COURSES.find(c => c.id === b.dataset.co);
    b.disabled = true;
    try { await saveRun(l, null, null, { set: { req: { ...(old?.req || {}), [kind]: { at: now(), ...(co ? { co: co.id } : {}) } } } }); }
    catch (err) { console.warn(err); const r = runOf(lid, uid); if (r && old) r.res = old; render(); return toast('הבקשה לא נשלחה. בדקו את החיבור ונסו שוב.'); }
    notifyT('req', '📨 בקשה מתלמיד', kind === 'exam' ? `${fname()} מבקש/ת תרגול מסכם לבגרות` : `${fname()} סיים/ה את כל הקורסים ומבקש/ת קורס חדש${co ? `. הבא בתור: ${co.title}` : ''}`);
    render(); toast('הבקשה נשלחה למורה'); },
  async reqSend(uid, b) { const s = find('users', uid), co = COURSES.find(c => c.id === b.dataset.co), l = classLessons(s.classId).find(x => x.course === co.id); b.disabled = true;
    try { if (l) { const as = [...new Set([...(l.assigned || []), uid])]; await updateDoc(doc(db, 'lessons', l.id), { assigned: as, sentAt: sentFor(l, as) }); } else await newCourseLesson(s.classId, co, [uid]);
      toast(`"${co.title}" נשלח ל${s.name.split(' ')[0]}`); } catch (err) { b.disabled = false; throw err; } },
  async reqDone(uid, b) { await setDoc(doc(db, 'notes', reqNote(uid, b.dataset.kind)), { at: now(), uid }); }
});
function toCourses() { if (!goC) return; goC = false; (document.getElementById('mycourses') || app).scrollIntoView({ block: 'start' }); }

/* ---------- בזמן אמת: התלמיד מדווח מה הוא עושה עכשיו (live/{uid}), והמורה רואה ---------- */
const LIVE_BEAT = 120000, ONLINE = 270000;
let liveLast = 0, liveWhere = '', msgNoteAt = 0, boardWait = null;
const liveKey = () => 'live:' + auth.currentUser?.uid + ':' + dayKey(now());
function liveCnt() { try { return JSON.parse(localStorage.getItem(liveKey())) || { ok: 0, bad: 0, wrong: 0 }; } catch { return { ok: 0, bad: 0, wrong: 0 }; } }
function liveWhereNow() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home', [k, ...rest] = h.split('-'), id = rest.join('-');
  let w = 'במסך הראשי';
  if (k === 'l') { const l = find('lessons', id); if (l) { const np = (l.pages || []).length, p = cpage[l.id]; w = l.title + (np ? (p == null || p < np ? ` · עמוד ${(p ?? 0) + 1} מתוך ${np}` : p === np ? ' · שאלות הסיום' : p === np + 2 ? ' · סבב בונוס' : ' · תרגול') : ''); } }
  else if (k === 't') w = 'במבחן: ' + (find('exams', id)?.title || '');
  else if (k === 'x') w = 'בתרגיל: ' + (find('exercises', id)?.title || '');
  else if (k === 'f') w = 'קורא משוב';
  else if (k === 'b') w = 'בלוח המשותף';
  if (!sheet.hidden && $('#stitle')?.textContent) w += ' · ' + $('#stitle').textContent;
  return w.slice(0, 160);
}
function liveTick(extra, force) {
  if (teacher || !auth.currentUser || S.profile?.status !== 'approved' || !S.myClass) return;
  const w = liveWhereNow(), t = now(), away = document.hidden;
  if (!force && !extra && w === liveWhere && t - liveLast < (away ? 1e9 : LIVE_BEAT)) return;
  liveWhere = w; liveLast = t;
  const c = liveCnt(), d = { uid: auth.currentUser.uid, classId: S.profile.classId, name: S.profile.name, where: w, at: t, away, day: dayKey(t), ok: c.ok, bad: c.bad, wrong: c.wrong, stuck: c.wrong >= 3, ...(extra || {}) };
  stuWrite(x => setDoc(doc(db, 'live', auth.currentUser.uid), x, { merge: true }), d).catch(err => console.warn('live', err));
}
function liveEvt(l, i, ok, extra) {
  if (teacher) return;
  let what = null, good = null;
  if (i != null) { what = `שאלה ${i + 1}${extra.pending ? ' (נשלחה למורה)' : ''}`; good = extra.pending ? null : !!ok; }
  else if (extra.check) { what = `בדוק את עצמך, עמוד ${+extra.check[0] + 1}`; good = !!extra.check[1].ok; }
  else if (extra.set) { const k = Object.keys(extra.set).find(x => /^x\d+$/.test(x)); if (k) { what = `תרגול ${+k.slice(1) + 1}`; good = !!extra.set[k].ok; } else if (extra.set.sub) what = 'הגיש את המבחן'; else if (extra.bn) { what = `סבב בונוס, שאלה ${extra.bn.k + 1}`; good = extra.bn.ok; } }
  if (what == null) return liveTick();
  const c = liveCnt(); if (good === true) { c.ok++; c.wrong = 0; } else if (good === false) { c.bad++; c.wrong++; }
  try { localStorage.setItem(liveKey(), JSON.stringify(c)); } catch {}
  liveTick({ last: { what: `${l.title} · ${what}`, ok: good, at: now() } }, true);
  if (good === false && c.wrong === 3) notifyT('stuck', '🧱 תלמיד תקוע', `${fname()} טעה/תה 3 פעמים ברצף ב"${l.title}" (${what})`);
}
setInterval(() => { liveTick(); if (teacher && location.hash === '#k-live' && !sheetBusy()) render(); }, 30000);
document.addEventListener('visibilitychange', () => liveTick(null, true));

// הלוח המשותף נפתח לפי הכתובת: #b אצל התלמיד, #b-<uid> אצל המורה
function syncBoard(k, id) {
  let sid = null;
  if (k === 'b' && ready && auth.currentUser) { if (teacher) sid = find('users', id) ? id : null; else if (S.profile?.status === 'approved' && S.myClass) sid = auth.currentUser.uid; }
  if (sid === boardOpen() || (sid && sid === boardWait)) return; closeBoard(); boardWait = sid; if (!sid) return;
  const uid = auth.currentUser.uid, st = teacher ? find('users', sid) : null, denied = err => { console.warn('board', err); if (isDenied(err)) { rulesOld = true; toast('כדי להשתמש בלוח, המורה צריך לעדכן את חוקי האבטחה ב-Firebase'); } };
  // קודם שומרים את מסמך השיחה, ורק אז פותחים: בלי המסמך, למורה אין עדיין הרשאה לקווים ולהודעות
  (teacher ? setDoc(doc(db, 'sessions', sid), { uid: sid, classId: st.classId, owner: find('classes', st.classId)?.owner || uid, name: st.name, status: 'open', openedAt: now(), tAt: now() }, { merge: true })
    : stuWrite(d => setDoc(doc(db, 'sessions', sid), d, { merge: true }), { uid: sid, classId: S.profile.classId, name: S.profile.name, sAt: now() })).catch(denied).then(() => {
  if (boardWait !== sid) return; boardWait = null;
  openBoard({ db, sid, me: uid, teacher, toast, myName: teacher ? 'המורה' : fname(), other: teacher ? st.name.split(' ')[0] : 'המורה', title: teacher ? 'לוח משותף עם ' + st.name : 'לוח משותף עם המורה',
    onExit: () => { if (history.length > 1) history.back(); else location.hash = teacher ? 'k-live' : 'home'; },
    onMsg: (t, ses) => { if (!teacher && now() - (ses?.tAt || 0) > 70000 && now() - msgNoteAt > 120000) { msgNoteAt = now(); notifyT('msg', '💬 הודעה מ' + fname(), t.slice(0, 200)); } } }); });
}

/* ---------- המורה: המסך "בזמן אמת" ---------- */
const helpReqs = () => (S.sessions || []).filter(x => x.status === 'help').sort((a, b) => (b.help || 0) - (a.help || 0));
const isOn = x => x && !x.away && now() - (x.at || 0) < ONLINE;
const agoT = t => { const m = Math.round((now() - t) / 60000); return m < 1 ? 'עכשיו' : m < 60 ? `לפני ${m} דק'` : m < 1440 ? `לפני ${Math.round(m / 60)} שע'` : `לפני ${Math.round(m / 1440)} ימים`; };
function helpReqCard() {
  const h = helpReqs(); if (!h.length) return '';
  return `<div class="card helpreq"><h3>✋ מבקשים עזרה עכשיו</h3>${h.map(x => `<div class="row"><div class="grow"><b>${esc(x.name)}</b> <small class="mute">${agoT(x.help)}</small><br><small>${esc(x.where || '')}</small></div><a class="btn or sm" href="#b-${esc(x.id)}">פתיחת לוח</a></div>`).join('')}</div>`;
}
function liveCard(s, x) {
  const on = isOn(x), today = x?.day === dayKey(now()), stuck = on && x.stuck, ses = (S.sessions || []).find(y => y.id === s.id);
  return `<div class="lcard${on ? ' on' : ''}${stuck ? ' stuck' : ''}"><div class="row" style="border:0;padding:0"><div class="face">${esc(s.name.trim()[0] || '?')}<i></i></div>
    <div class="grow"><b>${esc(s.name)}</b>${ses?.status === 'help' ? ' <span class="pill bad">✋ מבקש עזרה</span>' : ''}${stuck ? ' <span class="pill bad">🧱 3 טעויות ברצף</span>' : ''}<br><small class="mute">${x ? (on ? '🟢 ' + esc(x.where || '') : `לא מחובר · נראה ${agoT(x.at)}`) : 'עוד לא נכנס'}</small></div></div>
    ${x?.last && today ? `<p class="llast ${x.last.ok === false ? 'bad' : x.last.ok ? 'ok' : ''}">${x.last.ok === false ? '✗' : x.last.ok ? '✓' : '•'} ${esc(x.last.what)} <small class="mute">${agoT(x.last.at)}</small></p>` : ''}
    <div class="lfoot"><small class="mute">היום: <b class="okc">✓ ${today ? x.ok || 0 : 0}</b> · <b class="badc">✗ ${today ? x.bad || 0 : 0}</b></small><span class="grow"></span><a class="btn ghost sm" href="#s-${esc(s.id)}">כרטיס</a><a class="btn ${ses?.status === 'help' ? 'or' : 'ghost'} sm" href="#b-${esc(s.id)}">✍️ לוח</a></div></div>`;
}
function vTLive() {
  const L = Object.fromEntries((S.live || []).map(x => [x.id, x])), cls = [...S.classes].sort(byOrder), n = (S.live || []).filter(isOn).length;
  band([['home', 'ראשי']], 'בזמן אמת', 'מי מתרגל עכשיו, מה הוא עושה, ואיך הולך לו. מתעדכן לבד.', [[n, 'מחוברים עכשיו', n > 0], [helpReqs().length, 'מבקשים עזרה', helpReqs().length > 0]]);
  const rank = (s, x) => (isOn(x) ? 0 : 10) - (x?.stuck && isOn(x) ? 5 : 0) - ((S.sessions || []).some(y => y.id === s.id && y.status === 'help') ? 8 : 0);
  return `<div class="tbody">${S.liveErr ? '<div class="warn"><b>צריך לעדכן את חוקי האבטחה ב-Firebase</b> כדי לראות את התלמידים בזמן אמת ולפתוח לוח משותף. <button class="btn sm" data-act="settings">להגדרה</button></div>' : ''}
    ${helpReqCard()}
    ${cls.map(c => { const st = classStudents(c.id).sort((a, b) => rank(a, L[a.id]) - rank(b, L[b.id]) || (L[b.id]?.at || 0) - (L[a.id]?.at || 0));
      return `<h3 class="tsec lsec">${esc(c.name)} <small class="mute">${st.filter(s => isOn(L[s.id])).length}/${st.length} מחוברים</small></h3>${st.length ? `<div class="lgrid">${st.map(s => liveCard(s, L[s.id])).join('')}</div>` : '<div class="card empty">אין עדיין תלמידים בכיתה.</div>'}`; }).join('')}
    <p class="mute" style="margin:16px 4px"><small>תלמיד נחשב מחובר כשהאפליקציה פתוחה אצלו. "תקוע" אומר שטעה 3 פעמים ברצף. בלחיצה על "לוח" נפתח לוח משותף עם התלמיד, והוא מקבל הודעה להצטרף.</small></p></div>`;
}

/* ---------- כמה מורים ----------
   תלמיד כותב (הרשמה, הגשה, התקדמות) בשם המורה של הכיתה שלו. אם חוקי האבטחה עוד ישנים, כותבים בלי. */
async function stuWrite(write, data, owner = S.myClass?.owner) {
  if (owner) { try { return await write({ ...data, owner }); } catch (err) { if (!isDenied(err)) throw err; } }
  return write(data);
}
// פעם אחת: כל מה שנוצר לפני שהיו כמה מורים שייך למנהל
async function migrateOwner(U) {
  let ok = true;
  for (const k of [...OWNED, 'users', 'subs', 'lessonRuns']) try { const snap = await getDocs(collection(db, k)), todo = snap.docs.filter(d => !d.data().owner);
      for (let i = 0; i < todo.length; i += 400) { const b = fsWriteBatch(db); todo.slice(i, i + 400).forEach(d => b.update(d.ref, { owner: U })); await b.commit(); } } catch (err) { ok = false; console.info('migrate', k, err.code); }
  try { if (!ok) return;
    // כשהחוקים החדשים כבר פעילים, אין יותר רשומות בלי מורה ואפשר להפסיק לבדוק
    const v2 = await getDocs(collection(db, 'teachers')).then(() => true, () => false);
    if (v2) { await fsSetDoc(doc(db, 'config', 'teacher'), { v2: Date.now() }, { merge: true }); teacherInfo.v2 = Date.now(); }
  } catch (err) { console.warn('migrate', err); }
}
const markedRead = new Set();
const notifyId = () => isAdmin ? 'notify' : 'notify_' + auth.currentUser.uid;
const coKey = cid => 'co_' + cid + (isAdmin ? '' : '__' + auth.currentUser.uid);
function markRead(l) { if (!S.got.runs || runOf(l.id, auth.currentUser.uid) || markedRead.has(l.id)) return; markedRead.add(l.id); saveRun(l, null).catch(err => console.warn('mark read', err)); }

const QG = { '': [], choice: ['p', 'opts', 'ex'], output: ['p', 'code', 'out', 'ex'], blank: ['p', 'code', 'ex'], order: ['p', 'code', 'ex'], bug: ['p', 'code', 'ex'], code: ['p', 'code', 'ex'], num: ['p', 'out', 'ex'], text: ['p', 'code', 'ex'] };
function qKind(i, t) {
  const box = sbody.querySelector(`[data-qb="${i}"]`); if (!box) return;
  box.querySelectorAll('[data-g]').forEach(el => { el.hidden = !(QG[t] || []).includes(el.dataset.g); });
  const h = box.querySelector('.q-help'); if (h) h.textContent = t === 'code' ? 'פתרון לדוגמה בקוד. ה-AI משווה אליו את הקוד של התלמיד.' : t === 'text' ? 'תשובה לדוגמה. ה-AI משווה אליה את התשובה של התלמיד.' : KINDS[t]?.help || '';
  box.querySelector('.q-code')?.classList.toggle('code', t !== 'text');
  const ol = box.querySelector('[data-g=out] label'); if (ol) ol.textContent = t === 'num' ? 'התשובה הנכונה (מספר. מקבלים סטייה של 3%)' : 'הפלט הנכון';
}

// "למי?": כל הכיתה או תלמידים מסוימים
function whoBox(cid, assigned) {
  const some = (assigned || []).length > 0;
  return `<label>למי השלב?</label><div class="seg" id="who" data-v="${some ? 'some' : 'all'}"><button type="button" class="${some ? '' : 'on'}" data-act="who" data-id="all">כל הכיתה</button><button type="button" class="${some ? 'on' : ''}" data-act="who" data-id="some">תלמידים מסוימים</button></div>
    <div id="whoPick"${some ? '' : ' hidden'}>${studentPicker(cid, new Set(assigned || []))}</div>`;
}
const whoPicked = () => document.getElementById('who')?.dataset.v === 'some' ? pickedStudents() : null;
// שלבים מוכנים מתוך מאגר התרגול: לכל קורס שלב לכל רמה
const unmd = t => String(t || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
function packExercise(q) {
  return { ...packEx(q), ...figOf(q) };
}
function packEx(q) {
  const points = [0, 5, 10, 15][q.lvl], question = unmd(q.q) + (q.k !== 'out' && q.code ? '\n\n' + q.code : '');
  if (q.k === 'ch') return { type: 'choice', points, question, src: { opts: q.opts.map((o, i) => (i === q.a ? '*' : '') + unmd(o)).join('\n'), code: '', out: '' }, sol: q.sol };
  if (q.k === 'num') return { type: 'num', points, question, unit: q.unit, src: { num: q.a, unit: q.unit, opts: '', code: '', out: String(q.a) }, sol: q.sol };
  return { type: 'output', points, question: unmd(q.q) || 'מה יודפס?', src: { code: q.code, out: q.a, opts: '' }, sol: q.sol };
}
async function addPack(cid, co, lvl, assigned, open, batch, order, copies = 1) {
  const qs = []; for (let v = 0; v < copies; v++) (PRACTICE[co.id] || []).forEach((q, i) => { if (q.lvl === lvl && v <= (q.vs?.length || 0)) qs.push(qInst(co.id, i, v)); });
  if (!qs.length) return 0;
  const sr = doc(collection(db, 'stages'));
  batch.set(sr, { title: `${co.title} · חלק ${lvl}`, desc: `${qs.length} תרגולים`, level: lvl, assigned, course: co.id, classId: cid, open, order, at: Date.now() });
  for (const [j, q] of qs.entries()) {
    const x = packExercise(q), r = await build(x.type, x.src); if (r.error) { console.warn('pack', co.id, r.error); continue; }
    const er = doc(collection(db, 'exercises'));
    batch.set(er, { title: `תרגול ${j + 1}`, question: x.question, points: x.points, type: x.type, tag: '', ...r.pub, ...(x.unit ? { unit: x.unit } : {}), stageId: sr.id, classId: cid, open, order: j + 1, at: Date.now(), ...figOf(x) });
    batch.set(doc(db, 'keys', 'ex_' + er.id), { solution: x.sol || '', answer: r.answer, src: x.src });
  }
  return qs.length;
}
function studentPicker(cid, chosen) {
  const studs = classStudents(cid), lv = [1, 2, 3].filter(n => studs.some(s => s.level === n));
  return `<p class="mute" style="margin:0 0 8px">אפשר לבחור תלמיד אחד, כמה תלמידים או את כל הכיתה.</p><div class="acts" style="margin:4px 0 8px"><button type="button" class="btn ghost sm" data-act="pickAll" data-id="1">כל הכיתה</button><button type="button" class="btn ghost sm" data-act="pickAll" data-id="0">ניקוי</button>${lv.map(n => `<button type="button" class="btn ghost sm" data-act="pickLevel" data-id="${n}">רמה ${LEVELS[n]}</button>`).join('')}</div>
    <div class="checks">${studs.map(s => `<label class="check"><input type="checkbox" name="as" value="${esc(s.id)}" data-lv="${s.level || 0}"${chosen.has(s.id) ? ' checked' : ''}><span>${esc(s.name)}</span>${s.level ? `<small class="lvt lv${s.level}">${LEVELS[s.level]}</small>` : ''}</label>`).join('') || '<p class="mute">אין עדיין תלמידים מאושרים בכיתה.</p>'}</div>`;
}
async function newCourseLesson(cid, co, us) {
  const qs = []; for (const src of co.qs) { const r = await buildQ({ opts: '', code: '', out: '', explain: '', ...src }); if (r?.error) throw new Error(r.error); qs.push(r.q); }
  const r = await addDoc(collection(db, 'lessons'), { title: co.title, course: co.id, subject: co.subject || 'C#', pages: co.pages, body: '', qs, ov: lessonOv(ovOf(co.id)), ...(co.mine ? { base: { checks: co.checks, ...prEnc(PRACTICE[co.id]) }, imgs: co.imgs || {}, desc: co.desc } : {}), assigned: us, sentAt: sentFor(null, us), classId: cid, at: Date.now() });
  await setDoc(doc(db, 'keys', 'ls_' + r.id), { qs: co.qs }); return r.id;
}
const pickedStudents = () => [...sbody.querySelectorAll('input[name=as]:checked')].map(i => i.value);
const figOf = q => q?.fig ? { fig: q.fig, fl: q.fl || {} } : {};
async function buildQ(src) {
  const t = src.type; if (!t) return null;
  if (!src.prompt.trim()) return { error: 'כתוב את השאלה.' };
  if (t === 'code' || t === 'text') { if (!src.code.trim()) return { error: t === 'text' ? 'כתוב תשובה לדוגמה.' : 'כתוב פתרון לדוגמה.' }; return { q: { type: t, prompt: src.prompt.trim(), explain: src.explain.trim(), sol: src.code.trim(), ...figOf(src) } }; }
  const r = await build(t, src); if (r.error) return { error: r.error };
  return { q: { type: t, prompt: src.prompt.trim(), explain: src.explain.trim(), ...r.pub, ...figOf(src) } };
}
// תשובה בכתב (קוד או מילים): נשלחת למורה, והמורה מחזיר משוב ואת הפתרון הנכון
function revHtml(x, q, isText) {
  if (!x) return '';
  if (x.pending) return `<div class="note"><b>⏳ נשלח למורה.</b> כשהמורה יבדוק, המשוב והפתרון הנכון יופיעו כאן.</div>`;
  const v = x.rev; if (!v) return '';
  return `<div class="res ${v.ok ? 'good' : 'wrong'}"><b>${v.ok ? '✓ המורה אישר: נכון!' : '✗ המורה בדק: עוד לא.'}</b>${v.fb ? `<div style="margin-top:8px;white-space:pre-wrap">${esc(v.fb)}</div>` : ''}</div>${v.sol ? `<div class="card"><b>✅ הפתרון הנכון</b>${isText ? `<div class="q" style="margin-top:8px">${esc(v.sol)}</div>` : `<pre class="code" dir="ltr">${esc(v.sol)}</pre>`}</div>` : ''}`;
}
let lcRedraw = null;
/* ---------- הרצת C# בטלפון (csharp.js נטען רק בלחיצה הראשונה) ---------- */
let CS = null; const csLib = () => CS ||= import('./csharp.js?v=202701021147');
const isCs = (subject, code = '') => (subject || 'C#') === 'C#' || /Console\.\w+\s*\(/.test(code);
// src: ה-id של תיבת הקוד (textarea) או של ה-pre שמציג קוד
const runBox = src => `<div class="csrun" id="csr-${src}"><button type="button" class="btn ghost csbtn" data-act="csRun" data-id="${src}">▶ הרצה</button><div class="csin" hidden><label for="csi-${src}">קלט לתוכנית <small>(כל שורה היא Console.ReadLine אחד)</small></label><textarea id="csi-${src}" class="code" dir="ltr" rows="3" spellcheck="false" autocapitalize="off" autocorrect="off"></textarea></div><div class="csout" aria-live="polite"></div></div>`;
function csResult(r, code) {
  const o = r.out ? `<pre class="code" dir="ltr">${esc(r.out)}</pre>` : '';
  if (r.ok) return `<b class="cslbl">✓ הפלט:</b>${o || '<p class="mute" style="margin:4px 0">(התוכנית לא הדפיסה כלום)</p>'}${r.inputLeft > 0 ? `<small class="mute">${r.inputLeft === 1 ? 'שורת קלט אחת לא נקראה' : `${r.inputLeft} שורות קלט לא נקראו`}.</small>` : ''}`;
  const ln = r.line, line = ln ? (code.split('\n')[ln - 1] || '').trim() : '';
  return `${o ? `<b class="cslbl">הפלט עד השגיאה:</b>${o}` : ''}<div class="res wrong"><b>${r.kind === 'compile' ? '✗ שגיאה בקוד: התוכנית לא רצה' : '✗ שגיאה בזמן הריצה'}${ln ? ` · שורה ${ln}` : ''}</b><div style="margin-top:8px">${esc(r.error)}</div>${line ? `<pre class="code" dir="ltr" style="margin:8px 0 0">${esc(line)}</pre>` : ''}</div>`;
}
A.csRun = async (src, b) => {
  const el = document.getElementById(src), box = document.getElementById('csr-' + src); if (!el || !box) return;
  const code = el.value ?? el.textContent, inBox = box.querySelector('.csin'), inp = inBox.querySelector('textarea'), out = box.querySelector('.csout');
  if (!code.trim() || code === '(ריק)') { out.innerHTML = '<p class="mute" style="margin:4px 0">אין קוד להרצה.</p>'; return; }
  if (/Console\.Read(Line)?\s*\(/.test(code) && inBox.hidden) { inBox.hidden = false; out.innerHTML = '<p class="mute" style="margin:4px 0">התוכנית קוראת קלט. כתבו אותו כאן, שורה לכל ReadLine, ולחצו שוב ▶ הרצה.</p>'; inp.focus(); return; }
  b.disabled = true; out.innerHTML = '<p class="mute" style="margin:4px 0">מריץ…</p>';
  try { const { runCs } = await csLib(); await new Promise(r => setTimeout(r, 20)); out.innerHTML = csResult(runCs(code, { input: inp.value }), code); }
  catch (err) { console.warn(err); CS = null; out.innerHTML = '<div class="res wrong">לא הצלחנו להריץ. בדקו את החיבור ונסו שוב.</div>'; }
  b.disabled = false;
};
function solveLessonCode(l, i) {
  const q = l.qs[i], isText = q.type === 'text', x0 = runOf(l.id, auth.currentUser.uid)?.res?.['q' + i]; let code = x0?.ans || '';
  const draw = () => { const x = runOf(l.id, auth.currentUser.uid)?.res?.['q' + i];
    openSheet(`${l.title} · שאלה ${i + 1}`, `<div class="q">${qh(q.prompt)}</div>${qfig(q)}${revHtml(x, q, isText)}<label for="lc-code">${isText ? 'התשובה שלך' : 'הקוד שלך'}</label>${isText ? `<textarea id="lc-code" style="min-height:150px" placeholder="כתבו במילים שלכם">${esc(code)}</textarea>` : `<textarea id="lc-code" class="code" spellcheck="false" autocapitalize="off" autocorrect="off" style="min-height:170px">${esc(code)}</textarea>`}
    ${!isText && isCs(l.subject, q.code) ? runBox('lc-code') : ''}<p class="mute" style="margin:8px 0 0">התשובה נשלחת למורה. המורה בודק ומחזיר לכם משוב ואת הפתרון הנכון.</p>
    <div class="acts"><button class="btn or" data-act="lessonCodeSend">${x?.pending ? 'שליחה מחדש' : x ? 'שליחת תשובה חדשה' : 'שליחה למורה'}</button></div><div class="status" role="alert"></div>`); };
  lcRedraw = () => { const t = document.getElementById('lc-code'); if (t) code = t.value; draw(); };
  A.lessonCodeSend = async (_, b) => {
    code = document.getElementById('lc-code').value; if (!code.trim()) return setStatus(isText ? 'כתבו תשובה לפני השליחה.' : 'כתבו קוד לפני השליחה.');
    b.disabled = true;
    try { await saveRun(l, i, false, { ans: code.slice(0, 3000), pending: true }); } catch (err) { console.warn(err); b.disabled = false; return setStatus('השליחה נכשלה. בדקו את החיבור ונסו שוב.'); }
    notifyT('sub', '📝 תשובה לבדיקה', `${fname()} שלח/ה תשובה לשאלה ${i + 1} ב"${l.title}"`);
    toast('נשלח למורה'); draw();
  };
  draw();
}
// המורה בודק: הבדיקה נשמרת ב-lrev, ומתמזגת לתוצאה של התלמיד
const lrevId = (runId, i) => runId + '_q' + i;
function applyRevs() {
  let mine = null;
  for (const v of S.lrev) { const r = S.runs.find(x => x.id === v.runId), x = r?.res?.['q' + v.q];
    if (!x || x.at !== v.ansAt || (x.rev?.at || 0) >= v.at) continue;
    x.pending = false; x.rev = { ok: !!v.ok, fb: v.fb || '', sol: v.sol || '', at: v.at };
    if (v.ok && !x.ok) { x.ok = true; x.okTry = x.tries; }
    if (!teacher && r.uid === auth.currentUser?.uid) mine = r; }
  if (mine) { const { id, ...d } = mine; stuWrite(w => setDoc(doc(db, 'lessonRuns', id), w), d).catch(err => console.warn('rev', err)); }
}
/* ---------- הערות מוכנות, תשובות זהות, תאריך הגשה, הודעה לכיתה ---------- */
const QC_DEF = ['כל הכבוד! פתרון נכון ומסודר 👏', 'כמעט! בדוק שוב את התנאי של הלולאה.', 'הלולאה רצה פעם אחת יותר מדי (בדוק < מול <=).', 'שכחת להמיר את הקלט למספר (int.Parse / double.Parse).', 'חסר ; בסוף שורה.', 'הפלט לא בדיוק בפורמט שהתבקש.', 'חסרות יחידות מידה בתשובה.', 'טעות בחישוב: בדוק את הנוסחה ואת ההצבה.', 'כדאי לתת למשתנים שמות ברורים.', 'קרא שוב את השאלה: לא ענית על כל מה שהתבקש.'];
const qcId = () => 'qc_' + auth.currentUser.uid, qcList = () => S.notes[qcId()]?.list || [];
function qcChips(tid) {
  return `<div class="qc" data-t="${tid}">${[...qcList().map(t => [t, 1]), ...QC_DEF.filter(t => !qcList().includes(t)).map(t => [t, 0])].map(([t, m]) => `<button type="button" class="qcb${m ? ' mine' : ''}" data-act="qcAdd" data-id="${esc(t)}">${m ? '⭐ ' : ''}${esc(t)}</button>`).join('')}<button type="button" class="qcb save" data-act="qcSave">⭐ שמירה / הסרה של המשוב כהערה מוכנה</button></div>`;
}
const normAns = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
const ansKey = a => (a.l.course || a.l.id) + '|' + a.i + '|' + normAns(a.x.ans);
const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayDiff = t => Math.round((new Date(ymd(t) + 'T12:00') - new Date(ymd(Date.now()) + 'T12:00')) / 864e5);
const dueTxt = t => { const n = dayDiff(t); return n < 0 ? 'עבר תאריך ההגשה' : n === 0 ? 'להגיש היום' : n === 1 ? 'להגיש עד מחר' : 'להגיש עד ' + new Date(t).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' }); };
const dueInput = l => `<label for="c-due">תאריך הגשה <small>(לא חובה. התלמידים יקבלו תזכורת)</small></label><input id="c-due" type="date" value="${l?.due ? ymd(l.due) : ''}">`;
const dueVal = () => { const v = document.getElementById('c-due')?.value; return v ? new Date(v + 'T23:59').getTime() : null; };
function dueCard(uid) {
  const xs = S.lessons.filter(l => l.due && !lessonStatus(l, uid).done && dayDiff(l.due) <= 2).sort((a, b) => a.due - b.due); if (!xs.length) return '';
  return `<section class="card duecard"><h3>⏰ ${xs.length === 1 ? 'תזכורת הגשה' : 'תזכורות הגשה'}</h3>${xs.map(l => `<a class="row" href="#l-${esc(l.id)}"><div class="grow"><b>${esc(l.title)}</b><br><small>${esc(dueTxt(l.due))}</small></div><span class="pill ${dayDiff(l.due) < 0 ? 'bad' : 'wait'}">${dayDiff(l.due) < 0 ? 'באיחור' : 'להשלים'}</span></a>`).join('')}</section>`;
}
function annCard() {
  const c = S.myClass, a = c?.ann; if (!a?.t) return ''; let seen = ''; try { seen = localStorage.getItem('ann_' + c.id); } catch {}
  if (seen === String(a.at)) return '';
  return `<section class="card anncard"><h3>📣 הודעה מהמורה</h3><p style="white-space:pre-wrap;margin:8px 0">${esc(a.t)}</p><div class="row" style="border:0;padding:0"><small class="grow mute">${date(a.at)}</small><button class="btn sm" data-act="annSeen" data-id="${esc(c.id)}">הבנתי ✓</button></div></section>`;
}
function pendingAnswers(cid) {
  const out = [];
  for (const r of S.runs) { if (cid && r.classId !== cid) continue; const l = find('lessons', r.lessonId); if (!l) continue;
    for (const [k, x] of Object.entries(r.res || {})) if (/^q\d+$/.test(k) && x?.pending) out.push({ r, l, i: +k.slice(1), x }); }
  return out.sort((a, b) => (a.x.at || 0) - (b.x.at || 0));
}
const ansRow = ({ r, l, i, x }) => `<button class="row" style="width:100%;text-align:start;background:none;border-inline:0;border-top:0" data-act="lrevOpen" data-id="${esc(r.id)}" data-q="${i}"><div class="grow"><b>${esc(find('users', r.uid)?.name || 'תלמיד')}</b> · ${esc(l.title)} · שאלה ${i + 1}<br><small>${date(x.at)}${x.tries > 1 ? ` · ניסיון ${x.tries}` : ''}</small></div><span class="pill wait">לבדיקה</span></button>`;
function ansGroups(cid) { const g = new Map(); for (const a of pendingAnswers(cid)) { const k = ansKey(a); if (!g.has(k)) g.set(k, []); g.get(k).push(a); } return [...g.values()]; }
const grpRow = xs => { const { r, l, i } = xs[0]; return `<button class="row" style="width:100%;text-align:start;background:none;border-inline:0;border-top:0" data-act="lrevOpen" data-id="${esc(r.id)}" data-q="${i}"><div class="grow"><b>👥 ${xs.length} תלמידים ענו אותו דבר</b> · ${esc(l.title)} · שאלה ${i + 1}<br><small>${esc(xs.map(a => find('users', a.r.uid)?.name || 'תלמיד').join(', '))}</small></div><span class="pill wait">בדיקה אחת לכולם</span></button>`; };
function answersCard(cid) { const gs = ansGroups(cid), n = gs.reduce((a, g) => a + g.length, 0); return n ? `<div class="card"><h3>✍️ תשובות מקורסים שממתינות לך${n > 1 ? ` (${n})` : ''}</h3>${gs.slice(0, 12).map(g => g.length > 1 ? grpRow(g) : ansRow(g[0])).join('')}${gs.length > 12 ? `<p class="mute" style="margin:8px 0 0"><small>ועוד ${gs.length - 12}</small></p>` : ''}</div>` : ''; }
Object.assign(A, {
  lessonForm(cid, b) {
    const lid = b.dataset.l, l = lid && find('lessons', lid), src = S.keys['ls_' + lid]?.qs || [];
    const qBox = i => { const x = src[i] || {}; return `<div class="card" data-qb="${i}"><b>שאלת תרגול ${i + 1}</b>
      <select class="q-type" data-i="${i}" aria-label="סוג שאלה ${i + 1}"><option value="">בלי שאלה</option>${Object.entries(LQ).map(([k, v]) => `<option value="${k}"${x.type === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
      <div data-g="p"><label>השאלה</label><textarea class="q-prompt" style="min-height:70px">${esc(x.prompt || '')}</textarea></div>
      <div data-g="opts"><label>התשובות <small>(שורה לכל תשובה, * לפני הנכונה)</small></label><textarea class="q-opts">${esc(x.opts || '')}</textarea></div>
      <div data-g="code"><label>קוד</label><p class="mute q-help" style="margin:0 0 8px"></p><textarea class="q-code code" spellcheck="false" autocapitalize="off" autocorrect="off" style="min-height:110px">${esc(x.code || '')}</textarea></div>
      <div data-g="out"><label>הפלט הנכון</label><textarea class="q-out code" spellcheck="false">${esc(x.out || '')}</textarea></div>
      <div data-g="ex"><label>דרך הפתרון <small>(מוצג לתלמיד אם טעה)</small></label><textarea class="q-ex" style="min-height:80px">${esc(x.explain || '')}</textarea></div></div>`; };
    openSheet(l ? 'עריכת נושא' : 'נושא חדש', `<div class="card ai"><b>כתיבה עם AI</b><p class="mute" style="margin:4px 0 8px">כתוב נושא, וה-AI יכתוב הסבר מלא ושתי שאלות תרגול. אחר כך אפשר לערוך הכל.</p>
        <input id="l-topic" placeholder="למשל: לולאת for, או: switch-case" value=""><input id="l-notes" placeholder="הערות (לא חובה): למשל, דוגמאות עם ציונים" style="margin-top:8px">
        <div class="acts"><button class="btn sm" data-act="aiLesson" data-id="${esc(cid)}">כתיבה עם AI</button></div><div class="status" id="l-ai-status"></div></div>
      <label for="l-title">שם הנושא</label><input id="l-title" value="${esc(l?.title || '')}">
      <label for="l-body">ההסבר</label><p class="mute" style="margin:0 0 8px">עיצוב: שורה שמתחילה ב-## היא כותרת, שורה שמתחילה ב-- היא רשימה, קוד בין שורות של \`\`\`.</p><textarea id="l-body" style="min-height:260px">${esc(l?.body || '')}</textarea>
      ${qBox(0)}${qBox(1)}
      <label>התלמידים שיקבלו את הנושא</label>${studentPicker(cid, new Set(l?.assigned || []))}
      <div class="acts"><button class="btn or" data-act="saveLesson" data-id="${esc(cid)}" data-l="${esc(lid || '')}">שמירה ושליחה</button>${l ? `<button class="btn danger" data-act="delLesson" data-id="${esc(lid)}">מחיקה</button>` : ''}</div><div class="status" role="alert"></div>`);
    [0, 1].forEach(i => qKind(i, sbody.querySelector(`[data-qb="${i}"] .q-type`).value));
  },
  pickAll(v) { sbody.querySelectorAll('input[name=as]').forEach(i => { i.checked = v === '1'; }); },
  pickLevel(v) { sbody.querySelectorAll('input[name=as]').forEach(i => { i.checked = i.dataset.lv === v; }); },
  async aiLesson(cid, b) {
    const topic = val('l-topic'), st = document.getElementById('l-ai-status'); if (!topic) { st.textContent = 'כתוב נושא.'; return; }
    b.disabled = true; st.innerHTML = '<span class="spin"></span>ה-AI כותב את ההסבר והשאלות… (עד דקה)';
    try {
      const r = await askJSON(lessonPrompt({ topic, learned: classStages(cid).filter(x => x.open).map(x => x.title).join(', '), notes: val('l-notes') }));
      if (!val('l-title')) document.getElementById('l-title').value = str(r.title) || topic;
      document.getElementById('l-body').value = String(r.body || '').trim();
      (r.questions || []).slice(0, 2).forEach((q, i) => { const box = sbody.querySelector(`[data-qb="${i}"]`), t = LQ[q.type] ? q.type : '';
        box.querySelector('.q-type').value = t; box.querySelector('.q-prompt').value = q.prompt || ''; box.querySelector('.q-opts').value = q.opts || '';
        box.querySelector('.q-code').value = q.code || ''; box.querySelector('.q-out').value = q.out || ''; box.querySelector('.q-ex').value = q.explain || ''; qKind(i, t); });
      aiState = 'on'; st.textContent = '✅ מוכן. קרא, ערוך אם צריך, בחר תלמידים ושמור.';
    } catch (err) { console.warn(err); const r = aiOffReason(err); st.textContent = r === 'off' ? 'ה-AI לא מופעל בפרויקט.' : r === 'busy' ? 'ה-AI עמוס כרגע. נסה שוב בעוד דקה.' : 'לא הצלחתי. נסה שוב.'; }
    b.disabled = false;
  },
  async saveLesson(cid, b) {
    const lid = b.dataset.l, title = val('l-title'), body = document.getElementById('l-body').value.trim();
    if (!title || !body) return setStatus('צריך שם והסבר.');
    const srcs = [], qs = [];
    for (const i of [0, 1]) { const box = sbody.querySelector(`[data-qb="${i}"]`), g = c => box.querySelector(c).value;
      const src = { type: g('.q-type'), prompt: g('.q-prompt'), opts: g('.q-opts'), code: g('.q-code'), out: g('.q-out'), explain: g('.q-ex') };
      const r = await buildQ(src); if (!r) continue; if (r.error) return setStatus(`שאלה ${i + 1}: ${r.error}`); qs.push(r.q); srcs.push(src); }
    const data = { title, body, qs, assigned: pickedStudents(), classId: cid }; data.sentAt = sentFor(lid && find('lessons', lid), data.assigned);
    b.disabled = true;
    try { let id = lid; if (lid) await updateDoc(doc(db, 'lessons', lid), data); else { const r = await addDoc(collection(db, 'lessons'), { ...data, at: Date.now() }); id = r.id; }
      await setDoc(doc(db, 'keys', 'ls_' + id), { qs: srcs }); closeSheet(); location.hash = 'n-' + id; toast(data.assigned.length ? `נשלח ל-${data.assigned.length} תלמידים` : 'נשמר. עוד לא בחרת תלמידים.'); }
    catch (err) { b.disabled = false; setStatus(isDenied(err) ? 'צריך לעדכן את חוקי האבטחה ב-Firebase (הגדרות ← העתקת החוקים).' : 'השמירה נכשלה: ' + (err.code || err.message)); }
  },
  async delLesson(id, b) { if (!sure(b)) return; const l = find('lessons', id); const batch = writeBatch(db);
    S.runs.filter(r => r.lessonId === id).forEach(r => batch.delete(doc(db, 'lessonRuns', r.id))); batch.delete(doc(db, 'lessons', id)); batch.delete(doc(db, 'keys', 'ls_' + id));
    await batch.commit(); closeSheet(); location.hash = 'c-' + (l?.classId || ''); },
  assignLesson(id) { const l = find('lessons', id);
    openSheet('בחירת תלמידים', `<p class="mute" style="margin-top:0">מי ילמד את "${esc(l.title)}"?</p>${studentPicker(l.classId, new Set(l.assigned || []))}<div class="acts"><button class="btn or" data-act="saveAssign" data-id="${esc(id)}">שמירה</button></div><div class="status" role="alert"></div>`); },
  async saveAssign(id) { const a = pickedStudents(); try { await updateDoc(doc(db, 'lessons', id), { assigned: a, sentAt: sentFor(find('lessons', id), a) }); closeSheet(); toast(`הנושא אצל ${a.length} תלמידים`); } catch (err) { setStatus(isDenied(err) ? 'צריך לעדכן את חוקי האבטחה ב-Firebase.' : 'השמירה נכשלה.'); } },
  assignFor(uid) { const s = find('users', uid), ls = classLessons(s.classId), custom = ls.filter(l => !l.course), subs = [...new Set(COURSES.map(co => co.subject || 'C#'))];
    const has = co => (ls.find(l => l.course === co.id)?.assigned || []).includes(uid);
    openSheet('קורסים ונושאים ל' + s.name.split(' ')[0], `<p class="mute" style="margin-top:0">סמן מה ${esc(s.name)} צריך ללמוד. רק הוא יקבל את מה שתסמן כאן, בלי לשנות לשאר הכיתה.</p>
      ${subs.map(sb => `<p class="mute" style="margin:8px 0 4px"><b>${esc(sb === 'C#' ? 'תכנות ב-C#' : sb)}</b></p><div class="checks">${COURSES.filter(co => (co.subject || 'C#') === sb).map(co => `<label class="check"><input type="checkbox" name="lc" value="${esc(co.id)}"${has(co) ? ' checked' : ''}><span>${esc(co.title)}</span></label>`).join('')}</div>`).join('')}
      ${custom.length ? `<p class="mute" style="margin:8px 0 4px"><b>נושאים שכתבת</b></p><div class="checks">${custom.map(l => `<label class="check"><input type="checkbox" name="ls" value="${esc(l.id)}"${(l.assigned || []).includes(uid) ? ' checked' : ''}><span>${esc(l.title)}</span></label>`).join('')}</div>` : ''}
      <div class="acts"><button class="btn or" data-act="saveAssignFor" data-id="${esc(uid)}">שמירה</button></div><div class="status" role="alert"></div>`); },
  async saveAssignFor(uid, b) { const s = find('users', uid), cid = s.classId, onL = new Set([...sbody.querySelectorAll('input[name=ls]:checked')].map(i => i.value)), onC = new Set([...sbody.querySelectorAll('input[name=lc]:checked')].map(i => i.value));
    b.disabled = true; setStatus('שומר…'); let n = 0;
    try { const batch = writeBatch(db), ls = classLessons(cid);
      const flip = (l, want) => { const has = (l.assigned || []).includes(uid); if (has === want) return; n++; const as = want ? [...(l.assigned || []), uid] : (l.assigned || []).filter(x => x !== uid); batch.update(doc(db, 'lessons', l.id), { assigned: as, sentAt: sentFor(l, as) }); };
      for (const l of ls) flip(l, l.course ? onC.has(l.course) : onL.has(l.id));
      for (const id of onC) if (!ls.some(l => l.course === id)) { await newCourseLesson(cid, COURSES.find(c => c.id === id), [uid]); n++; }
      await batch.commit(); closeSheet(); toast(n ? 'עודכן' : 'לא היה שינוי'); } catch (err) { b.disabled = false; setStatus(isDenied(err) ? 'צריך לעדכן את חוקי האבטחה ב-Firebase.' : 'השמירה נכשלה: ' + (err.code || err.message)); } },
  selfCheck(lid, b) { const l = find('lessons', lid), p = +b.dataset.p, o = +b.dataset.o, ck = courseOf(l)?.checks?.[p]; if (!ck) return;
    const ok = o === ck.a, run = runOf(lid, auth.currentUser.uid), cur = run?.res?.['c' + p] || { tries: 0 };
    ckState[lid + ':' + p] = { pick: o, ok }; if (ok) navigator.vibrate?.(30); render();
    saveRun(l, null, null, { check: [p, { tries: cur.tries + 1, ok: !!(cur.ok || ok), first: cur.tries ? !!cur.first : ok, at: cur.ok ? (cur.at || now()) : now() }] }).catch(err => console.warn(err)); },
  review(lid) { const l = find('lessons', lid), d = reviewDue(l, auth.currentUser.uid); if (!d?.ready) return; rvState = { lid, n: d.n, i: 0, qs: pickReview(l, d.n), picks: [] }; drawReview(); },
  reviewPick(_, b) { if (!rvState || rvState.picks[rvState.i] != null) return; rvState.picks[rvState.i] = +b.dataset.o; navigator.vibrate?.(rvState.picks[rvState.i] === rvState.qs[rvState.i].a ? 30 : [20, 40, 20]); drawReview(); },
  async reviewNext() { const s = rvState; if (!s) return; if (s.i === 0) { s.i = 1; drawReview(); return; }
    const l = find('lessons', s.lid), run = runOf(l.id, auth.currentUser.uid), ok = s.qs.filter((q, i) => s.picks[i] === q.a).length;
    rvState = null; closeSheet();
    try { await saveRun(l, null, null, { set: { rv: [...(run?.res?.rv || []), { at: now(), ok }] } }); toast(`החזרה הושלמה: ${ok}/2 נכונות · +${ok * REV_PTS} נקודות`); } catch (err) { console.warn(err); toast('השמירה נכשלה. נסו שוב.'); }
    render(); },
  prAnswer(lid, b) { const l = find('lessons', lid), pr = PRACTICE[l.course], st = prState[lid] || (prState[lid] = {}), r = runOf(lid, auth.currentUser.uid);
    const i = st.retry ? st.retry.list[st.retry.k] : st.show ?? pr.findIndex((_, j) => !r?.res?.['x' + j]); if (!pr[i] || (st.retry ? st.retry.fb : st.fb)) return; const q = prQ(l, i, auth.currentUser.uid, st.retry ? 1 + (st.rn || 0) : 0);
    const ans = q.k === 'ch' ? b.dataset.o : $('#prIn')?.value ?? ''; if (!String(ans).trim()) { toast('כתבו תשובה'); return; }
    const chk = prCheck(q, ans); if (chk.bad) { toast('כתבו מספר, למשל 2.5'); return; }
    const fb = { ok: chk.ok, ans: String(ans), why: chk.why, vi: q.vi }; navigator.vibrate?.(chk.ok ? 30 : [20, 40, 20]);
    if (st.retry) { st.retry.fb = fb; render(); return; }
    st.fb = fb; st.show = i; render();
    saveRun(l, null, null, { set: { ['x' + i]: { ok: chk.ok, ans: String(ans).slice(0, 300), at: now(), v: q.vi } } }).catch(err => { console.warn(err); toast('השמירה נכשלה'); }); },
  prNext(lid) { const st = prState[lid]; if (!st) return;
    if (st.retry) { st.retry.k++; st.retry.fb = null; if (st.retry.k >= st.retry.list.length) delete st.retry; }
    else { st.fb = null; delete st.show; }
    render(); scrollTo(0, 0); },
  prRetry(lid) { const l = find('lessons', lid), pr = PRACTICE[l.course], r = runOf(lid, auth.currentUser.uid), st = prState[lid] || (prState[lid] = {});
    const list = pr.map((_, j) => j).filter(j => !r?.res?.['x' + j]?.ok); if (list.length) { st.retry = { list, k: 0, fb: null }; st.rn = (st.rn || 0) + 1; } render(); scrollTo(0, 0); },
  coursePage(lid, b) { const l = find('lessons', lid), p = +b.dataset.p; cpage[lid] = p; try { sessionStorage.setItem('cp:' + lid, p); } catch {} if (prState[lid]) { delete prState[lid].show; prState[lid].fb = null; delete prState[lid].retry; } render(); scrollTo(0, 0);
    if (p > 0 && p <= l.pages.length) saveRun(l, null, null, { page: Math.min(p, l.pages.length - 1) }).catch(err => console.warn(err)); },
  sendCourse(cid, b) { const co = COURSES.find(x => x.id === b.dataset.co), l = classLessons(cid).find(x => x.course === co.id);
    openSheet('שליחת קורס: ' + co.title, `<p class="mute" style="margin-top:0">${esc(co.desc)}. ${co.pages.length} עמודי הסבר ו-${co.qs.length} שאלות סיום.</p>
      <details class="card"><summary><b>הצצה לעמוד הראשון</b></summary><div class="lesson">${md(co.pages[0])}</div></details>
      <label>מי ילמד את הקורס?</label>${studentPicker(cid, new Set(l?.assigned || []))}
      ${dueInput(l)}
      <div class="acts"><button class="btn or" data-act="saveCourse" data-id="${esc(cid)}" data-co="${esc(co.id)}">שליחה</button></div><div class="status" role="alert"></div>`); },
  async saveCourse(cid, b) { const co = COURSES.find(x => x.id === b.dataset.co), l = classLessons(cid).find(x => x.course === co.id), us = pickedStudents();
    b.disabled = true;
    try {
      const due = dueVal();
      const before = new Set(l?.assigned || []);
      if (l) { await updateDoc(doc(db, 'lessons', l.id), { assigned: us, sentAt: sentFor(l, us), due }); }
      else { const id = await newCourseLesson(cid, co, us); if (due) await updateDoc(doc(db, 'lessons', id), { due }); }
      pushTo(us.filter(x => !before.has(x)), '📚 קורס חדש מהמורה', co.title, '#home');
      closeSheet(); toast(us.length ? `הקורס "${co.title}" נשלח ל-${us.length} תלמידים` : 'נשמר. לא נבחרו תלמידים.');
    } catch (err) { b.disabled = false; setStatus(isDenied(err) ? 'צריך לעדכן את חוקי האבטחה ב-Firebase.' : 'השליחה נכשלה: ' + (err.code || err.message)); } },
  bulkAssign(cid) { const ls = classLessons(cid);
    openSheet('שליחת נושאים לתלמידים', `<label>1. בחר נושאים</label><div class="checks">${ls.map(l => `<label class="check"><input type="checkbox" name="ls" value="${esc(l.id)}"><span>${esc(l.title)}</span></label>`).join('')}</div>
      <label style="margin-top:16px">2. בחר תלמידים</label>${studentPicker(cid, new Set())}
      <p class="mute">כל תלמיד שתבחר יקבל את כל הנושאים שסימנת. תלמידים שכבר קיבלו נושא לא יושפעו.</p>
      <div class="acts"><button class="btn or" data-act="saveBulk" data-id="${esc(cid)}">שליחה</button></div><div class="status" role="alert"></div>`); },
  async saveBulk(cid) { const lids = [...sbody.querySelectorAll('input[name=ls]:checked')].map(i => i.value), us = pickedStudents();
    if (!lids.length || !us.length) return setStatus('בחר לפחות נושא אחד ותלמיד אחד.');
    const batch = writeBatch(db); for (const id of lids) { const l = find('lessons', id); const as = [...new Set([...(l.assigned || []), ...us])]; batch.update(doc(db, 'lessons', id), { assigned: as, sentAt: sentFor(l, as) }); }
    try { await batch.commit(); closeSheet(); toast(`${lids.length} נושאים נשלחו ל-${us.length} תלמידים`); } catch (err) { setStatus(isDenied(err) ? 'צריך לעדכן את חוקי האבטחה ב-Firebase.' : 'השליחה נכשלה.'); } },
  lrevOpen(runId, b) {
    const i = +b.dataset.q, r = S.runs.find(x => x.id === runId), l = r && find('lessons', r.lessonId), q = l?.qs?.[i], x = r?.res?.['q' + i]; if (!q || !x) return toast('התשובה לא נמצאה');
    const isText = q.type === 'text', st = { ok: x.rev ? x.rev.ok : null }, stu = find('users', r.uid);
    const same = x.pending ? pendingAnswers().filter(a => a.r.id !== runId && ansKey(a) === ansKey({ l, i, x })) : [];
    openSheet(`${stu?.name || 'תלמיד'} · שאלה ${i + 1}`, `<p class="mute" style="margin-top:0">${esc(l.title)}${x.tries > 1 ? ` · ניסיון ${x.tries}` : ''} · ${date(x.at)}</p>
      <div class="q">${qh(q.prompt)}</div>${qfig(q)}
      <label>התשובה של התלמיד</label>${isText ? `<div class="q">${esc(x.ans || '(ריק)')}</div>` : `<pre class="code" dir="ltr" id="lr-ans">${esc(x.ans || '(ריק)')}</pre>${x.ans && isCs(l.subject, q.code) ? runBox('lr-ans') : ''}`}
      <label>התשובה נכונה?</label><div class="scores" data-part="ok"><button type="button" data-act="lrevOk" data-id="1" aria-pressed="${st.ok === true}">✓ נכון</button><button type="button" data-act="lrevOk" data-id="0" aria-pressed="${st.ok === false}">✗ לא נכון</button></div>
      ${same.length ? `<label class="check grp"><input type="checkbox" id="lr-all" checked><span>👥 ${same.length === 1 ? 'עוד תלמיד אחד כתב' : `עוד ${same.length} תלמידים כתבו`} בדיוק את אותה תשובה (${esc(same.map(a => find('users', a.r.uid)?.name || 'תלמיד').join(', '))}). לשלוח את אותו משוב לכולם</span></label>` : ''}
      <label for="lr-fb">משוב לתלמיד</label>${qcChips('lr-fb')}<textarea id="lr-fb" style="min-height:80px" placeholder="מה טוב, מה לתקן">${esc(x.rev?.fb || '')}</textarea>
      <label for="lr-sol">הפתרון הנכון <small>(התלמיד יראה אותו)</small></label><textarea id="lr-sol"${isText ? '' : ' class="code" spellcheck="false" autocapitalize="off" autocorrect="off"'} style="min-height:130px">${esc(x.rev?.sol ?? q.sol ?? '')}</textarea>${!isText && isCs(l.subject, q.code) ? runBox('lr-sol') : ''}
      ${q.explain ? `<details class="card"><summary><b>דרך הפתרון מהקורס</b></summary><div class="lesson">${md(q.explain)}</div></details>` : ''}
      <div class="acts"><button class="btn or" data-act="lrevSave" data-id="${esc(runId)}" data-q="${i}">שליחה לתלמיד</button></div><div class="status" role="alert"></div>`);
    A.lrevOk = (v, bb) => { st.ok = v === '1'; bb.parentElement.querySelectorAll('button').forEach(y => y.setAttribute('aria-pressed', y === bb)); };
    A.lrevSave = async (_, bb) => { if (st.ok == null) return setStatus('בחר: נכון או לא נכון.'); bb.disabled = true;
      const fb = val('lr-fb'), sol = document.getElementById('lr-sol').value.replace(/\s+$/, ''), all = [{ r, i, x }, ...(document.getElementById('lr-all')?.checked ? same : [])];
      try { for (const a of all) { const id = lrevId(a.r.id, a.i), v = { runId: a.r.id, q: a.i, uid: a.r.uid, classId: a.r.classId, lessonId: a.r.lessonId, ok: st.ok, fb, sol, ansAt: a.x.at, at: Date.now() };
          await setDoc(doc(db, 'lrev', id), v); const o = S.lrev.findIndex(y => y.id === id); if (o >= 0) S.lrev.splice(o, 1); S.lrev.push({ id, ...v }); }
        pushTo(all.map(a => a.r.uid), st.ok ? '✅ המורה בדק את התשובה: נכון' : '💬 המורה הגיב לתשובה שלך', find('lessons', r.lessonId)?.title || '', '#l-' + r.lessonId);
        applyRevs(); closeSheet(); toast(all.length > 1 ? `נשלח ל-${all.length} תלמידים` : st.ok ? 'נשלח: נכון ✓' : 'נשלח לתלמיד'); render();
        const nx = pendingAnswers()[0]; if (nx) setTimeout(() => A.lrevOpen(nx.r.id, { dataset: { q: nx.i } }), 250); }
      catch (err) { bb.disabled = false; setStatus(isDenied(err) ? 'צריך לעדכן את חוקי האבטחה ב-Firebase (הגדרות ← העתקת החוקים).' : 'השמירה נכשלה: ' + (err.code || err.message)); } };
  },
  lessonQ(lid, b) { const l = find('lessons', lid), i = +b.dataset.q, q = l.qs[i];
    if (q.type === 'code' || q.type === 'text') return solveLessonCode(l, i);
    solveAuto({ ...q, id: lid + ':' + i, title: `${l.title} · שאלה ${i + 1}`, question: q.prompt, points: 0 }, { lesson: true, tries: () => runOf(lid, auth.currentUser.uid)?.res?.['q' + i]?.tries || 0, onSave: (_, r) => saveRun(l, i, r.detail.ok) }); }
});
function sure(b) { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = 'לחץ שוב לאישור'; return false; }

document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const f = A[b.dataset.act]; if (!f) return; ev.preventDefault();
  try { await f(b.dataset.id, b); } catch (err) { console.error(err); toast('משהו השתבש: ' + (err?.code || err?.message || err)); }
});
document.addEventListener('submit', async ev => {
  const f = ev.target.closest('[data-form]'); if (!f) return; ev.preventDefault();
  try { await FORMS[f.dataset.form](f); } catch (err) { console.error(err); setStatus('משהו השתבש: ' + (err?.code || err?.message)); }
});
document.addEventListener('change', async ev => {
  if (ev.target.id === 'f-type') return exKind(ev.target.value);
  if (ev.target.classList.contains('q-type')) return qKind(ev.target.dataset.i, ev.target.value);
  const nk = ev.target.dataset?.nev;
  if (nk) { const e2 = { ...(S.notify?.ev || {}), [nk]: ev.target.checked }; try { await setDoc(doc(db, 'config', notifyId()), { ev: e2 }, { merge: true }); S.notify.ev = e2; toast(ev.target.checked ? 'ההתראה הופעלה' : 'ההתראה כובתה'); } catch (err) { ev.target.checked = !ev.target.checked; toast('לא נשמר: ' + (err.code || err.message)); } return; }
  const id = ev.target.dataset?.toggle; if (!id) return;
  const open = ev.target.checked, batch = writeBatch(db);
  batch.update(doc(db, 'stages', id), { open });
  for (const e of stageEx(id)) batch.update(doc(db, 'exercises', e.id), { open });
  try { await batch.commit(); toast(open ? 'השלב פתוח עכשיו לכיתה' : 'השלב ננעל'); } catch (err) { toast('לא הצלחתי לשנות: ' + (err.code || err.message)); }
});
sheet.addEventListener('click', ev => { if (ev.target === sheet) closeSheet(); });
addEventListener('keydown', ev => { if (ev.key === 'Escape' && !sheet.hidden) closeSheet(); });
// באפליקציה מהחנות (Capacitor): כפתור "חזור" של אנדרואיד סוגר חלון פתוח, חוזר עמוד אחורה, או יוצא מהמסך הראשי
if (NATIVE) { const P = window.Capacitor.Plugins || {};
  P.App?.addListener('backButton', () => { if (!sheet.hidden) return closeSheet(); if (location.hash && location.hash !== '#home' && history.length > 1) return history.back(); P.App.exitApp(); });
  const bar = () => P.StatusBar?.setBackgroundColor?.({ color: document.documentElement.dataset.theme === 'dark' ? '#0c1622' : '#10223a' }).catch(() => {});
  P.StatusBar?.setStyle?.({ style: 'DARK' }).catch(() => {}); bar(); new MutationObserver(bar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); }

/* ---------- boot ---------- */
netUI();
// אחרי כניסה: מאזינים להתראות, ופעם ביום מרעננים את כתובת המכשיר (היא יכולה להשתנות)
function pushResume() { if (pushState() !== 'on') return; pushListen(); const k = 'pushAt:' + auth.currentUser.uid;
  if (now() - (+localStorage.getItem(k) || 0) > DAY) { localStorage.setItem(k, now()); pushEnable().catch(err => console.warn('push refresh', err)); } }
if (!configured && !EMU) render();
else onAuthStateChanged(auth, async user => {
  stopAll(); ready = false; teacher = false;
  try { const t = await getDoc(doc(db, 'config', 'teacher')); teacherInfo = t.exists() ? t.data() : null; } catch { teacherInfo = undefined; }
  if (!user) { try { localStorage.removeItem('maslul-uid'); } catch {} ready = true; render(); if (sessionStorage.getItem('deleted')) { sessionStorage.removeItem('deleted'); toast('החשבון נמחק'); } return; }
  teacher = isAdmin = teacherInfo?.uid === user.uid; myT = null;
  if (!teacher) { try { const t = await getDoc(doc(db, 'teachers', user.uid)); myT = t.exists() ? t.data() : null; } catch { myT = null; } teacher = myT?.status === 'approved'; }
  try { if (teacher) localStorage.removeItem('maslul-uid'); else localStorage.setItem('maslul-uid', user.uid); } catch {}
  setTimeout(pushResume, 1500);
  if (myT && !teacher) { ready = true; render(); subsc.push(onSnapshot(doc(db, 'teachers', user.uid), d => { if (!deleting && d.data()?.status !== myT.status) location.reload(); }, () => {})); return; }
  if (teacher) {
    const U = user.uid, mineQ = k => isAdmin && !teacherInfo.v2 ? collection(db, k) : query(collection(db, k), where('owner', '==', U)); // עד שהחוקים החדשים פעילים, המנהל רואה הכל כמו קודם
    if (isAdmin && !teacherInfo.v2) await migrateOwner(U);
    if (!isAdmin) subsc.push(onSnapshot(doc(db, 'teachers', U), d => { if (!deleting && d.data()?.status !== 'approved') location.reload(); }, () => deleting || location.reload()));
    ready = true;
    for (const k of ['classes', 'users', 'stages', 'exercises']) listen(mineQ(k), k);
    listen(mineQ('subs'), 'subs', rows => {
      if (S.got.subs) for (const r of rows) if (!S.subs.some(x => x.id === r.id) && !isAuto(r.type)) { toast(`הגשה חדשה: ${find('users', r.uid)?.name || 'תלמיד'} · ${find('exercises', r.exerciseId)?.title || ''}`); navigator.vibrate?.(150); }
      S.subs = rows; });
    subsc.push(onSnapshot(mineQ('lessonRuns'), snap => { const wasQ = S.got.runs ? new Set(openReqs().map(x => x.s.id + x.kind + x.q.at)) : null, was = S.got.runs ? new Set(pendingAnswers().map(p => p.r.id + p.i + p.x.at)) : null; S.runs = snap.docs.map(d => ({ ...d.data(), id: d.id })); applyRevs(); S.got.runs = true;
      if (was) for (const p of pendingAnswers()) if (!was.has(p.r.id + p.i + p.x.at)) { toast(`✍️ תשובה חדשה לבדיקה: ${find('users', p.r.uid)?.name || 'תלמיד'}`); navigator.vibrate?.(150); }
      if (wasQ) for (const x of openReqs()) if (!wasQ.has(x.s.id + x.kind + x.q.at)) { toast(`📨 ${x.s.name}: ${x.kind === 'exam' ? 'בקשה לתרגול לבגרות' : 'בקשה לקורס חדש'}`); navigator.vibrate?.(150); }
      render(); setTimeout(teacherWork, 200); },
      err => { console.warn('runs', err); if (isDenied(err)) { rulesOld = true; render(); } }));
    listen(mineQ('keys'), 'keys', rows => { S.keys = Object.fromEntries(rows.map(r => { if (!r.prj) return [r.id, r]; const { prj, ...o } = r; return [r.id, { ...o, pr: JSON.parse(prj) }]; }));
      for (let i = COURSES.length - 1; i >= 0; i--) if (COURSES[i].mine && !S.keys['my_' + COURSES[i].id]) COURSES.splice(i, 1);
      for (const r of rows) if (r.id.startsWith('my_')) registerMine({ ...r, id: r.id.slice(3) });
      for (const co of COURSES) applyOv(co.id, ovOf(co.id)); });
    subsc.push(onSnapshot(mineQ('lessons'), snap => { setLessons(snap.docs.map(d => ({ ...d.data(), id: d.id }))); S.got.lessons = true; render(); setTimeout(teacherWork, 200); },
      err => { console.warn('lessons', err); if (isDenied(err)) { rulesOld = true; render(); } }));
    subsc.push(onSnapshot(mineQ('lrev'), snap => { S.lrev = snap.docs.map(d => ({ ...d.data(), id: d.id })); applyRevs(); render(); }, err => { console.warn('lrev', err); if (isDenied(err)) { rulesOld = true; render(); } }));
    subsc.push(onSnapshot(mineQ('notes'), snap => { S.notes = Object.fromEntries(snap.docs.map(d => [d.id, d.data()])); S.got.notes = true; render(); setTimeout(teacherWork, 200); },
      err => { console.warn('notes', err); if (isDenied(err)) { rulesOld = true; render(); } }));
    subsc.push(onSnapshot(query(collection(db, 'live'), where('owner', '==', U)), snap => { S.live = snap.docs.map(d => ({ ...d.data(), id: d.id })); S.got.live = true; S.liveErr = false; if (location.hash === '#k-live') render(); },
      err => { console.warn('live', err); S.liveErr = true; if (isDenied(err)) rulesOld = true; render(); }));
    subsc.push(onSnapshot(query(collection(db, 'sessions'), where('owner', '==', U)), snap => { const rows = snap.docs.map(d => ({ ...d.data(), id: d.id }));
      if (S.got.sessions) for (const r of rows) { const o = S.sessions.find(x => x.id === r.id); if (r.status === 'help' && (r.help || 0) > (o?.help || 0)) { toast(`✋ ${r.name} מבקש/ת עזרה`); navigator.vibrate?.([80, 40, 80]); } }
      S.sessions = rows; S.got.sessions = true; render(); }, err => { console.warn('sessions', err); if (isDenied(err)) rulesOld = true; }));
    if (isAdmin) subsc.push(onSnapshot(collection(db, 'teachers'), snap => { const rows = snap.docs.map(d => ({ ...d.data(), id: d.id }));
      if (S.got.teachers) for (const r of rows) if (r.status === 'pending' && !S.teachers.some(x => x.id === r.id)) toast('מורה חדש מבקש להצטרף: ' + r.name);
      S.teachers = rows; S.got.teachers = true; render(); }, err => { console.warn('teachers', err); if (isDenied(err)) { rulesOld = true; render(); } }));
    getDoc(doc(db, 'config', notifyId())).then(d => { S.notify = d.exists() ? d.data() : null; render(); }).catch(() => {});
    return;
  }
  ready = true;
  let classKey = null;
  const onProfile = async snap => {
    S.profile = snap.exists() ? { id: snap.id, ...snap.data() } : null;
    const key = S.profile?.status === 'approved' ? S.profile.classId : null;
    if (S.profile?.classId && S.myClass?.id !== S.profile.classId) { try { const c = await getDoc(doc(db, 'classes', S.profile.classId)); S.myClass = c.exists() ? { id: c.id, ...c.data() } : null; } catch {} }
    if (key !== classKey) {
      classKey = key;
      subsc.splice(1).forEach(f => f());
      if (key) {
        const uid = user.uid;
        subsc.push(onSnapshot(doc(db, 'sessions', uid), d => { const was = S.ses?.status; S.ses = d.exists() ? d.data() : null;
          if (S.ses?.status === 'open' && was !== 'open' && !boardOpen()) { toast('👩‍🏫 המורה פתח איתך לוח משותף'); navigator.vibrate?.([80, 40, 80]); } render(); }, err => console.warn('session', err)));
        subsc.push(onSnapshot(doc(db, 'classes', key), c => { if (c.exists()) { const na = c.data().ann, oa = S.myClass?.id === c.id ? S.myClass.ann : undefined; if (oa !== undefined && na?.at && na.at !== oa?.at) { toast('📣 הודעה חדשה מהמורה'); navigator.vibrate?.(80); } S.myClass = { id: c.id, ...c.data() }; render(); } }, err => console.warn('class', err)));
        listen(query(collection(db, 'users'), where('classId', '==', key), where('status', '==', 'approved')), 'users');
        listen(query(collection(db, 'stages'), where('classId', '==', key), where('open', '==', true)), 'stages');
        listen(query(collection(db, 'exercises'), where('classId', '==', key), where('open', '==', true)), 'exercises');
        listen(query(collection(db, 'subs'), where('uid', '==', uid)), 'subs');
        subsc.push(onSnapshot(query(collection(db, 'lessons'), where('assigned', 'array-contains', uid)), snap => { setLessons(snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(l => l.classId === key)); S.got.lessons = true; render(); drainSim(); }, err => console.warn('lessons', err)));
        subsc.push(onSnapshot(query(collection(db, 'lessonRuns'), where('uid', '==', uid)), snap => { S.runs = freshRuns(snap); applyRevs(); S.got.runs = true; render(); drainSim(); }, err => console.warn('runs', err)));
        subsc.push(onSnapshot(query(collection(db, 'lrev'), where('uid', '==', uid)), snap => { const old = S.lrev.length, n = snap.docs.length; S.lrev = snap.docs.map(d => ({ ...d.data(), id: d.id })); applyRevs(); if (lcRedraw && !sheet.hidden && document.getElementById('lc-code')) lcRedraw(); if (S.got.lrev && n >= old && snap.docChanges().length) { toast('👩‍🏫 המורה בדק את התשובה שלך'); navigator.vibrate?.(120); } S.got.lrev = true; render(); }, err => console.warn('lrev', err)));
      }
    }
    render();
  };
  // מיד אחרי ההרשמה, לפעמים החיבור למסד הנתונים עוד לא קיבל את פרטי הכניסה החדשים, והמאזין נדחה.
  // במקום להיתקע (זה מה שקרה באייפון), מנסים שוב כמה פעמים.
  const watchProfile = n => { subsc[0] = onSnapshot(doc(db, 'users', user.uid), onProfile, err => {
    console.warn('profile', err?.code);
    if (n < 6 && auth.currentUser?.uid === user.uid) setTimeout(() => auth.currentUser?.uid === user.uid && watchProfile(n + 1), 600 * (n + 1));
    else { S.profile = null; render(); } }); };
  subsc.splice(0).forEach(f => f && f()); watchProfile(0);
});
