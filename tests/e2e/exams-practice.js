const { chromium, devices } = require('playwright');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const shots = require('path').join(__dirname, '..', 'out', 'exams-practice-');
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
  // אם המסך התרענן בדיוק בזמן ההקלדה, הטקסט נכנס לתיבה הישנה. מקלידים שוב עד שהתיבה שעל המסך מחזיקה את התשובה.
  const fillAns = async (P, q, ans, act) => { if (q.k === 'ch') await P.click(`.prq .opt >> nth=${ans}`); else {
    for (let t = 0; t < 6; t++) { await P.fill('#prIn', String(ans)); await P.waitForTimeout(120); if (await P.inputValue('#prIn') === String(ans)) break; }
    if (act) await P.click(`.prq [data-act=${act}]`); } };
  await step('send "לולאת for" to both', async () => {
    await T.click('[data-act=tab][data-id=lessons]'); await T.click('[data-act=sendCourse][data-co=for]'); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(800);
  });
  const openPractice = async P => { await P.goto(URL + '#home'); await P.waitForSelector('a.cont', { timeout: 15000 }); await P.click('a.cont'); await P.waitForSelector('.steps');
    await P.evaluate(() => { const id = location.hash.slice(3), b = document.createElement('button'); b.dataset.act = 'coursePage'; b.dataset.id = id; b.dataset.p = '6'; document.body.appendChild(b); b.click(); });
    await P.waitForSelector('.prq'); };
  const vis = {};
  await step('practice with random numbers: right answers accepted, wrong one diagnosed', async () => {
    await openPractice(N);
    for (let i = 0; i < PR.for.length; i++) {
      if (i) { await N.click('[data-act=prNext]'); await N.waitForSelector(`.prdots span.cur >> text="${i + 1}"`); }
      const q = qOf(await N.getAttribute('.prq', 'data-q')); vis[i] = q.vi;
      if (q.c !== 'for' || q.i !== i) throw new Error('order ' + q.c + q.i);
      if (i === 1 && q.k === 'num' && q.miss.length) { await fillAns(N, q, q.miss[0][0], 'prAnswer'); await N.waitForSelector('.prq .res'); const t = await N.textContent('.prq .res');
        const want = q.miss[0][1].replace(/[`*]/g, '').slice(0, 25); if (!t.replace(/[`*]/g, '').includes(want)) throw new Error('miss why: ' + t + ' WANT ' + want);
        if (!t.includes(String(q.a).replace('-', '−'))) throw new Error('right answer not shown ' + q.a + ' in ' + t); await N.screenshot({ path: shots + 'a1-variant-wrong.png', fullPage: true }); continue; }
      await fillAns(N, q, q.a, q.k === 'ch' ? null : 'prAnswer'); await N.waitForSelector('.prq .res'); const t = await N.textContent('.prq .res'); if (!t.includes('נכון!')) throw new Error(`q${i} vi${q.vi}: ${t}`);
    }
    console.log('  noa variants', JSON.stringify(vis));
    if (!Object.values(vis).some(v => v > 0)) throw new Error('no variants used');
    await N.click('[data-act=prNext]'); await N.waitForSelector('text=סיימת את התרגול'); const sum = await N.textContent('.celebrate'); if (!sum.includes((PR.for.length - 1) + ' מתוך ' + PR.for.length)) throw new Error(sum);
    await N.click('[data-act=prRetry]'); const q = qOf(await N.getAttribute('.prq', 'data-q')); if (q.i !== 1) throw new Error('retry idx');
    console.log('  retry variant', vis[1], '->', q.vi); if (PR.for[1].vs && q.vi === vis[1]) throw new Error('same numbers on retry');
    await fillAns(N, q, q.a, 'prAnswer'); if (!(await N.textContent('.prq .res')).includes('נכון')) throw new Error('retry answer');
    await openPractice(D); const dq = await D.getAttribute('.prq', 'data-q'); console.log('  dan first q', dq, 'noa', vis[0]);
  });
  let examId;
  await step('teacher creates exam (for + e-ohm, 8 questions, 10 min)', async () => {
    await T.goto(URL + '#home'); await T.click('a.tile[href^="#c-"]'); await T.click('[data-act=tab][data-id=lessons]'); await T.waitForSelector('h2:has-text("מבחנים")');
    await T.click('[data-act=examForm]'); await T.check('input[name=xc][value=for]'); await T.check('input[name=xc][value=e-ohm]'); await T.selectOption('#x-n', '8'); await T.selectOption('#x-m', '10');
    await T.screenshot({ path: shots + 'b0-exam-form.png', fullPage: true });
    await T.click('[data-act=saveExam]'); await T.waitForFunction(() => location.hash.startsWith('#t-'), null, { timeout: 15000 }); await T.waitForSelector('text=הגישו'); examId = (await T.evaluate(() => location.hash)).slice(3);
  });
  let noaScore;
  await step('Noa takes the exam: timer, navigation, no feedback, submit, report', async () => {
    await N.goto(URL + '#home'); await N.waitForSelector('.examcard', { timeout: 15000 }); await N.screenshot({ path: shots + 'b1-student-home.png', fullPage: true });
    await N.click('.examcard a.row'); await N.waitForSelector('text=לפני שמתחילים'); await N.click('[data-act=exStart]'); await N.waitForSelector('#exTimer');
    const t0 = await N.textContent('#exTimer'); if (!/^(10:00|9:5\d)$/.test(t0)) throw new Error('timer ' + t0);
    const n = await N.$$eval('.prdots span', x => x.length); if (n !== 8) throw new Error('n ' + n);
    let got = 0, all = 0; const W = { 1: 3, 2: 4, 3: 5 }, cs = new Set();
    for (let k = 0; k < n; k++) {
      const q = qOf(await N.getAttribute('.prq', 'data-q')); cs.add(q.c); all += W[q.lvl];
      const wrong = k === 2; const ans = wrong ? (q.k === 'ch' ? (q.a + 1) % q.opts.length : q.k === 'num' ? q.a * 7 + 1 : 'xx') : q.a;
      await fillAns(N, q, ans, null); if (!wrong) got += W[q.lvl];
      if (await N.$('.prq .res')) throw new Error('feedback during exam');
      if (k === 0) await N.screenshot({ path: shots + 'b2-exam-q.png', fullPage: true });
      if (k < n - 1) { await N.click('.exnav [data-act=exGo]:has-text("הבאה")'); await N.waitForSelector(`.prdots span.cur >> text="${k + 2}"`); }
    }
    if (cs.size !== 2) throw new Error('topics ' + [...cs]);
    // back to q1 via dot: answer is kept
    await N.click('.prdots span >> nth=0'); await N.waitForSelector('.prdots span.cur >> text="1"'); const q1 = qOf(await N.getAttribute('.prq', 'data-q'));
    if (q1.k !== 'ch' && (await N.inputValue('#prIn')) !== String(q1.a)) throw new Error('answer not kept ' + await N.inputValue('#prIn'));
    noaScore = Math.round(got / all * 100);
    await N.click('[data-act=exAsk]'); await N.waitForSelector('#sheet:has-text("ענית על כל השאלות")'); await N.click('#sheet [data-act=exSubmit]');
    await N.waitForSelector('.exres'); const h = await N.textContent('.exres h2'); if (+h !== noaScore) throw new Error(`score ${h} expected ${noaScore}`);
    const page = await N.textContent('main'); if (!page.includes('לפי נושא') || !page.includes('השאלות והפתרונות')) throw new Error('report');
    await N.screenshot({ path: shots + 'b3-exam-report.png', fullPage: true });
    await N.click('details.exq >> nth=2'); await N.waitForTimeout(200); await N.screenshot({ path: shots + 'b4-exam-wrong-detail.png', fullPage: true });
    if (!(await N.textContent('details.exq >> nth=2')).includes('התיקון')) throw new Error('detail');
  });
  await step('Dan: time runs out, exam auto-submits', async () => {
    await D.goto(URL + '#t-' + examId); await D.waitForSelector('[data-act=exStart]', { timeout: 8000 }).catch(async () => { await D.reload(); await D.goto(URL + '#t-' + examId); }); await D.click('[data-act=exStart]'); await D.waitForSelector('#exTimer');
    const q = qOf(await D.getAttribute('.prq', 'data-q')); await fillAns(D, q, q.a, null); await D.click('.exnav [data-act=exGo]:has-text("הבאה")'); await D.waitForTimeout(500);
    await D.evaluate(() => localStorage.setItem('skewDays', '0.01')); await D.reload(); await D.waitForSelector('.exres', { timeout: 15000 });
    console.log('  dan score', await D.textContent('.exres h2')); await D.evaluate(() => localStorage.removeItem('skewDays'));
  });
  await step('teacher: results, per-topic, per-question, CSV exports', async () => {
    await T.goto(URL + '#t-' + examId); await T.waitForSelector('text=2/2'); const t = await T.textContent('main'); if (!t.includes('לפי נושא') || !t.includes('לפי שאלה') || !t.includes('התפלגות')) throw new Error(t.slice(0, 500));
    if (!(await T.textContent('header')).includes(String(noaScore))) throw new Error('noa score missing in header');
    await T.screenshot({ path: shots + 'b5-teacher-exam.png', fullPage: true });
    const [dl] = await Promise.all([T.waitForEvent('download'), T.click('[data-act=exportExam]')]); const f = await dl.path(); const csv = require('fs').readFileSync(f, 'utf8');
    console.log('  exam csv:\n' + csv.split('\n').map(x => '    ' + x).join('\n')); if (csv.charCodeAt(0) !== 0xfeff || !csv.includes('נועה לוי') || !csv.includes(String(noaScore))) throw new Error('csv');
    await T.click('nav.crumb a >> nth=1'); await T.click('[data-act=tab][data-id=students]');
    const [dl2] = await Promise.all([T.waitForEvent('download'), T.click('[data-act=exportGrades]')]); const csv2 = require('fs').readFileSync(await dl2.path(), 'utf8');
    console.log('  grades csv:\n' + csv2.split('\n').map(x => '    ' + x).join('\n')); if (!csv2.includes('מבחן: מבחן בסגנון בגרות') || !csv2.includes(String(noaScore))) throw new Error('csv2');
  });
  await step('teacher design C: home, goal, tabs', async () => {
    await T.goto(URL + '#home'); await T.waitForSelector('.tile'); await T.waitForSelector('#tnav a.on:has-text("ראשי")');
    await T.click('.acts [data-act=setGoal]'); await T.selectOption('#g-n', '30'); await T.click('[data-act=saveGoal]'); await T.waitForSelector('.goalc');
    const g = await T.textContent('.goalc'); console.log('  goal:', g.replace(/\s+/g, ' '));
    await T.setViewportSize({ width: 390, height: 844 }); await T.waitForTimeout(500); await T.screenshot({ path: shots + 'c1-home.png', fullPage: true });
    for (const [k, n] of [['k-cls', 'c2-classes'], ['k-lib', 'c3-library'], ['k-grades', 'c4-grades']]) { await T.click(`#tnav a[href="#${k}"]`); await T.waitForSelector(`#tnav a.on[href="#${k}"]`); await T.waitForTimeout(400); await T.screenshot({ path: shots + n + '.png', fullPage: true }); }
    await T.click('#tnav a[href="#k-cls"]'); await T.click('.tile'); await T.waitForSelector('.tabs'); await T.screenshot({ path: shots + 'c5-class.png', fullPage: true });
    if (await N.$('#tnav:not([hidden])')) throw new Error('student has teacher nav');
  });
  console.log('ERRORS:', errs.filter(e => !/favicon|ERR_TUNNEL|apis.google/.test(e)).join('\n') || 'none');
  await b.close();
})().catch(e => { console.log('ABORT', e.message.split('\n')[0]); process.exit(1); });
