const { chromium, devices } = require('playwright');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const shots = require('path').join(__dirname, '..', 'out', 'multi-teacher-');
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
  const T = await mk({ viewport: { width: 400, height: 860 } }), N = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true }), D = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true }), R = await mk({ viewport: { width: 400, height: 860 } }), Y = await mk({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true });
  const errs = []; for (const [n, p] of [['T', T], ['N', N], ['D', D], ['R', R], ['Y', Y]]) { p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(n + ' ' + m.type() + ' ' + m.text().slice(0, 200)); }); }
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N], ['D', D]]) await p.screenshot({ path: shots + 'fail-' + k + '.png', fullPage: true }); console.log(errs.join('\n')); throw e; } };
  await step('setup', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
    await T.click('[data-act=tab][data-id=students]'); const code = (await T.textContent('.code-box b')).trim();
    for (const [P, name, u] of [[N, 'נועה לוי', 'noa'], [D, 'דן כהן', 'dan']]) { await P.goto(URL); await P.click('a[href="#signup"]'); await P.fill('#s-name', name); await P.fill('#s-user', u); await P.fill('#s-pass', 'pass1234'); await P.check('#s-ok'); await P.fill('#s-code', code); await P.click('form button'); try { await P.waitForSelector('text=ממתין לאישור המורה', { timeout: 8000 }); } catch { console.log('   reload'); await P.reload(); await P.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 }); } }
    for (let i = 0; i < 2; i++) { await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve] >> nth=0'); await T.waitForTimeout(700); }
    await N.waitForSelector('text=המסלול שלי', { timeout: 15000 });
  });

  const qOf = dq => { const [c, i, vi] = dq.split(':'); const b = PR[c][+i], v = +vi ? b.vs[+vi - 1] : null; return { ...b, ...(v || {}), c, i: +i, vi: +vi }; };
  const fillAns = async (P, q, ans, act) => { if (q.k === 'ch') await P.click(`.prq .opt >> nth=${ans}`); else { await P.fill('#prIn', String(ans)); if (act) await P.click(`.prq [data-act=${act}]`); } };



  const fb = (P, fn, arg) => P.evaluate(async ([src, arg]) => { const m = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/vendor/firebase.js')) || '/vendor/firebase.js'); const db = m.getFirestore(); return eval(src)(m, db, arg); }, [fn.toString(), arg]);
  let adminCid, rCid;
  await step('admin sends a course to Noa', async () => {
    await T.goto(URL + '#home'); await T.click('a.tile[href^="#c-"]'); adminCid = (await T.evaluate(() => location.hash)).slice(3);
    await T.click('[data-act=tab][data-id=lessons]'); await T.click('[data-act=sendCourse][data-co=p-air]'); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1200);
  });
  await step('new teacher Rina signs up and waits', async () => {
    await R.goto(URL); await R.click('a[href="#tsignup"]'); await R.fill('#s-name', 'רינה מורה'); await R.fill('#s-user', 'rina'); await R.fill('#s-pass', 'rina1234'); await R.check('#s-ok'); await R.click('form button');
    await R.waitForSelector('text=הבקשה נשלחה', { timeout: 15000 }); await R.screenshot({ path: shots + 'd1-wait.png' });
  });
  await step('admin sees pending teacher and approves', async () => {
    await T.goto(URL + '#home'); await T.waitForSelector('a.tcard.hot', { timeout: 10000 }); await T.screenshot({ path: shots + 'd2-admin-home.png', fullPage: true });
    await T.click('a.tcard'); await T.waitForSelector('text=רינה מורה'); await T.screenshot({ path: shots + 'd3-teachers.png', fullPage: true });
    await T.click('[data-act=tApprove]'); await R.waitForSelector('text=כיתה חדשה', { timeout: 20000 });
  });
  await step('Rina sees nothing of the admin, opens her own class, student joins', async () => {
    const t = await R.textContent('#app'); if (t.includes("י'1") || t.includes('נועה')) throw new Error('leak in UI');
    await R.click('[data-act=classForm]'); await R.fill('#f-name', "ב'2"); await R.click('[data-act=saveClass]'); await R.waitForSelector('[data-act=seed]', { timeout: 15000 });
    rCid = (await R.evaluate(() => location.hash)).slice(3);
    await R.click('[data-act=tab][data-id=students]'); const code = (await R.textContent('.code-box b')).trim();
    await Y.goto(URL); await Y.click('a[href="#signup"]'); await Y.fill('#s-name', 'יוני'); await Y.fill('#s-user', 'yoni'); await Y.fill('#s-pass', 'pass1234'); await Y.check('#s-ok'); await Y.fill('#s-code', code); await Y.click('form button'); await Y.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 });
    await R.waitForSelector('[data-act=approve]', { timeout: 15000 }); await R.click('[data-act=approve]'); await Y.waitForSelector('text=המסלול שלי', { timeout: 15000 });
    await R.click('[data-act=tab][data-id=lessons]'); await R.click('[data-act=sendCourse][data-co=e-ohm]'); await R.click('[data-act=pickAll][data-id="1"]'); await R.click('[data-act=saveCourse]'); await R.waitForTimeout(1200);
    await Y.goto(URL + '#home'); await Y.waitForSelector('text=התנגדות וחוק אוהם', { timeout: 15000 });
    await R.click('[data-act=tab][data-id=stages]'); await R.click('[data-act=packForm]'); await R.check('input[name=pc][value=e-ohm]'); await R.click('[data-act=savePack]'); await R.waitForSelector('#sheet[hidden]', { state: 'attached', timeout: 20000 });
    await R.goto(URL + '#m-p-air'); await R.click('[data-act=matEdit][data-k=pr][data-i="0"]'); await R.fill('#m-q', 'שאלה של רינה'); await R.click('[data-act=matSave]'); await R.waitForSelector('#sheet[hidden]', { state: 'attached', timeout: 15000 });
  });
  await step('admin does not see Rina data; Rina edit did not change admin material', async () => {
    await T.goto(URL + '#home'); await T.waitForTimeout(1500); const t = await T.textContent('#app'); if (t.includes("ב'2")) throw new Error('admin sees rina class');
    await T.goto(URL + '#m-p-air'); await T.waitForTimeout(800); if ((await T.textContent('#app')).includes('שאלה של רינה')) throw new Error('override leak');
    await T.goto(URL + '#k-cls'); await T.waitForTimeout(500); const c = await T.textContent('#app'); if (c.includes('יוני')) throw new Error('admin sees yoni');
  });
  await step('rules block Rina from admin data', async () => {
    const r = await fb(R, (m, db, cid) => Promise.all([
      m.getDocs(m.query(m.collection(db, 'users'), m.where('classId', '==', cid))).then(x => 'users:' + x.size).catch(e => 'users:denied'),
      m.getDocs(m.query(m.collection(db, 'lessons'), m.where('classId', '==', cid))).then(x => 'lessons:' + x.size).catch(e => 'lessons:denied'),
      m.getDocs(m.collection(db, 'keys')).then(x => 'keys:' + x.size).catch(e => 'keys:denied'),
      m.getDocs(m.query(m.collection(db, 'subs'), m.where('classId', '==', cid))).then(x => 'subs:' + x.size).catch(e => 'subs:denied'),
      m.updateDoc(m.doc(db, 'classes', cid), { name: 'hack' }).then(() => 'class:written').catch(e => 'class:denied'),
      m.getDocs(m.collection(db, 'teachers')).then(x => 'teachers:' + x.size).catch(e => 'teachers:denied'),
    ]), adminCid);
    console.log('  ', r.join(' ')); if (r.some(x => !x.endsWith('denied'))) throw new Error('rules leak');
    const own = await fb(R, (m, db, cid) => m.getDocs(m.query(m.collection(db, 'users'), m.where('owner', '==', m.getAuth().currentUser.uid))).then(x => x.size), rCid); if (own !== 1) throw new Error('own users ' + own);
  });
  await step('a student cannot make himself a teacher', async () => {
    const r = await fb(Y, (m, db) => m.updateDoc(m.doc(db, 'teachers', m.getAuth().currentUser.uid), { status: 'approved' }).then(() => 'w').catch(() => 'denied').then(a => m.setDoc(m.doc(db, 'teachers', m.getAuth().currentUser.uid), { name: 'x', username: 'y', status: 'approved', at: 1 }).then(() => a + ' created').catch(() => a + ' denied')));
    console.log('  ', r); if (r !== 'denied denied') throw new Error('self approve');
  });
  await step('admin blocks Rina', async () => {
    await T.goto(URL + '#k-teachers'); T.once('dialog', d => d.accept()); await T.click('[data-act=tRemove]'); await R.waitForSelector('text=לא אישר', { timeout: 20000 });
  });
  await step('old data without owner is migrated to admin', async () => {
    const r = await fb(T, async (m, db) => { const s = await m.getDocs(m.collection(db, 'classes')); return s.docs.filter(d => !d.data().owner).length; }); if (r) throw new Error('unowned ' + r);
  });
  console.log('ERRORS', errs.filter(e => !/favicon|DevTools|ERR_TUNNEL|permission|Missing or insufficient/.test(e)).join('\n') || 'none'); await b.close();
})();
