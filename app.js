import { initializeApp, getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, connectAuthEmulator,
  getFirestore, collection, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc, onSnapshot, query, where, writeBatch, connectFirestoreEmulator, getDocs } from './vendor/firebase.js';
import { firebaseConfig } from './firebase-config.js';

/* ---------- setup ---------- */
const EMU = new URLSearchParams(location.search).has('emu');
const configured = !String(firebaseConfig.apiKey).startsWith('PASTE');
const fb = initializeApp(EMU ? { apiKey: 'demo-key', authDomain: 'demo-maslul.firebaseapp.com', projectId: 'demo-maslul', appId: 'demo' } : firebaseConfig);
const auth = getAuth(fb), db = getFirestore(fb);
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
  ['קלט ופלט', 'Console.ReadLine ו-Console.WriteLine', [['שלום אישי', 'קלטו שם של תלמיד והדפיסו "שלום" ואחריו השם.\nדוגמה: קלט דנה, פלט שלום דנה', 10], ['שני מספרים', 'קלטו שני מספרים שלמים והדפיסו את הסכום שלהם.\nדוגמה: 4 ו-7, פלט 11', 10]]],
  ['משתנים וחישובים', 'int, double, חלוקה ושארית', [['ממוצע של שלושה', 'קלטו שלושה ציונים והדפיסו את הממוצע שלהם, כולל ספרות אחרי הנקודה.\nדוגמה: 80, 90, 85, פלט 85', 15], ['ספרות של מספר', 'קלטו מספר דו-ספרתי והדפיסו את ספרת האחדות ואת ספרת העשרות.\nדוגמה: 47, פלט 7 ו-4', 15]]],
  ['תנאים if/else', 'בדיקת תנאי אחד', [['מבוגר או קטין', 'קלטו גיל. אם הגיל 18 ומעלה הדפיסו "מבוגר", אחרת הדפיסו "קטין".', 15], ['זוגי או אי-זוגי', 'קלטו מספר שלם והדפיסו האם הוא זוגי או אי-זוגי.', 15]]],
  ['תנאים מורכבים', '&&, || ו-else if', [['מחיר כרטיס', 'קלטו גיל. עד גיל 12 הכרטיס עולה 20, מגיל 65 ומעלה 25, ולכל השאר 40. הדפיסו את המחיר.', 20]]],
  ['לולאת for', 'חזרה מספר ידוע של פעמים', [['כמה זוגיים', 'קלטו 10 מספרים והדפיסו כמה מהם זוגיים.', 20]]],
  ['לולאת while', 'חזרה עד תנאי עצירה', []],
  ['מערכים', 'שמירת הרבה ערכים', []],
  ['פעולות (methods)', 'חלוקת הקוד לפעולות', []]
];

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app'), head = $('#head'), sheet = $('#sheet'), sbody = $('#sbody');
const val = id => (document.getElementById(id)?.value ?? '').trim();
const setStatus = m => { const s = sbody.querySelector('.status') || app.querySelector('.status'); if (s) s.textContent = m; };
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3200); }
async function copy(text) { try { await navigator.clipboard.writeText(text); toast('הועתק'); } catch { toast('לא הצלחתי להעתיק'); } }
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.at ?? 0) - (b.at ?? 0);
const date = t => t ? new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' }) + ' ' + new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '';
const pillCls = sc => sc == null ? 'wait' : sc >= 85 ? 'ok' : sc >= 60 ? 'mid' : 'bad';
const scorePill = u => u.status !== 'reviewed' ? '<span class="pill wait">ממתין לבדיקה</span>' : `<span class="pill ${pillCls(u.score)}">${Math.round(u.score)}</span>`;
const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
function bars(rows, max) { max = max || Math.max(1, ...rows.map(r => r[1])); return rows.map(([l, v, shown]) => `<div class="brow"><span>${esc(l)}</span><div class="meter"><i style="width:${Math.round(v / max * 100)}%"></i></div><b>${esc(shown ?? v)}</b></div>`).join(''); }
function newCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c; do { c = Array.from({ length: 5 }, () => A[Math.floor(Math.random() * A.length)]).join(''); } while (S.classes.some(x => x.code === c)); return c; }

/* ---------- state ---------- */
let S = blank(), teacher = false, teacherInfo = null, subsc = [], tab = 'students', ready = false;
function blank() { return { classes: [], users: [], stages: [], exercises: [], subs: [], keys: {}, profile: undefined, myClass: null }; }
const find = (k, id) => S[k].find(x => x.id === id);
const classStages = cid => S.stages.filter(s => s.classId === cid).sort(byOrder);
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
    render();
  }, err => { console.error(key, err); toast('שגיאה בטעינת נתונים: ' + (err.code || err.message)); }));
}
function stopAll() { subsc.forEach(f => f()); subsc = []; S = blank(); }

/* ---------- header ---------- */
function band(crumbs, title, sub, figs, actions, dark) {
  head.parentElement.classList.toggle('dark', !!dark);
  head.innerHTML = `${crumbs.length ? `<nav class="crumb">${crumbs.map(([h, t]) => `<a href="#${h}">${esc(t)}</a>`).join('<span aria-hidden="true">›</span>')}</nav>` : ''}<h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}${figs?.length ? `<div class="figs">${figs.map(([v, l, hot]) => `<div class="fig${hot ? ' hot' : ''}"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>` : ''}${actions ? `<div class="bar-actions">${actions}</div>` : ''}`;
}

/* ---------- logged-out views ---------- */
function vLogin() {
  band([], 'מסלול למידה', 'לומדים לתכנת שלב אחרי שלב: מבינים את השאלה, מתכננים, ורק אז כותבים קוד.');
  return `<div class="auth"><form class="card" data-form="login"><h2>כניסה</h2>
    <label for="l-user">שם משתמש</label><input id="l-user" class="code" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" required>
    <label for="l-pass">סיסמה</label><input id="l-pass" type="password" autocomplete="current-password" required>
    <div class="acts"><button class="btn or wide">כניסה</button></div><div class="status" role="alert"></div>
    <button type="button" class="link" data-act="forgot">שכחתי שם משתמש או סיסמה</button></form>
    <div class="card"><b>תלמיד חדש?</b><p class="mute" style="margin:4px 0 10px">צריך את קוד הכיתה מהמורה.</p><a class="btn ghost wide" href="#signup">הרשמה</a></div>
    ${teacherInfo === null ? `<div class="card"><b>המורה עוד לא נרשם.</b><p class="mute" style="margin:4px 0 10px">החשבון הראשון שנפתח כאן הוא חשבון המורה.</p><a class="btn wide" href="#setup">פתיחת חשבון מורה</a></div>` : ''}
    ${installTip()}</div>`;
}
function vSignup(isTeacher) {
  band([['login', 'כניסה']], isTeacher ? 'פתיחת חשבון מורה' : 'הרשמה', isTeacher ? 'פעם אחת בלבד. החשבון הזה ינהל את כל הכיתות.' : 'נרשמים פעם אחת, והמורה מאשר אתכם לכיתה.');
  return `<div class="auth"><form class="card" data-form="${isTeacher ? 'setup' : 'signup'}">
    <label for="s-name">שם מלא</label><input id="s-name" autocomplete="name" required>
    <label for="s-user">שם משתמש <small>(אותיות באנגלית, מספרים, נקודה)</small></label><input id="s-user" class="code" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" required>
    <label for="s-pass">סיסמה <small>(לפחות 6 תווים)</small></label><input id="s-pass" type="password" autocomplete="new-password" minlength="6" required>
    ${isTeacher ? '' : `<label for="s-code">קוד הכיתה <small>(מהמורה)</small></label><input id="s-code" class="code" autocapitalize="characters" autocorrect="off" spellcheck="false" required>`}
    <div class="acts"><button class="btn or wide">${isTeacher ? 'פתיחת חשבון מורה' : 'הרשמה'}</button></div><div class="status" role="alert"></div></form>
    <p class="mute">שמרו את שם המשתמש והסיסמה. ${isTeacher ? '' : 'אם שכחתם, המורה יכול למחוק את החשבון ותירשמו מחדש.'}</p></div>`;
}
function installTip() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return '';
  return `<div class="card install"><svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" style="flex:none"><path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" fill="none" stroke="#c2410c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><div><b>להוסיף למסך הבית</b><p class="mute" style="margin:2px 0 0">באייפון: לחצו על כפתור השיתוף ב-Safari ובחרו "הוסף למסך הבית". באנדרואיד: בתפריט של Chrome בחרו "הוספה למסך הבית".</p></div></div>`;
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
    ${teacherInfo === null && !p ? `<div class="card"><b>זה חשבון המורה?</b><p class="mute" style="margin:4px 0 10px">עוד לא הוגדר מורה באפליקציה. אם פתחת את החשבון הזה בתור מורה, הגדר אותו כאן.</p><label for="t-name">השם שלך</label><input id="t-name" autocomplete="name"><div class="acts"><button class="btn wide" data-act="claimTeacher">הגדר אותי כמורה</button></div><div class="status" id="t-status" role="alert"></div></div>` : ''}</div>`;
}
function vWaiting() {
  band([], 'ממתין לאישור המורה', `שלום ${S.profile.name}. הבקשה להצטרף ל${S.myClass?.name || 'כיתה'} נשלחה.`, null, '<button class="btn ghost" data-act="logout">יציאה</button>');
  return `<div class="card empty">ברגע שהמורה יאשר, השלבים יופיעו כאן בלי לרענן את הדף.<br><br><button class="btn ghost" data-act="cancelJoin">ביטול הבקשה וקוד אחר</button></div>${installTip()}`;
}

/* ---------- student: app ---------- */
function myStats() {
  const uid = auth.currentUser.uid, mates = classStudents(S.profile.classId);
  const rank = mates.findIndex(u => u.id === uid) + 1;
  const solved = S.exercises.filter(e => (bestScore(uid, e.id) ?? 0) >= 60).length;
  return { uid, mates, rank, solved };
}
function vStudentHome() {
  const p = S.profile, { uid, mates, rank, solved } = myStats();
  band([], 'שלום ' + p.name.split(' ')[0], S.myClass?.name || '', [[p.points || 0, 'נקודות', 1], [(rank || '–') + '/' + mates.length, 'מקום בכיתה'], [solved, 'תרגולים נפתרו']], '<button class="btn ghost sm" data-act="logout">יציאה</button>', 1);
  const stages = S.stages.filter(s => s.classId === p.classId).sort(byOrder);
  const fresh = subsOf(u => u.status === 'reviewed' && Date.now() - (u.reviewedAt || 0) < 4 * 864e5).slice(0, 3);
  const pend = subsOf(u => u.status !== 'reviewed').length;
  let curFound = false;
  const st = stages.map((g, i) => {
    const ex = stageEx(g.id), done = ex.filter(e => (bestScore(uid, e.id) ?? 0) >= 60).length, all = ex.length && done === ex.length;
    const cur = !all && !curFound; if (cur) curFound = true;
    return `<section class="card"><div class="stage"><div class="dot ${all ? 'done' : cur ? 'cur' : ''}">${all ? '✓' : i + 1}</div><div class="grow"><b style="font-size:18px">${esc(g.title)}</b><br><small class="mute">${done}/${ex.length} תרגולים${g.desc ? ' · ' + esc(g.desc) : ''}</small>${ex.length ? `<div class="meter" style="margin-top:6px"><i style="width:${Math.round(done / ex.length * 100)}%"></i></div>` : ''}</div></div>
      ${ex.map(e => { const mine = subsOf(u => u.uid === uid && u.exerciseId === e.id), last = mine[0];
        return `<a class="row" href="#x-${esc(e.id)}"><div class="grow"><b>${esc(e.title)}</b><br><small>${bestEarned(uid, e.id) ?? 0}/${e.points} נקודות${mine.length ? ` · ${mine.length} ניסיונות` : ''}</small></div>${last ? scorePill(last) : '<span class="pill">לפתור</span>'}</a>`; }).join('')}</section>`;
  }).join('');
  const max = Math.max(1, ...mates.map(x => x.points || 0));
  return `${fresh.length ? `<section class="sec"><h2>משוב חדש</h2><div class="card">${fresh.map(subRowStudent).join('')}</div></section>` : ''}
    ${pend ? `<p class="note">${pend} הגשות ממתינות לבדיקת המורה.</p>` : ''}
    <section class="sec"><h2>המסלול שלי</h2>${st || '<div class="card empty">המורה עוד לא פתח שלבים. הם יופיעו כאן.</div>'}</section>
    <section class="sec"><h2>הדירוג בכיתה</h2><div class="card">${mates.map((x, i) => `<div class="brow"${x.id === uid ? ' style="font-weight:700"' : ''}><span><span class="rank">${i + 1}</span>${esc(x.name)}</span><div class="meter"><i style="width:${Math.round((x.points || 0) / max * 100)}%"></i></div><b>${x.points || 0}</b></div>`).join('')}</div></section>`;
}
function subRowStudent(u) { const e = find('exercises', u.exerciseId); return `<a class="row" href="#f-${esc(u.id)}"><div class="grow"><b>${esc(e?.title || 'תרגיל')}</b><br><small>${date(u.at)}${u.attempt > 1 ? ` · ניסיון ${u.attempt}` : ''}</small></div>${scorePill(u)}</a>`; }
function vStudentEx(e) {
  const uid = auth.currentUser.uid, mine = subsOf(u => u.uid === uid && u.exerciseId === e.id), st = find('stages', e.stageId);
  band([['home', 'המסלול שלי']], e.title, `${st?.title || ''} · ${e.points} נקודות`, [[bestEarned(uid, e.id) ?? 0, 'הכי טוב שלי', 1], [mine.length, 'ניסיונות']], `<button class="btn or" data-act="solve" data-id="${esc(e.id)}">${mine.length ? 'ניסיון נוסף' : 'לפתור'}</button>`);
  return `<section class="sec"><h2>השאלה</h2><div class="q">${esc(e.question)}</div></section>
    <section class="sec"><h2>הניסיונות שלי</h2><div class="card">${mine.map(subRowStudent).join('') || '<div class="empty">עוד לא הגשת. קודם מבינים את השאלה, אחר כך מתכננים, ורק בסוף כותבים קוד.</div>'}</div></section>`;
}
function vFeedback(u, forTeacher) {
  const e = find('exercises', u.exerciseId), stu = find('users', u.uid);
  const crumbs = forTeacher ? [['home', 'ראשי'], ['c-' + u.classId, find('classes', u.classId)?.name || 'כיתה']] : [['home', 'המסלול שלי'], ['x-' + u.exerciseId, e?.title || 'תרגיל']];
  band(crumbs, forTeacher ? `${stu?.name || 'תלמיד'} · ${e?.title || ''}` : (u.status === 'reviewed' ? (u.score >= 85 ? 'מצוין!' : u.score >= 60 ? 'כמעט שם!' : 'עוד קצת עבודה') : 'ההגשה נשלחה'),
    `${e?.title || ''} · ${date(u.at)}${u.attempt > 1 ? ` · ניסיון ${u.attempt}` : ''}`,
    u.status === 'reviewed' ? [[Math.round(u.score), 'ציון', 1], [`${u.earned ?? 0}/${u.points ?? e?.points ?? 0}`, 'נקודות']] : null,
    forTeacher ? `<button class="btn or" data-act="review" data-id="${esc(u.id)}">${u.status === 'reviewed' ? 'עריכת המשוב' : 'בדיקה ומשוב'}</button>` : (e ? `<button class="btn or" data-act="solve" data-id="${esc(e.id)}">ניסיון נוסף</button>` : ''), !forTeacher);
  return `${u.status !== 'reviewed' ? '<div class="note" style="margin-bottom:14px">המורה עוד לא בדק. המשוב יופיע כאן כשהוא יהיה מוכן.</div>' : ''}
    ${u.summary ? `<div class="note" style="margin-bottom:14px"><b>${esc(u.summary)}</b></div>` : ''}
    ${PARTS.map(([k, l]) => `<section class="card fb"><h3>${l}${u.status === 'reviewed' && u.parts?.[k] != null ? `<span class="pill ${pillCls(u.parts[k])}">${u.parts[k]}</span>` : ''}</h3>${k === 'code' ? `<pre class="code">${esc(u[k] || '(ריק)')}</pre>` : `<div class="q">${esc(u[k] || '(ריק)')}</div>`}${u.feedback?.[k] ? `<p style="margin:10px 0 0">${esc(u.feedback[k])}</p>` : ''}</section>`).join('')}
    ${u.errors?.length ? `<section class="sec"><h2>סוג הטעות</h2><div class="chips">${u.errors.map(t => `<span class="pill" style="background:#fde8e6;color:#9b1c14">${esc(t)}</span>`).join('')}</div></section>` : ''}
    ${u.hint ? `<section class="sec"><h2>רמז להמשך</h2><div class="note">${esc(u.hint)}</div></section>` : ''}
    ${forTeacher ? `<div class="acts"><button class="btn danger" data-act="delSub" data-id="${esc(u.id)}">מחיקת ההגשה</button></div>` : ''}`;
}

/* ---------- teacher views ---------- */
function vTeacherHome() {
  const pend = S.users.filter(u => u.status === 'pending'), toReview = subsOf(u => u.status !== 'reviewed');
  band([], 'שלום ' + (teacherInfo?.name || 'המורה'), 'הכיתות, הבקשות וההגשות שלך.', [[S.classes.length, 'כיתות'], [S.users.filter(u => u.status === 'approved').length, 'תלמידים'], [pend.length, 'ממתינים לאישור', pend.length > 0], [toReview.length, 'הגשות לבדיקה', toReview.length > 0]],
    '<button class="btn or" data-act="classForm">כיתה חדשה</button><button class="btn ghost" data-act="logout">יציאה</button>');
  return `${pend.length ? `<section class="sec"><h2>בקשות הצטרפות</h2><div class="card">${pend.map(reqRow).join('')}</div></section>` : ''}
    ${toReview.length ? `<section class="sec"><h2>הגשות שממתינות לך</h2><div class="card">${toReview.slice(0, 8).map(subRowTeacher).join('')}</div></section>` : ''}
    <section class="sec"><h2>הכיתות שלי</h2>${[...S.classes].sort(byOrder).map(c => `<a class="card row" href="#c-${esc(c.id)}"><div class="grow"><b style="font-size:19px">${esc(c.name)}</b><br><small>${esc(c.topic || '')} · ${classStudents(c.id).length} תלמידים · קוד <span dir="ltr">${esc(c.code)}</span></small></div>${S.users.some(u => u.classId === c.id && u.status === 'pending') ? '<span class="pill mid">בקשות חדשות</span>' : ''}</a>`).join('') || '<div class="card empty">אין עדיין כיתות. צור כיתה, ותקבל קוד שאותו שולחים לתלמידים.</div>'}</section>`;
}
const sameName = (a, b) => a.trim().replace(/\s+/g, ' ') === b.trim().replace(/\s+/g, ' ');
function reqRow(u) { const c = find('classes', u.classId), olds = classStudents(u.classId), twin = olds.find(o => sameName(o.name, u.name));
  return `<div class="row" style="flex-wrap:wrap"><div class="grow"><b>${esc(u.name)}</b><br><small><span dir="ltr">@${esc(u.username)}</span> · ${esc(c?.name || '')} · ${date(u.at)}</small>${twin ? `<br><small class="pill mid">אולי שכח סיסמה? יש כבר תלמיד בשם הזה</small>` : ''}</div><button class="btn or sm" data-act="approve" data-id="${esc(u.id)}">אישור</button>${olds.length ? `<button class="btn sm" data-act="recover" data-id="${esc(u.id)}">שחזור</button>` : ''}<button class="btn ghost sm" data-act="reject" data-id="${esc(u.id)}">דחייה</button></div>`; }
function subRowTeacher(u) { const s = find('users', u.uid), e = find('exercises', u.exerciseId); return `<a class="row" href="#r-${esc(u.id)}"><div class="grow"><b>${esc(s?.name || 'תלמיד')}</b> · ${esc(e?.title || 'תרגיל')}<div class="chips">${(u.errors || []).slice(0, 3).map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div><small>${date(u.at)}${u.attempt > 1 ? ` · ניסיון ${u.attempt}` : ''}</small></div>${scorePill(u)}</a>`; }

function vClass(c) {
  const studs = classStudents(c.id), pend = classStudents(c.id, 'pending'), subs = S.subs.filter(u => u.classId === c.id), toReview = subs.filter(u => u.status !== 'reviewed');
  band([['home', 'ראשי']], c.name, c.topic || '', [[studs.length, 'תלמידים'], [pend.length, 'ממתינים', pend.length > 0], [toReview.length, 'לבדיקה', toReview.length > 0], [classStages(c.id).filter(s => s.open).length + '/' + classStages(c.id).length, 'שלבים פתוחים']],
    `<button class="btn ghost" data-act="classForm" data-id="${esc(c.id)}">עריכת הכיתה</button>`);
  const tabs = [['students', 'תלמידים'], ['stages', 'שלבים'], ['review', `משובים${toReview.length ? ' (' + toReview.length + ')' : ''}`], ['map', 'מפת קשיים'], ['rank', 'דירוג']];
  let body = '';
  if (tab === 'students') {
    body = `<div class="code-box"><div class="grow"><small style="opacity:.8">קוד הצטרפות לכיתה</small><br><b>${esc(c.code)}</b></div><button class="btn or sm" data-act="copyInvite" data-id="${esc(c.id)}">העתק הזמנה</button><a class="btn sm" style="background:#4fb3e8;color:#10223a" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(inviteText(c))}">וואטסאפ</a></div>
      ${pend.length ? `<section class="sec" style="margin-top:16px"><h2>בקשות הצטרפות</h2><div class="card">${pend.map(reqRow).join('')}</div></section>` : ''}
      <section class="sec" style="margin-top:16px"><h2>תלמידים בכיתה</h2><div class="card">${studs.map((s, i) => `<a class="row" href="#s-${esc(s.id)}"><span class="rank">${i + 1}</span><div class="grow"><b>${esc(s.name)}</b><br><small dir="ltr" style="display:inline-block">@${esc(s.username)}</small></div><span class="pill mid">${s.points || 0} נק'</span></a>`).join('') || '<div class="empty">עוד אין תלמידים מאושרים. שלח לתלמידים את קוד הכיתה.</div>'}</div></section>`;
  } else if (tab === 'stages') {
    const st = classStages(c.id);
    body = st.map((s, i) => `<section class="card"><div class="stage"><div class="dot ${s.open ? 'done' : ''}">${i + 1}</div><div class="grow"><b style="font-size:18px">${esc(s.title)}</b>${s.desc ? `<br><small class="mute">${esc(s.desc)}</small>` : ''}</div>
        <label class="switch" style="margin:0"><input type="checkbox" data-toggle="${esc(s.id)}"${s.open ? ' checked' : ''}><span>${s.open ? 'פתוח לכיתה' : 'נעול'}</span></label></div>
        ${stageEx(s.id).map(e => { const n = new Set(S.subs.filter(u => u.exerciseId === e.id).map(u => u.uid)).size; return `<a class="row" href="#e-${esc(e.id)}"><div class="grow"><b>${esc(e.title)}</b><br><small>${e.points} נק' · ${n}/${studs.length} הגישו</small></div></a>`; }).join('') || '<p class="mute">אין תרגולים בשלב.</p>'}
        <div class="acts"><button class="btn sm" data-act="exForm" data-s="${esc(s.id)}">תרגול חדש</button><button class="btn ghost sm" data-act="stageForm" data-id="${esc(c.id)}" data-s="${esc(s.id)}">עריכת השלב</button></div></section>`).join('') || `<div class="card empty">אין שלבים. אפשר להוסיף שלבים מוכנים של C# בלחיצה אחת.<div class="acts" style="justify-content:center"><button class="btn or" data-act="seed" data-id="${esc(c.id)}">הוסף שלבי C# מוכנים</button></div></div>`;
    body += `<div class="acts"><button class="btn or" data-act="stageForm" data-id="${esc(c.id)}">שלב חדש</button></div>`;
  } else if (tab === 'review') {
    body = `<div class="card">${toReview.length ? subsOf(u => u.classId === c.id && u.status !== 'reviewed').map(subRowTeacher).join('') : '<div class="empty">אין הגשות שממתינות לבדיקה.</div>'}</div>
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
function inviteText(c) { return `הצטרפו לכיתה ${c.name} באפליקציה "מסלול למידה":\n${location.origin + location.pathname}\n\nקוד הכיתה: ${c.code}\n\nבאייפון: אחרי שנכנסים, לוחצים על כפתור השיתוף ב-Safari ובוחרים "הוסף למסך הבית".`; }

function vExercise(e) {
  const c = find('classes', e.classId), st = find('stages', e.stageId), studs = classStudents(e.classId), sol = S.keys['ex_' + e.id]?.solution;
  band([['home', 'ראשי'], ['c-' + e.classId, c?.name || 'כיתה']], e.title, `${st?.title || ''} · ${e.points} נקודות · ${st?.open ? 'פתוח לכיתה' : 'השלב נעול'}`, null, `<button class="btn ghost" data-act="exForm" data-s="${esc(e.stageId)}" data-e="${esc(e.id)}">עריכה</button>`);
  return `<section class="sec"><h2>השאלה</h2><div class="q">${esc(e.question)}</div>${sol ? `<details class="card" style="margin-top:10px"><summary><b>פתרון לדוגמה (רק אתה רואה)</b></summary><pre class="code">${esc(sol)}</pre></details>` : ''}</section>
    <section class="sec"><h2>מצב התלמידים</h2><div class="card">${studs.map(s => { const mine = subsOf(u => u.uid === s.id && u.exerciseId === e.id), last = mine[0];
      return last ? `<a class="row" href="#r-${esc(last.id)}"><div class="grow"><b>${esc(s.name)}</b><br><small>${mine.length} ניסיונות</small></div>${scorePill(last)}</a>` : `<div class="row"><div class="grow"><b>${esc(s.name)}</b><br><small>עוד לא הגיש</small></div></div>`; }).join('') || '<div class="empty">אין תלמידים.</div>'}</div></section>`;
}
function vStudentCard(s) {
  const c = find('classes', s.classId), subs = subsOf(u => u.uid === s.id), studs = classStudents(s.classId), rank = studs.findIndex(x => x.id === s.id) + 1;
  band([['home', 'ראשי'], ['c-' + s.classId, c?.name || 'כיתה']], s.name, '@' + s.username, [[s.points || 0, 'נקודות', 1], [(rank || '–') + '/' + studs.length, 'מקום'], [subs.length, 'הגשות']], `<button class="btn ghost" data-act="studentForm" data-id="${esc(s.id)}">עריכה</button>`);
  const pa = partAvg(subs), tags = {}; for (const u of subs) for (const g of u.errors || []) tags[g] = (tags[g] || 0) + 1;
  const tr = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 8), weak = pa.filter(x => x[1] != null).sort((a, b) => a[1] - b[1])[0];
  const st = classStages(s.classId).map(g => { const ex = stageEx(g.id), d = ex.filter(e => (bestScore(s.id, e.id) ?? 0) >= 60).length; return [g.title, ex.length ? d / ex.length * 100 : 0, `${d}/${ex.length}`]; });
  return `<section class="sec"><h2>איפה ${esc(s.name.split(' ')[0])} מתקשה</h2><div class="card">${weak ? `<p style="margin:0 0 8px">החלק החלש ביותר: <b style="color:var(--ord)">${esc(weak[0])}</b></p>${bars(pa.map(([l, v]) => [l, v ?? 0, v ?? '–']), 100)}` : '<p class="mute" style="margin:0">יופיע אחרי הגשה שנבדקה.</p>'}</div>${tr.length ? `<div class="card"><b>טעויות חוזרות</b>${bars(tr)}</div>` : ''}</section>
    ${st.length ? `<section class="sec"><h2>התקדמות בשלבים</h2><div class="card">${bars(st, 100)}</div></section>` : ''}
    <section class="sec"><h2>הגשות</h2><div class="card">${subs.map(subRowTeacher).join('') || '<div class="empty">אין הגשות.</div>'}</div></section>`;
}

/* ---------- router ---------- */
function render() {
  if (sheetBusy()) return;
  const h = decodeURIComponent(location.hash.slice(1)) || 'home', [k, ...rest] = h.split('-'), id = rest.join('-');
  let html;
  if (!configured && !EMU) html = vNotConfigured();
  else if (!ready) { app.innerHTML = '<div class="card empty">טוען…</div>'; return; }
  else if (!auth.currentUser) html = k === 'signup' ? vSignup(false) : k === 'setup' && teacherInfo === null ? vSignup(true) : vLogin();
  else if (teacher) {
    const m = { c: ['classes', vClass], e: ['exercises', vExercise], s: ['users', vStudentCard], r: ['subs', u => vFeedback(u, true)] }[k], item = m && find(m[0], id);
    html = item ? m[1](item) : vTeacherHome();
  } else if (S.profile === undefined) { app.innerHTML = '<div class="card empty">טוען…</div>'; return; }
  else if (!S.profile || S.profile.status === 'rejected') html = vJoin();
  else if (S.profile.status === 'pending') html = vWaiting();
  else if (k === 'x' && find('exercises', id)) html = vStudentEx(find('exercises', id));
  else if (k === 'f' && find('subs', id)) html = vFeedback(find('subs', id), false);
  else html = vStudentHome();
  app.innerHTML = html;
}
function sheetBusy() { return !sheet.hidden && sheet.contains(document.activeElement) && document.activeElement.matches('input,textarea,select'); }
addEventListener('hashchange', () => { scrollTo(0, 0); render(); });

/* ---------- sheet ---------- */
function openSheet(title, html) { $('#stitle').textContent = title; sbody.innerHTML = html; sheet.hidden = false; sbody.querySelector('input,textarea,select')?.focus({ preventScroll: true }); }
function closeSheet() { sheet.hidden = true; sbody.innerHTML = ''; render(); }

/* ---------- auth flows ---------- */
const normUser = u => u.trim().toLowerCase();
const userOk = u => /^[a-z0-9._-]{3,24}$/.test(u);
function authErr(e) { const c = e?.code || ''; return c.includes('email-already-in-use') ? 'שם המשתמש הזה תפוס. בחרו שם אחר.' : c.includes('weak-password') ? 'הסיסמה קצרה מדי (לפחות 6 תווים).' : c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') ? 'שם המשתמש או הסיסמה לא נכונים.' : c.includes('too-many-requests') ? 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.' : c.includes('network') ? 'אין חיבור לאינטרנט.' : 'משהו השתבש: ' + (c || e?.message); }
async function findClass(code) { const r = await getDocs(query(collection(db, 'classes'), where('code', '==', code.trim().toUpperCase()))); return r.docs[0] ? { id: r.docs[0].id, ...r.docs[0].data() } : null; }
async function requestJoin(code, name, username) {
  const c = await findClass(code); if (!c) throw new Error('nocode');
  await setDoc(doc(db, 'users', auth.currentUser.uid), { name, username, classId: c.id, status: 'pending', points: 0, at: Date.now() });
}
const FORMS = {
  async login() { const u = normUser(val('l-user')); if (!u) return; try { await signInWithEmailAndPassword(auth, u + DOMAIN, val('l-pass')); location.hash = 'home'; } catch (e) { setStatus(authErr(e)); } },
  async signup(f) {
    const name = val('s-name'), u = normUser(val('s-user')), code = val('s-code');
    if (!userOk(u)) return setStatus('שם משתמש: 3 עד 24 תווים, באנגלית, מספרים, נקודה, מקף או קו תחתון.');
    if (!name) return setStatus('צריך שם מלא');
    f.querySelector('button').disabled = true; setStatus('נרשמים…');
    try { await createUserWithEmailAndPassword(auth, u + DOMAIN, val('s-pass')); } catch (e) { f.querySelector('button').disabled = false; return setStatus(authErr(e)); }
    try { await requestJoin(code, name, u); location.hash = 'home'; } catch (e) { pendingName = { name, username: u }; location.hash = 'home'; toast(e.message === 'nocode' ? 'החשבון נפתח, אבל קוד הכיתה לא נמצא. נסו שוב.' : 'החשבון נפתח. נסו לשלוח את קוד הכיתה שוב.'); }
  },
  async setup(f) {
    const name = val('s-name'), u = normUser(val('s-user'));
    if (!userOk(u)) return setStatus('שם משתמש: 3 עד 24 תווים, באנגלית, מספרים, נקודה, מקף או קו תחתון.');
    if (!name) return setStatus('צריך שם מלא');
    f.querySelector('button').disabled = true;
    try { const cred = await createUserWithEmailAndPassword(auth, u + DOMAIN, val('s-pass')); await setDoc(doc(db, 'config', 'teacher'), { uid: cred.user.uid, name, username: u }); location.hash = 'home'; location.reload(); }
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

/* ---------- actions ---------- */
async function recalcPoints(uid) {
  const best = {}; for (const u of S.subs) if (u.uid === uid && u.status === 'reviewed') best[u.exerciseId] = Math.max(best[u.exerciseId] ?? 0, u.earned ?? 0);
  const total = Object.values(best).reduce((a, b) => a + b, 0);
  await updateDoc(doc(db, 'users', uid), { points: total });
}
const A = {
  close: closeSheet,
  tab(id) { tab = id; render(); },
  async logout() { await signOut(auth); location.hash = 'login'; },
  async approve(id) { await updateDoc(doc(db, 'users', id), { status: 'approved', approvedAt: Date.now() }); toast('אושר'); },
  forgot() { openSheet('שכחתי שם משתמש או סיסמה', `<p><b>שכחתי את שם המשתמש</b><br>פנו למורה. המורה רואה את שם המשתמש שלכם ברשימת הכיתה.</p>
    <p><b>שכחתי את הסיסמה</b></p><ol style="padding-inline-start:20px;margin:0 0 12px"><li>לחצו "הרשמה" ופתחו חשבון חדש עם <b>שם משתמש חדש</b>.</li><li>כתבו את <b>אותו שם מלא</b> שהיה לכם, ואת קוד הכיתה.</li><li>בקשו מהמורה לבחור "שחזור". כל הנקודות והתשובות שלכם יעברו לחשבון החדש.</li></ol>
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
    SEED.forEach(([title, desc, exs], i) => { const sr = doc(collection(db, 'stages')); batch.set(sr, { title, desc, classId: cid, open: i === 0, order: i + 1, at: Date.now() });
      exs.forEach(([t, q, p], j) => batch.set(doc(collection(db, 'exercises')), { title: t, question: q, points: p, stageId: sr.id, classId: cid, open: i === 0, order: j + 1, at: Date.now() })); });
    await batch.commit(); toast('נוספו 8 שלבים. שלב 1 כבר פתוח לכיתה.');
  },
  stageForm(cid, b) { const sid = b.dataset.s, s = sid && find('stages', sid); openSheet(s ? 'עריכת שלב' : 'שלב חדש', `<label for="f-name">שם השלב</label><input id="f-name" value="${esc(s?.title || '')}" placeholder="למשל לולאת for"><label for="f-desc">תיאור קצר <small>(לא חובה)</small></label><input id="f-desc" value="${esc(s?.desc || '')}"><div class="acts"><button class="btn or" data-act="saveStage" data-id="${esc(cid)}" data-s="${esc(sid || '')}">שמירה</button>${s ? `<button class="btn danger" data-act="delStage" data-id="${esc(sid)}">מחיקה</button>` : ''}</div><div class="status"></div>`); },
  async saveStage(cid, b) { const title = val('f-name'), desc = val('f-desc'), sid = b.dataset.s; if (!title) return setStatus('צריך שם'); if (sid) await updateDoc(doc(db, 'stages', sid), { title, desc }); else await addDoc(collection(db, 'stages'), { title, desc, classId: cid, open: false, order: classStages(cid).reduce((m, x) => Math.max(m, x.order ?? 0), 0) + 1, at: Date.now() }); closeSheet(); },
  async delStage(id, b) { if (!sure(b)) return; if (stageEx(id).length) return setStatus('יש בשלב תרגולים. מחק אותם קודם.'); await deleteDoc(doc(db, 'stages', id)); closeSheet(); },
  exForm(_, b) { const s = find('stages', b.dataset.s), eid = b.dataset.e, e = eid && find('exercises', eid);
    openSheet(e ? 'עריכת תרגול' : 'תרגול חדש', `<p class="mute" style="margin:0">${esc(s?.title || '')}</p><label for="f-title">כותרת</label><input id="f-title" value="${esc(e?.title || '')}"><label for="f-q">השאלה</label><textarea id="f-q" style="min-height:140px">${esc(e?.question || '')}</textarea><label for="f-pts">ניקוד</label><input id="f-pts" type="number" inputmode="numeric" min="1" max="100" value="${esc(e?.points ?? 10)}"><label for="f-sol">פתרון לדוגמה <small>(רק אתה רואה)</small></label><textarea id="f-sol" class="code" spellcheck="false">${esc(S.keys['ex_' + eid]?.solution || '')}</textarea><div class="acts"><button class="btn or" data-act="saveEx" data-id="${esc(eid || '')}" data-s="${esc(b.dataset.s)}">שמירה</button>${e ? `<button class="btn danger" data-act="delEx" data-id="${esc(eid)}">מחיקה</button>` : ''}</div><div class="status"></div>`); },
  async saveEx(eid, b) { const title = val('f-title'), question = val('f-q'), points = Math.max(1, Math.round(Number(val('f-pts')) || 10)), solution = document.getElementById('f-sol').value, s = find('stages', b.dataset.s); if (!title || !question) return setStatus('צריך כותרת ושאלה');
    if (eid) await updateDoc(doc(db, 'exercises', eid), { title, question, points }); else { const r = await addDoc(collection(db, 'exercises'), { title, question, points, stageId: s.id, classId: s.classId, open: !!s.open, order: stageEx(s.id).length + 1, at: Date.now() }); eid = r.id; }
    await setDoc(doc(db, 'keys', 'ex_' + eid), { solution }); closeSheet(); },
  async delEx(id, b) { if (!sure(b)) return; if (S.subs.some(u => u.exerciseId === id)) return setStatus('יש הגשות לתרגול הזה, ולכן אי אפשר למחוק אותו.'); await deleteDoc(doc(db, 'exercises', id)); await deleteDoc(doc(db, 'keys', 'ex_' + id)); const c = find('exercises', id)?.classId; closeSheet(); location.hash = 'c-' + (c || ''); },
  studentForm(id) { const s = find('users', id); openSheet('עריכת תלמיד', `<label for="f-name">שם</label><input id="f-name" value="${esc(s.name)}"><label for="f-class">כיתה</label><select id="f-class">${S.classes.map(c => `<option value="${esc(c.id)}"${c.id === s.classId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select><p class="mute">שכח סיסמה? מחק את התלמיד, והוא יירשם מחדש עם שם משתמש אחר. ההגשות שלו יימחקו.</p><div class="acts"><button class="btn or" data-act="saveStudent" data-id="${esc(id)}">שמירה</button><button class="btn danger" data-act="delStudent" data-id="${esc(id)}">מחיקת התלמיד</button></div><div class="status"></div>`); },
  async saveStudent(id) { await updateDoc(doc(db, 'users', id), { name: val('f-name') || find('users', id).name, classId: val('f-class') }); closeSheet(); },
  async delStudent(id, b) { if (!sure(b)) return; const c = find('users', id)?.classId; for (const u of S.subs.filter(u => u.uid === id)) await deleteDoc(doc(db, 'subs', u.id)); await deleteDoc(doc(db, 'users', id)); closeSheet(); location.hash = 'c-' + c; },
  async delSub(id, b) { if (!sure(b)) return; const u = find('subs', id); await deleteDoc(doc(db, 'subs', id)); S.subs = S.subs.filter(x => x.id !== id); await recalcPoints(u.uid); location.hash = 'c-' + u.classId; },
  solve(eid) {
    const e = find('exercises', eid); let step = 0; const ans = { understanding: '', plan: '', code: '' };
    const guide = [
      ['הבנת השאלה', 'understanding', 'מה הקלט? מה הפלט? תנו דוגמה אחת: "אם הקלט הוא ___, הפלט יהיה ___".', 'קלט: \nפלט: \nדוגמה: '],
      ['תכנון', 'plan', 'כתבו את הצעדים במילים, לפי הסדר. בלי קוד עדיין.', '1. \n2. \n3. '],
      ['קוד', 'code', 'עכשיו כתבו את הקוד ב-C# לפי התכנון.', '']
    ];
    const draw = () => { const [t, k, help, ph] = guide[step];
      openSheet(e.title, `<details class="card"><summary><b>השאלה</b></summary><div class="q" style="margin-top:8px">${esc(e.question)}</div></details>
        <div class="steps">${guide.map((g, i) => `<span class="${i < step ? 'done' : i === step ? 'on' : ''}">${i + 1}. ${g[0]}</span>`).join('')}</div>
        <label for="a-txt">${t}</label><p class="mute" style="margin:0 0 6px">${help}</p>
        <textarea id="a-txt"${k === 'code' ? ' class="code" spellcheck="false" autocapitalize="off" autocorrect="off"' : ''} placeholder="${esc(ph)}">${esc(ans[k])}</textarea>
        <div class="acts">${step ? '<button class="btn ghost" data-act="stepBack">הקודם</button>' : ''}<button class="btn or" data-act="${step < 2 ? 'stepNext' : 'submitAns'}" data-id="${esc(eid)}">${step < 2 ? 'הבא' : 'שליחה למורה'}</button></div><div class="status" role="alert"></div>`); };
    const save = () => { ans[guide[step][1]] = document.getElementById('a-txt')?.value.trim() ?? ''; };
    A.stepNext = () => { save(); if (!ans[guide[step][1]]) return setStatus('כתבו משהו בשלב הזה לפני שממשיכים.'); step++; draw(); };
    A.stepBack = () => { save(); step--; draw(); };
    A.submitAns = async (_, b) => { save(); if (!ans.code) return setStatus('כתבו את הקוד לפני השליחה.'); b.disabled = true;
      const attempt = S.subs.filter(u => u.exerciseId === eid).length + 1;
      try { const r = await addDoc(collection(db, 'subs'), { uid: auth.currentUser.uid, exerciseId: eid, classId: e.classId, ...ans, status: 'pending', attempt, at: Date.now() }); sheet.hidden = true; sbody.innerHTML = ''; location.hash = 'f-' + r.id; toast('נשלח למורה'); }
      catch (err) { b.disabled = false; setStatus('השליחה נכשלה. בדקו את החיבור ונסו שוב.'); } };
    draw();
  },
  review(id) {
    const u = find('subs', id), e = find('exercises', u.exerciseId), sol = S.keys['ex_' + u.exerciseId]?.solution;
    const st = { parts: { ...(u.parts || {}) }, errors: new Set(u.errors || []) };
    const scoreBtns = k => `<div class="scores" data-part="${k}">${[0, 40, 60, 80, 100].map(v => `<button type="button" data-act="pickScore" data-id="${k}" data-v="${v}" aria-pressed="${st.parts[k] === v}">${v}</button>`).join('')}</div>`;
    openSheet('בדיקה ומשוב', `<details class="card"><summary><b>השאלה${sol ? ' והפתרון לדוגמה' : ''}</b></summary><div class="q" style="margin-top:8px">${esc(e?.question || '')}</div>${sol ? `<pre class="code">${esc(sol)}</pre>` : ''}</details>
      ${PARTS.map(([k, l]) => `<section class="card"><b>${l}</b>${k === 'code' ? `<pre class="code">${esc(u[k] || '(ריק)')}</pre>` : `<div class="q" style="margin:6px 0">${esc(u[k] || '(ריק)')}</div>`}<label for="fb-${k}">ציון</label>${scoreBtns(k)}<label for="fb-${k}">משוב על ה${l === 'קוד' ? 'קוד' : l}</label><textarea id="fb-${k}" style="min-height:70px">${esc(u.feedback?.[k] || '')}</textarea></section>`).join('')}
      <label>סוג הטעות <small>(בחר כמה שצריך)</small></label><div class="tagpick">${TAGS.map(t => `<button type="button" data-act="pickTag" data-id="${esc(t)}" aria-pressed="${st.errors.has(t)}">${esc(t)}</button>`).join('')}</div>
      <label for="fb-sum">משפט מסכם לתלמיד</label><input id="fb-sum" value="${esc(u.summary || '')}">
      <label for="fb-hint">רמז להמשך</label><textarea id="fb-hint" style="min-height:60px">${esc(u.hint || '')}</textarea>
      <div class="acts"><button class="btn or" data-act="saveReview" data-id="${esc(id)}">שמירה ושליחה לתלמיד</button></div><div class="status" role="alert"></div>`);
    A.pickScore = (k, b) => { st.parts[k] = Number(b.dataset.v); b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    A.pickTag = (t, b) => { if (st.errors.has(t)) st.errors.delete(t); else { st.errors.add(t); const h = document.getElementById('fb-hint'); if (h && !h.value.trim() && TIPS[t]) h.value = TIPS[t]; } b.setAttribute('aria-pressed', st.errors.has(t)); };
    A.saveReview = async (_, b) => {
      if (PARTS.some(([k]) => typeof st.parts[k] !== 'number')) return setStatus('בחר ציון לכל אחד משלושת החלקים.');
      const score = Math.round((st.parts.understanding + st.parts.plan + st.parts.code * 2) / 4), points = e?.points ?? u.points ?? 10;
      b.disabled = true;
      const data = { status: 'reviewed', parts: st.parts, score, points, earned: Math.round(score / 100 * points), errors: [...st.errors], feedback: { understanding: val('fb-understanding'), plan: val('fb-plan'), code: val('fb-code') }, summary: val('fb-sum'), hint: val('fb-hint'), reviewedAt: Date.now() };
      try { await updateDoc(doc(db, 'subs', id), data); Object.assign(u, data); await recalcPoints(u.uid); sheet.hidden = true; sbody.innerHTML = ''; toast(`נשמר · ציון ${score}`); const next = subsOf(x => x.classId === u.classId && x.status !== 'reviewed' && x.id !== id)[0]; location.hash = next ? 'r-' + next.id : 'c-' + u.classId; render(); }
      catch (err) { b.disabled = false; setStatus('השמירה נכשלה: ' + (err.code || err.message)); }
    };
  }
};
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
  const id = ev.target.dataset?.toggle; if (!id) return;
  const open = ev.target.checked, batch = writeBatch(db);
  batch.update(doc(db, 'stages', id), { open });
  for (const e of stageEx(id)) batch.update(doc(db, 'exercises', e.id), { open });
  try { await batch.commit(); toast(open ? 'השלב פתוח עכשיו לכיתה' : 'השלב ננעל'); } catch (err) { toast('לא הצלחתי לשנות: ' + (err.code || err.message)); }
});
sheet.addEventListener('click', ev => { if (ev.target === sheet) closeSheet(); });
addEventListener('keydown', ev => { if (ev.key === 'Escape' && !sheet.hidden) closeSheet(); });

/* ---------- boot ---------- */
if (!configured && !EMU) render();
else onAuthStateChanged(auth, async user => {
  stopAll(); ready = false; teacher = false;
  try { const t = await getDoc(doc(db, 'config', 'teacher')); teacherInfo = t.exists() ? t.data() : null; } catch { teacherInfo = undefined; }
  if (!user) { ready = true; render(); return; }
  teacher = teacherInfo?.uid === user.uid;
  ready = true;
  if (teacher) {
    for (const k of ['classes', 'users', 'stages', 'exercises', 'subs']) listen(collection(db, k), k);
    listen(collection(db, 'keys'), 'keys', rows => { S.keys = Object.fromEntries(rows.map(r => [r.id, r])); });
    return;
  }
  let classKey = null;
  subsc.push(onSnapshot(doc(db, 'users', user.uid), async snap => {
    S.profile = snap.exists() ? { id: snap.id, ...snap.data() } : null;
    const key = S.profile?.status === 'approved' ? S.profile.classId : null;
    if (S.profile?.classId && S.myClass?.id !== S.profile.classId) { try { const c = await getDoc(doc(db, 'classes', S.profile.classId)); S.myClass = c.exists() ? { id: c.id, ...c.data() } : null; } catch {} }
    if (key !== classKey) {
      classKey = key;
      subsc.splice(1).forEach(f => f());
      if (key) {
        const uid = user.uid;
        listen(query(collection(db, 'users'), where('classId', '==', key), where('status', '==', 'approved')), 'users');
        listen(query(collection(db, 'stages'), where('classId', '==', key), where('open', '==', true)), 'stages');
        listen(query(collection(db, 'exercises'), where('classId', '==', key), where('open', '==', true)), 'exercises');
        listen(query(collection(db, 'subs'), where('uid', '==', uid)), 'subs');
      }
    }
    render();
  }, err => { console.error(err); S.profile = null; render(); }));
});
