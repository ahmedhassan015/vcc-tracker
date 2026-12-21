// VCC Tracker — automatic sync of the E1 and E2 logs from OneDrive into the app's database.
// Runs on GitHub Actions (see .github/workflows/sync.yml). Excel is the master:
//  - every changed drawing/material in the workbook is written to the app;
//  - changes approved in the app and not yet typed into Excel are kept until Excel matches;
//  - nothing is written when the download fails or the workbook's own summary does not add up.
// It prints counts only (the repository is public), never any project data.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import XLSX from 'xlsx';
import admin from 'firebase-admin';

const ROOT = new URL('..', import.meta.url).pathname;
const NOW = Date.now();
const DAY = new Date(NOW + 3 * 3600e3).toISOString().slice(0, 10); // Saudi date
const log = (...a) => console.log(...a);

// ---------- the app's own parsing rules, taken from app.js so the server reads the logs exactly like the app
function extract(src, names) {
  const out = [], spans = [];
  for (const n of names) {
    let i = src.indexOf('\nfunction ' + n + '(');
    if (i < 0) i = src.indexOf('\nconst ' + n + '=');
    if (i < 0) { const m = new RegExp('[;\\n]const ' + n + '=').exec(src); if (m) i = src.lastIndexOf('\n', m.index) }
    if (i < 0) throw new Error('missing ' + n);
    if (spans.some(([a, b]) => i + 1 >= a && i + 1 < b)) continue;
    i++;
    let d = 0, j = i, started = false;
    for (; j < src.length; j++) {
      const c = src[j];
      if (c === '{' || c === '(' || c === '[') { d++; started = true }
      else if (c === '}' || c === ')' || c === ']') d--;
      else if (c === '\n' && started && d === 0) break;
    }
    spans.push([i, j]); out.push(src.slice(i, j));
  }
  return out.join('\n');
}
const APP = fs.readFileSync(ROOT + 'app.js', 'utf8');
const ctx = { XLSX, console, Date }; // the outer Date, so the app's `v instanceof Date` checks work on the dates SheetJS returns
vm.createContext(ctx);
vm.runInContext(`const pad=n=>String(n).padStart(2,'0');const dstr=d0=>{const d=new Date(d0.getTime()+12*3600e3);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};/* rounds to the nearest day: SheetJS can return 23:59:51 of the day before */const TODAY=${JSON.stringify(DAY)};\n` +
  extract(APP, ['parseE1', 'parseE2', 'parseSum', 'keysE1', 'keyE2', 'FIELDS', 'fv', 'toDoc', 'fromDoc', 'logView', 'sid', 'hsh', 'docIdE1', 'docIdE2']) +
  `\nthis.API={parseE1,parseE2,parseSum,keysE1,keyE2,FIELDS,fv,toDoc,fromDoc,docIdE1,docIdE2,hsh};`, ctx);
const A = ctx.API;

// ---------- Firebase (service account from the FIREBASE_SA secret)
const need = ['E1_URL', 'E2_URL', 'FIREBASE_SA'].filter(k => !process.env[k]);
let sa = null;
try { sa = JSON.parse(process.env.FIREBASE_SA || 'null') } catch (e) { }
if (!sa || need.length) { console.log('Not set up yet — missing secret(s): ' + (need.join(', ') || 'FIREBASE_SA is not valid JSON')); process.exit(0) } // quiet until the secrets are added, so GitHub does not email a failure every 15 minutes
admin.initializeApp({ credential: admin.credential.cert(sa) });
const db = admin.firestore();
const PACKED = { e1: 12, e2: 4 };
const chunkOf = (kind, id) => 'p' + (((s) => { let h = 5381; for (let i = 0; i < s.length; i++)h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h })(id) % PACKED[kind]);

async function note(id, text, kind = 'sync') {
  const ref = db.collection('notes').doc(id);
  if ((await ref.get()).exists) return; // one notification per problem per day
  await ref.set({ id, kind, text: String(text).slice(0, 400), item: '', ts: Date.now() });
}
async function audit(action, item, nw) {
  const id = 'au' + crypto.randomBytes(6).toString('hex');
  await db.collection('audit').doc(id).set({ id, who: '', src: 'auto-sync', action, item, old: '', nw: String(nw).slice(0, 200), ts: Date.now() });
}

// ---------- OneDrive download: tries every way a personal "Anyone with the link" share can be fetched.
// Logs only the method, host and status — never the link itself (the repository is public).
const isZip = b => b && b[0] === 0x50 && b[1] === 0x4b;
const shareId = u => 'u!' + Buffer.from(u).toString('base64').replace(/=+$/, '').replace(/\//g, '_').replace(/\+/g, '-');
async function get(u, opt = {}) { const r = await fetch(u, { redirect: 'follow', ...opt, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', ...(opt.headers || {}) } }); return r }
async function download(url, kind) {
  const notes = [], say = (m, r, extra = '') => notes.push(`${m}: ${r ? r.status + ' ' + (r.headers.get('content-type') || '').split(';')[0] + ' @' + new URL(r.url).host : 'error'}${extra}`);
  const tryBin = async (m, u, opt) => { try { const r = await get(u, opt); if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); if (isZip(b)) { log(kind, 'downloaded'); return b } say(m, r, ' (not a file)') } else say(m, r) } catch (e) { notes.push(m + ': ' + (e.cause?.code || e.name)) } return null };
  const tryJson = async (m, u) => { try { const r = await get(u, { headers: { Accept: 'application/json' } }); if (!r.ok) { say(m, r); return null } const j = await r.json(); return j['@content.downloadUrl'] || j['@microsoft.graph.downloadUrl'] || null } catch (e) { notes.push(m + ': ' + (e.cause?.code || e.name)); return null } };
  let b;
  // 1) the OneDrive shares API, straight to the content
  if ((b = await tryBin('shares-content', 'https://api.onedrive.com/v1.0/shares/' + shareId(url) + '/root/content'))) return b;
  // 2) the shares API asking for a download address
  for (const base of ['https://api.onedrive.com/v1.0/shares/', 'https://graph.microsoft.com/v1.0/shares/']) {
    const d = await tryJson('shares-item ' + new URL(base).host, base + shareId(url) + '/driveItem');
    if (d && (b = await tryBin('downloadUrl', d))) return b;
  }
  // 3) open the link, then build a direct download from what the page points to
  let fin = url;
  try { const r = await get(url); fin = r.url; say('open link', r) } catch (e) { notes.push('open link: ' + (e.cause?.code || e.name)) }
  const q = (() => { try { return new URL(fin).searchParams } catch (e) { return new URLSearchParams() } })(), q0 = (() => { try { return new URL(url).searchParams } catch (e) { return new URLSearchParams() } })();
  const cid = q.get('cid') || q0.get('cid'), resid = q.get('resid') || q.get('id') || q0.get('resid'), authkey = q.get('authkey') || q0.get('authkey'), redeem = q.get('redeem');
  if (redeem && (b = await tryBin('redeem-content', 'https://api.onedrive.com/v1.0/shares/u!' + redeem + '/root/content'))) return b;
  if (redeem) { const d = await tryJson('redeem-item', 'https://api.onedrive.com/v1.0/shares/u!' + redeem + '/driveItem'); if (d && (b = await tryBin('redeem-downloadUrl', d))) return b }
  if (resid) {
    const ak = authkey ? '&authkey=' + encodeURIComponent(authkey) : '';
    if ((b = await tryBin('live-download', 'https://onedrive.live.com/download?resid=' + encodeURIComponent(resid) + (cid ? '&cid=' + cid : '') + ak))) return b;
    if (cid && (b = await tryBin('drive-item', `https://api.onedrive.com/v1.0/drives/${cid}/items/${encodeURIComponent(resid)}/content` + (authkey ? '?authkey=' + encodeURIComponent(authkey) : '')))) return b;
  }
  // 4) the link itself with download=1, and the embed-to-download trick
  for (const u of [url, fin]) if ((b = await tryBin('download=1', u + (u.includes('?') ? '&' : '?') + 'download=1'))) return b;
  if (/\/(embed|redir|view|edit)(\.aspx)?\?/.test(fin) && (b = await tryBin('embed→download', fin.replace(/\/(embed|redir|view|edit)(\.aspx)?\?/, '/download?')))) return b;
  const linkType = /1drv\.ms/.test(url) ? 'short 1drv.ms link' : /onedrive\.live\.com/.test(url) ? 'onedrive.live.com link' : /sharepoint\.com/.test(url) ? 'SharePoint link' : 'other link';
  const e = new Error('Could not download (the link returned a web page, not the Excel file)'); e.detail = [linkType, ...notes].slice(0, 14); throw e;
}

// ---------- the workbook's own summary must add up (same checks as the guide)
function checks(kind, sum) {
  const bad = [];
  if (!sum) return ['summary sheet not found'];
  if (kind === 'e1') {
    for (const blk of ['b', 'st', 'ex']) for (const [k, r] of Object.entries(sum[blk] || {})) { const [, , act, a, b, c, ur] = r; if (act !== a + b + c + ur) bad.push(`E1 ${k}: submitted ${act} ≠ A+B+C+UR ${a + b + c + ur}`) }
  } else {
    for (const [k, r] of Object.entries(sum.rows || {})) { const [tot, , , , sub, ur, ab, cd, ns] = r; if (sub !== ab + cd + ur) bad.push(`E2 ${k}: submitted ${sub} ≠ A/B+C/D+UR ${ab + cd + ur}`); if (tot !== sub + ns) bad.push(`E2 ${k}: total ${tot} ≠ submitted + not submitted ${sub + ns}`) }
  }
  return bad;
}
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const norm = (v) => (v === undefined || v === '' ? null : v);

async function syncKind(kind, url, state) {
  const res = { ok: false, at: NOW };
  const buf = await download(url, kind);
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  const wb = XLSX.read(buf, { type: 'buffer', cellDates: true });
  const rows = kind === 'e1' ? A.parseE1(wb) : A.parseE2(wb);
  if (!rows.length) throw new Error('no ' + kind.toUpperCase() + ' sheets found in the file');
  const sum = A.parseSum(wb, kind, kind.toUpperCase() + ' (OneDrive)');
  const bad = checks(kind, sum);
  if (bad.length) { res.msg = 'Summary checks failed: ' + bad.slice(0, 3).join(' · '); res.checks = bad.length; return res }

  // current log in the app
  const packs = await db.collection(kind + '_packed').get();
  const docs = {}; packs.forEach(p => Object.entries(p.data().items || {}).forEach(([id, d]) => docs[id] = d));
  const byK = {}; Object.values(docs).forEach(d => { if (d.k) byK[d.k] = d });
  const curN = Object.keys(docs).length;
  if (curN > 50 && rows.length < curN * 0.5) throw new Error(`the file has only ${rows.length} rows, the app has ${curN} — not synced`);

  // approved app changes that Excel has not caught up with yet
  const chg = (await db.collection('chg').where('st', '==', 'approved').get()).docs.map(d => d.data()).filter(c => c.kind === kind && !c.excelOk);
  const held = {}; chg.forEach(c => (held[c.k] = held[c.k] || []).push(c));

  const keys = kind === 'e1' ? A.keysE1(rows) : rows.map(A.keyE2);
  const idf = kind === 'e1' ? A.docIdE1 : A.docIdE2;
  const writes = {}, seen = new Set(), caught = [], behind = [];
  let add = 0, chgN = 0, del = 0;
  const put = (id, d) => { (writes[chunkOf(kind, id)] = writes[chunkOf(kind, id)] || {})[id] = d };
  rows.forEach((x, i) => {
    const k = keys[i]; seen.add(k); const o = byK[k];
    const hs = held[k] || [];
    if (hs.some(c => c.type === 'del')) { hs.filter(c => c.type === 'del').forEach(c => behind.push(c)); return } // deleted in the app, still in Excel
    if (!o) { const id = idf(k); put(id, { ...A.toDoc(x, kind, k), id, ord: i, ts: NOW, by: '', src: 'OneDrive auto-sync' }); add++; return }
    const ov = A.fromDoc(o, kind);
    if (kind === 'e1') { x.grp = ov.grp || x.grp; x.sec = ov.sec || x.sec; x.sub = ov.sub || x.sub }
    const nd = A.toDoc(x, kind, k);
    // keep the fields of approved app edits until Excel shows the same value
    hs.filter(c => c.type === 'edit').forEach(c => {
      const ok = (c.fields || []).every(f => A.fv(x, f) === A.fv(A.fromDoc(c.doc, kind), f));
      if (ok) caught.push(c); else { (c.fields || []).forEach(f => { nd[f] = o[f] }); behind.push(c) }
    });
    hs.filter(c => c.type === 'new').forEach(c => caught.push(c));
    const diff = Object.keys(nd).filter(f => !['k'].includes(f) && !same(norm(nd[f]), norm(o[f])));
    if (!diff.length && o.ord === i) return;
    put(o.id, { ...o, ...nd, id: o.id, ord: i, ...(diff.length ? { ts: NOW, by: '', src: 'OneDrive auto-sync' } : {}) });
    if (diff.length) chgN++;
  });
  // rows no longer in Excel: removed, except rows added in the app that Excel does not have yet
  const gone = Object.values(docs).filter(d => d.k && !seen.has(d.k));
  const keepNew = new Set(chg.filter(c => c.type === 'new').map(c => c.k));
  const toDel = gone.filter(d => !keepNew.has(d.k));
  chg.filter(c => c.type === 'new' && !seen.has(c.k)).forEach(c => behind.push(c));
  chg.filter(c => c.type === 'del' && !seen.has(c.k)).forEach(c => caught.push(c));
  if (toDel.length > Math.max(20, curN * 0.05)) { res.msg = `${toDel.length} rows are missing from the file — nothing was removed. Check the file.`; }
  else toDel.forEach(d => { put(d.id, null); del++ });

  for (const [ch, items] of Object.entries(writes)) {
    await db.runTransaction(async tx => {
      const ref = db.collection(kind + '_packed').doc(ch); const s = await tx.get(ref);
      const cur = { ...((s.exists && s.data().items) || {}) };
      for (const [id, d] of Object.entries(items)) { if (d === null) delete cur[id]; else cur[id] = JSON.parse(JSON.stringify(d)) }
      tx.set(ref, { items: cur, ts: Date.now() });
    });
  }
  for (const c of caught) await db.collection('chg').doc(c.id).update({ excelOk: true, excelAt: NOW });
  if (state.hash !== hash || add || chgN || del) {
    await db.collection('settings').doc('sum_' + kind).set({ ...JSON.parse(JSON.stringify(sum)), id: 'sum_' + kind, ts: Date.now() + 1000, by: 'auto-sync' });
    const b = buf.toString('base64'), C = 700000, n = Math.max(1, Math.ceil(b.length / C));
    for (let i = 0; i < n; i++) await db.collection('tpl').doc(kind + '_' + i).set({ id: kind + '_' + i, b: b.slice(i * C, (i + 1) * C) });
    await db.collection('tpl').doc(kind).set({ id: kind, n, name: kind.toUpperCase() + '_Log (OneDrive).xlsx', ts: Date.now() });
  }
  if (add || chgN || del) {
    await audit(kind.toUpperCase() + ' synced from OneDrive', 'auto-sync', `${add} new · ${chgN} changed · ${del} removed`);
    await note('as-' + kind + '-' + NOW, `${kind.toUpperCase()} updated from OneDrive: ${add} new, ${chgN} changed${del ? ', ' + del + ' removed' : ''}.`);
  }
  if (behind.length) await note(`as-behind-${kind}-${DAY}`, `${behind.length} approved app change(s) in ${kind.toUpperCase()} are not in the Excel log yet — Document Control, please update Excel.`, 'chg');
  Object.assign(res, { ok: !res.msg, rows: rows.length, add, chg: chgN, del, behind: behind.length, hash });
  return res;
}

const stRef = db.collection('settings').doc('autosync');
const prev = (await stRef.get()).data() || {};
const status = { id: 'autosync', lastRun: NOW, lastOk: prev.lastOk || 0 };
let allOk = true;
for (const kind of ['e1', 'e2']) {
  try {
    const r = await syncKind(kind, process.env[kind.toUpperCase() + '_URL'].trim(), prev[kind] || {});
    status[kind] = r;
    log(kind, r.ok ? 'ok' : 'not synced', 'rows', r.rows ?? '-', 'new', r.add ?? '-', 'changed', r.chg ?? '-', 'removed', r.del ?? '-');
    if (!r.ok) { allOk = false; await note(`as-fail-${kind}-${DAY}`, `${kind.toUpperCase()} auto-sync: ${r.msg}`) }
  } catch (e) {
    allOk = false; const m = String(e.message || e);
    status[kind] = { ok: false, at: NOW, msg: m, detail: e.detail || null, hash: (prev[kind] || {}).hash }; // details stay in the app (behind sign-in), not in the public log
    log(kind, 'failed:', /download/i.test(m) ? 'download failed' : 'error');
    await note(`as-fail-${kind}-${DAY}`, `${kind.toUpperCase()} auto-sync stopped: ${m}. If the OneDrive link changed, update the ${kind.toUpperCase()}_URL secret on GitHub.`);
  }
}
if (allOk) { status.lastOk = NOW; if ((prev.e1 && !prev.e1.ok) || (prev.e2 && !prev.e2.ok)) await note('as-back-' + NOW, 'Auto-sync from OneDrive is working again.') }
await stRef.set(JSON.parse(JSON.stringify(status)));
process.exit(0);
