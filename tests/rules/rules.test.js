// בדיקות "ניסיון פריצה" לחוקי האבטחה: כל שורה בודקת שמישהו שלא אמור לראות או לשנות משהו - באמת נחסם,
// ושמי שאמור - מצליח. רץ מול אמולטור Firestore (פורט 8080) עם הקובץ firestore.rules של המאגר.
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, setLogLevel } = require('firebase/firestore');
setLogLevel('silent');

const results = []; let env;
async function t(name, fn) { try { await fn(); results.push(['OK', name]); } catch (e) { results.push(['FAIL', name + ' :: ' + (e.message || e).split('\n')[0]]); } }
const db = uid => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();
const big = n => 'x'.repeat(n);

(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-maslul', firestore: { host: '127.0.0.1', port: 8080, rules: fs.readFileSync(path.join(__dirname, '..', '..', 'firestore.rules'), 'utf8') } });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => { const d = c.firestore(), w = (p, v) => setDoc(doc(d, p), v);
    await w('config/teacher', { uid: 'admin' });
    await w('config/notify_admin', { topic: 'x' });
    await w('teachers/t2', { name: 'T2', status: 'approved' });
    await w('teachers/t3', { name: 'T3', status: 'pending' });
    await w('classes/c1', { owner: 'admin', name: 'A', code: 'AAA' });
    await w('classes/c2', { owner: 't2', name: 'B', code: 'BBB' });
    for (const [u, c, o, st] of [['s1', 'c1', 'admin', 'approved'], ['s2', 'c1', 'admin', 'approved'], ['s3', 'c2', 't2', 'approved'], ['p1', 'c1', 'admin', 'pending']])
      await w('users/' + u, { name: u, username: u, classId: c, owner: o, status: st, points: 0 });
    await w('keys/k1', { owner: 'admin', sol: 'secret' });
    await w('notes/n1', { owner: 'admin', x: 1 });
    await w('stages/st1', { owner: 'admin', classId: 'c1', open: true });
    await w('stages/st2', { owner: 'admin', classId: 'c1', open: false });
    await w('exercises/e1', { owner: 'admin', classId: 'c1', open: true });
    await w('lessons/L1', { owner: 'admin', classId: 'c1', assigned: ['s1'] });
    await w('subs/sub1', { uid: 's1', classId: 'c1', owner: 'admin', status: 'pending', code: 'x' });
    await w('lessonRuns/L1_s1', { uid: 's1', lessonId: 'L1', classId: 'c1', owner: 'admin', res: {} });
    await w('lrev/L1_s1_q1', { uid: 's1', classId: 'c1', owner: 'admin', runId: 'L1_s1', q: 1 });
    await w('live/s1', { uid: 's1', classId: 'c1', owner: 'admin' });
    await w('sessions/s1', { uid: 's1', classId: 'c1', owner: 'admin' });
    await w('sessions/s1/msgs/m1', { by: 's1', t: 'hi' });
  });
  const sub = (uid, extra = {}) => ({ uid, exerciseId: 'e1', classId: 'c1', owner: 'admin', status: 'pending', code: 'x', at: 1, ...extra });

  // --- מי שלא מחובר
  await t('guest cannot read a student', () => assertFails(getDoc(doc(db(), 'users/s1'))));
  await t('guest cannot list classes', () => assertFails(getDocs(collection(db(), 'classes'))));
  await t('guest cannot read submissions', () => assertFails(getDoc(doc(db(), 'subs/sub1'))));
  // --- תלמיד מול תלמידים אחרים
  await t('student reads own profile', () => assertSucceeds(getDoc(doc(db('s1'), 'users/s1'))));
  await t('classmate can see classmate (leaderboard)', () => assertSucceeds(getDoc(doc(db('s2'), 'users/s1'))));
  await t('other class cannot see student', () => assertFails(getDoc(doc(db('s3'), 'users/s1'))));
  await t('pending student cannot see class members', () => assertFails(getDoc(doc(db('p1'), 'users/s1'))));
  await t('student cannot read another student submission', () => assertFails(getDoc(doc(db('s2'), 'subs/sub1'))));
  await t('student cannot list all submissions', () => assertFails(getDocs(collection(db('s2'), 'subs'))));
  await t('student reads own submission', () => assertSucceeds(getDoc(doc(db('s1'), 'subs/sub1'))));
  await t('student cannot read another student progress', () => assertFails(getDoc(doc(db('s2'), 'lessonRuns/L1_s1'))));
  await t('student cannot read another student review', () => assertFails(getDoc(doc(db('s2'), 'lrev/L1_s1_q1'))));
  await t('student reads own review', () => assertSucceeds(getDoc(doc(db('s1'), 'lrev/L1_s1_q1'))));
  await t('student cannot see another student live status', () => assertFails(getDoc(doc(db('s2'), 'live/s1'))));
  await t('student cannot read another student chat', () => assertFails(getDocs(collection(db('s2'), 'sessions/s1/msgs'))));
  await t('student cannot write into another student chat', () => assertFails(setDoc(doc(db('s2'), 'sessions/s1/msgs/m2'), { by: 's2', t: 'x' })));
  await t('student writes own chat', () => assertSucceeds(setDoc(doc(db('s1'), 'sessions/s1/msgs/m3'), { by: 's1', t: 'hi' })));
  await t('chat message over 500 chars blocked', () => assertFails(setDoc(doc(db('s1'), 'sessions/s1/msgs/m4'), { by: 's1', t: big(600) })));
  // כתובות התראות Push: רק המשתמש עצמו
  { const tk = { kA: { t: 'fcm-token-a', p: 'web', at: 1 } };
    await t('student saves own push address', () => assertSucceeds(setDoc(doc(db('s1'), 'push/s1'), { tokens: tk, off: false, at: 1 })));
    await t('student reads own push address', () => assertSucceeds(getDoc(doc(db('s1'), 'push/s1'))));
    await t('another student cannot read push addresses', () => assertFails(getDoc(doc(db('s2'), 'push/s1'))));
    await t('teacher cannot read a student push address', () => assertFails(getDoc(doc(db('admin'), 'push/s1'))));
    await t('cannot write push address for someone else', () => assertFails(setDoc(doc(db('s2'), 'push/s1'), { tokens: tk })));
    await t('push doc: extra fields blocked', () => assertFails(setDoc(doc(db('s1'), 'push/s1'), { tokens: tk, evil: 1 })));
    await t('push doc: at most 10 devices', () => assertFails(setDoc(doc(db('s1'), 'push/s1'), { tokens: Object.fromEntries([...Array(11)].map((_, i) => ['k' + i, { t: 'x' + i }])) })));
    await t('guest cannot read push addresses', () => assertFails(getDoc(doc(db(), 'push/s1'))));
  }
  { const jpg = 'data:image/jpeg;base64,' + 'A'.repeat(300000);
    await t('student saves own board image', () => assertSucceeds(setDoc(doc(db('s1'), 'sessions/s1/saved/b1'), { by: 's1', at: 1, img: jpg, title: 'לוח' })));
    await t('teacher saves the student board image', () => assertSucceeds(setDoc(doc(db('admin'), 'sessions/s1/saved/b2'), { by: 'admin', at: 2, img: jpg, title: 'לוח' })));
    await t('teacher reads saved boards of own student', () => assertSucceeds(getDocs(collection(db('admin'), 'sessions/s1/saved'))));
    await t('other teacher cannot read saved boards', () => assertFails(getDocs(collection(db('t2'), 'sessions/s1/saved'))));
    await t('classmate cannot read saved boards', () => assertFails(getDocs(collection(db('s2'), 'sessions/s1/saved'))));
    await t('classmate cannot save into another board', () => assertFails(setDoc(doc(db('s2'), 'sessions/s1/saved/b3'), { by: 's2', at: 1, img: jpg })));
    await t('saved board must be signed by the writer', () => assertFails(setDoc(doc(db('s1'), 'sessions/s1/saved/b4'), { by: 'admin', at: 1, img: jpg })));
    await t('saved board image over the size limit blocked', () => assertFails(setDoc(doc(db('s1'), 'sessions/s1/saved/b5'), { by: 's1', at: 1, img: 'data:image/jpeg;base64,' + 'A'.repeat(460000) })));
    await t('saved board must be a jpeg image', () => assertFails(setDoc(doc(db('s1'), 'sessions/s1/saved/b6'), { by: 's1', at: 1, img: '<script>' + 'A'.repeat(100) })));
    await t('classmate cannot delete saved board', () => assertFails(deleteDoc(doc(db('s2'), 'sessions/s1/saved/b1'))));
    await t('student deletes own saved board', () => assertSucceeds(deleteDoc(doc(db('s1'), 'sessions/s1/saved/b1')))); }
  await t('board stroke with huge point list blocked', () => assertFails(setDoc(doc(db('s1'), 'sessions/s1/strokes/x'), { by: 's1', pts: Array(5000).fill(1) })));
  // --- תלמיד מול סודות המורה
  await t('student cannot read answer keys', () => assertFails(getDoc(doc(db('s1'), 'keys/k1'))));
  await t('student cannot read teacher notes', () => assertFails(getDoc(doc(db('s1'), 'notes/n1'))));
  await t('student cannot read closed stage', () => assertFails(getDoc(doc(db('s1'), 'stages/st2'))));
  await t('student reads open stage', () => assertSucceeds(getDoc(doc(db('s1'), 'stages/st1'))));
  await t('student of other class cannot read open stage', () => assertFails(getDoc(doc(db('s3'), 'stages/st1'))));
  await t('unassigned student cannot read lesson', () => assertFails(getDoc(doc(db('s2'), 'lessons/L1'))));
  await t('assigned student reads lesson', () => assertSucceeds(getDoc(doc(db('s1'), 'lessons/L1'))));
  // --- תלמיד שמנסה לרמות
  await t('student cannot give self points', () => assertFails(updateDoc(doc(db('s1'), 'users/s1'), { points: 999 })));
  await t('student cannot approve self', () => assertFails(updateDoc(doc(db('p1'), 'users/p1'), { status: 'approved' })));
  await t('signup with points blocked', () => assertFails(setDoc(doc(db('n1'), 'users/n1'), { name: 'n', username: 'n', classId: 'c1', owner: 'admin', status: 'pending', points: 50 })));
  await t('signup as approved blocked', () => assertFails(setDoc(doc(db('n1'), 'users/n1'), { name: 'n', username: 'n', classId: 'c1', owner: 'admin', status: 'approved', points: 0 })));
  await t('signup with wrong teacher blocked', () => assertFails(setDoc(doc(db('n1'), 'users/n1'), { name: 'n', username: 'n', classId: 'c1', owner: 't2', status: 'pending', points: 0 })));
  await t('signup with 200-char name blocked', () => assertFails(setDoc(doc(db('n1'), 'users/n1'), { name: big(200), username: 'n', classId: 'c1', owner: 'admin', status: 'pending', points: 0 })));
  await t('normal signup works', () => assertSucceeds(setDoc(doc(db('n1'), 'users/n1'), { name: 'נועה', username: 'noa', classId: 'c1', owner: 'admin', status: 'pending', points: 0, at: 1 })));
  await t('student cannot grade own submission', () => assertFails(updateDoc(doc(db('s1'), 'subs/sub1'), { status: 'reviewed', score: 100 })));
  await t('student cannot write AI feedback into submission anymore', () => assertFails(updateDoc(doc(db('s1'), 'subs/sub1'), { aiFeedback: 'fake' })));
  await t('student cannot submit as another student', () => assertFails(setDoc(doc(db('s1'), 'subs/x1'), sub('s2'))));
  await t('student cannot submit reviewed', () => assertFails(setDoc(doc(db('s1'), 'subs/x2'), sub('s1', { status: 'reviewed' }))));
  await t('submission over 30000 chars blocked', () => assertFails(setDoc(doc(db('s1'), 'subs/x3'), sub('s1', { code: big(31000) }))));
  await t('pending student cannot submit', () => assertFails(setDoc(doc(db('p1'), 'subs/x4'), sub('p1'))));
  await t('student submits normally', () => assertSucceeds(setDoc(doc(db('s1'), 'subs/x5'), sub('s1'))));
  await t('student cannot write another student progress', () => assertFails(setDoc(doc(db('s2'), 'lessonRuns/L1_s1'), { uid: 's1', lessonId: 'L1', classId: 'c1', owner: 'admin', res: {} })));
  await t('student writes own progress', () => assertSucceeds(setDoc(doc(db('s1'), 'lessonRuns/L1_s1'), { uid: 's1', lessonId: 'L1', classId: 'c1', owner: 'admin', res: { q1: { ok: true } }, at: 1 })));
  await t('student cannot write a review (teacher only)', () => assertFails(setDoc(doc(db('s1'), 'lrev/L1_s1_q2'), { uid: 's1', classId: 'c1', owner: 'admin', ok: true })));
  await t('student cannot create classes', () => assertFails(setDoc(doc(db('s1'), 'classes/cx'), { owner: 's1', name: 'x' })));
  await t('student cannot become teacher', () => assertFails(setDoc(doc(db('s1'), 'teachers/s1'), { name: 'x', status: 'approved' })));
  await t('student cannot take over admin', () => assertFails(setDoc(doc(db('s1'), 'config/teacher'), { uid: 's1' })));
  await t('student cannot change notification topic', () => assertFails(setDoc(doc(db('s1'), 'config/notify_admin'), { topic: 'evil' })));
  // --- מורים
  await t('pending teacher cannot read students', () => assertFails(getDoc(doc(db('t3'), 'users/s1'))));
  await t('pending teacher cannot create class', () => assertFails(setDoc(doc(db('t3'), 'classes/c3'), { owner: 't3', name: 'x' })));
  await t('pending teacher cannot approve self', () => assertFails(updateDoc(doc(db('t3'), 'teachers/t3'), { status: 'approved' })));
  await t('teacher cannot read another teacher student', () => assertFails(getDoc(doc(db('t2'), 'users/s1'))));
  await t('teacher cannot read another teacher keys', () => assertFails(getDoc(doc(db('t2'), 'keys/k1'))));
  await t('teacher cannot read another teacher submissions', () => assertFails(getDoc(doc(db('t2'), 'subs/sub1'))));
  await t('teacher cannot change another teacher class', () => assertFails(updateDoc(doc(db('t2'), 'classes/c1'), { name: 'hacked' })));
  await t('teacher cannot steal class ownership', () => assertFails(updateDoc(doc(db('t2'), 'classes/c1'), { owner: 't2' })));
  await t('teacher cannot open another teacher board', () => assertFails(getDocs(collection(db('t2'), 'sessions/s1/msgs'))));
  await t('teacher cannot send review to another teacher student', () => assertFails(setDoc(doc(db('t2'), 'lrev/x'), { uid: 's1', classId: 'c2', owner: 't2', ok: true })));
  await t('teacher reads own student', () => assertSucceeds(getDoc(doc(db('t2'), 'users/s3'))));
  await t('teacher lists own students', () => assertSucceeds(getDocs(query(collection(db('t2'), 'users'), where('owner', '==', 't2')))));
  await t('teacher cannot list all students', () => assertFails(getDocs(collection(db('t2'), 'users'))));
  await t('admin reviews own student answer', () => assertSucceeds(setDoc(doc(db('admin'), 'lrev/L1_s1_q3'), { uid: 's1', classId: 'c1', owner: 'admin', ok: true, runId: 'L1_s1', q: 3 })));
  await t('admin approves teacher', () => assertSucceeds(updateDoc(doc(db('admin'), 'teachers/t3'), { status: 'approved' })));

  // --- מחיקת חשבון (דרישה של אפל וגוגל)
  await t('student cannot delete another student', () => assertFails(deleteDoc(doc(db('s2'), 'users/s1'))));
  await t('student cannot delete another student submission', () => assertFails(deleteDoc(doc(db('s2'), 'subs/sub1'))));
  await t('student cannot delete another student review', () => assertFails(deleteDoc(doc(db('s2'), 'lrev/L1_s1_q1'))));
  await t('student cannot delete another student chat', () => assertFails(deleteDoc(doc(db('s2'), 'sessions/s1/msgs/m1'))));
  await t('student cannot delete another student board', () => assertFails(deleteDoc(doc(db('s2'), 'sessions/s1'))));
  await t('teacher cannot delete another teacher student', () => assertFails(deleteDoc(doc(db('t2'), 'users/s1'))));
  await t('teacher cannot delete another teacher', () => assertFails(deleteDoc(doc(db('t2'), 'teachers/t3'))));
  await t('student deletes own submissions', () => assertSucceeds(getDocs(query(collection(db('s1'), 'subs'), where('uid', '==', 's1'))).then(x => Promise.all(x.docs.map(d => deleteDoc(d.ref))))));
  await t('student deletes own progress', () => assertSucceeds(deleteDoc(doc(db('s1'), 'lessonRuns/L1_s1'))));
  await t('student deletes own reviews', () => assertSucceeds(getDocs(query(collection(db('s1'), 'lrev'), where('uid', '==', 's1'))).then(x => Promise.all(x.docs.map(d => deleteDoc(d.ref))))));
  await t('student deletes own chat and board', () => assertSucceeds(getDocs(collection(db('s1'), 'sessions/s1/msgs')).then(x => Promise.all(x.docs.map(d => deleteDoc(d.ref)))).then(() => deleteDoc(doc(db('s1'), 'sessions/s1')))));
  await t('student deletes own live status', () => assertSucceeds(deleteDoc(doc(db('s1'), 'live/s1'))));
  await t('approved student deletes own account', () => assertSucceeds(deleteDoc(doc(db('s1'), 'users/s1'))));
  await t('teacher deletes own student', () => assertSucceeds(deleteDoc(doc(db('t2'), 'users/s3'))));
  await t('teacher deletes own account record', () => assertSucceeds(deleteDoc(doc(db('t2'), 'teachers/t2'))));

  await env.cleanup();
  for (const [s, n] of results) console.log(s, n);
  const bad = results.filter(r => r[0] !== 'OK').length;
  console.log(bad ? `FAIL ${bad} of ${results.length}` : `ALL ${results.length} RULE CHECKS PASSED`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ABORT', e); process.exit(1); });
