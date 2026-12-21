// Checks the Firestore security rules against the emulator with made-up people and data.
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, deleteDoc, collection, query, where } from 'firebase/firestore';

const env = await initializeTestEnvironment({ projectId: 'demo-vcc', firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 } });
const OWNER = 'ahmedhassan101193@gmail.com';
const rec = (pid, o = {}) => ({ pid, mgr: false, log: false, all: false, du: [], d: [], pg: ['dash'], v: 2, ...o });
await env.withSecurityRulesDisabled(async c => {
  const db = c.firestore(), S = (p, d) => setDoc(doc(db, p), d);
  await S('members/amr@x.com', rec('amr', { d: ['Electrical'], pg: ['dash', 'rfi', 'issues', 'e1', 'e2', 'tasks', 'updates'] }));
  await S('members/sad@x.com', rec('sad', { d: ['Mechanical'] }));
  await S('members/civ@x.com', rec('civ', { d: ['Civil', 'Staircase', 'External', 'Utilities'] }));
  await S('members/dc@x.com', rec('dc', { log: true, all: true, du: ['log', 'ir'], pg: ['*'] }));
  await S('members/pro@x.com', rec('pro', { all: true }));
  await S('members/tl@x.com', rec('tl', { du: ['tasks'] }));
  await S('members/m2@x.com', rec('m2', { mgr: true, log: true, all: true, pg: ['*'] }));
  for (const [id, role] of [['amr', 'Engineer'], ['sad', 'Engineer'], ['dc', 'Document Control'], ['m2', 'Manager']]) await S('people/' + id, { id, n: id, role, mobile: '' });
  await S('notes/n1', { id: 'n1', text: 'a', rc: ['amr'] }); await S('notes/n2', { id: 'n2', text: 'b', rc: ['sad'] });
  await S('posts/p1', { id: 'p1', by: 'm2', text: '@amr', rc: ['m2', 'amr'] }); await S('posts/p2', { id: 'p2', by: 'm2', text: '@sad', rc: ['m2', 'sad'] });
  await S('tasks/t1', { id: 't1', who: 'amr', by: 'm2', st: 0, rc: ['amr', 'm2'] }); await S('tasks/t2', { id: 't2', who: 'sad', by: 'm2', st: 0, rc: ['sad', 'm2'] });
  await S('updates/u1', { id: 'u1', who: 'amr', done: 'x' }); await S('updates/u2', { id: 'u2', who: 'sad', done: 'y' });
  await S('actions/a1', { id: 'a1', who: 'amr', st: 'open' }); await S('actions/a2', { id: 'a2', who: 'sad', st: 'open' });
  await S('rfi/f1', { id: 'f1', g: 'Electrical', by: 'sad', rc: ['sad'] }); await S('rfi/f2', { id: 'f2', g: 'Mechanical', by: 'sad', rc: ['sad'] }); await S('rfi/f3', { id: 'f3', g: 'Civil', by: 'civ', rc: ['civ', 'amr'] }); await S('rfi/f4', { id: 'f4', g: 'Staircase', by: 'dc', rc: ['dc'] });
  await S('rfiblob/b1', { id: 'b1', rfi: 'f2', b: 'xx' }); await S('rfiblob/b2', { id: 'b2', rfi: 'f1', b: 'yy' });
  await S('chg/c1', { id: 'c1', by: 'amr', st: 'pending' }); await S('chg/c2', { id: 'c2', by: 'sad', st: 'pending' });
  await S('just/j1', { id: 'j1', owner: 'amr', by: 'amr', st: 'submitted', rc: ['amr'] }); await S('just/j2', { id: 'j2', owner: 'sad', by: 'sad', st: 'submitted', rc: ['sad'] });
  await S('settings/main', { id: 'main', planSrc: 'log', tpl: {} });
  await S('e1_packed/p0', { items: {} });
  await S('audit/x1', { id: 'x1', who: 'm2', action: 'a' });
  await S('dm/uamr', { memRead: 1, mgrRead: 1 }); await S('dm/uamr/m/1', { id: '1', from: 'uowner', kind: 'order', st: 'open', text: 'do it' });
  await S('dm/usad/m/1', { id: '1', from: 'usad', kind: 'msg', text: 'hi' });
  await S('mtgs/mt1', { id: 'mt1', title: 'Coord', st: 'scheduled', att: ['amr'] });
});
const as = (uid, email) => env.authenticatedContext(uid, { email }).firestore();
const amr = as('uamr', 'amr@x.com'), sad = as('usad', 'sad@x.com'), civ = as('uciv', 'civ@x.com'), dc = as('udc', 'dc@x.com'), pro = as('upro', 'pro@x.com'), tl = as('utl', 'tl@x.com'), m2 = as('um2', 'm2@x.com'), own = as('uowner', OWNER), stranger = as('ux', 'nobody@x.com');
const anon = env.unauthenticatedContext().firestore();

let pass = 0, fail = 0;
async function t(name, p, ok, count) {
  try { const r = await (ok ? assertSucceeds(p) : assertFails(p)); if (count != null && r && r.size !== count) throw new Error('expected ' + count + ' docs, got ' + r.size); pass++ }
  catch (e) { fail++; console.log('FAIL:', name, '—', String(e.message || e).split('\n')[0]) }
}
const Q = (db, c, ...w) => getDocs(w.length ? query(collection(db, c), where(...w)) : collection(db, c));
const G = (db, p) => getDoc(doc(db, p));
const W = (db, p, d) => setDoc(doc(db, p), d);

// ---- an engineer (Electrical)
await t('eng: own notifications', Q(amr, 'notes', 'rc', 'array-contains', 'amr'), true, 1);
await t('eng: all notifications', Q(amr, 'notes'), false);
await t('eng: someone else\'s notification', G(amr, 'notes/n2'), false);
await t('eng: own daily updates', Q(amr, 'updates', 'who', '==', 'amr'), true, 1);
await t('eng: all daily updates', Q(amr, 'updates'), false);
await t('eng: another person\'s daily update', G(amr, 'updates/u2'), false);
await t('eng: post own update', W(amr, 'updates/u3', { id: 'u3', who: 'amr', done: 'z' }), true);
await t('eng: post update as someone else', W(amr, 'updates/u4', { id: 'u4', who: 'sad', done: 'z' }), false);
await t('eng: own tasks', Q(amr, 'tasks', 'rc', 'array-contains', 'amr'), true, 1);
await t('eng: all tasks', Q(amr, 'tasks'), false);
await t('eng: move own task stage', W(amr, 'tasks/t1', { id: 't1', who: 'amr', by: 'm2', st: 1, rc: ['amr', 'm2'] }), true);
await t('eng: reassign own task', W(amr, 'tasks/t1', { id: 't1', who: 'sad', by: 'm2', st: 1, rc: ['amr', 'm2'] }), false);
await t('eng: add a task', W(amr, 'tasks/t9', { id: 't9', who: 'sad', by: 'amr', st: 0, rc: ['sad', 'amr'] }), false);
await t('eng: own MOM actions', Q(amr, 'actions', 'who', '==', 'amr'), true, 1);
await t('eng: all MOM actions', Q(amr, 'actions'), false);
await t('eng: posts that mention him', Q(amr, 'posts', 'rc', 'array-contains', 'amr'), true, 1);
await t('eng: all posts', Q(amr, 'posts'), false);
await t('eng: new post', W(amr, 'posts/p9', { id: 'p9', by: 'amr', text: 'hi', rc: ['amr'] }), false);
await t('eng: reply to his post', W(amr, 'posts/r1', { id: 'r1', parent: 'p1', by: 'amr', text: 'ok', rc: ['m2', 'amr'] }), true);
await t('eng: reply to a post he is not in', W(amr, 'posts/r2', { id: 'r2', parent: 'p2', by: 'amr', text: 'ok', rc: ['m2', 'sad', 'amr'] }), false);
await t('eng: RFIs he is in', Q(amr, 'rfi', 'rc', 'array-contains', 'amr'), true, 1);
await t('eng: RFIs of his discipline', Q(amr, 'rfi', 'g', 'in', ['Electrical']), true, 1);
await t('eng: RFIs of another discipline', Q(amr, 'rfi', 'g', 'in', ['Mechanical']), false);
await t('eng: all RFIs', Q(amr, 'rfi'), false);
await t('eng: attachment of an RFI he can see', G(amr, 'rfiblob/b2'), true);
await t('eng: attachment of an RFI he cannot see', G(amr, 'rfiblob/b1'), false);
await t('eng: own justifications', Q(amr, 'just', 'rc', 'array-contains', 'amr'), true, 1);
await t('eng: all justifications', Q(amr, 'just'), false);
await t('eng: own app changes', Q(amr, 'chg', 'by', '==', 'amr'), true, 1);
await t('eng: all app changes', Q(amr, 'chg'), false);
await t('eng: send a change for approval', W(amr, 'chg/c3', { id: 'c3', by: 'amr', st: 'pending' }), true);
await t('eng: approve a change himself', W(amr, 'chg/c4', { id: 'c4', by: 'amr', st: 'approved' }), false);
await t('eng: read team list', Q(amr, 'people'), true);
await t('eng: make himself Manager', W(amr, 'people/amr', { id: 'amr', n: 'amr', role: 'Manager', mobile: '' }), false);
await t('eng: set his WhatsApp', W(amr, 'people/amr', { id: 'amr', n: 'amr', role: 'Engineer', mobile: '+966500000000', wa: true }), true);
await t('eng: link his own account', W(amr, 'people/amr', { id: 'amr', n: 'amr', role: 'Engineer', mobile: '+966500000000', wa: true, uid: 'uamr' }), true);
await t('eng: change someone else\'s number', W(amr, 'people/sad', { id: 'sad', n: 'sad', role: 'Engineer', mobile: '1' }), false);
await t('eng: own permission record', G(amr, 'members/amr@x.com'), true);
await t('eng: someone else\'s permission record', G(amr, 'members/sad@x.com'), false);
await t('eng: list permission records', Q(amr, 'members'), false);
await t('eng: give himself manager rights', W(amr, 'members/amr@x.com', rec('amr', { mgr: true })), false);
await t('eng: change settings', W(amr, 'settings/main', { id: 'main', planSrc: 'log', tpl: { x: 1 } }), false);
await t('eng: read settings', G(amr, 'settings/main'), true);
await t('eng: read logs', Q(amr, 'e1_packed'), true);
await t('eng: write logs', W(amr, 'e1_packed/p0', { items: { x: 1 } }), false);
await t('eng: read change history', Q(amr, 'audit'), false);
await t('eng: add to change history', W(amr, 'audit/x2', { id: 'x2', who: 'amr', action: 'a' }), true);
await t('eng: add history as someone else', W(amr, 'audit/x3', { id: 'x3', who: 'sad', action: 'a' }), false);
await t('eng: edit history', W(amr, 'audit/x1', { id: 'x1', who: 'm2', action: 'changed' }), false);
await t('eng: his chat', Q(amr, 'dm/uamr/m'), true);
await t('eng: someone else\'s chat', Q(amr, 'dm/usad/m'), false);
await t('eng: send a message', W(amr, 'dm/uamr/m/2', { id: '2', from: 'uamr', kind: 'msg', text: 'hello' }), true);
await t('eng: fake a message from the manager', W(amr, 'dm/uamr/m/3', { id: '3', from: 'uowner', kind: 'msg', text: 'approved' }), false);
await t('eng: mark an order done', W(amr, 'dm/uamr/m/1', { id: '1', from: 'uowner', kind: 'order', st: 'done', doneAt: 5, text: 'do it' }), true);
await t('eng: rewrite an order', W(amr, 'dm/uamr/m/1', { id: '1', from: 'uowner', kind: 'order', st: 'done', doneAt: 5, text: 'nothing' }), false);
await t('eng: mark chat read', W(amr, 'dm/uamr', { memRead: 9, mgrRead: 1 }), true);
await t('eng: meeting schedule', Q(amr, 'mtgs'), true);
await t('eng: ask for a meeting', W(amr, 'mtgs/mt2', { id: 'mt2', title: 'Clash', st: 'requested', reqBy: 'amr', by: 'amr', att: ['amr'] }), true);
await t('eng: schedule a meeting himself', W(amr, 'mtgs/mt3', { id: 'mt3', title: 'X', st: 'scheduled', reqBy: 'amr', by: 'amr', att: ['amr'] }), false);
await t('eng: unknown collection', Q(amr, 'secret'), false);

// ---- Civil engineer sees staircase / external / utilities RFIs too
await t('civil: staircase RFIs', Q(civ, 'rfi', 'g', 'in', ['Civil', 'Staircase', 'External', 'Utilities']), true, 2);

// ---- Document Control
await t('dc: all app changes', Q(dc, 'chg'), true);
await t('dc: all RFIs', Q(dc, 'rfi'), true);
await t('dc: write logs', W(dc, 'e1_packed/p0', { items: { x: 1 } }), true);
await t('dc: log summary', W(dc, 'settings/sum_e1', { id: 'sum_e1' }), true);
await t('dc: planned-dates source', W(dc, 'settings/main', { id: 'main', planSrc: 'p6', tpl: {} }), true);
await t('dc: email templates', W(dc, 'settings/main', { id: 'main', planSrc: 'p6', tpl: { x: 1 } }), false);
await t('dc: all daily updates', Q(dc, 'updates'), false);
await t('dc: mark change done in Excel', W(dc, 'chg/c1', { id: 'c1', by: 'amr', st: 'pending', excelOk: true }), true);
await t('dc: approve a change', W(dc, 'chg/c2', { id: 'c2', by: 'sad', st: 'approved' }), false);

// ---- Procurement (sees all disciplines)
await t('procurement: all RFIs', Q(pro, 'rfi'), true);
await t('procurement: all notifications', Q(pro, 'notes'), false);

// ---- person with the Tasks duty
await t('tasks duty: add a task', W(tl, 'tasks/t8', { id: 't8', who: 'sad', by: 'tl', st: 0, rc: ['sad', 'tl'] }), true);

// ---- another manager and the owner
await t('manager: all notifications', Q(m2, 'notes'), true);
await t('manager: all daily updates', Q(m2, 'updates'), true);
await t('manager: change a role', W(m2, 'people/sad', { id: 'sad', n: 'sad', role: 'Back-office', mobile: '' }), true);
await t('manager: write a permission record', W(m2, 'members/sad@x.com', rec('sad', { d: ['Mechanical', 'ICT'] })), true);
await t('manager: change history', Q(m2, 'audit'), true);
await t('manager: new post', W(m2, 'posts/p9', { id: 'p9', by: 'm2', text: 'hi', rc: ['m2'] }), true);
await t('owner: all daily updates', Q(own, 'updates'), true);
await t('owner: every chat', Q(own, 'dm/usad/m'), true);
await t('owner: all permission records', Q(own, 'members'), true);

// ---- not on the team
await t('stranger: team list', Q(stranger, 'people'), false);
await t('stranger: logs', Q(stranger, 'e1_packed'), false);
await t('stranger: give himself access', W(stranger, 'members/nobody@x.com', rec('x', { mgr: true })), false);
await t('signed out: anything', Q(anon, 'settings'), false);

await env.cleanup();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
