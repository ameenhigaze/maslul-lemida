// בדיקות של המנוע: כל שורה היא תוכנית, קלט, ופלט צפוי (כמו ב-C# אמיתי) או שגיאה צפויה
import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const { runCs } = await import(path.join(root, 'csharp.js'));
let ok = 0, bad = 0;
const t = (name, code, out, input = '') => { const r = runCs(code, { input }); if (r.ok && r.out === out) ok++; else { bad++; console.log('FAIL', name, '\n  expected', JSON.stringify(out), '\n  got     ', JSON.stringify(r.out), r.error || '', r.line ? 'line ' + r.line : ''); } };
const e = (name, code, re, kind = 'compile', line, input = '') => { const r = runCs(code, { input }); if (!r.ok && r.kind === kind && re.test(r.error) && (line == null || r.line === line)) ok++; else { bad++; console.log('FAIL(err)', name, '\n  got', r.ok ? 'OK ' + JSON.stringify(r.out) : r.kind + ': ' + r.error + ' line ' + r.line); } };
const W = s => `using System;\nclass Program\n{\n    static void Main(string[] args)\n    {\n${s}\n    }\n}`;

// --- בסיס
t('hello', W('Console.WriteLine("שלום עולם");'), 'שלום עולם\n');
t('top-level', 'Console.Write("a"); Console.Write(1); Console.WriteLine();', 'a1\n');
t('int division', 'Console.WriteLine(7 / 2); Console.WriteLine(-7 / 2); Console.WriteLine(7 % 3); Console.WriteLine(-7 % 3);', '3\n-3\n1\n-1\n');
t('double', 'Console.WriteLine(7 / 2.0); Console.WriteLine(1.0 / 3); Console.WriteLine(10.0 / 2); Console.WriteLine(0.1 + 0.2);', '3.5\n0.3333333333333333\n5\n0.30000000000000004\n');
t('cast', 'double d = 3.99; int i = (int)d; Console.WriteLine(i); Console.WriteLine((double)7 / 2); Console.WriteLine((int)-3.7);', '3\n3.5\n-3\n');
t('concat', 'int a = 3, b = 4; Console.WriteLine("a+b=" + a + b); Console.WriteLine("a+b=" + (a + b)); Console.WriteLine(a + b + "!");', 'a+b=34\na+b=7\n7!\n');
t('bool print', 'bool b = 5 > 3; Console.WriteLine(b); Console.WriteLine(!b); Console.WriteLine("x" + true);', 'True\nFalse\nxTrue\n');
t('char', "char c = 'A'; Console.WriteLine(c); Console.WriteLine(c + 1); Console.WriteLine((char)(c + 1)); c++; Console.WriteLine(c); Console.WriteLine('7' - '0');", 'A\n66\nB\nB\n7\n');
t('inc', 'int a = 2; int b = a++ + 5; Console.WriteLine(a); Console.WriteLine(b); int c = ++a * 2; Console.WriteLine(c);', '3\n7\n8\n');
t('overflow', 'int x = int.MaxValue; x++; Console.WriteLine(x); long y = 2147483647L + 1; Console.WriteLine(y);', '-2147483648\n2147483648\n');
t('compound', 'int s = 10; s += 5; s -= 3; s *= 2; s /= 5; s %= 3; Console.WriteLine(s); string t = "a"; t += 1; t += \'b\'; Console.WriteLine(t);', '1\na1b\n');
// --- קלט
t('input', 'string name = Console.ReadLine(); int age = int.Parse(Console.ReadLine()); Console.WriteLine("שלום " + name + ", בעוד שנה תהיה בן " + (age + 1));', 'שלום דנה, בעוד שנה תהיה בן 16\n', 'דנה\n15');
t('double input', 'double p = double.Parse(Console.ReadLine()); int n = int.Parse(Console.ReadLine()); Console.WriteLine(p * n);', '50\n', '12.5\n4\n');
t('convert', 'int a = Convert.ToInt32(Console.ReadLine()); double b = Convert.ToDouble("2.5"); Console.WriteLine(a * b); Console.WriteLine(Convert.ToInt32(2.5)); Console.WriteLine(Convert.ToInt32(3.5));', '10\n2\n4\n', '4');
// --- תנאים ולולאות
t('if-else', 'int g = 75; if (g >= 90) Console.WriteLine("A"); else if (g >= 70) Console.WriteLine("B"); else Console.WriteLine("C");', 'B\n');
t('for', 'for (int i = 1; i <= 3; i++) Console.Write(i + " ");', '1 2 3 ');
t('nested for', 'for (int i = 1; i <= 3; i++) { for (int j = 1; j <= i; j++) Console.Write("*"); Console.WriteLine(); }', '*\n**\n***\n');
t('while break continue', 'int i = 0; while (true) { i++; if (i % 2 == 0) continue; if (i > 7) break; Console.Write(i); }', '1357');
t('do-while', 'int n = 0; do { n++; } while (n < 5); Console.WriteLine(n);', '5\n');
t('switch', 'int d = 3; switch (d) { case 1: Console.WriteLine("א"); break; case 2: case 3: Console.WriteLine("ב-ג"); break; default: Console.WriteLine("?"); break; }', 'ב-ג\n');
t('switch string', 'string s = "b"; switch (s) { case "a": Console.WriteLine(1); break; case "b": Console.WriteLine(2); break; }', '2\n');
t('ternary', 'int x = 5; string s = x % 2 == 0 ? "זוגי" : "אי-זוגי"; Console.WriteLine(s);', 'אי-זוגי\n');
t('logic', 'int x = 15; Console.WriteLine(x % 3 == 0 && x % 5 == 0); Console.WriteLine(x < 0 || x > 10);', 'True\nTrue\n');
// --- מערכים
t('array', 'int[] a = { 3, 8, 1, 6 }; int s = 0; for (int i = 0; i < a.Length; i++) if (a[i] > 2) s += a[i]; Console.WriteLine(s); Console.WriteLine(a.Length);', '17\n4\n');
t('new array defaults', 'int[] a = new int[3]; string[] s = new string[2]; bool[] b = new bool[1]; Console.WriteLine(a[0] + "," + a[2]); Console.WriteLine(s[0] == null); Console.WriteLine(b[0]);', '0,0\nTrue\nFalse\n');
t('foreach', 'int[] a = new int[] { 1, 2, 3 }; int s = 0; foreach (int x in a) s += x; Console.WriteLine(s); foreach (char c in "אב") Console.Write(c + "-");', '6\nא-ב-');
t('2d', 'int[,] m = new int[2, 3]; for (int i = 0; i < m.GetLength(0); i++) for (int j = 0; j < m.GetLength(1); j++) m[i, j] = i * 10 + j; Console.WriteLine(m[1, 2]); Console.WriteLine(m.Length);', '12\n6\n');
t('2d init', 'int[,] m = { { 1, 2 }, { 3, 4 } }; Console.WriteLine(m[1, 0] + m[0, 1]);', '5\n');
t('array methods', 'int[] a = { 5, 2, 9, 1 }; Array.Sort(a); Console.WriteLine(string.Join(", ", a)); Array.Reverse(a); Console.WriteLine(a[0]); Console.WriteLine(Array.IndexOf(a, 2)); Console.WriteLine(a.Max() + " " + a.Min() + " " + a.Sum());', '1, 2, 5, 9\n9\n2\n9 1 17\n');
t('array ref', W('        int[] a = { 1, 2 };\n        Change(a);\n        Console.WriteLine(a[0]);\n    }\n    static void Change(int[] x)\n    {\n        x[0] = 99;'), '99\n');
// --- פעולות
t('methods', W('        Console.WriteLine(Sum(3, 4));\n        Console.WriteLine(IsEven(7));\n        Hello("דנה");\n    }\n    static int Sum(int a, int b)\n    {\n        return a + b;\n    }\n    static bool IsEven(int n) => n % 2 == 0;\n    static void Hello(string name)\n    {\n        Console.WriteLine("שלום " + name);'), '7\nFalse\nשלום דנה\n');
t('recursion', W('        Console.WriteLine(Fact(5));\n        Console.WriteLine(Fib(10));\n    }\n    static int Fact(int n)\n    {\n        if (n <= 1) return 1;\n        return n * Fact(n - 1);\n    }\n    static int Fib(int n)\n    {\n        if (n < 2) return n;\n        return Fib(n - 1) + Fib(n - 2);'), '120\n55\n');
t('overload', W('        Console.WriteLine(F(2));\n        Console.WriteLine(F(2.5));\n    }\n    static int F(int x) { return x * 2; }\n    static double F(double x) { return x * 3; }'), '4\n7.5\n');
t('ref', W('        int a = 1, b = 2;\n        Swap(ref a, ref b);\n        Console.WriteLine(a + " " + b);\n    }\n    static void Swap(ref int x, ref int y)\n    {\n        int t = x; x = y; y = t;'), '2 1\n');
t('static field', 'using System;\nclass Program\n{\n    static int count = 0;\n    static void Add() { count++; }\n    static void Main()\n    {\n        Add(); Add();\n        Console.WriteLine(count);\n    }\n}', '2\n');
t('top-level method', 'Console.WriteLine(Sq(4));\nstatic int Sq(int x) => x * x;', '16\n');
t('namespace', 'using System;\nnamespace App\n{\n    internal class Program\n    {\n        static void Main(string[] args)\n        {\n            Console.WriteLine("ok");\n        }\n    }\n}', 'ok\n');
// --- מחרוזות
t('string methods', 'string s = "Hello World"; Console.WriteLine(s.Length); Console.WriteLine(s.ToUpper()); Console.WriteLine(s.Substring(6)); Console.WriteLine(s.Substring(0, 5)); Console.WriteLine(s.IndexOf(\'o\')); Console.WriteLine(s.Contains("World")); Console.WriteLine(s[1]); Console.WriteLine(s.Replace("l", "L"));', '11\nHELLO WORLD\nWorld\nHello\n4\nTrue\ne\nHeLLo WorLd\n');
t('split', 'string[] p = "a,b,c".Split(\',\'); Console.WriteLine(p.Length + p[2]);', '3c\n');
t('compare', 'Console.WriteLine("abc".CompareTo("abd")); Console.WriteLine("b" == "b"); Console.WriteLine("abc".Equals("abc"));', '-1\nTrue\nTrue\n');
t('interp', 'int x = 5; double d = 2.5; string n = "דן"; Console.WriteLine($"{n} בן {x}, {d * 2}, {d:F2}, {x,3}|{{}}");', 'דן בן 5, 5, 2.50,   5|{}\n');
t('composite', 'Console.WriteLine("{0} + {1} = {2}", 2, 3, 2 + 3); Console.WriteLine("{0:F1}", 3.14159); Console.WriteLine(string.Format("[{0,-4}]", "ab"));', '2 + 3 = 5\n3.1\n[ab  ]\n');
t('tostring fmt', 'double d = 1234.5; Console.WriteLine(d.ToString("F2")); Console.WriteLine(d.ToString("N1")); Console.WriteLine(d.ToString("0.00")); Console.WriteLine((5).ToString("D3")); Console.WriteLine(0.5.ToString("#.##"));', '1234.50\n1,234.5\n1234.50\n005\n.5\n');
t('new string', 'Console.WriteLine(new string(\'*\', 4));', '****\n');
t('char methods', "char c = 'a'; Console.WriteLine(char.ToUpper(c)); Console.WriteLine(char.IsDigit('5')); Console.WriteLine(char.IsLetter('5'));", 'A\nTrue\nFalse\n');
// --- Math
t('math', 'Console.WriteLine(Math.Abs(-5)); Console.WriteLine(Math.Max(3, 8)); Console.WriteLine(Math.Pow(2, 10)); Console.WriteLine(Math.Sqrt(16)); Console.WriteLine(Math.Round(2.5)); Console.WriteLine(Math.Round(3.5)); Console.WriteLine(Math.Round(2.567, 2)); Console.WriteLine(Math.Floor(-2.5)); Console.WriteLine(Math.Ceiling(2.1));', '5\n8\n1024\n4\n2\n4\n2.57\n-3\n3\n');
t('math pi', 'double r = 2; Console.WriteLine(Math.PI * r * r);', '12.566370614359172\n');
t('big double', 'Console.WriteLine(1e15); Console.WriteLine(123456789.0 * 1000); Console.WriteLine(0.00001);', '1E+15\n123456789000\n1E-05\n');
t('random', 'Random r = new Random(); int x = r.Next(1, 7); Console.WriteLine(x >= 1 && x <= 6);', 'True\n');
t('list', 'using System.Collections.Generic;\nList<int> l = new List<int>(); l.Add(3); l.Add(5); l.Insert(0, 1); Console.WriteLine(l.Count + " " + l[0] + " " + l.Contains(5)); l.RemoveAt(1); foreach (int x in l) Console.Write(x);', '3 1 True\n15');
t('const', 'const int N = 3; int[] a = new int[N]; Console.WriteLine(a.Length);', '3\n');
t('var', 'var x = 5; var s = "a"; var d = 1.5; Console.WriteLine(x + s + d);', '5a1.5\n');
t('comments', '// הערה\nint x = 1; /* עוד\nהערה */ Console.WriteLine(x);', '1\n');

// --- שגיאות הידור (כמו המהדר)
e('missing ;', 'int x = 5\nConsole.WriteLine(x);', /חסר ;/, 'compile', 1);
e('undeclared', 'x = 5;', /השם x לא מוכר.*CS0103/, 'compile', 1);
e('case typo', 'int sum = 0;\nConsole.WriteLine(Sum);', /אולי התכוונתם ל-sum/, 'compile', 2);
e('writeline typo', 'Console.Writeline("hi");', /אין Writeline.*אותיות גדולות/);
e('double to int', 'int x = 2.5;', /double לתוך int.*\(int\)/, 'compile', 1);
e('string to int', 'int x = Console.ReadLine();', /int\.Parse/);
e('int to string', 'string s = 5;', /ToString/);
e('unassigned', 'int sum;\nsum += 5;', /עדיין לא קיבל ערך.*CS0165/, 'compile', 2);
e('unassigned read', 'int x;\nConsole.WriteLine(x);', /CS0165/, 'compile', 2);
e('assign in if', 'int x = 1;\nif (x = 5) Console.WriteLine(1);', /==/);
e('semicolon after if', 'int x = 1;\nif (x > 0);\nConsole.WriteLine(1);', /CS0642/);
e('redeclare', 'int x = 1;\nint x = 2;', /כבר יש משתנה בשם x/);
e('redeclare in loop', 'int i = 0;\nfor (int i = 0; i < 3; i++) { }', /כבר יש משתנה בשם i/);
e('missing static', 'using System;\nclass Program\n{\n    static void Main()\n    {\n        F();\n    }\n    void F() { }\n}', /static.*CS0120/, 'compile', 6);
e('missing return', 'using System;\nclass P\n{\n    static int F(int x) { if (x > 0) return 1; }\n    static void Main() { }\n}', /CS0161/);
e('void return value', 'using System;\nclass P\n{\n    static void F() { return 5; }\n    static void Main() { }\n}', /void/);
e('wrong arg count', 'using System;\nclass P\n{\n    static int F(int x) { return x; }\n    static void Main() { F(1, 2); }\n}', /מקבלת 1 פרמטרים, אבל נשלחו 2/);
e('string compare <', 'string a = "a", b = "b";\nbool c = a < b;', /CompareTo/);
e('length method', 'string s = "ab";\nint n = s.Length();', /בלי סוגריים/);
e('lowercase length', 'int[] a = new int[3];\nint n = a.length;', /Length באות גדולה/);
e('no Main', 'using System;\nclass P\n{\n    static void F() { }\n}', /Main/);
e('unclosed string', 'Console.WriteLine("abc);', /מחרוזת לא נסגרה/);
e('smart quotes', 'Console.WriteLine(“abc”);', /מירכאות/);
e('switch fallthrough', 'int x = 1;\nswitch (x) { case 1: Console.WriteLine(1); case 2: break; }', /break/);
e('missing brace', 'for (int i = 0; i < 3; i++) {\nConsole.WriteLine(i);', /חסר }/);
e('2d index', 'int[,] m = new int[2, 2];\nm[0] = 1;', /שני מיקומים/);
e('expression statement', 'int x = 1;\nx == 2;', /אולי התכוונתם ל-=/);
e('break outside loop', 'break;', /רק בתוך לולאה/);
// --- שגיאות בזמן ריצה
e('index out of range', 'int[] a = new int[3];\na[3] = 1;', /מחוץ למערך.*IndexOutOfRangeException/, 'runtime', 2);
e('div zero', 'int a = 5, b = 0;\nConsole.WriteLine(a / b);', /DivideByZeroException/, 'runtime', 2);
e('format', 'int x = int.Parse("abc");', /FormatException/, 'runtime', 1);
e('no more input', 'int x = int.Parse(Console.ReadLine());', /נגמר הקלט/, 'runtime', 1, '');
e('infinite loop', 'int i = 0;\nwhile (i < 10) { }', /לולאה שלא נגמרת/, 'runtime');
e('stack overflow', 'using System;\nclass P\n{\n    static int F(int n) { return F(n + 1); }\n    static void Main() { F(0); }\n}', /רקורסיה|StackOverflow/, 'runtime');
e('null array', 'int[] a = null;\nConsole.WriteLine(a.Length);', /null/, 'runtime');
e('substring', 'string s = "abc";\nConsole.WriteLine(s.Substring(2, 5));', /ArgumentOutOfRange/, 'runtime', 2);
console.log(`features: ${ok} ok, ${bad} failed`);
process.exit(bad ? 1 : 0);
