const { chromium, devices } = require('playwright');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const shots = require('path').join(__dirname, '..', 'out', 'cs-figures-iphone-');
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
  const T = await mk({ viewport: { width: 400, height: 860 } }), N = await mk({ ...devices['iPhone 13'] }), D = await mk({ ...devices['iPhone 13'] });
  const errs = []; for (const [n, p] of [['T', T], ['N', N], ['D', D]]) { p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(n + ' ' + m.type() + ' ' + m.text().slice(0, 200)); }); }
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N], ['D', D]]) await p.screenshot({ path: shots + 'fail-' + k + '.png', fullPage: true }); console.log(errs.join('\n')); throw e; } };
  await step('setup', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    await T.click('[data-act=tab][data-id=students]'); const code = (await T.textContent('.code-box b')).trim();
    for (const [P, name, u] of [[N, 'נועה לוי', 'noa'], [D, 'דן כהן', 'dan']]) { await P.goto(URL); await P.click('a[href="#signup"]'); await P.fill('#s-name', name); await P.fill('#s-user', u); await P.fill('#s-pass', 'pass1234'); await P.check('#s-ok'); await P.fill('#s-code', code); await P.click('form button'); await P.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 }); }
    for (let i = 0; i < 2; i++) { await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve] >> nth=0'); await T.waitForTimeout(700); }
    await N.waitForSelector('text=המסלול שלי', { timeout: 15000 });
  });

  const qOf = dq => { const [c, i, vi] = dq.split(':'); const b = PR[c][+i], v = +vi ? b.vs[+vi - 1] : null; return { ...b, ...(v || {}), c, i: +i, vi: +vi }; };
  const fillAns = async (P, q, ans, act) => { if (q.k === 'ch') await P.click(`.prq .opt >> nth=${ans}`); else { await P.fill('#prIn', String(ans)); if (act) await P.click(`.prq [data-act=${act}]`); } };



  const cls = async () => { await T.goto(URL + '#home'); await T.click('a.tile[href^="#c-"]'); };
  const edit = async (k, i, fn) => { await T.click(`[data-act=matEdit][data-k=${k}][data-i="${i}"]`); await fn(); await T.click('[data-act=matSave]'); await T.waitForSelector('#sheet[hidden]', { state: 'attached', timeout: 20000 }); await T.waitForTimeout(500); };
  const page = async (lid, p) => { await N.evaluate(([lid, p]) => { const b = document.createElement('button'); b.dataset.act = 'coursePage'; b.dataset.id = lid; b.dataset.p = p; document.body.append(b); b.click(); }, [lid, String(p)]); await N.waitForTimeout(400); };
  const openQ = async (lid, i) => { await N.evaluate(([lid, i]) => { const b = document.createElement('button'); b.dataset.act = 'lessonQ'; b.dataset.id = lid; b.dataset.q = i; document.body.append(b); b.click(); }, [lid, String(i)]); await N.waitForTimeout(500); };
  const sheetFig = () => N.evaluate(() => document.querySelector('.sheet .qfig, dialog .qfig, .qfig')?.textContent.replace(/\s+/g, ' ') || '');
  let lid;
  await step('C# lessons show drawings; array question draws the array', async () => {
    await cls(); await T.click('[data-act=tab][data-id=lessons]'); await T.click('[data-act=sendCourse][data-co=arr]'); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1500);
    await N.goto(URL + '#home'); await N.click('a:has-text("מערכים")'); await N.waitForTimeout(1200); lid = (await N.evaluate(() => location.hash)).slice(3);
    const all = []; for (let p = 0; p < 5; p++) { await page(lid, p); all.push(...await N.evaluate(() => [...document.querySelectorAll('.cfig svg')].map(s => s.textContent.replace(/\s+/g, ' ')))); }
    console.log('   pages figs', all.length); if (all.length < 5 || !all.some(t => t.includes('grades'))) throw new Error('pages ' + JSON.stringify(all));
    await page(lid, 0); await N.evaluate(() => document.querySelector('.cfig')?.scrollIntoView({ block: 'center' })); await N.screenshot({ path: shots + 'arr.png' });
    await openQ(lid, 1); const f = await sheetFig(); console.log('   q1', f); if (!f.includes('3') || !f.includes('אינדקס')) throw new Error('q1 arr'); await N.screenshot({ path: shots + 'q1.png' }); await N.keyboard.press('Escape');
    await T.goto(URL + '#m-arr'); await T.waitForTimeout(800); const n = await T.locator('.qfig svg').count(); console.log('   material qfigs', n); if (n < 6) throw new Error('material ' + n);
    await T.goto(URL + '#m-if'); await T.waitForTimeout(800); await T.evaluate(() => [...document.querySelectorAll('.cfig')][1]?.scrollIntoView({ block: 'center' })); await T.screenshot({ path: shots + 'if.png' });
  });
  console.log('ERRORS', errs.join('\n') || 'none'); await b.close();
})();
