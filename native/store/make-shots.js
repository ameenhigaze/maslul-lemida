// צילומי מסך לחנויות: כיתת הדגמה באמולטור המקומי (לא בנתונים אמיתיים), בגדלים שכל חנות דורשת.
// הרצה: אמולטור Firebase (auth 9099, firestore 8080) ושרת על 5173 מתיקיית השורש, ואז: node native/store/make-shots.js
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const SIZES = { ios: { w: 430, h: 932 }, android: { w: 360, h: 720 } }; // ×3 = 1290×2796 (אייפון 6.7") ו-1080×2160 (אנדרואיד)
const which = process.argv[2] || 'ios', S = SIZES[which], out = path.join(__dirname, 'screenshots', which); fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const mk = async () => (await b.newContext({ viewport: { width: S.w, height: S.h }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, colorScheme: 'light' })).newPage();
  const T = await mk(), N = await mk();
  const shot = async (P, name) => { await P.waitForTimeout(700); await P.evaluate(() => document.querySelectorAll('#toast,.toast,.bdgtoast').forEach(e => { e.hidden = true; e.style.display = 'none'; })); await P.screenshot({ path: path.join(out, name + '.png') }); console.log(which, name); };
  const tag = Date.now().toString(36).slice(-4);
  // מורה, כיתה ושלושה תלמידים
  await T.goto(URL); await T.waitForSelector('a[href="#setup"], a[href="#tsignup"]', { timeout: 15000 });
  if (await T.$('text=פתיחת חשבון מורה')) { await T.click('text=פתיחת חשבון מורה'); await T.fill('#s-name', 'אמין המורה'); await T.fill('#s-user', 'teacher'); await T.fill('#s-pass', 'secret123'); await T.check('#s-ok'); await T.click('form button'); }
  else { await T.fill('#l-user', 'teacher'); await T.fill('#l-pass', 'secret123'); await T.click('form button'); }
  await T.waitForSelector('text=כיתה חדשה', { timeout: 15000 });
  await T.click('[data-act=classForm]'); await T.fill('#f-name', "י'1 תכנות"); await T.click('[data-act=saveClass]'); await T.waitForSelector('[data-act=seed]');
  await T.click('[data-act=tab][data-id=students]'); const code = (await T.textContent('.code-box b')).trim();
  const join = async (P, name, user) => { await P.goto(URL); await P.click('a[href="#signup"]'); await P.fill('#s-name', name); await P.fill('#s-user', user + tag); await P.fill('#s-pass', 'pass1234'); await P.check('#s-ok'); await P.fill('#s-code', code); await P.click('form button'); await P.waitForSelector('text=ממתין לאישור המורה', { timeout: 15000 }); };
  const X = await mk(), Y = await mk();
  await join(N, 'נועה לוי', 'noa'); await join(X, 'דניאל כהן', 'dan'); await join(Y, 'מאיה חדד', 'maya');
  for (let i = 0; i < 3; i++) { await T.waitForSelector('[data-act=approve]'); await T.click('[data-act=approve] >> nth=0'); await T.waitForTimeout(800); }
  await T.click('[data-act=tab][data-id=lessons]'); await T.click('[data-act=sendCourse][data-co=for]'); await T.click('[data-act=pickAll][data-id="1"]'); await T.click('[data-act=saveCourse]'); await T.waitForTimeout(1500);
  // תלמידים עונים
  for (const P of [N, X, Y]) { await P.goto(URL + '#home'); await P.waitForSelector('a.cont', { timeout: 15000 }); await P.click('a.cont'); await P.waitForSelector('.selfcheck .opt'); await P.click('.selfcheck .opt >> nth=1'); await P.waitForTimeout(800); }
  // 1. דף הבית של התלמיד
  await N.goto(URL + '#home'); await N.waitForSelector('a.cont'); await shot(N, '1-student-home');
  // 2. עמוד בקורס
  await N.click('a.cont'); await N.waitForSelector('.steps'); await shot(N, '2-lesson');
  // 3. הרצת C# בתוך האפליקציה
  const lid = (await N.evaluate(() => location.hash)).slice(3);
  await N.evaluate(([lid]) => { const b = document.createElement('button'); b.dataset.act = 'lessonQ'; b.dataset.id = lid; b.dataset.q = 2; document.body.append(b); b.click(); b.remove(); }, [lid]);
  await N.waitForSelector('#lc-code'); await N.fill('#lc-code', 'int n = int.Parse(Console.ReadLine());\nfor (int i = 1; i <= n; i++)\n    Console.WriteLine(i * i);');
  await N.click('[data-act=csRun][data-id=lc-code]'); await N.waitForSelector('#csi-lc-code', { state: 'visible' }); await N.fill('#csi-lc-code', '5'); await N.click('[data-act=csRun][data-id=lc-code]');
  await N.waitForSelector('#csr-lc-code .csout pre'); await N.locator('#lc-code').scrollIntoViewIfNeeded(); await N.evaluate(() => scrollBy(0, -80)); await shot(N, '3-run-csharp');
  await N.keyboard.press('Escape').catch(() => {});
  // 4. תרגול עם משוב
  await N.goto(URL + '#l-' + lid); await N.waitForSelector('.steps');
  await N.evaluate(() => { const id = location.hash.slice(3), b = document.createElement('button'); b.dataset.act = 'coursePage'; b.dataset.id = id; b.dataset.p = '6'; document.body.appendChild(b); b.click(); b.remove(); });
  await N.waitForSelector('.prq'); await shot(N, '4-practice');
  // 5. המורה: הכיתה
  await T.goto(URL + '#home'); await T.waitForSelector('text=כיתה חדשה'); await shot(T, '5-teacher-home');
  // 6. דוח חודשי
  await T.goto(URL + '#k-month'); await T.waitForSelector('.tbody .card'); await T.click('details.more summary').catch(() => {}); await shot(T, '6-monthly-report');
  await b.close();
})();
