const { chromium } = require('playwright');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const shots = require('path').join(__dirname, '..', 'out', 'teacher-review-equations-');
require('fs').mkdirSync(require('path').join(__dirname, '..', 'out'), { recursive: true });
(async () => {
  const b = await chromium.launch();
  const mk = async o => { const c = await b.newContext(o); await c.addInitScript(() => { window.__aiStub = async () => { throw new Error('AI must not be called'); }; }); return c.newPage(); };
  const T = await mk({ viewport: { width: 400, height: 860 } }), N = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const errs = []; for (const [n, p] of [['T', T], ['N', N]]) { p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(n + ' ' + m.type() + ' ' + m.text().slice(0, 200)); }); }
  const NT = []; for (const p of [T, N]) await p.route('https://ntfy.sh/**', r => { try { NT.push(JSON.parse(r.request().postData())); } catch {} r.fulfill({ status: 200, body: '{}' }); });
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N]]) await p.screenshot({ path: shots + 'fail-' + k + '.png', fullPage: true }); console.log(errs.join('\n')); process.exit(1); } };
  let code, lid;
  await step('setup', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    await T.click('[data-act=tab][data-id=students]'); code = (await T.textContent('.code-box b')).trim();
    await T.goto(URL + '#home'); await T.click('[data-act=settings]'); await T.click('[data-act=newTopic]'); await T.waitForSelector('[data-nev=help]'); await T.keyboard.press('Escape');
    await N.goto(URL); await N.click('a[href="#signup"]'); await N.fill('#s-name', 'נועה לוי'); await N.fill('#s-user', 'noa'); await N.fill('#s-pass', 'pass1234'); await N.check('#s-ok'); await N.fill('#s-code', code); await N.click('form button');
    try { await N.waitForSelector('text=ממתין לאישור המורה', { timeout: 8000 }); } catch { await N.reload(); await N.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 }); }
    await T.goto(URL + '#home'); await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve]'); await N.waitForSelector('text=המסלול שלי', { timeout: 15000 });
    await T.click('a.tile[href^="#c-"]'); await T.click('[data-act=tab][data-id=lessons]');
    for (const co of ['for', 'e-ohm']) { await T.click(`[data-act=sendCourse][data-co="${co}"]`); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1200); }
  });
  await step('student sends a code answer: goes to the teacher, no AI', async () => {
    await N.goto(URL + '#home'); await N.click('a:has-text("לולאת for")'); await N.waitForTimeout(1000); lid = (await N.evaluate(() => location.hash)).slice(3);
    await N.evaluate(([lid]) => { const b = document.createElement('button'); b.dataset.act = 'lessonQ'; b.dataset.id = lid; b.dataset.q = 2; document.body.append(b); b.click(); }, [lid]);
    await N.waitForSelector('[data-act=lessonCodeSend]'); await N.screenshot({ path: shots + 'n-q.png' });
    await N.fill('#lc-code', 'for (int i = 1; i <= 10; i++)\n    Console.WriteLine(i);'); await N.click('[data-act=lessonCodeSend]');
    await N.waitForSelector('text=נשלח למורה.'); await N.screenshot({ path: shots + 'n-sent.png' });
    await T.waitForTimeout(1500); if (!NT.some(x => x.message.includes('שלח/ה תשובה לשאלה 3'))) throw new Error('ntfy ' + JSON.stringify(NT.map(x => x.message)));
  });
  await step('teacher sees it on home and reviews with the correct solution', async () => {
    await T.goto(URL + '#home'); await T.waitForSelector('text=תשובות מקורסים שממתינות לך'); await T.screenshot({ path: shots + 't-home.png' });
    await T.click('[data-act=lrevOpen]'); await T.waitForSelector('#lr-sol'); const sol = await T.inputValue('#lr-sol'); if (!sol.includes('for')) throw new Error('sol prefill ' + sol);
    await T.click('[data-act=lrevSave]'); await T.waitForSelector('text=בחר: נכון או לא נכון');
    await T.click('[data-act=lrevOk][data-id="0"]'); await T.fill('#lr-fb', 'הלולאה צריכה לרוץ עד n שקלטת, לא עד 10.'); await T.screenshot({ path: shots + 't-rev.png', fullPage: true });
    await T.click('[data-act=lrevSave]'); await T.waitForTimeout(1200);
    if (await T.locator('text=תשובות מקורסים שממתינות לך').count()) throw new Error('still pending');
  });
  await step('student sees the teacher verdict and correct solution; then correct on retry', async () => {
    await N.waitForTimeout(1500); await N.keyboard.press('Escape'); await N.goto(URL + '#l-' + lid); await N.waitForTimeout(500);
    await N.evaluate(([lid]) => { const b = document.createElement('button'); b.dataset.act = 'lessonQ'; b.dataset.id = lid; b.dataset.q = 2; document.body.append(b); b.click(); }, [lid]);
    await N.waitForSelector('text=המורה בדק: עוד לא'); const t = await N.textContent('#sbody'); if (!t.includes('הפתרון הנכון') || !t.includes('עד n')) throw new Error('student view ' + t.slice(0, 300));
    await N.screenshot({ path: shots + 'n-rev.png', fullPage: true });
    await N.fill('#lc-code', 'int n = int.Parse(Console.ReadLine());\nfor (int i = 1; i <= n; i++)\n    Console.WriteLine(i);'); await N.click('[data-act=lessonCodeSend]'); await N.waitForSelector('text=נשלח למורה.');
    await T.goto(URL + '#home'); await T.waitForSelector('[data-act=lrevOpen]', { timeout: 8000 }); await T.click('[data-act=lrevOpen]'); await T.click('[data-act=lrevOk][data-id="1"]'); await T.fill('#lr-fb', 'מצוין!'); await T.click('[data-act=lrevSave]'); await T.waitForTimeout(1500);
    await N.waitForSelector('text=המורה אישר: נכון', { timeout: 8000 }); await N.keyboard.press('Escape'); await N.goto(URL + '#home'); await N.goto(URL + '#l-' + lid); await N.waitForTimeout(800);
    await N.reload(); await N.waitForTimeout(2500); const r = await N.evaluate(([lid]) => 1, [lid]);
  });
  await step('teacher course page shows ✓ for question 3', async () => {
    await T.goto(URL + '#n-' + lid); await T.waitForTimeout(800); const t = await T.textContent('#app'); if (!t.includes('שאלה 3: ✓')) throw new Error(t.match(/שאלה 3:[^·]*/)?.[0]);
  });
  await step('equations on their own line (electricity page)', async () => {
    await N.goto(URL + '#home'); await N.click('a:has-text("חוק אוהם")'); await N.waitForTimeout(800);
    const n = await N.locator('.lesson .eq').count(); if (n < 2) throw new Error('eq ' + n);
    const w = await N.evaluate(() => [...document.querySelectorAll('.eq')].map(e => [e.scrollWidth, e.clientWidth, getComputedStyle(e).direction]).slice(0, 4)); console.log('   eqs', n, JSON.stringify(w));
    await N.screenshot({ path: shots + 'eq.png', fullPage: true });
  });
  console.log(errs.filter(e => !/favicon|ERR_|net::/.test(e)).join('\n') || 'ERRORS none');
  await b.close();
})();
