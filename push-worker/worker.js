// שרת קטן לשליחת התראות Push (Cloudflare Worker, במסלול החינמי).
// האפליקציה שולחת: POST / עם Authorization: Bearer <Firebase ID token> וגוף { to: [uid...], title, body, url }.
// השרת בודק מי השולח, שהוא מורשה לשלוח לכל נמען (מורה לתלמידים שלו, תלמיד למורה שלו, המנהל לכולם),
// קורא את כתובות ה-Push של הנמענים (push/{uid}) ושולח דרך Firebase Cloud Messaging.
// סודות (Settings ← Variables ב-Cloudflare): SERVICE_ACCOUNT = קובץ ה-JSON של חשבון השירות מ-Firebase.
// משתנים רגילים: PROJECT_ID (maslul-1b3c9), ALLOW_ORIGINS (כתובות מותרות, מופרדות בפסיק).

const MAX_TO = 60, MAX_TEXT = 300;
let cachedAccess = null, cachedKeys = null;

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOW_ORIGINS || 'https://ameenhigaze.github.io,https://localhost,capacitor://localhost,maslul://localhost').split(',').map(s => s.trim());
    const cors = { 'Access-Control-Allow-Origin': allowed.includes(origin) || env.EMULATOR ? origin || '*' : allowed[0], 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' };
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method === 'GET') return json({ ok: true, service: 'maslul push' });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    try {
      const uid = await verifyIdToken((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), env);
      const b = await req.json().catch(() => ({}));
      const to = [...new Set(Array.isArray(b.to) ? b.to.filter(x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(x)) : [])].slice(0, MAX_TO);
      const title = String(b.title || '').slice(0, 100), body = String(b.body || '').slice(0, MAX_TEXT), url = String(b.url || '').slice(0, 200);
      if (!to.length || !title) return json({ error: 'bad request' }, 400);
      const fs = firestore(env), ctx = await senderCtx(fs, uid);
      let sent = 0, denied = 0, none = 0;
      for (const t of to) {
        if (!(await mayNotify(fs, ctx, t))) { denied++; continue; }
        const d = await fs.get('push/' + t), toks = d?.tokens || {};
        if (d?.off || !Object.keys(toks).length) { none++; continue; }
        const dead = [];
        for (const [k, v] of Object.entries(toks)) {
          const r = await sendFcm(env, v.t, { title, body, url });
          if (r === 'ok') sent++; else if (r === 'dead') dead.push(k);
        }
        if (dead.length) await fs.removeTokens('push/' + t, dead);
      }
      return json({ ok: true, sent, denied, none });
    } catch (e) {
      const code = e.status || 500;
      return json({ error: code === 401 ? 'unauthorized' : 'server', detail: env.EMULATOR ? String(e.message || e) : undefined }, code);
    }
  }
};

/* ---------- הרשאות ---------- */
async function senderCtx(fs, uid) {
  const admin = (await fs.get('config/teacher'))?.uid || null;
  const user = await fs.get('users/' + uid), teacherDoc = await fs.get('teachers/' + uid);
  const cls = user?.classId ? await fs.get('classes/' + user.classId) : null;
  return { uid, admin, isAdmin: admin === uid, isTeacher: admin === uid || teacherDoc?.status === 'approved', isTeacherApplicant: !!teacherDoc, myTeacher: cls ? cls.owner || admin : null };
}
async function mayNotify(fs, c, target) {
  if (target === c.uid || c.isAdmin) return true;
  if (target === c.admin && (c.isTeacher || c.isTeacherApplicant)) return true; // מורים (גם מורה חדש שממתין) למנהל
  if (c.myTeacher && target === c.myTeacher) return true; // תלמיד למורה שלו
  if (c.isTeacher) { // מורה לתלמידים בכיתות שלו
    const u = await fs.get('users/' + target); if (!u?.classId) return false;
    const cls = await fs.get('classes/' + u.classId); return !!cls && (cls.owner || c.admin) === c.uid;
  }
  return false;
}

/* ---------- אימות המשתמש (Firebase ID token) ---------- */
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const unauthorized = m => Object.assign(new Error(m), { status: 401 });
async function verifyIdToken(tok, env) {
  const parts = tok.split('.'); if (parts.length !== 3) throw unauthorized('token');
  let head, p; try { head = JSON.parse(new TextDecoder().decode(b64u(parts[0]))); p = JSON.parse(new TextDecoder().decode(b64u(parts[1]))); } catch { throw unauthorized('malformed'); }
  const pid = env.PROJECT_ID, now = Date.now() / 1000;
  if (env.EMULATOR) { if (!p.user_id && !p.sub) throw unauthorized('emu token'); return p.user_id || p.sub; } // אמולטור מקומי לבדיקות: טוקן לא חתום
  if (head.alg !== 'RS256' || p.aud !== pid || p.iss !== 'https://securetoken.google.com/' + pid || !p.sub || p.exp < now || p.iat > now + 300) throw unauthorized('claims');
  if (!cachedKeys || cachedKeys.exp < Date.now()) {
    const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
    const m = /max-age=(\d+)/.exec(r.headers.get('Cache-Control') || ''); cachedKeys = { keys: (await r.json()).keys, exp: Date.now() + (m ? +m[1] : 3600) * 1000 };
  }
  const jwk = cachedKeys.keys.find(k => k.kid === head.kid); if (!jwk) throw unauthorized('kid');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) throw unauthorized('signature');
  return p.sub;
}

/* ---------- גישה של השרת ל-Google (חשבון שירות) ---------- */
const b64uEnc = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function accessToken(env) {
  if (env.EMULATOR) return 'owner';
  if (cachedAccess && cachedAccess.exp > Date.now() + 60000) return cachedAccess.t;
  const sa = JSON.parse(env.SERVICE_ACCOUNT), now = Math.floor(Date.now() / 1000);
  const enc = o => b64uEnc(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ alg: 'RS256', typ: 'JWT' }) + '.' + enc({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const pem = sa.private_key.replace(/-----[^-]+-----|\s/g, ''), der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + unsigned + '.' + b64uEnc(sig) });
  const j = await r.json(); if (!j.access_token) throw new Error('google auth failed');
  cachedAccess = { t: j.access_token, exp: Date.now() + j.expires_in * 1000 }; return j.access_token;
}

/* ---------- Firestore דרך REST ---------- */
function firestore(env) {
  const base = (env.FIRESTORE_URL || 'https://firestore.googleapis.com') + `/v1/projects/${env.PROJECT_ID}/databases/(default)/documents/`;
  const val = v => v == null ? null : 'stringValue' in v ? v.stringValue : 'booleanValue' in v ? v.booleanValue : 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? v.doubleValue
    : 'mapValue' in v ? obj(v.mapValue.fields || {}) : 'arrayValue' in v ? (v.arrayValue.values || []).map(val) : null;
  const obj = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, val(v)]));
  const h = async () => ({ Authorization: 'Bearer ' + await accessToken(env), 'Content-Type': 'application/json' });
  return {
    async get(path) { const r = await fetch(base + path, { headers: await h() }); if (r.status === 404) return null; if (!r.ok) throw new Error('firestore ' + r.status); return obj((await r.json()).fields || {}); },
    async removeTokens(path, keys) { // מוחקים רק את השדות של הכתובות שפג תוקפן
      const q = keys.map(k => 'updateMask.fieldPaths=' + encodeURIComponent('tokens.`' + k + '`')).join('&');
      await fetch(base + path + '?' + q, { method: 'PATCH', headers: await h(), body: JSON.stringify({ fields: {} }) });
    }
  };
}

/* ---------- שליחה דרך FCM ---------- */
async function sendFcm(env, token, { title, body, url }) {
  const msg = { message: { token, notification: { title, body }, data: { url, title, body },
    android: { priority: 'high' },
    apns: { payload: { aps: { sound: 'default' } } },
    webpush: { fcm_options: url ? { link: 'https://ameenhigaze.github.io/maslul-lemida/' + url } : undefined } } };
  const r = await fetch(env.FCM_URL || `https://fcm.googleapis.com/v1/projects/${env.PROJECT_ID}/messages:send`, { method: 'POST', headers: { Authorization: 'Bearer ' + await accessToken(env), 'Content-Type': 'application/json' }, body: JSON.stringify(msg) });
  if (r.ok) return 'ok';
  const t = await r.text(); return r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(t) ? 'dead' : 'fail';
}
