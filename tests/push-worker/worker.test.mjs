// בדיקות לשרת ההתראות בלי האמולטור: אימות חתימה אמיתית של ID token (RS256), דחיית טוקן מזויף/פג תוקף,
// והתחברות של חשבון השירות ל-Google (JWT חתום). ה-fetch החיצוני מדומה, המפתחות נוצרים כאן.
import { webcrypto as crypto } from 'node:crypto';
const worker = (await import(new URL('../../push-worker/worker.js', import.meta.url))).default;
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const b64u = b => Buffer.from(b).toString('base64url');
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
const sign = async (head, body, key = kp.privateKey) => { const u = b64u(JSON.stringify(head)) + '.' + b64u(JSON.stringify(body)); return u + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(u))); };
const pkcs8 = Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64');
const SA = JSON.stringify({ client_email: 'push@demo.iam.gserviceaccount.com', private_key: `-----BEGIN PRIVATE KEY-----\n${pkcs8.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n` });
const PID = 'demo-proj', now = Math.floor(Date.now() / 1000);
const docs = { 'config/teacher': { uid: { stringValue: 'T1' } }, 'users/S1': { classId: { stringValue: 'C1' }, status: { stringValue: 'approved' } }, 'classes/C1': { owner: { stringValue: 'T1' } },
  'push/S1': { tokens: { mapValue: { fields: { ka: { mapValue: { fields: { t: { stringValue: 'tok-S1' } } } } } } } } };
const calls = { oauth: 0, fcm: [], assertionOk: false };
globalThis.fetch = async (url, o = {}) => { url = String(url);
  if (url.includes('securetoken@system')) return new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'Cache-Control': 'max-age=3600' } });
  if (url === 'https://oauth2.googleapis.com/token') { calls.oauth++; const a = new URLSearchParams(o.body).get('assertion').split('.');
    calls.assertionOk = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', kp.publicKey, Buffer.from(a[2], 'base64url'), new TextEncoder().encode(a[0] + '.' + a[1]))
      && JSON.parse(Buffer.from(a[1], 'base64url')).iss === 'push@demo.iam.gserviceaccount.com';
    return new Response(JSON.stringify({ access_token: 'AT', expires_in: 3600 })); }
  if (url.includes('firestore.googleapis.com')) { const path = url.split('/documents/')[1].split('?')[0]; if (o.headers?.Authorization !== 'Bearer AT') return new Response('', { status: 403 });
    return docs[path] ? new Response(JSON.stringify({ fields: docs[path] })) : new Response('{}', { status: 404 }); }
  if (url.includes('fcm.googleapis.com')) { calls.fcm.push(JSON.parse(o.body).message); return new Response('{}'); }
  throw new Error('unexpected fetch ' + url); };
const env = { PROJECT_ID: PID, SERVICE_ACCOUNT: SA };
const call = async (tok, body) => { const r = await worker.fetch(new Request('https://w.example/', { method: 'POST', headers: { Origin: 'https://ameenhigaze.github.io', Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), env); return [r.status, await r.json(), r.headers.get('Access-Control-Allow-Origin')]; };
const claims = (sub, extra = {}) => ({ iss: 'https://securetoken.google.com/' + PID, aud: PID, sub, user_id: sub, iat: now - 10, exp: now + 3000, ...extra });

let [st, j, cors] = await call(await sign({ alg: 'RS256', kid: 'k1' }, claims('T1')), { to: ['S1'], title: 'שלום', body: 'בדיקה', url: '#home' });
ok(st === 200 && j.sent === 1, 'teacher → own student: signed token accepted, sent ' + JSON.stringify(j));
ok(calls.assertionOk && calls.oauth === 1, 'service-account JWT is signed correctly and exchanged for an access token');
ok(calls.fcm[0]?.token === 'tok-S1' && calls.fcm[0].notification.title === 'שלום', 'FCM message goes to the student token');
ok(cors === 'https://ameenhigaze.github.io', 'CORS allows the app site');
[st] = await call(await sign({ alg: 'RS256', kid: 'k1' }, claims('T1', { aud: 'other-project' })), { to: ['S1'], title: 'x' }); ok(st === 401, 'token for another project → 401');
[st] = await call(await sign({ alg: 'RS256', kid: 'k1' }, claims('T1', { exp: now - 5 })), { to: ['S1'], title: 'x' }); ok(st === 401, 'expired token → 401');
const other = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign']);
[st] = await call(await sign({ alg: 'RS256', kid: 'k1' }, claims('T1'), other.privateKey), { to: ['S1'], title: 'x' }); ok(st === 401, 'forged signature → 401');
const unsignedTok = b64u(JSON.stringify({ alg: 'none' })) + '.' + b64u(JSON.stringify(claims('T1'))) + '.';
[st] = await call(unsignedTok, { to: ['S1'], title: 'x' }); ok(st === 401, 'unsigned (emulator-style) token refused in production → 401');
[st] = await call('a.b.c', { to: ['S1'], title: 'x' }); ok(st === 401, 'garbage token → 401');
[st, j] = await call(await sign({ alg: 'RS256', kid: 'k1' }, claims('X9')), { to: ['S1'], title: 'x' }); ok(st === 200 && j.denied === 1 && j.sent === 0, 'stranger → student is denied ' + JSON.stringify(j));
[st, j] = await call(await sign({ alg: 'RS256', kid: 'k1' }, claims('S1')), { to: ['T1'], title: 'עזרה' }); ok(st === 200 && j.denied === 0, 'student → own teacher allowed ' + JSON.stringify(j));
ok(calls.oauth === 1, 'access token is cached between requests');
// הגדרות האפליקציה: בלי messagingSenderId, ‏getToken נכשל (messaging/missing-app-config-values)
{ const cfg = await import(new URL('../../firebase-config.js', import.meta.url)); const c = cfg.firebaseConfig, pc = cfg.pushConfig;
  if (pc?.url) ok(c.messagingSenderId && c.appId?.split(':')[1] === c.messagingSenderId && c.apiKey && c.projectId && pc.vapidKey, 'firebase-config has everything push needs (messagingSenderId matches appId)'); }
console.log(fail ? `push worker: ${fail} failed` : 'push worker: all passed'); process.exit(fail ? 1 : 0);
