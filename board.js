// לוח משותף ושיחה בין מורה לתלמיד.
// המסמך sessions/{uid של התלמיד}: מצב השיחה. בתוכו strokes (קווים שצוירו) ו-msgs (הודעות).
// הלוח נפתח מעל הדף (לא בתוך #app), כדי שרענון של האפליקציה לא ימחק את מה שמצויר.
import { collection, doc, setDoc, updateDoc, deleteDoc, onSnapshot, writeBatch, getDocs } from './vendor/firebase.js?h=2641440ffe';

const W = 1000, H = 1300, FLUSH = 250, HERE = 70000;
const COLORS = [['#1d2b3a', 'שחור'], ['#0a63d8', 'כחול'], ['#d9423a', 'אדום'], ['#16946a', 'ירוק']];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ago = t => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? 'עכשיו' : s < 3600 ? `לפני ${Math.round(s / 60)} דק'` : new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }); };

let cur = null;
const when = t => new Date(t).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

// ---- לוחות שמורים: תמונה של הלוח נשמרת ב-sessions/{sid}/saved, ואפשר לראות, להוריד ולמחוק ----
function drawAll(strokes, scale = 1) {
  const c = document.createElement('canvas'); c.width = Math.round(W * scale); c.height = Math.round(H * scale); const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.lineCap = x.lineJoin = 'round';
  for (const s of [...strokes].sort((a, b) => (a.at || 0) - (b.at || 0) || (a.n || 0) - (b.n || 0))) { const p = s.pts; if (!p || p.length < 2) continue;
    x.strokeStyle = s.c; x.lineWidth = s.w * scale; x.beginPath(); x.moveTo(p[0] * scale, p[1] * scale); if (p.length === 2) x.lineTo(p[0] * scale + .01, p[1] * scale); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i] * scale, p[i + 1] * scale); x.stroke(); }
  return c;
}
// JPEG קטן מספיק למסמך אחד (עד ~400KB)
function boardImage(strokes) { for (const [sc, q] of [[1, .72], [1, .5], [.75, .5], [.5, .45]]) { const u = drawAll(strokes, sc).toDataURL('image/jpeg', q); if (u.length < 400000) return u; } return null; }
async function downloadImg(url, name) {
  try { const blob = await (await fetch(url)).blob(), file = new File([blob], name, { type: blob.type });
    if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) { await navigator.share({ files: [file], title: name }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  } catch (err) { if (err?.name !== 'AbortError') console.warn('download', err); }
}
const fileName = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `board-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.jpg`; };
// רשימת הלוחות השמורים בתוך מכל (box). o: { db, sid, me, toast, other }
function savedGallery(box, o) {
  const col = collection(doc(o.db, 'sessions', o.sid), 'saved'); let rows = [];
  const draw = () => { box.innerHTML = rows.length ? `<div class="b-grid">${rows.map(r => `<figure class="b-card"><button class="b-open" data-s="view" data-id="${esc(r.id)}" aria-label="פתיחת הלוח מ-${esc(when(r.at))}"><img src="${r.img}" alt="לוח שמור מ-${esc(when(r.at))}" loading="lazy"></button><figcaption><b>${esc(r.title || 'לוח')}</b><small>${esc(when(r.at))} · ${r.by === o.me ? 'אני שמרתי' : esc(r.name || o.other || '')}</small></figcaption></figure>`).join('')}</div>${rows.length > 30 ? '<p class="mute">יש הרבה לוחות שמורים. כדאי למחוק ישנים שלא צריך.</p>' : ''}`
      : '<p class="mute" style="text-align:center;padding:20px 0">עוד אין לוחות שמורים. בלוח המשותף לוחצים 💾 שמירה, והלוח נשמר כאן.</p>'; };
  const off = onSnapshot(col, snap => { rows = snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => b.at - a.at); draw(); }, err => { console.warn('saved', err); box.innerHTML = '<p class="mute">אין הרשאה ללוחות השמורים. המורה צריך לעדכן את חוקי האבטחה.</p>'; });
  box.addEventListener('click', async e => { const b = e.target.closest('[data-s]'); if (!b) return; const r = rows.find(x => x.id === b.dataset.id);
    if (b.dataset.s === 'view' && r) { const v = document.createElement('div'); v.className = 'b-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'לוח שמור');
      v.innerHTML = `<header class="b-head"><button class="b-x" data-v="x" aria-label="חזרה">→</button><div class="grow"><b>${esc(r.title || 'לוח')}</b><small>${esc(when(r.at))}</small></div><button class="btn ghost sm" data-v="dl">⬇️ הורדה</button><button class="btn ghost sm" data-v="del">מחיקה</button></header><div class="b-vimg"><img src="${r.img}" alt="לוח שמור מ-${esc(when(r.at))}"></div>`;
      document.body.append(v);
      v.addEventListener('click', async ev => { const a = ev.target.closest('[data-v]')?.dataset.v; if (!a) return;
        if (a === 'x') v.remove();
        if (a === 'dl') downloadImg(r.img, fileName(r.at));
        if (a === 'del') { const btn = ev.target.closest('[data-v]'); if (!btn.dataset.sure) { btn.dataset.sure = 1; btn.textContent = 'למחוק?'; return; } v.remove(); deleteDoc(doc(col, r.id)).then(() => o.toast?.('הלוח נמחק')).catch(err => { console.warn(err); o.toast?.('המחיקה נכשלה'); }); } }); } });
  return off;
}
// צפייה בלוחות השמורים בלי לפתוח את הלוח החי (למשל מהדף של התלמיד)
export function openSaved(o) {
  const el = document.createElement('div'); el.id = 'bsaved'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'לוחות שמורים');
  el.innerHTML = `<header class="b-head"><button class="b-x" data-x aria-label="חזרה">→</button><div class="grow"><b>${esc(o.title || 'לוחות שמורים')}</b><small>לחצו על לוח כדי לראות אותו בגדול ולהוריד</small></div></header><div class="b-sbox"></div>`;
  document.body.append(el); document.body.classList.add('boarding');
  const off = savedGallery(el.querySelector('.b-sbox'), o);
  const close = () => { off(); el.remove(); document.querySelectorAll('.b-view').forEach(v => v.remove()); if (!cur) document.body.classList.remove('boarding'); removeEventListener('hashchange', close); };
  el.querySelector('[data-x]').addEventListener('click', close); addEventListener('hashchange', close);
}
export const boardOpen = () => cur?.sid || null;

// o: { db, sid, me, teacher, other (שם הצד השני), title, onExit(), onMsg(text), toast }
export function openBoard(o) {
  closeBoard();
  const { db, sid, me } = o, sref = doc(db, 'sessions', sid), strokesC = collection(sref, 'strokes'), msgsC = collection(sref, 'msgs');
  const el = document.createElement('div'); el.id = 'board'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'לוח משותף');
  el.innerHTML = `<header class="b-head"><button class="b-x" data-b="exit" aria-label="חזרה">→</button><div class="grow"><b>${esc(o.title)}</b><small id="b-st">מתחבר…</small></div>${o.teacher ? '<button class="btn ghost sm" data-b="end">סיום השיחה</button>' : ''}</header>
    <div id="b-ctx" class="b-ctx" hidden></div>
    <div class="b-tools">${COLORS.map(([c, n], i) => `<button class="b-c${i ? '' : ' on'}" data-b="color" data-c="${c}" style="background:${c}" aria-label="${n}"></button>`).join('')}
      <button class="b-t" data-b="width" aria-label="עובי הקו">✏️ <span id="b-w">דק</span></button><button class="b-t" data-b="eraser" aria-label="מחק">🧽</button><span class="grow"></span><button class="b-t" data-b="clear">ניקוי הלוח</button></div>
    <div class="b-tools b-save"><button class="b-t" data-b="save">💾 שמירה</button><button class="b-t" data-b="dl">⬇️ הורדה</button><button class="b-t" data-b="saved">🗂️ לוחות שמורים</button></div>
    <div class="b-wrap"><canvas id="b-cv" aria-label="משטח הכתיבה"></canvas><div class="b-hint" id="b-hint">כתבו כאן עם האצבע או עם העט. מה שכותבים מופיע גם אצל ${esc(o.other)}.</div></div>
    <section class="b-chat"><div class="b-msgs" id="b-msgs"><p class="mute">אין עדיין הודעות.</p></div>
      <form class="b-send" id="b-send"><input id="b-in" placeholder="כתבו הודעה…" autocomplete="off" maxlength="500"><button class="btn or sm">שליחה</button></form></section>`;
  document.body.appendChild(el); document.body.classList.add('boarding');
  const cv = el.querySelector('#b-cv'), ctx = cv.getContext('2d'), st = el.querySelector('#b-st');
  const S = { sid, el, subs: [], strokes: new Map(), mine: new Set(), color: COLORS[0][0], w: 4, eraser: false, seg: null, timer: null, ses: null, beat: null, lastMsg: 0, clearing: false };
  cur = S;

  // ---- ציור ----
  const scale = () => cv.width / W;
  function fit() { const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 3); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.width * H / W * dpr); redraw(); }
  function line(s) { const p = s.pts; if (!p || p.length < 2) return; const k = scale();
    ctx.strokeStyle = s.c; ctx.lineWidth = s.w * k; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(p[0] * k, p[1] * k);
    if (p.length === 2) ctx.lineTo(p[0] * k + .01, p[1] * k); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] * k, p[i + 1] * k); ctx.stroke(); }
  function redraw() { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); [...S.strokes.values()].sort((a, b) => (a.at || 0) - (b.at || 0) || (a.n || 0) - (b.n || 0)).forEach(line); if (S.seg) line(S.seg); el.querySelector('#b-hint').hidden = S.strokes.size > 0 || !!S.seg; }
  const pt = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * W), Math.round((e.clientY - r.top) / r.height * H)]; };
  let n = 0;
  function flush(end) {
    const s = S.seg; if (!s || s.pts.length < 2) { if (end) S.seg = null; return; }
    const ref = doc(strokesC), data = { by: me, c: s.c, w: s.w, pts: s.pts, at: Date.now(), n: n++ };
    S.mine.add(ref.id); S.strokes.set(ref.id, data); setDoc(ref, data).catch(err => { console.warn('stroke', err); o.toast?.('הקו לא נשמר. בדקו את החיבור.'); });
    S.seg = end ? null : { ...s, pts: s.pts.slice(-2) };
  }
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); el.querySelector('#b-hint').hidden = true;
    S.seg = { c: S.eraser ? '#fff' : S.color, w: S.eraser ? 34 : S.w, pts: pt(e) }; line(S.seg); clearInterval(S.timer); S.timer = setInterval(() => flush(false), FLUSH); });
  cv.addEventListener('pointermove', e => { if (!S.seg) return; e.preventDefault();
    for (const x of e.getCoalescedEvents?.() || [e]) { const [a, b] = pt(x), p = S.seg.pts; if (Math.abs(a - p[p.length - 2]) + Math.abs(b - p[p.length - 1]) < 2) continue;
      const k = scale(); ctx.strokeStyle = S.seg.c; ctx.lineWidth = S.seg.w * k; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p[p.length - 2] * k, p[p.length - 1] * k); ctx.lineTo(a * k, b * k); ctx.stroke(); p.push(a, b); } });
  const up = () => { if (!S.seg) return; clearInterval(S.timer); flush(true); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const ro = new ResizeObserver(() => fit()); ro.observe(cv);

  S.subs.push(onSnapshot(strokesC, snap => {
    let full = false;
    for (const ch of snap.docChanges()) {
      if (ch.type === 'removed') { S.strokes.delete(ch.doc.id); full = true; continue; }
      if (S.mine.has(ch.doc.id)) continue;
      const d = ch.doc.data(); S.strokes.set(ch.doc.id, d); if (!full) line(d);
    }
    if (full || snap.docChanges().length > 30) redraw(); else el.querySelector('#b-hint').hidden = S.strokes.size > 0;
  }, err => { console.warn('strokes', err); st.textContent = 'אין הרשאה ללוח. המורה צריך לעדכן את חוקי האבטחה.'; }));

  // ---- הודעות ----
  const msgsEl = el.querySelector('#b-msgs');
  S.subs.push(onSnapshot(msgsC, snap => {
    const rows = snap.docs.map(d => d.data()).sort((a, b) => a.at - b.at);
    msgsEl.innerHTML = rows.length ? rows.map(m => `<div class="b-m${m.by === me ? ' me' : ''}"><span>${esc(m.t)}</span><small>${m.by === me ? 'אני' : esc(m.name || o.other)} · ${ago(m.at)}</small></div>`).join('') : '<p class="mute">אין עדיין הודעות.</p>';
    msgsEl.scrollTop = msgsEl.scrollHeight;
    const last = rows[rows.length - 1]; if (last && last.by !== me && last.at > S.lastMsg && S.lastMsg) navigator.vibrate?.(40); S.lastMsg = Math.max(S.lastMsg || 1, last?.at || 1);
  }, err => console.warn('msgs', err)));
  el.querySelector('#b-send').addEventListener('submit', e => { e.preventDefault(); const i = el.querySelector('#b-in'), t = i.value.trim(); if (!t) return; i.value = '';
    setDoc(doc(msgsC), { by: me, name: o.myName || '', t: t.slice(0, 500), at: Date.now() }).then(() => o.onMsg?.(t, S.ses)).catch(err => { console.warn(err); o.toast?.('ההודעה לא נשלחה'); i.value = t; }); });

  // ---- מצב השיחה: מי נמצא בלוח ----
  const myAt = o.teacher ? 'tAt' : 'sAt', otherAt = o.teacher ? 'sAt' : 'tAt';
  const beat = () => updateDoc(sref, { [myAt]: Date.now() }).catch(() => {});
  S.beat = setInterval(beat, 30000);
  function status() { const s = S.ses || {}, here = Date.now() - (s[otherAt] || 0) < HERE;
    st.textContent = s.status === 'closed' ? (o.teacher ? 'השיחה הסתיימה' : 'המורה סיים את השיחה') : here ? `${o.other} בלוח עכשיו` : o.teacher ? `${o.other} עוד לא בלוח` : s.status === 'help' ? 'הבקשה נשלחה. מחכים למורה…' : 'המורה עוד לא בלוח';
    st.className = here && s.status !== 'closed' ? 'on' : '';
    const c = el.querySelector('#b-ctx'); c.hidden = !s.ctx; if (s.ctx) c.innerHTML = `<small>${o.teacher ? 'השאלה של התלמיד' : 'השאלה שלך'}${s.where ? ' · ' + esc(s.where) : ''}</small><div>${esc(s.ctx)}</div>`; }
  S.subs.push(onSnapshot(sref, d => { S.ses = d.data() || null; status(); }, err => console.warn('session', err)));
  S.tick = setInterval(status, 15000);

  // ---- שמירה ----
  const sig = () => S.strokes.size + ':' + Math.max(0, ...[...S.strokes.values()].map(x => x.at || 0));
  async function saveNow(auto) {
    if (!S.strokes.size) { if (!auto) o.toast?.('הלוח ריק. אין מה לשמור.'); return false; }
    if (auto && S.savedSig === sig()) return true;
    const img = boardImage(S.strokes.values()); if (!img) { o.toast?.('הלוח גדול מדי לשמירה. נסו להוריד אותו.'); return false; }
    const at = Date.now(), where = S.ses?.where;
    try { await setDoc(doc(collection(sref, 'saved')), { by: me, name: o.myName || '', at, img, n: S.strokes.size, title: (auto ? 'נשמר אוטומטית' : 'לוח') + (where ? ' · ' + String(where).slice(0, 60) : '') });
      S.savedSig = sig(); if (!auto) o.toast?.('💾 הלוח נשמר. הוא נמצא ב"לוחות שמורים".'); return true; }
    catch (err) { console.warn('save board', err); o.toast?.(/permission/i.test(err?.code || '') ? 'השמירה נחסמה: המורה צריך לעדכן את חוקי האבטחה ב-Firebase.' : 'השמירה נכשלה. נסו שוב.'); return false; }
  }
  const panel = document.createElement('div'); panel.className = 'b-panel'; panel.hidden = true;
  panel.innerHTML = '<div class="b-ph"><b>🗂️ לוחות שמורים</b><button class="b-t" data-b="panelx">סגירה</button></div><div class="b-sbox"></div>';
  el.querySelector('.b-save').after(panel); let galOff = null;

  // ---- כפתורים ----
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-b]'); if (!b) return; const k = b.dataset.b;
    if (k === 'exit') return o.onExit?.();
    if (k === 'color') { S.color = b.dataset.c; S.eraser = false; el.querySelectorAll('.b-c,.b-t[data-b=eraser]').forEach(x => x.classList.toggle('on', x === b)); }
    if (k === 'width') { S.w = S.w === 4 ? 9 : 4; el.querySelector('#b-w').textContent = S.w === 4 ? 'דק' : 'עבה'; }
    if (k === 'eraser') { S.eraser = !S.eraser; b.classList.toggle('on', S.eraser); el.querySelectorAll('.b-c').forEach((x, i) => x.classList.toggle('on', !S.eraser && x.dataset.c === S.color)); }
    if (k === 'save') { b.disabled = true; await saveNow(false); b.disabled = false; }
    if (k === 'dl') { if (!S.strokes.size) return o.toast?.('הלוח ריק.'); downloadImg(drawAll(S.strokes.values()).toDataURL('image/jpeg', .85), fileName(Date.now())); }
    if (k === 'saved') { panel.hidden = !panel.hidden; if (!panel.hidden && !galOff) galOff = savedGallery(panel.querySelector('.b-sbox'), o); if (!panel.hidden) panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    if (k === 'panelx') panel.hidden = true;
    if (k === 'clear') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'למחוק הכל?'; setTimeout(() => { b.textContent = 'ניקוי הלוח'; delete b.dataset.sure; }, 3000); return; }
      b.textContent = 'ניקוי הלוח'; delete b.dataset.sure; if (S.clearing) return; S.clearing = true;
      if (await saveNow(true)) o.toast?.('נשמר עותק של הלוח לפני הניקוי (ב"לוחות שמורים")');
      S.strokes.clear(); redraw();
      try { const all = await getDocs(strokesC); for (let i = 0; i < all.docs.length; i += 400) { const bt = writeBatch(db); all.docs.slice(i, i + 400).forEach(d => bt.delete(d.ref)); await bt.commit(); } }
      catch (err) { console.warn(err); o.toast?.('הניקוי נכשל'); } finally { S.clearing = false; } }
    if (k === 'end') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'לסיים?'; return; } await saveNow(true); await updateDoc(sref, { status: 'closed', endAt: Date.now() }).catch(() => {}); o.onExit?.(); }
  });
  S.cleanup = () => { galOff?.(); document.querySelectorAll('.b-view').forEach(v => v.remove()); ro.disconnect(); clearInterval(S.timer); clearInterval(S.beat); clearInterval(S.tick); };
  requestAnimationFrame(fit);
  return S;
}
export function closeBoard() {
  if (!cur) return; const S = cur; cur = null;
  S.subs.forEach(f => f()); S.cleanup?.(); S.el.remove(); document.body.classList.remove('boarding');
}
