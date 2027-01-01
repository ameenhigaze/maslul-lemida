// נגישות: בדיקת axe-core (כללי WCAG 2.1 AA) על המסכים העיקריים, של מורה ושל תלמיד, בבהיר ובכהה.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const out = path.join(__dirname, '..', 'out'); fs.mkdirSync(out, { recursive: true }); const shots = path.join(out, 'accessibility-');
const AUDIT = !!process.env.A11Y_AUDIT; // מצב סקירה: מדפיס הכול ולא נכשל
(async () => {
  const b = await chromium.launch();
  const mk = async scheme => (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: scheme })).newPage();
  const T = await mk('light'), N = await mk('dark');
  const errs = []; for (const [n, p] of [['T', T], ['N', N]]) p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message));
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N]]) await p.screenshot({ path: shots + 'fail-' + k + '.png', fullPage: true }); console.log(errs.join('\n')); process.exit(1); } };
  const bad = [];
  const scan = async (P, name) => {
    await P.waitForTimeout(400);
    if (!(await P.evaluate(() => !!window.axe))) await P.addScriptTag({ content: AXE });
    const r = await P.evaluate(async () => { const x = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
      return x.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, nodes: v.nodes.slice(0, 4).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\n').slice(1, 2).join('').slice(0, 140)) })); });
    // אלמנט שאפשר ללחוץ עליו אבל אי אפשר להגיע אליו במקלדת
    const kb = await P.evaluate(() => [...document.querySelectorAll('[data-act]')].filter(e => e.offsetParent && !e.matches('button,a[href],input,select,textarea,label,summary,[tabindex]') && !e.closest('.opt,canvas')).map(e => e.tagName + '.' + e.className + '[' + e.dataset.act + ']').slice(0, 5));
    if (kb.length) r.push({ id: 'keyboard-unreachable', impact: 'serious', help: 'clickable but not reachable with the keyboard', n: kb.length, nodes: kb });
    if (AUDIT) console.log('  scan', name, r.length);
    for (const v of r) { bad.push([name, v]); if (AUDIT || ['serious', 'critical'].includes(v.impact)) console.log(`  [${name}] ${v.impact} ${v.id} ×${v.n}: ${v.help}\n     ${v.nodes.join('\n     ')}`); }
  };
  let sid, cid;
  await step('login and signup screens', async () => {
    await T.goto(URL); await T.waitForSelector('#app form'); await scan(T, 'login');
    await T.click('text=פתיחת חשבון מורה'); await T.waitForSelector('#s-name'); await scan(T, 'setup');
  });
  await step('teacher screens', async () => {
    await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await scan(T, 't-home');
    await T.click('[data-act=classForm]'); await T.waitForSelector('#f-name'); await scan(T, 't-class-form'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    cid = (await T.evaluate(() => location.hash)).slice(3); await scan(T, 't-class'); await T.screenshot({ path: shots + 't-class.png' });
    await T.click('[data-act=tab][data-id=students]'); const code = (await T.textContent('.code-box b')).trim();
    await N.goto(URL); await N.click('a[href="#signup"]'); await N.waitForSelector('#s-code'); await scan(N, 'n-signup');
    await N.fill('#s-name', 'נועה לוי'); await N.fill('#s-user', 'noa'); await N.fill('#s-pass', 'pass1234'); await N.check('#s-ok'); await N.fill('#s-code', code); await N.click('form button');
    await N.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 }); await scan(N, 'n-waiting');
    await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve]'); await T.waitForTimeout(700);
    await T.click('[data-act=tab][data-id=lessons]'); await scan(T, 't-lessons'); await T.click('[data-act=sendCourse][data-co=for]'); await T.waitForSelector('[data-act=saveCourse]'); await scan(T, 't-send-sheet');
    await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1200);
    for (const h of ['k-cls', 'k-grades', 'k-lib', 'k-live', 'k-week', 'k-month']) { await T.goto(URL + '#' + h); await T.waitForSelector('#app .card, #app .tbody'); await scan(T, 't-' + h); }
    await T.click('#tnav a >> nth=0').catch(() => {}); await T.click('[data-act=settings]'); await T.waitForSelector('#sheet:not([hidden])'); await scan(T, 't-settings'); await T.keyboard.press('Escape');
  });
  await step('student screens (dark)', async () => {
    sid = await N.evaluate(async () => { const m = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/vendor/firebase.js'))); return m.getAuth().currentUser.uid; });
    await N.goto(URL + '#home'); await N.waitForSelector('a.cont', { timeout: 15000 }); await scan(N, 'n-home'); await N.screenshot({ path: shots + 'n-home.png' });
    await N.click('a.cont'); await N.waitForSelector('.steps'); await scan(N, 'n-lesson');
    await N.evaluate(() => { const id = location.hash.slice(3), b = document.createElement('button'); b.dataset.act = 'coursePage'; b.dataset.id = id; b.dataset.p = '6'; document.body.appendChild(b); b.click(); b.remove(); });
    await N.waitForSelector('.prq'); await scan(N, 'n-practice');
    await N.goto(URL + '#m-0'); await N.waitForSelector('.mrep'); await scan(N, 'n-month');
    await N.goto(URL + '#home'); await N.waitForSelector('a.cont'); await N.click('[data-act=account]'); await N.waitForSelector('#sheet:not([hidden])'); await scan(N, 'n-account');
  });
  await step('teacher: student card and monthly report', async () => {
    await T.goto(URL + '#s-' + sid); await T.waitForSelector('#app .card'); await scan(T, 't-student');
    await T.goto(URL + `#k-mrep-${sid}-0`); await T.waitForSelector('.mrep'); await scan(T, 't-mrep');
  });
  if (AUDIT) { console.log('axe: ' + bad.length); }
  await step('keyboard: the main actions can be reached and used with Tab and Enter', async () => {
    await T.goto(URL + '#home'); await T.waitForSelector('text=כיתה חדשה');
    let found = false; for (let i = 0; i < 40 && !found; i++) { await T.keyboard.press('Tab'); found = await T.evaluate(() => document.activeElement?.dataset?.act === 'classForm'); }
    if (!found) throw new Error('"כיתה חדשה" not reachable with Tab');
    const ring = await T.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 || s.boxShadow !== 'none'; });
    if (!ring) throw new Error('no visible focus ring');
    await T.keyboard.press('Enter'); await T.waitForSelector('#f-name'); const f = await T.evaluate(() => document.activeElement?.id); if (f !== 'f-name') throw new Error('focus not moved into the form: ' + f);
    await T.keyboard.press('Escape'); await T.waitForFunction(() => document.getElementById('sheet').hidden);
    const back = await T.evaluate(() => document.activeElement?.dataset?.act); if (back !== 'classForm') throw new Error('focus not returned after closing: ' + back);
    // Tab נשאר בתוך חלון פתוח
    await T.keyboard.press('Enter'); await T.waitForSelector('#f-name'); for (let i = 0; i < 15; i++) await T.keyboard.press('Tab');
    if (!(await T.evaluate(() => document.getElementById('sheet').contains(document.activeElement)))) throw new Error('Tab left the open window');
    await T.keyboard.press('Escape');
    // מעבר עמוד: הפוקוס עובר לכותרת, כדי שקורא המסך יקריא את שם העמוד
    await T.goto(URL + '#k-grades'); await T.waitForSelector('#head h1'); await T.evaluate(() => { location.hash = '#k-lib'; }); await T.waitForTimeout(300);
    const h = await T.evaluate(() => document.activeElement?.tagName); if (h !== 'H1') throw new Error('focus after navigation: ' + h);
  });
  const serious = bad.filter(([, v]) => ['serious', 'critical'].includes(v.impact));
  console.log(`axe: ${bad.length} findings, ${serious.length} serious/critical`);
  console.log('ERRORS ' + (errs.join('\n') || 'none'));
  await b.close();
  if (serious.length && !AUDIT) { console.log('FAIL accessibility violations'); process.exit(1); }
})();
