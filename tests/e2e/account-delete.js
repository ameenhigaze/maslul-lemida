// מחיקת חשבון: תלמיד מוחק את עצמו, מורה מוחק תלמיד, מורה (לא מנהל) מוחק את החשבון שלו, והמנהל לא יכול.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const out = path.join(__dirname, '..', 'out'); fs.mkdirSync(out, { recursive: true }); const shots = path.join(out, 'account-delete-');
(async () => {
  const b = await chromium.launch();
  const mk = async () => (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  const T = await mk(), N = await mk(), D = await mk(), R = await mk(), Y = await mk();
  const errs = []; for (const [n, p] of [['T', T], ['N', N], ['D', D], ['R', R], ['Y', Y]]) { p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(n + ' ' + m.text().slice(0, 200)); }); }
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N], ['R', R], ['Y', Y]]) await p.screenshot({ path: shots + 'fail-' + k + '.png', fullPage: true }); console.log(errs.join('\n')); process.exit(1); } };
  const fb = (P, fn, arg) => P.evaluate(async ([src, arg]) => { const m = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/vendor/firebase.js')) || '/vendor/firebase.js'); const db = m.getFirestore(); return eval(src)(m, db, arg); }, [fn.toString(), arg]);
  const count = (P, col, uid) => fb(P, async (m, db, [col, uid]) => (await m.getDocs(m.query(m.collection(db, col), m.where('uid', '==', uid)))).size, [col, uid]);
  const join = async (P, name, u, code) => { await P.goto(URL); await P.click('a[href="#signup"]'); await P.fill('#s-name', name); await P.fill('#s-user', u); await P.fill('#s-pass', 'pass1234'); await P.check('#s-ok'); await P.fill('#s-code', code); await P.click('form button');
    try { await P.waitForSelector('text=ממתין לאישור המורה', { timeout: 8000 }); } catch { await P.reload(); await P.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 }); } };
  const uidOf = P => P.evaluate(async () => (await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/vendor/firebase.js')) || '/vendor/firebase.js')).getAuth().currentUser.uid);
  let noa, dan, cid;

  await step('setup: admin, class, two students, a course', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    cid = (await T.evaluate(() => location.hash)).slice(3);
    await T.click('[data-act=tab][data-id=students]'); const code = (await T.textContent('.code-box b')).trim();
    await join(N, 'נועה לוי', 'noa', code); await join(D, 'דן כהן', 'dan', code);
    for (let i = 0; i < 2; i++) { await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve] >> nth=0'); await T.waitForTimeout(700); }
    await N.waitForSelector('text=המסלול שלי', { timeout: 15000 });
    await T.click('[data-act=tab][data-id=lessons]'); await T.click('[data-act=sendCourse][data-co=e-ohm]'); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1200);
    await N.goto(URL + '#home'); await N.click('a.cont'); await N.waitForTimeout(2500);
    noa = await uidOf(N); dan = await uidOf(D);
    if (!(await count(T, 'lessonRuns', noa))) throw new Error('no progress saved for Noa');
  });
  await step('student: wrong password is refused, right password deletes everything', async () => {
    await N.goto(URL + '#home'); await N.click('[data-act=account]'); await N.waitForSelector('#del-pass'); await N.screenshot({ path: shots + 'sheet.png' });
    await N.fill('#del-pass', 'wrong999'); await N.click('[data-act=deleteAccount]'); await N.waitForFunction(() => /לא נכונים/.test(document.getElementById('del-status').textContent), null, { timeout: 10000 });
    await N.fill('#del-pass', 'pass1234'); await N.click('[data-act=deleteAccount]'); await N.waitForFunction(() => location.hash === '#login', null, { timeout: 20000 });
    for (const col of ['lessonRuns', 'subs', 'lrev']) { const n = await count(T, col, noa); if (n) throw new Error(col + ' left: ' + n); }
    const u = await fb(T, async (m, db, id) => (await m.getDoc(m.doc(db, 'users', id))).exists(), noa); if (u) throw new Error('user doc left');
    await N.goto(URL + '#login'); await N.fill('#l-user', 'noa'); await N.fill('#l-pass', 'pass1234'); await N.click('form button'); await N.waitForSelector('text=שם המשתמש או הסיסמה לא נכונים', { timeout: 10000 });
  });
  await step('teacher deletes a student with all his data', async () => {
    await T.goto(URL + '#s-' + dan); await T.click('[data-act=studentForm]'); await T.click('[data-act=delStudent]'); await T.click('[data-act=delStudent]'); await T.waitForTimeout(2000);
    const u = await fb(T, async (m, db, id) => (await m.getDoc(m.doc(db, 'users', id))).exists(), dan); if (u) throw new Error('dan still there');
    await D.goto(URL + '#home'); await D.waitForSelector('text=הצטרפות לכיתה', { timeout: 15000 });
  });
  await step('admin cannot delete own account (would orphan the app)', async () => {
    await T.goto(URL + '#home'); await T.click('[data-act=settings]'); await T.click('#sheet [data-act=account]'); await T.waitForSelector('text=אתה מנהל האפליקציה');
    if (await T.locator('[data-act=deleteAccount]').count()) throw new Error('admin has delete button'); await T.click('#sheet [data-act=close]');
  });
  await step('non-admin teacher deletes her account: her class and students are removed', async () => {
    await R.goto(URL); await R.click('a[href="#tsignup"]'); await R.fill('#s-name', 'רינה מורה'); await R.fill('#s-user', 'rina'); await R.fill('#s-pass', 'rina1234'); await R.check('#s-ok'); await R.click('form button'); await R.waitForSelector('text=הבקשה נשלחה', { timeout: 15000 });
    await T.goto(URL + '#home'); await T.waitForSelector('a.tcard.hot', { timeout: 10000 }); await T.click('a.tcard'); await T.click('[data-act=tApprove]'); await R.waitForSelector('text=כיתה חדשה', { timeout: 20000 });
    await R.click('[data-act=classForm]'); await R.fill('#f-name', "ב'2"); await R.click('[data-act=saveClass]'); await R.waitForSelector('[data-act=seed]', { timeout: 15000 });
    await R.click('[data-act=tab][data-id=students]'); const code = (await R.textContent('.code-box b')).trim();
    await join(Y, 'יוני', 'yoni', code); await R.waitForSelector('[data-act=approve]', { timeout: 15000 }); await R.click('[data-act=approve]'); await Y.waitForSelector('text=המסלול שלי', { timeout: 15000 });
    await R.goto(URL + '#home'); await R.click('[data-act=settings]'); await R.click('#sheet [data-act=account]'); await R.fill('#del-pass', 'rina1234'); await R.click('[data-act=deleteAccount]');
    await R.waitForFunction(() => location.hash === '#login', null, { timeout: 30000 });
    await Y.reload(); await Y.waitForSelector('text=הצטרפות לכיתה', { timeout: 15000 });
    const left = await fb(T, async m => { const db = m.getFirestore(); const r = {}; for (const k of ['classes', 'users', 'stages', 'lessons']) r[k] = (await m.getDocs(m.collection(db, k))).docs.filter(d => d.data().owner && d.data().owner !== m.getAuth().currentUser.uid).length; return r; });
    if (Object.values(left).some(x => x)) throw new Error('rina data left ' + JSON.stringify(left));
    await R.fill('#l-user', 'rina'); await R.fill('#l-pass', 'rina1234'); await R.click('form button'); await R.waitForSelector('text=שם המשתמש או הסיסמה לא נכונים', { timeout: 10000 });
  });
  // אחרי מחיקה, המאזינים של תלמיד שנמחק נחסמים: זה צפוי
  const bad = errs.filter(e => !/favicon|ERR_|net::|auth\/|400|403|Missing or insufficient|users FirebaseError|evaluation error/.test(e));
  console.log('ERRORS ' + (bad.join('\n') || 'none'));
  await b.close();
})();
