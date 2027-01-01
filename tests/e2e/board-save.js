// שמירת הלוח המשותף: שמירה ידנית, עותק אוטומטי לפני ניקוי ובסיום שיחה, צפייה בלוחות השמורים (גם בלי לפתוח לוח חי), הורדה ומחיקה.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const out = path.join(__dirname, '..', 'out'); fs.mkdirSync(out, { recursive: true }); const shots = path.join(out, 'board-save-');
(async () => {
  const b = await chromium.launch();
  const mk = async () => (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, acceptDownloads: true })).newPage();
  const T = await mk(), N = await mk();
  const errs = []; for (const [n, p] of [['T', T], ['N', N]]) { p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(n + ' ' + m.text().slice(0, 200)); }); }
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N]]) await p.screenshot({ path: shots + 'fail-' + k + '.png' }); console.log(errs.join('\n')); process.exit(1); } };
  const draw = async (P, x0, y0) => { const r = await P.locator('#b-cv').boundingBox(); await P.mouse.move(r.x + x0, r.y + y0); await P.mouse.down(); for (let k = 1; k <= 20; k++) { await P.mouse.move(r.x + x0 + k * 8, r.y + y0 + k * 4); await P.waitForTimeout(10); } await P.mouse.up(); await P.waitForTimeout(600); };
  const savedCount = P => P.locator('.b-card').count();
  let sid;
  await step('setup: class and approved student', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    await T.click('[data-act=tab][data-id=students]'); const code = (await T.textContent('.code-box b')).trim();
    await N.goto(URL); await N.click('a[href="#signup"]'); await N.fill('#s-name', 'נועה לוי'); await N.fill('#s-user', 'noa'); await N.fill('#s-pass', 'pass1234'); await N.check('#s-ok'); await N.fill('#s-code', code); await N.click('form button');
    await N.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 });
    await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve]'); await T.waitForTimeout(1000);
    sid = await N.evaluate(async () => { const m = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/vendor/firebase.js'))); return m.getAuth().currentUser.uid; });
  });
  await step('both on the board; the student draws and saves it', async () => {
    await T.goto(URL + '#b-' + sid); await T.waitForSelector('#board #b-cv'); await N.goto(URL + '#b'); await N.waitForSelector('#board #b-cv'); await N.waitForTimeout(800);
    await N.click('[data-b=save]'); await N.waitForSelector('#toast:has-text("הלוח ריק")');
    await draw(N, 40, 60); await draw(T, 60, 200);
    await N.click('[data-b=save]'); await N.waitForSelector('#toast:has-text("הלוח נשמר")', { timeout: 8000 });
    await N.click('[data-b=saved]'); await N.waitForSelector('.b-panel .b-card'); if (await savedCount(N) !== 1) throw new Error('saved ' + await savedCount(N));
    const cap = await N.textContent('.b-card figcaption'); if (!cap.includes('אני שמרתי')) throw new Error('caption ' + cap);
    await T.click('[data-b=saved]'); await T.waitForSelector('.b-panel .b-card', { timeout: 8000 }); const capT = await T.textContent('.b-card figcaption'); if (!capT.includes('נועה')) throw new Error('teacher caption ' + capT);
    await N.screenshot({ path: shots + 'n-panel.png', fullPage: true });
  });
  await step('the saved image really contains the drawing', async () => {
    const ink = await N.evaluate(async () => { const img = document.querySelector('.b-card img'); await img.decode(); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 120) n++; return { n, w: c.width }; });
    if (ink.w !== 1000 || ink.n < 200) throw new Error('image ' + JSON.stringify(ink));
  });
  await step('clearing the board keeps an automatic copy; saving twice without changes is not duplicated', async () => {
    await draw(N, 80, 400);
    await T.click('[data-b=clear]'); await T.click('[data-b=clear]'); await T.waitForSelector('#toast:has-text("נשמר עותק של הלוח לפני הניקוי")', { timeout: 8000 });
    await N.waitForFunction(() => document.querySelectorAll('.b-card').length === 2, null, { timeout: 8000 });
    await T.click('[data-b=clear]'); await T.click('[data-b=clear]'); await T.waitForTimeout(1500); if (await savedCount(T) !== 2) throw new Error('empty board saved again');
  });
  await step('ending the conversation saves the board automatically', async () => {
    await draw(T, 50, 300); await T.click('[data-b=end]'); await T.click('[data-b=end]'); await T.waitForTimeout(1500);
    await N.waitForFunction(() => document.querySelectorAll('.b-card').length === 3, null, { timeout: 8000 });
    await N.click('[data-b=exit]'); await N.waitForTimeout(800);
  });
  await step('student home: "my boards" opens the gallery without opening a live board; view, download, delete', async () => {
    await N.goto(URL + '#home'); await N.waitForSelector('[data-act=boardsSaved]', { timeout: 10000 }); await N.click('[data-act=boardsSaved]'); await N.waitForSelector('#bsaved .b-card');
    if (await N.locator('#board').count()) throw new Error('live board was opened');
    await N.screenshot({ path: shots + 'n-gallery.png' });
    await N.click('#bsaved .b-open >> nth=0'); await N.waitForSelector('.b-view img'); await N.screenshot({ path: shots + 'n-view.png' });
    const [dl] = await Promise.all([N.waitForEvent('download', { timeout: 8000 }), N.click('.b-view [data-v=dl]')]); if (!/\.jpg$/.test(dl.suggestedFilename())) throw new Error('file ' + dl.suggestedFilename());
    await N.click('.b-view [data-v=del]'); await N.click('.b-view [data-v=del]'); await N.waitForFunction(() => document.querySelectorAll('#bsaved .b-card').length === 2, null, { timeout: 8000 });
    await N.click('#bsaved [data-x]'); if (await N.locator('#bsaved').count()) throw new Error('gallery not closed');
  });
  await step('teacher sees the saved boards from the student card, and the student is not called to a board', async () => {
    await T.goto(URL + '#s-' + sid); await T.waitForSelector('[data-act=boardsSaved]'); await T.click('[data-act=boardsSaved]'); await T.waitForSelector('#bsaved .b-card');
    await T.waitForFunction(() => document.querySelectorAll('#bsaved .b-card').length === 2, null, { timeout: 8000 }).catch(async () => { throw new Error('teacher count ' + await T.locator('#bsaved .b-card').count()); });
    await N.goto(URL + '#home'); await N.waitForTimeout(1500); if (await N.locator('.bnr').count()) throw new Error('student got a board invitation');
  });
  console.log('ERRORS ' + (errs.filter(e => !/favicon|ERR_|net::|400/.test(e)).join('\n') || 'none'));
  await b.close();
})();
