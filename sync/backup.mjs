// VCC Tracker — full backup of the project data (everything except the private chats and the GitHub key).
// Writes a folder that the workflow then packs into a password-protected .7z:
//   data/<collection>.json   every record, as stored (used by restore.mjs)
//   files/E1_Log.xlsx, files/E2_Log.xlsx   the last Excel logs the sync downloaded
//   files/RFI/<RFI no>/<file>   the RFI attachments
// It prints counts only (the repository is public), never any project data.
import fs from 'node:fs';
import path from 'node:path';
import admin from 'firebase-admin';

const MARK = process.argv.includes('--mark');
const OUT = process.argv.filter(a => !a.startsWith('--'))[2] || '/tmp/vcc-backup';
const SKIP = new Set(['chats', 'dm', 'secrets']); // private chats stay private; the GitHub key is not copied
const KNOWN = ['people', 'members', 'settings', 'posts', 'just', 'notes', 'audit', 'nummap', 'mails', 'targets', 'tasks', 'updates', 'actions', 'kpi',
  'e1_packed', 'e2_packed', 'rfi', 'rfiblob', 'xer', 'boq', 'ir', 'tko', 'cert', 'acx', 'chg', 'mtgs', 'tpl'];

let sa = null;
try { sa = JSON.parse(process.env.FIREBASE_SA || 'null') } catch (e) { }
if (!sa) { console.log('missing FIREBASE_SA'); process.exit(1) }
admin.initializeApp({ credential: admin.credential.cert(sa) });
const db = admin.firestore();

// after the encrypted file is stored: remember when the last backup was made (checked by the sync, shown in the app)
if (MARK) {
  const m = JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8'));
  const docs = Object.values(m.collections).reduce((a, b) => a + b, 0);
  await db.collection('settings').doc('backup').set({ id: 'backup', ts: Date.now(), day: m.day, docs, collections: Object.keys(m.collections).length, excel: m.excel, attachments: m.attachments });
  console.log('backup recorded'); process.exit(0);
}
const safe = s => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').trim().slice(0, 120) || 'file';
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'data'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'files', 'RFI'), { recursive: true });

let names = KNOWN;
if (db.listCollections) { try { names = [...new Set([...KNOWN, ...(await db.listCollections()).map(c => c.id)])] } catch (e) { } }
names = names.filter(n => !SKIP.has(n)).sort();

const D = {};
let docs = 0;
for (const n of names) {
  const s = await db.collection(n).get();
  D[n] = s.docs.map(d => ({ ...d.data(), __id: d.id }));
  docs += D[n].length;
  fs.writeFileSync(path.join(OUT, 'data', n + '.json'), JSON.stringify(D[n]));
}

// the Excel logs as files
let xl = 0;
for (const k of ['e1', 'e2']) {
  const head = (D.tpl || []).find(x => x.__id === k);
  if (!head) continue;
  let b = '';
  for (let i = 0; i < (head.n || 1); i++) { const c = (D.tpl || []).find(x => x.__id === k + '_' + i); if (!c) { b = ''; break } b += c.b || '' }
  if (b) { fs.writeFileSync(path.join(OUT, 'files', k.toUpperCase() + '_Log.xlsx'), Buffer.from(b, 'base64')); xl++ }
}

// RFI attachments as files
const blob = new Map((D.rfiblob || []).map(x => [x.__id, x.b || '']));
let att = 0;
for (const r of D.rfi || []) {
  for (const f of r.files || []) {
    let b = '';
    for (let i = 0; i < (f.n || 1); i++) { const c = blob.get(f.id + '_' + i); if (c == null) { b = ''; break } b += c }
    if (!b) continue;
    const dir = path.join(OUT, 'files', 'RFI', safe(r.no || r.id));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, safe(f.name)), Buffer.from(b, 'base64')); att++;
  }
}

const day = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
fs.writeFileSync(path.join(OUT, 'README.txt'),
  `VCC Tracker backup — Civil Defense Building 811024 — ${day}\n\n` +
  `data/      every record of the app (${docs} records in ${names.length} collections). Private chats are not included.\n` +
  `files/     E1 and E2 Excel logs as last synced from OneDrive, and the RFI attachments.\n` +
  `site/      the app itself (web pages, sync and backup scripts, security rules) to put it back online anywhere.\n\n` +
  `To restore into Firebase: run sync/restore.mjs with this folder (see the repository).\n`);
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ day, ts: Date.now(), collections: Object.fromEntries(names.map(n => [n, D[n].length])), excel: xl, attachments: att }));
const sizes = names.map(n => [n, D[n].length, Buffer.byteLength(JSON.stringify(D[n]))]).sort((a, b) => b[2] - a[2]);
console.log('size by collection (records, KB): ' + sizes.map(([n, c, b]) => `${n} ${c}/${Math.round(b / 1024)}`).join(' · '));
console.log(`backup ready: ${names.length} collections, ${docs} records, ${xl} Excel logs, ${att} attachments`);
