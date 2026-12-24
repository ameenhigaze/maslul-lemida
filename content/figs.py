# שרטוטי מעגלים לקורסי האלקטרוניקה. מריצים: python3 content/figs.py  => נוצר figs.js
import math, json, os
INK, ACC, MUTE = '#1d2b3a', '#e8711c', '#6b7a8a'
class Fig:
    def __init__(s, w, h): s.w, s.h, s.p = w, h, []
    def add(s, x): s.p.append(x); return s
    def wire(s, *pts): s.add('<polyline fill="none" points="%s"/>' % ' '.join('%g,%g' % p for p in pts)); return s
    def dot(s, x, y): return s.add(f'<circle cx="{x}" cy="{y}" r="3.5" fill="{INK}"/>')
    def term(s, x, y): return s.add(f'<circle cx="{x}" cy="{y}" r="4" fill="#fff"/>')
    def text(s, x, y, t, c=INK, size=14, anchor='middle', bold=False):
        # טקסט ממורכז שיש בו עברית: כיוון מימין לשמאל, כדי שעברית וקוד באותה שורה יופיעו בסדר הנכון
        if anchor == 'middle' and any('\u0590' <= ch <= '\u05ff' for ch in str(t)) and any(ch.isascii() and ch.isalnum() for ch in str(t)):
            return s.add(f'<text x="{x}" y="{y}" fill="{c}" font-size="{size}" text-anchor="middle" stroke="none" direction="rtl" unicode-bidi="embed"{" font-weight=\"700\"" if bold else ""}>{t}</text>')
        return s.add(f'<text x="{x}" y="{y}" fill="{c}" font-size="{size}" text-anchor="{anchor}" stroke="none"{" font-weight=\"700\"" if bold else ""}>{t}</text>')
    # רכיב בעל שני הדקים, בין שתי נקודות (בכל כיוון)
    def part(s, kind, a, b, label=None, lx=0, ly=0, lc=ACC, anchor='middle'):
        (x1, y1), (x2, y2) = a, b; d = math.hypot(x2 - x1, y2 - y1); c = d / 2; ang = math.degrees(math.atan2(y2 - y1, x2 - x1))
        body, half = BODY[kind](c)
        g = f'<g transform="translate({x1},{y1}) rotate({ang:g})"><line x1="0" y1="0" x2="{c-half}" y2="0"/><line x1="{c+half}" y1="0" x2="{d}" y2="0"/>{body}</g>'
        s.add(g)
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        if kind in ('A', 'V'): s.text(mx, my + 5, kind, INK, 15, bold=True)
        if label: s.text(mx + lx, my + ly, label, lc, 14, anchor, True)
        return s
    def svg(s):
        return (f'<svg viewBox="0 0 {s.w} {s.h}" xmlns="http://www.w3.org/2000/svg" stroke="{INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" '
                f'font-family="system-ui,Arial,sans-serif" direction="ltr">' + ''.join(s.p) + '</svg>')
def zig(c):
    pts = [(c - 21, 0)] + [(c - 21 + 3.5 + 7 * i, -7 if i % 2 == 0 else 7) for i in range(6)] + [(c + 21, 0)]
    return '<polyline fill="none" points="%s"/>' % ' '.join('%g,%g' % p for p in pts), 21
BODY = {
 'R': zig,
 'C': lambda c: (f'<line x1="{c-5}" y1="-14" x2="{c-5}" y2="14" stroke-width="3"/><line x1="{c+5}" y1="-14" x2="{c+5}" y2="14" stroke-width="3"/>', 5),
 'BAT': lambda c: (f'<line x1="{c-5}" y1="-16" x2="{c-5}" y2="16"/><line x1="{c+5}" y1="-8" x2="{c+5}" y2="8" stroke-width="5"/>', 5),
 'D': lambda c: (f'<polygon points="{c-10},-10 {c-10},10 {c+9},0" fill="#fff"/><line x1="{c+10}" y1="-11" x2="{c+10}" y2="11" stroke-width="2.5"/>', 10),
 'LED': lambda c: (f'<polygon points="{c-10},-10 {c-10},10 {c+9},0" fill="#fff"/><line x1="{c+10}" y1="-11" x2="{c+10}" y2="11" stroke-width="2.5"/>'
                   f'<g stroke="{ACC}"><line x1="{c-2}" y1="-13" x2="{c+6}" y2="-23"/><polyline fill="none" points="{c+1},-22 {c+6},-23 {c+5},-18"/><line x1="{c+5}" y1="-11" x2="{c+13}" y2="-21"/><polyline fill="none" points="{c+8},-20 {c+13},-21 {c+12},-16"/></g>', 10),
 'Z': lambda c: (f'<polygon points="{c-10},-10 {c-10},10 {c+9},0" fill="#fff"/><polyline fill="none" stroke-width="2.5" points="{c+5},-13 {c+10},-11 {c+10},11 {c+15},13"/>', 10),
 'LAMP': lambda c: (f'<circle cx="{c}" cy="0" r="13" fill="#fff8e6"/><line x1="{c-9}" y1="-9" x2="{c+9}" y2="9"/><line x1="{c-9}" y1="9" x2="{c+9}" y2="-9"/>', 13),
 'SW': lambda c: (f'<circle cx="{c-14}" cy="0" r="3" fill="{INK}"/><circle cx="{c+14}" cy="0" r="3" fill="{INK}"/><line x1="{c-14}" y1="0" x2="{c+12}" y2="-13"/>', 14),
 'A': lambda c: (f'<circle cx="{c}" cy="0" r="13" fill="#fff"/>', 13),
 'V': lambda c: (f'<circle cx="{c}" cy="0" r="13" fill="#fff"/>', 13),
 'AC': lambda c: (f'<circle cx="{c}" cy="0" r="15" fill="#fff"/><path fill="none" d="M{c-9},0 q4.5,-10 9,0 t9,0" transform="rotate(90 {c} 0)"/>', 15),
}
def ground(f, x, y): return f.wire((x, y), (x, y + 10)).add(f'<line x1="{x-12}" y1="{y+10}" x2="{x+12}" y2="{y+10}"/><line x1="{x-7}" y1="{y+15}" x2="{x+7}" y2="{y+15}"/><line x1="{x-2}" y1="{y+20}" x2="{x+2}" y2="{y+20}"/>')
def axes(f, x0, y0, x1, y1, xl, yl, yneg=None):
    f.add(f'<g stroke="{MUTE}" stroke-width="1.5"><line x1="{x0}" y1="{y0}" x2="{x1}" y2="{y0}"/><line x1="{x0}" y1="{yneg or y0}" x2="{x0}" y2="{y1}"/>'
          f'<polyline fill="none" points="{x1-7},{y0-4} {x1},{y0} {x1-7},{y0+4}"/><polyline fill="none" points="{x0-4},{y1+7} {x0},{y1} {x0+4},{y1+7}"/></g>')
    f.text(x1 - 4, y0 + 18, xl, MUTE, 13, 'end'); f.text(x0 + 8, y1 + 4, yl, MUTE, 13, 'start')
def curve(f, pts, color=ACC, w=2.5, dash=''):
    f.add(f'<polyline fill="none" stroke="{color}" stroke-width="{w}"{" stroke-dasharray=\"%s\"" % dash if dash else ""} points="%s"/>' % ' '.join('%.1f,%.1f' % p for p in pts))

F = {}
# 1. מעגל בסיסי: סוללה, מתג, נורה
f = Fig(320, 190); f.wire((60, 100), (60, 40), (260, 40), (260, 70)).wire((260, 130), (260, 160), (60, 160), (60, 130))
f.part('BAT', (60, 130), (60, 70), '9V', -32, 5).part('SW', (110, 40), (210, 40)).wire((60, 40), (110, 40)).part('LAMP', (260, 70), (260, 130))
f.text(42, 78, '+', INK, 16, bold=True); f.text(160, 22, 'מתג', MUTE, 13); f.text(292, 104, 'נורה', MUTE, 13)
for x, y, rot in ((160, 160, 180),): f.add(f'<polygon points="{x-6},{y-6} {x+6},{y} {x-6},{y+6}" fill="{ACC}" stroke="{ACC}" transform="rotate({rot} {x} {y})"/>')
f.text(160, 182, 'I  כיוון הזרם המוסכם', ACC, 13); F['basic'] = f.svg()
# 2. מדידה: אמפרמטר בטור, וולטמטר במקביל
f = Fig(340, 220); f.part('BAT', (50, 150), (50, 70), 'E', -24, 5).wire((50, 70), (50, 40), (100, 40)).part('A', (100, 40), (170, 40)).wire((170, 40), (240, 40), (240, 75))
f.part('R', (240, 75), (240, 145), 'R', 22, 5).wire((240, 145), (240, 180), (50, 180), (50, 150)).dot(240, 60).dot(240, 165).wire((240, 60), (300, 60), (300, 75)).part('V', (300, 75), (300, 145)).wire((300, 145), (300, 165), (240, 165))
f.text(135, 22, 'אמפרמטר: בטור', MUTE, 13); f.text(305, 200, 'וולטמטר: במקביל', MUTE, 13, 'end'); F['meters'] = f.svg()
# 3. נגדים בטור
f = Fig(360, 200); f.part('BAT', (40, 140), (40, 60), '12V', -28, 5).wire((40, 60), (40, 40), (70, 40)).part('R', (70, 40), (150, 40), 'R1', 0, -16).part('R', (150, 40), (230, 40), 'R2', 0, -16).part('R', (230, 40), (310, 40), 'R3', 0, -16)
f.wire((310, 40), (330, 40), (330, 170), (40, 170), (40, 140)); f.text(185, 160, 'אותו זרם I עובר בכל הנגדים', ACC, 13); F['series'] = f.svg()
# 4. נגדים במקביל
f = Fig(340, 210); f.part('BAT', (40, 145), (40, 65), 'V', -22, 5).wire((40, 65), (40, 40), (280, 40)).wire((40, 145), (40, 175), (280, 175))
for x, n in ((170, 1), (280, 2)): f.part('R', (x, 40), (x, 175), f'R{n}', 26, 5)
f.dot(170, 40).dot(170, 175); f.text(110, 30, 'I', ACC, 14, bold=True); f.text(195, 80, 'I1', ACC, 13, bold=True); f.text(305, 80, 'I2', ACC, 13, bold=True)
f.text(110, 200, 'I = I1 + I2', ACC, 13, bold=True); F['parallel'] = f.svg()
# 5. מחלק מתח
f = Fig(300, 240); f.term(60, 30).text(60, 18, 'Vin', ACC, 14, bold=True).part('R', (60, 34), (60, 104), 'R1', 26, 5).part('R', (60, 104), (60, 174), 'R2', 26, 5).dot(60, 104)
f.wire((60, 104), (170, 104)).term(174, 104).text(186, 109, 'Vout', ACC, 14, 'start', True); ground(f, 60, 174); f.text(150, 230, 'Vout = Vin · R2 / (R1 + R2)', INK, 13, bold=True); F['divider'] = f.svg()
# 6. מעגל RC
f = Fig(340, 200); f.part('BAT', (40, 140), (40, 60), 'E', -22, 5).wire((40, 60), (40, 40), (70, 40)).part('SW', (70, 40), (130, 40)).part('R', (130, 40), (250, 40), 'R', 0, -16).wire((250, 40), (290, 40), (290, 70))
f.part('C', (290, 70), (290, 140), 'C', 24, 5).wire((290, 140), (290, 170), (40, 170), (40, 140)); F['rc'] = f.svg()
# 7. גרף טעינת קבל
f = Fig(340, 220); axes(f, 40, 180, 320, 20, 't', 'Vc'); tau = 50
curve(f, [(40 + t, 180 - 140 * (1 - math.exp(-t / tau))) for t in range(0, 270, 3)])
curve(f, [(40, 40), (310, 40)], MUTE, 1.2, '5 5'); f.text(316, 45, 'E', MUTE, 13, 'start')
for k, lab in ((1, 'τ'), (5, '5τ')):
    x = 40 + k * tau; y = 180 - 140 * (1 - math.exp(-k)); curve(f, [(x, 180), (x, y)], MUTE, 1.2, '4 4'); f.text(x, 198, lab, INK, 13, bold=True)
f.text(40 + tau + 6, 180 - 140 * 0.632 - 6, '63%', ACC, 13, 'start', True); f.text(40 + 5 * tau, 30, '99%', ACC, 13, 'middle', True); F['rccurve'] = f.svg()
# 8. LED עם נגד טורי
f = Fig(340, 200); f.part('BAT', (40, 140), (40, 60), '9V', -26, 5).wire((40, 60), (40, 40), (90, 40)).part('R', (90, 40), (190, 40), 'R', 0, -16).part('LED', (190, 40), (290, 40)).wire((290, 40), (310, 40), (310, 170), (40, 170), (40, 140))
f.text(240, 80, 'LED  2V, 20mA', MUTE, 13); f.text(140, 80, 'מגביל זרם', MUTE, 13); F['led'] = f.svg()
# 9. אופיין דיודה
f = Fig(340, 220); axes(f, 170, 150, 330, 20, 'V', 'I', 200); f.add(f'<line x1="20" y1="150" x2="170" y2="150" stroke="{MUTE}" stroke-width="1.5"/>')
curve(f, [(170 + v, 150 - min(125, 0.4 * math.exp((v - 40) / 9))) for v in range(0, 100)] if False else [(170 + v, 150 - min(128, 0.03 * math.exp(v / 9.5))) for v in range(0, 92)])
curve(f, [(30, 205), (45, 153), (60, 151), (170, 150)]); curve(f, [(240, 150), (240, 30)], MUTE, 1.2, '4 4'); f.text(240, 168, '0.7V', INK, 13, bold=True)
f.text(290, 95, 'קדמי: מוליכה', ACC, 13); f.text(100, 140, 'אחורי: כמעט 0', MUTE, 13); f.text(50, 214, 'פריצה', MUTE, 12); F['diodeiv'] = f.svg()
# 10. מיישר חצי גל
f = Fig(340, 200); f.part('AC', (40, 140), (40, 60), '~', 0, 0, INK).wire((40, 60), (40, 40), (90, 40)).part('D', (90, 40), (190, 40), 'D', 0, -18).wire((190, 40), (260, 40), (260, 70))
f.part('R', (260, 70), (260, 140), 'RL', -26, 5).wire((260, 140), (260, 170), (40, 170), (40, 140)); f.text(40, 30, 'Vin', ACC, 13, bold=True); f.text(282, 110, 'Vout', ACC, 13, 'start', True); F['halfwave'] = f.svg()
# 11. צורות גל: כניסה, חצי גל, גל מלא, אחרי סינון
f = Fig(340, 300)
def wave(y0, kind, label):
    axes(f, 40, y0, 320, y0 - 50, 't', ''); f.text(330, y0 - 44, label, INK, 13, 'end', True)
    pts = []; vc = 0
    for i in range(0, 271, 2):
        v = math.sin(i / 270 * 4 * math.pi)
        if kind == 'half': v = max(0, v)
        if kind == 'full': v = abs(v)
        if kind == 'filt': vc = v = max(abs(v), vc * 0.985)
        pts.append((40 + i, y0 - 38 * v))
    curve(f, pts)
wave(60, 'in', 'כניסה'); f.add(f'<line x1="40" y1="60" x2="40" y2="100" stroke="{MUTE}" stroke-width="1.5"/>')
wave(150, 'half', 'חצי גל'); wave(220, 'full', 'גל מלא'); wave(290, 'filt', 'עם קבל סינון')
F['waves'] = f.svg()
# 12. גשר דיודות
f = Fig(360, 240); T, Rr, B, L = (160, 30), (230, 100), (160, 170), (90, 100)
f.part('D', L, T).part('D', B, Rr).part('D', L, B).part('D', T, Rr)
f.dot(*T).dot(*Rr).dot(*B).dot(*L); f.wire(T, (160, 10), (30, 10), (30, 70)).part('AC', (30, 70), (30, 140)).wire((30, 140), (30, 210), (160, 210), B)
f.wire(Rr, (300, 100), (300, 120)).part('R', (300, 120), (300, 190), 'RL', 24, 5).wire((300, 190), (300, 225), (70, 225), (70, 100), L)
f.text(255, 92, '+', ACC, 16, bold=True); f.text(84, 120, '−', ACC, 16, bold=True); F['bridge'] = f.svg()
# 13. טרנזיסטור NPN כמתג
f = Fig(340, 260)
def npn(f, x, y):  # בסיס משמאל ב-(x-30,y), קולט למעלה, פולט למטה
    f.add(f'<circle cx="{x}" cy="{y}" r="24" fill="#fff"/><line x1="{x-30}" y1="{y}" x2="{x-9}" y2="{y}"/><line x1="{x-9}" y1="{y-13}" x2="{x-9}" y2="{y+13}" stroke-width="3"/>'
          f'<line x1="{x-9}" y1="{y-6}" x2="{x+8}" y2="{y-20}"/><line x1="{x+8}" y1="{y-20}" x2="{x+8}" y2="{y-34}"/><line x1="{x-9}" y1="{y+6}" x2="{x+8}" y2="{y+20}"/><line x1="{x+8}" y1="{y+20}" x2="{x+8}" y2="{y+34}"/>'
          f'<polygon points="{x+8},{y+20} {x-2},{y+18} {x+4},{y+11}" fill="{INK}"/>')
npn(f, 192, 160); f.text(160, 152, 'B', MUTE, 12, bold=True); f.text(214, 128, 'C', MUTE, 12, bold=True); f.text(214, 200, 'E', MUTE, 12, bold=True)
f.term(200, 22).text(200, 14, '+Vcc', ACC, 13, bold=True).part('R', (200, 26), (200, 76), 'RC', 26, 5).part('LED', (200, 76), (200, 126)); ground(f, 200, 194)
f.term(40, 160).text(40, 145, 'Vin', ACC, 13, bold=True).part('R', (44, 160), (162, 160), 'RB', 0, -16); f.text(260, 250, 'IC = β · IB', INK, 13, bold=True); F['bjtswitch'] = f.svg()
# 14. מגבר שרת מהפך / לא מהפך
def opamp(f, x, y, inv_top=True):  # משולש: כניסות ב-x, מוצא ב-x+80
    f.add(f'<polygon points="{x},{y-40} {x},{y+40} {x+80},{y}" fill="#fff"/>')
    f.text(x + 12, y - 14, '−' if inv_top else '+', INK, 18, bold=True); f.text(x + 12, y + 26, '+' if inv_top else '−', INK, 18, bold=True)
f = Fig(360, 220); opamp(f, 170, 120); f.term(30, 100).text(30, 88, 'Vin', ACC, 13, bold=True).part('R', (34, 100), (130, 100), 'Rin', 0, -16).wire((130, 100), (170, 100)).dot(140, 100)
f.wire((140, 100), (140, 40)).part('R', (140, 40), (280, 40), 'Rf', 0, -16).wire((280, 40), (280, 120)).wire((250, 120), (320, 120)).dot(280, 120).term(324, 120).text(324, 145, 'Vout', ACC, 13, bold=True)
f.wire((170, 140), (150, 140), (150, 160)); ground(f, 150, 160); f.text(240, 210, 'Vout = −(Rf / Rin) · Vin', INK, 13, bold=True); F['inv'] = f.svg()
f = Fig(360, 240); opamp(f, 170, 100, False); f.term(30, 80).text(30, 68, 'Vin', ACC, 13, bold=True).wire((34, 80), (170, 80))
f.wire((170, 120), (140, 120), (140, 150)).dot(140, 150).part('R', (140, 150), (140, 200), 'R1', -26, 5); ground(f, 140, 200)
f.wire((140, 150), (190, 150)).part('R', (190, 150), (280, 150), 'Rf', 0, 22).wire((280, 150), (280, 100)).wire((250, 100), (320, 100)).dot(280, 100).term(324, 100).text(324, 125, 'Vout', ACC, 13, bold=True)
f.text(250, 234, 'Vout = (1 + Rf / R1) · Vin', INK, 13, bold=True); F['noninv'] = f.svg()
# 15. מטען וזרם: חוט עם אלקטרונים
f = Fig(340, 130); f.add(f'<rect x="20" y="45" width="300" height="40" rx="20" fill="#f3f7fb"/>')
for i, x in enumerate(range(50, 300, 42)): f.add(f'<circle cx="{x}" cy="{65 + (6 if i % 2 else -6)}" r="7" fill="#dbe9f7"/>').text(x, 70 + (6 if i % 2 else -6), '−', INK, 13, bold=True)
f.add(f'<line x1="250" y1="25" x2="90" y2="25" stroke="{MUTE}"/><polygon points="90,25 100,20 100,30" fill="{MUTE}" stroke="{MUTE}"/>').text(170, 18, 'תנועת האלקטרונים', MUTE, 12)
f.add(f'<line x1="90" y1="105" x2="250" y2="105" stroke="{ACC}"/><polygon points="250,105 240,100 240,110" fill="{ACC}" stroke="{ACC}"/>').text(170, 125, 'כיוון הזרם המוסכם (מ-+ ל-−)', ACC, 12)
F['wire'] = f.svg()

# ================= שרטוטים לדוגמאות הפתורות (ex_*): המעגל של הדוגמה עם הערכים שלה
def arr(f, x, y, d='r', lab=None, lx=0, ly=-11, anchor='middle'):  # חץ זרם
    rot = {'r': 0, 'd': 90, 'l': 180, 'u': 270}[d]
    f.add(f'<polygon points="{x-6},{y-6} {x+6},{y} {x-6},{y+6}" fill="{ACC}" stroke="{ACC}" transform="rotate({rot} {x} {y})"/>')
    if lab: f.text(x + lx, y + ly, lab, ACC, 13, anchor, True)
    return f
def bat(f, x, y1, y2, lab, kind='BAT'):  # מקור אנכי, + למעלה
    f.part(kind, (x, y1), (x, y2)); f.text(x - 18, (y1 + y2) / 2 + 5, lab, ACC, 14, 'end', True)
    if kind == 'BAT': f.text(x + 14, (y1 + y2) / 2 - 8, '+', INK, 14, bold=True)
    return f
def ask(f, y, t):  # שורת שאלה מתחת לשרטוט; עם עברית, כיוון מימין לשמאל
    f.text(f.w / 2, y, t, INK, 13, bold=True)
    if any('\u0590' <= ch <= '\u05ff' for ch in t) and 'direction=' not in f.p[-1]: f.p[-1] = f.p[-1].replace('<text ', '<text direction="rtl" unicode-bidi="embed" ', 1)
    return f
def loop1(src, rlab, ilab='I = ?', kind='R', skind='BAT', W=340):  # מקור ורכיב אחד
    f = Fig(W, 200); bat(f, 60, 60, 140, src, skind).wire((60, 60), (60, 40), (120, 40)).part(kind, (120, 40), (230, 40), rlab, 0, -18 if kind != 'LAMP' else -22)
    f.wire((230, 40), (300, 40), (300, 170), (60, 170), (60, 140)); arr(f, 90, 40, 'r', ilab, 0, -11); arr(f, 180, 170, 'l'); return f.svg()
def ser(src, rl, vl, ilab):  # שלושה נגדים בטור, עם המתחים שמתחת
    f = Fig(380, 210); bat(f, 50, 60, 140, src).wire((50, 60), (50, 40), (80, 40))
    for i, (r, v) in enumerate(zip(rl, vl)):
        x = 80 + 80 * i; f.part('R', (x, 40), (x + 80, 40), r, 0, -18); f.text(x + 40, 72, v, ACC if '?' not in v and v[0].isdigit() else MUTE, 13, bold=True)
    f.wire((320, 40), (350, 40), (350, 170), (50, 170), (50, 140)); arr(f, 200, 170, 'l', ilab, 0, 22); return f.svg()
X = {}
X['ex_ohm1'] = loop1('12V', '4Ω'); X['ex_ohm2'] = loop1('5V', '2kΩ'); X['ex_lamp'] = loop1('230V', 'נורה', '0.5A', 'LAMP', 'AC')
# R לא ידוע, עם אמפרמטר ווולטמטר
f = Fig(360, 220); bat(f, 50, 70, 150, 'E').wire((50, 70), (50, 40), (100, 40)).part('A', (100, 40), (170, 40)).wire((170, 40), (240, 40), (240, 75))
f.part('R', (240, 75), (240, 145), 'R = ?', -40, 5).wire((240, 145), (240, 180), (50, 180), (50, 150)).dot(240, 60).dot(240, 165).wire((240, 60), (300, 60), (300, 75)).part('V', (300, 75), (300, 145)).wire((300, 145), (300, 165), (240, 165))
f.text(135, 24, '20 mA', ACC, 14, bold=True); f.text(322, 115, '3V', ACC, 14, 'start', True); X['ex_ohm3'] = f.svg()
# נגד עם פסי צבע: חום שחור אדום זהב
f = Fig(340, 140); f.wire((10, 70), (50, 70)).wire((290, 70), (330, 70)); f.add('<rect x="50" y="45" width="240" height="50" rx="22" fill="#ecd9b0"/>')
for x, c, top, bot in ((88, '#7b4a24', 'חום', '1'), (132, '#1b1b1b', 'שחור', '0'), (176, '#d62828', 'אדום', '×100'), (252, '#c9a227', 'זהב', '±5%')):
    f.add(f'<rect x="{x-6}" y="46" width="12" height="48" fill="{c}" stroke="none"/>'); f.text(x, 32, top, MUTE, 12); f.text(x, 116, bot, ACC, 14, bold=True)
ask(f, 136, 'R = ?'); X['ex_bands'] = f.svg()
X['ex_ser'] = ser('12V', ('1kΩ', '2kΩ', '3kΩ'), ('V1', 'V2', 'V3'), 'I = ?')
X['ex_kvl'] = ser('9V', ('R1', 'R2', 'R3'), ('4V', '3V', 'V3 = ?'), 'I')
# שני נגדים במקביל
f = Fig(340, 210); bat(f, 50, 65, 145, '12V').wire((50, 65), (50, 40), (280, 40)).wire((50, 145), (50, 175), (280, 175))
for x, r, i in ((170, '6Ω', 'I1'), (280, '3Ω', 'I2')): f.part('R', (x, 40), (x, 175), r, 26, 5); arr(f, x, 64, 'd', i + ' = ?', 10, 4, 'start')
f.dot(170, 40).dot(170, 175); arr(f, 105, 40, 'r', 'I = ?'); X['ex_par'] = f.svg()
# מעגל מעורב
f = Fig(360, 210); bat(f, 50, 65, 145, '12V').wire((50, 65), (50, 40), (75, 40)).part('R', (75, 40), (165, 40), 'R1 = 2Ω', 0, -18).wire((165, 40), (320, 40)).wire((50, 145), (50, 175), (320, 175))
for x, r in ((220, '6Ω'), (320, '3Ω')): f.part('R', (x, 40), (x, 175), r, 24 if x < 300 else -26, 5)
f.dot(220, 40).dot(220, 175); arr(f, 192, 40, 'r', 'I'); f.text(270, 200, 'החלק המקבילי', MUTE, 12); X['ex_mix'] = f.svg()
# צמתים
f = Fig(340, 200); f.wire((40, 100), (170, 100)).wire((170, 100), (170, 40), (300, 40)).wire((170, 100), (170, 160), (300, 160)).dot(170, 100)
arr(f, 100, 100, 'r', '5A'); arr(f, 240, 40, 'r', '2A'); arr(f, 240, 160, 'r', 'I2 = ?'); f.text(160, 120, 'צומת', MUTE, 12, 'end'); X['ex_kcl1'] = f.svg()
f = Fig(340, 200); f.wire((30, 40), (110, 40), (170, 100), (230, 40), (310, 40)).wire((30, 160), (110, 160), (170, 100), (230, 160), (310, 160)).dot(170, 100)
arr(f, 70, 40, 'r', '2A'); arr(f, 70, 160, 'r', '4A'); arr(f, 270, 40, 'r', '1A'); arr(f, 270, 160, 'r', 'I = ?'); f.text(170, 128, 'צומת', MUTE, 12); X['ex_kcl2'] = f.svg()
# מחלק מתח עם ערכים
f = Fig(300, 240); f.term(60, 30).text(60, 18, 'Vin = 12V', ACC, 14, bold=True).part('R', (60, 34), (60, 104), '8kΩ', 30, 5).part('R', (60, 104), (60, 174), '4kΩ', 30, 5).dot(60, 104)
f.wire((60, 104), (170, 104)).term(174, 104).text(186, 109, 'Vout = ?', ACC, 14, 'start', True); ground(f, 60, 174); X['ex_div'] = f.svg()
# מחלק זרם
f = Fig(340, 200); f.term(30, 40).term(30, 170).wire((34, 40), (270, 40)).wire((34, 170), (270, 170))
for x, r in ((160, '2Ω'), (270, '4Ω')): f.part('R', (x, 40), (x, 170), r, 24 if x < 250 else -26, 5); arr(f, x, 62, 'd', 'I = ?', 10, 4, 'start')
f.dot(160, 40).dot(160, 170); arr(f, 85, 40, 'r', '6A'); X['ex_cdiv'] = f.svg()
# הספק בנגד: לפי זרם ולפי מתח
f = Fig(340, 200)
for y, r in ((50, '10Ω'), (140, '100Ω')): f.term(30, y).term(310, y).wire((34, y), (110, y)).part('R', (110, y), (230, y), r, 0, -18).wire((230, y), (306, y))
arr(f, 70, 50, 'r', '2A'); ask(f, 85, 'P = ?'); f.text(30, 126, '+', INK, 15, bold=True); f.text(310, 126, '−', INK, 15, bold=True); ask(f, 178, 'V = 5V  ·  P = ?'); X['ex_pow'] = f.svg()
# קבל על סוללה
f = Fig(320, 210); bat(f, 60, 60, 140, '9V').wire((60, 60), (60, 40), (240, 40), (240, 70)).part('C', (240, 70), (240, 140), '100µF', 46, 5).wire((240, 140), (240, 170), (60, 170), (60, 140))
f.text(222, 92, '+Q', INK, 12, 'end'); f.text(222, 120, '−Q', INK, 12, 'end'); ask(f, 198, 'Q = ?'); X['ex_capq'] = f.svg()
# חיבור קבלים
f = Fig(340, 240); f.term(30, 50).term(310, 50).wire((34, 50), (90, 50)).part('C', (90, 50), (150, 50), '6µF', 0, -22).wire((150, 50), (190, 50)).part('C', (190, 50), (250, 50), '3µF', 0, -22).wire((250, 50), (306, 50))
ask(f, 92, 'Ct = ?'); f.text(34, 30, 'בטור', MUTE, 13); f.term(30, 160).term(310, 160).wire((34, 160), (120, 160)).wire((220, 160), (306, 160)).wire((120, 140), (120, 180)).wire((220, 140), (220, 180)).dot(120, 160).dot(220, 160)
f.wire((120, 140), (140, 140)).part('C', (140, 140), (200, 140), '10µF', 0, -22).wire((200, 140), (220, 140)).wire((120, 180), (140, 180)).part('C', (140, 180), (200, 180), '22µF', 0, 34).wire((200, 180), (220, 180))
ask(f, 232, 'Ct = ?'); f.text(40, 132, 'במקביל', MUTE, 13); X['ex_capc'] = f.svg()
# RC עם ערכים
f = Fig(340, 210); bat(f, 50, 60, 140, 'E').wire((50, 60), (50, 40), (70, 40)).part('SW', (70, 40), (130, 40)).part('R', (130, 40), (250, 40), '10kΩ', 0, -18).wire((250, 40), (290, 40), (290, 70))
f.part('C', (290, 70), (290, 140), '100µF', -44, 5).wire((290, 140), (290, 170), (50, 170), (50, 140)); ask(f, 198, 'τ = ?'); X['ex_rc'] = f.svg()
# דיודה ונגד
f = Fig(340, 210); bat(f, 60, 60, 140, '5V').wire((60, 60), (60, 40), (90, 40)).part('D', (90, 40), (170, 40), 'Si', 0, -18).wire((170, 40), (280, 40), (280, 70))
f.part('R', (280, 70), (280, 140), '1kΩ', 30, 5).wire((280, 140), (280, 170), (60, 170), (60, 140)); f.text(130, 70, '0.7V', MUTE, 13); arr(f, 225, 40, 'r', 'I = ?'); X['ex_diode'] = f.svg()
# LED: מה הנגד?
f = Fig(360, 210); bat(f, 60, 60, 140, '9V').wire((60, 60), (60, 40), (90, 40)).part('R', (90, 40), (190, 40), 'R = ?', 0, -18).wire((190, 40), (270, 40), (270, 70))
f.part('LED', (270, 70), (270, 140)).wire((270, 140), (270, 170), (60, 170), (60, 140)); f.text(296, 98, 'אדומה', MUTE, 12, 'start'); f.text(296, 116, '2V', ACC, 13, 'start', True); f.text(296, 134, '20mA', ACC, 13, 'start', True)
arr(f, 230, 40, 'r'); X['ex_led'] = f.svg()
# זנר מייצב
f = Fig(360, 210); bat(f, 50, 60, 140, '12V').wire((50, 60), (50, 40), (70, 40)).part('R', (70, 40), (170, 40), '330Ω', 0, -18).wire((170, 40), (300, 40)).wire((200, 40), (200, 70)).part('Z', (200, 140), (200, 70)).wire((200, 140), (200, 170))
f.text(184, 110, '5.1V', ACC, 13, 'end', True).wire((300, 40), (300, 70)).part('R', (300, 70), (300, 140), 'עומס', -36, 5).wire((300, 140), (300, 170), (50, 170), (50, 140)).dot(200, 40).dot(200, 170)
arr(f, 135, 170, 'l', 'I = ?', 0, 22); X['ex_zener'] = f.svg()
# שנאי
def coil(f, x, y1, y2, n, right=True):
    r = (y2 - y1) / n / 2; f.add(f'<path fill="none" d="M{x},{y1} ' + ' '.join(f'a{r:g},{r:g} 0 0 {1 if right else 0} 0,{2*r:g}' for _ in range(n)) + '"/>')
f = Fig(340, 210); f.part('AC', (50, 140), (50, 60)).text(72, 110, '230V', ACC, 13, 'start', True); f.wire((50, 60), (50, 40), (120, 40), (120, 60)); coil(f, 120, 60, 140, 6); f.wire((120, 140), (120, 170), (50, 170), (50, 140))
f.add(f'<line x1="150" y1="50" x2="150" y2="150" stroke-width="2.5"/><line x1="158" y1="50" x2="158" y2="150" stroke-width="2.5"/>')
coil(f, 188, 80, 120, 2, False); f.wire((188, 80), (188, 40), (280, 40), (280, 70)).part('R', (280, 70), (280, 140), 'RL', 24, 5).wire((280, 140), (280, 170), (188, 170), (188, 120))
f.text(234, 28, 'Vs = ?', ACC, 14, bold=True); f.text(85, 28, 'ראשוני', MUTE, 12); f.text(154, 196, '20 : 1', INK, 14, bold=True); f.text(225, 110, 'משני', MUTE, 12); X['ex_trafo'] = f.svg()
# זרמי טרנזיסטור
f = Fig(340, 210); npn(f, 170, 105); f.wire((60, 105), (140, 105)).wire((178, 71), (178, 20)).wire((178, 139), (178, 190))
f.text(138, 97, 'B', MUTE, 12, bold=True); f.text(192, 76, 'C', MUTE, 12, bold=True); f.text(192, 142, 'E', MUTE, 12, bold=True)
arr(f, 95, 105, 'r', 'IB = 0.1mA'); arr(f, 178, 40, 'd', 'IC = ?', 12, 4, 'start'); arr(f, 178, 168, 'd', 'IE = ?', 12, 4, 'start'); f.text(270, 110, 'β = 100', INK, 15, bold=True); X['ex_bjt'] = f.svg()
# תכנון מתג טרנזיסטור עם ערכים
f = Fig(340, 260); npn(f, 192, 160); f.text(160, 152, 'B', MUTE, 12, bold=True); f.text(214, 128, 'C', MUTE, 12, bold=True); f.text(214, 200, 'E', MUTE, 12, bold=True)
f.term(200, 22).text(200, 14, '+12V', ACC, 13, bold=True).part('R', (200, 26), (200, 76), 'RC = ?', 40, 5).part('LED', (200, 76), (200, 126)); ground(f, 200, 194); f.text(176, 106, '2V', MUTE, 12, 'end')
f.term(40, 160).text(40, 145, '5V', ACC, 13, bold=True).part('R', (44, 160), (162, 160), 'RB = ?', 0, -16); f.text(280, 165, 'β = 100', INK, 14, bold=True); f.text(280, 185, 'IC = 20mA', ACC, 13, bold=True); X['ex_bjtsw'] = f.svg()
# משווה: חיישן חושך
f = Fig(380, 260); opamp(f, 220, 130, False); f.term(140, 22).text(140, 14, '+5V', ACC, 13, bold=True).part('R', (140, 26), (140, 110), '10kΩ', -30, 5).dot(140, 110).wire((140, 110), (220, 110))
f.part('R', (140, 110), (140, 190), 'LDR', -44, 38); f.add(f'<circle cx="140" cy="150" r="22" fill="none"/>')
for d in (0, 12): f.add(f'<line x1="{96+d}" y1="{116+d}" x2="{114+d}" y2="{132+d}" stroke="{ACC}"/><polygon points="{114+d},{132+d} {105+d},{129+d} {111+d},{123+d}" fill="{ACC}" stroke="{ACC}"/>')
ground(f, 140, 190); f.term(180, 150).wire((184, 150), (220, 150)).text(180, 176, '2.5V', ACC, 13, bold=True).text(180, 192, 'ייחוס', MUTE, 12)
f.wire((300, 130), (340, 130), (340, 150)).part('LAMP', (340, 150), (340, 200)); ground(f, 340, 200); ask(f, 250, 'בחושך המתח ב-+ עולה מעל 2.5V, והנורה נדלקת'); X['ex_comp'] = f.svg()
# מגבר מהפך ולא מהפך עם ערכים
f = Fig(360, 220); opamp(f, 170, 120); f.term(30, 100).text(22, 86, 'Vin = 0.2V', ACC, 13, 'start', True).part('R', (34, 100), (130, 100), '10kΩ', 0, 24).wire((130, 100), (170, 100)).dot(140, 100)
f.wire((140, 100), (140, 40)).part('R', (140, 40), (280, 40), 'Rf = 100kΩ', 0, -16).wire((280, 40), (280, 120)).wire((250, 120), (320, 120)).dot(280, 120).term(324, 120).text(324, 145, 'Vout = ?', ACC, 13, 'end', True)
f.wire((170, 140), (150, 140), (150, 160)); ground(f, 150, 160); X['ex_inv'] = f.svg()
f = Fig(360, 230); opamp(f, 170, 100, False); f.term(30, 80).text(30, 66, 'Vin = 0.5V', ACC, 13, 'start', True).wire((34, 80), (170, 80))
f.wire((170, 120), (140, 120), (140, 150)).dot(140, 150).part('R', (140, 150), (140, 200), '1kΩ', -30, 5); ground(f, 140, 200)
f.wire((140, 150), (190, 150)).part('R', (190, 150), (280, 150), 'Rf = 4.7kΩ', 0, 24).wire((280, 150), (280, 100)).wire((250, 100), (320, 100)).dot(280, 100).term(324, 100).text(330, 84, 'Vout = ?', ACC, 13, 'end', True)
X['ex_noninv'] = f.svg()
F.update(X)
# ================= שרטוטים לשאלות (t_*): ⟦מפתח|ברירת מחדל⟧ מוחלף בערכים של השאלה (fl), ומשתנה עם כל גרסה
def P(k, d=''): return f'⟦{k}|{d}⟧'
T = {}
def tloop(kind='R', skind='BAT', dev=None):
    f = Fig(340, 200); bat(f, 60, 60, 140, P('V', 'V'), skind).wire((60, 60), (60, 40), (120, 40)).part(kind, (120, 40), (230, 40), P('R', dev or 'R'), 0, -18 if kind == 'R' else -22)
    f.wire((230, 40), (300, 40), (300, 170), (60, 170), (60, 140)); arr(f, 90, 40, 'r', P('I', 'I'), 0, -11); arr(f, 180, 170, 'l'); return f.svg()
T['t_loop'] = tloop(); T['t_lamp'] = tloop('LAMP', 'AC', 'מכשיר'); T['t_lampdc'] = tloop('LAMP', 'BAT', 'מכשיר')
f = Fig(360, 220); bat(f, 50, 70, 150, P('E', 'E')).wire((50, 70), (50, 40), (100, 40)).part('A', (100, 40), (170, 40)).wire((170, 40), (240, 40), (240, 75))
f.part('R', (240, 75), (240, 145), P('R', 'R'), -40, 5).wire((240, 145), (240, 180), (50, 180), (50, 150)).dot(240, 60).dot(240, 165).wire((240, 60), (300, 60), (300, 75)).part('V', (300, 75), (300, 145)).wire((300, 145), (300, 165), (240, 165))
f.text(135, 24, P('I', 'I'), ACC, 14, bold=True); f.text(322, 115, P('V', 'V'), ACC, 14, 'start', True); T['t_meter'] = f.svg()
def tser(n, src=True):
    f = Fig(380, 210 if src else 120); x0 = 80 if src else 50; w = 240 // n if src else 280 // n
    if src: bat(f, 50, 60, 140, P('V', 'V')).wire((50, 60), (50, 40), (x0, 40))
    else: f.term(20, 40).wire((24, 40), (x0, 40))
    for i, k in enumerate('ABC'[:n]):
        x = x0 + w * i; f.part('R', (x, 40), (x + w, 40), P(k, f'R{i+1}'), 0, -18)
        if src: f.text(x + w / 2, 72, P('V' + k, ''), ACC, 13, bold=True)
    xe = x0 + w * n
    if src: f.wire((xe, 40), (350, 40), (350, 170), (50, 170), (50, 140)); arr(f, 200, 170, 'l', P('I', ''), 0, 22)
    else: f.wire((xe, 40), (356, 40)).term(360, 40); ask(f, 95, P('Q', 'Rt = ?'))
    return f.svg()
T['t_ser2'] = tser(2); T['t_ser3'] = tser(3); T['t_ser2t'] = tser(2, False); T['t_ser3t'] = tser(3, False)
T['t_ser3'] = T['t_ser3'].replace('⟦VA|⟧', '⟦V1|⟧').replace('⟦VB|⟧', '⟦V2|⟧').replace('⟦VC|⟧', '⟦V3|⟧')
def tpar(n, series=False):
    f = Fig(360 if n == 3 else 340, 200); xs = [130, 220, 310] if n == 3 else [170, 290]
    f.term(24, 40).term(24, 170).wire((28, 170), (xs[-1], 170))
    if series: f.wire((28, 40), (40, 40)).part('R', (40, 40), (120, 40), P('S', 'R3'), 0, -18).wire((120, 40), (xs[-1], 40))
    else: f.wire((28, 40), (xs[-1], 40))
    for x, k, d in zip(xs, 'ABC', ('R1', 'R2', 'R3')): f.part('R', (x, 40), (x, 170), P(k, d), 26 if (x < 300 or n == 3) else -28, 5)
    for x in xs[:-1]: f.dot(x, 40).dot(x, 170)
    ask(f, 194, P('Q', 'Rt = ?')); return f.svg()
T['t_par2t'] = tpar(2); T['t_par3t'] = tpar(3); T['t_mixt'] = tpar(2, True)
f = Fig(360, 210); bat(f, 50, 65, 145, P('V', 'V')).wire((50, 65), (50, 40), (75, 40)).part('R', (75, 40), (165, 40), P('S', 'R1'), 0, -18).wire((165, 40), (320, 40)).wire((50, 145), (50, 175), (320, 175))
for x, k, d in ((220, 'A', 'R2'), (320, 'B', 'R3')): f.part('R', (x, 40), (x, 175), P(k, d), 24 if x < 300 else -28, 5); arr(f, x, 64, 'd', P('I' + k, ''), 10 if x < 300 else -10, 4, 'start' if x < 300 else 'end')
f.dot(220, 40).dot(220, 175); T['t_mix'] = f.svg()
f = Fig(340, 200); f.wire((30, 40), (110, 40), (170, 100)).wire((30, 160), (110, 160), (170, 100)).wire((170, 100), (310, 100)).dot(170, 100)
arr(f, 70, 40, 'r', P('A', 'I1')); arr(f, 70, 160, 'r', P('B', 'I2')); arr(f, 250, 100, 'r', P('C', 'I3')); f.text(170, 128, 'צומת', MUTE, 12); T['t_kcl'] = f.svg()
f = Fig(340, 200); f.wire((30, 100), (170, 100)).wire((170, 100), (230, 40), (310, 40)).wire((170, 100), (230, 160), (310, 160)).dot(170, 100)
arr(f, 90, 100, 'r', P('A', 'I1')); arr(f, 270, 40, 'r', P('B', 'I2')); arr(f, 270, 160, 'r', P('C', 'I3')); f.text(160, 122, 'צומת', MUTE, 12, 'end'); T['t_kcl12'] = f.svg()
f = Fig(340, 200); f.wire((30, 40), (110, 40), (170, 100), (230, 40), (310, 40)).wire((30, 160), (110, 160), (170, 100), (230, 160), (310, 160)).dot(170, 100)
arr(f, 70, 40, 'r', P('A', 'I1')); arr(f, 70, 160, 'r', P('B', 'I2')); arr(f, 270, 40, 'r', P('C', 'I3')); arr(f, 270, 160, 'r', P('D', 'I4')); f.text(170, 128, 'צומת', MUTE, 12); T['t_kcl22'] = f.svg()
def tdiv(load):
    f = Fig(340, 240); f.term(60, 30).text(60, 18, P('V', 'Vin'), ACC, 14, bold=True).part('R', (60, 34), (60, 104), P('A', 'R1'), 32, 5, anchor='start').part('R', (60, 104), (60, 174), P('B', 'R2'), 32, 5, anchor='start').dot(60, 104)
    f.wire((60, 104), (250, 104)).term(254, 104).text(254, 90, P('O', 'Vout = ?'), ACC, 14, 'middle', True); ground(f, 60, 174)
    if load: f.dot(190, 104).wire((190, 104), (190, 120)).part('R', (190, 120), (190, 174), P('L', 'RL'), 30, 5).wire((190, 174), (190, 184), (60, 184)); f.text(190, 212, 'עומס', MUTE, 12)
    return f.svg()
T['t_div'] = tdiv(False); T['t_divl'] = tdiv(True)
f = Fig(320, 210); bat(f, 60, 60, 140, P('V', 'V')).wire((60, 60), (60, 40), (240, 40), (240, 70)).part('C', (240, 70), (240, 140), P('C', 'C'), 22, 5, anchor='start').wire((240, 140), (240, 170), (60, 170), (60, 140))
f.text(222, 92, '+Q', INK, 12, 'end'); f.text(222, 120, '−Q', INK, 12, 'end'); ask(f, 198, P('Q', 'Q = ?')); T['t_capq'] = f.svg()
f = Fig(340, 200); bat(f, 50, 60, 140, P('V', 'E')).wire((50, 60), (50, 40), (70, 40)).part('SW', (70, 40), (130, 40)).part('R', (130, 40), (250, 40), P('R', 'R'), 0, -18).wire((250, 40), (290, 40), (290, 70))
f.part('C', (290, 70), (290, 140), P('C', 'C'), -22, 5, anchor='end').wire((290, 140), (290, 170), (50, 170), (50, 140)); T['t_rc'] = f.svg()
f = Fig(340, 110); f.term(30, 55).term(310, 55).wire((34, 55), (90, 55)).part('C', (90, 55), (150, 55), P('A', 'C1'), 0, -22).wire((150, 55), (190, 55)).part('C', (190, 55), (250, 55), P('B', 'C2'), 0, -22).wire((250, 55), (306, 55))
ask(f, 100, 'Ct = ?'); T['t_cser2'] = f.svg()
f = Fig(360, 210); bat(f, 60, 60, 140, P('V', 'V')).wire((60, 60), (60, 40), (90, 40)).part('R', (90, 40), (190, 40), P('R', 'R'), 0, -18).wire((190, 40), (270, 40), (270, 70))
f.part('LED', (270, 70), (270, 140)).wire((270, 140), (270, 170), (60, 170), (60, 140)); f.text(296, 102, 'LED', MUTE, 12, 'start'); f.text(296, 122, P('F', ''), ACC, 13, 'start', True)
arr(f, 230, 40, 'r', P('I', ''), 0, -11); T['t_led'] = f.svg()
def tdi(n):
    f = Fig(340, 210); bat(f, 60, 60, 140, P('V', 'V')).wire((60, 60), (60, 40), (80, 40))
    for i in range(n): f.part('D', (80 + 60 * i, 40), (130 + 60 * i, 40)); f.wire((130 + 60 * i, 40), (140 + 60 * i, 40))
    x = 80 + 60 * n; f.wire((x, 40), (280, 40), (280, 70)).part('R', (280, 70), (280, 140), P('R', 'R'), 30, 5).wire((280, 140), (280, 170), (60, 170), (60, 140)); arr(f, 170, 170, 'l', P('I', 'I = ?'), 0, 22); return f.svg()
T['t_diode'] = tdi(1); T['t_2diode'] = tdi(2)
f = Fig(340, 210); f.part('AC', (50, 140), (50, 60)).text(72, 110, P('V', 'Vp'), ACC, 13, 'start', True); f.wire((50, 60), (50, 40), (120, 40), (120, 60)); coil(f, 120, 60, 140, 6); f.wire((120, 140), (120, 170), (50, 170), (50, 140))
f.add('<line x1="150" y1="50" x2="150" y2="150" stroke-width="2.5"/><line x1="158" y1="50" x2="158" y2="150" stroke-width="2.5"/>')
coil(f, 188, 80, 120, 2, False); f.wire((188, 80), (188, 40), (280, 40), (280, 70)).part('R', (280, 70), (280, 140), 'RL', 24, 5).wire((280, 140), (280, 170), (188, 170), (188, 120))
f.text(234, 28, P('S', 'Vs'), ACC, 14, bold=True); f.text(85, 28, 'ראשוני', MUTE, 12); f.text(154, 196, P('N', 'Np : Ns'), INK, 14, bold=True); f.text(225, 110, 'משני', MUTE, 12); T['t_trafo'] = f.svg()
f = Fig(340, 210); npn(f, 170, 105); f.wire((60, 105), (140, 105)).wire((178, 71), (178, 20)).wire((178, 139), (178, 190))
f.text(138, 97, 'B', MUTE, 12, bold=True); f.text(192, 76, 'C', MUTE, 12, bold=True); f.text(192, 142, 'E', MUTE, 12, bold=True)
arr(f, 95, 105, 'r', P('B', 'IB')); arr(f, 178, 40, 'd', P('C', 'IC'), 12, 4, 'start'); arr(f, 178, 168, 'd', P('E', 'IE'), 12, 4, 'start'); f.text(270, 110, P('b', 'β'), INK, 15, bold=True); T['t_bjt'] = f.svg()
f = Fig(340, 250); npn(f, 192, 160); f.text(160, 152, 'B', MUTE, 12, bold=True); f.text(214, 128, 'C', MUTE, 12, bold=True); f.text(214, 200, 'E', MUTE, 12, bold=True)
f.term(200, 22).text(200, 14, P('U', '+VCC'), ACC, 13, bold=True).part('R', (200, 26), (200, 110), P('RC', 'RC'), 14, 5, anchor='start').wire((200, 110), (200, 126)); ground(f, 200, 194)
f.text(260, 160, P('K', ''), ACC, 13, 'start', True)
f.term(40, 160).text(40, 145, P('VI', 'Vin'), ACC, 13, bold=True).part('R', (44, 160), (162, 160), P('RB', 'RB'), 0, -16); T['t_bjtsw'] = f.svg()
f = Fig(360, 220); opamp(f, 170, 120); f.term(30, 100).text(22, 86, P('VI', 'Vin'), ACC, 13, 'start', True).part('R', (34, 100), (130, 100), P('N', 'Rin'), 0, 24).wire((130, 100), (170, 100)).dot(140, 100)
f.wire((140, 100), (140, 40)).part('R', (140, 40), (280, 40), P('F', 'Rf'), 0, -16).wire((280, 40), (280, 120)).wire((250, 120), (320, 120)).dot(280, 120).term(324, 120).text(330, 145, P('O', 'Vout'), ACC, 13, 'end', True)
f.wire((170, 140), (150, 140), (150, 160)); ground(f, 150, 160); T['t_inv'] = f.svg()
f = Fig(360, 230); opamp(f, 170, 100, False); f.term(30, 80).text(22, 66, P('VI', 'Vin'), ACC, 13, 'start', True).wire((34, 80), (170, 80))
f.wire((170, 120), (140, 120), (140, 150)).dot(140, 150).part('R', (140, 150), (140, 200), P('N', 'R1'), -14, 5, anchor='end'); ground(f, 140, 200)
f.wire((140, 150), (190, 150)).part('R', (190, 150), (280, 150), P('F', 'Rf'), 0, 24).wire((280, 150), (280, 100)).wire((250, 100), (320, 100)).dot(280, 100).term(324, 100).text(330, 84, P('O', 'Vout'), ACC, 13, 'end', True)
T['t_noninv'] = f.svg()
f = Fig(340, 140); f.wire((10, 70), (50, 70)).wire((290, 70), (330, 70)); f.add('<rect x="50" y="45" width="240" height="50" rx="22" fill="#ecd9b0"/>')
for x, c, top in ((88, '#7b4a24', 'חום'), (132, '#1b1b1b', 'שחור'), (176, '#f08a1c', 'כתום'), (252, '#c9a227', 'זהב')):
    f.add(f'<rect x="{x-6}" y="46" width="12" height="48" fill="{c}" stroke="none"/>'); f.text(x, 32, top, MUTE, 12)
ask(f, 125, 'R = ?'); T['q_bands'] = f.svg()
F.update(T)
# ================= C#: תרשימי זרימה, טבלאות מעקב, מערכים וחלוקה עם שארית (cs_*)
BLUE, LBLUE, LOR = '#0a63d8', '#e8f1fd', '#fdeee3'
def cbox(f, cx, cy, w, h, t, fill='#fff', c=INK, size=13, rx=8):
    f.add(f'<rect x="{cx-w/2}" y="{cy-h/2}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke-width="1.8"/>'); return f.text(cx, cy + 5, t, c, size, bold=True)
def cdia(f, cx, cy, w, h, t):
    f.add(f'<polygon points="{cx},{cy-h/2} {cx+w/2},{cy} {cx},{cy+h/2} {cx-w/2},{cy}" fill="{LOR}" stroke-width="1.8"/>'); return f.text(cx, cy + 5, t, INK, 13, bold=True)
def carr(f, pts, lab=None, lx=0, ly=0, c=INK):
    f.add(f'<polyline fill="none" stroke="{c}" stroke-width="1.8" points="%s"/>' % ' '.join('%g,%g' % p for p in pts))
    (x1, y1), (x2, y2) = pts[-2], pts[-1]; a = math.degrees(math.atan2(y2 - y1, x2 - x1))
    f.add(f'<polygon points="{x2},{y2} {x2-9},{y2-5} {x2-9},{y2+5}" fill="{c}" stroke="{c}" transform="rotate({a:g} {x2} {y2})"/>')
    if lab: f.text(pts[0][0] + lx, pts[0][1] + ly, lab, ACC, 12, bold=True)
    return f
def ctable(cols, rows, widths=None, hl=None):  # טבלת מעקב. hl = שורה מודגשת
    widths = widths or [90] * len(cols); W = sum(widths) + 20; rh = 30; f = Fig(W, 24 + rh * (len(rows) + 1))
    xs = [10]; [xs.append(xs[-1] + w) for w in widths]
    f.add(f'<rect x="10" y="10" width="{W-20}" height="{rh}" fill="{LBLUE}" stroke="none"/>')
    if hl is not None: f.add(f'<rect x="10" y="{10 + rh * (hl + 1)}" width="{W-20}" height="{rh}" fill="{LOR}" stroke="none"/>')
    for i, c in enumerate(cols): f.text((xs[i] + xs[i + 1]) / 2, 10 + rh / 2 + 5, c, BLUE, 13, bold=True)
    for r, row in enumerate(rows):
        for i, v in enumerate(row): f.text((xs[i] + xs[i + 1]) / 2, 10 + rh * (r + 1.5) + 5, v, INK, 13, bold=i == 0)
    for k in range(len(rows) + 2): f.add(f'<line x1="10" x2="{W-10}" y1="{10 + rh * k}" y2="{10 + rh * k}" stroke="#c9d6e4" stroke-width="1"/>')
    for x in xs: f.add(f'<line x1="{x}" x2="{x}" y1="10" y2="{10 + rh * (len(rows) + 1)}" stroke="#c9d6e4" stroke-width="1"/>')
    return f.svg()
def cells(name, vals, hl=(), note='', W=None):
    n = len(vals); cw = 52; W = W or max(320, 120 + n * cw); f = Fig(W, 120 if note else 96); x0 = (W - n * cw) / 2 + 20
    f.text(x0 - 12, 50, name, INK, 15, 'end', True)
    for i, v in enumerate(vals):
        x = x0 + i * cw; f.add(f'<rect x="{x}" y="28" width="{cw}" height="38" fill="{LOR if i in hl else LBLUE}" stroke-width="1.8"/>')
        f.text(x + cw / 2, 52, str(v), ACC if i in hl else INK, 16, bold=True); f.text(x + cw / 2, 84, str(i), MUTE, 12)
    f.text(x0 - 12, 84, 'אינדקס', MUTE, 11, 'end')
    if note: f.text(W / 2, 112, note, INK, 13, bold=True)
    return f.svg()
C = {}
# קלט ופלט
f = Fig(360, 150); cbox(f, 60, 60, 90, 44, 'מקלדת', '#fff'); cbox(f, 180, 60, 90, 44, 'התוכנית', LBLUE, BLUE); cbox(f, 300, 60, 90, 44, 'מסך', '#fff')
carr(f, [(105, 60), (135, 60)]); carr(f, [(225, 60), (255, 60)]); f.text(120, 30, 'קלט', ACC, 13, bold=True); f.text(240, 30, 'פלט', ACC, 13, bold=True)
f.text(110, 112, 'Console.ReadLine()', MUTE, 11); f.text(260, 112, 'Console.WriteLine()', MUTE, 11); f.add(f'<line x1="110" y1="100" x2="120" y2="70" stroke="{MUTE}" stroke-width="1" stroke-dasharray="3 3"/><line x1="255" y1="100" x2="240" y2="70" stroke="{MUTE}" stroke-width="1" stroke-dasharray="3 3"/>')
C['cs_io'] = f.svg()
# חלוקה עם שארית: 17 עיגולים, 3 קבוצות של 5 ועוד 2
f = Fig(360, 150)
for g in range(3):
    gx = 20 + g * 100; f.add(f'<rect x="{gx}" y="22" width="92" height="40" rx="10" fill="{LBLUE}" stroke="{BLUE}" stroke-width="1.4"/>')
    for k in range(5): f.add(f'<circle cx="{gx + 12 + k * 17}" cy="42" r="6.5" fill="{BLUE}" stroke="none"/>')
for k in range(2): f.add(f'<circle cx="{322 + k * 17}" cy="42" r="6.5" fill="{ACC}" stroke="none"/>')
f.text(160, 90, '17 / 5 = 3', BLUE, 15, bold=True); f.text(160, 112, '3 קבוצות שלמות של 5', MUTE, 12); f.text(330, 90, '17 % 5 = 2', ACC, 15, 'end', True); f.text(330, 134, 'נשארו 2', ACC, 12, 'end'); C['cs_mod'] = f.svg()
# ספרות של מספר
f = Fig(360, 140)
for i, d in enumerate('347'): f.add(f'<rect x="{110 + i * 48}" y="20" width="44" height="50" rx="8" fill="{LOR if i == 2 else LBLUE}" stroke-width="1.8"/>'); f.text(132 + i * 48, 54, d, ACC if i == 2 else INK, 24, bold=True)
f.text(132, 88, 'מאות', MUTE, 11); f.text(180, 88, 'עשרות', MUTE, 11); f.text(228, 88, 'אחדות', MUTE, 11)
f.text(250, 120, '347 % 10 = 7', ACC, 14, 'start', True); f.text(100, 120, '347 / 10 = 34', BLUE, 14, 'end', True); C['cs_digits'] = f.svg()
# זמן
f = Fig(340, 120); f.add(f'<rect x="20" y="30" width="300" height="34" rx="8" fill="{LBLUE}" stroke-width="1.4"/><rect x="20" y="30" width="133" height="34" rx="8" fill="{BLUE}" stroke="none"/><rect x="153" y="30" width="133" height="34" fill="{BLUE}" opacity=".75" stroke="none"/><rect x="286" y="30" width="34" height="34" rx="8" fill="{ACC}" stroke="none"/>')
f.text(86, 52, '60', '#fff', 14, bold=True); f.text(220, 52, '60', '#fff', 14, bold=True); f.text(303, 52, '15', '#fff', 14, bold=True); f.text(170, 20, '135 דקות', INK, 13, bold=True)
f.text(150, 94, '135 / 60 = 2', BLUE, 14, bold=True); f.text(305, 94, '135 % 60 = 15', ACC, 14, 'end', True); C['cs_time'] = f.svg()
# i++ ו-++i
C['cs_inc'] = ctable(['שורה', 'i', 'a', 'b'], [['int i = 5;', '5', '', ''], ['int a = i++;', '6', '5', ''], ['int b = ++i;', '7', '5', '7']], [130, 60, 60, 60])
# if
f = Fig(340, 300); cbox(f, 150, 28, 170, 36, 'קלט age'); carr(f, [(150, 46), (150, 66)]); cdia(f, 150, 100, 150, 64, 'age >= 18'); carr(f, [(150, 132), (150, 166)], 'כן', 16, 14)
cbox(f, 150, 186, 170, 36, 'מדפיסים: מבוגר', LBLUE); carr(f, [(150, 204), (150, 246)]); cbox(f, 150, 266, 170, 36, 'מדפיסים: סוף'); carr(f, [(225, 100), (300, 100), (300, 266), (235, 266)], 'לא', 30, -8); C['cs_if'] = f.svg()
# if-else
f = Fig(340, 270); cdia(f, 170, 50, 160, 64, 'grade >= 55'); carr(f, [(90, 50), (70, 50), (70, 120)], 'כן', -6, -8); carr(f, [(250, 50), (270, 50), (270, 120)], 'לא', 6, -8)
cbox(f, 70, 140, 110, 36, 'עבר', LBLUE); cbox(f, 270, 140, 110, 36, 'נכשל', LOR); carr(f, [(70, 158), (70, 200), (160, 200)]); carr(f, [(270, 158), (270, 200), (180, 200)])
f.dot(170, 200); carr(f, [(170, 200), (170, 222)]); cbox(f, 170, 242, 120, 34, 'ממשיכים'); f.text(170, 112, 'בדיוק אחד מהשניים', MUTE, 12); C['cs_ifelse'] = f.svg()
# else if
f = Fig(360, 320); cdia(f, 110, 46, 160, 60, 'grade >= 90'); cdia(f, 110, 146, 160, 60, 'grade >= 70'); cbox(f, 290, 46, 110, 34, 'מצוין', LBLUE); cbox(f, 290, 146, 110, 34, 'טוב', LBLUE); cbox(f, 110, 240, 140, 34, 'צריך לשפר', LOR)
carr(f, [(190, 46), (235, 46)], 'כן', 20, -8); carr(f, [(190, 146), (235, 146)], 'כן', 20, -8); carr(f, [(110, 76), (110, 116)], 'לא', 16, 24); carr(f, [(110, 176), (110, 223)], 'לא', 16, 26)
f.text(180, 300, 'רק הראשון שנכון מתבצע', MUTE, 12); C['cs_elseif'] = f.svg()
# for
f = Fig(360, 330); cbox(f, 150, 26, 140, 34, 'int i = 1'); carr(f, [(150, 43), (150, 66)]); cdia(f, 150, 98, 140, 60, 'i <= 3'); carr(f, [(150, 128), (150, 160)], 'כן', 16, 14)
cbox(f, 150, 178, 150, 34, 'הדפסת i * 2', LBLUE); carr(f, [(150, 195), (150, 222)]); cbox(f, 150, 240, 100, 34, 'i++', LOR); carr(f, [(100, 240), (40, 240), (40, 98), (80, 98)])
carr(f, [(220, 98), (300, 98), (300, 150)], 'לא', 30, -8); cbox(f, 300, 168, 80, 34, 'סוף');
f.text(180, 290, 'אתחול פעם אחת · תנאי לפני כל סיבוב · קידום בסוף', MUTE, 12); C['cs_for'] = f.svg()
C['cs_fortrace'] = ctable(['i', 'i <= 3', 'מודפס'], [['1', 'כן', '2'], ['2', 'כן', '4'], ['3', 'כן', '6'], ['4', 'לא', 'סוף']], [80, 100, 100], hl=3)
# while
f = Fig(360, 300); cbox(f, 150, 26, 120, 34, 'int n = 1'); carr(f, [(150, 43), (150, 66)]); cdia(f, 150, 98, 140, 60, 'n &lt; 20'); carr(f, [(150, 128), (150, 160)], 'כן', 16, 14)
cbox(f, 150, 178, 150, 34, 'הדפסת n', LBLUE); carr(f, [(150, 195), (150, 222)]); cbox(f, 150, 240, 120, 34, 'n = n * 3', LOR); carr(f, [(90, 240), (40, 240), (40, 98), (80, 98)])
carr(f, [(220, 98), (300, 98), (300, 150)], 'לא', 30, -8); cbox(f, 300, 168, 80, 34, 'יציאה'); C['cs_while'] = f.svg()
C['cs_whiletrace'] = ctable(['n', 'n < 20', 'מודפס'], [['1', 'כן', '1'], ['3', 'כן', '3'], ['9', 'כן', '9'], ['27', 'לא', '—']], [80, 100, 100], hl=3).replace('>n < 20<', '>n &lt; 20<')
C['cs_sentinel'] = ctable(['x', 'x != 0', 'sum'], [['5', 'כן', '5'], ['3', 'כן', '8'], ['0', 'לא', '8']], [80, 100, 100], hl=2)
C['cs_digtrace'] = ctable(['n', 'n % 10', 'sum', 'n / 10'], [['352', '2', '2', '35'], ['35', '5', '7', '3'], ['3', '3', '10', '0'], ['0', '—', '10', '']], [70, 80, 70, 80], hl=3)
# מערכים
C['cs_arr0'] = cells('grades', [0] * 5, note='grades.Length = 5')
C['cs_arr1'] = cells('a', [7, 0, 8, 0, 0], hl=(0, 2), note='a[0] = 7 · a[2] = 8')
C['cs_arr2'] = cells('b', [4, 8, 15, 16], hl=(3,), note='b[3] = 16 · b.Length = 4')
C['cs_arrrev'] = cells('arr', ['', '', '', '', ''], note='מ-4 עד 0: מהתא האחרון לראשון')
C['cs_arrmax'] = cells('a', [6, 13, 2, 9], hl=(1,), note='max = 13')
F.update(C)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'figs.js')
open(out, 'w', encoding='utf-8').write('// נוצר אוטומטית מ-content/figs.py. לא לערוך ידנית.\nexport const FIGS = ' + json.dumps(F, ensure_ascii=False, indent=0) + ';\n')
html = '<meta charset=utf-8><body dir=rtl style="font-family:sans-serif">' + ''.join(f'<h3>{k}</h3><div style="max-width:360px;border:1px solid #ccc">{v}</div>' for k, v in F.items())
open('/tmp/claude-0/s/937094100141/scratchpad/figs.html', 'w', encoding='utf-8').write(html)
print(len(F), 'figs')
