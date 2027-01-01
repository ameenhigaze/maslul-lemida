// האפליקציה נשמרת בטלפון: אחרי ביקור אחד היא נפתחת גם בלי אינטרנט, וגרסה חדשה מחליפה את הישנה.
const { chromium } = require('playwright');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), P = await ctx.newPage();
  const errs = []; P.on('pageerror', e => errs.push('pageerror ' + e.message));
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); console.log(errs.join('\n')); process.exit(1); } };
  await step('first visit installs the offline copy', async () => {
    await P.goto(URL); await P.waitForSelector('#app form, #app .card', { timeout: 15000 });
    await P.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated', null, { timeout: 15000 });
    const n = await P.evaluate(async () => { const ks = await caches.keys(); const c = await caches.open(ks.find(k => k.startsWith('maslul-'))); return (await c.keys()).length; });
    if (n < 15) throw new Error('cached ' + n);
  });
  await step('opens with no internet', async () => {
    await ctx.setOffline(true); await P.reload(); await P.waitForSelector('#head h1', { timeout: 15000 });
    const t = await P.textContent('body'); if (!t.includes('מסלול')) throw new Error('blank offline page');
    await ctx.setOffline(false);
  });
  console.log('ERRORS ' + (errs.filter(e => !/Failed to fetch|network|offline|unavailable/i.test(e)).join('\n') || 'none'));
  await b.close();
})();
