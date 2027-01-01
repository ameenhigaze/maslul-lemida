// עבודה בלי אינטרנט: התלמיד פותח את האפליקציה בלי חיבור, רואה את הקורסים שלו, עונה ושולח.
// התשובה נשמרת בטלפון ונשלחת לבד כשהחיבור חוזר, והמורה מקבל אותה. יציאה מהחשבון מוחקת את העותק מהטלפון.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const out = path.join(__dirname, '..', 'out'); fs.mkdirSync(out, { recursive: true }); const shots = path.join(out, 'offline-work-');
(async () => {
  const b = await chromium.launch();
  const tctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }), nctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const T = await tctx.newPage(), N = await nctx.newPage();
  const errs = []; for (const [n, p] of [['T', T], ['N', N]]) { p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(n + ' ' + m.text().slice(0, 200)); }); }
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N]]) await p.screenshot({ path: shots + 'fail-' + k + '.png' }); console.log(errs.join('\n')); process.exit(1); } };
  const openQ = (P, lid, q) => P.evaluate(([lid, q]) => { const b = document.createElement('button'); b.dataset.act = 'lessonQ'; b.dataset.id = lid; b.dataset.q = q; document.body.append(b); b.click(); }, [lid, q]);
  const CODE = 'int n = int.Parse(Console.ReadLine());\nfor (int i = 1; i <= n; i++)\n    Console.WriteLine(i);';
  let lid;
  await step('setup: class, student, course sent; student opens it once online', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    await T.click('[data-act=tab][data-id=students]'); const code = (await T.textContent('.code-box b')).trim();
    await N.goto(URL); await N.click('a[href="#signup"]'); await N.fill('#s-name', 'נועה לוי'); await N.fill('#s-user', 'noa'); await N.fill('#s-pass', 'pass1234'); await N.check('#s-ok'); await N.fill('#s-code', code); await N.click('form button');
    await N.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 });
    await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve]'); await T.waitForTimeout(700);
    await T.click('[data-act=tab][data-id=lessons]'); await T.click('[data-act=sendCourse][data-co=for]'); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1500);
    await N.goto(URL + '#home'); await N.click('a:has-text("לולאת for") >> nth=0'); await N.waitForTimeout(1000); lid = (await N.evaluate(() => location.hash)).slice(3);
    await N.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated', null, { timeout: 15000 });
    await N.goto(URL + '#home'); await N.waitForTimeout(1500);
  });
  await step('no internet: the app opens with the student data and a clear banner', async () => {
    await nctx.setOffline(true); await N.reload(); await N.waitForSelector('text=לולאת for', { timeout: 20000 });
    await N.waitForSelector('#net.off', { timeout: 5000 }); const t = await N.textContent('#net'); if (!t.includes('אין אינטרנט')) throw new Error('banner ' + t);
    await N.screenshot({ path: shots + 'n-offline-home.png' });
  });
  await step('answer sent offline does not hang: saved on the phone', async () => {
    await N.goto(URL + '#l-' + lid); await N.waitForTimeout(800); await openQ(N, lid, 2); await N.waitForSelector('#lc-code');
    await N.fill('#lc-code', CODE); await N.click('[data-act=lessonCodeSend]');
    await N.waitForSelector('#toast:has-text("יישלח לבד כשיחזור האינטרנט")', { timeout: 5000 });
    const t = await N.textContent('#net'); if (!t.includes('שינוי')) throw new Error('pending not shown ' + t);
    // גם הרצת C# עובדת בלי אינטרנט
    await N.click('[data-act=csRun][data-id=lc-code]'); await N.fill('#csi-lc-code', '2'); await N.click('[data-act=csRun][data-id=lc-code]'); await N.waitForSelector('#csr-lc-code .csout pre', { timeout: 8000 });
    await N.screenshot({ path: shots + 'n-offline-sent.png' });
  });
  await step('still offline after closing and reopening the app: the answer is kept', async () => {
    await N.keyboard.press('Escape'); await N.reload(); await N.waitForSelector('text=לולאת for', { timeout: 20000 });
    await N.goto(URL + '#l-' + lid); await N.waitForTimeout(800); await openQ(N, lid, 2); await N.waitForSelector('#lc-code');
    const v = await N.inputValue('#lc-code'); if (!v.includes('int.Parse')) throw new Error('answer lost offline ' + JSON.stringify(v));
    await N.keyboard.press('Escape');
  });
  await step('back online: it is sent by itself, the student is told, the teacher gets it', async () => {
    await nctx.setOffline(false);
    await N.waitForSelector('#toast:has-text("כל מה שנשמר בלי אינטרנט נשלח")', { timeout: 30000 });
    await T.goto(URL + '#home'); await T.waitForSelector('[data-act=lrevOpen]', { timeout: 20000 });
    if (await N.locator('#net:not([hidden])').count()) throw new Error('banner still shown');
  });
  await step('logout removes the offline copy from the phone', async () => {
    const before = await N.evaluate(async () => (await indexedDB.databases()).map(d => d.name).filter(n => n.startsWith('firestore')));
    if (!before.length) throw new Error('no offline cache was used: ' + JSON.stringify(before));
    await N.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'logout'; document.body.append(b); b.click(); });
    await N.waitForSelector('#l-user', { timeout: 15000 }); await N.waitForTimeout(1000);
    const left = await N.evaluate(async () => { const out = []; for (const d of await indexedDB.databases()) if (d.name.startsWith('firestore') && d.name.endsWith('main')) { const db = await new Promise(r => { const q = indexedDB.open(d.name); q.onsuccess = () => r(q.result); q.onerror = () => r(null); }); if (!db) continue; const names = [...db.objectStoreNames]; if (names.includes('remoteDocumentsV14')) { const n = await new Promise(r => { const q = db.transaction('remoteDocumentsV14').objectStore('remoteDocumentsV14').count(); q.onsuccess = () => r(q.result); }); out.push(n); } db.close(); } return out; });
    if (left.some(n => n > 3)) throw new Error('cache not cleared: ' + JSON.stringify(left));
  });
  console.log('ERRORS ' + (errs.filter(e => !/favicon|ERR_|net::|400|offline|unavailable|Could not reach|WebChannel|Failed to fetch|network/i.test(e)).join('\n') || 'none'));
  await b.close();
})();
