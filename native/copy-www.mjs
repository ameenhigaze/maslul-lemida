// מעתיק את קבצי האפליקציה (בלי בדיקות, תוכן מקור והגדרות שרת) לתיקייה www, שנארזת בתוך האפליקציה לחנויות.
import { cpSync, rmSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), out = join(here, 'www');
const SKIP = new Set(['native', 'tests', 'content', 'node_modules', '.git', '.github', '__pycache__', 'firebase.json', 'firestore.rules', 'README.md', 'firestore.indexes.json']);
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
let n = 0;
for (const f of readdirSync(root)) {
  if (SKIP.has(f) || f.startsWith('.') || f.endsWith('.log')) continue;
  cpSync(join(root, f), join(out, f), { recursive: true }); n++;
}
console.log(`www: ${n} items copied`);
