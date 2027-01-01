// מריץ את כל קוד ה-C# מהקורסים ומהתרגול במנוע, ובודק שהפלט זהה לתשובה הצפויה
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { runCs, sameOut } = await import(path.join(root, 'csharp.js'));
const J = (f, a, b) => { const t = fs.readFileSync(path.join(root, f), 'utf8'); return JSON.parse(t.slice(t.indexOf(a), t.lastIndexOf(b) + 1)); };
const C = J('courses.js', '[', ']'), PR = J('practice.js', '{', '}');
let ok = 0, bad = 0; const fail = (what, r) => { bad++; console.log('FAIL', what, '\n   ', r.error || '', r.line ? 'line ' + r.line : '', '\n    got:', JSON.stringify(r.out).slice(0, 200)); };
const cs = C.filter(c => c.subject === 'C#');
for (const c of cs) for (const [i, q] of c.qs.entries()) {
  if (!q.code) continue;
  if (q.type === 'output') { const r = runCs(q.code); if (r.ok && sameOut(r.out, q.out)) ok++; else fail(`${c.id} q${i + 1} output (expected ${JSON.stringify(q.out)})`, r); }
  else if (q.type === 'code') { const r = runCs(q.code, { input: '5\n7\n3\n9\n2\n8\n1\n6\n4\n-1\n' }); if (r.ok || (r.kind === 'runtime' && /קלט/.test(r.error))) ok++; else if (r.kind === 'runtime' && /FormatException/.test(r.error)) { const r2 = runCs(q.code, { input: 'דנה\n15\n' }); r2.ok ? ok++ : fail(`${c.id} q${i + 1} code (name input)`, r2); } else fail(`${c.id} q${i + 1} code`, r); }
}
// קוד בעמודי ההסבר של הקורסים: כל בלוק ```csharp צריך לעבור הידור
let pg = 0, pgBad = 0;
for (const c of cs) for (const page of c.pages) for (const m of page.matchAll(/```(?:csharp|cs|c#)?\n([\s\S]*?)```/g)) {
  const code = m[1]; if (!/;/.test(code) || /\.\.\.|…/.test(code)) continue; pg++;
  const r = runCs(code, { input: '5\n3\n4\n2\n1\n-1\n' }); if (r.kind === 'compile' && !/CS0103/.test(r.error)) { pgBad++; console.log('PAGE-COMPILE', c.id, r.error, 'line', r.line, '\n', code.split('\n').slice(Math.max(0, (r.line || 1) - 2), (r.line || 1) + 1).join('\n')); }
}
// תרגול: שאלות עם קוד
let pr = 0, prBad = 0;
for (const c of cs) for (const [i, q] of (PR[c.id] || []).entries()) { const vs = [null, ...(q.vs || [])];
  for (const v of vs) { const qq = { ...q, ...(v || {}) }; if (!qq.code || !/Console\./.test(qq.code)) continue; pr++;
    const r = runCs(qq.code, { input: '5\n3\n4\n2\n1\n' });
    if (!r.ok) { if (r.kind === 'runtime' && (/קלט/.test(r.error) || qq.k === 'ch')) continue; if (/CS0103/.test(r.error)) continue; /* קטע קוד בלי הגדרות */ prBad++; console.log('PRACTICE', c.id, i, qq.k, r.error, 'line', r.line, '\n', qq.code); continue; }
    if (qq.k === 'out' && !sameOut(r.out, String(qq.a))) { prBad++; console.log('PRACTICE-OUT', c.id, i, 'expected', JSON.stringify(qq.a), 'got', JSON.stringify(r.out), '\n', qq.code); }
    if (qq.k === 'num' && !sameOut(r.out, String(qq.a)) && r.out.trim().split('\n').length === 1 && !/^\s*$/.test(r.out)) { /* num questions ask about a value, not always the printout */ }
  } }
console.log(`courses: ${ok} ok, ${bad} failed · pages compiled: ${pg - pgBad}/${pg} · practice snippets: ${pr - prBad}/${pr}`);
process.exit(bad || pgBad || prBad ? 1 : 0);
