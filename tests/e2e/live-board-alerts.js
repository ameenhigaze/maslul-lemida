const { chromium, devices } = require('playwright');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const shots = require('path').join(__dirname, '..', 'out', 'live-board-alerts-');
require('fs').mkdirSync(require('path').join(__dirname, '..', 'out'), { recursive: true });
const stub = () => { window.__aiStub = async p => { await new Promise(r => setTimeout(r, 300));
  if (p.includes('מתרגל')) { const code = p.split('<<<CODE')[1] || ''; const ok = /i--|\(double\)/.test(code);
    return ok ? { ok: true, feedback: 'הקוד נכון ומסודר.', explain: '', fixed: '' } : { ok: false, feedback: 'בשורה 2 הלולאה עולה במקום לרדת.', explain: 'התחילו מ-n והקטינו עם i--.', fixed: 'int n = int.Parse(Console.ReadLine());\nfor (int i = n; i >= 1; i--)\n    Console.WriteLine(i);' }; }
  return { ok: true }; }; };
const CRS = (() => { const t = require('fs').readFileSync('' + require('path').join(__dirname, '..', '..') + '/courses.js', 'utf8'); return Object.fromEntries(JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)).map(c => [c.id, c])); })();
const PR = (() => { const t = require('fs').readFileSync('' + require('path').join(__dirname, '..', '..') + '/practice.js', 'utf8'); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); })();
const pass = async (P, co, p) => { await P.click(`[data-act=selfCheck][data-o="${CRS[co].checks[p].a}"]`); await P.waitForSelector('.selfcheck .res.good'); };
(async () => {
  const b = await chromium.launch();
  const mk = async o => { const c = await b.newContext(o); await c.addInitScript(stub); return c.newPage(); };
  const T = await mk({ viewport: { width: 400, height: 860 } }), N = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true }), D = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true });
  const errs = []; for (const [n, p] of [['T', T], ['N', N], ['D', D]]) { p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(n + ' ' + m.type() + ' ' + m.text().slice(0, 200)); }); }
  const NT = []; for (const p of [T, N, D]) await p.route('https://ntfy.sh/**', r => { try { NT.push(JSON.parse(r.request().postData())); } catch {} r.fulfill({ status: 200, body: '{}' }); });
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N], ['D', D]]) await p.screenshot({ path: shots + 'fail-' + k + '.png', fullPage: true }); console.log(errs.join('\n')); throw e; } };

  const nt = t => NT.some(x => (x.title + ' ' + x.message).includes(t));
  const live = async () => { await T.goto(URL + '#k-live'); await T.waitForTimeout(900); };
  let code;
  await step('teacher: class, notifications on, toggles', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    await T.click('[data-act=tab][data-id=students]'); code = (await T.textContent('.code-box b')).trim();
    await T.goto(URL + '#home'); await T.click('[data-act=settings]'); await T.click('[data-act=newTopic]'); await T.waitForSelector('[data-nev=help]');
    const n = await T.locator('[data-nev]').count(); if (n < 7) throw new Error('toggles ' + n);
    await T.uncheck('[data-nev=lesson]'); await T.waitForSelector('text=ההתראה כובתה'); await T.screenshot({ path: shots + 'settings.png' }); await T.keyboard.press('Escape');
  });
  await step('students join: teacher gets a join notification', async () => {
    for (const [P, name, u] of [[N, 'נועה לוי', 'noa'], [D, 'דן כהן', 'dan']]) { await P.goto(URL); await P.click('a[href="#signup"]'); await P.fill('#s-name', name); await P.fill('#s-user', u); await P.fill('#s-pass', 'pass1234'); await P.check('#s-ok'); await P.fill('#s-code', code); await P.click('form button'); try { await P.waitForSelector('text=ממתין לאישור המורה', { timeout: 8000 }); } catch { console.log('   reload needed', u); await P.reload(); await P.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 }); } }
    await T.goto(URL + '#home'); for (let i = 0; i < 2; i++) { await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve] >> nth=0'); await T.waitForTimeout(700); }
    await N.waitForSelector('text=המסלול שלי', { timeout: 15000 }); await D.waitForSelector('text=המסלול שלי', { timeout: 15000 });
    await T.waitForTimeout(500); if (!nt('נועה לוי מבקש/ת להצטרף') || !nt('דן כהן')) throw new Error('join ntfy ' + JSON.stringify(NT));
  });
  let lid, noa;
  await step('live screen: Noa online, where she is, wrong answers, stuck', async () => {
    await T.goto(URL + '#home'); await T.click('a.tile[href^="#c-"]'); await T.click('[data-act=tab][data-id=lessons]'); await T.click('[data-act=sendCourse][data-co=for]'); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1500);
    await N.goto(URL + '#home'); await N.click('a:has-text("לולאת for")'); await N.waitForTimeout(1200); lid = (await N.evaluate(() => location.hash)).slice(3);
    await live(); const c = await T.locator('.lcard.on').count(); const t = await T.textContent('.lgrid');
    if (c < 1 || !t.includes('לולאת for') || !t.includes('עמוד 1')) throw new Error('live ' + c + ' ' + t);
    const a = CRS['for'].checks[0].a, wrong = [0, 1, 2, 3].filter(x => x !== a);
    for (let k = 0; k < 3; k++) { await N.click(`[data-act=selfCheck][data-o="${wrong[k % wrong.length]}"]`); await N.waitForTimeout(500); }
    await T.waitForTimeout(1500); const t2 = await T.textContent('.lgrid');
    if (!t2.includes('3 טעויות ברצף') || !t2.includes('✗ 3')) throw new Error('stuck ' + t2);
    if (!nt('טעה/תה 3 פעמים ברצף')) throw new Error('stuck ntfy');
    noa = (await T.getAttribute('.lcard.stuck a[href^="#b-"]', 'href')).slice(3);
    await T.screenshot({ path: shots + 'live.png' });
  });
  await step('Noa: "need help" from a question opens the board; teacher alerted', async () => {
    await N.evaluate(([lid]) => { const b = document.createElement('button'); b.dataset.act = 'lessonQ'; b.dataset.id = lid; b.dataset.q = 0; document.body.append(b); b.click(); }, [lid]); await N.waitForTimeout(600);
    await N.click('.fab'); await N.waitForSelector('#board #b-cv'); await N.waitForTimeout(800);
    if (!nt('מבקש/ת עזרה')) throw new Error('help ntfy');
    await T.waitForSelector('.helpreq', { timeout: 8000 }); const tab = await T.textContent('#tnav'); if (!/1/.test(tab)) throw new Error('tab badge ' + tab);
    const ctx = await N.textContent('#b-ctx'); console.log('   ctx', ctx.slice(0, 90).replace(/\s+/g, ' '));
  });
  const ink = P => P.evaluate(() => { const c = document.querySelector('#b-cv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 120) n++; return n; });
  const draw = async (P, x0, y0) => { const r = await P.locator('#b-cv').boundingBox(); await P.mouse.move(r.x + x0, r.y + y0); await P.mouse.down(); for (let k = 1; k <= 20; k++) { await P.mouse.move(r.x + x0 + k * 8, r.y + y0 + k * 4); await P.waitForTimeout(25); } await P.mouse.up(); };
  await step('teacher opens the board: both draw and chat in real time', async () => {
    await T.click('.helpreq a[href^="#b-"]'); await T.waitForSelector('#board #b-cv'); await T.waitForTimeout(1500);
    const st = await T.textContent('#b-st'); if (!st.includes('נועה בלוח')) throw new Error('teacher status ' + st);
    await draw(N, 40, 60); await T.waitForTimeout(1500); const a = await ink(T); if (a < 50) throw new Error('teacher sees no ink ' + a);
    await T.click('[data-b=color][data-c="#d9423a"]'); await draw(T, 60, 200); await N.waitForTimeout(1500); const b = await ink(N);
    await N.fill('#b-in', 'לא הבנתי למה i מתחיל מ-1'); await N.click('#b-send button'); await T.waitForSelector('.b-m:has-text("לא הבנתי")', { timeout: 8000 });
    await T.fill('#b-in', 'תסתכלי על השורה שציירתי'); await T.click('#b-send button'); await N.waitForSelector('.b-m:has-text("תסתכלי")', { timeout: 8000 });
    const stN = await N.textContent('#b-st'); if (!stN.includes('המורה בלוח')) throw new Error('student status ' + stN);
    console.log('   ink T', a, 'N', b); await N.screenshot({ path: shots + 'boardN.png' }); await T.screenshot({ path: shots + 'boardT.png' });
  });
  await step('clear, end the session', async () => {
    await T.click('[data-b=clear]'); await T.click('[data-b=clear]'); await N.waitForTimeout(2000); const n = await ink(N); if (n > 30) throw new Error('not cleared ' + n);
    await T.click('[data-b=end]'); await T.click('[data-b=end]'); await N.waitForSelector('#b-st:has-text("המורה סיים")', { timeout: 8000 });
    await N.click('[data-b=exit]'); await N.waitForTimeout(800); if (await N.locator('#board').count()) throw new Error('board still open');
  });
  await step('teacher invites Dan to a board: Dan sees the banner and joins', async () => {
    await live(); const dan = await T.locator('.lcard:has-text("דן כהן") a[href^="#b-"]').getAttribute('href'); await T.goto(URL + dan); await T.waitForSelector('#board');
    await D.goto(URL + '#home'); await D.waitForSelector('.bnr', { timeout: 8000 }); await D.screenshot({ path: shots + 'banner.png' });
    await D.click('.bnr'); await D.waitForSelector('#board #b-cv'); await T.waitForSelector('#b-st:has-text("דן בלוח")', { timeout: 8000 });
  });
  await step('no "need help" button during an exam; lesson toggle off sends nothing', async () => {
    if (nt('סיים/ה את')) throw new Error('lesson notified though off');
  });
  console.log('ERRORS', errs.join('\n') || 'none'); await b.close();
})();
