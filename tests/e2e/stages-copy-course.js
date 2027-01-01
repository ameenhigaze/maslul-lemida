const { chromium } = require('playwright');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const shots = require('path').join(__dirname, '..', 'out', 'stages-copy-course-');
require('fs').mkdirSync(require('path').join(__dirname, '..', 'out'), { recursive: true });
(async () => {
  const b = await chromium.launch();
  const mk = async o => { const c = await b.newContext(o); return c.newPage(); };
  const T = await mk({ viewport: { width: 400, height: 860 } }), N = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const errs = []; for (const [n, p] of [['T', T], ['N', N]]) { p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(n + ' ' + m.type() + ' ' + m.text().slice(0, 200)); }); }
  for (const p of [T, N]) await p.route('https://ntfy.sh/**', r => r.fulfill({ status: 200, body: '{}' }));
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N]]) await p.screenshot({ path: shots + 'fail-' + k + '.png', fullPage: true }); console.log(errs.join('\n')); process.exit(1); } };
  let code;
  await step('setup: class + approved student + classic C# stages', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    await T.screenshot({ path: shots + 'empty.png' });
    await T.click('[data-act=tab][data-id=students]'); code = (await T.textContent('.code-box b')).trim();
    await N.goto(URL); await N.click('a[href="#signup"]'); await N.fill('#s-name', 'נועה לוי'); await N.fill('#s-user', 'noa'); await N.fill('#s-pass', 'pass1234'); await N.check('#s-ok'); await N.fill('#s-code', code); await N.click('form button');
    try { await N.waitForSelector('text=ממתין לאישור המורה', { timeout: 8000 }); } catch { await N.reload(); await N.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 }); }
    await T.goto(URL + '#home'); await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve]'); await N.waitForSelector('text=המסלול שלי', { timeout: 15000 });
    await T.click('a.tile[href^="#c-"]'); await T.click('[data-act=tab][data-id=stages]'); await T.click('.empty [data-act=seed]'); await T.waitForTimeout(2500);
  });
  await step('add all pneumatics courses before existing stages, x2 exercises, and send the courses', async () => {
    await T.click('[data-act=packForm]'); await T.waitForSelector('[data-act=packSub]');
    await T.click('[data-act=packSub][data-id="פנאומטיקה"]'); await T.click('[data-act=packCp][data-id="2"]'); await T.click('[data-act=packPos][data-id=start]');
    await T.screenshot({ path: shots + 'form.png', fullPage: true });
    await T.click('[data-act=savePack]'); await T.waitForSelector('#toast:has-text("נוצרו")', { timeout: 30000 }); console.log('   ', await T.textContent('#toast'));
    await T.waitForTimeout(1500); const titles = await T.$$eval('.stage b[style]', xs => xs.map(x => x.textContent));
    console.log('   first', titles.slice(0, 3), 'total', titles.length);
    if (!titles[0].includes('אוויר דחוס') || titles.length !== 20) throw new Error('order ' + titles.join(' | '));
    await T.screenshot({ path: shots + 'stages.png' });
    const n = await T.$$eval('.stage', xs => xs.length);
  });
  await step('student sees pneumatics stages and the course', async () => {
    await N.goto(URL + '#home'); await N.waitForTimeout(1500); const t = await N.textContent('#app');
    if (!t.includes('אוויר דחוס ובוכנות')) throw new Error('student ' + t.slice(0, 300));
    await N.screenshot({ path: shots + 'student.png', fullPage: true });
  });
  await step('pneumatics material: edit a page, copy for full editing', async () => {
    await T.goto(URL + '#m-p-air'); await T.waitForSelector('details.mat'); await T.reload(); await T.waitForTimeout(1500); await T.click('details.mat summary >> nth=0'); await T.click('[data-act=matEdit][data-k=pages][data-i="0"]');
    const ta = T.locator('#m-t'); await ta.waitFor(); await ta.fill((await ta.inputValue()) + '\n\nהערה מהמורה: בדקו תמיד את הלחץ במדחס.'); await T.click('[data-act=matSave]'); await T.waitForTimeout(1500);
    const t = await T.textContent('#app'); if (!t.includes('הערה מהמורה')) throw new Error('edit not shown');
    await T.click('[data-act=copyCourse]'); await T.waitForTimeout(2500);
    const h = await T.evaluate(() => location.hash); const t2 = await T.textContent('#app'); if (!h.startsWith('#m-c') || !t2.includes('זה החומר שלך')) throw new Error('copy ' + h);
    const pr = await T.locator('.mq').count(); console.log('   copy items', pr, 'add buttons', await T.locator('[data-act=matEdit][data-t]').count());
    await T.screenshot({ path: shots + 'copy.png' });
    await T.reload(); await T.waitForTimeout(2500); const t3 = await T.textContent('#app'); if (!t3.includes('15 שאלות תרגול') && !t3.includes('15 תרגולים')) console.log('   after reload:', t3.slice(0, 200));
    const cid = h.slice(3); await T.evaluate(() => { location.hash = 'home'; }); await T.waitForTimeout(1200); console.log('   home tiles', await T.locator('a.tile').count(), await T.evaluate(() => [...document.querySelectorAll('a.tile')].map(a => a.getAttribute('href')).join(' '))); await T.click('a.tile[href^="#c-"]'); await T.click('[data-act=tab][data-id=lessons]'); await T.click(`[data-act=sendCourse][data-co="${cid}"]`); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1500);
    await N.goto(URL + '#home'); await N.waitForTimeout(1500); await N.click('a:has-text("אוויר דחוס ובוכנות (שלי)")'); await N.waitForTimeout(1000); const tn = await N.textContent('#app'); if (!tn.includes('הערה מהמורה') && !tn.includes('מה זה פנאומטיקה')) throw new Error('student copy ' + tn.slice(0, 200));
    const np = await N.evaluate(() => 1); console.log('   student opened the copy');
  });
  console.log(errs.filter(e => !/favicon|ERR_|net::/.test(e)).join('\n') || 'ERRORS none');
  await b.close();
})();
