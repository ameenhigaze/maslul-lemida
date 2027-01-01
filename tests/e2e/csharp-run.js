// הרצת C# בתוך האפליקציה: התלמיד מריץ את הקוד שלו (עם קלט), רואה שגיאה בעברית עם מספר שורה, והמורה מריץ את הקוד של התלמיד בבדיקה.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const out = path.join(__dirname, '..', 'out'); fs.mkdirSync(out, { recursive: true }); const shots = path.join(out, 'csharp-run-');
(async () => {
  const b = await chromium.launch();
  const mk = async () => (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  const T = await mk(), N = await mk();
  const errs = []; for (const [n, p] of [['T', T], ['N', N]]) { p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(n + ' ' + m.text().slice(0, 200)); }); }
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N]]) await p.screenshot({ path: shots + 'fail-' + k + '.png', fullPage: true }); console.log(errs.join('\n')); process.exit(1); } };
  const openQ = (P, lid, q) => P.evaluate(([lid, q]) => { const b = document.createElement('button'); b.dataset.act = 'lessonQ'; b.dataset.id = lid; b.dataset.q = q; document.body.append(b); b.click(); }, [lid, q]);
  const GOOD = 'int n = int.Parse(Console.ReadLine());\nfor (int i = 1; i <= n; i++)\n    Console.WriteLine(i);';
  let lid;
  await step('setup: class, student, course "for" sent', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    await T.click('[data-act=tab][data-id=students]'); const code = (await T.textContent('.code-box b')).trim();
    await N.goto(URL); await N.click('a[href="#signup"]'); await N.fill('#s-name', 'נועה לוי'); await N.fill('#s-user', 'noa'); await N.fill('#s-pass', 'pass1234'); await N.check('#s-ok'); await N.fill('#s-code', code); await N.click('form button');
    await N.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 });
    await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve]'); await T.waitForTimeout(700);
    await T.click('[data-act=tab][data-id=lessons]'); await T.click('[data-act=sendCourse][data-co=for]'); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1500);
  });
  await step('student runs code with input and sees the output', async () => {
    await N.goto(URL + '#home'); await N.click('a:has-text("לולאת for") >> nth=0'); await N.waitForTimeout(1000); lid = (await N.evaluate(() => location.hash)).slice(3);
    await openQ(N, lid, 2); await N.waitForSelector('#lc-code'); await N.fill('#lc-code', GOOD);
    await N.click('[data-act=csRun][data-id=lc-code]'); await N.waitForSelector('#csi-lc-code', { state: 'visible' }); // התוכנית קוראת קלט: נפתחת תיבת קלט
    await N.fill('#csi-lc-code', '4'); await N.click('[data-act=csRun][data-id=lc-code]');
    await N.waitForSelector('#csr-lc-code .csout pre'); const o = await N.textContent('#csr-lc-code .csout pre'); if (o.trim() !== '1\n2\n3\n4') throw new Error('output ' + JSON.stringify(o));
    await N.locator('#csr-lc-code').scrollIntoViewIfNeeded(); await N.screenshot({ path: shots + 'n-output.png' });
  });
  await step('a mistake shows a Hebrew error with the line number; the code is not lost', async () => {
    await N.fill('#lc-code', 'int n = 3\nfor (int i = 1; i <= n; i++)\n    Console.WriteLine(i);'); await N.click('[data-act=csRun][data-id=lc-code]');
    await N.waitForSelector('#csr-lc-code .res.wrong'); const t = await N.textContent('#csr-lc-code .res.wrong'); if (!t.includes('חסר ;') || !t.includes('שורה 1')) throw new Error('error ' + t);
    await N.screenshot({ path: shots + 'n-error.png', fullPage: true });
    await N.fill('#lc-code', 'int[] a = new int[3];\nfor (int i = 0; i <= 3; i++)\n    a[i] = i;'); await N.click('[data-act=csRun][data-id=lc-code]');
    await N.waitForSelector('#csr-lc-code .res.wrong'); const t2 = await N.textContent('#csr-lc-code .res.wrong'); if (!t2.includes('בזמן הריצה') || !t2.includes('שורה 3') || !t2.includes('IndexOutOfRange')) throw new Error('runtime ' + t2);
    await N.fill('#lc-code', GOOD); await N.click('[data-act=lessonCodeSend]'); await N.waitForSelector('text=נשלח למורה.');
  });
  await step('teacher runs the student code inside the review', async () => {
    await T.goto(URL + '#home'); await T.waitForSelector('[data-act=lrevOpen]', { timeout: 15000 }); await T.click('[data-act=lrevOpen]'); await T.waitForSelector('#lr-ans');
    await T.click('[data-act=csRun][data-id=lr-ans]'); await T.fill('#csi-lr-ans', '2'); await T.click('[data-act=csRun][data-id=lr-ans]');
    await T.waitForSelector('#csr-lr-ans .csout pre'); const o = await T.textContent('#csr-lr-ans .csout pre'); if (o.trim() !== '1\n2') throw new Error('teacher output ' + JSON.stringify(o));
    await T.screenshot({ path: shots + 't-review.png', fullPage: true });
  });
  await step('the runner works offline (cached by the service worker)', async () => {
    const ok = await N.evaluate(async () => { const r = await caches.keys(); for (const k of r) { const c = await caches.open(k); const m = (await c.keys()).find(q => q.url.includes('csharp.js')); if (m) return true; } return false; });
    if (!ok) throw new Error('csharp.js not in cache');
  });
  console.log('ERRORS ' + (errs.filter(e => !/favicon|ERR_|net::|400/.test(e)).join('\n') || 'none'));
  await b.close();
})();
