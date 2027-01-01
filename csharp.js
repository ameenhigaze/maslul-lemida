// מריץ C# בתוך הטלפון, בלי שרת ובלי אינטרנט.
// תומך בשפה כפי שלומדים אותה בתיכון: משתנים, תנאים, לולאות, מערכים (גם דו-ממדיים), פעולות (static),
// מחרוזות, Math, Random, קלט (Console.ReadLine) ופלט. שגיאות מוצגות בעברית, עם מספר השורה וקוד השגיאה של C#.
// זה לא המהדר של מיקרוסופט: מה שלא נתמך מקבל הודעה ברורה ("עדיין לא נתמך").

export class CsError extends Error { constructor(msg, ln, kind = 'compile') { super(msg); this.ln = ln; this.kind = kind; } }
const cErr = (msg, ln) => { throw new CsError(msg, ln, 'compile'); };
const rErr = (msg, ln) => { throw new CsError(msg, ln, 'runtime'); };

/* ---------------- lexer ---------------- */
const KW = new Set('abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while var'.split(' '));
const P3 = ['<<=', '>>='], P2 = ['++', '--', '+=', '-=', '*=', '/=', '%=', '==', '!=', '<=', '>=', '&&', '||', '=>', '??', '<<', '>>', '&=', '|=', '^='];
function lex(src, line0 = 1) {
  const t = []; let i = 0, ln = line0; const n = src.length;
  const esc = (q) => { // escape inside "..." or '...'
    const c = src[++i]; i++;
    const m = { n: '\n', t: '\t', r: '\r', '0': '\0', '\\': '\\', '"': '"', "'": "'", a: '\x07', b: '\b', f: '\f', v: '\v' };
    if (c in m) return m[c];
    if (c === 'u') { const h = src.substr(i, 4); i += 4; return String.fromCharCode(parseInt(h, 16)); }
    cErr(`רצף בריחה לא מוכר: \\${c} (CS1009)`, ln);
  };
  while (i < n) {
    const c = src[i];
    if (c === '\n') { ln++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') ln++; i++; } i += 2; continue; }
    if (c === '#') { while (i < n && src[i] !== '\n') i++; continue; } // #region וכו'
    const st = i, sl = ln;
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))) {
      let s = '';
      if (c === '0' && /[xX]/.test(src[i + 1])) { i += 2; while (/[0-9a-fA-F_]/.test(src[i])) s += src[i++]; t.push({ k: 'num', v: parseInt(s.replace(/_/g, ''), 16), ty: 'int', ln: sl }); continue; }
      while (/[0-9_]/.test(src[i])) s += src[i++];
      let dbl = false;
      if (src[i] === '.' && /[0-9]/.test(src[i + 1])) { dbl = true; s += src[i++]; while (/[0-9_]/.test(src[i])) s += src[i++]; }
      if (/[eE]/.test(src[i]) && /[-+0-9]/.test(src[i + 1])) { dbl = true; s += src[i++]; if (/[-+]/.test(src[i])) s += src[i++]; while (/[0-9]/.test(src[i])) s += src[i++]; }
      let ty = dbl ? 'double' : 'int'; const suf = (src[i] || '').toLowerCase();
      if (suf === 'd') { ty = 'double'; i++; } else if (suf === 'f') { ty = 'float'; i++; } else if (suf === 'm') { ty = 'decimal'; i++; } else if (suf === 'l') { ty = 'long'; i++; if (/[uU]/.test(src[i])) i++; } else if (suf === 'u') { i++; if (/[lL]/.test(src[i])) i++; ty = 'long'; }
      const v = Number(s.replace(/_/g, ''));
      if (ty === 'int' && (v > 2147483647)) ty = v > 9007199254740991 ? 'double' : 'long';
      t.push({ k: 'num', v, ty, ln: sl }); continue;
    }
    if (c === '$' || c === '@') { // מחרוזת עם $ או @
      let interp = false, verb = false; while (src[i] === '$' || src[i] === '@') { if (src[i] === '$') interp = true; else verb = true; i++; }
      if (src[i] !== '"') { if (verb && /[A-Za-z_]/.test(src[i])) { let s = ''; while (/[A-Za-z0-9_]/.test(src[i])) s += src[i++]; t.push({ k: 'id', v: s, ln: sl }); continue; } cErr('תו לא צפוי: ' + c, ln); }
      i++; const parts = []; let buf = '';
      while (true) {
        if (i >= n) cErr('מחרוזת לא נסגרה: חסר " בסוף (CS1010)', sl);
        const d = src[i];
        if (d === '"') { if (verb && src[i + 1] === '"') { buf += '"'; i += 2; continue; } i++; break; }
        if (d === '\n') { if (!verb) cErr('מחרוזת לא נסגרה: חסר " בסוף השורה (CS1010)', sl); ln++; buf += d; i++; continue; }
        if (d === '\\' && !verb) { buf += esc('"'); continue; }
        if (interp && d === '{') {
          if (src[i + 1] === '{') { buf += '{'; i += 2; continue; }
          parts.push(buf); buf = ''; i++; let depth = 0, e = '', el = ln, inStr = false;
          while (i < n) { const x = src[i]; if (inStr) { e += x; if (x === '\\') { e += src[++i]; } else if (x === '"') inStr = false; i++; continue; }
            if (x === '"') { inStr = true; e += x; i++; continue; }
            if (x === '(' || x === '[' || x === '{') depth++; if (x === ')' || x === ']' || x === '}') { if (x === '}' && depth === 0) break; depth--; }
            if (x === '\n') ln++; e += x; i++; }
          if (src[i] !== '}') cErr('חסר } בתוך מחרוזת עם $ (CS8076)', el); i++;
          // פורמט: {x,5:F2}
          // פורמט: {x,5:F2}. ביטוי עם ?: חייב סוגריים ב-C#, ולכן : ראשון ברמה העליונה הוא תחילת הפורמט
          let dd = 0, cut = -1, ca = -1, q = false;
          for (let k = 0; k < e.length; k++) { const x = e[k]; if (x === '"') q = !q; if (q) continue; if ('([{'.includes(x)) dd++; else if (')]}'.includes(x)) dd--; else if (dd === 0 && x === ',' && ca < 0) ca = k; else if (dd === 0 && x === ':') { cut = k; break; } }
          let ex = e, fmt = '', al = ''; if (cut >= 0) { fmt = e.slice(cut + 1); ex = e.slice(0, cut); } if (ca >= 0) { al = ex.slice(ca + 1); ex = ex.slice(0, ca); }
          parts.push({ src: ex, ln: el, fmt: fmt.trim(), al: al.trim() }); continue;
        }
        if (interp && d === '}') { if (src[i + 1] === '}') { buf += '}'; i += 2; continue; } cErr('} לבד בתוך מחרוזת עם $: כתבו }} (CS8086)', ln); }
        buf += d; i++;
      }
      parts.push(buf);
      t.push(interp ? { k: 'istr', parts, ln: sl } : { k: 'str', v: parts[0], ln: sl }); continue;
    }
    if (c === '"') { i++; let s = ''; while (true) { if (i >= n || src[i] === '\n') cErr('מחרוזת לא נסגרה: חסר " בסוף (CS1010)', sl); const d = src[i]; if (d === '"') { i++; break; } if (d === '\\') { s += esc('"'); continue; } s += d; i++; } t.push({ k: 'str', v: s, ln: sl }); continue; }
    if (c === "'") { i++; let s; if (src[i] === '\\') s = esc("'"); else s = src[i++]; if (src[i] !== "'") cErr("תו (char) צריך להיות תו אחד בין ' ל-'. למחרוזת משתמשים ב-\" (CS1012)", sl); i++; t.push({ k: 'chr', v: s.charCodeAt(0), ln: sl }); continue; }
    if (/[A-Za-z_\u0590-\u05FF]/.test(c)) { let s = ''; while (i < n && /[A-Za-z0-9_\u0590-\u05FF]/.test(src[i])) s += src[i++]; t.push({ k: KW.has(s) ? 'kw' : 'id', v: s, ln: sl }); continue; }
    const p3 = src.substr(i, 3), p2 = src.substr(i, 2);
    if (P3.includes(p3)) { t.push({ k: 'p', v: p3, ln: sl }); i += 3; continue; }
    if (P2.includes(p2)) { t.push({ k: 'p', v: p2, ln: sl }); i += 2; continue; }
    if ('{}()[];,.:?+-*/%<>=!&|^~'.includes(c)) { t.push({ k: 'p', v: c, ln: sl }); i++; continue; }
    if ('“”'.includes(c)) cErr('יש כאן מירכאות "חכמות" (“ ”). ב-C# כותבים מירכאות רגילות: "', ln);
    if (c === ';' || c === '\u037e') { t.push({ k: 'p', v: ';', ln: sl }); i++; continue; }
    cErr(`תו לא מוכר בקוד: ${c}`, ln);
  }
  t.push({ k: 'eof', v: '', ln });
  return t;
}

/* ---------------- parser ---------------- */
const PRIM = new Set(['int', 'long', 'double', 'float', 'decimal', 'bool', 'char', 'string', 'void', 'var', 'object', 'byte', 'short', 'uint', 'ulong', 'sbyte', 'ushort']);
const NORM = { float: 'double', decimal: 'double', byte: 'int', short: 'int', sbyte: 'int', ushort: 'int', uint: 'long', ulong: 'long', String: 'string', Int32: 'int', Double: 'double', Boolean: 'bool', Char: 'char', Int64: 'long' };
const MODS = new Set(['public', 'private', 'protected', 'internal', 'static', 'readonly', 'const', 'override', 'virtual', 'abstract', 'sealed', 'unsafe', 'extern']);
function parse(src) {
  const T = lex(src); let p = 0;
  const pk = (o = 0) => T[p + o], nx = () => T[p++];
  const is = (v, o = 0) => { const x = T[p + o]; return x && (x.k === 'p' || x.k === 'kw') && x.v === v; };
  const prevLn = () => (T[p - 1] || T[p]).ln;
  const need = (v, what) => { if (is(v)) return nx(); const x = pk();
    if (v === ';') cErr(`חסר ; בסוף השורה (CS1002)`, prevLn());
    if (v === ')') cErr(`חסרה סוגריים סוגרת ) (CS1026)`, x.ln);
    if (v === '}') cErr(`חסר } לסגירת בלוק (CS1513)`, x.ln);
    if (v === '{') cErr(`חסר { לפתיחת בלוק (CS1514)`, x.ln);
    cErr(`ציפיתי ל-${v}${what ? ' ' + what : ''}, אבל מצאתי ${x.k === 'eof' ? 'את סוף הקוד' : x.v} (CS1003)`, x.ln); };
  const ident = (what = 'שם') => { const x = pk(); if (x.k === 'id') { p++; return x.v; } cErr(x.k === 'kw' ? `"${x.v}" היא מילה שמורה ב-C# ואי אפשר להשתמש בה כ${what}` : `ציפיתי ל${what}, אבל מצאתי ${x.k === 'eof' ? 'את סוף הקוד' : x.v} (CS1001)`, x.ln); };
  // האם מתחיל כאן טיפוס? מחזיר את מספר הטוקנים שלו או 0
  const typeLen = (o = 0) => {
    let x = T[p + o]; if (!x) return 0; let k = o;
    if (x.k === 'kw' && PRIM.has(x.v)) k++;
    else if (x.k === 'id' && (/^[A-Z]/.test(x.v) || NORM[x.v])) { k++; while (T[p + k]?.v === '.' && T[p + k + 1]?.k === 'id') k += 2; if (T[p + k]?.v === '<') { let d = 0; do { if (T[p + k].v === '<') d++; else if (T[p + k].v === '>') d--; else if (T[p + k].v === '>>') d -= 2; k++; } while (d > 0 && T[p + k] && T[p + k].k !== 'eof'); } }
    else return 0;
    while (T[p + k]?.v === '[' && (T[p + k + 1]?.v === ']' || T[p + k + 1]?.v === ',')) { k++; while (T[p + k]?.v === ',') k++; if (T[p + k]?.v !== ']') return 0; k++; }
    if (T[p + k]?.v === '?') k++;
    return k - o;
  };
  const parseType = () => { const x = nx(); let name = x.v;
    while (is('.') && pk(1)?.k === 'id') { nx(); name = nx().v; }
    if (is('<')) { let g = ''; let d = 0; do { const y = nx(); g += y.v; if (y.v === '<') d++; else if (y.v === '>') d--; else if (y.v === '>>') d -= 2; } while (d > 0); name += g; }
    name = NORM[name] || name;
    while (is('[')) { nx(); let r = ''; while (is(',')) { nx(); r += ','; } need(']'); name += '[' + r + ']'; }
    if (is('?')) nx();
    return name; };
  // הצהרה על משתנה: טיפוס ואחריו שם
  const looksDecl = () => { const L = typeLen(); if (!L) return false; const a = T[p + L]; return a && a.k === 'id' && (T[p + L + 1]?.v === '=' || T[p + L + 1]?.v === ';' || T[p + L + 1]?.v === ',' || T[p + L + 1]?.v === 'in' || T[p + L + 1]?.v === ')'); };

  function program() {
    const methods = [], fields = [], stmts = []; let classMode = false;
    while (is('using')) { while (!is(';') && pk().k !== 'eof') nx(); need(';'); }
    const classBody = () => {
      need('{');
      while (!is('}')) {
        if (pk().k === 'eof') need('}');
        if (is('class') || is('struct') || (pk().k === 'kw' && MODS.has(pk().v) && skipMods('class'))) { nestedClass(); continue; }
        member();
      }
      need('}');
    };
    const skipMods = (what) => { let k = 0; while (T[p + k]?.k === 'kw' && MODS.has(T[p + k].v)) k++; return T[p + k]?.v === what; };
    const nestedClass = () => { while (pk().k === 'kw' && MODS.has(pk().v)) nx(); nx(); ident('שם מחלקה'); if (is(':')) { nx(); parseType(); } classBody(); };
    const member = () => {
      const ln = pk().ln, mods = new Set(); while (pk().k === 'kw' && MODS.has(pk().v)) mods.add(nx().v);
      if (is('enum')) cErr('enum עדיין לא נתמך בכלי ההרצה', ln);
      if (!typeLen()) cErr(`ציפיתי לפעולה או לשדה, אבל מצאתי ${pk().v || 'את סוף הקוד'}`, pk().ln);
      // בנאי: Program(...)
      if (pk().k === 'id' && is('(', 1)) cErr('בנאים ומחלקות עם מופעים עדיין לא נתמכים בכלי ההרצה. אפשר להשתמש בפעולות static.', ln);
      const ty = parseType(), name = ident('שם');
      if (is('(')) { methods.push(methodRest(ty, name, mods, ln)); return; }
      // שדה (אפשר כמה בשורה)
      const add = nm => { let init = null; if (is('=')) { nx(); init = is('{') ? arrInit() : expr(); } fields.push({ ty, name: nm, init, ln, mods, konst: mods.has('const') }); };
      add(name); while (is(',')) { nx(); add(ident('שם')); }
      need(';');
    };
    const methodRest = (ty, name, mods, ln) => {
      need('('); const params = [];
      while (!is(')')) { let mode = ''; if (is('ref') || is('out') || is('params') || is('in')) mode = nx().v; if (mode === 'out') cErr('פרמטר out עדיין לא נתמך. אפשר להחזיר ערך עם return.', pk().ln); if (!typeLen()) cErr('ציפיתי לטיפוס של פרמטר', pk().ln); const pt = parseType(); params.push({ ty: pt, name: ident('שם פרמטר'), ref: mode === 'ref', params: mode === 'params' }); if (is('=')) cErr('ערכי ברירת מחדל לפרמטרים עדיין לא נתמכים', pk().ln); if (!is(')')) need(','); }
      need(')');
      let body; if (is('=>')) { nx(); const e = expr(); need(';'); body = { k: 'block', b: [ty === 'void' ? { k: 'expr', e, ln } : { k: 'ret', e, ln }], ln }; } else body = block();
      return { name, ty, params, body, isStatic: mods.has('static'), ln };
    };
    if (is('namespace') || is('class') || is('struct') || (pk().k === 'kw' && MODS.has(pk().v) && (skipMods('class') || skipMods('struct')))) {
      classMode = true;
      while (pk().k !== 'eof') {
        if (is('using')) { while (!is(';')) nx(); nx(); continue; }
        if (is('namespace')) { nx(); ident('שם'); while (is('.')) { nx(); ident('שם'); } if (is(';')) { nx(); continue; } need('{'); continue; }
        if (is('}')) { nx(); continue; }
        while (pk().k === 'kw' && MODS.has(pk().v)) nx();
        if (is('class') || is('struct')) { nx(); ident('שם מחלקה'); if (is(':')) { nx(); parseType(); } classBody(); continue; }
        cErr(`ציפיתי ל-class, אבל מצאתי ${pk().v}`, pk().ln);
      }
    } else {
      while (pk().k !== 'eof') {
        // פעולה מקומית בסגנון top-level: static int F(...)
        const save = p; let mods = new Set(); while (pk().k === 'kw' && MODS.has(pk().v)) mods.add(nx().v);
        const L = typeLen();
        if (L && T[p + L]?.k === 'id' && T[p + L + 1]?.v === '(') { const ln = pk().ln, ty = parseType(), nm = ident(); methods.push(methodRest(ty, nm, new Set([...mods, 'static']), ln)); continue; }
        p = save; stmts.push(statement());
      }
    }
    return { methods, fields, stmts, classMode };
  }
  function block() { const ln = need('{').ln, b = []; while (!is('}')) { if (pk().k === 'eof') need('}'); b.push(statement()); } nx(); return { k: 'block', b, ln }; }
  function arrInit() { const ln = need('{').ln, items = []; while (!is('}')) { items.push(is('{') ? arrInit() : expr()); if (!is('}')) need(','); } nx(); return { k: 'ainit', items, ln }; }
  function declRest(ty, ln, konst) {
    const vars = [];
    do { if (vars.length) nx(); const name = ident('שם משתנה'); let init = null; if (is('=')) { nx(); init = is('{') ? arrInit() : expr(); } else if (konst) cErr('קבוע (const) חייב לקבל ערך (CS0145)', ln); vars.push({ name, init }); } while (is(','));
    return { k: 'decl', ty, vars, ln, konst };
  }
  function statement() {
    const x = pk(), ln = x.ln;
    if (is('{')) return block();
    if (is(';')) { nx(); return { k: 'empty', ln }; }
    if (is('if')) { nx(); need('('); const c = expr(); need(')'); if (is(';')) cErr('יש ; מיד אחרי if (...): כך התנאי לא שולט על שום פקודה (CS0642)', ln); const th = statement(); let el = null; if (is('else')) { nx(); el = statement(); } return { k: 'if', c, th, el, ln }; }
    if (is('while')) { nx(); need('('); const c = expr(); need(')'); if (is(';')) cErr('יש ; מיד אחרי while (...): זו לולאה ריקה, ואם התנאי נכון היא לא תיגמר (CS0642)', ln); return { k: 'while', c, b: statement(), ln }; }
    if (is('do')) { nx(); const b = statement(); need('while'); need('('); const c = expr(); need(')'); need(';'); return { k: 'do', c, b, ln }; }
    if (is('for')) { nx(); need('('); let init = [];
      if (!is(';')) { if (looksDecl()) { const ty = parseType(); init = [declRest(ty, ln)]; } else { do { if (init.length) nx(); init.push({ k: 'expr', e: expr(), ln }); } while (is(',')); } }
      need(';'); const c = is(';') ? null : expr(); need(';'); const it = []; while (!is(')')) { if (it.length) need(','); it.push(expr()); } need(')');
      if (is(';')) cErr('יש ; מיד אחרי for (...): הלולאה לא תריץ את הפקודה שאחריה (CS0642)', ln);
      return { k: 'for', init, c, it, b: statement(), ln }; }
    if (is('foreach')) { nx(); need('('); if (!typeLen()) cErr('ב-foreach צריך טיפוס ושם, למשל: foreach (int x in arr)', ln); const ty = parseType(), name = ident('שם משתנה'); need('in'); const e = expr(); need(')'); return { k: 'foreach', ty, name, e, b: statement(), ln }; }
    if (is('switch')) { nx(); need('('); const e = expr(); need(')'); need('{'); const secs = [];
      while (!is('}')) { const labels = []; while (is('case') || is('default')) { if (nx().v === 'default') labels.push(null); else labels.push(expr()); need(':'); }
        if (!labels.length) cErr('בתוך switch צריך case או default', pk().ln);
        const b = []; while (!is('case') && !is('default') && !is('}')) { if (pk().k === 'eof') need('}'); b.push(statement()); } secs.push({ labels, b }); }
      nx(); return { k: 'switch', e, secs, ln }; }
    if (is('break')) { nx(); need(';'); return { k: 'break', ln }; }
    if (is('continue')) { nx(); need(';'); return { k: 'continue', ln }; }
    if (is('return')) { nx(); const e = is(';') ? null : expr(); need(';'); return { k: 'ret', e, ln }; }
    if (is('throw')) { nx(); const e = is(';') ? null : expr(); need(';'); return { k: 'throw', e, ln }; }
    if (is('try')) cErr('try/catch עדיין לא נתמך בכלי ההרצה', ln);
    if (is('const')) { nx(); const ty = parseType(); const d = declRest(ty, ln, true); need(';'); return d; }
    if (looksDecl()) { const ty = parseType(); const d = declRest(ty, ln); need(';'); return d; }
    // פעולה מקומית בתוך Main
    { const L = typeLen(); if (L && T[p + L]?.k === 'id' && T[p + L + 1]?.v === '(' && !(pk().k === 'id' && T[p + 1]?.v === '.')) { const save = p; const ty = parseType(); const nm = ident(); if (is('(')) { let d = 0, k = p; do { if (T[k].v === '(') d++; if (T[k].v === ')') d--; k++; } while (d > 0); if (T[k]?.v === '{' || T[k]?.v === '=>') cErr('פעולה בתוך פעולה (local function) עדיין לא נתמכת. הגדירו אותה מחוץ ל-Main, עם static.', ln); } p = save; } }
    const e = expr();
    if (!['assign', 'call', 'inc', 'new'].includes(e.k)) cErr(e.k === 'bin' && e.op === '==' ? 'ביטוי לבד אינו פקודה. אולי התכוונתם ל-= (השמה) ולא ל-== (השוואה)? (CS0201)' : 'ביטוי לבד אינו פקודה: רק השמה, קריאה לפעולה, ++ או -- יכולים לעמוד כפקודה (CS0201)', ln);
    need(';'); return { k: 'expr', e, ln };
  }
  /* ביטויים */
  const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
  function expr() { const l = ternary(); if (pk().k === 'p' && ASSIGN.has(pk().v)) { const op = nx().v, ln = prevLn(); const r = is('{') && op === '=' ? arrInit() : expr(); if (!['id', 'idx', 'mem'].includes(l.k)) cErr('בצד שמאל של השמה צריך להיות משתנה (CS0131)', ln); return { k: 'assign', op, l, r, ln }; } return l; }
  function ternary() { const c = coalesce(); if (is('?')) { const ln = nx().ln; const a = expr(); need(':'); const b = expr(); return { k: 'cond', c, a, b, ln }; } return c; }
  function coalesce() { let l = bin(0); while (is('??')) { const ln = nx().ln; l = { k: 'coal', l, r: bin(0), ln }; } return l; }
  const LV = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>=', 'is'], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
  function bin(lv) { if (lv >= LV.length) return unary(); let l = bin(lv + 1);
    while ((pk().k === 'p' || pk().k === 'kw') && LV[lv].includes(pk().v)) { const op = nx().v, ln = prevLn(); if (op === 'is') cErr('is עדיין לא נתמך', ln); l = { k: 'bin', op, l, r: bin(lv + 1), ln }; }
    return l; }
  function unary() { const x = pk(), ln = x.ln;
    if (is('-') || is('+') || is('!') || is('~')) { nx(); return { k: 'un', op: x.v, e: unary(), ln }; }
    if (is('++') || is('--')) { nx(); const e = unary(); return { k: 'inc', op: x.v, pre: true, e, ln }; }
    if (is('(')) { const L = typeLen(1); if (L && T[p + 1 + L]?.v === ')') { const a = T[p + 1], after = T[p + 2 + L];
        const prim = a.k === 'kw' && PRIM.has(a.v);
        if (prim || (after && (after.k === 'id' || after.k === 'num' || after.k === 'str' || after.k === 'chr' || after.v === '(') && L === 1 && /^[A-Z]/.test(a.v) && NORM[a.v])) { nx(); const ty = parseType(); need(')'); return { k: 'cast', ty, e: unary(), ln }; } } }
    return postfix(primary()); }
  function args() { need('('); const a = []; while (!is(')')) { if (is('ref') || is('out')) { const m = nx().v; if (m === 'out') cErr('out עדיין לא נתמך', prevLn()); a.push({ k: 'ref', e: expr(), ln: prevLn() }); } else a.push(expr()); if (!is(')')) need(','); } need(')'); return a; }
  function postfix(e) {
    while (true) { const ln = pk().ln;
      if (is('.')) { nx(); const name = ident('שם'); if (is('<')) { /* generic call like ToList<int>() */ } e = { k: 'mem', o: e, name, ln }; continue; }
      if (is('(')) { e = { k: 'call', f: e, a: args(), ln }; continue; }
      if (is('[')) { nx(); const ix = [expr()]; while (is(',')) { nx(); ix.push(expr()); } need(']'); e = { k: 'idx', o: e, ix, ln }; continue; }
      if (is('++') || is('--')) { const op = nx().v; e = { k: 'inc', op, pre: false, e, ln }; continue; }
      return e; } }
  function primary() { const x = nx(), ln = x.ln;
    if (x.k === 'num') return { k: 'lit', v: x.v, ty: x.ty === 'float' || x.ty === 'decimal' ? 'double' : x.ty, ln };
    if (x.k === 'str') return { k: 'lit', v: x.v, ty: 'string', ln };
    if (x.k === 'chr') return { k: 'lit', v: x.v, ty: 'char', ln };
    if (x.k === 'istr') return { k: 'istr', parts: x.parts.map(q => typeof q === 'string' ? q : { e: subExpr(q.src, q.ln), fmt: q.fmt, al: q.al ? subExpr(q.al, q.ln) : null }), ln };
    if (x.k === 'kw') {
      if (x.v === 'true' || x.v === 'false') return { k: 'lit', v: x.v === 'true', ty: 'bool', ln };
      if (x.v === 'null') return { k: 'lit', v: null, ty: 'null', ln };
      if (x.v === 'new') return newExpr(ln);
      if (PRIM.has(x.v)) return { k: 'id', name: NORM[x.v] || x.v, ln, typeName: true };
      if (x.v === 'this') cErr('this עדיין לא נתמך (אין מופעים של מחלקות)', ln);
      if (x.v === 'typeof' || x.v === 'default') cErr(`${x.v} עדיין לא נתמך`, ln);
    }
    if (x.k === 'id') return { k: 'id', name: x.v, ln };
    if (x.k === 'p' && x.v === '(') { const e = expr(); need(')'); return e; }
    if (x.k === 'eof') cErr('הקוד נגמר באמצע ביטוי. אולי חסר משהו בסוף?', ln);
    cErr(`לא ציפיתי ל-${x.v} כאן (CS1525)`, ln); }
  function newExpr(ln) {
    if (is('[')) { nx(); need(']'); const init = arrInit(); return { k: 'newarr', ty: null, dims: null, init, ln }; }
    const base = (() => { const x = nx(); let n = x.v; while (is('.') && pk(1)?.k === 'id') { nx(); n = nx().v; } if (is('<')) { let g = ''; let d = 0; do { const y = nx(); g += y.v; if (y.v === '<') d++; else if (y.v === '>') d--; else if (y.v === '>>') d -= 2; } while (d > 0); n += g; } return NORM[n] || n; })();
    if (is('[')) { nx(); let dims = []; if (is(']') || is(',')) { let r = ''; while (is(',')) { nx(); r += ','; } need(']'); let ty = base + '[' + r + ']'; while (is('[')) { nx(); let rr = ''; while (is(',')) { nx(); rr += ','; } need(']'); ty += '[' + rr + ']'; } if (!is('{')) cErr('מערך בלי גודל צריך רשימת ערכים בסוגריים מסולסלים, למשל new int[] { 1, 2, 3 }', ln); return { k: 'newarr', ty, dims: null, init: arrInit(), ln }; }
      dims.push(expr()); while (is(',')) { nx(); dims.push(expr()); } need(']'); let ty = base + '[' + ','.repeat(dims.length - 1) + ']'; let jag = '';
      while (is('[')) { nx(); let rr = ''; while (is(',')) { nx(); rr += ','; } need(']'); jag += '[' + rr + ']'; }
      if (jag) ty = base + jag + '[' + ','.repeat(dims.length - 1) + ']';
      const init = is('{') ? arrInit() : null; return { k: 'newarr', ty: jag ? base + '[' + ','.repeat(dims.length - 1) + ']' + jag : ty, dims, init, ln }; }
    const a = is('(') ? args() : []; if (is('{')) cErr('אתחול אובייקט עם { } עדיין לא נתמך', ln);
    return { k: 'new', ty: base, a, ln }; }
  function subExpr(s, ln) { const save = [T, p]; const TT = lex(s, ln); const old = T.splice(0, T.length, ...TT); const op = p; p = 0; const e = expr(); if (pk().k !== 'eof') cErr('ביטוי לא תקין בתוך { } במחרוזת עם $', ln); T.splice(0, T.length, ...old); p = op; return e; }
  return program();
}

/* ---------------- types ---------------- */
const NUM = new Set(['int', 'long', 'double', 'char']);
const isArr = t => /\]$/.test(t || '');
const elemOf = t => t.replace(/\[,*\]$/, '');
const rankOf = t => (t.match(/\[(,*)\]$/)?.[1].length ?? -1) + 1;
const numRank = { char: 0, int: 1, long: 2, double: 3 };
const isNum = t => NUM.has(t);
const promote = (a, b) => { const r = Math.max(numRank[a] ?? -1, numRank[b] ?? -1, 1); return ['char', 'int', 'long', 'double'][r]; };
function implicitOk(from, to) {
  if (from === to || to === 'object' || from === '?' || to === '?') return true;
  if (from === 'null') return to === 'string' || isArr(to) || to === 'Random' || /^List</.test(to);
  if (isNum(from) && isNum(to)) { if (to === 'char') return false; return numRank[from] <= numRank[to]; }
  return false;
}
const tName = t => t === 'null' ? 'null' : t;
const convMsg = (from, to) => isNum(from) && isNum(to) && numRank[from] > numRank[to] ? `אי אפשר להכניס ${tName(from)} לתוך ${to} בלי המרה מפורשת. אם זה בכוונה, כתבו (${to}) לפני הערך (CS0266)` : `אי אפשר להמיר ${tName(from)} ל-${to}${from === 'string' && isNum(to) ? `. כדי להמיר מחרוזת למספר משתמשים ב-${to === 'double' ? 'double' : 'int'}.Parse(...)` : ''}${to === 'string' && isNum(from) ? '. כדי להמיר מספר למחרוזת אפשר להוסיף .ToString()' : ''} (CS0029)`;

/* ---------------- formatting (כמו .NET) ---------------- */
function fmtD(v) {
  if (Number.isNaN(v)) return 'NaN'; if (v === Infinity) return '∞'; if (v === -Infinity) return '-∞';
  if (Object.is(v, -0)) return '-0';
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e15 || a < 1e-4)) { let [m, e] = v.toExponential().split('e'); const n = +e; return m + 'E' + (n < 0 ? '-' : '+') + String(Math.abs(n)).padStart(2, '0'); }
  return String(v);
}
function fmtVal(v, t) {
  if (v === null || v === undefined) return '';
  if (t === 'bool') return v ? 'True' : 'False';
  if (t === 'char') return String.fromCharCode(v);
  if (t === 'double') return fmtD(v);
  if (t === 'string') return v;
  if (t === 'int' || t === 'long') return String(v);
  if (isArr(t)) return 'System.' + ({ int: 'Int32', double: 'Double', string: 'String', char: 'Char', bool: 'Boolean', long: 'Int64' }[elemOf(t)] || elemOf(t)) + '[' + ','.repeat(rankOf(t) - 1) + ']';
  if (t === 'Random') return 'System.Random';
  if (v && v.list) return 'System.Collections.Generic.List`1[' + v.et + ']';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'number') return fmtD(v);
  return String(v);
}
const group3 = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
function fmtSpec(v, t, spec, ln) {
  if (!spec) return fmtVal(v, t);
  if (!isNum(t)) return fmtVal(v, t);
  const m = spec.match(/^([FfNnDdPpEeCcGgXx])(\d*)$/);
  if (m) { const k = m[1].toUpperCase(), d = m[2] === '' ? null : +m[2];
    if (k === 'F') return (+v).toFixed(d ?? 2);
    if (k === 'N') { const s = (+v).toFixed(d ?? 2); const [i, f] = s.split('.'); return group3(i) + (f ? '.' + f : ''); }
    if (k === 'D') { if (t === 'double') rErr('הפורמט D מתאים רק למספרים שלמים (FormatException)', ln); const s = String(Math.abs(v)).padStart(d ?? 0, '0'); return (v < 0 ? '-' : '') + s; }
    if (k === 'P') { const s = (v * 100).toFixed(d ?? 2); return group3(s.split('.')[0]) + (s.includes('.') ? '.' + s.split('.')[1] : '') + '%'; }
    if (k === 'E') { let [mm, e] = (+v).toExponential(d ?? 6).split('e'); return mm + (m[1] === 'e' ? 'e' : 'E') + (+e < 0 ? '-' : '+') + String(Math.abs(+e)).padStart(3, '0'); }
    if (k === 'C') return '₪' + group3((+v).toFixed(d ?? 2).split('.')[0]) + '.' + (+v).toFixed(d ?? 2).split('.')[1];
    if (k === 'X') return Math.trunc(v).toString(16)[m[1] === 'X' ? 'toUpperCase' : 'toLowerCase']().padStart(d ?? 0, '0');
    return fmtVal(v, t);
  }
  if (/^[0#,.]+$/.test(spec)) { const [ip, fp = ''] = spec.split('.'); const maxD = fp.length, minD = (fp.match(/0/g) || []).length;
    let s = (+v).toFixed(maxD); if (maxD > minD) { s = s.replace(/0+$/, ''); const have = (s.split('.')[1] || '').length; if (have < minD) s = (+v).toFixed(minD); if (s.endsWith('.')) s = s.slice(0, -1); }
    let [i, f] = s.split('.'); const neg = i.startsWith('-'); if (neg) i = i.slice(1); const minI = (ip.replace(/,/g, '').match(/0/g) || []).length; i = i.padStart(minI, '0'); if (minI === 0 && i === '0' && f) i = ''; if (ip.includes(',')) i = group3(i);
    return (neg ? '-' : '') + i + (f ? '.' + f : ''); }
  return fmtVal(v, t);
}
function composite(fmt, vals, ln) { // "{0} {1:F2}"
  return fmt.replace(/\{\{|\}\}|\{(\d+)(?:,(-?\d+))?(?::([^}]*))?\}/g, (m, i, al, sp) => { if (m === '{{') return '{'; if (m === '}}') return '}';
    const x = vals[+i]; if (!x) rErr(`בפורמט יש {${i}} אבל לא נשלח ערך מספר ${+i + 1} (FormatException)`, ln);
    let s = fmtSpec(x.v, x.t, sp, ln); if (al) { const w = +al; s = w < 0 ? s.padEnd(-w) : s.padStart(w); } return s; });
}

/* ---------------- checker + interpreter ---------------- */
const BRK = { brk: 1 }, CNT = { cnt: 1 };
class Ret { constructor(v) { this.v = v; } }
const bankers = (x, d = 0) => { const f = 10 ** d, y = x * f, r = Math.round(y); const diff = Math.abs(y % 1); return (Math.abs(diff - 0.5) < 1e-9 ? (r % 2 === 0 ? r : r - 1) : r) / f; };
const parseIntStrict = (s, ln, ty = 'int') => { if (s === null || s === undefined) rErr('נגמר הקלט: התוכנית ביקשה עוד שורת קלט (Console.ReadLine) ולא נשאר. הוסיפו שורה בתיבת הקלט (ArgumentNullException)', ln);
  const t = String(s).trim(); if (!/^[-+]?\d+$/.test(t)) rErr(`"${s}" הוא לא מספר שלם, ולכן ${ty}.Parse נכשל (FormatException)`, ln); const v = Number(t);
  if (ty === 'int' && (v > 2147483647 || v < -2147483648)) rErr(`${t} גדול מדי בשביל int (OverflowException)`, ln); return v; };
const parseDbl = (s, ln) => { if (s === null || s === undefined) rErr('נגמר הקלט: התוכנית ביקשה עוד שורת קלט (Console.ReadLine) ולא נשאר. הוסיפו שורה בתיבת הקלט (ArgumentNullException)', ln);
  const t = String(s).trim(); if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) rErr(`"${s}" הוא לא מספר, ולכן double.Parse נכשל (FormatException)`, ln); return Number(t); };

export function runCs(src, { input = '', maxSteps = 3e6, maxOut = 20000 } = {}) {
  const out = []; let outLen = 0, steps = 0;
  const inLines = String(input) === '' ? [] : String(input).replace(/\r/g, '').split('\n'); if (inLines.length && inLines.at(-1) === '' && String(input).endsWith('\n')) inLines.pop(); let inPos = 0;
  let prog;
  try { prog = parse(src); check(prog); }
  catch (e) { if (e instanceof CsError) return { ok: false, kind: 'compile', error: e.message, line: e.ln, out: '' }; throw e; }
  const write = s => { outLen += s.length; if (outLen > maxOut) rErr('התוכנית הדפיסה יותר מדי (אולי לולאה אינסופית?)', null); out.push(s); };
  try { exec(prog); return { ok: true, out: out.join(''), steps, inputLeft: inLines.length - inPos }; }
  catch (e) { if (e instanceof CsError) return { ok: false, kind: 'runtime', error: e.message, line: e.ln, out: out.join('') }; if (e instanceof RangeError) return { ok: false, kind: 'runtime', error: 'יותר מדי קריאות מקוננות (רקורסיה בלי תנאי עצירה?) (StackOverflowException)', line: null, out: out.join('') }; throw e; }

  /* ===== check: טיפוסים, שמות, השמה מוקדמת ===== */
  function check(P) {
    const M = new Map(); for (const m of P.methods) { if (!M.has(m.name)) M.set(m.name, []); const same = M.get(m.name).find(x => x.params.length === m.params.length && x.params.every((q, i) => q.ty === m.params[i].ty)); if (same) cErr(`הפעולה ${m.name} הוגדרה פעמיים עם אותם פרמטרים (CS0111)`, m.ln); M.get(m.name).push(m); }
    P.M = M;
    if (P.classMode && !M.has('Main')) cErr('לא נמצאה הפעולה Main. התוכנית מתחילה ממנה: static void Main(string[] args) (CS5001)', 1);
    const G = new Map(); for (const f of P.fields) { if (G.has(f.name)) cErr(`השדה ${f.name} הוגדר פעמיים (CS0102)`, f.ln); G.set(f.name, { ty: f.ty, konst: f.konst, isStatic: f.mods.has('static') || f.konst }); }
    P.G = G;
    const ctx0 = { scopes: [], assigned: new Set(), method: null };
    for (const f of P.fields) if (f.init) { const t = f.init.k === 'ainit' ? arrInitT(f.init, f.ty, ctx0) : ex(f.init, ctx0); if (f.init.k !== 'ainit') assignable(t, f.ty, f.ln, f.init); }
    if (!P.classMode) { const ctx = { scopes: [new Map()], assigned: new Set(), method: { ty: 'void', name: 'Main', isStatic: true, top: true }, loops: 0 }; stmts(P.stmts, ctx); }
    for (const m of P.methods) {
      const sc = new Map(); for (const q of m.params) { if (sc.has(q.name)) cErr(`יש שני פרמטרים בשם ${q.name} (CS0100)`, m.ln); sc.set(q.name, { ty: q.ty }); }
      const ctx = { scopes: [sc], assigned: new Set(m.params.map(q => q.name)), method: m, loops: 0 };
      stmts(m.body.b, ctx);
      if (m.ty !== 'void' && !returns(m.body)) cErr(`בפעולה ${m.name} יש מסלול שלא מחזיר ערך: צריך return בסוף (CS0161)`, m.ln);
    }
    function lookup(name, ctx) { for (let i = ctx.scopes.length - 1; i >= 0; i--) if (ctx.scopes[i].has(name)) return ctx.scopes[i].get(name); const g = G.get(name); if (g) { if (ctx.method && ctx.method.isStatic === true && !g.isStatic && P.classMode) cErr(`השדה ${name} לא static, ואי אפשר להשתמש בו מתוך פעולה static. הוסיפו static בהגדרה שלו (CS0120)`, null); return g; } return null; }
    function declare(name, ty, ln, ctx, konst) { for (const s of ctx.scopes) if (s.has(name)) cErr(`כבר יש משתנה בשם ${name}. בחרו שם אחר (CS0128)`, ln); ctx.scopes.at(-1).set(name, { ty, konst }); }
    function stmts(list, ctx) { for (const s of list) st(s, ctx); }
    function scoped(ctx, f) { ctx.scopes.push(new Map()); try { f(); } finally { ctx.scopes.pop(); } }
    function st(s, ctx) {
      switch (s.k) {
        case 'block': scoped(ctx, () => stmts(s.b, ctx)); return;
        case 'empty': case 'break': case 'continue': if ((s.k === 'break' || s.k === 'continue') && !ctx.loops && !(s.k === 'break' && ctx.sw)) cErr(`${s.k} מותר רק בתוך לולאה${s.k === 'break' ? ' או switch' : ''} (CS0139)`, s.ln); return;
        case 'decl': for (const v of s.vars) {
            let ty = s.ty;
            if (v.init) { if (v.init.k === 'ainit') { if (ty === 'var') cErr('עם var אי אפשר לאתחל מערך ב-{ }. כתבו את הטיפוס, למשל int[] (CS0820)', s.ln); arrInitT(v.init, ty, ctx); } else { const t = ex(v.init, ctx); if (ty === 'var') { if (t === 'null' || t === 'void') cErr('אי אפשר להשתמש ב-var בלי ערך ברור (CS0815)', s.ln); ty = t; } else assignable(t, ty, s.ln, v.init); } }
            else if (ty === 'var') cErr('משתנה var חייב לקבל ערך כבר בהגדרה (CS0818)', s.ln);
            checkType(ty, s.ln);
            declare(v.name, ty, s.ln, ctx, s.konst); v.ty = ty; if (v.init) ctx.assigned.add(v.name); else ctx.assigned.delete(v.name);
          } return;
        case 'expr': ex(s.e, ctx); return;
        case 'if': { cond(s.c, ctx); const a0 = new Set(ctx.assigned); scoped(ctx, () => st(s.th, ctx)); const a1 = ctx.assigned; ctx.assigned = new Set(a0); if (s.el) { scoped(ctx, () => st(s.el, ctx)); const a2 = ctx.assigned; ctx.assigned = new Set([...a1].filter(x => a2.has(x)));
            if (returns(s.th)) ctx.assigned = a2; else if (returns(s.el)) ctx.assigned = a1; } else if (returns(s.th)) ctx.assigned = a0; else ctx.assigned = a0; return; }
        case 'while': { cond(s.c, ctx); const a0 = new Set(ctx.assigned); ctx.loops++; scoped(ctx, () => st(s.b, ctx)); ctx.loops--; ctx.assigned = a0; return; }
        case 'do': { ctx.loops++; scoped(ctx, () => st(s.b, ctx)); ctx.loops--; cond(s.c, ctx); return; }
        case 'for': scoped(ctx, () => { for (const i of s.init) st(i, ctx); if (s.c) cond(s.c, ctx); const a0 = new Set(ctx.assigned); ctx.loops++; scoped(ctx, () => st(s.b, ctx)); for (const e of s.it) { if (!['assign', 'inc', 'call'].includes(e.k)) cErr('בחלק השלישי של for צריך פקודה כמו i++ (CS0201)', s.ln); ex(e, ctx); } ctx.loops--; ctx.assigned = a0; }); return;
        case 'foreach': { const t = ex(s.e, ctx); let et; if (isArr(t)) et = elemOf(t); else if (t === 'string') et = 'char'; else if (/^List<(.+)>$/.test(t)) et = t.match(/^List<(.+)>$/)[1]; else cErr(`אי אפשר לעבור עם foreach על ${t} (CS1579)`, s.ln);
          const ty = s.ty === 'var' ? et : s.ty; if (s.ty !== 'var' && !implicitOk(et, ty) && !(isNum(et) && isNum(ty))) cErr(`האיברים הם מסוג ${et}, לא ${ty} (CS0030)`, s.ln); s.et = et;
          const a0 = new Set(ctx.assigned); ctx.loops++; scoped(ctx, () => { declare(s.name, ty, s.ln, ctx); ctx.scopes.at(-1).get(s.name).ro = true; ctx.assigned.add(s.name); st(s.b, ctx); }); ctx.loops--; ctx.assigned = a0; return; }
        case 'switch': { const t = ex(s.e, ctx); const a0 = new Set(ctx.assigned); let all = null, hasDef = false;
          for (const sec of s.secs) { for (const l of sec.labels) { if (!l) { hasDef = true; continue; } const lt = ex(l, ctx); if (!implicitOk(lt, t) && !implicitOk(t, lt)) cErr(`ה-case מסוג ${lt} לא מתאים לערך מסוג ${t} (CS0029)`, l.ln); if (l.k !== 'lit' && !(l.k === 'un' && l.e.k === 'lit') && !(l.k === 'id' && lookup(l.name, ctx)?.konst)) cErr('ב-case צריך ערך קבוע (מספר, תו או מחרוזת) (CS0150)', l.ln); }
            ctx.assigned = new Set(a0); const sw = ctx.sw; ctx.sw = true; scoped(ctx, () => stmts(sec.b, ctx)); ctx.sw = sw;
            const last = sec.b.at(-1); if (sec.b.length && !(last && ['break', 'ret', 'throw', 'continue'].includes(last.k)) && !returns({ k: 'block', b: sec.b })) cErr('כל case ב-C# חייב להסתיים ב-break (או return). אי אפשר "ליפול" ל-case הבא (CS0163)', (last || s).ln);
            if (sec.b.length) all = all ? new Set([...all].filter(x => ctx.assigned.has(x))) : new Set(ctx.assigned); }
          ctx.assigned = hasDef && all ? all : a0; return; }
        case 'ret': { const m = ctx.method; if (!s.e) { if (m.ty !== 'void') cErr(`הפעולה ${m.name} צריכה להחזיר ${m.ty}: כתבו return ואחריו ערך (CS0126)`, s.ln); return; }
          const t = ex(s.e, ctx); if (m.ty === 'void') cErr(m.top ? 'return עם ערך לא אפשרי כאן' : `הפעולה ${m.name} מוגדרת void ולכן לא מחזירה ערך. מחקו את הערך אחרי return, או שנו את void לטיפוס (CS0127)`, s.ln); assignable(t, m.ty, s.ln, s.e); return; }
        case 'throw': if (s.e) ex(s.e, ctx); return;
      }
    }
    function checkType(ty, ln) { const b = ty.replace(/(\[,*\])+$/, ''); if (!['int', 'long', 'double', 'bool', 'char', 'string', 'Random', 'object'].includes(b) && !/^List<(int|double|string|char|bool|long)>$/.test(b)) cErr(`הטיפוס ${ty} לא מוכר${/^[a-z]/.test(b) ? '. שימו לב לאותיות גדולות וקטנות' : ''} (CS0246)`, ln); }
    function arrInitT(a, ty, ctx) { if (!isArr(ty)) cErr(`אתחול עם { } מתאים רק למערך, ו-${ty} אינו מערך (CS0622)`, a.ln); const r = rankOf(ty), et = elemOf(ty);
      const walk = (node, depth) => { for (const it of node.items) { if (depth < r - 1) { if (it.k !== 'ainit') cErr('במערך דו-ממדי כל שורה צריכה להיות בסוגריים מסולסלים', it.ln); walk(it, depth + 1); } else if (it.k === 'ainit') { if (!isArr(et)) cErr('יש יותר מדי סוגריים מסולסלים באתחול', it.ln); arrInitT(it, et, ctx); } else assignable(ex(it, ctx), et, it.ln, it); } };
      walk(a, 0); a.ty = ty; return ty; }
    function assignable(from, to, ln, node) { if (implicitOk(from, to)) return; if (node && node.k === 'lit' && from === 'int' && to === 'char') cErr(`אי אפשר להכניס מספר ל-char בלי המרה. כתבו (char)${node.v}, או תו בין גרשיים כמו 'A' (CS0266)`, ln); if (from === 'void') cErr('לפעולה הזאת אין ערך החזרה (void), ולכן אי אפשר להשתמש בתוצאה שלה (CS0029)', ln); cErr(convMsg(from, to), ln); }
    function cond(e, ctx) { const t = ex(e, ctx); if (t !== 'bool') cErr(e.k === 'assign' && e.op === '=' ? 'בתנאי כתוב = (השמה). להשוואה כותבים == (CS0029)' : `התנאי צריך להיות אמת/שקר (bool), אבל הוא ${t} (CS0029)`, e.ln); }
    function lvalue(e, ctx, compound) { if (e.k === 'id') { const v = lookup(e.name, ctx); if (!v) undef(e, ctx); if (v.konst) cErr(`${e.name} הוא קבוע (const) ואי אפשר לשנות אותו (CS0131)`, e.ln); if (v.ro) cErr(`אי אפשר לשנות את ${e.name} בתוך foreach (CS1656)`, e.ln); if (compound && !ctx.assigned.has(e.name) && !G.has(e.name)) cErr(`המשתנה ${e.name} עדיין לא קיבל ערך, ולכן אי אפשר להוסיף לו. תנו לו ערך התחלתי (למשל = 0) (CS0165)`, e.ln); return v.ty; }
      if (e.k === 'idx') { const t = ex(e, ctx); if (ex(e.o, ctx) === 'string') cErr('מחרוזת היא לקריאה בלבד: אי אפשר לשנות תו בודד בה (CS0200)', e.ln); return t; }
      if (e.k === 'mem') { const t = ex(e, ctx); if (e.name === 'Length' || e.name === 'Count') cErr(`אי אפשר לשנות את ${e.name} (CS0200)`, e.ln); return t; }
      cErr('בצד שמאל צריך להיות משתנה (CS0131)', e.ln); }
    function undef(e, ctx) { const all = [...ctx.scopes.flatMap(s => [...s.keys()]), ...G.keys()]; const near = all.find(n => n.toLowerCase() === e.name.toLowerCase());
      cErr(`השם ${e.name} לא מוכר כאן${near ? `. אולי התכוונתם ל-${near}? (C# מבדיל בין אותיות גדולות לקטנות)` : ': צריך להגדיר אותו קודם (למשל int ' + e.name + ' = 0;)'} (CS0103)`, e.ln); }
    function ex(e, ctx) { const t = ex0(e, ctx); e.t = t; return t; }
    function ex0(e, ctx) {
      switch (e.k) {
        case 'lit': return e.ty;
        case 'istr': for (const q of e.parts) if (typeof q !== 'string') { ex(q.e, ctx); if (q.al) ex(q.al, ctx); } return 'string';
        case 'id': { if (e.typeName) cErr(`${e.name} הוא שם של טיפוס, לא ערך`, e.ln); const v = lookup(e.name, ctx); if (!v) { if (['Console', 'Math', 'Convert', 'Array', 'Random', 'String', 'Char'].includes(e.name) || M.has(e.name)) cErr(`${e.name} לבד אינו ערך. אולי חסרים סוגריים או נקודה?`, e.ln); undef(e, ctx); }
          if (!ctx.assigned.has(e.name) && ctx.scopes.some(s => s.has(e.name))) cErr(`המשתנה ${e.name} עדיין לא קיבל ערך לפני השימוש בו (CS0165)`, e.ln); return v.ty; }
        case 'assign': { if (e.op === '=') { if (e.r.k === 'ainit') { const lt = lvalue(e.l, ctx); cErr('אתחול עם { } אפשרי רק בהגדרת המערך. כאן כתבו new ' + lt + ' { ... }', e.ln); }
            const rt = ex(e.r, ctx); const lt = lvalue(e.l, ctx); assignable(rt, lt, e.ln, e.r); if (e.l.k === 'id') ctx.assigned.add(e.l.name); return lt; }
          const lt = lvalue(e.l, ctx, true), rt = ex(e.r, ctx), op = e.op.slice(0, -1);
          if (op === '+' && lt === 'string') return lt;
          if (!isNum(lt) || !isNum(rt)) cErr(`אי אפשר להפעיל ${e.op} בין ${lt} ל-${rt} (CS0019)`, e.ln);
          if (numRank[rt] > numRank[lt] && lt !== 'char') cErr(`${e.op} עם ${rt} לא נכנס ל-${lt} בלי המרה. כתבו (${lt}) לפני הערך (CS0266)`, e.ln);
          return lt; }
        case 'inc': { const t = lvalue(e.e, ctx, true); if (!isNum(t)) cErr(`${e.op} מתאים רק למספרים, לא ל-${t} (CS0023)`, e.ln); return t; }
        case 'cond': { cond(e.c, ctx); const a = ex(e.a, ctx), b = ex(e.b, ctx); if (implicitOk(a, b)) return b === 'null' ? a : b; if (implicitOk(b, a)) return a === 'null' ? b : a; cErr(`בשני הצדדים של ?: צריך ערכים מאותו סוג (${a} ו-${b}) (CS0173)`, e.ln); }
        case 'coal': { const a = ex(e.l, ctx); ex(e.r, ctx); return a; }
        case 'un': { const t = ex(e.e, ctx); if (e.op === '!') { if (t !== 'bool') cErr(`! מתאים רק לאמת/שקר (bool), לא ל-${t} (CS0023)`, e.ln); return 'bool'; }
          if (!isNum(t)) cErr(`${e.op} מתאים רק למספרים, לא ל-${t} (CS0023)`, e.ln); if (e.op === '~' && t === 'double') cErr('~ לא מתאים ל-double', e.ln); return t === 'char' ? 'int' : t; }
        case 'cast': { const t = ex(e.e, ctx), to = e.ty; checkType(to, e.ln); if (t === to || (isNum(t) && isNum(to)) || to === 'object' || t === 'object') return to; cErr(`אי אפשר להמיר ${t} ל-${to} עם (${to})${t === 'string' && isNum(to) ? `. למחרוזת משתמשים ב-${to}.Parse(...)` : ''}${to === 'string' ? '. כדי להפוך ערך למחרוזת משתמשים ב-.ToString()' : ''} (CS0030)`, e.ln); }
        case 'bin': { const a = ex(e.l, ctx), b = ex(e.r, ctx), op = e.op;
          if (op === '&&' || op === '||') { if (a !== 'bool' || b !== 'bool') cErr(`${op} מחבר שני תנאים (bool). כאן יש ${a} ו-${b} (CS0019)`, e.ln); return 'bool'; }
          if (op === '+' && (a === 'string' || b === 'string')) { if (a === 'void' || b === 'void') cErr('אי אפשר לחבר ערך של פעולת void', e.ln); return 'string'; }
          if (op === '==' || op === '!=') { if ((isNum(a) && isNum(b)) || a === b || (a === 'null' && b !== 'int') || (b === 'null' && a !== 'int')) return 'bool'; cErr(`אי אפשר להשוות ${a} עם ${b} (CS0019)`, e.ln); }
          if (['<', '>', '<=', '>='].includes(op)) { if (isNum(a) && isNum(b)) return 'bool'; cErr(a === 'string' && b === 'string' ? `אי אפשר להשוות מחרוזות עם ${op}. משתמשים ב-CompareTo, למשל a.CompareTo(b) < 0 (CS0019)` : `אי אפשר להשוות ${a} עם ${b} בעזרת ${op} (CS0019)`, e.ln); }
          if (['&', '|', '^'].includes(op) && a === 'bool' && b === 'bool') return 'bool';
          if (!isNum(a) || !isNum(b)) cErr(`אי אפשר להפעיל ${op} בין ${a} ל-${b} (CS0019)`, e.ln);
          if (['&', '|', '^', '<<', '>>'].includes(op) && (a === 'double' || b === 'double')) cErr(`${op} לא מתאים ל-double`, e.ln);
          return promote(a, b); }
        case 'idx': { const t = ex(e.o, ctx); for (const i of e.ix) { const it = ex(i, ctx); if (!implicitOk(it, 'int') && it !== 'long') cErr(`מיקום במערך צריך להיות מספר שלם (int), לא ${it}${it === 'double' ? '. אפשר להמיר עם (int)' : ''} (CS0266)`, i.ln); }
          if (t === 'string') { if (e.ix.length !== 1) cErr('למחרוזת יש רק מיקום אחד', e.ln); return 'char'; }
          if (/^List<(.+)>$/.test(t)) return t.match(/^List<(.+)>$/)[1];
          if (!isArr(t)) cErr(`אי אפשר להשתמש ב-[ ] על ${t}: זה לא מערך (CS0021)`, e.ln);
          if (rankOf(t) !== e.ix.length) cErr(rankOf(t) === 2 ? 'זה מערך דו-ממדי: צריך שני מיקומים, למשל a[i, j] (CS0022)' : `זה מערך עם ${rankOf(t)} ממדים, אבל נתתם ${e.ix.length} מיקומים (CS0022)`, e.ln);
          return elemOf(t); }
        case 'newarr': { if (e.dims) for (const d of e.dims) { const dt = ex(d, ctx); if (!implicitOk(dt, 'int') && dt !== 'long') cErr(`גודל של מערך צריך להיות מספר שלם, לא ${dt} (CS0266)`, d.ln); }
          if (e.ty) checkType(e.ty, e.ln);
          if (!e.ty) { // new[] { ... }
            const ts = e.init.items.map(i => ex(i, ctx)); let best = ts[0]; for (const t of ts) if (implicitOk(best, t)) best = t; e.ty = best + '[]'; }
          if (e.init) arrInitT(e.init, e.ty, ctx); return e.ty; }
        case 'new': { if (e.ty === 'Random') { e.a.forEach(a => ex(a, ctx)); return 'Random'; } if (e.ty === 'string') { const ts = e.a.map(a => ex(a, ctx)); if (ts[0] !== 'char' || ts[1] !== 'int') cErr('new string צריך תו ומספר: new string(\'*\', 5)', e.ln); return 'string'; }
          if (/^List<(int|double|string|char|bool|long)>$/.test(e.ty)) { e.a.forEach(a => ex(a, ctx)); return e.ty; }
          cErr(`יצירת ${e.ty} עם new עדיין לא נתמכת בכלי ההרצה`, e.ln); }
        case 'mem': return member(e, ctx);
        case 'call': return call(e, ctx);
        case 'ref': return ex(e.e, ctx);
        case 'ainit': cErr('אתחול עם { } מותר רק בהגדרה של מערך', e.ln);
      }
      cErr('ביטוי לא נתמך', e.ln);
    }
    function member(e, ctx) {
      const o = e.o;
      if (o.k === 'id' && !lookup(o.name, ctx)) {
        const s = o.name + '.' + e.name;
        const K = { 'Math.PI': 'double', 'Math.E': 'double', 'int.MaxValue': 'int', 'int.MinValue': 'int', 'long.MaxValue': 'long', 'long.MinValue': 'long', 'double.MaxValue': 'double', 'double.MinValue': 'double', 'double.NaN': 'double', 'double.PositiveInfinity': 'double', 'double.NegativeInfinity': 'double', 'string.Empty': 'string', 'char.MaxValue': 'char', 'char.MinValue': 'char', 'double.Epsilon': 'double' };
        const k2 = s.replace(/^Int32/, 'int').replace(/^Double/, 'double').replace(/^String/, 'string').replace(/^Char/, 'char');
        if (K[k2]) { e.konst = k2; return K[k2]; }
        if (['Console', 'Math', 'Convert', 'Array', 'int', 'double', 'string', 'char', 'long', 'bool'].includes(o.name) || /^[A-Z]/.test(o.name)) cErr(`ל-${o.name} אין ${e.name}${/^[a-z]/.test(e.name) ? '. שימו לב: ב-C# שמות של פעולות ומאפיינים מתחילים באות גדולה' : ''} (CS0117)`, e.ln);
        undef(o, ctx);
      }
      const t = ex(o, ctx);
      if (e.name === 'Length') { if (t === 'string' || isArr(t)) return 'int'; if (/^List</.test(t)) cErr('לרשימה (List) יש Count ולא Length (CS1061)', e.ln); }
      if (e.name === 'Count' && /^List</.test(t)) return 'int';
      if (e.name === 'Length' || e.name === 'length') cErr(e.name === 'length' ? 'ב-C# כותבים Length באות גדולה (CS1061)' : `ל-${t} אין Length (CS1061)`, e.ln);
      cErr(`ל-${t} אין מאפיין בשם ${e.name}${/^[a-z]/.test(e.name) ? '. שימו לב לאות גדולה בהתחלה' : ''}. אולי חסרים סוגריים ()? (CS1061)`, e.ln);
    }
    function argT(e, ctx) { return e.a.map(a => ex(a, ctx)); }
    function call(e, ctx) {
      const f = e.f;
      if (f.k === 'id') { // פעולה של המשתמש
        const ms = M.get(f.name); if (!ms) { const near = [...M.keys()].find(n => n.toLowerCase() === f.name.toLowerCase()); cErr(`אין פעולה בשם ${f.name}${near ? `. אולי התכוונתם ל-${near}?` : ''} (CS0103)`, e.ln); }
        const ts = argT(e, ctx); const cands = ms.filter(m => m.params.length === ts.length || m.params.at(-1)?.params);
        const m = cands.find(m => m.params.every((q, i) => implicitOk(ts[i], q.ty))) || cands.find(m => m.params.at(-1)?.params);
        if (!m) { if (!cands.length) cErr(`הפעולה ${f.name} מקבלת ${ms[0].params.length} פרמטרים, אבל נשלחו ${ts.length} (CS1501)`, e.ln); const mm = cands[0]; const i = mm.params.findIndex((q, i) => !implicitOk(ts[i], q.ty)); cErr(`פרמטר ${i + 1} של ${f.name} צריך להיות ${mm.params[i].ty}, אבל נשלח ${ts[i]} (CS1503)`, e.ln); }
        m.params.forEach((q, i) => { if (q.ref !== (e.a[i]?.k === 'ref')) cErr(q.ref ? `פרמטר ${i + 1} הוא ref: צריך לכתוב ref גם בקריאה (CS1620)` : `פרמטר ${i + 1} לא מוגדר ref (CS1615)`, e.ln); if (q.ref && e.a[i].e.k === 'id') ctx.assigned.add(e.a[i].e.name); });
        if (P.classMode && ctx.method?.isStatic && !m.isStatic) cErr(`הפעולה ${m.name} לא מוגדרת static, ולכן אי אפשר לקרוא לה מ-${ctx.method.name}. הוסיפו static בהגדרה שלה (CS0120)`, e.ln);
        e.m = m; return m.ty;
      }
      if (f.k !== 'mem') cErr('קריאה לא תקינה', e.ln);
      const o = f.o, name = f.name; const ts = argT(e, ctx), n = ts.length;
      const want = (ok, msg) => { if (!ok) cErr(msg + ' (CS1503)', e.ln); };
      if (o.k === 'id' && !lookup(o.name, ctx)) {
        const cls = NORM[o.name] || o.name, s = cls + '.' + name; e.st = s;
        switch (s) {
          case 'Console.WriteLine': case 'Console.Write': if (n === 0 && name === 'Write') cErr('Console.Write צריך ערך להדפסה (CS1501)', e.ln); if (ts.some(t => t === 'void')) cErr('אי אפשר להדפיס תוצאה של פעולת void', e.ln); if (n > 1 && ts[0] !== 'string') cErr('כשיש כמה ערכים, הראשון צריך להיות מחרוזת עם {0}, {1}...', e.ln); return 'void';
          case 'Console.ReadLine': want(n === 0, 'ReadLine לא מקבל ערכים'); return 'string';
          case 'Console.Read': return 'int';
          case 'Console.ReadKey': case 'Console.Clear': case 'Console.Beep': return 'void';
          case 'int.Parse': case 'long.Parse': case 'double.Parse': case 'bool.Parse': case 'char.Parse': want(n === 1 && ts[0] === 'string', `${s} מקבל מחרוזת${ts[0] && ts[0] !== 'string' ? `, אבל נשלח ${ts[0]}. אם זה כבר מספר, לא צריך Parse` : ''}`); return cls;
          case 'int.TryParse': case 'double.TryParse': cErr('TryParse צריך out, שעדיין לא נתמך. השתמשו ב-Parse', e.ln);
          case 'Convert.ToInt32': case 'Convert.ToInt64': case 'Convert.ToDouble': case 'Convert.ToString': case 'Convert.ToChar': case 'Convert.ToBoolean': want(n === 1, `${s} מקבל ערך אחד`); return { ToInt32: 'int', ToInt64: 'long', ToDouble: 'double', ToString: 'string', ToChar: 'char', ToBoolean: 'bool' }[name];
          case 'Math.Abs': want(n === 1 && isNum(ts[0]), 'Math.Abs מקבל מספר'); return ts[0] === 'char' ? 'int' : ts[0];
          case 'Math.Max': case 'Math.Min': want(n === 2 && isNum(ts[0]) && isNum(ts[1]), `${s} מקבל שני מספרים`); return promote(ts[0], ts[1]);
          case 'Math.Pow': want(n === 2 && ts.every(isNum), 'Math.Pow מקבל שני מספרים'); return 'double';
          case 'Math.Sqrt': case 'Math.Floor': case 'Math.Ceiling': case 'Math.Truncate': case 'Math.Sin': case 'Math.Cos': case 'Math.Tan': case 'Math.Log10': case 'Math.Exp': case 'Math.Cbrt': case 'Math.Atan': case 'Math.Asin': case 'Math.Acos': want(n === 1 && isNum(ts[0]), `${s} מקבל מספר`); return 'double';
          case 'Math.Log': want((n === 1 || n === 2) && ts.every(isNum), 'Math.Log מקבל מספר'); return 'double';
          case 'Math.Round': want((n === 1 || n === 2) && ts.every(isNum), 'Math.Round מקבל מספר (ואפשר גם מספר ספרות)'); return 'double';
          case 'Math.Sign': return 'int';
          case 'char.IsDigit': case 'char.IsLetter': case 'char.IsUpper': case 'char.IsLower': case 'char.IsLetterOrDigit': case 'char.IsWhiteSpace': case 'char.IsPunctuation': want(n === 1 && ts[0] === 'char', `${s} מקבל תו (char)`); return 'bool';
          case 'char.ToUpper': case 'char.ToLower': want(n === 1 && ts[0] === 'char', `${s} מקבל תו (char)`); return 'char';
          case 'string.IsNullOrEmpty': case 'string.IsNullOrWhiteSpace': return 'bool';
          case 'string.Join': want(n >= 2, 'string.Join מקבל מפריד ומערך'); return 'string';
          case 'string.Concat': return 'string';
          case 'string.Format': want(n >= 1 && ts[0] === 'string', 'string.Format מקבל מחרוזת פורמט'); return 'string';
          case 'string.Compare': return 'int';
          case 'Array.Sort': case 'Array.Reverse': case 'Array.Clear': want(n >= 1 && isArr(ts[0]), `${s} מקבל מערך`); return 'void';
          case 'Array.IndexOf': want(n === 2 && isArr(ts[0]), 'Array.IndexOf מקבל מערך וערך'); return 'int';
          case 'Array.Copy': return 'void';
          case 'Thread.Sleep': return 'void';
        }
        if (M.has(name) && ['Program'].includes(o.name)) { e.f = { k: 'id', name, ln: f.ln }; return call(e, ctx); }
        const known = { Console: 'WriteLine, Write, ReadLine', Math: 'Abs, Max, Min, Pow, Sqrt, Round, Floor, Ceiling', Convert: 'ToInt32, ToDouble, ToString' }[o.name];
        cErr(`ל-${o.name} אין ${name}${known ? `. יש למשל: ${known}` : ''}${/^[a-z]/.test(name) || /Writeline|Readline/.test(name) ? ' (שימו לב לאותיות גדולות)' : ''} (CS0117)`, e.ln);
      }
      const t = ex(o, ctx); e.ot = t;
      if (name === 'ToString') { if (n === 1) want(ts[0] === 'string', 'ToString מקבל מחרוזת פורמט, למשל "F2"'); return 'string'; }
      if (name === 'Equals') return 'bool';
      if (name === 'GetType') return 'string';
      if (name === 'CompareTo') return 'int';
      if (t === 'string') {
        const S = { Substring: 'string', IndexOf: 'int', LastIndexOf: 'int', Contains: 'bool', StartsWith: 'bool', EndsWith: 'bool', ToUpper: 'string', ToLower: 'string', Trim: 'string', TrimStart: 'string', TrimEnd: 'string', Replace: 'string', Split: 'string[]', Insert: 'string', Remove: 'string', PadLeft: 'string', PadRight: 'string', ToCharArray: 'char[]', Reverse: 'string' };
        if (S[name]) { if (name === 'Substring') want((n === 1 || n === 2) && ts.every(x => implicitOk(x, 'int')), 'Substring מקבל מיקום התחלה (ואורך)'); return S[name]; }
        if (name === 'Length') cErr('Length הוא מאפיין ולא פעולה: כותבים s.Length בלי סוגריים (CS1955)', e.ln);
      }
      if (isArr(t)) {
        if (name === 'GetLength') { want(n === 1, 'GetLength מקבל מספר ממד (0 או 1)'); return 'int'; }
        if (['Sum', 'Max', 'Min'].includes(name)) return elemOf(t) === 'char' ? 'int' : elemOf(t);
        if (name === 'Average') return 'double';
        if (name === 'Contains') return 'bool';
        if (name === 'Length') cErr('Length הוא מאפיין ולא פעולה: כותבים arr.Length בלי סוגריים (CS1955)', e.ln);
        if (name === 'Count') return 'int';
      }
      if (/^List<(.+)>$/.test(t)) { const et = t.match(/^List<(.+)>$/)[1];
        const L = { Add: 'void', Remove: 'bool', RemoveAt: 'void', Insert: 'void', Clear: 'void', Contains: 'bool', IndexOf: 'int', Sort: 'void', Reverse: 'void', ToArray: et + '[]', Sum: et, Max: et, Min: et, Average: 'double', Count: 'int' };
        if (L[name]) { if (name === 'Add' || name === 'Insert') { const vt = ts.at(-1); if (!implicitOk(vt, et)) cErr(`ברשימה של ${et} אי אפשר להוסיף ${vt} (CS1503)`, e.ln); } return L[name]; } }
      if (t === 'Random') { if (name === 'Next') { want(n <= 2 && ts.every(x => implicitOk(x, 'int')), 'Next מקבל מספרים שלמים'); return 'int'; } if (name === 'NextDouble') return 'double'; }
      cErr(`ל-${t} אין פעולה בשם ${name}${/^[a-z]/.test(name) ? ' (שימו לב לאות גדולה בהתחלה)' : ''} (CS1061)`, e.ln);
    }
  }
  function returns(s) { if (!s) return false; switch (s.k) { case 'ret': case 'throw': return true; case 'block': return s.b.some(returns); case 'if': return !!s.el && returns(s.th) && returns(s.el);
    case 'while': return s.c.k === 'lit' && s.c.v === true && !hasBreak(s.b); case 'for': return !s.c && !hasBreak(s.b); case 'do': return returns(s.b); case 'switch': return s.secs.some(x => x.labels.includes(null)) && s.secs.every(x => !x.b.length || returns({ k: 'block', b: x.b.filter(y => y.k !== 'break') }) ); } return false; }
  function hasBreak(s) { if (!s) return false; if (s.k === 'break') return true; if (s.k === 'block') return s.b.some(hasBreak); if (s.k === 'if') return hasBreak(s.th) || hasBreak(s.el); return false; }

  /* ===== exec ===== */
  function exec(P) {
    const G = new Map(); for (const f of P.fields) G.set(f.name, { v: defVal(f.ty) });
    const rnd = () => Math.random();
    for (const f of P.fields) if (f.init) G.get(f.name).v = f.init.k === 'ainit' ? mkInit(f.init, f.ty, null) : conv(ev(f.init, null), f.init.t, f.ty);
    let depth = 0;
    if (P.classMode) { const main = P.M.get('Main')[0]; invoke(main, main.params.length ? [{ a: [], t: 'string' }] : [], null); }
    else { const env = { vars: new Map(), up: null }; runList(P.stmts, env); }

    function defVal(t) { if (t === 'bool') return false; if (t === 'string' || isArr(t) || t === 'Random' || /^List</.test(t)) return null; return 0; }
    function tick(ln) { if (++steps > maxSteps) rErr('התוכנית רצה יותר מדי זמן ועצרנו אותה. אולי יש לולאה שלא נגמרת? בדקו את תנאי העצירה', ln); }
    function find(env, name) { for (let e = env; e; e = e.up) if (e.vars.has(name)) return e.vars.get(name); return G.get(name); }
    function invoke(m, argv, refs) { if (++depth > 1500) { depth = 0; rErr(`הפעולה ${m.name} קוראת לעצמה יותר מדי פעמים. חסר תנאי עצירה ברקורסיה? (StackOverflowException)`, m.ln); }
      const env = { vars: new Map(), up: null }; m.params.forEach((q, i) => env.vars.set(q.name, refs?.[i] || { v: argv[i] }));
      try { runList(m.body.b, env); } catch (x) { if (x instanceof Ret) { depth--; return x.v; } throw x; }
      depth--; return undefined; }
    function runList(list, env) { for (const s of list) run(s, env); }
    function run(s, env) {
      tick(s.ln);
      switch (s.k) {
        case 'block': runList(s.b, { vars: new Map(), up: env }); return;
        case 'empty': return;
        case 'decl': for (const v of s.vars) env.vars.set(v.name, { v: v.init ? (v.init.k === 'ainit' ? mkInit(v.init, v.ty, env) : conv(ev(v.init, env), v.init.t, v.ty)) : defVal(v.ty) }); return;
        case 'expr': ev(s.e, env); return;
        case 'if': if (ev(s.c, env)) run(s.th, { vars: new Map(), up: env }); else if (s.el) run(s.el, { vars: new Map(), up: env }); return;
        case 'while': while (ev(s.c, env)) { tick(s.ln); try { run(s.b, { vars: new Map(), up: env }); } catch (x) { if (x === BRK) break; if (x === CNT) continue; throw x; } } return;
        case 'do': do { tick(s.ln); try { run(s.b, { vars: new Map(), up: env }); } catch (x) { if (x === BRK) break; if (x === CNT) continue; throw x; } } while (ev(s.c, env)); return;
        case 'for': { const fe = { vars: new Map(), up: env }; for (const i of s.init) run(i, fe);
          for (; s.c ? ev(s.c, fe) : true; s.it.forEach(e => ev(e, fe))) { tick(s.ln); try { run(s.b, { vars: new Map(), up: fe }); } catch (x) { if (x === BRK) break; if (x === CNT) continue; throw x; } } return; }
        case 'foreach': { const c = ev(s.e, env); if (c === null) rErr('המערך הוא null (NullReferenceException)', s.ln); const items = typeof c === 'string' ? [...c].map(ch => ch.charCodeAt(0)) : c.list ? [...c.a] : c.a;
          for (const it of items) { tick(s.ln); const fe = { vars: new Map([[s.name, { v: it }]]), up: env }; try { run(s.b, fe); } catch (x) { if (x === BRK) break; if (x === CNT) continue; throw x; } } return; }
        case 'switch': { const v = ev(s.e, env); let sec = s.secs.find(x => x.labels.some(l => l && ev(l, env) === v)) || s.secs.find(x => x.labels.includes(null));
          if (!sec) return; let i = s.secs.indexOf(sec); while (!s.secs[i].b.length && i < s.secs.length - 1) i++;
          try { runList(s.secs[i].b, { vars: new Map(), up: env }); } catch (x) { if (x === BRK) return; throw x; } return; }
        case 'break': throw BRK;
        case 'continue': throw CNT;
        case 'ret': throw new Ret(s.e ? conv(ev(s.e, env), s.e.t, curRet(s)) : undefined);
        case 'throw': rErr('התוכנית זרקה חריגה (throw)' + (s.e?.k === 'new' && s.e.a[0]?.k === 'lit' ? ': ' + s.e.a[0].v : ''), s.ln);
      }
    }
    function curRet(s) { return s.e.t; }
    function conv(v, from, to) { if (to === 'double' && from !== 'double' && typeof v === 'number') return v; if (to === 'int' && from === 'char') return v; return v; }
    function mkArr(ty, dims, ln) { const et = elemOf(ty); for (const d of dims) if (d < 0) rErr(`גודל מערך לא יכול להיות שלילי (${d}) (OverflowException)`, ln);
      if (dims.length === 1) return { a: Array.from({ length: dims[0] }, () => defVal(et)), dims, t: ty };
      const total = dims.reduce((a, b) => a * b, 1); if (total > 5e6) rErr('המערך גדול מדי', ln); return { a: Array.from({ length: total }, () => defVal(et)), dims, t: ty }; }
    function mkInit(node, ty, env) { const r = rankOf(ty), et = elemOf(ty);
      if (r === 1) return { a: node.items.map(it => it.k === 'ainit' ? mkInit(it, et, env) : ev(it, env)), dims: [node.items.length], t: ty };
      const rows = node.items, cols = rows[0]?.items.length || 0; if (rows.some(x => x.items.length !== cols)) rErr('בכל השורות של מערך דו-ממדי צריך להיות אותו מספר ערכים', node.ln);
      const a = []; for (const row of rows) for (const it of row.items) a.push(ev(it, env)); return { a, dims: [rows.length, cols], t: ty }; }
    function flat(arr, ix, ln) { if (arr === null) rErr('המערך עדיין לא נוצר (null). צריך new לפני השימוש (NullReferenceException)', ln);
      if (ix.length === 1) { const i = ix[0]; if (i < 0 || i >= arr.a.length) rErr(`המיקום ${i} מחוץ למערך: יש בו ${arr.a.length} תאים, מ-0 עד ${arr.a.length - 1} (IndexOutOfRangeException)`, ln); return i; }
      let k = 0; ix.forEach((i, d) => { if (i < 0 || i >= arr.dims[d]) rErr(`המיקום ${i} בממד ${d} מחוץ למערך (גודל ${arr.dims[d]}) (IndexOutOfRangeException)`, ln); k = k * arr.dims[d] + i; }); return k; }
    function ref(e, env) { // מחזיר {get,set}
      if (e.k === 'id') { const c = find(env, e.name); return { get: () => c.v, set: v => { c.v = v; }, cell: c }; }
      if (e.k === 'idx') { const o = ev(e.o, env), ix = e.ix.map(i => ev(i, env));
        if (o && o.list) { const i = ix[0]; const chk = () => { if (i < 0 || i >= o.a.length) rErr(`המיקום ${i} מחוץ לרשימה (יש ${o.a.length} איברים) (ArgumentOutOfRangeException)`, e.ln); }; return { get: () => { chk(); return o.a[i]; }, set: v => { chk(); o.a[i] = v; } }; }
        const k = flat(o, ix, e.ln); return { get: () => o.a[k], set: v => { o.a[k] = v; } }; }
      rErr('לא אפשר לשנות את זה', e.ln); }
    function fix(v, t) { if (t === 'int') return v | 0; if (t === 'char') return v & 0xFFFF; if (t === 'long') return Math.trunc(v); return v; }
    function arith(op, a, b, t, ln) {
      switch (op) {
        case '+': return t === 'int' ? (a + b) | 0 : a + b;
        case '-': return t === 'int' ? (a - b) | 0 : a - b;
        case '*': return t === 'int' ? Math.imul(a, b) : a * b;
        case '/': if (t !== 'double') { if (b === 0) rErr('חלוקה ב-0 של מספרים שלמים (DivideByZeroException)', ln); return t === 'int' ? (a / b) | 0 : Math.trunc(a / b); } return a / b;
        case '%': if (t !== 'double' && b === 0) rErr('שארית חלוקה ב-0 (DivideByZeroException)', ln); return t === 'int' ? (a % b) | 0 : a % b;
        case '&': return a & b; case '|': return a | b; case '^': return a ^ b; case '<<': return a << b; case '>>': return a >> b;
      } }
    function str(v, t) { return fmtVal(v, t); }
    function ev(e, env) {
      switch (e.k) {
        case 'lit': return e.v;
        case 'istr': return e.parts.map(q => { if (typeof q === 'string') return q; let s = fmtSpec(ev(q.e, env), q.e.t, q.fmt, e.ln); if (q.al) { const w = ev(q.al, env); s = w < 0 ? s.padEnd(-w) : s.padStart(w); } return s; }).join('');
        case 'id': return find(env, e.name).v;
        case 'assign': { const r = ref(e.l, env);
          if (e.op === '=') { const v = ev(e.r, env); r.set(fixTo(v, e.r.t, e.t)); return r.get(); }
          const op = e.op.slice(0, -1), cur = r.get(), rv = ev(e.r, env);
          if (op === '+' && e.t === 'string') { r.set(str(cur, 'string') + str(rv, e.r.t)); return r.get(); }
          const pt = promote(e.t, e.r.t); r.set(fix(arith(op, cur, rv, pt, e.ln), e.t)); return r.get(); }
        case 'inc': { const r = ref(e.e, env), cur = r.get(), nv = fix(cur + (e.op === '++' ? 1 : -1), e.t); r.set(nv); return e.pre ? nv : cur; }
        case 'cond': return ev(e.c, env) ? ev(e.a, env) : ev(e.b, env);
        case 'coal': { const v = ev(e.l, env); return v ?? ev(e.r, env); }
        case 'un': { const v = ev(e.e, env); if (e.op === '!') return !v; if (e.op === '-') return e.t === 'int' ? (-v) | 0 : -v; if (e.op === '~') return ~v; return v; }
        case 'cast': { const v = ev(e.e, env), from = e.e.t, to = e.ty; if (!isNum(to)) return v;
          if (to === 'int') { if (from === 'double') { if (!Number.isFinite(v)) return -2147483648; return Math.trunc(v) | 0; } return v | 0; }
          if (to === 'long') return Math.trunc(v); if (to === 'char') return Math.trunc(v) & 0xFFFF; return v; }
        case 'bin': { const op = e.op;
          if (op === '&&') return ev(e.l, env) && ev(e.r, env);
          if (op === '||') return ev(e.l, env) || ev(e.r, env);
          const a = ev(e.l, env), b = ev(e.r, env), at = e.l.t, bt = e.r.t;
          if (e.t === 'string') return str(a, at) + str(b, bt);
          if (op === '==') return a === b; if (op === '!=') return a !== b;
          if (op === '<') return a < b; if (op === '>') return a > b; if (op === '<=') return a <= b; if (op === '>=') return a >= b;
          if (e.t === 'bool') { if (op === '&') return a && b; if (op === '|') return a || b; if (op === '^') return a !== b; }
          return arith(op, a, b, e.t, e.ln); }
        case 'idx': { const o = ev(e.o, env); if (e.o.t === 'string') { if (o === null) rErr('המחרוזת היא null (NullReferenceException)', e.ln); const i = ev(e.ix[0], env); if (i < 0 || i >= o.length) rErr(`המיקום ${i} מחוץ למחרוזת: יש בה ${o.length} תווים, מ-0 עד ${o.length - 1} (IndexOutOfRangeException)`, e.ln); return o.charCodeAt(i); }
          return ref(e, env).get(); }
        case 'newarr': { if (e.dims) { const arr = mkArr(e.ty, e.dims.map(d => ev(d, env)), e.ln); if (e.init) { const i = mkInit(e.init, e.ty, env); if (i.a.length !== arr.a.length) rErr('מספר הערכים באתחול לא מתאים לגודל המערך', e.ln); return i; } return arr; } return mkInit(e.init, e.ty, env); }
        case 'new': { if (e.ty === 'Random') return { rnd: true }; if (e.ty === 'string') { const c = ev(e.a[0], env), n = ev(e.a[1], env); return String.fromCharCode(c).repeat(Math.max(0, n)); }
          if (/^List</.test(e.ty)) { const et = e.ty.match(/^List<(.+)>$/)[1]; const init = e.a[0] && isArr(e.a[0].t) ? [...ev(e.a[0], env).a] : []; return { list: true, a: init, et }; } return null; }
        case 'mem': return mem(e, env);
        case 'call': return callE(e, env);
        case 'ref': return ev(e.e, env);
      }
      rErr('ביטוי לא נתמך', e.ln);
    }
    function fixTo(v, from, to) { if (to === 'double' || to === 'long') return v; return v; }
    function mem(e, env) { if (e.konst) return { 'Math.PI': Math.PI, 'Math.E': Math.E, 'int.MaxValue': 2147483647, 'int.MinValue': -2147483648, 'long.MaxValue': 9007199254740991, 'long.MinValue': -9007199254740991, 'double.MaxValue': Number.MAX_VALUE, 'double.MinValue': -Number.MAX_VALUE, 'double.NaN': NaN, 'double.PositiveInfinity': Infinity, 'double.NegativeInfinity': -Infinity, 'string.Empty': '', 'char.MaxValue': 65535, 'char.MinValue': 0, 'double.Epsilon': Number.MIN_VALUE }[e.konst];
      const o = ev(e.o, env); if (o === null) rErr(`${e.o.t === 'string' ? 'המחרוזת' : 'המערך'} הוא null, ולכן אין לו ${e.name} (NullReferenceException)`, e.ln);
      if (e.name === 'Length') return typeof o === 'string' ? o.length : o.a.length; if (e.name === 'Count') return o.a.length; }
    function callE(e, env) {
      if (e.m) { const m = e.m; const refs = []; const argv = m.params.map((q, i) => { const a = e.a[i]; if (q.ref) { refs[i] = ref(a.e, env).cell || (() => { const r = ref(a.e, env); return { get v() { return r.get(); }, set v(x) { r.set(x); } }; })(); return refs[i].v; }
          if (q.params) return { a: e.a.slice(i).map(x => ev(x, env)), dims: [e.a.length - i], t: q.ty };
          return ev(a, env); }); return invoke(m, argv, refs); }
      const A = () => e.a.map(a => ev(a, env));
      if (e.st) { const a = A(), ts = e.a.map(x => x.t);
        switch (e.st) {
          case 'Console.WriteLine': write((a.length > 1 ? composite(a[0], a.slice(1).map((v, i) => ({ v, t: ts[i + 1] })), e.ln) : a.length ? str(a[0], ts[0]) : '') + '\n'); return;
          case 'Console.Write': write(a.length > 1 ? composite(a[0], a.slice(1).map((v, i) => ({ v, t: ts[i + 1] })), e.ln) : str(a[0], ts[0])); return;
          case 'Console.ReadLine': return inPos < inLines.length ? inLines[inPos++] : null;
          case 'Console.Read': { const l = inPos < inLines.length ? inLines[inPos] : null; if (l === null) return -1; const c = l.charCodeAt(0); inLines[inPos] = l.slice(1); if (!inLines[inPos]) inPos++; return Number.isNaN(c) ? 10 : c; }
          case 'Console.ReadKey': case 'Console.Clear': case 'Console.Beep': case 'Thread.Sleep': return;
          case 'int.Parse': return parseIntStrict(a[0], e.ln, 'int'); case 'long.Parse': return parseIntStrict(a[0], e.ln, 'long');
          case 'double.Parse': return parseDbl(a[0], e.ln);
          case 'bool.Parse': { const t = String(a[0]).trim().toLowerCase(); if (t !== 'true' && t !== 'false') rErr(`"${a[0]}" הוא לא True או False (FormatException)`, e.ln); return t === 'true'; }
          case 'char.Parse': if (String(a[0]).length !== 1) rErr(`"${a[0]}" הוא לא תו אחד (FormatException)`, e.ln); return String(a[0]).charCodeAt(0);
          case 'Convert.ToInt32': case 'Convert.ToInt64': { const v = a[0], t = ts[0]; if (t === 'string') return parseIntStrict(v, e.ln, e.st.endsWith('32') ? 'int' : 'long'); if (t === 'double') return bankers(v); if (t === 'bool') return v ? 1 : 0; return v; }
          case 'Convert.ToDouble': return ts[0] === 'string' ? parseDbl(a[0], e.ln) : ts[0] === 'bool' ? (a[0] ? 1 : 0) : a[0];
          case 'Convert.ToString': return str(a[0], ts[0]);
          case 'Convert.ToChar': return ts[0] === 'string' ? (String(a[0]).length === 1 ? a[0].charCodeAt(0) : rErr('המחרוזת צריכה להיות תו אחד (FormatException)', e.ln)) : a[0] & 0xFFFF;
          case 'Convert.ToBoolean': return ts[0] === 'string' ? String(a[0]).trim().toLowerCase() === 'true' : !!a[0];
          case 'Math.Abs': { const r = Math.abs(a[0]); return e.t === 'int' ? r | 0 : r; }
          case 'Math.Max': return Math.max(a[0], a[1]); case 'Math.Min': return Math.min(a[0], a[1]);
          case 'Math.Pow': return a[0] ** a[1]; case 'Math.Sqrt': return Math.sqrt(a[0]);
          case 'Math.Floor': return Math.floor(a[0]); case 'Math.Ceiling': return Math.ceil(a[0]); case 'Math.Truncate': return Math.trunc(a[0]);
          case 'Math.Round': return bankers(a[0], a[1] || 0);
          case 'Math.Sign': return Math.sign(a[0]);
          case 'Math.Sin': return Math.sin(a[0]); case 'Math.Cos': return Math.cos(a[0]); case 'Math.Tan': return Math.tan(a[0]); case 'Math.Atan': return Math.atan(a[0]); case 'Math.Asin': return Math.asin(a[0]); case 'Math.Acos': return Math.acos(a[0]);
          case 'Math.Log': return a.length === 2 ? Math.log(a[0]) / Math.log(a[1]) : Math.log(a[0]); case 'Math.Log10': return Math.log10(a[0]); case 'Math.Exp': return Math.exp(a[0]); case 'Math.Cbrt': return Math.cbrt(a[0]);
          case 'char.IsDigit': return /[0-9]/.test(String.fromCharCode(a[0])); case 'char.IsLetter': return /\p{L}/u.test(String.fromCharCode(a[0]));
          case 'char.IsUpper': { const c = String.fromCharCode(a[0]); return c !== c.toLowerCase(); } case 'char.IsLower': { const c = String.fromCharCode(a[0]); return c !== c.toUpperCase(); }
          case 'char.IsLetterOrDigit': return /[\p{L}0-9]/u.test(String.fromCharCode(a[0])); case 'char.IsWhiteSpace': return /\s/.test(String.fromCharCode(a[0])); case 'char.IsPunctuation': return /\p{P}/u.test(String.fromCharCode(a[0]));
          case 'char.ToUpper': return String.fromCharCode(a[0]).toUpperCase().charCodeAt(0); case 'char.ToLower': return String.fromCharCode(a[0]).toLowerCase().charCodeAt(0);
          case 'string.IsNullOrEmpty': return a[0] === null || a[0] === ''; case 'string.IsNullOrWhiteSpace': return a[0] === null || !String(a[0]).trim();
          case 'string.Join': { const arr = a[1] && (a[1].a || a[1].list) ? a[1].a : a.slice(1); const et = a[1] && a[1].a ? elemOf(ts[1]) || a[1].et : ts[1]; return arr.map((v, i) => str(v, a[1] && a[1].a ? (ts[1].endsWith(']') ? elemOf(ts[1]) : a[1].et) : ts[i + 1])).join(str(a[0], ts[0])); }
          case 'string.Concat': return a.map((v, i) => str(v, ts[i])).join('');
          case 'string.Format': return composite(a[0], a.slice(1).map((v, i) => ({ v, t: ts[i + 1] })), e.ln);
          case 'string.Compare': return a[0] < a[1] ? -1 : a[0] > a[1] ? 1 : 0;
          case 'Array.Sort': { const arr = a[0]; if (!arr) rErr('המערך הוא null', e.ln); elemOf(ts[0]) === 'string' ? arr.a.sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)) : arr.a.sort((x, y) => x - y); return; }
          case 'Array.Reverse': a[0].a.reverse(); return;
          case 'Array.Clear': a[0].a.fill(defVal(elemOf(ts[0]))); return;
          case 'Array.IndexOf': return a[0].a.indexOf(a[1]);
          case 'Array.Copy': { const [src, dst, n] = a.length === 3 ? [a[0], a[1], a[2]] : [a[0], a[2], a[4]]; for (let i = 0; i < n; i++) dst.a[(a.length === 5 ? a[3] : 0) + i] = src.a[(a.length === 5 ? a[1] : 0) + i]; return; }
        } }
      const o = ev(e.f.o, env), name = e.f.name, ot = e.ot, a = A(), ts = e.a.map(x => x.t);
      if (o === null && name !== 'Equals') rErr(`${ot === 'string' ? 'המחרוזת' : 'הערך'} הוא null, ולכן אי אפשר לקרוא ל-${name} (NullReferenceException)`, e.ln);
      if (name === 'ToString') return a.length ? fmtSpec(o, ot, a[0], e.ln) : str(o, ot);
      if (name === 'Equals') return o === a[0];
      if (name === 'CompareTo') return o < a[0] ? -1 : o > a[0] ? 1 : 0;
      if (name === 'GetType') return 'System.' + ot;
      if (ot === 'string') { const s = o;
        const chkI = (i, max, what) => { if (i < 0 || i > max) rErr(`${what} ${i} מחוץ למחרוזת באורך ${s.length} (ArgumentOutOfRangeException)`, e.ln); };
        switch (name) {
          case 'Substring': { const st = a[0]; chkI(st, s.length, 'מיקום ההתחלה'); if (a.length === 1) return s.slice(st); if (a[1] < 0 || st + a[1] > s.length) rErr(`Substring(${st}, ${a[1]}) חורג מסוף המחרוזת (אורך ${s.length}) (ArgumentOutOfRangeException)`, e.ln); return s.substr(st, a[1]); }
          case 'IndexOf': return s.indexOf(ts[0] === 'char' ? String.fromCharCode(a[0]) : a[0], a[1] || 0);
          case 'LastIndexOf': return s.lastIndexOf(ts[0] === 'char' ? String.fromCharCode(a[0]) : a[0]);
          case 'Contains': return s.includes(ts[0] === 'char' ? String.fromCharCode(a[0]) : a[0]);
          case 'StartsWith': return s.startsWith(ts[0] === 'char' ? String.fromCharCode(a[0]) : a[0]); case 'EndsWith': return s.endsWith(ts[0] === 'char' ? String.fromCharCode(a[0]) : a[0]);
          case 'ToUpper': return s.toUpperCase(); case 'ToLower': return s.toLowerCase();
          case 'Trim': return s.trim(); case 'TrimStart': return s.trimStart(); case 'TrimEnd': return s.trimEnd();
          case 'Replace': { const f = ts[0] === 'char' ? String.fromCharCode(a[0]) : a[0], r = ts[1] === 'char' ? String.fromCharCode(a[1]) : a[1]; return s.split(f).join(r); }
          case 'Split': { const seps = a.length ? a.map((v, i) => ts[i] === 'char' ? String.fromCharCode(v) : v) : [' ']; let parts = [s]; for (const sp of seps) parts = parts.flatMap(x => x.split(sp)); return { a: parts, dims: [parts.length], t: 'string[]' }; }
          case 'Insert': return s.slice(0, a[0]) + a[1] + s.slice(a[0]);
          case 'Remove': chkI(a[0], s.length, 'המיקום'); return a.length === 1 ? s.slice(0, a[0]) : s.slice(0, a[0]) + s.slice(a[0] + a[1]);
          case 'PadLeft': return s.padStart(a[0], a.length > 1 ? String.fromCharCode(a[1]) : ' '); case 'PadRight': return s.padEnd(a[0], a.length > 1 ? String.fromCharCode(a[1]) : ' ');
          case 'ToCharArray': return { a: [...s].map(c => c.charCodeAt(0)), dims: [s.length], t: 'char[]' };
        } }
      if (o && o.list) { const L = o.a;
        switch (name) {
          case 'Add': L.push(a[0]); return; case 'Remove': { const i = L.indexOf(a[0]); if (i >= 0) L.splice(i, 1); return i >= 0; }
          case 'RemoveAt': if (a[0] < 0 || a[0] >= L.length) rErr(`המיקום ${a[0]} מחוץ לרשימה (ArgumentOutOfRangeException)`, e.ln); L.splice(a[0], 1); return;
          case 'Insert': L.splice(a[0], 0, a[1]); return; case 'Clear': L.length = 0; return; case 'Contains': return L.includes(a[0]); case 'IndexOf': return L.indexOf(a[0]);
          case 'Sort': o.et === 'string' ? L.sort() : L.sort((x, y) => x - y); return; case 'Reverse': L.reverse(); return;
          case 'ToArray': return { a: [...L], dims: [L.length], t: o.et + '[]' };
          case 'Sum': return L.reduce((x, y) => x + y, 0); case 'Max': if (!L.length) rErr('הרשימה ריקה (InvalidOperationException)', e.ln); return Math.max(...L); case 'Min': if (!L.length) rErr('הרשימה ריקה (InvalidOperationException)', e.ln); return Math.min(...L);
          case 'Average': if (!L.length) rErr('הרשימה ריקה (InvalidOperationException)', e.ln); return L.reduce((x, y) => x + y, 0) / L.length; case 'Count': return L.length;
        } }
      if (o && o.a) { const arr = o.a;
        switch (name) {
          case 'GetLength': { const d = a[0]; if (d < 0 || d >= o.dims.length) rErr(`למערך אין ממד ${d} (IndexOutOfRangeException)`, e.ln); return o.dims[d]; }
          case 'Sum': return arr.reduce((x, y) => x + y, 0); case 'Max': if (!arr.length) rErr('המערך ריק (InvalidOperationException)', e.ln); return Math.max(...arr); case 'Min': if (!arr.length) rErr('המערך ריק (InvalidOperationException)', e.ln); return Math.min(...arr);
          case 'Average': if (!arr.length) rErr('המערך ריק (InvalidOperationException)', e.ln); return arr.reduce((x, y) => x + y, 0) / arr.length;
          case 'Contains': return arr.includes(a[0]); case 'Count': return arr.length;
        } }
      if (o && o.rnd) { if (name === 'Next') { if (a.length === 0) return Math.floor(rnd() * 2147483647); if (a.length === 1) { if (a[0] < 0) rErr('Next לא מקבל מספר שלילי', e.ln); return Math.floor(rnd() * a[0]); } if (a[0] > a[1]) rErr('ב-Next(min, max) צריך min קטן או שווה ל-max (ArgumentOutOfRangeException)', e.ln); return a[0] + Math.floor(rnd() * (a[1] - a[0])); } if (name === 'NextDouble') return rnd(); }
      rErr(`הפעולה ${name} לא נתמכת`, e.ln);
    }
  }
}

// עזר: השוואת פלט לפלט מצופה, בלי להתחשב ברווחים בסוף שורות ובשורות ריקות בסוף
export const sameOut = (a, b) => { const n = s => String(s ?? '').replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, ''); return n(a) === n(b); };
