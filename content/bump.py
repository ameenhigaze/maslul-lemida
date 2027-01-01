# מעדכן את מספר הגרסה בכל הקבצים, כדי שהטלפונים יורידו את הגרסה החדשה ולא יציגו עותק ישן.
# הרצה אחרי כל שינוי: python3 content/bump.py
import os, re, time
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
v = time.strftime('%Y%m%d%H%M')
def edit(name, f):
    p = os.path.join(root, name); s = open(p, encoding='utf-8').read(); n = f(s)
    open(p, 'w', encoding='utf-8').write(n)
# ייבוא מקומי: './x.js' או './x.js?v=...'
imp = lambda s: re.sub(r"""((?:from |import\()'\./(?!vendor/)[\w/.-]+?\.js)(\?v=\w+)?'""", lambda m: f"{m.group(1)}?v={v}'", s)
# ספריית Firebase: אותה כתובת בכל הקבצים (כדי שתיטען פעם אחת), עם טביעת התוכן שלה,
# כדי שטלפון לא ישתמש בעותק ישן אחרי עדכון של הספרייה
import hashlib
vh = hashlib.md5(open(os.path.join(root, 'vendor', 'firebase.js'), 'rb').read()).hexdigest()[:10]
ven = lambda s: re.sub(r"from '\./vendor/firebase\.js(\?h=\w+)?'", f"from './vendor/firebase.js?h={vh}'", s)
for f in ('ai.js', 'board.js'): edit(f, ven)
edit('app.js', lambda s: ven(imp(s)))
edit('pneu/cylinder.html', imp)
edit('index.html', lambda s: re.sub(r'(src="app\.js|href="style\.css)(\?v=\w+)?"', lambda m: f'{m.group(1)}?v={v}"', re.sub(r"const V = '\w*'", f"const V = '{v}'", s)))
open(os.path.join(root, 'version.txt'), 'w').write(v)
# רשימת הקבצים שנשמרים בטלפון (פתיחה מהירה, וגם בלי אינטרנט)
vend = f'vendor/firebase.js?h={vh}'
core = ['./', 'style.css?v=' + v, 'app.js?v=' + v, vend, 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-180.png'] + \
  [f'{m}.js?v={v}' for m in ('firebase-config', 'kinds', 'courses', 'figs', 'sims', 'art', 'practice', 'ai', 'upload', 'board', 'pneu/symbols', 'pneu/predict', 'csharp')]
import json
edit('sw.js', lambda s: re.sub(r"const CORE = \[.*?\];", lambda m: 'const CORE = ' + json.dumps(core) + ';', re.sub(r"const V = '\w*'", f"const V = '{v}'", s), flags=re.S))
print('version', v)
