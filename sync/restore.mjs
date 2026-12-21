// VCC Tracker — put a backup back into Firebase (for example into a new project after a disaster).
// Usage (on a computer with Node, or a GitHub workflow):
//   FIREBASE_SA='<service account json>' CONFIRM=yes node sync/restore.mjs <unpacked backup folder>
// It writes every record of data/*.json with its original id. Existing records with the same id are replaced.
import fs from 'node:fs';
import path from 'node:path';
import admin from 'firebase-admin';
const dir = process.argv[2];
if (!dir || !fs.existsSync(path.join(dir, 'data'))) { console.log('Give the unpacked backup folder (the one with data/ inside).'); process.exit(1) }
if (process.env.CONFIRM !== 'yes') { console.log('Nothing written. Set CONFIRM=yes to restore.'); process.exit(1) }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
const db = admin.firestore();
let n = 0;
for (const f of fs.readdirSync(path.join(dir, 'data')).filter(f => f.endsWith('.json'))) {
  const col = f.slice(0, -5), rows = JSON.parse(fs.readFileSync(path.join(dir, 'data', f), 'utf8'));
  for (const r of rows) { const { __id, ...d } = r; await db.collection(col).doc(__id).set(d); n++ }
  console.log(col + ': ' + rows.length);
}
console.log('restored ' + n + ' records');
