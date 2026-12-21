// Publishes firestore.rules (or the rollback) to the live project.
// Before the strict rules go live it waits until the manager's app has written every
// person's permission record and tagged older records. Only "ready"/"not ready" is logged;
// details go to settings/rules in Firestore, which only signed-in members can read.
import { readFileSync } from 'node:fs';
import admin from 'firebase-admin';
const SA = process.env.FIREBASE_SA; if (!SA) { console.log('missing secret'); process.exit(1) }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(SA)) });
const db = admin.firestore();
const mode = process.env.MODE === 'rollback' ? 'rollback' : 'secure';
const file = mode === 'rollback' ? new URL('./rollback.rules', import.meta.url) : new URL('../firestore.rules', import.meta.url);
const status = db.collection('settings').doc('rules');

async function readiness() {
  const people = (await db.collection('people').get()).docs.map(d => d.data());
  const emails = new Set(people.map(p => String(p.email || '').trim().toLowerCase()).filter(Boolean));
  const members = (await db.collection('members').get()).docs;
  const noRec = members.filter(m => emails.has(m.id) && m.data().v !== 2).length;
  let noRc = 0;
  for (const c of ['notes', 'posts', 'tasks', 'just', 'rfi']) noRc += (await db.collection(c).get()).docs.filter(d => !Array.isArray(d.data().rc)).length;
  return { noRec, noRc, ok: noRec === 0 && noRc === 0 };
}

if (mode === 'secure') {
  const tries = +(process.env.WAIT_MIN || 25);
  let r;
  for (let i = 0; i <= tries; i++) {
    r = await readiness();
    await status.set({ id: 'rules', mode, waiting: !r.ok, missingRecords: r.noRec, untagged: r.noRc, ts: Date.now() }, { merge: true });
    if (r.ok) break;
    console.log('not ready yet — waiting for the manager to open the app');
    if (i < tries) await new Promise(ok => setTimeout(ok, 60000));
  }
  if (!r.ok) { console.log('not ready — stopped, nothing changed'); process.exit(1) }
  console.log('ready');
}
await admin.securityRules().releaseFirestoreRulesetFromSource(readFileSync(file, 'utf8'));
await status.set({ id: 'rules', mode, live: mode, waiting: false, liveTs: Date.now() }, { merge: true });
console.log(mode === 'rollback' ? 'rollback rules are live' : 'secure rules are live');
