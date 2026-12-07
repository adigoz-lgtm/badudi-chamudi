// מצפין את השירים, התמונות ורשימת השירים לתיקיית data/
// קורא את הסיסמה מהקובץ .password (נשאר רק במחשב, לא עולה ל-GitHub)
// קורא את המקוריים מתיקיית private/ (גם היא לא עולה ל-GitHub)
//
// הרצה:  node tools/encrypt.mjs

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import os from 'node:os';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PRIVATE = path.join(ROOT, 'private');
const DATA = path.join(ROOT, 'data');
const ITERATIONS = 600000;
const IMAGE_MAX_SIZE = 1024; // פיקסלים, הצלע הארוכה

// ----- סיסמה -----
const pwFile = path.join(ROOT, '.password');
if (!fs.existsSync(pwFile)) {
  console.error('חסר קובץ .password בתיקיית הפרויקט');
  process.exit(1);
}
const password = fs.readFileSync(pwFile, 'utf8').trim().normalize('NFC');
if (password.length < 6) {
  console.error('הסיסמה קצרה מדי');
  process.exit(1);
}

// ----- salt קבוע (כדי שקבצים לא ישתנו סתם בכל הרצה) -----
const saltFile = path.join(PRIVATE, 'salt.txt');
if (!fs.existsSync(saltFile)) {
  fs.writeFileSync(saltFile, crypto.randomBytes(16).toString('hex'));
}
const salt = Buffer.from(fs.readFileSync(saltFile, 'utf8').trim(), 'hex');

const bits = crypto.pbkdf2Sync(Buffer.from(password, 'utf8'), salt, ITERATIONS, 64, 'sha256');
const encKey = bits.subarray(0, 32); // מפתח ההצפנה (גם הדפדפן מחשב אותו)
const ivKey = bits.subarray(32, 64); // משמש רק כאן, ליצירת IV יציב

// הצפנה דטרמיניסטית: אותו תוכן -> אותו קובץ מוצפן, כדי שהטלפון לא יוריד מחדש מה שלא השתנה
function encrypt(plain) {
  const iv = crypto.createHmac('sha256', ivKey).update(plain).digest().subarray(0, 12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encKey, iv);
  const ct = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  return Buffer.concat([iv, ct]);
}

function writeEncrypted(plain) {
  const out = encrypt(plain);
  const name = crypto.createHash('sha256').update(out).digest('hex').slice(0, 20) + '.bin';
  fs.writeFileSync(path.join(DATA, name), out);
  return 'data/' + name;
}

// הקטנת תמונה ל-JPG עם הכלי sips של המק
function shrinkImage(file) {
  const tmp = path.join(os.tmpdir(), 'badudi-' + crypto.randomBytes(6).toString('hex') + '.jpg');
  execFileSync('sips', ['-Z', String(IMAGE_MAX_SIZE), '-s', 'format', 'jpeg', '-s', 'formatOptions', '82', file, '--out', tmp], { stdio: 'ignore' });
  const buf = fs.readFileSync(tmp);
  fs.unlinkSync(tmp);
  return buf;
}

// ----- עיבוד -----
const library = JSON.parse(fs.readFileSync(path.join(PRIVATE, 'library.json'), 'utf8'));
fs.rmSync(DATA, { recursive: true, force: true });
fs.mkdirSync(DATA);

const out = [];
for (const song of library) {
  const audioPath = path.join(PRIVATE, song.audio);
  const imagePath = path.join(PRIVATE, song.image);
  if (!fs.existsSync(audioPath)) throw new Error('חסר קובץ שיר: ' + song.audio);
  if (!fs.existsSync(imagePath)) throw new Error('חסרה תמונה: ' + song.image);

  out.push({
    title: song.title,
    audio: writeEncrypted(fs.readFileSync(audioPath)),
    image: writeEncrypted(shrinkImage(imagePath)),
  });
  console.log('✓', song.title);
}

// רשימת השירים עצמה, מוצפנת. בתחילת הקובץ: salt (16 בתים), שהדפדפן צריך כדי לחשב את המפתח
const libEnc = encrypt(Buffer.from(JSON.stringify(out), 'utf8'));
fs.writeFileSync(path.join(DATA, 'library.bin'), Buffer.concat([salt, libEnc]));

// ----- עדכון רשימת הקבצים ב-service-worker.js -----
const dataFiles = fs.readdirSync(DATA).sort().map((f) => './data/' + f);
const version = crypto.createHash('sha256')
  .update(dataFiles.join('|'))
  .update(fs.readFileSync(path.join(DATA, 'library.bin')))
  .update(fs.readFileSync(path.join(ROOT, 'script.js')))
  .update(fs.readFileSync(path.join(ROOT, 'style.css')))
  .update(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\?v=[\w-]+/g, ''))
  .update(fs.readFileSync(path.join(ROOT, 'service-worker.js'), 'utf8').replace(/const CACHE_NAME = '[^']*';/, '').replace(/\/\/ DATA-FILES-START[\s\S]*\/\/ DATA-FILES-END/, ''))
  .digest('hex').slice(0, 10);

// מספר גרסה בכתובת של script.js ו-style.css, כדי שהטלפון לא ישתמש בעותק ישן שלהם
const indexPath = path.join(ROOT, 'index.html');
const indexHtml = fs.readFileSync(indexPath, 'utf8')
  .replace(/(href="style\.css)(\?v=[\w-]+)?"/, `$1?v=${version}"`)
  .replace(/(src="script\.js)(\?v=[\w-]+)?"/, `$1?v=${version}"`);
fs.writeFileSync(indexPath, indexHtml);

const swPath = path.join(ROOT, 'service-worker.js');
let sw = fs.readFileSync(swPath, 'utf8');
sw = sw.replace(/const CACHE_NAME = '[^']*';/, `const CACHE_NAME = 'badudi-${version}';`);
sw = sw.replace(
  /\/\/ DATA-FILES-START[\s\S]*\/\/ DATA-FILES-END/,
  '// DATA-FILES-START (נוצר אוטומטית ע"י tools/encrypt.mjs)\n' +
    dataFiles.map((f) => `  '${f}',`).join('\n') +
    '\n  // DATA-FILES-END'
);
fs.writeFileSync(swPath, sw);

const total = dataFiles.reduce((s, f) => s + fs.statSync(path.join(ROOT, f)).size, 0);
console.log(`\nהסתיים: ${out.length} שירים, ${(total / 1e6).toFixed(1)}MB מוצפנים, גרסת cache ${version}`);
