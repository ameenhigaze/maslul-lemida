// מצב כהה: לפי הגדרת הטלפון כברירת מחדל, בחירה ידנית שנשמרת, וניגודיות טקסט מספקת.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const URL = (process.env.APP_URL || 'http://127.0.0.1:5173/') + '?emu';
const out = path.join(__dirname, '..', 'out'); fs.mkdirSync(out, { recursive: true }); const shots = path.join(out, 'dark-mode-');
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' }), P = await ctx.newPage();
  const errs = []; P.on('pageerror', e => errs.push('pageerror ' + e.message));
  const step = async (n, f) => { try { await f(); console.log('OK', n); } catch (e) { console.log('FAIL', n, e.message.split('\n')[0]); await P.screenshot({ path: shots + 'fail.png' }); console.log(errs.join('\n')); process.exit(1); } };
  const theme = () => P.evaluate(() => document.documentElement.dataset.theme);
  // ניגודיות בין צבע הטקסט לרקע של אלמנט (WCAG)
  const contrast = sel => P.evaluate(sel => { const el = document.querySelector(sel); const cs = getComputedStyle(el); let bg = null;
    for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) { bg = c; break; } }
    const rgb = s => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number), L = ([r, g, b2]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b2); };
    const a = L(rgb(cs.color)), c2 = L(rgb(bg || 'rgb(255,255,255)')); return (Math.max(a, c2) + .05) / (Math.min(a, c2) + .05); }, sel);
  await step('follows the phone: dark phone shows the dark look, with readable text', async () => {
    await P.goto(URL); await P.waitForSelector('#app form'); if (await theme() !== 'dark') throw new Error('theme ' + await theme());
    const bg = await P.evaluate(() => getComputedStyle(document.body).backgroundColor); if (bg !== 'rgb(12, 22, 34)') throw new Error('bg ' + bg);
    for (const sel of ['#app label', '#app .card', '#app .link']) { if (!(await P.$(sel))) continue; const c = await contrast(sel); if (c < 4.5) throw new Error(`contrast ${sel} ${c.toFixed(2)}`); }
    const meta = await P.getAttribute('meta[name=theme-color]', 'content'); if (meta !== '#0c1622') throw new Error('meta ' + meta);
    await P.screenshot({ path: shots + 'login.png' });
    // גם לפני הכניסה אפשר לבחור
    await P.click('#app [data-act=setTheme][data-id=light]'); if (await theme() !== 'light') throw new Error('login light');
    await P.click('#app [data-act=setTheme][data-id=auto]'); if (await theme() !== 'dark') throw new Error('login auto');
  });
  await step('choosing light is kept after reopening, and "automatic" follows the phone again', async () => {
    await P.click('text=פתיחת חשבון מורה'); await P.fill('#s-name', 'אמין המורה'); await P.fill('#s-user', 'teacher'); await P.fill('#s-pass', 'secret123'); await P.check('#s-ok'); await P.click('form button');
    await P.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); await P.click('[data-act=settings]'); await P.waitForSelector('[data-act=setTheme]');
    if (!(await P.getAttribute('[data-act=setTheme][data-id=auto]', 'aria-pressed') === 'true')) throw new Error('auto not default');
    await P.click('[data-act=setTheme][data-id=light]'); if (await theme() !== 'light') throw new Error('light not applied');
    await P.reload(); await P.waitForSelector('text=כיתה חדשה', { timeout: 15000 }); if (await theme() !== 'light') throw new Error('light not kept');
    await P.click('[data-act=settings]'); await P.click('[data-act=setTheme][data-id=auto]'); if (await theme() !== 'dark') throw new Error('auto not dark');
    await P.emulateMedia({ colorScheme: 'light' }); await P.waitForTimeout(200); if (await theme() !== 'light') throw new Error('did not follow phone change');
    await P.emulateMedia({ colorScheme: 'dark' });
  });
  await step('account sheet does not pop up the keyboard on the password field', async () => {
    await P.keyboard.press('Escape'); await P.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'account'; document.body.append(b); b.click(); }); await P.waitForSelector('#sbody [data-act=setTheme]');
    const f = await P.evaluate(() => document.activeElement?.type); if (f === 'password') throw new Error('password focused');
    await P.screenshot({ path: shots + 'account.png' });
  });
  console.log('ERRORS ' + (errs.join('\n') || 'none'));
  await b.close();
})();
