// התראות Push: התלמיד והמורה מפעילים התראות, הכתובת נשמרת, והשרת (push-worker) שולח לנמען הנכון בלבד.
// השרת רץ כאן מקומית מול האמולטור, ו-FCM מוחלף בשרת מדומה שרושם מה נשלח.
const { chromium } = require('playwright');
const http = require('http'), path = require('path'), fs = require('fs');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const out = path.join(__dirname, '..', 'out'); fs.mkdirSync(out, { recursive: true }); const shots = path.join(out, 'push-notifications-');
const sent = []; // מה שהגיע ל-FCM המדומה
(async () => {
  const worker = (await import(path.join(__dirname, '..', '..', 'push-worker', 'worker.js'))).default;
  const env = { EMULATOR: '1', PROJECT_ID: 'demo-maslul', FIRESTORE_URL: 'http://127.0.0.1:8080', FCM_URL: 'http://127.0.0.1:8788/send' };
  const srv = http.createServer(async (req, res) => { const chunks = []; for await (const c of req) chunks.push(c);
    const r = await worker.fetch(new Request('http://127.0.0.1:8787' + req.url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : Buffer.concat(chunks) }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); }).listen(8787);
  const fcm = http.createServer(async (req, res) => { let b = ''; for await (const c of req) b += c; const m = JSON.parse(b).message;
    if (m.token.startsWith('dead-')) { res.writeHead(404); return res.end('{"error":{"status":"NOT_FOUND","details":[{"errorCode":"UNREGISTERED"}]}}'); }
    sent.push(m); res.writeHead(200); res.end('{}'); }).listen(8788);
  const b = await chromium.launch();
  const mk = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 } }); await c.addInitScript(() => localStorage.setItem('pushUrl', 'http://127.0.0.1:8787/')); return c.newPage(); };
  const T = await mk(), N = await mk(), D = await mk();
  const errs = []; for (const [n, p] of [['T', T], ['N', N], ['D', D]]) p.on('pageerror', e => errs.push(n + ' pageerror ' + e.message));
  const done = code => { srv.close(); fcm.close(); b.close(); process.exit(code); };
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); for (const [k, p] of [['T', T], ['N', N]]) await p.screenshot({ path: shots + 'fail-' + k + '.png', fullPage: true }).catch(() => {}); console.log('sent:', JSON.stringify(sent.map(m => [m.token.slice(0, 16), m.notification.title]))); console.log(errs.join('\n')); done(1); } };
  const waitSent = async (pred, what) => { for (let i = 0; i < 40; i++) { const m = sent.find(pred); if (m) return m; await new Promise(r => setTimeout(r, 250)); } throw new Error('not sent: ' + what); };
  const uidOf = P => P.evaluate(async () => { const m = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/vendor/firebase.js'))); return m.getAuth().currentUser.uid; });
  let tUid, nUid, dUid, code, cid;
  const ann = async t => { await T.goto(URL + '#c-' + cid); await T.waitForSelector('[data-act=annForm]'); await T.click('[data-act=annForm]'); await T.waitForSelector('#an-t'); await T.fill('#an-t', t); await T.click('[data-act=annSave]'); await T.waitForSelector('#sheet', { state: 'hidden' }); };
  await step('setup: teacher, class, two students', async () => {
    await T.goto(URL); await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button');
    await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]'); cid = (await T.evaluate(() => location.hash)).slice(3);
    await T.click('[data-act=tab][data-id=students]'); code = (await T.textContent('.code-box b')).trim();
    for (const [P, nm, u] of [[N, 'נועה לוי', 'noa'], [D, 'דן כהן', 'dan']]) { await P.goto(URL); await P.click('a[href="#signup"]'); await P.fill('#s-name', nm); await P.fill('#s-user', u); await P.fill('#s-pass', 'pass1234'); await P.check('#s-ok'); await P.fill('#s-code', code); await P.click('form button'); await P.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 }); }
    for (let i = 0; i < 2; i++) { await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve] >> nth=0'); await T.waitForTimeout(800); }
    tUid = await uidOf(T); nUid = await uidOf(N); dUid = await uidOf(D);
  });
  await step('student: the home screen offers notifications; turning them on saves this phone', async () => {
    await N.goto(URL + '#home'); await N.waitForSelector('#pushcard [data-act=pushOn]', { timeout: 15000 }); await N.screenshot({ path: shots + 'n-ask.png' });
    await N.click('#pushcard [data-act=pushOn]'); await N.waitForSelector('text=ההתראות הופעלו');
    if (await N.$('#pushcard')) throw new Error('card still shown after enabling');
    await D.goto(URL + '#home'); await D.waitForSelector('#pushcard [data-act=pushLater]'); await D.click('[data-act=pushLater]'); await D.reload(); await D.waitForSelector('a.cont, .sec', { timeout: 15000 }); await D.waitForTimeout(500);
    if (await D.$('#pushcard')) throw new Error('"later" did not hide the card');
  });
  await step('teacher: turns on notifications in settings, and a test notification reaches this phone', async () => {
    await T.goto(URL + '#home'); await T.waitForSelector('text=כיתה חדשה'); await T.click('[data-act=settings]'); await T.waitForSelector('#sbody [data-act=pushOn]');
    await T.click('#sbody [data-act=pushOn]'); await T.waitForSelector('#sbody #pushcard .pill.ok'); await T.screenshot({ path: shots + 't-settings.png' });
    await T.click('#sbody [data-act=pushTest]'); const m = await waitSent(m => m.token.startsWith('emu-' + tUid) && m.notification.title.includes('ניסיון'), 'test');
    if (!m.webpush?.fcm_options?.link?.endsWith('#home')) throw new Error('link ' + JSON.stringify(m.webpush));
    await T.keyboard.press('Escape');
  });
  await step('teacher → students: an announcement reaches the student who turned notifications on', async () => {
    await ann('מחר בודקים את התרגיל על לולאות');
    const m = await waitSent(m => m.token.startsWith('emu-' + nUid) && m.notification.title.includes('הודעה מהמורה'), 'announcement');
    if (!m.notification.body.includes('לולאות')) throw new Error('body ' + m.notification.body);
  });
  await step('teacher → students: a new course reaches the student', async () => {
    await T.goto(URL + '#c-' + cid); await T.click('[data-act=tab][data-id=lessons]'); await T.click('[data-act=sendCourse][data-co=for]'); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]');
    await waitSent(m => m.token.startsWith('emu-' + nUid) && m.notification.title.includes('קורס חדש'), 'course');
  });
  await step('student → teacher: "need help" reaches the teacher', async () => {
    await N.goto(URL + '#home'); await N.waitForSelector('a.cont', { timeout: 15000 });
    await N.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'needHelp'; document.body.append(b); b.click(); b.remove(); });
    const m = await waitSent(m => m.token.startsWith('emu-' + tUid) && m.notification.title.includes('עזרה'), 'help');
    if (!m.notification.title.includes('נועה')) throw new Error('title ' + m.notification.title);
  });
  await step('the server refuses: no sign-in, and a student sending to another student', async () => {
    const r0 = await fetch('http://127.0.0.1:8787/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: [tUid], title: 'x' }) }); if (r0.status !== 401) throw new Error('no token → ' + r0.status);
    // דן מפעיל התראות, ונועה מנסה לשלוח לו
    await D.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'account'; document.body.append(b); b.click(); b.remove(); }); await D.waitForSelector('#sbody [data-act=pushOn]'); await D.click('#sbody [data-act=pushOn]'); await D.waitForSelector('#sbody .pill.ok');
    const r = await N.evaluate(async to => { const m = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/vendor/firebase.js'))); const t = await m.getAuth().currentUser.getIdToken();
      return (await fetch('http://127.0.0.1:8787/', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ to: [to], title: 'ספאם' }) })).json(); }, dUid);
    if (r.denied !== 1 || r.sent !== 0) throw new Error('peer push not denied: ' + JSON.stringify(r));
    if (sent.some(m => m.notification.title === 'ספאם')) throw new Error('spam delivered');
  });
  await step('a phone address that stopped working is removed', async () => {
    await N.evaluate(async uid => { const m = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/vendor/firebase.js'))); const db = m.getFirestore(); const ref = m.doc(db, 'push', uid); const d = (await m.getDoc(ref)).data();
      d.tokens.kdead = { t: 'dead-token', p: 'web', at: Date.now() }; await m.setDoc(ref, d); }, nUid);
    await ann('עוד הודעה');
    await waitSent(m => m.token.startsWith('emu-' + nUid) && m.notification.body === 'עוד הודעה', 'second announcement');
    let left; for (let i = 0; i < 20; i++) { left = await N.evaluate(async uid => { const m = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/vendor/firebase.js'))); return Object.keys((await m.getDoc(m.doc(m.getFirestore(), 'push', uid))).data().tokens); }, nUid); if (!left.includes('kdead')) break; await new Promise(r => setTimeout(r, 250)); }
    if (left.includes('kdead') || left.length !== 1) throw new Error('tokens ' + left);
  });
  await step('student turns notifications off: nothing more is sent to this phone', async () => {
    await N.goto(URL + '#home'); await N.waitForSelector('a.cont', { timeout: 15000 });
    await N.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'account'; document.body.append(b); b.click(); b.remove(); }); await N.waitForSelector('#sbody [data-act=pushOff]');
    await N.click('#sbody [data-act=pushOff]'); await N.waitForSelector('#sbody [data-act=pushOn]'); const before = sent.length;
    await ann('הודעה שלישית'); await new Promise(r => setTimeout(r, 2500));
    if (sent.slice(before).some(m => m.token.startsWith('emu-' + nUid))) throw new Error('sent after turning off');
  });
  console.log('ERRORS ' + (errs.join('\n') || 'none'));
  done(0);
})().catch(e => { console.log('ABORT', e.message.split('\n')[0]); process.exit(1); });
