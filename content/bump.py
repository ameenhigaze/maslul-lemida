# מעדכן את מספר הגרסה בכל הקבצים, כדי שהטלפונים יורידו את הגרסה החדשה ולא יציגו עותק ישן.
# הרצה אחרי כל שינוי: python3 content/bump.py
import os, re, time
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
v = time.strftime('%Y%m%d%H%M')
def edit(name, f):
    p = os.path.join(root, name); s = open(p, encoding='utf-8').read(); n = f(s)
    open(p, 'w', encoding='utf-8').write(n)
# ייבוא מקומי: './x.js' או './x.js?v=...'
imp = lambda s: re.sub(r"""(from '\./(?!vendor/)[\w/.-]+?\.js)(\?v=\w+)?'""", lambda m: f"{m.group(1)}?v={v}'", s)
edit('app.js', imp)
edit('pneu/cylinder.html', imp)
edit('index.html', lambda s: re.sub(r'(src="app\.js|href="style\.css)(\?v=\w+)?"', lambda m: f'{m.group(1)}?v={v}"', re.sub(r"const V = '\w*'", f"const V = '{v}'", s)))
open(os.path.join(root, 'version.txt'), 'w').write(v)
print('version', v)
