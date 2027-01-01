// דוח חודשי: סיכום לכיתה, דוח לכל תלמיד עם הערת מורה שנשמרת, העתקה להורים, הדפסה, ו"החודש שלי" אצל התלמיד.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const out = path.join(__dirname, '..', 'out'); fs.mkdirSync(out, { recursive: true }); const shots = path.join(out, 'monthly-report-');
(async () => {
  const b = await chromium.launch();
  const mk = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://127.0.0.1:5173' }); return c.newPage(); };
  const T = await mk(), N = await mk();
  const errs = []; for (const [n, p] of [['T', T], ['N', N]]) { p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(n + ' ' + m.text().slice(0, 200)); }); }
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N]]) await p.screenshot({ path: shots + 'fail-' + k + '.png', fullPage: true }); console.log(errs.join('\n')); process.exit(1); } };
  let sid, cid;
  await step('setup: class, student, course; the student answers a few questions', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    cid = (await T.evaluate(() => location.hash)).slice(3);
    await T.click('[data-act=tab][data-id=students]'); const code = (await T.textContent('.code-box b')).trim();
    await N.goto(URL); await N.click('a[href="#signup"]'); await N.fill('#s-name', 'נועה לוי'); await N.fill('#s-user', 'noa'); await N.fill('#s-pass', 'pass1234'); await N.check('#s-ok'); await N.fill('#s-code', code); await N.click('form button');
    await N.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 });
    await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve]'); await T.waitForTimeout(700);
    await T.click('[data-act=tab][data-id=lessons]'); await T.click('[data-act=sendCourse][data-co=for]'); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1500);
    sid = await N.evaluate(async () => { const m = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/vendor/firebase.js'))); return m.getAuth().currentUser.uid; });
    // תשובות בקורס: עונים על שאלות הבחירה של העמוד הראשון
    await N.goto(URL + '#home'); await N.waitForSelector('a.cont', { timeout: 15000 }); await N.click('a.cont'); await N.waitForSelector('.selfcheck .opt');
    await N.click('.selfcheck .opt >> nth=1'); await N.waitForTimeout(1200);
  });
  await step('student sees "my month" on home and the full page', async () => {
    await N.goto(URL + '#home'); await N.waitForSelector('a[href="#m-0"]', { timeout: 10000 }); await N.click('a[href="#m-0"]'); await N.waitForSelector('.mrep');
    const t = await N.textContent('.mrep'); if (!t.includes('נועה לוי') || !t.includes('ימי למידה') || !/למד\/ה 1 יום/.test(t)) throw new Error('student month ' + t.slice(0, 200));
    if (await N.locator('.mrep textarea').count()) throw new Error('student can edit a note');
    await N.screenshot({ path: shots + 'n-month.png', fullPage: true });
  });
  await step('teacher: monthly page from grades, class summary and a student report', async () => {
    await T.goto(URL + '#k-grades'); await T.click('a[href="#k-month"]'); await T.waitForSelector(`a[href="#k-mcls-${cid}-0"]`);
    const t = await T.textContent('#app'); if (!t.includes('1/1') || !t.includes('למדו')) throw new Error('class summary ' + t.slice(0, 200));
    await T.screenshot({ path: shots + 't-month.png', fullPage: true });
    await T.goto(URL + `#k-mrep-${sid}-0`); await T.waitForSelector('.mrep textarea.mnote');
  });
  await step('teacher note is saved and appears in the copied text for parents', async () => {
    await T.fill('.mnote', 'התקדמות יפה בלולאות. כדאי לתרגל עוד בבית.'); await T.waitForTimeout(1500); await T.locator('.mnote').blur();
    await T.reload(); await T.waitForSelector('.mnote'); await T.waitForFunction(() => document.querySelector('.mnote').value.includes('לולאות'), null, { timeout: 10000 });
    await T.click('[data-act=mCopy]'); const txt = await T.evaluate(() => navigator.clipboard.readText());
    if (!txt.includes('דוח חודשי · נועה לוי') || !txt.includes('הערת המורה: התקדמות יפה') || !txt.includes('ימי למידה: 1')) throw new Error('copy ' + txt);
    console.log('   ' + txt.split('\n').slice(0, 3).join(' | '));
  });
  await step('print view: one clean page per student, with the note, nothing else', async () => {
    await T.goto(URL + `#k-mcls-${cid}-0`); await T.waitForSelector('.mrep'); await T.emulateMedia({ media: 'print' });
    await T.evaluate(() => { for (const t of document.querySelectorAll('textarea.mnote')) { let p = t.nextElementSibling; if (!p?.classList.contains('printonly')) { p = document.createElement('p'); p.className = 'wl printonly'; t.after(p); } p.textContent = 'הערת המורה: ' + t.value; } });
    const vis = await T.evaluate(() => ({ band: getComputedStyle(document.querySelector('.band')).display, nav: document.querySelector('#tnav') ? getComputedStyle(document.querySelector('#tnav')).display : 'none', note: getComputedStyle(document.querySelector('.printonly')).display, ta: getComputedStyle(document.querySelector('textarea.mnote')).display }));
    if (vis.band !== 'none' || vis.nav !== 'none' || vis.note === 'none' || vis.ta !== 'none') throw new Error('print ' + JSON.stringify(vis));
    await T.pdf({ path: shots + 'class.pdf', format: 'A4' }); await T.emulateMedia({ media: 'screen' });
  });
  await step('previous month is reachable and empty months say so', async () => {
    await T.goto(URL + `#k-mrep-${sid}-1`); await T.waitForSelector('.mrep'); const t = await T.textContent('.mline'); if (!t.includes('לא למד/ה')) throw new Error('prev month ' + t);
  });
  console.log('ERRORS ' + (errs.filter(e => !/favicon|ERR_|net::|400/.test(e)).join('\n') || 'none'));
  await b.close();
})();
