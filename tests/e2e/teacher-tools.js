// כלים שחוסכים זמן למורה: הערות מוכנות, בדיקה אחת לתשובות זהות, תאריך הגשה עם תזכורת, הודעה לכל הכיתה.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const out = path.join(__dirname, '..', 'out'); fs.mkdirSync(out, { recursive: true }); const shots = path.join(out, 'teacher-tools-');
(async () => {
  const b = await chromium.launch();
  const mk = async () => (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  const T = await mk(), N = await mk(), D = await mk();
  const errs = []; for (const [n, p] of [['T', T], ['N', N], ['D', D]]) { p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(n + ' ' + m.text().slice(0, 200)); }); }
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N], ['D', D]]) await p.screenshot({ path: shots + 'fail-' + k + '.png', fullPage: true }); console.log(errs.join('\n')); process.exit(1); } };
  const join = async (P, name, u, code) => { await P.goto(URL); await P.click('a[href="#signup"]'); await P.fill('#s-name', name); await P.fill('#s-user', u); await P.fill('#s-pass', 'pass1234'); await P.check('#s-ok'); await P.fill('#s-code', code); await P.click('form button');
    try { await P.waitForSelector('text=ממתין לאישור המורה', { timeout: 8000 }); } catch { await P.reload(); await P.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 }); } };
  const openQ = (P, lid, q) => P.evaluate(([lid, q]) => { const b = document.createElement('button'); b.dataset.act = 'lessonQ'; b.dataset.id = lid; b.dataset.q = q; document.body.append(b); b.click(); }, [lid, q]);
  const CODE = 'for (int i = 1; i <= 10; i++)\n    Console.WriteLine(i);';
  let cid, lid;
  await step('setup: class, two students, course sent with a due date tomorrow', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    cid = (await T.evaluate(() => location.hash)).slice(3);
    await T.click('[data-act=tab][data-id=students]'); const code = (await T.textContent('.code-box b')).trim();
    await join(N, 'נועה לוי', 'noa', code); await join(D, 'דן כהן', 'dan', code);
    for (let i = 0; i < 2; i++) { await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve] >> nth=0'); await T.waitForTimeout(700); }
    await T.click('[data-act=tab][data-id=lessons]'); await T.click('[data-act=sendCourse][data-co=for]'); await T.click('[data-act=pickAll][data-id="1"]');
    const tm = new Date(Date.now() + 864e5), v = `${tm.getFullYear()}-${String(tm.getMonth() + 1).padStart(2, '0')}-${String(tm.getDate()).padStart(2, '0')}`;
    await T.fill('#c-due', v); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1500);
  });
  await step('students see a due reminder on home', async () => {
    await N.goto(URL + '#home'); await N.waitForSelector('text=תזכורת הגשה', { timeout: 15000 }); const t = await N.textContent('.duecard'); if (!t.includes('להגיש עד מחר')) throw new Error('due text ' + t);
    await N.screenshot({ path: shots + 'n-due.png' });
  });
  await step('teacher sends a class announcement; students see it live and dismiss', async () => {
    await T.goto(URL + '#c-' + cid); await T.click('[data-act=annForm]'); await T.fill('#an-t', 'מחר מבחן על לולאות. לחזור על קורס לולאת for.'); await T.click('[data-act=annSave]');
    await N.waitForSelector('text=הודעה מהמורה', { timeout: 15000 }); await D.goto(URL + '#home'); await D.waitForSelector('text=מחר מבחן על לולאות', { timeout: 15000 });
    await N.screenshot({ path: shots + 'n-ann.png' });
    await N.click('[data-act=annSeen]'); await N.waitForTimeout(400); if (await N.locator('.anncard').count()) throw new Error('ann not dismissed');
    await N.reload(); await N.waitForSelector('text=המסלול שלי'); await N.waitForTimeout(1500); if (await N.locator('.anncard').count()) throw new Error('ann back after reload');
  });
  await step('two students send the same code; teacher sees one grouped row', async () => {
    for (const P of [N, D]) { await P.goto(URL + '#home'); await P.click('a:has-text("לולאת for") >> nth=0'); await P.waitForTimeout(1000); lid = (await P.evaluate(() => location.hash)).slice(3);
      await openQ(P, lid, 2); await P.waitForSelector('[data-act=lessonCodeSend]'); await P.fill('#lc-code', CODE); await P.click('[data-act=lessonCodeSend]'); await P.waitForSelector('text=נשלח למורה.'); }
    await T.goto(URL + '#home'); await T.waitForSelector('text=2 תלמידים ענו אותו דבר', { timeout: 15000 }); await T.screenshot({ path: shots + 't-group.png' });
  });
  await step('quick comments: insert, save as mine; one review goes to both', async () => {
    await T.click('[data-act=lrevOpen]'); await T.waitForSelector('#lr-all'); if (!(await T.isChecked('#lr-all'))) throw new Error('group not checked');
    await T.click('[data-act=lrevOk][data-id="0"]'); await T.click('.qc [data-act=qcAdd] >> nth=1'); const fb = await T.inputValue('#lr-fb'); if (!fb.includes('לולאה')) throw new Error('chip text ' + fb);
    await T.fill('#lr-fb', 'הלולאה צריכה לרוץ עד n שנקלט.'); await T.click('[data-act=qcSave]'); await T.waitForSelector('.qcb.mine');
    await T.screenshot({ path: shots + 't-review.png', fullPage: true });
    await T.click('[data-act=lrevSave]'); await T.waitForTimeout(1500);
    if (await T.locator('text=תשובות מקורסים שממתינות לך').count()) throw new Error('still pending');
    for (const P of [N, D]) { await P.keyboard.press('Escape'); await P.goto(URL + '#l-' + lid); await P.waitForTimeout(600); await openQ(P, lid, 2); await P.waitForSelector('text=המורה בדק: עוד לא', { timeout: 15000 }); }
  });
  await step('saved comment is kept after reload', async () => {
    await T.reload(); await T.waitForTimeout(1500); await T.goto(URL + '#n-' + lid); await T.waitForSelector('.duecard'); const t = await T.textContent('.duecard'); if (!t.includes('נועה') || !t.includes('דן')) throw new Error('not finished list ' + t);
    await N.evaluate(() => 1);
    const saved = await T.evaluate(async () => { const m = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/vendor/firebase.js'))); const d = await m.getDoc(m.doc(m.getFirestore(), 'notes', 'qc_' + m.getAuth().currentUser.uid)); return d.exists() ? d.data().list : null; });
    if (!saved || !saved[0].includes('עד n')) throw new Error('saved ' + JSON.stringify(saved));
  });
  console.log('ERRORS ' + (errs.filter(e => !/favicon|ERR_|net::|400/.test(e)).join('\n') || 'none'));
  await b.close();
})();
