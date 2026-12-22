// VCC Project Tracker — Technical Office Control Center (Civil Defense Building)
{
// ---------- helpers
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const TODAY=dstr(new Date());
const addDays=(s,k)=>{const [y,m,d]=s.split('-').map(Number);return dstr(new Date(y,m-1,d+k))};
const days=(a,b)=>{if(!a||!b||a.length<10||b.length<10)return null;const p=s=>{const [y,m,d]=s.slice(0,10).split('-').map(Number);return new Date(y,m-1,d)};return Math.round((p(b)-p(a))/864e5)};
const nf=n=>Number(n||0).toLocaleString('en-US');
const pct=(a,b)=>b?(Math.round(a/b*1000)/10).toFixed(1)+'%':'0.0%';
const fd=s=>s?s.slice(8,10)+'-'+s.slice(5,7)+'-'+s.slice(0,4):'—';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const count=(arr,f)=>arr.reduce((o,x)=>{const k=f(x);o[k]=(o[k]||0)+1;return o},{});
const sid=k=>String(k).replace(/[^A-Za-z0-9]/g,'').slice(-40);

const STN={A:'Approved',B:'Approved as noted',C:'Revise & resubmit',D:'Rejected',UR:'Under review',NS:'Not submitted',SUB:'Submitted'};
const GN={Civil:'Civil / Structural',Architectural:'Architectural',Mechanical:'Mechanical',Electrical:'Electrical',ICT:'ICT',Staircase:'Staircase T11',External:'External works',Utilities:'Utilities',General:'General'};
const gName=g=>GN[g]||g;
const DISC=['Civil','Architectural','Mechanical','Electrical','ICT'];
const ALLG=['Civil','Architectural','Mechanical','Electrical','ICT','Staircase','External','Utilities'];
const ROLES=['Manager','Developer','Document Control','Engineer','Site Engineer','Quantity Surveyor','Certificates','Procurement','Planning','Back-office','Viewer'];
const ROLEDUTY={'Site Engineer':['ir'],'Quantity Surveyor':['tko'],'Certificates':['cert'],'Document Control':['ir','log']};
const tag=s=>`<span class="tag ${s}" style="background:var(--${s})">${esc(s)}</span>`;
const legend=ks=>'<div class="leg">'+ks.map(k=>`<span><i style="background:var(--${k[0]})"></i>${k[1]}</span>`).join('')+'</div>';

// ---------- state
let E1=[],E2=[],ROWD={e1:'2026-12-07',e2:'2026-12-07'},SRC='Bundled copy of E1/E2 (07-12-2026 "With Actual")';
let DB=null,dbState='loading',ME=null,MYEMAIL=null,IS_OWNER=false,READY=false,VIEWAS=null,REAL_OWNER=false,REAL_PID=null;
const COLS=['people','posts','just','notes','audit','settings','nummap','mails','targets','tasks','updates','actions','kpi','e1','e2','rfi','xer','boq','ir','tko','cert','acx','chg','mtgs'].concat(window.VCC_HOST?['members']:[]);
const COL={acx:[]};COLS.forEach(c=>COL[c]=[]);const colLive={};
const ui={e1:{q:'',g:'all',s:'all',n:40},e2:{q:'',g:'all',s:'all',n:40}};
let jTab='missing',nFilter='all',ACXMSG='',IMPMSG='';

// ---------- data model
const e1s=x=>{if(typeof x.fc==='string')return x.fc||'NS';if(!x.rv.length)return 'NS';const c=x.rv[x.rv.length-1][3];return c||'UR'};
const e1last=x=>x.rv.length?x.rv[x.rv.length-1]:null;
const e1key=x=>x.no||('NO-NUMBER-'+x._i);
const e2key=x=>'E2-'+x.g+'-'+x.sr;
const isApp=s=>s==='A'||s==='B';
const PPL=()=>COL.people.slice().sort((a,b)=>(a.order||99)-(b.order||99)||String(a.n).localeCompare(b.n));
const person=id=>COL.people.find(p=>p.id===id);
const pName=id=>id==='system'?'System':(person(id)||{}).n||'—';
const short=n=>(n||'').replace(/^(Eng\.|Mr\.|Ms\.)\s*/,'');
const first=n=>short(n).split(' ')[0];
const SET=()=>COL.settings.find(s=>s.id==='main')||{};
const lowE=e=>String(e||'').trim().toLowerCase();
// when two rows carry the same email, the one that got it most recently wins
function pidByEmail(em){em=lowE(em);if(!em)return null;const L=COL.people.filter(p=>lowE(p.email)===em);if(!L.length)return null;return L.sort((a,b)=>(b.emailTs||0)-(a.emailTs||0)||(b.order||0)-(a.order||0))[0].id}
const dupEmail=(em,exceptId)=>{em=lowE(em);return em?COL.people.find(q=>q.id!==exceptId&&lowE(q.email)===em):null};
function myPid(){if(VIEWAS)return VIEWAS;if(!ME&&!MYEMAIL)return null;if(HOSTED&&MYEMAIL){const e=pidByEmail(MYEMAIL);if(e)return e;const u=COL.people.find(p=>p.uid&&p.uid===ME&&!lowE(p.email));if(u)return u.id;if(IS_OWNER){const g=COL.people.find(p=>p.role==='Manager'&&!p.uid&&!lowE(p.email));return g?g.id:null}return null}const m=COL.people.find(p=>p.uid&&p.uid===ME)||(MYEMAIL?COL.people.find(p=>p.email&&p.email.toLowerCase()===MYEMAIL.toLowerCase()&&!p.uid):null);if(m)return m.id;if(IS_OWNER){const g=COL.people.find(p=>p.role==='Manager'&&!p.uid);return g?g.id:null}return null}
// ---------- contact (WhatsApp / email)
const waNum=m=>String(m||'').replace(/[^0-9]/g,'').replace(/^00/,'');
function contactBtns(pid,subj,text){const p=person(pid);if(!p)return '';const w=waNum(p.mobile),out=[];
 if(w)out.push(`<a class="btn sm" style="background:#1f8f4e" href="https://wa.me/${w}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">WhatsApp ${esc(first(p.n))}</a>`);
 if(p.email)out.push(`<a class="btn sm" href="mailto:${esc(p.email)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(text)}">Email ${esc(first(p.n))}</a><button type="button" class="btn sm" style="background:var(--ink);color:var(--card)" data-copytxt="${esc(p.email+'\n'+subj+'\n\n'+text)}">Copy email text</button>`);
 if(!out.length)return isMgr()?`<span class="cnt">No WhatsApp or email for ${esc(first(p.n))} — <a href="#settings" style="color:var(--pri)">add in Settings</a></span>`:'';
 return `<span class="act" style="margin:0;display:inline-flex">${out.join('')}</span>`}
function lateMsg(l){const nm=first(pName(l.owner));return {s:`Late: ${l.key} ${l.title}`,t:`Dear ${nm},\n\n${l.key} — ${l.title} was due for submission on ${fd(l.target)} and is now ${l.late} days late.\nPlease submit it, or add your reason and new date on the Justifications page of the Control Center.\n\nRegards,\n${(mgrP()||{}).n||'Technical Office'}`}}
function myRole(){const p=person(myPid());if(p&&p.role)return p.role;return IS_OWNER?'Manager':'Viewer'}
const isMgr=()=>IS_OWNER||myRole()==='Manager'||myRole()==='Developer';
// the real signed-in user may test the app as someone else; nothing can be saved while doing that
// the Manager role always has the same rights as the owner
const canViewAs=()=>(VIEWAS?REAL_OWNER||['Manager','Developer'].includes((person(REAL_PID)||{}).role):isMgr());
function viewAs(pid){if(pid){if(!canViewAs())return;if(!VIEWAS){REAL_OWNER=IS_OWNER;REAL_PID=myPid()}VIEWAS=pid;IS_OWNER=false}else if(VIEWAS){VIEWAS=null;IS_OWNER=REAL_OWNER}scopeSig='';flip=true;location.hash='dash';render();scrollTo(0,0)}
const isDC=()=>isMgr()||myRole()==='Document Control';
const myDisc=()=>{const p=person(myPid());return p&&p.d&&p.d.length?p.d:null};
const ownerOf=g=>{const gg=g==='Utilities'||g==='External'||g==='Staircase'?[g,'Civil']:[g];for(const k of gg){const p=COL.people.find(p=>p.role==='Engineer'&&(p.d||[]).includes(k));if(p)return p.id}const m=COL.people.find(p=>p.role==='Manager');return m?m.id:''};
const boOf=g=>{const p=COL.people.find(p=>p.role==='Back-office'&&(p.d||[]).includes(g));return p?p.id:''};
const procId=()=>{const p=COL.people.find(p=>p.role==='Procurement');return p?p.id:''};
const dcId=()=>{const p=COL.people.find(p=>p.role==='Document Control');return p?p.id:''};
const mgrP=()=>COL.people.find(p=>p.role==='Manager');
// the site owner (the admin email) is the other side of every private conversation
const ownerP=()=>{const oe=String(((window.VCC_CONFIG||{}).ownerEmail)||'').toLowerCase();const a=oe&&COL.people.find(p=>String(p.email||'').toLowerCase()===oe);return a||COL.people.find(p=>p.role==='Manager'&&p.id!==myPid())||mgrP()};
// what each role may open
const ACCESS={
 Manager:'*',
 Developer:'*',
 'Document Control':'*',
 Engineer:['dash','chat','rfi','issues','e1','e2','just','meet','tasks','updates','notes','disc','settings'],
 'Back-office':['dash','chat','rfi','issues','e1','e2','tasks','updates','notes','disc','settings'],
 Procurement:['dash','chat','rfi','issues','e2','po','just','meet','tasks','updates','notes','settings'],
 'Site Engineer':['dash','chat','ir','rfi','issues','tasks','updates','notes','settings'],
 'Quantity Surveyor':['dash','chat','ir','cert','rfi','issues','tasks','updates','notes','settings'],
 Certificates:['dash','chat','ir','cert','issues','tasks','notes','settings'],
 Planning:['dash','ir','plan','chat','rfi','issues','e1','e2','po','meet','notes','settings'],
 Viewer:['dash','chat','rfi','issues','e1','e2','po','meet','notes','settings']};
const pagesOf=p=>{if(!p)return null;return Array.isArray(p.pages)?p.pages.concat(['dash','settings']):(ACCESS[p.role]||ACCESS.Viewer)};
const canSee=r=>{if(r==='online')return IS_OWNER||myRole()==='Manager';if(IS_OWNER||isMgr())return true;if(r==='sync'&&canEditLog())return true;const p=person(myPid());const a=p?pagesOf(p):(ACCESS[myRole()]||ACCESS.Viewer);return a==='*'||a.includes(r)};
// everyone sees only their own disciplines, except managers, Document Control (log duty) and people the manager lets see everything
const seesAll=p=>!!p&&(p.allDisc===true||(p.allDisc===undefined&&['Procurement','Planning'].includes(p.role)));
const scopedMe=()=>!(isMgr()||canEditLog()||seesAll(person(myPid())));
const SCOPED=()=>scopedMe();
// ---------- server-side security: each person's permission record (members/{email}); only managers can write it, Firebase checks it on every read and write
const SECV=2,OWNER_EMAIL=String((window.VCC_CONFIG||{}).ownerEmail||'').toLowerCase(),OWNERS=[OWNER_EMAIL].concat(((window.VCC_CONFIG||{}).coOwners||[]).map(e=>String(e).toLowerCase())).filter(Boolean);
const discX=d=>{const a=(d||[]).slice();if(a.includes('Civil'))['Staircase','External','Utilities'].forEach(g=>{if(!a.includes(g))a.push(g)});return a};
function secOf(p){const mgr=['Manager','Developer'].includes(p.role),du=dutiesOf(p).slice(),log=mgr||du.includes('log'),pg=pagesOf(p)||[];return {pid:p.id,mgr,mr:p.role==='Manager',log,all:mgr||log||seesAll(p),du,d:discX(p.d),pg:pg==='*'?['*']:pg.slice(),v:SECV}}
const secEq=(a,b)=>['pid','mgr','mr','log','all','v'].every(k=>a[k]===b[k])&&['du','d','pg'].every(k=>JSON.stringify(a[k]||[])===JSON.stringify(b[k]||[]));
let memBusy=false,memAgain=false,ownFix=false;
async function syncMembers(){if(!HOSTED||!DB||VIEWAS||!isMgr()||!colLive.people||!colLive.members)return;
 if(IS_OWNER&&MY_EM()&&!ownFix&&!COL.people.some(p=>lowE(p.email)===MY_EM())){const q=person(myPid());if(q&&!lowE(q.email)){ownFix=true;await save('people',{...q,email:MY_EM(),emailTs:Date.now()});audit('Owner email added to own row',q.n,'',MY_EM());return}}if(memBusy){memAgain=true;return}memBusy=true;try{
 const want={};COL.people.slice().sort((a,b)=>(a.emailTs||0)-(b.emailTs||0)||(a.order||0)-(b.order||0)).forEach(p=>{if(!p.id)return;const em=String(p.email||'').trim().toLowerCase();if(em)want[em]=secOf(p)});
 // only logins the manager created get a record — typing an email never opens access by itself
 for(const m of COL.members.slice()){const r=want[m.id];if(r){if(!secEq(m,r))await DB.collection('members').doc(m.id).set({...m,...r,id:m.id,secTs:Date.now()})}
  else if(m.pid&&!OWNERS.includes(m.id)){if(!person(m.pid)){await DB.collection('members').doc(m.id).delete();audit('Login removed',m.id,'','person removed from the team')}
   else{const z={pid:'',mgr:false,mr:false,log:false,all:false,du:[],d:[],pg:[],v:SECV};if(!secEq(m,z)){await DB.collection('members').doc(m.id).set({...m,...z,id:m.id,was:m.pid,secTs:Date.now()});audit('Login access removed',m.id,'','email no longer on the team list')}}}}
}catch(e){}finally{memBusy=false;if(memAgain){memAgain=false;setTimeout(syncMembers,500)}}}
// who may read a notification / post / task / justification / RFI (people ids); the manager sees everything anyway
const RCC=['notes','posts','tasks','just','rfi'];
const uniqP=a=>[...new Set(a.filter(x=>x&&typeof x==='string'&&x!=='system'&&x!=='mgr'))];
function rcTo(to,g){const T=to==null?['mgr']:Array.isArray(to)?to:[to],out=[];COL.people.forEach(p=>{const s=secOf(p);if(T.includes(p.id)||T.includes('all')||(T.includes('mgr')&&(s.mgr||s.du.includes('sys')))||(T.includes('log')&&s.log)||(T.includes('disc')&&g&&!s.all&&s.d.includes(g)))out.push(p.id)});return uniqP(out)}
const txtMent=tx=>COL.people.filter(q=>q.n&&String(tx||'').includes('@'+first(q.n))).map(q=>q.id);
function rcFor(c,d,parents){
 if(c==='notes')return rcTo(d.to,d.g);
 const old=(COL[c]||[]).find(x=>x.id===d.id);if(old&&Array.isArray(old.rc)&&!isMgr()&&!(c==='rfi'&&old.by===myPid()))return old.rc;
 if(c==='posts'){if(d.parent){const par=(parents&&parents[d.parent])||COL.posts.find(x=>x.id===d.parent);return uniqP([...((par&&par.rc)||[]),d.by,...(d.ment||[]),...txtMent(d.text)])}return uniqP([d.by,d.to,d.owner,...(d.ment||[]),...txtMent(d.text)])}
 if(c==='tasks')return uniqP([d.who,d.by,...(d.ment||[])]);
 if(c==='just')return uniqP([d.owner,d.by]);
 if(c==='rfi')return uniqP([d.by,...(d.cc||[]),...Object.keys(d.resp||{})]);
 return []}
// the manager's app tags older records once, so the new rules keep showing them to the right people
let rcBusy=false;
async function rcBackfill(){if(rcBusy||!HOSTED||!DB||VIEWAS||!isMgr()||!colLive.people||!RCC.every(c=>colLive[c]))return;if(!RCC.some(c=>COL[c].some(d=>!Array.isArray(d.rc))))return;rcBusy=true;let n=0;try{
 const par={};for(const c of RCC){const list=c==='posts'?COL.posts.slice().sort((a,b)=>(a.parent?1:0)-(b.parent?1:0)):COL[c].slice();
  for(const d of list){if(Array.isArray(d.rc)){if(c==='posts')par[d.id]=d;continue}const rc=rcFor(c,d,par);if(c==='posts')par[d.id]={...d,rc};try{await DB.collection(c).doc(d.id).set({...d,rc});n++}catch(e){}}}
 if(n)audit('Records tagged for access rules',String(n),'','')}finally{rcBusy=false}}
// engineers see only their own disciplines in the logs
const inScope=g=>{if(!scopedMe())return true;const d=myDisc();if(!d)return false;return d.includes(g)||(d.includes('Civil')&&['Staircase','External','Utilities'].includes(g))};
// engineers and back-office get the logs filtered to their disciplines everywhere (dashboard, logs, discipline pages, lists)
let E1ALL=[],E2ALL=[],scopeSig='';
function scopeLogs(force){const sig=[myPid(),myRole(),(myDisc()||[]).join(','),E1ALL.length,E2ALL.length,scopedMe()].join('|');if(!force&&sig===scopeSig)return;scopeSig=sig;
 if(!scopedMe()){E1=E1ALL;E2=E2ALL}else{E1=E1ALL.filter(x=>inScope(x.g));E2=E2ALL.filter(x=>inScope(x.g))}
 E1.forEach((x,i)=>x._i=i);E2.forEach((x,i)=>x._i=i);ACXR.sig=''}
const VG=()=>ALLG.filter(inScope),VD=()=>DISC.filter(inScope);

// ---------- db helpers
function save(c,d){if(VIEWAS){flash('Viewing as someone else — nothing is saved. Press Exit to go back to your own account.');return Promise.resolve()}if(DB){if(HOSTED&&RCC.includes(c))d={...d,rc:rcFor(c,d)};return DB.collection(c).doc(d.id).set(d).catch(()=>{if(c!=='notes'&&c!=='audit')flash('Could not save — you may not have access to this.')})}COL[c]=COL[c].filter(x=>x.id!==d.id).concat(d);render();return Promise.resolve()}
function del(c,id){if(VIEWAS){flash('Viewing as someone else — nothing is deleted.');return Promise.resolve()}if(DB){return DB.collection(c).doc(id).delete().catch(()=>{})}COL[c]=COL[c].filter(x=>x.id!==id);render();return Promise.resolve()}
function audit(action,item,oldV,newV,src){save('audit',{id:'au'+uid(),who:myPid()||'',src:src||'app',action,item:item||'',old:oldV==null?'':String(oldV).slice(0,200),nw:newV==null?'':String(newV).slice(0,200),ts:Date.now()})}
// to: list of person ids and/or 'mgr' (manager and deputies), 'log' (Document Control), 'disc' (people of discipline g), 'all'
function note(id,kind,text,item,to,g){if(COL.notes.some(n=>n.id===id))return;const T=to==null?['mgr']:Array.isArray(to)?to.filter(Boolean):[to];const w=()=>save('notes',{id,kind,text:String(text).slice(0,400),item:item||'',ts:Date.now(),to:T,...(g?{g}:{})});if(HOSTED&&isMgr()&&!HIST.notes&&DB)rexists('notes',id).then(x=>{if(!x)w()});else w()}

function noteFor(n){if(isMgr())return true;const T=n.to==null?['mgr']:Array.isArray(n.to)?n.to:[n.to],me=myPid();
 return (me&&T.includes(me))||T.includes('all')||(T.includes('log')&&canEditLog())||(T.includes('mgr')&&hasDuty('sys'))||(T.includes('disc')&&n.g&&scopedMe()&&inScope(n.g))}
const myNotes=()=>COL.notes.filter(n=>!n.deleted&&noteFor(n));
let flashT;function flash(s){clearTimeout(flashT);let el=$('#flash');if(!el){el=document.createElement('div');el.id='flash';el.style.cssText='position:fixed;bottom:76px;inset-inline:0;margin:auto;width:max-content;max-width:90vw;background:var(--ink);color:var(--card);padding:10px 16px;border-radius:10px;z-index:50;font-size:14px';document.body.appendChild(el)}el.textContent=s;el.hidden=false;flashT=setTimeout(()=>el.hidden=true,3500)}
const dbNote=()=>dbState==='off'?`<div class="msg">Shared saving is not available in this view — what you add stays only until the page closes.</div>`:dbState==='loading'?`<div class="msg">Connecting to the shared project data…</div>`:'';
const pOpt=(sel,filter)=>PPL().filter(filter||(()=>true)).map(p=>`<option value="${esc(p.id)}" ${p.id===sel?'selected':''}>${esc(p.n)}</option>`).join('');
const noPeople=()=>COL.people.length?'':`<div class="msg">No team members yet. The manager adds them in <a href="#settings" style="color:var(--pri);font-weight:600">Settings → People</a>.</div>`;

// ---------- targets & late items
const tgtOf=x=>{const o=COL.targets.find(t=>t.id===sid(e1key(x)));if(o&&o.date)return o.date;const off=+((SET().off||{})[x.g]||0);return x.ps?(off?addDays(x.ps,-off):x.ps):null};
function lateItems(){
 const out=[];
 E1.forEach(x=>{if(e1s(x)!=='NS')return;const tg=tgtOf(x);if(tg&&tg<TODAY)out.push({key:e1key(x),kind:'e1',x,g:x.g,title:x.t,target:tg,late:days(tg,TODAY),owner:ownerOf(x.g)})});
 E2.forEach(x=>{if(x.st!=='NS'||x.msa||!x.msp)return;if(x.msp<TODAY)out.push({key:e2key(x),kind:'e2',x,g:x.g,title:x.t,target:x.msp,late:days(x.msp,TODAY),owner:ownerOf(x.g)})});
 return out.sort((a,b)=>b.late-a.late);
}
const justOf=k=>COL.just.find(j=>j.item===k);
const noPOitems=()=>E2.filter(x=>isApp(x.st)&&!x.poa);

// ---------- calculations
function calc(){
 const c1=count(E1,e1s),sub1=E1.length-(c1.NS||0);
 const c2=count(E2,x=>x.st),sub2=E2.length-(c2.NS||0);
 const appr=E2.filter(x=>isApp(x.st)),noPO=appr.filter(x=>!x.poa),poLate=noPO.filter(x=>x.pop&&x.pop<TODAY);
 const due=E1.filter(x=>e1s(x)==='NS'&&x.ps&&x.ps>=TODAY&&x.ps<=addDays(TODAY,14));
 const over=E1.filter(x=>e1s(x)==='NS'&&x.ps&&x.ps<TODAY);
 const over2=E2.filter(x=>!isApp(x.st)&&x.map&&x.map<TODAY);
 const ll=E2.filter(x=>x.st==='NS'&&x.lead==='long');
 const updToday=new Set(COL.updates.filter(u=>u.date===TODAY).map(u=>u.who));
 const missU=COL.people.filter(p=>['Engineer','Back-office','Document Control','Procurement'].includes(p.role)&&!updToday.has(p.id));
 const lateT=COL.tasks.filter(k=>k.st<5&&k.due&&k.due<TODAY);
 return {c1,sub1,c2,sub2,appr,noPO,poLate,due,over,over2,ll,updToday,missU,lateT};
}
function rowsBy(src,gs,st){return gs.map(g=>{const a=src.filter(x=>x.g===g),c=count(a,st);const ab=(c.A||0)+(c.B||0),ur=c.UR||0,C=c.C||0,D=c.D||0,sub=ab+ur+C+D;return {g,tot:a.length,sub,ab,ur,C,D,rem:a.length-sub}}).filter(r=>r.tot)}
const sumRows=R=>R.reduce((o,r)=>{for(const f in r)if(f!=='g')o[f]=(o[f]||0)+r[f];return o},{tot:0,sub:0,ab:0,ur:0,C:0,D:0,rem:0});

// ---------- charts
function donut(parts,total,center,sub){
 const C=2*Math.PI*15.915;let off=0;
 const segs=parts.filter(p=>p[1]>0&&p[0]!=='NS').map(p=>{const len=p[1]/total*C;const el=`<circle r="15.915" cx="21" cy="21" fill="none" stroke="var(--${p[0]})" stroke-width="5" stroke-dasharray="${Math.max(len-.4,.1)} ${C-Math.max(len-.4,.1)}" stroke-dashoffset="${-off}"/>`;off+=len;return el}).join('');
 return `<svg viewBox="0 0 42 42" role="img" aria-label="${esc(center)} ${esc(sub)}"><g transform="rotate(-90 21 21)"><circle r="15.915" cx="21" cy="21" fill="none" stroke="var(--NS)" stroke-width="5"/>${segs}</g><text x="21" y="21" text-anchor="middle" font-size="7" font-weight="700" fill="var(--ink)" font-family="Inter,sans-serif">${esc(center)}</text><text x="21" y="27" text-anchor="middle" font-size="3.2" fill="var(--mut)" font-family="Inter,sans-serif">${esc(sub)}</text></svg>`;
}
function statusCard(title,parts,total){
 const ns=(parts.find(p=>p[0]==='NS')||[0,0])[1];
 return `<div class="card"><h3>${title}</h3><div class="donut">${donut(parts,total||1,pct(total-ns,total),'submitted')}<div class="lg">${parts.map(p=>`<div><span><i style="background:var(--${p[0]})"></i>${p[2]}</span><b class="n">${nf(p[1])} <span style="color:var(--mut);font-weight:400">· ${pct(p[1],total)}</span></b></div>`).join('')}</div></div></div>`;
}
function discCard(title,rows,lg){
 return `<div class="card"><h3>${title}</h3><div class="db">${rows.map(r=>`<div title="${esc(gName(r.g))}: A/B ${r.ab}, UR ${r.ur}, C ${r.C}, D ${r.D}, remaining ${r.rem}"><div class="h"><b>${esc(gName(r.g))}</b><span class="n">${nf(r.sub)} / ${nf(r.tot)} · ${pct(r.sub,r.tot)}</span></div><div class="strip">${[['ab','A'],['ur','UR'],['C','C'],['D','D']].map(([f,c])=>r[f]?`<i style="width:${r[f]/(r.tot||1)*100}%;background:var(--${c})"></i>`:'').join('')}</div></div>`).join('')}</div>${legend(lg)}</div>`;
}
function strip(cnt,tot){return '<div class="strip">'+['A','B','UR','C','D'].filter(k=>cnt[k]).map(k=>`<i style="width:${cnt[k]/tot*100}%;background:var(--${k})"></i>`).join('')+'</div>'}
function kpi(id,label,val,sub,col){return `<div class="card kpi"><span class="l"><i style="background:var(--${col})"></i>${label}</span><span class="v n" data-k="${id}">${val}</span>${sub?`<span class="s">${sub}</span>`:''}${spark(id)}</div>`}
function spark(id){
 const pts=COL.kpi.filter(x=>typeof x[id]==='number').sort((a,b)=>a.id.localeCompare(b.id)).slice(-30);
 if(pts.length<2)return '';
 const vs=pts.map(p=>p[id]),mn=Math.min(...vs),mx=Math.max(...vs),rg=mx-mn||1;
 const xy=vs.map((v,i)=>`${(i/(vs.length-1)*100).toFixed(1)},${(22-(v-mn)/rg*20).toFixed(1)}`).join(' ');
 const d=vs[vs.length-1]-vs[vs.length-2];
 return `<svg class="spk" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><polyline points="${xy}" fill="none" stroke="var(--brand)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><span class="s dl">${d===0?'no change':(d>0?'▲ ':'▼ ')+Math.abs(d)+' vs previous day'}</span>`;
}
function kpiVals(){const T1=sumRows(rowsBy(E1,ALLG,e1s)),T2=sumRows(rowsBy(E2,ALLG,x=>x.st));return {e1t:T1.tot,e1s:T1.sub,e1a:T1.ab,e1u:T1.ur,e1c:T1.C+T1.D,e1r:T1.rem,e2t:T2.tot,e2s:T2.sub,e2a:T2.ab,e2u:T2.ur,e2c:T2.C+T2.D,e2r:T2.rem,nopo:noPOitems().length,late:lateItems().length}}
let kpiBusy=false;
function saveKpi(){if(!DB||!colLive.kpi||!READY||kpiBusy||!isMgr())return;const v=kpiVals(),cur=COL.kpi.find(x=>x.id===TODAY);if(cur&&Object.keys(v).every(k=>cur[k]===v[k]))return;kpiBusy=true;DB.collection('kpi').doc(TODAY).set({...v,id:TODAY,ts:Date.now()}).catch(()=>{}).finally(()=>{kpiBusy=false})}

// ---------- Aconex matching (postponed: Document Control records Aconex codes in the E1/E2 logs)
const ACX_ON=true;
const nmap=u=>{for(const m of COL.nummap){if(m.old&&m.nw&&u.includes(m.old))u=u.replace(m.old,m.nw)}return u};
const nk=no=>nmap(String(no||'').toUpperCase().trim().replace(/[_-]DWG$/,'')).replace(/-0*(\d+)$/,'-$1');
const acxCode=s=>{s=String(s||'').trim();if(/^A\b/i.test(s))return 'A';if(/^B\b/i.test(s))return 'B';if(/^C\b/i.test(s))return 'C';if(/^D\b/i.test(s))return 'D';if(/terminat/i.test(s))return 'T';return 'UR'};
let ACXROWS=null,ACXM={},ACXR={sig:''};
function acxRows(){const m=COL.acx.find(a=>a.id==='meta');if(!m)return null;const a=[];for(let i=0;i<m.chunks;i++){const c=COL.acx.find(x=>x.id==='c'+i);if(!c||c.v!==m.v)return null;try{a.push(...JSON.parse(c.j))}catch(e){return null}}return {meta:m,rows:a}}
function runAcx(){
 const D=ACX_ON?acxRows():null;const sig=(D?D.meta.v:'none')+'|'+E1.length+'|'+COL.nummap.map(m=>m.id).join()+'|'+ROWD.e1;
 if(ACXR.sig===sig)return ACXR;
 ACXM={};const R={sig,diff:[],onlyA:[],nf:[],same:0,term:0,date:D?D.meta.date:null,file:D?D.meta.file:'',total:D?D.rows.length:0};
 if(!D){ACXR=R;return R}
 const A={};D.rows.forEach(r=>{const o={no:r[0],rev:+r[1]||0,c:r[2],title:r[3],date:r[4]};if(o.c==='T'){R.term++;return}const k=nk(r[0]);if(!A[k]||A[k].rev<=o.rev)A[k]=o});
 const used=new Set();
 E1.forEach(x=>{if(!x.no)return;const k=nk(x.no),a=A[k],s=e1s(x),l=e1last(x);
  if(a){used.add(k);const same=s===a.c&&(!l||l[0]===a.rev);ACXM[x.no]={c:a.c,rev:a.rev,date:a.date,m:same?'Same':'Differs'};if(same)R.same++;else R.diff.push({x,a,ec:s})}
  else if(s!=='NS'){ACXM[x.no]={m:'Not found'};R.nf.push(x)}});
 Object.keys(A).forEach(k=>{if(!used.has(k))R.onlyA.push(A[k])});
 ACXR=R;return R;
}
const acxOf=x=>{runAcx();return ACXM[x.no]};
function revErrors(){const o=[];E1.forEach(x=>{for(let i=1;i<x.rv.length;i++){const a=x.rv[i-1],b=x.rv[i];if(a[1]&&b[1]&&b[1]<a[1])o.push({x,a,b})}});return o}
async function loadXLSX(){if(!window.XLSX)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
async function saveChunks(col,rows,meta){const v=Date.now(),n=Math.ceil(rows.length/150);for(let i=0;i<n;i++)await DB.collection(col).doc((meta.prefix||'c')+i).set({j:JSON.stringify(rows.slice(i*150,i*150+150)),v});await DB.collection(col).doc(meta.id).set({...meta,chunks:n,v,n:rows.length,ts:v,by:myPid()||''});return v}
async function parseAcx(file){
 if(!(DB&&canEditLog())){ACXMSG='Only the manager or document control can upload the Aconex export, while signed in.';render();return}
 ACXMSG='Reading file…';render();
 try{await loadXLSX();
  const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true});
  const D=v=>v instanceof Date?dstr(v):String(v||'').slice(0,10);let rows=[];
  for(const n of wb.SheetNames){const a=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''});const h=a.findIndex(r=>r.some(c=>/^document\s*no/i.test(String(c).trim())));if(h<0)continue;
   const H=a[h].map(c=>String(c).trim().toLowerCase()),ix=re=>H.findIndex(c=>re.test(c));
   const iNo=ix(/^document\s*no/),iRev=ix(/^revision$|^rev$/),iT=ix(/^title/),iSt=ix(/^status$/),iRs=ix(/review status/),iDt=ix(/date/);
   rows=a.slice(h+1).filter(r=>String(r[iNo]||'').trim()).map(r=>[String(r[iNo]).trim(),String(iRev>=0?r[iRev]:'').trim(),acxCode((iRs>=0&&String(r[iRs]).trim())?r[iRs]:(iSt>=0?r[iSt]:'')),iT>=0?String(r[iT]).slice(0,90):'',iDt>=0?D(r[iDt]):'']);break}
  if(!rows.length){ACXMSG='No "Document No" column found. Export the Document Register from Aconex as Excel.';render();return}
  await saveChunks('acx',rows,{id:'meta',date:TODAY,file:file.name.slice(0,80),prefix:'c'});
  audit('Aconex export uploaded',file.name,'',rows.length+' rows','upload');
  setTimeout(()=>{ACXR.sig='';const R=runAcx();R.diff.filter(d=>d.a.c==='C'||d.a.c==='D').forEach(d=>note('acx-'+sid(d.x.no)+d.a.c+d.a.rev,'aconex',`Aconex shows ${d.a.c} (Rev ${pad(d.a.rev)}) for ${d.x.no} — log says ${d.ec}`,d.x.no,['log','disc'],d.x.g));
   note('upl-'+Date.now(),'sync',`Aconex export read: ${rows.length} rows, ${R.diff.length} differences`);ACXMSG=`Read ${rows.length} rows · ${R.same} same · ${R.diff.length} differ · ${R.nf.length} not found on Aconex`;render()},1500);
 }catch(e){ACXMSG='Could not read this file.';render()}
}

// ---------- Excel import of E1 / E2 (same layout as the logs)
function parseE1(wb){
 const D=v=>v instanceof Date?dstr(v):null,S=v=>v==null?'':String(v).trim();
 const G={'ST':'Civil','AR':'Architectural','MECH':'Mechanical','ELEC':'Electrical','ICT':'ICT','STAIR CASE':'Staircase','External Work ':'External','External Work':'External'};
 const out=[];
 for(const sh in G){if(!wb.Sheets[sh])continue;const R=XLSX.utils.sheet_to_json(wb.Sheets[sh],{header:1,raw:true,defval:null});let sec='',grp='',sub='';
  R.forEach((r,i)=>{if(i<5||!r)return;const a=r[0];const as=S(a);
   const isDoc=(typeof a==='string'&&a.trim().startsWith('811024'))||(S(r[1])&&S(r[12])&&as!=='XX'&&!as.includes('PACKAGE'));
   if(!isDoc){if(!as||as==='DRAWING LIST PACKAGE'||as==='DRAWING'||as.includes('PACKAGE'))return;if(S(r[17]).includes('Total'))grp=as;else if(as.length<=3&&as===as.toUpperCase()){sub=as;sec='';grp=''}else{sec=as;grp=''}return}
   if(!S(r[1]))return;const rv=[];for(let k=0;k<6;k++){const x=r[17+3*k],y=r[18+3*k],z=r[19+3*k];if(x||y||z)rv.push([k,D(x)||S(x)||null,D(y)||S(y)||null,S(z).toUpperCase()])}
   const no=typeof a==='string'&&a.trim().startsWith('811024')?a.trim():'';
   out.push({no,err:no?'':(as||'#VALUE!'),t:S(r[1]),g:G[sh],sub,sec,grp,fl:S(r[10]),ps:D(r[15]),pa:D(r[16]),rv,p6:S(r[44]),sa:S(r[45]),aa:S(r[46]),cs:+r[50]||0,ca:+r[51]||0,rm:S(r[42]),fc:S(r[41]).toUpperCase()})})}
 return out;
}
function parseE2(wb){
 const D=v=>v instanceof Date?dstr(v):null,S=v=>v==null?'':String(v).trim();const out=[],BLM={};
 if(wb.Sheets['BL Packages']){const B=XLSX.utils.sheet_to_json(wb.Sheets['BL Packages'],{header:1,raw:true,defval:null}),hi=B.findIndex(r=>r&&r[0]==='#');if(hi>=0){const H=B[hi].map(S),ip=H.indexOf('PO Activity ID'),id=H.indexOf('Delivery Activity ID');B.slice(hi+1).forEach(r=>{if(r&&typeof r[0]==='number')BLM[S(r[1])]=[S(r[ip]),S(r[id])]})}}
 for(const sh of ['Civil','Electrical','Architectural','Mechanical','ICT','Utilities']){if(!wb.Sheets[sh])continue;const RR=XLSX.utils.sheet_to_json(wb.Sheets[sh],{header:1,raw:true,defval:null}),o=S((RR[5]||[])[30])==='Remarks'?1:0;
  RR.forEach((r,i)=>{if(i<7||!r||!S(r[4])||typeof r[0]!=='number')return;const l=(S(r[5])||S(r[31])).toLowerCase();
   out.push({g:sh,sr:r[0],t:S(r[4]),ss:S(r[3]),lead:l.startsWith('long')?'long':l.startsWith('short')?'short':'',no:S(r[6]),v:S(r[7]),br:S(r[8]),sup:S(r[9]),msp:D(r[11]),msa:D(r[12]),map:D(r[13]),maa:D(r[14]),rev:S(r[15]),st:S(r[16]).toUpperCase()||'NS',pop:D(r[17]),poa:D(r[18])||S(r[18])||null,pos:S(r[19]),d1p:D(r[20]),d1a:D(r[21]),dls:S(r[26]),bl:S(r[30+o]),rm:S(r[29+o]),boq:S(r[1]),sa:S(r[35+o]),aa:S(r[36+o]),pact:(BLM[S(r[30+o])]||[])[0]||'',dact:(BLM[S(r[30+o])]||[])[1]||'',u:+r[39+o]===1?1:0,is:S(r[41+o]).toUpperCase(),il:S(r[42+o]).toLowerCase().startsWith('long')?'long':S(r[42+o]).toLowerCase().startsWith('short')?'short':'',idg:S(r[43+o]),w:/stair/i.test(S(r[44+o]))?'Staircase':'Building'})})}
 return out;
}
// ---------- LIVE LOG: the app is the source of truth for E1 / E2
// Each drawing / material is one document in db collections "e1" / "e2".
// Document Control (and the manager) edit them directly, or sync them from an uploaded Excel log.
let BUNDLE={e1:[],e2:[]},LIVE={e1:false,e2:false},SYNC=null,SYNCMSG='',BUSY=false;
const canEditLog=()=>isMgr()||dutiesOf(person(myPid())).includes('log');
const hsh=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)};
// matching key: document number, or discipline + title (+ occurrence) when the number is broken
function keysE1(rows){const seen={};return rows.map(x=>{if(x.no)return x.no.toUpperCase();const b='T|'+x.g+'|'+x.t.toUpperCase();seen[b]=(seen[b]||0)+1;return b+'|'+seen[b]})}
const keyE2=x=>x.g+'|'+x.sr;
const docIdE1=k=>'d'+sid(k).slice(-28)+hsh(k);
const docIdE2=k=>'m'+sid(k).slice(-28)+hsh(k);
// storage <-> working shape (revisions are stored as objects, used as [rev,submitted,reply,code])
const toDoc=(x,kind,k)=>{const o={...logView(x)};delete o.__log;delete o.__xd;delete o._i;delete o._k;o.k=k;if(kind==='e1')o.rv=(x.rv||[]).map(r=>({r:r[0],s:r[1]||null,p:r[2]||null,c:r[3]||''}));return o};
const fromDoc=(d,kind)=>{const o={...d};if(kind==='e1')o.rv=(d.rv||[]).map(r=>[r.r,r.s,r.p,r.c||'']);return o};
function rebuild(){
 ['e1','e2'].forEach(kind=>{const docs=COL[kind]||[];LIVE[kind]=docs.length>0;
  const arr=LIVE[kind]?docs.map(d=>fromDoc(d,kind)):BUNDLE[kind].map(x=>({...x}));
  if(kind==='e1'){arr.sort((a,b)=>(a.ord??1e9)-(b.ord??1e9));E1=arr}else{arr.sort((a,b)=>(a.ord??1e9)-(b.ord??1e9));E2=arr}
  if(LIVE[kind]){const ts=Math.max(...docs.map(d=>d.ts||0));TSMAX[kind]=ts;ROWD[kind]=ts?dstr(new Date(ts)):ROWD[kind]}});
 if(!LIVE.e1){const ks=keysE1(E1);E1.forEach((x,i)=>{x._k=ks[i]})}else E1.forEach(x=>x._k=x.k);
 E2.forEach(x=>x._k=x.k||keyE2(x));
 E1.forEach((x,i)=>x._i=i);E2.forEach((x,i)=>x._i=i);ACXR.sig='';
 xerLoad();applyPlan();E1ALL=E1;E2ALL=E2;scopeLogs(true);
 SRC=LIVE.e1&&LIVE.e2?'Live log (edited in the app)':LIVE.e1||LIVE.e2?'Live log partly started':'Bundled copy of E1/E2 (07-12-2026) — live log not started';
}
const liveBanner=kind=>{if(dbState!=='on')return '';const ks=kind?[kind]:['e1','e2'],off=ks.filter(k=>!LIVE[k]);if(!off.length)return '';
 return `<div class="msg"><b>${off.map(k=>k.toUpperCase()).join(' and ')} ${off.length>1?'have':'has'} no live data yet</b> — for now you are seeing the 07-12-2026 copy, read-only. This happens once: ${canEditLog()?`upload today's ${off.map(k=>k.toUpperCase()).join(' / ')} log in <a href="#sync" style="color:var(--pri);font-weight:600">Sources & sync</a> (each log on its own), or start from the 07-12 copy there.`:'the manager or document control uploads the log.'} After that, each log is synced on its own whenever it changes.</div>`};

// sequential writes with progress (one write at a time per document)
async function bulk(col,sets,dels,label){
 BUSY=true;let done=0;const tot=sets.length+dels.length;const tick=()=>{SYNCMSG=`${label}: ${nf(done)} of ${nf(tot)}…`;const el=$('#syncmsg');if(el)el.textContent=SYNCMSG};
 const run=async(list,fn)=>{let i=0;const W=window.VCC_HOST?32:4;const w=async()=>{while(i<list.length){const it=list[i++];let ok=false;for(let a=0;a<3&&!ok;a++){try{await fn(it);ok=true}catch(e){await new Promise(r=>setTimeout(r,800*(a+1)))}}done++;if(done%10===0)tick()}};await Promise.all(Array.from({length:W},w))};
 tick();await run(sets,d=>DB.collection(col).doc(d.id).set(d));await run(dels,id=>DB.collection(col).doc(id).delete());
 BUSY=false;return done;
}
async function startLive(only){
 if(!(DB&&canEditLog())||BUSY)return;if(!(colLive.e1&&colLive.e2)){flash('Still connecting — try again in a moment.');return}
 const me=myPid()||'',ts=Date.now();
 for(const kind of ['e1','e2']){if(LIVE[kind]||(only&&only!=='1'&&only!==kind))continue;const rows=BUNDLE[kind],ks=kind==='e1'?keysE1(rows):rows.map(keyE2);
  const sets=rows.map((x,i)=>({...toDoc(x,kind,ks[i]),id:(kind==='e1'?docIdE1:docIdE2)(ks[i]),ord:i,ts,by:me,src:'bundled 07-12-2026'}));
  await bulk(kind,sets,[],'Starting '+kind.toUpperCase());}
 audit('Live log started','E1/E2','','from bundled copy 07-12-2026','sync');note('live'+ts,'sync','The live E1/E2 log was started from the 07-12-2026 copy');SYNCMSG='Live log started.';render();
}

// ---------- P6 / XER: optional source for planned dates (the logs stay the source of everything else)
const PLAN_F={e1:[['ps','sa'],['pa','aa']],e2:[['msp','sa'],['map','aa'],['pop','pact'],['d1p','dact']]};
let XER=null,XERMSG='';
const planSrc=()=>(SET().planSrc==='xer'&&XER)?'xer':'log';
const logView=x=>x&&x.__log?{...x,...x.__log}:x;
function xerLoad(){const m=COL.xer.find(d=>d.id==='meta');if(!m){XER=null;return}const acts={};for(let i=0;i<(m.chunks||0);i++){const c=COL.xer.find(d=>d.id==='c'+i);if(!c||c.v!==m.v){XER=null;return}Object.assign(acts,JSON.parse(c.j))}XER={...m,acts}}
function applyPlan(){
 [E1,E2].forEach(a=>a.forEach(x=>{if(x.__log){Object.assign(x,x.__log);delete x.__log}}));
 if(planSrc()!=='xer')return;
 [['e1',E1],['e2',E2]].forEach(([k,arr])=>arr.forEach(x=>{const lg={};let n=0;PLAN_F[k].forEach(([f,a])=>{const act=XER.acts[x[a]];lg[f]=x[f];if(act&&act[1]){if(x[f]!==act[1])n++;x[f]=act[1]}});x.__log=lg;x.__xd=n}))
}
function xerCompare(){
 if(!XER)return null;const R={match:0,diff:[],noact:0,missing:0};
 [['e1',E1],['e2',E2]].forEach(([k,arr])=>arr.forEach(x0=>{const x=logView(x0);PLAN_F[k].forEach(([f,a])=>{const id=x[a];if(!id){R.noact++;return}const act=XER.acts[id];if(!act){R.missing++;return}if(!x[f]&&!act[1])return;if((x[f]||'')===act[1])R.match++;else R.diff.push({k,x:x0,f,id,log:x[f]||'',xer:act[1]})})}));
 const used=new Set();E1.forEach(x=>{used.add(x.sa);used.add(x.aa)});E2.forEach(x=>PLAN_F.e2.forEach(([,a])=>used.add(x[a])));
 R.notInLog=Object.entries(XER.acts).filter(([c,v])=>/-(SD|MT|MA)-/.test(c)&&!used.has(c)).map(([c,v])=>({c,n:v[2],f:v[1]}));
 return R;
}
async function readXer(file){
 if(!(DB&&canEditLog())){XERMSG='Only the manager or document control can load the XER.';render();return}
 XERMSG='Reading XER…';render();
 try{const buf=await file.arrayBuffer();const txt=new TextDecoder('windows-1252').decode(buf);let cur='',F=null,proj='',dd='';const acts={};
  for(const line of txt.split(/\r?\n/)){if(line.startsWith('%T\t')){cur=line.slice(3).trim();F=null}else if(line.startsWith('%F\t'))F=line.split('\t').slice(1);else if(line.startsWith('%R\t')&&F){const v=line.split('\t').slice(1),o={};F.forEach((k,i)=>o[k]=v[i]||'');
    if(cur==='PROJECT'){proj=o.proj_short_name;dd=(o.last_recalc_date||'').slice(0,10)}
    else if(cur==='TASK'&&/^[A-Z]-(EN|PR)-/.test(o.task_code)){acts[o.task_code]=[(o.target_start_date||o.early_start_date).slice(0,10),(o.target_end_date||o.early_end_date).slice(0,10),o.task_name.slice(0,90)]}}}
  const n=Object.keys(acts).length;if(!n){XERMSG='No engineering or procurement activities (B-EN / B-PR / S-EN / S-PR) found in this file.';render();return}
  const keys=Object.keys(acts),parts=[];for(let i=0;i<keys.length;i+=400)parts.push(Object.fromEntries(keys.slice(i,i+400).map(k=>[k,acts[k]])));
  const v=Date.now();for(let i=0;i<parts.length;i++)await DB.collection('xer').doc('c'+i).set({j:JSON.stringify(parts[i]),v});
  await DB.collection('xer').doc('meta').set({id:'meta',file:file.name.slice(0,100),proj,dataDate:dd,n,chunks:parts.length,v,ts:v,by:myPid()||''});
  audit('XER loaded',file.name,'',`${n} activities · data date ${dd}`,'sync');note('xer'+v,'sync',`XER loaded: ${file.name} (${proj}, ${n} activities)`);XERMSG=`Loaded ${n} activities from ${proj||file.name}.`;render();
 }catch(e){XERMSG='Could not read this XER file.';render()}
}
function xerCard(){
 const S=SET(),src=planSrc(),R=xerCompare(),can=canEditLog()&&DB;
 return `<section class="sec"><h2>Planned dates — log or P6 (XER)</h2><p class="lead">Everything else always comes from the E1/E2 logs. Only the planned submission, approval, PO and delivery dates can come from the XER instead. The log values are never overwritten, and the export always writes the log values.</p>
 <div class="card"><div class="chips"><button type="button" class="chip ${src==='log'?'on':''}" data-plansrc="log" ${can?'':'disabled'}>Use the dates in the logs</button><button type="button" class="chip ${src==='xer'?'on':''}" data-plansrc="xer" ${can&&XER?'':'disabled'}>Use the dates from the XER</button></div>
 <p class="cnt">${XER?`XER loaded: <b>${esc(XER.file)}</b> · ${esc(XER.proj||'')} · data date ${fd(XER.dataDate)} · ${nf(XER.n)} activities · by ${esc(pName(XER.by))}`:'No XER loaded yet.'}</p>
 <form class="f" onsubmit="return false" style="box-shadow:none;border:0;padding:0;margin:8px 0 0"><label class="w">Sync XER — upload the latest P6 export (.xer)<input type="file" id="xerfile" accept=".xer" ${can?'':'disabled'}></label><div class="w cnt">${esc(XERMSG)}</div></form>
 ${R?`<div class="kp" style="margin-top:10px"><div><b>${nf(R.match)}</b><span>Dates that match</span></div><div class="${R.diff.length?'hot':''}"><b>${nf(R.diff.length)}</b><span>Log ≠ XER</span></div><div><b>${nf(R.missing)}</b><span>Activity not in XER</span></div><div><b>${nf(R.noact)}</b><span>No activity in log</span></div><div><b>${nf(R.notInLog.length)}</b><span>XER activities not in logs</span></div></div>
 ${R.diff.length?`<h3 style="margin-top:14px">Log ≠ XER</h3><div class="scroll"><table class="t"><thead><tr><th>Item</th><th>Date</th><th>Activity</th><th>Log</th><th>XER</th><th>Days</th></tr></thead><tbody>${R.diff.slice(0,100).map(d=>`<tr><td>${esc(d.x.no||d.x.t)}</td><td>${{ps:'Planned submission',pa:'Planned approval',msp:'Planned submission',map:'Planned approval',pop:'PO planned',d1p:'Delivery planned'}[d.f]}</td><td><code>${esc(d.id)}</code></td><td class="n">${fd(d.log)}</td><td class="n">${fd(d.xer)}</td><td class="n ${Math.abs(days(d.xer,d.log)||0)>14?'late':''}">${d.log?(days(d.xer,d.log)>0?'+':'')+days(d.xer,d.log):'—'}</td></tr>`).join('')}</tbody></table></div>`:''}
 ${R.notInLog.length?`<details style="margin-top:12px"><summary class="cnt" style="cursor:pointer">XER submittal / approval activities that no drawing or material in the logs points to (${R.notInLog.length})</summary><div class="list flat">${R.notInLog.slice(0,150).map(a=>`<div class="it"><span class="tag" style="background:var(--NS);color:var(--ink)">P6</span><div><div class="t">${esc(a.n)}</div><div class="m"><code>${esc(a.c)}</code><span>Finish ${fd(a.f)}</span></div></div></div>`).join('')}</div></details>`:''}`:''}</div></section>`;
}

// ---------- Excel sync: parse, preview the differences, then apply
const FIELDS={e1:[['no','Document no.'],['t','Title'],['g','Discipline'],['fl','Floor'],['ps','Planned submission'],['pa','Planned approval'],['rv','Revisions'],['p6','P6 package'],['rm','Remarks']],
 e2:[['t','Description'],['ss','Sub-system'],['lead','Lead'],['no','Submittal no.'],['v','Vendor'],['br','Brand'],['msp','Planned submission'],['msa','Actual submission'],['map','Planned approval'],['maa','Actual approval'],['rev','Revision'],['st','Status'],['pop','PO planned'],['poa','PO actual'],['pos','PO status'],['d1p','Delivery planned'],['d1a','Delivery actual'],['dls','Delivery status'],['rm','Remarks']]};
const fv=(x,f)=>{if(f==='rv')return (x.rv||[]).map(r=>`R${pad(r[0])}:${r[1]||''}/${r[2]||''}/${r[3]||''}`).join(' ');const v=String(x[f]??'').replace(/\s+/g,' ').trim();return /^#[A-Z\/0!]+[!?]?$/.test(v)?'':v};
const rvTxt=x=>(x.rv||[]).map(r=>`Rev ${pad(r[0])} ${r[3]||'UR'}`).join(', ')||'not submitted';
async function readLog(file){
 if(!canEditLog()){SYNCMSG='Only the manager or document control can sync the logs.';render();return}
 SYNCMSG='Reading file…';SYNC=null;render();
 try{await loadXLSX();const BUF=await file.arrayBuffer();const wb=XLSX.read(BUF,{type:'array',cellDates:true});
  let kind,rows;if(wb.SheetNames.includes('Shop Drawings Status')||wb.SheetNames.includes('ST')){kind='e1';rows=parseE1(wb)}else if(wb.SheetNames.includes('E2 SUMMARY')||wb.SheetNames.includes('Civil')){kind='e2';rows=parseE2(wb)}
  if(!kind||!rows.length){SYNCMSG='No E1 or E2 sheets found in this file.';render();return}
  const ks=kind==='e1'?keysE1(rows):rows.map(keyE2),cur=(kind==='e1'?E1:E2).map(logView),byK={};cur.forEach(x=>byK[x._k]=x);
  const add=[],chg=[],same=[],seen=new Set();
  rows.forEach((x,i)=>{const k=ks[i];seen.add(k);const o=byK[k];x._k=k;x.ord=i;if(chgBehind().some(c=>c.kind===kind&&c.type==='del'&&c.k===k))return;if(!o){add.push(x);return}if(kind==='e1'){x.grp=o.grp||x.grp;x.sec=o.sec||x.sec;x.sub=o.sub||x.sub}
   chgBehind().filter(c=>c.kind===kind&&c.type==='edit'&&c.k===k).forEach(c=>(c.fields||[]).forEach(f=>{x[f]=o[f]}));
   const diffs=FIELDS[kind].filter(([f])=>fv(o,f)!==fv(x,f)).map(([f,l])=>[l,f==='rv'?rvTxt(o):fv(o,f),f==='rv'?rvTxt(x):fv(x,f)]);
   if(diffs.length)chg.push({x,o,diffs});else same.push(x)});
  const gone=cur.filter(x=>!seen.has(x._k)&&!chgBehind().some(c=>c.kind===kind&&c.type==='new'&&c.k===x._k));
  const mig=same.filter(x=>{const o=byK[x._k];return kind==='e1'?o.fc===undefined:o.u===undefined});let sum=null;try{sum=parseSum(wb,kind,file.name)}catch(e){}
  SYNC={kind,file:file.name,rows,add,chg,same,gone,buf:BUF,mig,sum};SYNCMSG='';render();
 }catch(e){SYNCMSG='Could not read this file.';render()}
}
async function applySync(removeGone){
 const S=SYNC;if(!S||!DB||BUSY)return;const me=myPid()||'',ts=Date.now(),idf=S.kind==='e1'?docIdE1:docIdE2,col=S.kind;
 const keep=(x)=>{const o=LIVE[col]?(col==='e1'?E1:E2).find(y=>y._k===x._k):null;return o&&o.id?o.id:idf(x._k)};
 let sets=[...S.add,...S.chg.map(c=>c.x),...(S.mig||[])];
 if(!LIVE[col])sets=S.rows; // first sync starts the live log with every row of the file
 const docs=sets.map(x=>({...toDoc(x,col,x._k),id:keep(x),ord:x.ord,ts,by:me,src:'Excel sync: '+S.file.slice(0,60)}));
 const dels=removeGone&&LIVE[col]?S.gone.map(x=>x.id).filter(Boolean):[];
 await bulk(col,docs,dels,'Syncing '+col.toUpperCase());
 if(S.sum)try{await DB.collection('settings').doc('sum_'+col).set({...JSON.parse(JSON.stringify(S.sum)),id:'sum_'+col,ts:Date.now()+1000,by:me})}catch(e){}
 if(HOSTED&&S.buf){try{await saveTpl(col,S.buf,S.file)}catch(e){flash('The log synced, but its Excel layout could not be saved for export.')}}
 audit(col.toUpperCase()+' synced from Excel',S.file,'',`${S.add.length} new · ${S.chg.length} changed${dels.length?' · '+dels.length+' removed':''}`,'sync');
 S.chg.forEach(c=>{const rv=c.diffs.find(d=>d[0]==='Revisions'||d[0]==='Status');if(rv&&/\b[CD]\b/.test(rv[2])&&rv[1]!==rv[2])note('cd'+hsh(c.x._k+rv[2]),'late',`${c.x.no||c.x.t}: now ${rv[2]}`,c.x.no,['mgr','disc'],c.x.g)});
 note('sync'+ts,'sync',`${col.toUpperCase()} synced from ${S.file}: ${S.add.length} new, ${S.chg.length} changed`);
 SYNCMSG=`${col.toUpperCase()} synced: ${S.add.length} new, ${S.chg.length} changed${dels.length?', '+dels.length+' removed':''}.`;SYNC=null;render();
}
function syncCard(){
 const S=SYNC;if(!S)return '';const K=S.kind.toUpperCase();
 return `<div class="card" style="margin-top:12px"><h3>Preview — ${K} from ${esc(S.file)}</h3>
 <div class="kp"><div><b>${nf(S.rows.length)}</b><span>Rows in file</span></div><div><b>${nf(S.add.length)}</b><span>New</span></div><div class="${S.chg.length?'hot':''}"><b>${nf(S.chg.length)}</b><span>Changed</span></div><div><b>${nf(S.same.length)}</b><span>No change</span></div><div><b>${nf(S.gone.length)}</b><span>In the app, not in the file</span></div></div>
 ${!LIVE[S.kind]?'<p class="note" style="margin-top:10px">The live log is not started yet: applying will start it from this file.</p>':''}
 ${S.chg.length?`<div class="list flat" style="margin-top:12px">${S.chg.slice(0,60).map(c=>`<div class="it"><span class="tag" style="background:var(--C)">Δ</span><div><div class="t">${esc(c.x.no||c.x.t)}</div>${c.diffs.map(d=>`<div class="m"><span><b>${esc(d[0])}</b>: ${esc(d[1]||'—')} → <b>${esc(d[2]||'—')}</b></span></div>`).join('')}</div></div>`).join('')}</div>${S.chg.length>60?`<p class="cnt">+ ${S.chg.length-60} more changes</p>`:''}`:''}
 <p class="cnt">Changes made in the app since the Excel was last updated are overwritten for the changed rows above — check them before applying.</p>
 <div class="act">${LIVE[S.kind]&&S.gone.length?`<label class="cnt" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="rmgone"> Also remove the ${S.gone.length} items that are not in the file</label>`:''}<button type="button" class="btn r" data-applysync="1">Apply ${nf(LIVE[S.kind]?S.add.length+S.chg.length:S.rows.length)} rows</button><button type="button" data-cancelsync="1">Cancel</button></div></div>`;
}

// ---------- export in the original log format: the original workbook is the template,
// only cells whose value changed are written, formulas and formatting stay as they are.
async function loadExcelJS(){if(!window.ExcelJS)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
const cv=c=>{let v=c.value;if(v&&typeof v==='object'&&!(v instanceof Date)){if('result' in v||v.formula||v.sharedFormula)v=v.result;else if(v.richText)v=v.richText.map(r=>r.text).join('');else if(v.text!==undefined)v=v.text;else if(v.error)v=v.error}
 if(v&&typeof v==='object'&&v.error)v=v.error;if(v instanceof Date)return v.getUTCFullYear()+'-'+pad(v.getUTCMonth()+1)+'-'+pad(v.getUTCDate());return v==null?'':String(v)};
const own=c=>c.isMerged&&c.master&&c.master.address!==c.address?'':cv(c);
const nz=v=>{v=String(v??'').replace(/\s+/g,' ').trim();return /^#[A-Z\/0!]+[!?]?$/.test(v)?'':v};
const udate=s=>s&&s.length>=10?new Date(Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))):null;
const E1MAP=[[2,'t'],[11,'fl'],[16,'ps','d'],[17,'pa','d'],[43,'rm'],[45,'p6']];
const E2MAP=[[4,'ss'],[5,'t'],[7,'no'],[8,'v'],[9,'br'],[10,'sup'],[12,'msp','d'],[13,'msa','d'],[14,'map','d'],[15,'maa','d'],[16,'rev'],[17,'st','st'],[18,'pop','d'],[19,'poa','d'],[20,'pos'],[21,'d1p','d'],[22,'d1a','d'],[27,'dls'],[30,'rm']];
function setIf(cell,want,type,stat){let have=nz(cv(cell)),w=want==null?'':String(want);if(type==='st'){have=have.toUpperCase()||'NS';w=w||'NS'}if(nz(w)===have)return;
 cell.value=type==='d'?(w?udate(w):null):(w===''?null:(/^\d+(\.\d+)?$/.test(w)&&type==='n'?+w:w));stat.cells++}
// hosted: the export template is the last uploaded log, kept in the database (behind sign-in), never as a public file
function b64of(buf){const u=new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)}
async function saveTpl(kind,buf,name){const b=b64of(buf),C=700000,n=Math.ceil(b.length/C);
 for(let i=0;i<n;i++)await DB.collection('tpl').doc(kind+'_'+i).set({id:kind+'_'+i,b:b.slice(i*C,(i+1)*C)});
 await DB.collection('tpl').doc(kind).set({id:kind,n,name:String(name||'').slice(0,80),ts:Date.now()})}
async function loadTpl(kind){if(!HOSTED)return fetch('tpl_'+kind+'.json').then(r=>r.json());
 const m=await DB.collection('tpl').doc(kind).get();if(!m.exists)throw new Error('none');const n=m.data().n;let b='';
 for(let i=0;i<n;i++){const d=await DB.collection('tpl').doc(kind+'_'+i).get();b+=d.data().b}let nm=m.data().name||(kind.toUpperCase()+'_Log_'+TODAY.split('-').reverse().join('-')+'.xlsx');if(!/\.xlsx$/i.test(nm))nm+='.xlsx';return {b64:b,name:nm}}
// ---------- add / edit a team member (manager only): position, access, disciplines, duties, login
async function mkLogin(q){const em=String(q.email||'').trim().toLowerCase();if(!em||!HOSTED)return;try{await DB.collection('members').doc(em).set({id:em,ts:Date.now(),...secOf(person(q.id)||q),secTs:Date.now()});await window.VCC_HOST.createLogin(em);audit('Login created',q.n,'',em);flash('Done — '+q.n+' will get an email to set a password.')}catch(e){flash('Could not create the login: '+(e.code||e.message||'error'))}}
const PAGEKEYS=()=>Object.keys(ROUTES).filter(k=>!['more','dash','settings'].includes(k)).concat(['disc']);
const pageLabel=k=>k==='disc'?'Discipline pages':(ROUTES[k]||[k])[0];
function roleDefault(r){const a=ACCESS[r]||ACCESS.Viewer;return a==='*'?PAGEKEYS():a.filter(k=>k!=='dash'&&k!=='settings')}
const DPRE=[['','— None —',[]],['civil','Civil (structural)',['Civil']],['arch','Architectural',['Architectural']],['ca','Civil & Architectural',['Civil','Architectural']],['elec','Electrical',['Electrical']],['mech','Mechanical',['Mechanical']],['em','Electrical & Mechanical',['Electrical','Mechanical']],['ict','ICT',['ICT']],['mep','Mechanical, Electrical & ICT',['Mechanical','Electrical','ICT']]];
// Civil already covers the staircase, external works and utilities
const dpreOf=d=>{d=(d||[]).filter(g=>!((d||[]).includes('Civil')&&['Staircase','External','Utilities'].includes(g))).sort().join('|');const m=DPRE.find(x=>x[2].slice().sort().join('|')===d);return m?m[0]:'custom'};
const dpreSel=(d,attrs)=>{const cur=dpreOf(d);return `<select ${attrs}>${DPRE.map(([k,l])=>`<option value="${k}" ${cur===k?'selected':''}>${l}</option>`).join('')}<option value="custom" ${cur==='custom'?'selected':''}>Other…${cur==='custom'?' ('+esc((d||[]).map(gName).join(', '))+')':''}</option></select>`};
function personDlg(pid){if(!isMgr())return;const p=pid?person(pid):null,isNew=!p,q=p||{n:'',title:'',role:'Engineer',d:[],email:'',mobile:''};
 const role=q.role||'Engineer',def=roleDefault(role),cur=Array.isArray(q.pages)?q.pages:def,all=false,dut=dutiesOf(q),hasLogin=q.email&&(COL.members||[]).some(x=>x.id===String(q.email).toLowerCase());
 const box=(name,val,on,lab,dis)=>`<label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" name="${name}" value="${esc(val)}" ${on?'checked':''} ${dis?'disabled':''} style="width:16px;height:16px;min-width:0">${esc(lab)}</label>`;
 const grid=s=>`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:4px 12px;margin-top:4px">${s}</div>`;
 const h=`<h2 style="margin-top:0">${isNew?'Add team member':'Edit '+esc(q.n)}</h2><form class="f" id="personf" data-id="${esc(p?p.id:'')}" style="box-shadow:none;border:0;padding:0">
 <label>Name<input name="n" required maxlength="80" value="${esc(q.n)}" placeholder="Eng. Name"></label>
 <label>Position<input name="title" maxlength="80" value="${esc(q.title||'')}" placeholder="e.g. Senior Electrical Engineer"></label>
 <label>Role (access)<select name="role">${ROLES.map(r=>`<option ${r===role?'selected':''}>${r}</option>`).join('')}</select></label>
 <label>Email (for sign-in)<input name="email" type="email" maxlength="120" value="${esc(q.email||'')}" placeholder="name@company.com"></label>
 <label>WhatsApp mobile<input name="mobile" maxlength="30" value="${esc(q.mobile||'')}" placeholder="+966 5x xxx xxxx"></label>
 <label>Disciplines (engineers and back-office see only these)${dpreSel(q.d,'name="dp"')}</label>
 <label class="w" style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" name="alld" ${seesAll(q)?'checked':''} style="width:18px;height:18px;min-width:0"> Sees all disciplines (E1, E2 and RFIs), whatever the role</label>
 <div class="w" id="dcust" ${dpreOf(q.d)==='custom'?'':'hidden'}><b style="font-size:13px">Pick the disciplines</b>${grid(ALLG.map(g=>box('d',g,(q.d||[]).includes(g),gName(g))).join(''))}</div>
 <div class="w"><b style="font-size:13px">Duties</b>${grid(DUTIES.map(([k,l])=>box('du',k,dut.includes(k),l)).join(''))}</div>
 <div class="w"><b style="font-size:13px">Pages this person can open</b> <span class="cnt" id="pgnote">— the role sets the defaults; tick or untick to change them for this person. Dashboard and Settings are always on.</span>${grid(PAGEKEYS().map(k=>box('pg',k,all||cur.includes(k),pageLabel(k),all)).join(''))}</div>
 ${HOSTED&&!hasLogin?`<label class="w" style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" name="mk" ${isNew?'checked':''} style="width:18px;height:18px;min-width:0"> Create the login now and email a link to set the password</label>`:''}
 <div class="w act"><button class="btn r" type="submit">${isNew?'Add person':'Save'}</button> <button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-dlgclose="1">Cancel</button></div></form>`;
 $('#dlgBody').innerHTML=h;const d=$('#dlg');if(!d.open){try{d.showModal()}catch(e){d.setAttribute('open','')}}}
function personRole(F){const def=roleDefault(F.role.value);F.querySelectorAll('[name=pg]').forEach(c=>{c.disabled=false;c.checked=def.includes(c.value)})}
async function savePerson(F){if(!isMgr())return;const id=F.dataset.id,old=id?person(id):null,fd=new FormData(F),role=fd.get('role');
 const pg=fd.getAll('pg'),def=roleDefault(role),same=pg.length===def.length&&def.every(k=>pg.includes(k));
 const p={...(old||{}),id:id||'pp'+uid(),n:String(fd.get('n')||'').trim(),title:String(fd.get('title')||'').trim(),role,d:(v=>v==='custom'?fd.getAll('d'):(DPRE.find(x=>x[0]===v)||DPRE[0])[2].slice())(fd.get('dp')),duties:fd.getAll('du'),dutyV:2,allDisc:!!fd.get('alld'),email:String(fd.get('email')||'').trim(),mobile:String(fd.get('mobile')||'').trim(),pages:same?null:pg,order:old?old.order:COL.people.length+1};
 if(!p.n)return;{const dd=dupEmail(p.email,p.id);if(dd){flash('This email is already on '+dd.n+'. Remove it there first (Settings → People).');return}}
 if(old&&lowE(old.email)!==lowE(p.email)){p.uid=null;p.claim=null;p.emailTs=Date.now()}else if(!old&&p.email)p.emailTs=Date.now();
 await save('people',p);audit(old?'Person updated':'Person added',p.n,old?old.role+(Array.isArray(old.pages)?' (custom)':''):'',p.role+(p.pages?' (custom pages)':''));
 closeDlg();if(fd.get('mk')&&p.email)await mkLogin(p);else if(fd.get('mk'))flash('Saved. Add an email to create the login.');render()}
async function exportLog(kind){
 const dl=await window.claude?.use('downloads');if(!dl){flash('Downloads are not available in this view.');return}
 flash('Building the '+kind.toUpperCase()+' log…');
 try{await loadExcelJS()}catch(e){flash('Could not load the Excel library.');return}
 let tpl;try{tpl=await loadTpl(kind)}catch(e){flash(HOSTED?'Upload the '+kind.toUpperCase()+' log once in Sources & sync, then export.':'Template missing.');return}
 const bin=Uint8Array.from(atob(tpl.b64),c=>c.charCodeAt(0));const wb=new ExcelJS.Workbook();await wb.xlsx.load(bin.buffer);
 const stat={cells:0,added:0,kept:0},seen=new Set(),byK={};(kind==='e1'?E1:E2).forEach(x=>byK[x._k]=logView(x));
 if(kind==='e1'){
  const G={'ST':'Civil','AR':'Architectural','MECH':'Mechanical','ELEC':'Electrical','ICT':'ICT','STAIR CASE':'Staircase','External Work ':'External','External Work':'External'},occ={},lastRow={};
  for(const sh of Object.keys(G)){const ws=wb.getWorksheet(sh);if(!ws)continue;
   ws.eachRow((row,rn)=>{if(rn<6)return;const a=nz(own(row.getCell(1))),t=nz(own(row.getCell(2))),dc=nz(own(row.getCell(13)));
    const isDoc=a.startsWith('811024')||(t&&dc&&a!=='XX'&&!a.includes('PACKAGE'));if(!isDoc||!t)return;lastRow[sh]=rn;
    let k;if(a.startsWith('811024'))k=a.toUpperCase();else{const b='T|'+G[sh]+'|'+t.toUpperCase();occ[b]=(occ[b]||0)+1;k=b+'|'+occ[b]}
    const x=byK[k];if(!x){stat.kept++;return}seen.add(k);
    E1MAP.forEach(([c,f,ty])=>setIf(row.getCell(c),x[f],ty,stat));
    for(let r=0;r<6;r++){const v=x.rv.find(z=>z[0]===r)||[r,'','',''];setIf(row.getCell(18+3*r),v[1],'d',stat);setIf(row.getCell(19+3*r),v[2],'d',stat);setIf(row.getCell(20+3*r),v[3],'',stat)}
    row.commit&&row.commit()})}
  // drawings added in the app go at the end of their discipline sheet, with the style of the last row
  const inv={};Object.entries(G).forEach(([s,g])=>{if(wb.getWorksheet(s)&&!inv[g])inv[g]=s});
  E1.filter(x=>!seen.has(x._k)).map(logView).forEach(x=>{const sh=inv[x.g];const ws=sh&&wb.getWorksheet(sh);if(!ws)return;const base=lastRow[sh]||ws.rowCount,src=ws.getRow(base),n=base+1;
   ws.spliceRows(n,0,[]);const row=ws.getRow(n);for(let c=1;c<=54;c++)row.getCell(c).style=JSON.parse(JSON.stringify(src.getCell(c).style||{}));
   row.getCell(1).value=x.no||null;E1MAP.forEach(([c,f,ty])=>setIf(row.getCell(c),x[f],ty,stat));row.getCell(13).value=x.no?(x.no.split('-')[6]||null):null;
   x.rv.forEach(v=>{if(v[0]>5)return;setIf(row.getCell(18+3*v[0]),v[1],'d',stat);setIf(row.getCell(19+3*v[0]),v[2],'d',stat);setIf(row.getCell(20+3*v[0]),v[3],'',stat)});lastRow[sh]=n;stat.added++});
 }else{
  const lastRow={};
  for(const sh of ['Civil','Electrical','Architectural','Mechanical','ICT','Utilities']){const ws=wb.getWorksheet(sh);if(!ws)continue;const off=nz(cv(ws.getRow(6).getCell(31)))==='Remarks'?1:0;
   ws.eachRow((row,rn)=>{if(rn<8)return;const sr=nz(own(row.getCell(1))),t=nz(own(row.getCell(5)));if(!t||!/^\d+(\.0+)?$/.test(sr))return;lastRow[sh]=rn;
    const k=sh+'|'+(+sr),x=byK[k];if(!x){stat.kept++;return}seen.add(k);
    E2MAP.forEach(([c,f,ty])=>setIf(row.getCell(c===30?c+off:c),x[f],ty,stat));
    const lt=nz(cv(row.getCell(6))).toLowerCase(),wl=x.lead?x.lead+' lead':'';if(!lt.startsWith(x.lead||'~')&&(x.lead||lt)){row.getCell(6).value=wl||null;stat.cells++}})}
  E2.filter(x=>!seen.has(x._k)).map(logView).forEach(x=>{const ws=wb.getWorksheet(x.g);if(!ws)return;const base=lastRow[x.g]||ws.rowCount,src=ws.getRow(base),n=base+1;
   ws.spliceRows(n,0,[]);const row=ws.getRow(n);for(let c=1;c<=60;c++)row.getCell(c).style=JSON.parse(JSON.stringify(src.getCell(c).style||{}));
   row.getCell(1).value=+x.sr||null;row.getCell(2).value=x.boq||null;row.getCell(3).value=x.g;row.getCell(6).value=x.lead?x.lead+' lead':null;const off=nz(cv(ws.getRow(6).getCell(31)))==='Remarks'?1:0;E2MAP.forEach(([c,f,ty])=>setIf(row.getCell(c===30?c+off:c),x[f],ty,stat));lastRow[x.g]=n;stat.added++});
 }
 wb.calcProperties.fullCalcOnLoad=true;
 const buf=await wb.xlsx.writeBuffer();
 const d=TODAY.split('-').reverse().join('-'),name=tpl.name.replace(/\d{2}-\d{2}-\d{4}/,d);
 try{await dl.save({filename:name,data:new Blob([buf])});audit('Exported '+kind.toUpperCase(),name,'',`${stat.cells} cells updated · ${stat.added} rows added`,'export');flash(`${name}: ${stat.cells} cells updated, ${stat.added} rows added.`)}
 catch(e){if(e&&e.code!=='declined')flash('The file could not be saved here ('+(e&&e.code||'error')+').')}
 return stat;
}

const exportBtns=k=>`<button type="button" class="btn sm" data-export="${k}">⬇ Export ${k.toUpperCase()} to Excel</button>`;

// ---------- edit forms (Document Control / manager)
const CODES=['','A','B','C','D','UR'];
let EDIT=null;// {kind, i (index or -1 for new), rows (revision count shown), del (confirm)}
function editForm(){
 const {kind,i}=EDIT,isNew=i<0,x=EDIT.draft||(isNew?(kind==='e1'?{no:'',t:'',g:'Civil',grp:'',sec:'',fl:'',ps:'',pa:'',rv:[],p6:'',rm:''}:{g:'Civil',sr:'',t:'',ss:'',lead:'short',no:'',v:'',br:'',sup:'',msp:'',msa:'',map:'',maa:'',rev:'',st:'NS',pop:'',poa:'',pos:'',d1p:'',d1a:'',dls:'',rm:''}):logView((kind==='e1'?E1:E2)[i]));
 const inp=(n,l,v,t)=>`<label>${l}<input name="${n}" type="${t||'text'}" value="${esc(v||'')}"${t==='date'?'':' maxlength="200"'}></label>`;
 const sel=(n,l,v,opts)=>`<label>${l}<select name="${n}">${opts.map(o=>`<option value="${esc(o[0])}" ${String(v||'')===String(o[0])?'selected':''}>${esc(o[1])}</option>`).join('')}</select></label>`;
 const gOpts=(kind==='e1'?['Civil','Architectural','Mechanical','Electrical','ICT','Staircase','External']:['Civil','Electrical','Architectural','Mechanical','ICT','Utilities']).map(g=>[g,gName(g)]);
 let h=`<h3>${isNew?(kind==='e1'?'New drawing':'New material'):'Edit — '+esc(x.t)}</h3><p class="cnt">Saved straight to the live log for the whole team, and recorded in the audit log.</p><form class="f" id="editf" style="box-shadow:none;border:0;padding:0">`;
 if(kind==='e1'){
  const n=Math.max(EDIT.rows||0,x.rv.length);
  h+=`${inp('no','Document no.',x.no)}<label class="w">Title<input name="t" required maxlength="200" value="${esc(x.t)}"></label>${sel('g','Discipline',x.g,gOpts)}${inp('grp','Group',x.grp||x.sec)}${inp('fl','Floor',x.fl)}${inp('ps','Planned submission',x.ps,'date')}${inp('pa','Planned approval',x.pa,'date')}${inp('p6','P6 package',x.p6)}<label class="w">Remarks<input name="rm" maxlength="300" value="${esc(x.rm||'')}"></label>
  <div class="w"><b style="font-size:13px">Revisions</b><div class="scroll"><table class="t"><thead><tr><th>Rev</th><th>Submitted</th><th>Reply</th><th>Code</th></tr></thead><tbody>${Array.from({length:n},(_,r)=>{const v=x.rv[r]||[r,'','',''];return `<tr><td class="n">${pad(v[0])}<input type="hidden" name="r${r}" value="${v[0]}"></td><td><input type="date" name="s${r}" value="${esc(v[1]||'')}"></td><td><input type="date" name="p${r}" value="${esc(v[2]||'')}"></td><td><select name="c${r}">${CODES.map(c=>`<option value="${c}" ${(v[3]||'')===c?'selected':''}>${c||'— (no reply yet)'}</option>`).join('')}</select></td></tr>`}).join('')||'<tr><td colspan="4" class="cnt">No revisions yet.</td></tr>'}</tbody></table></div>
  <div class="act"><button type="button" data-addrev="1">+ Add revision</button>${n?'<button type="button" data-droprev="1">Remove last revision</button>':''}</div></div>`;
 }else{
  h+=`<label class="w">Description<input name="t" required maxlength="200" value="${esc(x.t)}"></label>${sel('g','Discipline',x.g,gOpts)}${inp('sr','Sr. no.',x.sr,'number')}${inp('ss','Sub-system',x.ss)}${sel('lead','Lead',x.lead,[['short','Short lead'],['long','Long lead'],['','—']])}${inp('no','Submittal no.',x.no)}${inp('v','Vendor',x.v)}${inp('br','Brand',x.br)}${inp('sup','Supplier',x.sup)}
  ${sel('st','Status',x.st,['NS','UR','A','B','C','D'].map(s=>[s,s+' · '+STN[s]]))}${inp('rev','Revision',x.rev)}${inp('msp','Planned submission',x.msp,'date')}${inp('msa','Actual submission',x.msa,'date')}${inp('map','Planned approval',x.map,'date')}${inp('maa','Actual approval',x.maa,'date')}${inp('pop','PO planned',x.pop,'date')}${inp('poa','PO actual',x.poa,'date')}${inp('pos','PO status',x.pos)}${inp('d1p','Delivery planned',x.d1p,'date')}${inp('d1a','Delivery actual',x.d1a,'date')}${inp('dls','Delivery status',x.dls)}<label class="w">Remarks<input name="rm" maxlength="300" value="${esc(x.rm||'')}"></label>`;
 }
 h+=`<div class="w act"><button class="btn r" type="submit">${isNew?'Add':'Save changes'}</button><button type="button" data-canceledit="1">Cancel</button>${!isNew?(EDIT.del?`<button type="button" style="background:var(--D);color:#fff" data-delitem="2">Confirm delete</button>`:`<button type="button" data-delitem="1">Delete item</button>`):''}</div></form>`;
 $('#dlgBody').innerHTML=h;const d=$('#dlg');if(!d.open){try{d.showModal()}catch(e){d.setAttribute('open','')}}
}
function readEdit(){
 const f=$('#editf'),o=Object.fromEntries(new FormData(f).entries()),{kind,i}=EDIT,isNew=i<0,base=isNew?{}:{...logView((kind==='e1'?E1:E2)[i])};delete base.__log;delete base.__xd;
 const S=v=>(v||'').trim(),Dv=v=>S(v)||null;
 if(kind==='e1'){const rv=[];let r=0;while(o['r'+r]!==undefined){const s=Dv(o['s'+r]),p=Dv(o['p'+r]),c=S(o['c'+r]);if(s||p||c)rv.push([+o['r'+r],s,p,c]);r++}
  return {...base,no:S(o.no),err:S(o.no)?'':base.err||'',t:S(o.t),g:o.g,grp:S(o.grp),fl:S(o.fl),ps:Dv(o.ps),pa:Dv(o.pa),p6:S(o.p6),rm:S(o.rm),rv,sub:base.sub||'',sec:base.sec||'',sa:base.sa||'',aa:base.aa||'',cs:base.cs||0,ca:base.ca||0,fc:JSON.stringify(rv)===JSON.stringify(base.rv||[])?(base.fc===undefined?null:base.fc):null}}
 return {...base,is:o.st===base.st&&base.is?base.is:(isApp(o.st)?'AB':o.st==='C'||o.st==='D'?'CD':o.st==='UR'?'UR':'NS'),il:base.il||o.lead,t:S(o.t),g:o.g,sr:o.sr===''?base.sr:+o.sr,ss:S(o.ss),lead:o.lead,no:S(o.no),v:S(o.v),br:S(o.br),sup:S(o.sup),st:o.st,rev:S(o.rev),msp:Dv(o.msp),msa:Dv(o.msa),map:Dv(o.map),maa:Dv(o.maa),pop:Dv(o.pop),poa:Dv(o.poa),pos:S(o.pos),d1p:Dv(o.d1p),d1a:Dv(o.d1a),dls:S(o.dls),rm:S(o.rm)};
}
async function saveEdit(){
 const {kind,i}=EDIT,isNew=i<0,x=readEdit();if(!x.t){flash('Title is required.');return}
 if(!DB||!LIVE[kind]){flash('Start the live log first (Sources & sync).');return}
 const old=isNew?null:logView((kind==='e1'?E1:E2)[i]);
 let k;if(kind==='e1'){k=x.no?x.no.toUpperCase():(old&&old._k)||('T|'+x.g+'|'+x.t.toUpperCase()+'|n'+uid())}else{if(isNew&&(x.sr===''||x.sr==null))x.sr=Math.max(0,...E2.filter(y=>y.g===x.g).map(y=>+y.sr||0))+1;k=old&&old.k?old.k:keyE2(x)}
 if(isNew&&(kind==='e1'?E1:E2).some(y=>y._k===k)){flash('An item with this number already exists.');return}
 const id=old&&old.id?old.id:(kind==='e1'?docIdE1:docIdE2)(k);
 const doc={...toDoc(x,kind,k),id,ord:old&&old.ord!=null?old.ord:(kind==='e1'?E1:E2).length,ts:Date.now(),by:myPid()||'',src:'app'};
 const diffs=old?FIELDS[kind].filter(([f])=>fv(old,f)!==fv(x,f)).map(([f,l])=>l+': '+(f==='rv'?rvTxt(old):fv(old,f)||'—')+' → '+(f==='rv'?rvTxt(x):fv(x,f)||'—')):['new item'];
 if(!diffs.length){closeDlg();return}
 const fl=isNew?[]:FIELDS[kind].map(f=>f[0]).filter(f=>fv(old,f)!==fv(x,f));if(fl.includes('rv'))fl.push('fc');if(fl.includes('st'))fl.push('is');
 const c={id:'c'+uid(),kind,k,docId:id,type:isNew?'new':'edit',fields:fl,doc,diffs:diffs.slice(0,12),item:x.no||x.t,by:myPid()||'',ts:Date.now(),st:isMgr()?'approved':'pending'};
 if(!isMgr()){await save('chg',c);audit('Change sent for approval ('+kind.toUpperCase()+')',c.item,'',diffs.join(' · ').slice(0,200));note('chg'+c.id,'chg',`${pName(c.by)} ${isNew?'added':'changed'} ${c.item} — waiting for your approval: ${diffs.join(' · ').slice(0,180)}`,c.item);flash('Sent to the manager for approval. The log changes once it is approved.');EDIT=null;closeDlg();return}
 await save(kind,doc);await save('chg',{...c,ap:myPid()||'',apAt:Date.now()});audit((isNew?'Added ':'Edited ')+kind.toUpperCase(),x.no||x.t,'',diffs.join(' · ').slice(0,200));if(HAS_AUTOSYNC())note('chgx'+c.id,'chg',`Update the Excel ${kind.toUpperCase()} log: ${c.item} — ${diffs.join(' · ').slice(0,200)}`,c.item,'log');
 const nc=kind==='e1'?e1s(x):x.st,oc=old?(kind==='e1'?e1s(old):old.st):'';if((nc==='C'||nc==='D')&&nc!==oc)note('cd'+hsh(k+nc+Date.now()),'late',`${x.no||x.t}: coded ${nc} (${gName(x.g)})`,x.no,['mgr','disc'],x.g);
 EDIT=null;closeDlg();
}
async function deleteItem(){const {kind,i}=EDIT,x=(kind==='e1'?E1:E2)[i];if(!x||!x.id)return;const c={id:'c'+uid(),kind,k:x._k||x.k,docId:x.id,type:'del',fields:[],doc:toDoc(x,kind,x._k||x.k),diffs:['delete'],item:x.no||x.t,by:myPid()||'',ts:Date.now(),st:isMgr()?'approved':'pending'};
 if(!isMgr()){await save('chg',c);note('chg'+c.id,'chg',`${pName(c.by)} wants to delete ${c.item} from ${kind.toUpperCase()} — waiting for your approval`,c.item);flash('Sent to the manager for approval.');EDIT=null;closeDlg();return}
 await save('chg',{...c,ap:myPid()||'',apAt:Date.now()});await del(kind,x.id);audit('Deleted '+kind.toUpperCase(),x.no||x.t,rvTxt(x),'');EDIT=null;closeDlg()}
function closeDlg(){try{$('#dlg').close()}catch(e){$('#dlg').removeAttribute('open')}}

// ---------- automatic events (written by the manager's view; fixed ids so they never repeat)
let autoSig='';
function autoEvents(){
 if(!isMgr()||!READY||!DB||!(colLive.posts&&colLive.notes&&colLive.people))return;
 const LI=lateItems(),np=noPOitems(),sig=LI.map(l=>l.key).join()+np.length+COL.people.length;if(sig===autoSig)return;autoSig=sig;
 LI.forEach(l=>{if(l.owner&&l.late>=2&&!justOf(l.key))note('nj48-'+sid(l.key),'just',`No justification yet for ${l.key} — ${l.title}: ${l.late} days late. Please add the reason and your new date on the Justifications page.`,l.key,[l.owner,'mgr'],l.g)});
 LI.forEach(l=>{const id='late-'+sid(l.key),ex=COL.posts.find(p=>p.id===id);if(ex&&l.owner&&ex.owner!==l.owner)save('posts',{...ex,owner:l.owner,text:`Late: ${l.key} — ${l.title}. Owner ${pName(l.owner)}, target ${fd(l.target)}.`});if(!ex){const w=()=>save('posts',{id,kind:'auto',item:l.key,text:`Late: ${l.key} — ${l.title}. Owner ${pName(l.owner)}, target ${fd(l.target)}.`,by:'system',owner:l.owner,target:l.target,ts:Date.now()});if(HOSTED&&!HIST.posts)rexists('posts',id).then(x=>{if(!x)w()});else w()}note('n'+id,'late',`${l.key} is late (target ${fd(l.target)})`,l.key,['mgr',l.owner],l.g)});
 if(XER){const pl=planLate();if(pl.length)note('plan-'+TODAY+'-'+pl.length,'late',`${pl.length} P6 activities are late against the baseline (${pl.filter(r=>r.st==='Overdue').length} overdue)`)}
 const old=COL.posts.find(p=>p.id==='po-needed');
 if(np.length&&!(old&&old.deleted)&&(!old||old.count!==np.length))save('posts',{id:'po-needed',kind:'auto',text:`PO needed: ${np.length} approved materials have no PO number. ${procId()?pName(procId())+' (procurement)':'Procurement'} please add the PO numbers.`,by:'system',owner:procId(),count:np.length,ts:old?old.ts:Date.now()});
}

// ================= VIEWS =================
function whoAmI(){const p=myPid();return `<div class="msg">${p?`Signed in as <b>${esc(pName(p))}</b> · ${esc(myRole())}`:IS_OWNER?'You are the owner of this page (manager). Link yourself to your name in Settings → People.':(COL.people.some(x=>x.claim&&x.claim===ME)?'Your sign-in request is waiting for the manager to approve it.':'You are viewing as a guest. Pick your name in <a href="#settings" style="color:var(--pri);font-weight:600">Settings → People</a> (“This is me”) and the manager will approve it.')}</div>`}

function snapData(){
 const k=calc(),TOM=addDays(TODAY,1);
 const open=COL.tasks.filter(x=>x.st<5);
 const urOld=E1.filter(x=>e1s(x)==='UR'&&(days(e1last(x)[1],TODAY)||0)>14);
 const P=(n,l)=>[n,l];
 return {k,sec:[
  ['Completed today','A',[P(E1.filter(x=>x.rv.some(r=>r[1]===TODAY)).length,'Drawings submitted'),P(E1.filter(x=>x.rv.some(r=>r[2]===TODAY)).length,'Consultant replies on drawings'),P(E2.filter(x=>x.msa===TODAY).length,'Materials submitted'),P(E2.filter(x=>x.maa===TODAY).length,'Materials approved'),P(COL.tasks.filter(x=>x.st===5&&x.done===TODAY).length,'Tasks closed'),P(COL.updates.filter(u=>u.date===TODAY).length,'Engineer updates')]],
  ['Pending','UR',[P(k.c1.UR||0,'Drawings with consultant'),P(k.c2.UR||0,'Materials with consultant'),P(open.length,'Open tasks'),P(k.noPO.length,'Approved materials without PO')]],
  ['Overdue','D',[P(k.over.length,'Drawings past planned submission'),P(k.over2.length,'Materials past planned approval'),P(k.lateT.length,'Overdue tasks'),P(k.poLate.length,'POs past planned date'),P(COL.actions.filter(a=>a.st!=='closed'&&a.due&&a.due<TODAY).length,'Overdue meeting actions'),P(urOld.length,'Drawings with consultant > 14 days')]],
  ['Needs management','D',[P(k.c1.C||0,'Drawings coded C'),P(k.c1.D||0,'Drawings coded D'),P((k.c2.C||0)+(k.c2.D||0),'Materials coded C/D'),P(runAcx().diff.length,'Aconex differences'),P(lateItems().filter(l=>!justOf(l.key)).length,'Late items without justification'),P(k.lateT.filter(x=>x.pri==='hi').length,'High-priority tasks overdue'),P(XER?planLate().filter(r=>r.st==='Overdue').length:0,'P6 activities overdue vs baseline')]],
  ['Expected tomorrow','SUB',[P(E1.filter(x=>e1s(x)==='NS'&&x.ps===TOM).length,'Drawings planned for submission'),P(E2.filter(x=>(x.msp===TOM&&!x.msa)||(x.map===TOM&&!isApp(x.st))).length,'Materials planned (submit/approve)'),P(open.filter(x=>x.due===TOM).length,'Tasks due'),P(E2.filter(x=>isApp(x.st)&&!x.poa&&x.pop===TOM).length,'POs planned')]]]};
}
function snapText(){const d=snapData();return `Daily management snapshot — Civil Defense Building\n${fd(TODAY)}\n`+d.sec.map(([h,,it])=>{const r=it.filter(x=>x[0]>0);return `\n*${h}*\n`+(r.length?r.map(x=>`• ${x[1]}: ${x[0]}`).join('\n'):'• None')}).join('\n')+`\n\nShop drawings submitted: ${d.k.sub1} of ${E1.length} (${pct(d.k.sub1,E1.length)})`}
function snapCard(){const d=snapData();
 return `<div class="card"><div class="sh2"><h3>Daily management snapshot · <span class="n">${fd(TODAY)}</span></h3><div class="act" style="margin:0"><button type="button" class="btn r" id="shareSnap">⤴ Share report</button><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink);height:44px" id="dlSnap">⬇ Save image</button></div></div>
 <div class="sg">${d.sec.map(([h,c,it])=>{const r=it.filter(x=>x[0]>0);return `<div class="sb"><b style="color:var(--${c})">${h}</b>${r.length?`<ul>${r.map(x=>`<li><span>${x[1]}</span><b class="n">${nf(x[0])}</b></li>`).join('')}</ul>`:'<p class="cnt">None</p>'}</div>`}).join('')}</div>
 <p class="cnt" id="copyMsg" aria-live="polite"></p></div>`}
// ---------- the snapshot as a picture (same layout, VCC colours) — ready before the click so sharing works on phones
let SNAP={sig:'',blob:null,busy:false},LASTAL=[];const LOGO=new Image();LOGO.src='logo.png';
function snapName(){return `VCC Daily Snapshot ${fd(TODAY)}.png`}
// extra dashboard parts that can be added under the snapshot in the picture
const REPX=[['e1k','E1 — key figures'],['e1t','E1 — by discipline'],['e2k','E2 — key figures'],['e2t','E2 — by discipline'],['al','Critical alerts'],['po','PO follow-up'],['dp','Discipline performance'],['o1','E1 summary — building, staircase, external'],['o2','E2 SUMMARY']];
let REPSEL=(()=>{try{return JSON.parse(localStorage.getItem('vcc-repx')||'[]')}catch(e){return []}})();
function repBlocks(sel){const B=[],R1=e1Rows(),T1=sumRows(R1),R2=e2Rows(),T2=sumRows(R2),k=calc(),sc=scopedMe();
 // the same columns as the management table on the dashboard
 const tb=(r,T,cols)=>{const e2=cols==='e2',line=x=>[gName(x.g)||'Total',x.tot,x.sub,x.ab,x.ur,x.C].concat(e2?[]:[x.D]).concat([x.rem,pct(x.sub,x.tot),pct(x.rem,x.tot),pct(x.ab,x.sub),pct(x.ur,x.sub),pct(x.C,x.sub),pct(x.C,x.tot)]);
  return {head:['Discipline','Total','Submitted','A/B','UR',e2?'C/D':'C'].concat(e2?[]:['D']).concat(['Remaining','Submitted %','Remaining %','A/B % of sub.','UR % of sub.',(e2?'C/D':'C')+' % of sub.',(e2?'C/D':'C')+' % of total']),rows:r.map(line).concat([line({...T,g:''})]),fs:19}};
 if(sel.includes('e1k'))B.push({type:'kpi',title:'Shop drawings — E1',items:[['Total required',T1.tot,'Building','#8a7c7a'],['Submitted',T1.sub,pct(T1.sub,T1.tot)+' of total','#702020'],['Approved (A/B)',T1.ab,pct(T1.ab,T1.sub)+' of submitted','#1b7f4b'],['Under review',T1.ur,pct(T1.ur,T1.sub)+' of submitted','#3d6fb6'],['Rejected (C)',T1.C,pct(T1.C,T1.sub)+' of submitted','#b3261e'],['Remaining',T1.rem,pct(T1.rem,T1.tot)+' of total','#8a7c7a']]});
 if(sel.includes('e1t'))B.push({type:'table',title:'Shop drawings — E1 by discipline',...tb(R1,T1,'e1')});
 if(sel.includes('e2k'))B.push({type:'kpi',title:'Material submittals — E2 (unique items)',items:[['Total',T2.tot,'items','#8a7c7a'],['Submitted',T2.sub,pct(T2.sub,T2.tot)+' of total','#702020'],['Approved (A/B)',T2.ab,pct(T2.ab,T2.sub)+' of submitted','#1b7f4b'],['Under review',T2.ur,pct(T2.ur,T2.sub)+' of submitted','#3d6fb6'],['C / D',T2.C,pct(T2.C,T2.sub)+' of submitted','#b3261e'],['Not submitted',T2.rem,pct(T2.rem,T2.tot)+' of total','#8a7c7a']]});
 if(sel.includes('e2t'))B.push({type:'table',title:'Material submittals — E2 by discipline',...tb(R2,T2,'e2')});
 if(sel.includes('al'))B.push({type:'list',title:'Critical alerts',items:LASTAL.slice(0,12).map(a=>[nf(a[0]),a[1]+(a[2]?' — '+a[2]:''),a[4]])});
 if(sel.includes('po')){const nx=k.noPO.filter(x=>x.pop).sort((a,b)=>a.pop.localeCompare(b.pop)).slice(0,5),O=OFFD('e2');
  B.push({type:'kpi',title:'PO follow-up',items:[['No PO number',k.noPO.length,'approved materials','#b3261e'],['Has PO number',k.appr.length-k.noPO.length,'approved materials','#1b7f4b']].concat(O&&O.po&&O.po.TOTAL&&!sc?[['PO issued (workbook)',O.po.TOTAL[1]+' / '+O.po.TOTAL[0],'as of '+fd(O.asOf),'#702020']]:[])});
  if(nx.length)B.push({type:'table',title:'Next planned POs',head:['Planned PO','Material','Discipline','Vendor'],rows:nx.map(x=>[fd(x.pop),x.t,gName(x.g),x.v||'—'])})}
 if(sel.includes('dp')){const rows=VD().map(g=>{const a=E1.filter(x=>x.g===g),ca=count(a,e1s),b=items().filter(x=>(x.idg||x.g)===g&&x.w!=='Staircase'),cb=count(b,iSt),tk=COL.tasks.filter(x=>x.g===g&&x.st<5),lt=tk.filter(x=>x.due&&x.due<TODAY).length;
   return [gName(g),first(pName(ownerOf(g)))||'—',(a.length-(ca.NS||0))+' / '+a.length,(b.length-(cb.NS||0))+' / '+b.length,(ca.C||0)+(ca.D||0)+(cb.CD||0),(ca.UR||0)+(cb.UR||0),tk.length,lt]});
  B.push({type:'table',title:'Discipline performance',head:['Discipline','Owner','E1 submitted','E2 submitted','Open C/D','With consultant','Open tasks','Overdue tasks'],rows})}
 {const s1=e1Sum(),s2=e2Sum(),H=['Discipline','Overall','Planned','Actual','A','B','C','UR','%'],L=(o,lab)=>Object.keys(o).map(k=>[lab?lab(k):k,...o[k],pct(o[k][2],o[k][0])]),dl=k=>k==='Civil'?'Structural':k==='Total'?'Total':gName(k);
 if(sel.includes('o1')){B.push({type:'table',title:'E1 summary — Civil Defense Building ('+fd(ROWD.e1)+')',head:H,rows:L(s1.b,dl)});B.push({type:'table',title:'E1 summary — Staircase T11',head:H,rows:L(s1.st,dl)});B.push({type:'table',title:'E1 summary — External works',head:H,rows:L(s1.ex)})}
 if(sel.includes('o2')){const R=s2.rows;B.push({type:'table',title:'E2 SUMMARY ('+fd(ROWD.e2)+')',head:['Discipline','Total','Long lead','Short lead','Planned','Submitted','UR','A/B','C/D','Not submitted','%'],rows:Object.keys(R).map(k=>[k,...R[k],pct(R[k][4],R[k][0])]),fs:20});
  B.push({type:'kpi',title:'E2 — lead time and POs',items:[['Long lead submitted',s2.ll[0]+' / '+s2.ll[1],'','#702020'],['Short lead submitted',s2.sl[0]+' / '+s2.sl[1],'','#3d6fb6'],['PO issued',s2.po[0]+' / '+s2.po[1],s2.nolead.length?s2.nolead.length+' items without long/short lead':'','#b3261e']]})}}
 return B}
function snapSig(sel){return JSON.stringify(snapData().sec)+TODAY+E1.length+'|'+sel.join(',')+'|'+(sel.length?JSON.stringify(repBlocks(sel)):'')}
async function snapBlob(sel){sel=sel||[];const d=snapData(),sig=snapSig(sel);if(SNAP.sig===sig&&SNAP.blob)return SNAP.blob;
 if(!LOGO.complete)await new Promise(r=>{LOGO.onload=LOGO.onerror=r;setTimeout(r,1500)});
 const S=2,W=1600,PAD=40,GAP=18,COLW=(W-PAD*2-GAP*4)/5,F='"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif',C={A:'#1b7f4b',UR:'#3d6fb6',D:'#b3261e',SUB:'#702020'};
 const cv=document.createElement('canvas'),x=cv.getContext('2d');
 const wrap=(s,w,font)=>{x.font=font;const out=[];let line='';String(s).split(' ').forEach(wd=>{const tst=line?line+' '+wd:wd;if(x.measureText(tst).width>w&&line){out.push(line);line=wd}else line=tst});if(line)out.push(line);return out.length?out:['']};
 const LF='500 22px '+F,LH=30,TOP=190;
 const cols=d.sec.map(([h,c,it])=>{const r=it.filter(v=>v[0]>0);return {h,c,rows:r.map(v=>({n:nf(v[0]),l:wrap(v[1],COLW-110,LF)}))}});
 const colMax=Math.max(...cols.map(c=>66+(c.rows.length?c.rows.reduce((a,r)=>a+r.l.length*LH+14,0):40)+20));
 // layout of the added parts
 const BL=repBlocks(sel).map(b=>{if(b.type==='kpi'){b.h=64+150;return b}
  if(b.type==='list'){b.lines=b.items.map(it=>wrap(it[1],W-PAD*2-130,LF));b.h=64+b.lines.reduce((a,l)=>a+l.length*LH+18,0)+20;return b}
  const n=b.head.length,iw=W-PAD*2-40;b.num=b.head.map((h,ci)=>ci>0&&b.rows.every(r=>/^[\d.,/ %—-]*$/.test(String(r[ci]))));x.font='600 20px '+F;const fs=b.fs||21,hf=Math.min(20,fs);b.fz=fs;b.hf=hf;x.font='600 '+hf+'px '+F;const want=b.head.map((h,ci)=>Math.max(Math.min(x.measureText(h).width,ci?150:9999),...b.rows.map(r=>{x.font=(ci?'700 ':'500 ')+fs+'px '+F;return x.measureText(String(r[ci])).width}))+24);
  let sum=want.reduce((a,v)=>a+v,0);b.cw=want.map(v=>v/sum*iw);if(sum<iw){const extra=iw-sum;b.cw=want.slice();b.cw[0]+=extra}
  b.cells=b.rows.map(r=>r.map((v,ci)=>wrap(v,b.cw[ci]-20,(ci?'700 ':'500 ')+fs+'px '+F)));b.hc=b.head.map((h,ci)=>wrap(h,b.cw[ci]-20,'600 '+hf+'px '+F));b.hh=Math.max(...b.hc.map(c=>c.length))*24+20;b.rh=b.cells.map(r=>Math.max(...r.map(c=>c.length))*28+16);b.h=64+b.hh+b.rh.reduce((a,v)=>a+v,0)+24;return b});
 const extraH=BL.reduce((a,b)=>a+b.h+24,0);
 const H=TOP+colMax+(BL.length?40+extraH:0)+120;
 cv.width=W*S;cv.height=H*S;x.scale(S,S);x.textBaseline='alphabetic';
 x.fillStyle='#f6f3f0';x.fillRect(0,0,W,H);
 x.fillStyle='#702020';x.fillRect(0,0,W,140);x.fillStyle='#F89808';x.fillRect(0,140,W,8);
 if(LOGO.naturalWidth){x.fillStyle='#fff';x.beginPath();x.roundRect(PAD,26,88,88,14);x.fill();const r=Math.min(72/LOGO.naturalWidth,72/LOGO.naturalHeight);x.drawImage(LOGO,PAD+44-LOGO.naturalWidth*r/2,70-LOGO.naturalHeight*r/2,LOGO.naturalWidth*r,LOGO.naturalHeight*r)}
 x.fillStyle='#fff';x.font='700 40px '+F;x.fillText('Daily management snapshot',PAD+112,72);
 x.font='500 24px '+F;x.fillStyle='#f3d9cf';x.fillText('Civil Defense Building · Technical Office',PAD+112,108);
 x.textAlign='right';x.fillStyle='#fff';x.font='700 40px '+F;x.fillText(fd(TODAY),W-PAD,72);x.font='500 22px '+F;x.fillStyle='#f3d9cf';x.fillText(new Date(TODAY).toLocaleDateString('en-GB',{weekday:'long'}),W-PAD,108);x.textAlign='left';
 cols.forEach((c,i)=>{const cx=PAD+i*(COLW+GAP),cy=TOP;x.fillStyle='#fff';x.beginPath();x.roundRect(cx,cy,COLW,colMax,16);x.fill();x.fillStyle=C[c.c]||'#702020';x.fillRect(cx,cy,COLW,6);
  x.font='700 25px '+F;x.fillStyle=C[c.c]||'#702020';x.fillText(c.h,cx+20,cy+46);let y=cy+86;
  if(!c.rows.length){x.font='500 22px '+F;x.fillStyle='#8a7c7a';x.fillText('None',cx+20,y);return}
  c.rows.forEach((r,j)=>{x.font=LF;x.fillStyle='#2a1f1f';r.l.forEach((ln,k)=>x.fillText(ln,cx+20,y+k*LH));x.font='800 28px '+F;x.textAlign='right';x.fillText(r.n,cx+COLW-20,y+2);x.textAlign='left';y+=r.l.length*LH+14;
   if(j<c.rows.length-1){x.fillStyle='#efe5e0';x.fillRect(cx+20,y-24,COLW-40,1.5)}})});
 let y=TOP+colMax+40;
 BL.forEach(b=>{x.fillStyle='#fff';x.beginPath();x.roundRect(PAD,y,W-PAD*2,b.h,16);x.fill();x.fillStyle='#702020';x.fillRect(PAD,y,6,b.h);
  x.font='700 26px '+F;x.fillStyle='#702020';x.fillText(b.title,PAD+24,y+44);let yy=y+64;
  if(b.type==='kpi'){const n=b.items.length,gw=(W-PAD*2-48-(n-1)*14)/n;b.items.forEach((it,i)=>{const kx=PAD+24+i*(gw+14);x.fillStyle='#f8ece6';x.beginPath();x.roundRect(kx,yy+6,gw,128,12);x.fill();x.fillStyle=it[3];x.fillRect(kx+16,yy+28,12,12);
    x.font='600 19px '+F;x.fillStyle='#6e6160';x.fillText(it[0],kx+36,yy+40);x.font='800 42px '+F;x.fillStyle='#2a1f1f';x.fillText(typeof it[1]==='number'?nf(it[1]):it[1],kx+16,yy+92);x.font='500 18px '+F;x.fillStyle='#6e6160';x.fillText(it[2],kx+16,yy+120)})}
  else if(b.type==='list'){b.items.forEach((it,i)=>{const l=b.lines[i];x.fillStyle=it[2]?'#fbe3e1':'#f8ece6';x.beginPath();x.roundRect(PAD+24,yy+2,82,38,9);x.fill();x.font='800 23px '+F;x.fillStyle=it[2]?'#b3261e':'#2a1f1f';x.textAlign='center';x.fillText(it[0],PAD+65,yy+29);x.textAlign='left';
    x.font=LF;x.fillStyle='#2a1f1f';l.forEach((ln,k)=>x.fillText(ln,PAD+124,yy+28+k*LH));yy+=l.length*LH+18})}
  else{let cx=PAD+20;x.fillStyle='#702020';x.beginPath();x.roundRect(PAD+20,yy,W-PAD*2-40,b.hh,8);x.fill();x.font='600 '+b.hf+'px '+F;x.fillStyle='#fff';b.hc.forEach((h,ci)=>{const R=b.num[ci];x.textAlign=R?'right':'left';h.forEach((ln,k)=>x.fillText(ln,R?cx+b.cw[ci]-10:cx+10,yy+30+k*24));cx+=b.cw[ci]});x.textAlign='left';yy+=b.hh;
   b.cells.forEach((r,ri)=>{const last=ri===b.cells.length-1&&/^(total|subtotal)/i.test(String(b.rows[ri][0]));if(last||ri%2){x.fillStyle=last?'#f3e1d9':'#faf5f2';x.fillRect(PAD+20,yy,W-PAD*2-40,b.rh[ri])}let cx2=PAD+20;
    r.forEach((c,ci)=>{const R=b.num[ci];x.font=(R||last?'700 ':'500 ')+b.fz+'px '+F;x.fillStyle='#2a1f1f';x.textAlign=R?'right':'left';c.forEach((ln,k)=>x.fillText(ln,R?cx2+b.cw[ci]-10:cx2+10,yy+30+k*28));cx2+=b.cw[ci]});x.textAlign='left';yy+=b.rh[ri]})}
  y+=b.h+24});
 const fy=H-64;x.font='600 24px '+F;x.fillStyle='#2a1f1f';x.fillText(`Shop drawings submitted: ${nf(d.k.sub1)} of ${nf(E1.length)} (${pct(d.k.sub1,E1.length)})`,PAD,fy);
 x.textAlign='right';x.font='500 20px '+F;x.fillStyle='#8a7c7a';x.fillText('Vision Construction · Technical Office Control Center · '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),W-PAD,fy);x.textAlign='left';
 const blob=await new Promise(r=>cv.toBlob(r,'image/png'));SNAP={sig,blob,busy:false};return blob}
function prepSnap(){if(SNAP.busy||!$('#shareSnap'))return;SNAP.busy=true;snapBlob(REPSEL).catch(()=>{}).finally(()=>{SNAP.busy=false})}
// the share / save buttons first ask which dashboard parts to add to the picture
function repDlg(mode){const avail=REPX;
 $('#dlgBody').innerHTML=`<h3 style="margin-top:0">${mode==='share'?'Share the report':'Save the report'}</h3><p class="cnt" style="margin:0 0 10px">The daily snapshot is always in the picture. Tick anything from the dashboard you want to add under it.</p>
 <form id="repf" data-mode="${mode}"><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:6px">${avail.map(([k,l])=>`<label style="display:flex;gap:8px;align-items:center;font-size:14px;border:1px solid var(--line);border-radius:10px;padding:9px 10px;background:var(--card)"><input type="checkbox" name="x" value="${k}" ${REPSEL.includes(k)?'checked':''} style="width:18px;height:18px;flex:none">${esc(l)}</label>`).join('')}</div>
 <div class="act" style="margin-top:12px"><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-repall="1">Select all</button><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-repnone="1">Snapshot only</button></div>
 <div class="act" style="margin-top:14px;gap:10px"><button type="submit" class="btn r" name="go" value="share">⤴ Share</button><button type="submit" class="btn" name="go" value="save">⬇ Save image</button><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink);height:44px" data-dlgclose="1">Cancel</button></div><p class="cnt" id="repmsg" aria-live="polite"></p></form>`;
 const dd=$('#dlg');if(!dd.open){try{dd.showModal()}catch(e){dd.setAttribute('open','')}}setTimeout(()=>repPrep(),50)}
function repSel(){return [...document.querySelectorAll('#repf [name=x]:checked')].map(i=>i.value)}
function repPrep(){const sel=repSel();REPSEL=sel;try{localStorage.setItem('vcc-repx',JSON.stringify(sel))}catch(e){}if(SNAP.busy)return;SNAP.busy=true;snapBlob(sel).catch(()=>{}).finally(()=>{SNAP.busy=false})}
async function saveSnap(sel,msgEl){const msg=msgEl||$('#copyMsg');try{const b=await snapBlob(sel||REPSEL),d=await window.claude?.use('downloads');if(d)await d.save({filename:snapName(),data:b});if(msg)msg.textContent='Saved ✓'}catch(e){if(msg)msg.textContent='Could not make the image.'}}
async function shareSnap(sel,msgEl){sel=sel||REPSEL;const msg=msgEl||$('#copyMsg'),say=s=>{if(msg)msg.textContent=s};
 const go=b=>{const f=new File([b],snapName(),{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:'Daily management snapshot '+fd(TODAY)}).then(()=>{say('Shared ✓')}).catch(e=>{if(e&&e.name!=='AbortError'){say('Sharing did not open here — the image was saved instead.');saveSnap(sel,msg)}})}else{say('This browser cannot share pictures directly — the image was saved, send it from your files.');saveSnap(sel,msg)}};
 if(SNAP.blob&&SNAP.sig===snapSig(sel)){go(SNAP.blob);return}
 say('Preparing the image…');try{go(await snapBlob(sel))}catch(e){say('Could not make the image.')}}

// official summary sheets: E1 "Shop Drawings Status", E2 "E2 SUMMARY" — copied as they are at each upload
function parseSum(wb,kind,file){const S=v=>v==null?'':String(v).trim(),N=v=>+v||0,D=v=>v instanceof Date?dstr(v):null;
 const rows=n=>XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:null});
 if(kind==='e1'){if(!wb.Sheets['Shop Drawings Status'])return null;const R=rows('Shop Drawings Status');let asOf=null;R.slice(0,4).forEach(r=>(r||[]).forEach(c=>{if(c instanceof Date)asOf=D(c)}));
  const blk=re=>{const i=R.findIndex(r=>r&&re.test(S(r[0])));if(i<0)return null;const o={};for(let j=i+1;j<R.length&&j<i+16;j++){const r=R[j];if(!r)continue;const a=S(r[0]);if(!a||/^(Shop Drawings|Package)$/i.test(a))continue;if(/^Overall/i.test(a))break;o[a]=[1,2,3,4,5,6,7].map(x=>N(r[x]));if(a==='Total')break}return o};
  return {asOf:asOf||TODAY,b:blk(/^CIVIL DEFEN/i),st:blk(/^STAIRCASE/i),ex:blk(/^External/i),ov:blk(/^OVERALL PROJECT/i),file:String(file||'').slice(0,80)}}
 const nm=wb.Sheets['E2 SUMMARY']?'E2 SUMMARY':wb.Sheets['Summary']?'Summary':null;if(!nm)return null;
 const R=rows(nm),rw={},po={};let ll=null,sl=null,sec='',llD={},slD={};
 R.forEach(r=>{if(!r)return;const a=S(r[0]),b=S(r[1]),v=j=>j.map(x=>N(r[x])),C9=[2,3,4,5,6,7,8,9,10];
  if(/^LONG LEAD/i.test(a)){sec='LL';return}if(/^SHORT LEAD/i.test(a)){sec='SL';return}if(/^PO SUMMARY/i.test(a)){sec='PO';return}
  if(sec===''){if(a==='Building'&&b)rw[b]=v(C9);else if(/^Staircase/i.test(a)&&b)rw['Staircase '+b]=v(C9);else if(/^Subtotal/i.test(a)&&/Build/i.test(a))rw.Building=v(C9);else if(/^Subtotal/i.test(a)&&/Stair/i.test(a))rw.Staircase=v(C9);else if(a==='TOTAL')rw.TOTAL=v(C9)}
  else if(sec==='PO'){const x=v([2,6,7]);if(a==='Building'&&b)po[b]=x;else if(/^Subtotal/i.test(a)&&/Stair/i.test(a))po.Staircase=x;else if(a==='TOTAL')po.TOTAL=x}
  else if(a&&a!=='Discipline'&&!/^%/.test(a)){const x=v([1,2,3,4,5,6,7]);if(a==='TOTAL'){if(sec==='LL')ll=x;else sl=x}else(sec==='LL'?llD:slD)[a]=x}});
 return {asOf:TODAY,rows:rw,ll,sl,llD,slD,po,file:String(file||'').slice(0,80)}}
const OFFD=k=>COL.settings.find(s=>s.id==='sum_'+k);
// the official figures are used while nobody has edited that log in the app since it was uploaded (and never for a filtered view)
const offOk=k=>false; // the dashboard always counts the log rows; the workbook SUMMARY sheet is only shown for comparison
let TSMAX={e1:0,e2:0};
const iSt=x=>x.is||(isApp(x.st)?'AB':(x.st==='C'||x.st==='D')?'CD':x.st==='UR'?'UR':'NS');
// unique items as the E2 SUMMARY counts them: one row per item, with a long or short lead time
const items=()=>E2.some(x=>x.u!==undefined)?E2.filter(x=>x.u===1&&x.il!==''):E2;
const iLead=x=>x.il!==undefined?x.il:(x.lead||'');

function e1Rows(){if(offOk('e1'))return DISC.map(g=>{const r=OFFD('e1').b[g]||[0,0,0,0,0,0,0];return {g,tot:r[0],sub:r[2],ab:r[3]+r[4],ur:r[6],C:r[5],D:0,rem:r[0]-r[2]}});
 return VD().map(g=>{const a=E1.filter(x=>x.g===g),c=count(a,e1s);const ab=(c.A||0)+(c.B||0),ur=(c.UR||0)+(c.S||0),C=c.C||0,sub=a.length-(c.NS||0),D=sub-ab-ur-C;return {g,tot:a.length,sub,ab,ur,C,D,rem:a.length-sub}}).filter(r=>r.tot)}
function e2Rows(){if(offOk('e2')){const R=OFFD('e2').rows;return DISC.concat(['Elevators','Staircase']).map(g=>{const r=R[g];return r&&r[0]?{g,tot:r[0],sub:r[4],ab:r[6],ur:r[5],C:r[7],D:0,rem:r[8]}:null}).filter(Boolean)}
 const IT=items(),grp=x=>x.w==='Staircase'?'Staircase':(x.idg||x.g);
 return DISC.concat(['Elevators','Staircase','Utilities']).filter(g=>g==='Staircase'||g==='Elevators'||g==='Utilities'||inScope(g)).map(g=>{const a=IT.filter(x=>grp(x)===g&&(g!=='Staircase'||inScope(x.idg||x.g))),c=count(a,iSt);const sub=a.length-(c.NS||0);return {g,tot:a.length,sub,ab:c.AB||0,ur:c.UR||0,C:c.CD||0,D:0,rem:c.NS||0}}).filter(r=>r.tot)}
// ---------- log summaries, counted live from the logs in the same layout as the workbook summary sheets
const dcode=x=>{const m=String(x.no||'').match(/-SPD-([A-Z]+)-/);return m?m[1]:''};
const DCM={ST:'Civil',AR:'Architectural',ME:'Mechanical',MECH:'Mechanical',EL:'Electrical',IT:'ICT',ICT:'ICT'};
const EXM={UT:'UTILITIES',GE:'UTILITIES',ST:'CIVIL',CI:'CIVIL',EL:'ELECTRICAL',LS:'LANDSCAPE',LA:'LANDSCAPE',ME:'MEP',MP:'MEP'};
const E1STD=['A','B','C','UR','S','NS'];
function e1Sum(){const line=a=>{const c=count(a,e1s);const sub=a.length-(c.NS||0),ab=(c.A||0)+(c.B||0)+(c.C||0)+(c.UR||0)+(c.S||0);return [a.length,a.filter(x=>x.ps&&x.ps<=TODAY).length,sub,c.A||0,c.B||0,c.C||0,(c.UR||0)+(c.S||0),sub-ab]};
 const tot=o=>{const v=[0,0,0,0,0,0,0,0];Object.values(o).forEach(r=>r.forEach((n,i)=>v[i]+=n));o.Total=v;return o};
 const b={},st={},ex={};DISC.forEach(g=>b[g]=line(E1.filter(x=>x.g===g)));
 const S=E1.filter(x=>x.g==='Staircase');DISC.forEach(g=>st[g]=line(S.filter(x=>(DCM[dcode(x)]||'Civil')===g)));
 const X=E1.filter(x=>x.g==='External');['UTILITIES','CIVIL','ELECTRICAL','LANDSCAPE','MEP'].forEach(g=>ex[g]=line(X.filter(x=>(EXM[dcode(x)]||'UTILITIES')===g)));
 return {b:tot(b),st:tot(st),ex:tot(ex)}}
function e2Sum(){const IT=items(),grp=x=>x.w==='Staircase'?'Staircase T11':(x.idg||x.g),keys=['Civil','Architectural','Mechanical','Electrical','ICT','Elevators','Staircase T11'],o={};
 const line=a=>{const c=count(a,iSt),sub=a.length-(c.NS||0);return [a.length,a.filter(x=>iLead(x)==='long').length,a.filter(x=>iLead(x)==='short').length,a.filter(x=>x.msp&&x.msp<=TODAY).length,sub,c.UR||0,c.AB||0,c.CD||0,c.NS||0]};
 keys.forEach(k=>{const a=IT.filter(x=>grp(x)===k);if(a.length||DISC.includes(k))o[k]=line(a)});o.Total=line(IT);
 const lead=w=>{const a=IT.filter(x=>iLead(x)===w);return [a.filter(x=>iSt(x)!=='NS').length,a.length]};
 // PO: every unique item counts, also those with no long/short lead in the log (listed under the card as a problem)
 const ALL=E2.some(x=>x.u!==undefined)?E2.filter(x=>x.u===1):E2,nolead=ALL.filter(x=>x.u!==undefined&&x.il==='');
 // a material counts as PO issued if any of its vendor rows (same sheet + description) has a PO date
 const pk=x=>x.g+'|'+x.t.toLowerCase().replace(/\s+/g,' '),POK=new Set(E2.filter(x=>x.poa).map(pk));
 return {rows:o,ll:lead('long'),sl:lead('short'),po:[ALL.filter(x=>x.poa||POK.has(pk(x))).length,ALL.length],nolead}}
function offCard(){const s1=e1Sum(),s2=e2Sum(),th=a=>'<tr>'+a.map(x=>`<th>${x}</th>`).join('')+'</tr>';
 const td=(a,c)=>`<tr class="${c||''}">`+a.map((x,i)=>`<td class="${i?'n':''}">${typeof x==='number'?nf(x):esc(x)}</td>`).join('')+'</tr>';
 const lab=k=>k==='Civil'?'Structural':k==='Total'?'Total':gName(k);
 const sec=(title,o,first)=>{const oth=Object.values(o).some(r=>(r[7]||0)>0);return `<p class="cnt" style="font-weight:600;color:var(--ink);margin-top:12px">${title}</p><div class="scroll"><table class="t mg" style="min-width:640px"><thead>${th([first||'Discipline','Overall','Planned','Actual','A','B','C','UR'].concat(oth?['D / other']:[]).concat(['%']))}</thead><tbody>${Object.keys(o).map(k=>td([first?k==='Total'?'Total':k:lab(k),...o[k].slice(0,7),...(oth?[o[k][7]||0]:[]),pct(o[k][2],o[k][0])],k==='Total'?'tot':'')).join('')}</tbody></table></div>`};
 const R=s2.rows,O1=OFFD('e1'),O2=OFFD('e2'),sc=scopedMe();
 // compare the live counts with the workbook's own SUMMARY sheet, and name the rows behind every difference
 const okey=(O,k,alt)=>{if(!O)return null;const c=[k,alt].filter(Boolean).map(x=>String(x).toLowerCase());const f=Object.keys(O).find(x=>c.includes(x.toLowerCase()));return f?O[f]:null};
 const lnk1=x=>`<a href="#" data-e1="${x._i}">${esc(x.no||x.t)}</a>`,lnk2=x=>`<a href="#" data-e2="${x._i}">${esc(x.no||x.t)}</a>`;
 const recBox=(title,L,O,keys,labF,cols,rowsOf,lnk,extra,asOf)=>{if(sc||!O)return '';const out=[];
  keys.forEach(k=>{const l=L[k],o=okey(O,k,labF(k));if(!l||!o)return;const diff=cols.filter(c=>(l[c.i]||0)!==(o[c.i]||0));const ex=extra?extra(k):[];if(!diff.length&&!ex.length)return;const a=rowsOf(k);
   const lines=diff.map(c=>{const d=(l[c.i]||0)-(o[c.i]||0),its=c.f?a.filter(c.f):[];return `<b>${c.l}</b>: log ${l[c.i]||0}, SUMMARY ${o[c.i]||0} (${d>0?'+':''}${d})${its.length&&its.length<=25?`. In the log: ${its.map(x=>lnk(x)+(c.code?' = “'+esc(c.code(x))+'”':'')).join(', ')}`:its.length?` · ${its.length} rows in the log`:''}`}).concat(ex);
   out.push(`<li><b>${esc(labF(k))}</b><ul style="margin:4px 0 8px">${lines.map(x=>`<li>${x}</li>`).join('')}</ul></li>`)});
  return out.length?`<div class="msg" style="margin-top:12px;text-align:start"><b>${title}: the log rows and the workbook's SUMMARY sheet${asOf?' ('+fd(asOf)+')':''} do not match.</b> The table counts the log rows; these rows make the difference:<ul style="margin:6px 0 0">${out.join('')}</ul><span class="cnt">If the SUMMARY sheet is right, one of these rows has a wrong code, discipline or lead type in the log. If the log is right, the SUMMARY sheet's formulas miss these rows.</span></div>`
   :`<p class="cnt" style="margin:8px 0 0;color:var(--A)">✓ ${title}: matches the workbook's SUMMARY sheet${asOf?' ('+fd(asOf)+')':''}.</p>`};
 const E1C=[{i:0,l:'Overall'},{i:2,l:'Actual (submitted)',f:x=>e1s(x)!=='NS'&&!E1STD.includes(e1s(x)),code:x=>e1s(x)},{i:3,l:'A',f:x=>e1s(x)==='A'},{i:4,l:'B',f:x=>e1s(x)==='B'},{i:5,l:'C',f:x=>e1s(x)==='C'},{i:6,l:'UR',f:x=>['UR','S'].includes(e1s(x))}];
 const e1x=rows=>k=>{const ch=chgBehind().filter(c=>c.kind==='e1'&&rows(k).some(x=>(x.no||x.t)===c.item));return ch.length?[`<b>Approved in the app, not in Excel yet</b>: ${ch.map(c=>esc(c.item)).join(', ')}`]:[]};
 const rB=k=>E1.filter(x=>x.g===k),rS=k=>E1.filter(x=>x.g==='Staircase'&&(DCM[dcode(x)]||'Civil')===k),rX=k=>E1.filter(x=>x.g==='External'&&(EXM[dcode(x)]||'UTILITIES')===k);
 const exLab=k=>k.charAt(0)+k.slice(1).toLowerCase();
 const recB=O1?recBox('Civil Defense Building',s1.b,O1.b,DISC,lab,E1C,rB,lnk1,e1x(rB),O1.asOf):'';
 const recS=O1?recBox('Staircase T11',s1.st,O1.st,DISC,lab,E1C,rS,lnk1,e1x(rS),O1.asOf):'';
 const recX=O1?recBox('External works',s1.ex,O1.ex,Object.keys(s1.ex).filter(k=>k!=='Total'),exLab,E1C,rX,lnk1,e1x(rX),O1.asOf):'';
 const IT2=items(),g2=x=>x.w==='Staircase'?'Staircase T11':(x.idg||x.g);
 const E2C=[{i:0,l:'Total'},{i:1,l:'Long lead',f:x=>iLead(x)==='long'},{i:2,l:'Short lead',f:x=>iLead(x)==='short'},{i:4,l:'Submitted'},{i:5,l:'UR',f:x=>iSt(x)==='UR'},{i:6,l:'A/B',f:x=>iSt(x)==='AB'},{i:7,l:'C/D',f:x=>iSt(x)==='CD'},{i:8,l:'Not submitted',f:x=>iSt(x)==='NS'}];
 const O2R=O2&&O2.rows?{...O2.rows,'Staircase T11':O2.rows.Staircase,Total:O2.rows.TOTAL}:null;
 const recE2=O2R?recBox('E2',R,O2R,Object.keys(R).filter(k=>k!=='Total'),k=>k,E2C,k=>IT2.filter(x=>g2(x)===k),lnk2,k=>{const out=[],ch=chgBehind().filter(c=>c.kind==='e2'&&IT2.some(x=>g2(x)===k&&(x.no||x.t)===c.item));if(ch.length)out.push(`<b>Approved in the app, not in Excel yet</b>: ${ch.map(c=>esc(c.item)).join(', ')}`);const nl=E2.filter(x=>x.u===1&&x.il===''&&g2(x)===k);if(nl.length&&out.length+1&&(R[k]||[])[0]!==(okey(O2R,k)||[])[0])out.push(`<b>Not counted — no Long/Short lead in the log</b>: ${nl.map(lnk2).join(', ')}`);return out},O2.asOf):'';
 return `<section class="sec"><h2>Log summary</h2><p class="lead">The summary sheets of the E1 and E2 workbooks, counted live from the logs. Planned = planned date on or before today.${sc?' Showing your disciplines only.':''}</p>
 <div class="card"><h3>E1 — Shop Drawings Status <span class="pill n">${fd(ROWD.e1)}</span></h3>${sec('Civil Defense Building',s1.b)}${recB}${sec('Staircase T11',s1.st)}${recS}${sec('External works',s1.ex,'Discipline ')}${recX}</div>
 <div class="card" style="margin-top:14px"><h3>E2 SUMMARY <span class="pill n">${fd(ROWD.e2)}</span></h3><div class="scroll"><table class="t mg" style="min-width:760px"><thead>${th(['Discipline','Total','Long lead','Short lead','Planned','Submitted','UR','A/B','C/D','Not submitted','%'])}</thead><tbody>${Object.keys(R).map(k=>td([k,...R[k],pct(R[k][4],R[k][0])],k==='Total'?'tot':'')).join('')}</tbody></table></div>
 ${recE2}<div class="kp" style="margin-top:12px"><div><b class="n">${nf(s2.ll[0])} / ${nf(s2.ll[1])}</b><span>Long lead submitted</span></div><div><b class="n">${nf(s2.sl[0])} / ${nf(s2.sl[1])}</b><span>Short lead submitted</span></div><div class="hot"><b class="n">${nf(s2.po[0])} / ${nf(s2.po[1])}</b><span>PO issued</span></div></div>${s2.nolead.length&&!sc?`<p class="cnt" style="margin:8px 0 0">⚠ ${s2.nolead.length} of these items have no Long/Short lead in the E2 log, so the summary table above does not count them: ${s2.nolead.map(x=>`<a href="#" data-e2="${x._i}">${esc(x.no||x.t)}</a>`).join(', ')}.</p>`:''}</div>
 ${(O1&&O1.b||O2&&O2.rows)&&!sc?`<details style="margin-top:12px"><summary class="cnt" style="cursor:pointer;font-weight:600">Compare with the summary sheets as uploaded${O1?' (E1 '+fd(O1.asOf)+')':''}${O2?' (E2 '+fd(O2.asOf)+')':''}</summary>${O1&&O1.b?`<div class="card" style="margin-top:10px">${sec('Workbook — Civil Defense Building',O1.b)}${O1.st?sec('Workbook — Staircase T11',O1.st):''}${O1.ex?sec('Workbook — External works',O1.ex,'Discipline '):''}</div>`:''}${O2&&O2.rows?`<div class="card" style="margin-top:10px"><p class="cnt" style="font-weight:600;color:var(--ink)">Workbook — E2 SUMMARY</p><div class="scroll"><table class="t mg" style="min-width:760px"><thead>${th(['Discipline','Total','Long lead','Short lead','Planned','Submitted','UR','A/B','C/D','Not submitted','%'])}</thead><tbody>${Object.keys(O2.rows).map(k=>td([k,...O2.rows[k],pct(O2.rows[k][4],O2.rows[k][0])],/^(TOTAL|Building|Staircase)$/.test(k)?'tot':'')).join('')}</tbody></table></div></div>`:''}</details>`:''}
 </section>`}

function vDash(){
 const k=calc(),R1=e1Rows(),T1=sumRows(R1),R2=e2Rows(),T2=sumRows(R2),IT=items(),OE2=OFFD('e2');
 const llsl=offOk('e2')&&OE2.rows.TOTAL?'Long lead '+nf(OE2.rows.TOTAL[1])+' · Short lead '+nf(OE2.rows.TOTAL[2]):'Long lead '+nf(IT.filter(x=>iLead(x)==='long').length)+' · Short lead '+nf(IT.filter(x=>iLead(x)==='short').length);
 const R=runAcx(),LI=lateItems();
 const al=[
  [R.diff.length,'Aconex differences (log ≠ Aconex)',R.date?'Aconex export of '+fd(R.date):'','#e1:DIFF',1],
  [LI.length,'Late against target',Object.entries(count(LI,l=>l.owner)).filter(([p])=>p).map(([p,n])=>first(pName(p))+' '+n).join(' · ')||(COL.people.length?'':'Assign owners in Settings to route these'),'#just',1],
  [k.noPO.length,'Approved materials (A/B) without PO number',k.poLate.length+' of these are past the planned PO date','#po',1],
  [k.over.length,'Drawings past planned submission date','','#e1',1],[k.over2.length,'Materials past planned approval, not approved','','#e2',1],
  [k.lateT.length,'Overdue tasks','','#tasks',1],[COL.actions.filter(a=>a.st!=='closed'&&a.due&&a.due<TODAY).length,'Overdue meeting actions','','#meet',1],
  [k.c1.C||0,'Drawings coded C needing resubmission','','#e1',1],[(k.c2.C||0)+(k.c2.D||0),'Materials coded C/D needing resubmission','','#e2',1],
  [XER?planLate().length:0,'Activities late against the P6 baseline (planning)',XER?'Baseline '+(XER.proj||'')+' · data date '+fd(XER.dataDate):'','#plan',1],
  [myRfiTodo().length,'RFIs waiting for your review','','#rfi',1],[COL.rfi.filter(rfiLate).length,'Open RFIs past their required reply date','','#rfi',1],[COL.rfi.filter(r=>r.st!=='Closed'&&Object.values(r.resp||{}).some(s=>s.s==='impact')).length,'RFIs with a clash reported by another discipline','','#rfi',1],
  [k.missU.length,'Team members without today\'s update',k.missU.map(p=>first(p.n)).join(', '),'#updates',0],
  [k.ll.length,'Long-lead materials not yet submitted','','#e2',0],[k.due.length,'Drawings due within 14 days, not submitted','','#e1',0],
  [(k.c1.UR||0)+(k.c2.UR||0),'Waiting for consultant response','E1 '+(k.c1.UR||0)+' · E2 '+(k.c2.UR||0),'',0]].filter(a=>a[0]>0).sort((a,b)=>b[4]-a[4]);
 LASTAL=al;const nextPO=k.noPO.filter(x=>x.pop).sort((a,b)=>a.pop.localeCompare(b.pop)).slice(0,5);
 return `${scopedMe()?(myDisc()?`<div class="msg">You see your disciplines only: ${esc(myDisc().map(gName).join(', '))}.</div>`:'<div class="msg">No disciplines are set for you yet — ask the manager to set them in Settings.</div>'):''}${syncAlarm()}${syncLine()}${liveBanner()}<div class="hero"><div><h1>Technical Office overview</h1><p>Civil Defense Building · <span class="n">E1 ${fd(ROWD.e1)} · E2 ${fd(ROWD.e2)}</span> · ${esc(SRC)} · Planned dates: ${planSrc()==='xer'?'P6 XER ('+fd(XER.dataDate)+')':'logs'}</p></div><p class="note">Codes are the consultant's replies as recorded by Document Control in the E1/E2 logs.</p></div>
 ${noPeople()}
 ${offCard()}
 <section class="sec">${snapCard()}</section>
 <section class="sec"><h2>Shop drawings — E1</h2><p class="lead">Submitted = A/B + C + UR + D. Remaining = Total − Submitted.${offOk('e1')?' Figures from the official summary sheet ('+fd(OFFD('e1').asOf)+').':' Counted from the live log.'}</p>
 <div class="grid k6">${kpi('e1t','Total required',nf(T1.tot),'Civil Defense Building','NS')}${kpi('e1s','Submitted',nf(T1.sub),pct(T1.sub,T1.tot)+' of total','SUB')}${kpi('e1a','Approved (A/B)',nf(T1.ab),pct(T1.ab,T1.sub)+' of submitted','A')}${kpi('e1u','Under review',nf(T1.ur),pct(T1.ur,T1.sub)+' of submitted','UR')}${kpi('e1c','Rejected (C)',nf(T1.C),pct(T1.C,T1.sub)+' of submitted','C')}${kpi('e1r','Remaining',nf(T1.rem),pct(T1.rem,T1.tot)+' of total','D')}</div>
 <div class="grid two" style="margin-top:14px">${statusCard('Status mix',[['A',T1.ab,'Approved (A/B)'],['UR',T1.ur,'Under review'],['C',T1.C,'Rejected (C)'],['D',T1.D,'Void (D)'],['NS',T1.rem,'Remaining']],T1.tot)}${discCard('Progress by discipline',R1,[['A','Approved (A/B)'],['UR','Under review'],['C','Rejected (C)'],['D','Void (D)'],['NS','Remaining']])}</div>
 <div class="card" style="margin-top:14px"><h3>Shop drawings — Submitted / Approved (A/B) / UR / C / Void (D) / Remaining</h3>${mgmt(R1,T1)}</div></section>
 <section class="sec"><h2>Material submittals — E2</h2><p class="lead">Material items (unique, vendors not double-counted).${offOk('e2')?' Figures from the official E2 SUMMARY ('+fd(OE2.asOf)+').':' Counted from the live log.'}</p>
 <div class="grid k6">${kpi('e2t','Total',nf(T2.tot),llsl,'NS')}${kpi('e2s','Submitted',nf(T2.sub),pct(T2.sub,T2.tot)+' of total','SUB')}${kpi('e2a','Approved (A/B)',nf(T2.ab),pct(T2.ab,T2.sub)+' of submitted','A')}${kpi('e2u','Under review',nf(T2.ur),pct(T2.ur,T2.sub)+' of submitted','UR')}${kpi('e2c','C / D',nf(T2.C),pct(T2.C,T2.sub)+' of submitted','C')}${kpi('e2r','Not submitted',nf(T2.rem),pct(T2.rem,T2.tot)+' of total','D')}</div>
 <div class="grid two" style="margin-top:14px">${statusCard('Status mix',[['A',T2.ab,'Approved (A/B)'],['UR',T2.ur,'Under review'],['C',T2.C,'C / D'],['NS',T2.rem,'Not submitted']],T2.tot)}${discCard('Progress by discipline',R2,[['A','Approved (A/B)'],['UR','Under review'],['C','C / D'],['NS','Not submitted']])}</div></section>
 <section class="sec"><h2>Needs attention</h2><p class="lead">Calculated from the log records — no manual figures.</p>
 ${(()=>{const ur=E1.filter(x=>['UR','S'].includes(e1s(x))).map(x=>days((e1last(x)||[])[1],TODAY)).filter(d=>d!==null&&d>=0);const B=[[0,7],[8,14],[15,30],[31,99999]].map(([a,b])=>ur.filter(d=>d>=a&&d<=b).length),bm=Math.max(1,...B);
  const own=Object.entries(count(LI,l=>l.owner)).filter(([p])=>p).map(([p,n])=>first(pName(p))+' '+n).join(' · ');const jw=COL.just.filter(j=>j.st==='submitted'&&(isMgr()||j.by===myPid())).length;
  return `<div class="grid two" style="margin-bottom:14px"><div class="card"><h3>With the consultant, by age <span class="pill n">${nf(ur.length)}</span></h3><div class="db">${['0–7','8–14','15–30','> 30'].map((l,i)=>`<div><div class="h"><b>${l} days</b><span class="n">${nf(B[i])}</span></div><div class="strip"><i style="width:${B[i]/bm*100}%;background:var(--${i>2?'D':i>1?'C':'UR'})"></i></div></div>`).join('')}</div></div>
  <div class="card"><h3>Control</h3><ul class="al"><li class="${R.diff.length?'hi':''}"><b class="n">${nf(R.diff.length)}</b><p><a href="#e1" data-acxf="DIFF">Aconex differences</a><small>${R.date?'Aconex data '+fd(R.date):'No Aconex export uploaded yet — upload it in Sources & sync'}</small></p></li>
  <li class="${LI.length?'hi':''}"><b class="n">${nf(LI.length)}</b><p><a href="#just">Late against target</a>${own?`<small>${esc(own)}</small>`:''}</p></li>
  <li class="${jw?'hi':''}"><b class="n">${nf(jw)}</b><p><a href="#just">Justifications waiting for you</a></p></li>
  <li class="${chgPending().length?'hi':''}"><b class="n">${nf(chgPending().length)}</b><p><a href="#sync">App changes waiting for your approval</a>${chgBehind().length?`<small>${chgBehind().length} approved, not in the Excel log yet</small>`:''}</p></li>
  <li><b class="n">${nf((R.onlyA||[]).length+(R.nf||[]).length)}</b><p><a href="#e1" data-acxf="NF">Needs your decision (number matching)</a><small>On Aconex but not in the log, or submitted in the log but not found on Aconex</small></p></li></ul></div></div>`})()}
 <div class="grid two"><div class="card"><h3>Critical alerts</h3><ul class="al">${al.map(a=>`<li class="${a[4]?'hi':''}"><b class="n">${nf(a[0])}</b><p>${a[3]?`<a href="${a[3].split(':')[0]}"${a[3].includes(':')?` data-acxf="${a[3].split(':')[1]}"`:''}>${a[1]}</a>`:a[1]}${a[2]?`<small>${esc(a[2])}</small>`:''}</p></li>`).join('')||'<li><p>None</p></li>'}</ul></div>
 <div class="card"><h3>PO follow-up</h3><div class="kp" style="margin-bottom:12px"><div class="hot"><b class="n">${nf(k.noPO.length)}</b><span>No PO number</span></div><div><b class="n">${nf(k.appr.length-k.noPO.length)}</b><span>Has PO number</span></div></div>
 ${OE2&&OE2.po&&OE2.po.TOTAL&&!(scopedMe())?`<p class="note" style="margin-bottom:10px">Workbook PO summary (${fd(OE2.asOf)}): <b class="n">${nf(OE2.po.TOTAL[1])}</b> issued of <b class="n">${nf(OE2.po.TOTAL[0])}</b> · <b class="n">${nf(OE2.po.TOTAL[2])}</b> not issued</p>`:''}
 <p class="cnt" style="font-weight:600;color:var(--ink)">Next planned POs</p><ul class="al">${nextPO.map(x=>`<li><b class="n" style="font-size:12.5px">${fd(x.pop).slice(0,5)}</b><p>${esc(x.t)}<small>${esc(gName(x.g))}${x.v?' · '+esc(x.v):''}</small></p></li>`).join('')||'<li><p>None</p></li>'}</ul><p class="cnt"><a href="#po" style="color:var(--pri);font-weight:600">All POs →</a></p></div></div></section>
 <section class="sec"><h2>Discipline performance</h2><p class="lead">Owner, back-office support, tasks and today's update.</p><div class="dg">${VD().map(g=>dCard(g,k)).join('')}</div></section>`;
}
function mgmt(rows,T){
 const hd=['Discipline','Total','Submitted','Approved A/B','UR','C','D','Remaining','Submitted %','Remaining %','Approved % of sub.','UR % of sub.','C % of sub.','C % of total'];
 const line=r=>[gName(r.g)||'Total',r.tot,r.sub,r.ab,r.ur,r.C,r.D,r.rem,pct(r.sub,r.tot),pct(r.rem,r.tot),pct(r.ab,r.sub),pct(r.ur,r.sub),pct(r.C,r.sub),pct(r.C,r.tot)];
 const tr=(a,c)=>`<tr class="${c||''}">${a.map((v,i)=>`<td class="${i?'n':''}">${typeof v==='number'?nf(v):esc(v)}</td>`).join('')}</tr>`;
 return `<div class="scroll"><table class="t mg"><thead><tr>${hd.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>tr(line(r))).join('')}${tr(line({...T,g:'Total'}),'tot')}</tbody></table></div>${E1.filter(x=>!x.no).length?`<p class="cnt">${E1.filter(x=>!x.no).length} drawings have a broken document number in the log (#VALUE!) — see Sources → Log errors.</p>`:''}`;
}
function dCard(g,k){
 const a=E1.filter(x=>x.g===g),b=items().filter(x=>(x.idg||x.g)===g&&x.w!=='Staircase'),o=ownerOf(g),bo=boOf(g);
 const ca=count(a,e1s),cb=count(b,x=>({AB:'A',CD:'C'})[iSt(x)]||iSt(x)),sa=a.length-(ca.NS||0),sb=b.length-(cb.NS||0);
 const tk=COL.tasks.filter(x=>x.g===g&&x.st<5),lt=tk.filter(x=>x.due&&x.due<TODAY);
 const nx=a.filter(x=>e1s(x)==='NS'&&x.ps&&x.ps>=TODAY).map(x=>x.ps).sort()[0];
 const up=o&&k.updToday.has(o);const r=(l,v,c)=>`<div class="row"><span>${l}</span><span class="n ${c||''}">${v}</span></div>`;
 const cd=(ca.C||0)+(ca.D||0)+(cb.C||0)+(cb.D||0);
 return `<a class="dc" href="#d-${g.toLowerCase()}"><h3>${esc(gName(g))} <span style="float:inline-end;color:var(--pri);font-size:13px">Open →</span></h3><div class="whoP">${o?esc(pName(o)):'No owner assigned'}${bo?' · '+esc(pName(bo)):''}</div>
 ${strip(ca,a.length||1)}${r('E1 submitted',nf(sa)+' / '+nf(a.length))}${strip(cb,b.length||1)}${r('E2 submitted',nf(sb)+' / '+nf(b.length))}
 ${r('Open consultant comments (C/D)',nf(cd),cd?'late':'')}${r('Waiting consultant (UR)',nf((ca.UR||0)+(cb.UR||0)))}${r('Open tasks',nf(tk.length))}${r('Overdue tasks',nf(lt.length),lt.length?'late':'')}${r('Next planned submission',nx?fd(nx):'—')}${o?r("Today's update",up?'Done':'Missing',up?'ok':'no'):''}</a>`;
}
function vDisc(g){
 const a=E1.filter(x=>x.g===g),b=E2.filter(x=>x.g===g),o=ownerOf(g),bo=boOf(g),ca=count(a,e1s);
 const ab=(ca.A||0)+(ca.B||0),sub=a.length-(ca.NS||0);
 const cList=a.filter(x=>['C','D'].includes(e1s(x)));
 const urList=a.filter(x=>e1s(x)==='UR').map(x=>({x,d:days(e1last(x)[1],TODAY)})).sort((p,q)=>(q.d||0)-(p.d||0));
 const nxt=a.filter(x=>e1s(x)==='NS'&&x.ps).sort((p,q)=>p.ps.localeCompare(q.ps)).slice(0,10);
 const e2cd=b.filter(x=>x.st==='C'||x.st==='D'),e2ur=b.filter(x=>x.st==='UR'),ll=b.filter(x=>x.st==='NS'&&x.lead==='long');
 const tk=COL.tasks.filter(x=>x.g===g&&x.st<5).sort((p,q)=>(p.due||'9').localeCompare(q.due||'9'));
 const ups=COL.updates.filter(u=>u.who===o||(bo&&u.who===bo)).sort((p,q)=>(q.ts||0)-(p.ts||0)).slice(0,5);
 const blk=(t,n,body)=>`<div class="card"><h3>${t} <span class="pill n">${nf(n)}</span></h3>${n?`<div class="list flat">${body}</div>`:'<p class="cnt">None</p>'}</div>`;
 return `<div class="hero"><div><p class="cnt" style="margin:0"><a href="#dash" style="color:var(--pri);font-weight:600">← Dashboard</a></p><h1>${esc(gName(g))}</h1><p>${o?esc(pName(o)):'No owner assigned'}${bo?' · Back-office: '+esc(pName(bo)):''}</p>${isMgr()&&o?`<div style="margin-top:8px">${contactBtns(o,gName(g)+' follow-up',`Dear ${first(pName(o))},\n\n${gName(g)} status: ${sub} of ${a.length} drawings submitted, ${(ca.C||0)+(ca.D||0)} coded C/D, ${ca.UR||0} with the consultant.\n\nRegards,\n${(mgrP()||{}).n||''}`)}</div>`:''}</div></div>
 <div class="grid k6">${kpi('d1','Total required',nf(a.length),'E1','NS')}${kpi('d2','Submitted',nf(sub),pct(sub,a.length)+' of total','SUB')}${kpi('d3','Approved (A/B)',nf(ab),pct(ab,sub)+' of submitted','A')}${kpi('d4','Under review',nf(ca.UR||0),pct(ca.UR||0,sub)+' of submitted','UR')}${kpi('d5','C / D',nf((ca.C||0)+(ca.D||0)),'needs resubmission','C')}${kpi('d6','E2 submitted',nf(b.length-b.filter(x=>x.st==='NS').length)+' / '+nf(b.length),'materials','SUB')}</div>
 <div class="grid two" style="margin-top:14px">${blk('Drawings coded C/D — resubmit',cList.length,cList.map(x=>rowE1(x)).join(''))}${blk('With consultant (oldest first)',urList.length,urList.map(({x,d})=>rowE1(x,d)).join(''))}${blk('Next to submit',nxt.length,nxt.map(x=>rowE1(x)).join(''))}${blk('Materials C/D',e2cd.length,e2cd.map(rowE2).join(''))}${blk('Materials with consultant',e2ur.length,e2ur.map(rowE2).join(''))}${blk('Long-lead materials not submitted',ll.length,ll.map(rowE2).join(''))}
 ${blk('Open tasks',tk.length,tk.map(x=>`<div class="it"><span class="tag" style="background:var(--${x.st>=3?'SUB':'NS'});color:${x.st>=3?'#fff':'var(--ink)'}">${x.st+1}/6</span><div><div class="t">${esc(x.title)}</div><div class="m"><span>${STAGES[x.st]}</span><span class="${x.due&&x.due<TODAY?'late':''}">Due <b class="n">${fd(x.due)}</b></span></div></div></div>`).join(''))}
 ${blk('Daily updates',ups.length,ups.map(u=>`<div class="it"><span class="tag" style="background:var(--pri)">${fd(u.date).slice(0,5)}</span><div><div class="t" style="white-space:pre-wrap">${esc(u.done)}</div>${u.iss?`<div class="m late">${esc(u.iss)}</div>`:''}</div></div>`).join(''))}</div>`;
}

// ---------- registers
function filt(kind){
 const u=ui[kind],q=u.q.trim().toLowerCase(),src=kind==='e1'?E1:E2,st=kind==='e1'?e1s:x=>x.st;
 return src.filter(x=>inScope(x.g)&&(u.g==='all'||x.g===u.g)&&(u.s==='all'||(u.s==='LATE'?(kind==='e1'?st(x)==='NS'&&tgtOf(x)&&tgtOf(x)<TODAY:x.st==='NS'&&x.msp&&x.msp<TODAY):u.s==='DIFF'?(acxOf(x)||{}).m==='Differs':u.s==='NF'?(acxOf(x)||{}).m==='Not found':u.s==='NONO'?!x.no:st(x)===u.s))&&(!q||[x.no,x.err,x.t,x.v,x.p6,x.grp,x.sec,x.bl].join(' ').toLowerCase().includes(q)));
}
function acxBox(){const R=runAcx(),u=ui.e1,k=(v,l,n,hot)=>`<button type="button" class="chip ${u.s===v?'on':''}" data-f="s" data-v="${v}" style="height:auto;padding:8px 14px;text-align:start">${hot&&n&&u.s!==v?'<b class="n" style="color:var(--D)">':'<b class="n">'}${nf(n)}</b> ${l}</button>`;
 return `<div class="card" style="margin-bottom:12px"><div class="sh2" style="margin-bottom:6px"><h3 style="margin:0">Aconex sync</h3><span class="cnt" style="margin:0">${R.date?`Last Aconex file <b class="n">${fd(R.date)}</b> · ${esc(R.file)} · ${nf(R.total)} rows`:'No Aconex file uploaded yet'}</span></div>
 ${canEditLog()&&DB?`<form class="f" style="margin:0 0 8px;box-shadow:none;border:0;padding:0" onsubmit="return false"><label class="w">Upload the Aconex export — Documents → Document Register → Export to Excel<input type="file" id="acxfile" accept=".xlsx,.xls,.csv"></label>${ACXMSG?`<div class="w cnt" style="margin:0">${esc(ACXMSG)}</div>`:''}</form>`:''}
 ${R.date?`<div class="chips" style="margin:0;flex-wrap:wrap">${k('DIFF','differ from Aconex (code or revision)',R.diff.length,1)}${k('NF','submitted in the log, not found on Aconex',R.nf.length,1)}<a class="chip" href="#sync" style="height:auto;padding:8px 14px;display:inline-flex;align-items:center;gap:6px;text-decoration:none;color:inherit"><b class="n">${nf(R.onlyA.length)}</b> on Aconex, not in the log →</a><span class="chip" style="height:auto;padding:8px 14px"><b class="n">${nf(R.same)}</b> same</span></div>`:'<p class="cnt" style="margin:0">After the upload, every drawing is compared with Aconex by document number, revision and code.</p>'}</div>`}
function vLog(kind){
 const u=ui[kind],src=(kind==='e1'?E1:E2).filter(x=>inScope(x.g)),gs=[...new Set(src.map(x=>x.g))],ss=['NS','UR','A','B','C','D'],r=filt(kind);
 const chip=(f,v,l)=>`<button type="button" class="chip ${u[f]===v?'on':''}" data-f="${f}" data-v="${v}">${l}</button>`;
 return `${liveBanner(kind)}<section class="sec"><div class="sh2"><h2>${kind==='e1'?'Shop drawings — E1':'Material submittals — E2'}</h2><div class="act" style="margin:0">${canEditLog()&&LIVE[kind]&&DB?`<button type="button" class="btn sm" data-new="${kind}">+ ${kind==='e1'?'New drawing':'New material'}</button>`:''}${exportBtns(kind)}</div></div><p class="lead">${kind==='e1'?'Tap a drawing for its full revision history.':'Tap a material for its submittal, approval, PO and delivery dates.'}${myDisc()&&!isDC()?' Showing your disciplines only.':''}</p>
 ${kind==='e1'&&ACX_ON?acxBox():''}
 <div class="bar"><input type="search" id="q" value="${esc(u.q)}" placeholder="Search number, title, vendor or package…" aria-label="Search"></div>
 <div class="chips">${chip('g','all','All')}${gs.map(g=>chip('g',g,esc(gName(g)))).join('')}</div>
 <div class="chips">${chip('s','all','All')}${ss.map(s=>chip('s',s,s+' · '+STN[s])).join('')}${chip('s','LATE','⚠ Late')}${kind==='e1'?(ACX_ON?chip('s','DIFF','≠ Differs from Aconex')+chip('s','NF','Not found on Aconex'):'')+chip('s','NONO','Missing number'):''}</div>
 <p class="cnt">Showing <span class="n">${nf(Math.min(u.n,r.length))}</span> of <span class="n">${nf(r.length)}</span></p>
 <div class="list">${r.slice(0,u.n).map(x=>kind==='e1'?rowE1(x):rowE2(x)).join('')||'<p class="cnt" style="padding:12px 0">Nothing matches.</p>'}</div>
 ${r.length>u.n?`<button class="more" type="button" id="more">Show more</button>`:''}</section>`;
}
function rowE1(x,wd){const s=e1s(x),l=e1last(x),tg=tgtOf(x),late=s==='NS'&&tg&&tg<TODAY,a=acxOf(x);
 return `<div class="it tap" role="button" tabindex="0" data-e1="${x._i}">${tag(s)}<div><div class="t">${esc(x.t)}</div><code>${x.no?esc(x.no):'<span class="late">Missing document number ('+esc(x.err)+')</span>'}</code><div class="m"><span>${esc(gName(x.g))}</span>${x.grp||x.sec?`<span>${esc(x.grp||x.sec)}</span>`:''}${l?`<span>Rev ${pad(l[0])}</span><span>Submitted <b class="n">${fd(l[1])}</b></span>${l[2]?`<span>Reply <b class="n">${fd(l[2])}</b></span>`:''}`:`<span class="${late?'late':''}">Target <b class="n">${fd(tg)}</b></span>`}${typeof wd==='number'?`<span class="${wd>14?'late':''}">${wd} days waiting</span>`:''}${a&&a.c?`<span class="${a.m==='Differs'?'late':''}">Aconex ${esc(a.c)} R${pad(a.rev)}${a.m==='Differs'?' ≠':''}</span>`:a&&a.m==='Not found'?'<span class="late">Not on Aconex</span>':''}</div></div></div>`}
function rowE2(x){const late=x.st==='NS'&&x.msp&&x.msp<TODAY;
 return `<div class="it tap" role="button" tabindex="0" data-e2="${x._i}">${tag(x.st)}<div><div class="t">${esc(x.t)}${x.ss?' · '+esc(x.ss):''}</div>${x.no?`<code>${esc(x.no)}</code>`:''}<div class="m"><span>${esc(gName(x.g))}</span>${x.v?`<span>Vendor: ${esc(x.v)}</span>`:''}${x.lead?`<span>${x.lead==='long'?'Long lead':'Short lead'}</span>`:''}${x.msa?`<span>Submitted <b class="n">${fd(x.msa)}</b></span>`:`<span class="${late?'late':''}">Planned sub. <b class="n">${fd(x.msp)}</b></span>`}<span>Approval <b class="n">${fd(x.maa||x.map)}</b></span>${isApp(x.st)?`<span class="${x.poa?'ok':'no'}">PO: ${esc(x.poa?fd(x.poa):'—')}</span>`:''}</div></div></div>`}
function detail(kind,i){
 const x=(kind==='e1'?E1:E2)[i];if(!x)return;const r=(l,v)=>v?`<tr><th>${l}</th><td>${esc(v)}</td></tr>`:'';let h;
 if(kind==='e1'){const s=e1s(x),a=acxOf(x),key=e1key(x);
  h=`<h3>${esc(x.t)}</h3><p class="cnt"><code>${esc(x.no||x.err)}</code></p><p>${tag(s)} <b>${STN[s]}</b></p>
  <table class="t">${r('Discipline',gName(x.g)+(x.sub?' · '+x.sub:''))}${r('Group',[x.sec,x.grp].filter(Boolean).join(' / '))}${r('Floor',x.fl)}${r('Owner',pName(ownerOf(x.g)))}${a?r('Aconex',a.c?`${a.c} · Rev ${pad(a.rev)} · ${a.m}`:a.m):''}${r('Target',fd(tgtOf(x)))}${r('Planned submission'+(x.__log?' (XER)':''),fd(x.ps))}${x.__log&&x.__log.ps!==x.ps?r('Planned submission (log)',fd(x.__log.ps)):''}${r('Planned approval'+(x.__log?' (XER)':''),fd(x.pa))}${x.__log&&x.__log.pa!==x.pa?r('Planned approval (log)',fd(x.__log.pa)):''}${r('P6 package',x.p6)}${r('Submittal activity',x.sa)}${r('Approval activity',x.aa)}${r('Cost loading',x.cs||x.ca?nf(Math.round(x.cs+x.ca))+' SAR':'')}${r('Remarks',x.rm)}</table>
  <h3 style="margin-top:16px">Revision history</h3>${x.rv.length?`<table class="t"><thead><tr><th>Rev</th><th>Submitted</th><th>Reply</th><th>Code</th><th>Days</th></tr></thead><tbody>${x.rv.map(v=>`<tr><td class="n">${pad(v[0])}</td><td class="n">${fd(v[1])}</td><td class="n">${fd(v[2])}</td><td>${v[3]?tag(v[3]):tag('UR')}</td><td class="n">${(v[2]?days(v[1],v[2]):days(v[1],TODAY))??'—'}</td></tr>`).join('')}</tbody></table>`:'<p class="cnt">Not submitted yet.</p>'}
  ${isMgr()?`<form class="f" id="tgf" data-key="${esc(key)}" style="margin-top:14px"><label>Set target date for this drawing<input type="date" name="d" value="${esc(tgtOf(x)||'')}"></label><div style="align-self:end"><button class="btn r" type="submit">Save target</button></div></form>`:''}`;
 }else{
  h=`<h3>${esc(x.t)}</h3>${x.no?`<p class="cnt"><code>${esc(x.no)}</code></p>`:''}<p>${tag(x.st)} <b>${STN[x.st]}</b></p>
  <table class="t">${r('Discipline',gName(x.g))}${r('Sub-system',x.ss)}${r('BOQ element',x.boq)}${r('Vendor',x.v)}${r('Brand',x.br)}${r('Supplier',x.sup)}${r('Lead time',x.lead?(x.lead==='long'?'Long lead':'Short lead'):'')}${r('BL package',x.bl)}${r('Revision',x.rev)}
  ${r('Planned submission',fd(x.msp))}${r('Actual submission',x.msa?fd(x.msa):'')}${r('Planned approval',fd(x.map))}${r('Actual approval',x.maa?fd(x.maa):'')}${r('PO planned',fd(x.pop))}${r('PO actual',x.poa?fd(x.poa):'')}${r('PO status',x.pos)}${r('Delivery plot 1 — planned',x.d1p?fd(x.d1p):'')}${r('Delivery plot 1 — actual',x.d1a?fd(x.d1a):'')}${r('Delivery status',x.dls)}${r('Remarks',x.rm)}</table>`;
 }
 if(canEditLog()&&LIVE[kind]&&DB)h=`<div class="act" style="float:inline-end;margin:0 10px 0 0"><button type="button" class="btn sm" data-edit="${kind}" data-i="${i}">✎ Edit</button></div>`+h;
 $('#dlgBody').innerHTML=h;const d=$('#dlg');if(!d.open){try{d.showModal()}catch(e){d.setAttribute('open','')}}
}

// ---------- procurement
function vPO(){
 const appr=E2.filter(x=>isApp(x.st)).sort((a,b)=>(a.pop||'9').localeCompare(b.pop||'9')),miss=appr.filter(x=>!x.poa);
 const byG=ALLG.map(g=>[g,appr.filter(x=>x.g===g).length,miss.filter(x=>x.g===g).length]).filter(x=>x[1]);
 return `<section class="sec"><h2>PO follow-up</h2>${isMgr()&&procId()&&miss.length?`<div style="margin-bottom:10px">${contactBtns(procId(),'PO needed: '+miss.length+' approved materials',`Dear ${first(pName(procId()))},\n\nThese materials are approved (A/B) and still have no PO number:\n${miss.slice(0,40).map(x=>'- '+x.t+(x.v?' ('+x.v+')':'')).join('\n')}\n\nPlease add the PO numbers and dates.\n\nRegards,\n${(mgrP()||{}).n||''}`)}</div>`:''}<p class="lead">Approved materials only. Owner: ${procId()?esc(pName(procId())):'procurement'}. Red = past the planned PO date. PO numbers come from DataInsert once it is connected.</p>
 <div class="kp"><div class="hot"><b>${nf(miss.length)}</b><span>No PO number</span></div><div><b>${nf(appr.length-miss.length)}</b><span>Has PO</span></div><div class="hot"><b>${nf(miss.filter(x=>x.pop&&x.pop<TODAY).length)}</b><span>Past planned date</span></div><div><b>${nf(E2.filter(x=>x.d1a).length)}</b><span>Delivered (plot 1)</span></div></div>
 <div class="scroll card" style="margin:14px 0"><table class="t"><thead><tr><th>Discipline</th><th>Approved</th><th>No PO number</th></tr></thead><tbody>${byG.map(r=>`<tr><td>${esc(gName(r[0]))}</td><td class="n">${r[1]}</td><td class="n ${r[2]?'no':''}">${r[2]}</td></tr>`).join('')}</tbody></table></div>
 <div class="list">${appr.map(x=>`<div class="it tap" role="button" tabindex="0" data-e2="${x._i}">${tag(x.st)}<div><div class="t">${esc(x.t)}</div><div class="m"><span>${esc(gName(x.g))}</span>${x.v?`<span>${esc(x.v)}</span>`:''}<span class="${!x.poa&&x.pop&&x.pop<TODAY?'late':''}">PO planned <b class="n">${fd(x.pop)}</b></span><span class="${x.poa?'ok':'no'}">PO actual: ${x.poa?fd(x.poa):'—'}</span>${x.d1p?`<span>Delivery ${fd(x.d1p)}</span>`:''}</div></div></div>`).join('')}</div></section>`;
}

// ---------- tasks
const STAGES=['Internal preparation','Internal review','Internal approval','Official Aconex submission','Consultant review','Closed'];
const canAddTask=()=>isMgr()||hasDuty('tasks');
const taskFor=k=>{if(isMgr())return true;const me=myPid();return !!me&&(k.who===me||k.by===me||(k.ment||[]).includes(me))};
function vTasks(){
 const list=COL.tasks.filter(taskFor).sort((a,b)=>(a.st===5)-(b.st===5)||(a.due||'9').localeCompare(b.due||'9'));
 return `<section class="sec"><h2>Tasks</h2><p class="lead">${isMgr()?'Every task on the project.':'Your tasks.'} The stages keep internal approval apart from consultant approval.${canAddTask()?' The person you assign — and anyone you @mention — is notified.':''}</p>${dbNote()}${noPeople()}
 ${canAddTask()?'':'<!--'}<details class="nf"><summary class="btn r">+ New task</summary><form class="f" id="tf"><label class="w">Task<input name="title" required maxlength="160"></label>
 <label>Discipline<select name="g">${VG().map(g=>`<option value="${g}">${gName(g)}</option>`).join('')}<option value="General">General</option></select></label>
 <label>Assignee<select name="who">${pOpt(myPid())}</select></label><label>Due<input type="date" name="due" value="${addDays(TODAY,3)}"></label>
 <label>Priority<select name="pri"><option value="hi">High</option><option value="md" selected>Medium</option><option value="lo">Low</option></select></label>
 <label class="w">Document no. (optional)<input name="doc" maxlength="80"></label><div><button class="btn r" type="submit">Add</button></div></form></details>${canAddTask()?'':'-->'}
 <div class="list">${list.length?list.map(k=>{const late=k.st<5&&k.due&&k.due<TODAY;
  return `<div class="it"><span class="tag" style="background:${k.pri==='hi'?'var(--D)':k.pri==='lo'?'var(--NS)':'var(--ink)'};color:${k.pri==='lo'?'var(--ink)':'var(--card)'}">${{hi:'High',md:'Med',lo:'Low'}[k.pri]}</span><div><div class="t" style="${k.st===5?'text-decoration:line-through;color:var(--mut)':''}">${esc(k.title)}</div>
  <div class="m"><span>${esc(pName(k.who))}</span><span>${esc(gName(k.g))}</span><span class="${late?'late':''}">Due <b class="n">${fd(k.due)}</b></span>${k.doc?`<code>${esc(k.doc)}</code>`:''}</div>
  <div class="m" style="margin-top:4px"><b>${STAGES[k.st]}</b></div><div class="stg">${[0,1,2,3,4,5].map(i=>`<i class="${i<=k.st?(i>=3?'of':'on'):''}"></i>`).join('')}</div>
  <div class="act">${isMgr()&&k.st<5&&k.who?contactBtns(k.who,'Task: '+k.title,`Dear ${first(pName(k.who))},\n\nReminder about the task "${k.title}" (${gName(k.g)}), due ${fd(k.due)}. Current stage: ${STAGES[k.st]}.\n\nRegards,\n${(mgrP()||{}).n||''}`):''}${k.st<5?`<button type="button" data-adv="${esc(k.id)}">Next stage →</button>`:''}<button type="button" data-tdel="${esc(k.id)}">Delete</button></div></div></div>`}).join(''):'<p class="cnt" style="padding:12px 0">No tasks yet.</p>'}</div></section>`;
}
// ---------- daily updates
function vUpd(){
 const k=calc(),me=myPid(),M=isMgr(),list=COL.updates.filter(u=>M||u.who===me).sort((a,b)=>(b.ts||0)-(a.ts||0)).slice(0,60);
 return `<section class="sec"><h2>Daily updates</h2><p class="lead">${M?'Every team member posts once a day; you are told when one arrives.':'Post your update once a day. Only you and the manager can see it.'}</p>${dbNote()}${noPeople()}
 ${M?`<p class="cnt"><b>Not posted today:</b> ${k.missU.length?k.missU.map(p=>esc(p.n)).join(', '):'None'}</p>`:''}
 <form class="f" id="uf">${M?`<label>Team member<select name="who">${pOpt(myPid())}</select></label>`:`<input type="hidden" name="who" value="${esc(me||'')}">`}<label>Date<input type="date" name="date" value="${TODAY}"></label>
 <label class="w">Completed today<textarea name="done" required maxlength="1500"></textarea></label><label class="w">Planned tomorrow<textarea name="next" maxlength="1500"></textarea></label><label class="w">Technical issues / blockers<textarea name="iss" maxlength="1500"></textarea></label>
 <div><button class="btn r" type="submit">Post</button></div></form>
 <div class="list">${list.length?list.map(u=>`<div class="it"><span class="tag" style="background:var(--pri)">${esc(first(pName(u.who)).slice(0,2))}</span><div><div class="t">${esc(pName(u.who))} · <span class="n">${fd(u.date)}</span></div><div style="font-size:14.5px;white-space:pre-wrap">${esc(u.done)}</div>${u.next?`<div class="m">Tomorrow: ${esc(u.next)}</div>`:''}${u.iss?`<div class="m late">Issues: ${esc(u.iss)}</div>`:''}</div></div>`).join(''):'<p class="cnt" style="padding:12px 0">No updates yet.</p>'}</div></section>`;
}
// ---------- weekly meeting (MOM)
// ---------- meeting schedule: the manager plans meetings and picks who attends; anyone can ask for a meeting
let MREQ=false;
const mtgFor=m=>isMgr()||(m.att||[]).includes(myPid())||m.reqBy===myPid();
function mtgCard(){const me=myPid(),M=isMgr(),L=COL.mtgs.filter(m=>!m.deleted&&mtgFor(m)),up=L.filter(m=>m.st==='scheduled'&&m.date>=TODAY).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)),past=L.filter(m=>m.st==='scheduled'&&m.date<TODAY).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)).slice(0,10),rq=L.filter(m=>m.st==='requested');
 const att=m=>(m.att||[]).map(p=>esc(first(pName(p)))).join(', ')||'—';
 const tbl=a=>`<div class="scroll"><table class="t"><thead><tr><th>Date</th><th>Time</th><th>Meeting</th><th>Discipline</th><th>Attendees</th><th>Place / link</th>${M?'<th></th>':''}</tr></thead><tbody>${a.map(m=>`<tr><td class="n">${fd(m.date)}</td><td class="n">${esc(m.time||'—')}</td><td><b>${esc(m.title)}</b>${m.agenda?`<div class="cnt" style="margin:2px 0 0;white-space:pre-wrap">${esc(m.agenda)}</div>`:''}</td><td>${esc(m.g?gName(m.g):'—')}</td><td>${att(m)}</td><td style="overflow-wrap:anywhere">${esc(m.place||'—')}</td>${M?`<td><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-mtgdel="${esc(m.id)}">Cancel</button></td>`:''}</tr>`).join('')}</tbody></table></div>`;
 const people=sel=>`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:4px 12px;margin-top:4px">${PPL().map(p=>`<label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" name="att" value="${esc(p.id)}" ${(sel||[]).includes(p.id)?'checked':''} style="width:16px;height:16px;min-width:0">${esc(p.n)}</label>`).join('')}</div>`;
 const dsel=`<select name="g"><option value="">— General —</option>${ALLG.map(g=>`<option value="${g}">${gName(g)}</option>`).join('')}</select>`;
 return `<div class="card" style="margin-bottom:16px"><div class="sh2"><h3 style="margin:0">Meeting schedule</h3>${!M&&me?`<button type="button" class="btn sm" data-mreq="1">Ask for a meeting</button>`:''}</div>
 ${up.length?tbl(up):'<p class="cnt">No meetings planned.</p>'}
 ${M?`<details class="nf" style="margin-top:10px"><summary class="btn r">+ Schedule a meeting</summary><form class="f" id="mtgf"><label class="w">Meeting<input name="title" required maxlength="120" placeholder="e.g. Weekly technical meeting"></label><label>Date<input type="date" name="date" required value="${addDays(TODAY,1)}"></label><label>Time<input type="time" name="time" value="10:00"></label><label>Discipline${dsel}</label><label>Place / link<input name="place" maxlength="200" placeholder="Site office, Teams link…"></label><label class="w">Agenda<textarea name="agenda" maxlength="1000"></textarea></label><div class="w"><b style="font-size:13px">Who attends</b> <span class="cnt">— they get a notification</span>${people([])}</div><div><button class="btn r" type="submit">Schedule and notify</button></div></form></details>`:''}
 ${!M&&MREQ?`<form class="f" id="mrqf" style="margin-top:10px"><label class="w">What about<input name="title" required maxlength="120"></label><label>Discipline${dsel}</label><label>Preferred date<input type="date" name="date" value="${addDays(TODAY,1)}"></label><label>Preferred time<input type="time" name="time" value="10:00"></label><label class="w">Note<textarea name="agenda" maxlength="600"></textarea></label><div class="act"><button class="btn r" type="submit">Send to the manager</button><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink);height:44px" data-mreq="0">Cancel</button></div></form>`:''}
 ${rq.length?`<p style="font-weight:600;margin:12px 0 4px">${M?'Meeting requests':'Your requests'} <span class="pill n">${rq.length}</span></p><div class="list flat">${rq.map(m=>`<div class="it"><span class="tag" style="background:var(--UR)">ASK</span><div><div class="t">${esc(m.title)}</div><div class="m"><span>${esc(pName(m.reqBy))}</span><span>${esc(m.g?gName(m.g):'General')}</span><span>Preferred <b class="n">${fd(m.date)} ${esc(m.time||'')}</b></span></div>${m.agenda?`<div class="cnt" style="margin:2px 0 0">${esc(m.agenda)}</div>`:''}${M?`<form class="f mapf" data-id="${esc(m.id)}" style="box-shadow:none;border:0;padding:0;margin:6px 0 0"><label>Date<input type="date" name="date" value="${esc(m.date||TODAY)}"></label><label>Time<input type="time" name="time" value="${esc(m.time||'10:00')}"></label><label>Place / link<input name="place" maxlength="200"></label><div class="w"><b style="font-size:13px">Who attends</b>${people([m.reqBy])}</div><div class="act"><button class="btn r" type="submit">✓ Approve and schedule</button><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink);height:44px" data-mtgno="${esc(m.id)}">Decline</button></div></form>`:'<div class="cnt">Waiting for the manager.</div>'}</div></div>`).join('')}</div>`:''}
 ${past.length?`<details style="margin-top:10px"><summary class="cnt" style="cursor:pointer">Past meetings (${past.length})</summary>${tbl(past)}</details>`:''}</div>`}
function vMeet(){
 const list=COL.actions.filter(a=>isMgr()||a.who===myPid()).sort((a,b)=>(a.st==='closed')-(b.st==='closed')||(a.due||'9').localeCompare(b.due||'9'));
 const open=list.filter(a=>a.st!=='closed'),late=open.filter(a=>a.due&&a.due<TODAY);
 return `<section class="sec"><h2>Weekly meeting</h2><p class="lead">The meeting schedule, then the decisions (MOM). Each action has an owner and a due date; overdue ones show in the alerts and the management snapshot.</p>${dbNote()}${mtgCard()}
 <div class="kp" style="margin-bottom:12px"><div><b>${nf(COL.rfi.length)}</b><span>RFIs</span></div><div class="${COL.rfi.filter(r=>r.st==='Open').length?'hot':''}"><b>${nf(COL.rfi.filter(r=>r.st==='Open').length)}</b><span>Open</span></div><div class="hot"><b>${nf(COL.rfi.filter(rfiLate).length)}</b><span>Past required date</span></div><div><b>${nf(COL.rfi.filter(r=>r.st==='Closed').length)}</b><span>Closed</span></div></div><p class="cnt"><a href="#rfi" style="color:var(--pri);font-weight:600">RFI register →</a> · BIM progress will show here once its log is added.</p>
 <h2 style="font-size:16px;margin:16px 0 10px">Meeting actions <span class="pill n">${nf(open.length)} open${late.length?` · ${nf(late.length)} overdue`:''}</span></h2>
 ${isMgr()?'':'<!--'}<details class="nf"><summary class="btn r">+ New action</summary><form class="f" id="af"><label class="w">Action<input name="txt" required maxlength="240"></label>
 <label>Owner<select name="who">${pOpt()}<option value="client">Client / consultant</option></select></label><label>Due<input type="date" name="due" value="${addDays(TODAY,7)}"></label><label>Meeting date<input type="date" name="mtg" value="${TODAY}"></label>
 <div style="align-self:end"><button class="btn r" type="submit">Add</button></div></form></details>${isMgr()?'':'-->'}
 <div class="list">${list.length?list.map(a=>{const cl=a.st==='closed',lt=!cl&&a.due&&a.due<TODAY;
  return `<div class="it"><span class="tag" style="background:var(--${cl?'A':lt?'D':'UR'})">${cl?'✓':lt?'!':'•'}</span><div><div class="t" style="${cl?'text-decoration:line-through;color:var(--mut)':''}">${esc(a.txt)}</div><div class="m"><span>${a.who==='client'?'Client / consultant':esc(pName(a.who))}</span><span class="${lt?'late':''}">Due <b class="n">${fd(a.due)}</b></span><span>Meeting <b class="n">${fd(a.mtg)}</b></span></div>
  <div class="act"><button type="button" data-atog="${esc(a.id)}">${cl?'Reopen':'Close'}</button><button type="button" data-adel="${esc(a.id)}">Delete</button></div></div></div>`}).join(''):'<p class="cnt" style="padding:12px 0">No actions yet.</p>'}</div></section>`;
}
// ---------- issues (group chat)
function refLinks(s){return esc(s).replace(/@([A-Z][A-Za-z]+)/g,'<b class="mn">@$1</b>').replace(/\b(811024-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+-SPD-[A-Z]{2,4}-\d{4,7})\b/g,(m,r)=>`<a href="#" class="ref" data-ref="${r}">${r}</a>`)}
const mentionsMe=tx=>{const q=person(myPid());return !!q&&String(tx||'').includes('@'+first(q.n))};
const postFor=p=>{if(isMgr())return true;const me=myPid();return !!me&&(p.by===me||p.to===me||p.owner===me||(p.ment||[]).includes(me)||mentionsMe(p.text))};
function vIssues(){
 const roots=COL.posts.filter(p=>!p.parent&&!p.deleted&&postFor(p)).sort((a,b)=>(b.lastTs||b.ts)-(a.lastTs||a.ts)).slice(0,150),me=myPid();
 const reps=id=>COL.posts.filter(p=>p.parent===id&&!p.deleted).sort((a,b)=>a.ts-b.ts);
 const P=p=>{const r=reps(p.id),j=p.item?justOf(p.item):null,own=me&&(me===p.owner||me===p.to);
  return `<div class="card post ${p.kind}"><div class="ph"><span class="av" style="background:var(--${p.kind==='auto'?'D':p.kind==='order'?'gold':'pri'})">${p.kind==='auto'?'!':esc(first(pName(p.by)).slice(0,2))}</span><div><b>${p.kind==='auto'?'System':esc(pName(p.by))}</b><span class="cnt"> · ${new Date(p.ts).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</span>${p.kind==='order'?` <span class="pill">Order to ${esc(pName(p.to))} · due ${fd(p.due)}</span>`:''}</div></div>
  <div class="pt">${refLinks(p.text)}</div>${p.kind==='order'?`<div class="m">${p.ack?`<span class="ok">✓ Acknowledged ${fd(p.ackOn)}</span>`:'<span class="no">Not acknowledged</span>'}</div>`:''}
  <div class="act">${isMgr()&&p.kind==='auto'&&p.owner?contactBtns(p.owner,'Re: '+p.text.slice(0,80),p.text):''}${p.kind==='auto'&&p.item?(j?`<span class="pill">Justification: ${esc(j.st)}</span>`:(own||isMgr()?'<a class="btn sm" href="#just">Justify</a>':'')):''}${p.kind==='order'&&!p.ack&&me===p.to?`<button type="button" data-ack="${esc(p.id)}">Acknowledge</button>`:''}${isMgr()&&p.kind!=='order'?`<button type="button" data-ord="${esc(p.id)}">Make order</button>`:''}${delBtn('posts',p)}</div>
  <div class="ord" id="ord-${esc(p.id)}" hidden><select data-ordto>${pOpt()}</select><input type="date" data-orddue value="${addDays(TODAY,3)}"><button type="button" class="btn sm" data-ordgo="${esc(p.id)}">Send order</button></div>
  ${r.length?`<div class="thr">${r.map(x=>`<div class="rp"><b>${esc(first(pName(x.by)))}</b> ${refLinks(x.text)}<span class="cnt"> · ${new Date(x.ts).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</span> ${delBtn('posts',x,1)}</div>`).join('')}</div>`:''}
  ${me?`<form class="rpf" data-parent="${esc(p.id)}"><input name="text" maxlength="600" placeholder="Reply… use @Name or a drawing number" required><button class="btn sm" type="submit">Reply</button></form>`:''}</div>`};
 return `<section class="sec"><h2>Issues</h2><p class="lead">One group chat for the team. Delays are posted automatically; the owner justifies from the post. Type @Name to mention someone, or a drawing number to link it.</p>${dbNote()}${whoAmI()}
 ${me?`${isMgr()?`<form class="f" id="pf"><label class="w">New post<textarea name="text" maxlength="1500" required placeholder="e.g. @Amr please resubmit the C-coded electrical drawings by Thursday"></textarea></label><div class="w chips">${PPL().map(p=>`<button type="button" class="chip" data-mention="${esc(first(p.n))}">@${esc(first(p.n))}</button>`).join('')}</div><div><button class="btn r" type="submit">Post</button></div></form>`:`<div class="msg">Posts come from the manager. You see the ones that mention you or your items, and you can reply to them — the manager is told.</div>`}`:''}
 <div class="grid" style="gap:12px">${roots.map(P).join('')||'<div class="card"><p class="cnt">No posts yet. Late items will appear here automatically once the manager opens the page.</p></div>'}</div>${olderBtn('posts')}</section>`;
}
// ---------- justifications
const REASONS=['Waiting for consultant','Waiting for another discipline','Design or scope change','Missing client information','Supplier or material data late','Workload','Other'];
function vJust(){
 const me=myPid(),LI=lateItems().filter(l=>inScope(l.g)&&(isMgr()||!scopedMe()||l.owner===me||!l.owner)),missing=LI.filter(l=>!justOf(l.key)||justOf(l.key).st==='returned');
 const by=s=>COL.just.filter(j=>j.st===s).sort((a,b)=>b.ts-a.ts);
 const tabs=[['missing','Missing',missing.length],['submitted','To approve',by('submitted').length],['approved','Approved',by('approved').length],['returned','Returned',by('returned').length]];
 const rc=count(COL.just,j=>j.reason),mx=Math.max(1,...Object.values(rc));
 const card=j=>`<div class="it"><span class="tag" style="background:var(--${j.st==='approved'?'A':j.st==='returned'?'D':'UR'})">${j.late||0}d</span><div><div class="t">${refLinks(j.item)} — ${esc(j.title||'')}</div><div class="m"><span>${esc(pName(j.owner))}</span><span>Target <b class="n">${fd(j.target)}</b></span><span>New date <b class="n">${fd(j.newDate)}</b></span><span>${esc(j.reason)}</span>${j.waiting?`<span>Waiting on: ${esc(j.waiting)}</span>`:''}</div><div class="m">Root cause: ${esc(j.root||'')}</div>${j.mnote?`<div class="m late">Manager note: ${esc(j.mnote)}</div>`:''}
  ${j.st==='submitted'&&isMgr()?`<div class="act"><button type="button" data-japp="${esc(j.id)}">Approve</button><input data-jnote="${esc(j.id)}" placeholder="Note (required to return)" maxlength="300"><button type="button" data-jret="${esc(j.id)}">Return</button></div>`:''}</div></div>`;
 let body;
 if(jTab==='missing')body=missing.length?missing.slice(0,120).map(l=>{const can=isMgr()||me===l.owner,j=justOf(l.key);return `<div class="it"><span class="tag" style="background:var(--D)">${l.late}d</span><div><div class="t">${refLinks(l.key)} — ${esc(l.title)}</div><div class="m"><span>${esc(pName(l.owner))}</span><span>Target <b class="n">${fd(l.target)}</b></span>${l.late>=2?'<span class="late">No justification after 48 h — manager alerted</span>':l.late>=1?'<span class="late">No justification after 24 h</span>':''}${j?`<span class="late">Returned: ${esc(j.mnote||'')}</span>`:''}</div>
  ${isMgr()&&l.owner?`<div style="margin-top:6px">${(m=>contactBtns(l.owner,m.s,m.t))(lateMsg(l))}</div>`:''}${can?`<details class="nf"><summary class="btn sm">Justify</summary><form class="f jf" data-key="${esc(l.key)}"><label>Reason<select name="reason">${REASONS.map(r=>`<option>${r}</option>`).join('')}</select></label><label>New expected date<input type="date" name="newDate" required value="${addDays(TODAY,7)}"></label><label>Waiting on<input name="waiting" maxlength="100"></label><label class="w">Root cause<textarea name="root" required maxlength="800"></textarea></label><div><button class="btn r" type="submit">Submit</button></div></form></details>`:''}</div></div>`}).join(''):'<p class="cnt" style="padding:12px 0">No late items without a justification. Late = not submitted and past its target date (planned P6 date, or the target set in Settings).</p>';
 else{const a=by(jTab);body=a.length?a.map(card).join(''):'<p class="cnt" style="padding:12px 0">None</p>'}
 return `<section class="sec"><h2>Justifications</h2><p class="lead">The owner of a late item gives the reason and a new date. Approving sets the new date as the forecast; the original target stays for reporting.</p>${dbNote()}${whoAmI()}
 <div class="chips">${tabs.map(x=>`<button type="button" class="chip ${jTab===x[0]?'on':''}" data-jtab="${x[0]}">${x[1]} <b class="n">${x[2]}</b></button>`).join('')}</div><div class="list">${body}</div>
 <div class="card" style="margin-top:14px"><h3>Reasons</h3>${COL.just.length?`<div class="db">${REASONS.filter(r=>rc[r]).map(r=>`<div><div class="h"><b>${r}</b><span class="n">${rc[r]}</span></div><div class="strip"><i style="width:${rc[r]/mx*100}%;background:var(--brand)"></i></div></div>`).join('')}</div>`:'<p class="cnt">No justifications yet.</p>'}</div></section>`;
}
// ---------- delay emails
const TPL={
 overdue:{s:'Overdue: {DocNo} {Title}',b:'Dear {Name},\n\n{DocNo} {Title} was due for submission on {Target} and is now {Days} days late. Current status in the log: {Status}.\n\nPlease submit it, or add your justification and new date in the Control Center by {By}.\n\nRegards,\n{Manager}\nTechnical Office Manager'},
 nojust:{s:'Justification needed: {Count} late items',b:'Dear {Name},\n\nThe following items are late and still have no justification:\n{List}\n\nPlease add the reason and your new date on the Justifications page today.\n\nRegards,\n{Manager}\nTechnical Office Manager'},
 po:{s:'PO needed: {Count} approved materials',b:'Dear {Name},\n\nThese materials are approved (A/B) and still have no PO number:\n{List}\n\nPlease add the PO numbers and dates, or tell me what is blocking them.\n\nRegards,\n{Manager}\nTechnical Office Manager'}};
const tpl=k=>{const s=SET().tpl||{};return {s:(s[k]&&s[k].s)||TPL[k].s,b:(s[k]&&s[k].b)||TPL[k].b}};
const fill=(s,o)=>s.replace(/\{(\w+)\}/g,(m,k)=>o[k]!=null?o[k]:m);
function drafts(){
 const LI=lateItems(),out=[],mg=(mgrP()||{}).n||'Technical Office Manager',byO=count(LI,l=>l.owner);
 Object.keys(byO).forEach(o=>{if(!o)return;const ls=LI.filter(l=>l.owner===o),nm=first(pName(o));
  ls.forEach(l=>{const tp=tpl('overdue'),a=l.kind==='e1'?acxOf(l.x):null;out.push({id:'ov-'+sid(l.key),to:o,subj:fill(tp.s,{DocNo:l.key,Title:l.title}),body:fill(tp.b,{Name:nm,DocNo:l.key,Title:l.title,Target:fd(l.target),Days:l.late,Status:l.kind==='e1'?STN[e1s(l.x)]:STN[l.x.st],By:fd(addDays(TODAY,2)),Manager:mg})})});
  const nj=ls.filter(l=>!justOf(l.key)&&l.late>=1);if(nj.length){const tp=tpl('nojust');out.push({id:'nj-'+o+'-'+TODAY,to:o,cc:dcId(),subj:fill(tp.s,{Count:nj.length}),body:fill(tp.b,{Name:nm,Manager:mg,List:nj.map(l=>`- ${l.key} ${l.title} (target ${fd(l.target)}, ${l.late} days late)`).join('\n')})})}});
 const np=noPOitems(),pr=procId();if(np.length&&pr){const tp=tpl('po');out.push({id:'po-'+TODAY,to:pr,subj:fill(tp.s,{Count:np.length}),body:fill(tp.b,{Name:first(pName(pr)),Manager:mg,List:np.map(x=>`- ${x.no||x.sr} ${x.t}${x.v?' ('+x.v+')':''} — approved ${fd(x.maa)}`).join('\n')})})}
 return out.map(d=>({...d,email:(person(d.to)||{}).email||'',sent:COL.mails.find(m=>m.id===d.id)}));
}
let CTSEL={t:'',p:[]},CTOUT=[];
function ctDraft(){const t=(SET().ctpl||[]).find(x=>x.id===($('#ctT')||{}).value),ps=[...document.querySelectorAll('#ctP input:checked')].map(i=>i.value);CTSEL={t:t?t.id:'',p:ps};
 if(!t||!ps.length){flash('Pick a template and at least one person.');return}
 const mg=pName(myPid())||(ownerP()||{}).n||'Technical Office Manager';
 CTOUT=ps.map(pid=>{const q=person(pid)||{},o={Name:first(q.n||''),Manager:mg,Date:fd(TODAY),Project:'Civil Defense Building',Discipline:(q.d||[]).map(gName).join(', ')||'—',Role:q.title||q.role||''};return {to:pid,subj:fill(t.s,o),body:fill(t.b,o)}});flip=true;render()}
function ctCard(){const L=SET().ctpl||[];if(!isMgr())return '';
 if(!L.length)return `<div class="card" style="margin-bottom:14px"><h3 style="margin-top:0">Write from a template</h3><p class="cnt" style="margin:0">Add your own email templates in <a href="#settings" style="color:var(--pri);font-weight:600">Settings → Email templates</a>, then use them here for anyone on the team.</p></div>`;
 return `<div class="card" style="margin-bottom:14px"><h3 style="margin-top:0">Write from a template</h3><div class="f" style="box-shadow:none;border:0;padding:0;margin:0"><label>Template<select id="ctT">${L.map(c=>`<option value="${esc(c.id)}" ${CTSEL.t===c.id?'selected':''}>${esc(c.n)}</option>`).join('')}</select></label>
 <div class="w"><b style="font-size:13px">To</b><div id="ctP" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:4px 12px;margin-top:4px">${PPL().filter(p=>p.email||p.mobile).map(p=>`<label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" value="${esc(p.id)}" ${CTSEL.p.includes(p.id)?'checked':''} style="width:16px;height:16px;min-width:0">${esc(p.n)} <span class="cnt" style="margin:0">· ${esc(p.title||p.role)}</span></label>`).join('')||'<span class="cnt">Add emails or WhatsApp numbers in Settings first.</span>'}</div></div>
 <div class="w"><button type="button" class="btn r" data-ctgo="1">Make the drafts</button></div></div>
 ${CTOUT.length?`<div class="grid" style="gap:10px;margin-top:12px">${CTOUT.map(d=>`<div class="card" style="box-shadow:none"><div class="m">To: <b>${esc(pName(d.to))}</b></div><h3 style="margin:6px 0">${esc(d.subj)}</h3><pre class="mail">${esc(d.body)}</pre><div class="act">${contactBtns(d.to,d.subj,d.body)}</div></div>`).join('')}</div>`:''}</div>`}
function vMails(){
 const ds=drafts(),hist=COL.mails.slice().sort((a,b)=>b.ts-a.ts).slice(0,40);
 return `<section class="sec"><h2>Delay emails</h2><p class="lead">Drafts are generated from the templates in Settings: one per late item, one reminder per person and one PO list for procurement. Nothing is sent without your click.</p>${dbNote()}${noPeople()}
 <div class="msg">Sending straight from Outlook needs the Microsoft 365 connection (later phase). For now: Copy the draft into Outlook, then press “Mark as sent” so it is recorded in the history.</div>
 ${!isMgr()?'<p class="cnt">Only the manager can send delay emails.</p>':''}${ctCard()}
 <div class="grid" style="gap:12px">${ds.slice(0,60).map(d=>`<div class="card"><div class="sh2"><h3>${esc(d.subj)}</h3>${d.sent?`<span class="pill">✓ Sent ${fd(d.sent.on)}</span>`:''}</div><div class="m">To: <b>${esc(pName(d.to))}</b> ${d.email?`&lt;${esc(d.email)}&gt;`:'<span class="no">no email address yet — add it in Settings</span>'}${d.cc?' · cc '+esc(pName(d.cc)):''}</div><pre class="mail">${esc(d.body)}</pre>${isMgr()?`<div class="act"><button type="button" data-mcopy="${esc(d.id)}">Copy</button><button type="button" data-msent="${esc(d.id)}">Mark as sent</button>${contactBtns(d.to,d.subj,d.body)}</div>`:''}</div>`).join('')||'<div class="card"><p class="cnt">No drafts: nothing is late, every approved material has a PO, or no owners are assigned yet.</p></div>'}</div>
 <section class="sec" style="margin-top:20px"><h2>Sent history</h2><div class="list">${hist.map(m=>`<div class="it"><span class="tag" style="background:var(--A)">✓</span><div><div class="t">${esc(m.subj)}</div><div class="m"><span>${esc(pName(m.to))}</span><span class="n">${fd(m.on)}</span></div></div></div>`).join('')||'<p class="cnt" style="padding:12px 0">None</p>'}</div></section></section>`;
}
// ---------- notifications
const readTs=()=>{try{return +localStorage.getItem('vcc-read-'+(ME||'x'))||0}catch(e){return 0}};
let delAsk=null;
function delBtn(col,x,small){const me=myPid();if(!(isMgr()||(col==='posts'&&x.by&&x.by===me)))return '';const k=col+':'+x.id,on=delAsk===k;return `<button type="button" data-del2="${esc(k)}" style="${small?'height:26px;padding:0 8px;font-size:12px;':''}border:1px solid var(--line);border-radius:8px;background:${on?'var(--D)':'var(--card)'};color:${on?'#fff':'var(--mut)'}">${on?'Confirm delete':'Delete'}</button>`}
async function softDel(col,id){const x=COL[col].find(y=>y.id===id);if(!x)return;await save(col,{...x,deleted:true,delBy:myPid()||'',delTs:Date.now()});audit((col==='posts'?'Post':'Notification')+' deleted',String(x.item||x.id),String(x.text||'').slice(0,120),'')}
// routine "E1/E2 updated from OneDrive" notes stay on the Notifications page only; sync problems still ring the bell
const quietNote=n=>/^as-e[12]-\d+$/.test(n.id||'');
function bell(){try{hdrIcons()}catch(e){}const b=$('#bellN');if(!b)return;const rt=readTs(),n=myNotes().filter(x=>x.ts>rt&&!quietNote(x)).length;b.textContent=n>99?'99+':n;b.hidden=!n}
setInterval(()=>{try{hdrIcons()}catch(e){}},30000);
setTimeout(()=>{const o=document.getElementById('outBtn');if(o){if(!(window.VCC_HOST&&window.VCC_HOST.hosted))o.hidden=true;o.addEventListener('click',e=>{e.preventDefault();if(window.VCC_HOST&&window.VCC_HOST.signOut)window.VCC_HOST.signOut()})}},0);
// ---------- header: sync starts at once; notifications and messages open a drop-down of what is new
const NOTE_GO=[[/^(cert|cst)/,'cert'],[/^(mc|mn|mt|mr)/,'meet'],[/^tk/,'tasks'],[/^up/,'updates'],[/^(nm|rp|n|na)[a-z0-9]/,'issues'],[/^(chg|as-)/,'sync'],[/^nj48/,'just']];
function noteGo(n){const it=n.item&&String(n.item);
 if(it){const i1=E1.findIndex(x=>x.no===it||x.id===it);if(i1>=0&&['late','just','chg','aconex'].includes(n.kind)){location.hash='e1';setTimeout(()=>detail('e1',i1),150);return}const i2=E2.findIndex(x=>x.id===it||x.t===it||x.no===it);if(i2>=0&&['late','just','chg'].includes(n.kind)){location.hash='e2';setTimeout(()=>detail('e2',i2),150);return}}
 const m=NOTE_GO.find(([r])=>r.test(n.id||''));const pg=m?m[1]:n.kind==='rfi'?'rfi':n.kind==='just'?'just':n.kind==='sync'||n.kind==='chg'?'sync':n.kind==='late'?'e1':'notes';location.hash=canSee(pg)?pg:'notes'}
let HPOP='';
const hpAgo=ts=>{const m=(Date.now()-ts)/6e4;return m<1?'just now':m<60?Math.round(m)+' min':m<1440?Math.round(m/60)+' h':new Date(ts).toLocaleDateString('en-GB',{day:'2-digit',month:'short'})};
function hpClose(){HPOP='';const p=$('#hpop');if(p){p.hidden=true;p.innerHTML=''}}
function hpOpen(k){const p=$('#hpop');if(!p)return;if(HPOP===k){hpClose();return}HPOP=k;let h='';
 if(k==='notes'){const rt=readTs(),all=myNotes().filter(n=>!quietNote(n)).sort((a,b)=>b.ts-a.ts),nw=all.filter(n=>n.ts>rt),show=(nw.length?nw:all).slice(0,15);
  h=`<h4>Notifications${nw.length?` <span class="cnt" style="margin:0">${nw.length} new</span>`:''}</h4>${show.map(n=>`<button type="button" class="hi ${n.ts>rt?'new':''}" data-hpn="${esc(n.id)}"><span class="dot ${n.ts>rt?'':'o'}"></span><span><span class="tx">${esc(String(n.text||''))}</span><span class="tm">${hpAgo(n.ts)}</span></span></button>`).join('')||'<div class="em">No notifications yet.</div>'}${nw.length?'':(all.length?'<div class="em" style="padding:6px 14px 10px">Nothing new — showing the latest.</div>':'')}<button type="button" class="ft" data-hpgo="notes">See all notifications</button>`;
  setTimeout(()=>{try{localStorage.setItem('vcc-read-'+(ME||'x'),Date.now())}catch(e){}bell()},1200)}
 else{const me=MY_EM(),rows=Object.values(C2.th).map(T=>{const other=(T.e||[]).find(x=>x!==me)||'',pid=emPid(other);return {T,pid,u:c2Unread(T.id),L:c2Last(T)}}).filter(r=>r.pid&&r.L).sort((a,b)=>(b.u?1:0)-(a.u?1:0)||(b.T.ts||0)-(a.T.ts||0)).slice(0,12),nu=rows.filter(r=>r.u).length;
  h=`<h4>Messages${nu?` <span class="cnt" style="margin:0">${nu} unread</span>`:''}</h4>${rows.map(r=>`<button type="button" class="hi ${r.u?'new':''}" data-hpc="${esc(r.pid)}"><span class="dot ${r.u?'':'o'}"></span><span style="flex:1;min-width:0"><span style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:14px">${esc(pName(r.pid))}</b>${r.u?`<span class="tag" style="background:var(--brand);color:#3a1a00;height:20px;min-width:20px">${r.u}</span>`:''}</span><span class="tx" style="-webkit-line-clamp:2;${r.u?'font-weight:700':''}">${r.L.from===me?'You: ':''}${esc(String(r.L.text||''))}</span><span class="tm">${hpAgo(r.L.ts||r.T.ts)}</span></span></button>`).join('')||'<div class="em">No conversations yet.</div>'}<button type="button" class="ft" data-hpgo="chat">Open messages</button>`}
 p.innerHTML=h;p.hidden=false}
document.addEventListener('click',e=>{const T=e.target;
 const hp=T.closest('#hpop');
 if(hp){const b=T.closest('button');if(!b)return;
  if(b.dataset.hpn!==undefined){const n=COL.notes.find(x=>x.id===b.dataset.hpn);hpClose();if(n)noteGo(n);return}
  if(b.dataset.hpc!==undefined){chatSel=b.dataset.hpc;chatOpen=true;hpClose();if(route()==='chat')render();else location.hash='chat';return}
  if(b.dataset.hpgo){hpClose();if(route()===b.dataset.hpgo)render();else location.hash=b.dataset.hpgo;return}return}
 if(T.closest('#syncDot')){e.preventDefault();hpClose();if(!HOSTED)return;if(canEditLog()&&!VIEWAS){syncNow();setTimeout(hdrIcons,50)}else{const s=COL.settings.find(x=>x.id==='autosync');flash(s&&s.lastOk?'Last update from the Excel logs '+hpAgo(s.lastOk)+' ago. It syncs automatically.':'Not synced yet.')}return}
 if(T.closest('#bellBtn')){e.preventDefault();hpOpen('notes');return}
 if(T.closest('#chatBtn')){e.preventDefault();if(!HOSTED||VIEWAS){location.hash='chat';return}hpOpen('chat');return}
 if(HPOP)hpClose()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&HPOP)hpClose()});
window.addEventListener('hashchange',()=>{if(HPOP)hpClose()});
// header: unread messages and the OneDrive sync light (green = synced in the last hour, amber = late, red = problem)
function hdrIcons(){const m=$('#msgN');if(m){const n=canSee('chat')?unreadAll():0;m.textContent=n>99?'99+':n;m.hidden=!n}
 const d=$('#syncDot');if(!d)return;const s=COL.settings.find(x=>x.id==='autosync');if(!s){d.hidden=true;return}d.hidden=false;
 const mins=(Date.now()-(s.lastOk||0))/6e4,err=!(s.e1||{}).ok||!(s.e2||{}).ok,run=(Date.now()-(s.lastRun||0))/6e4;
 const st=err?'bad':(mins>75||run>75)?'warn':'ok',ago=m=>m<1?'just now':m<60?Math.round(m)+' min ago':Math.round(m/60)+' h ago';
 if(myReq&&(s.lastRun||0)>myReq-5000){myReq=0;const one=k=>{const r=s[k]||{};return r.ok?`${k.toUpperCase()}: ${r.add||r.chg||r.del?[r.add?r.add+' new':'',r.chg?r.chg+' changed':'',r.del?r.del+' removed':''].filter(Boolean).join(', '):'no changes'} (${nf(r.rows||0)} rows)`:`${k.toUpperCase()}: not synced — ${r.msg||'error'}`};setTimeout(()=>flash('Sync finished — '+one('e1')+' · '+one('e2')),0)}
 d.querySelector('i').className=st;{const r=syncReq&&syncReq();d.classList.toggle('spin',!!(r&&r.ts>(s.lastRun||0)&&Date.now()-r.ts<5*6e4)||Date.now()-syncBusy<4000)}d.title=st==='ok'?'Synced with OneDrive '+ago(mins):st==='warn'?'Last sync '+ago(mins)+' — late':'Sync problem — tap to see';d.setAttribute('aria-label',d.title)}
function vNotes(){
 const rt=readTs(),ks=['all','late','rfi','just','order','sync'],a=myNotes().sort((x,y)=>y.ts-x.ts).filter(n=>nFilter==='all'||n.kind===nFilter).slice(0,200);
 setTimeout(()=>{try{localStorage.setItem('vcc-read-'+(ME||'x'),Date.now())}catch(e){}bell()},1500);
 return `<section class="sec"><h2>Notifications</h2><p class="lead">${isMgr()?'Everything the app sees: items becoming late, justifications, orders, approvals and data refreshes.':'What concerns you and your disciplines: your late items, tasks, RFIs, meetings and replies.'}</p>${dbNote()}
 <div class="sh2"><div class="chips" style="margin:0">${ks.map(k=>`<button type="button" class="chip ${nFilter===k?'on':''}" data-nf="${k}">${k}</button>`).join('')}</div>${isMgr()&&a.length?`<button type="button" class="btn sm" style="background:${delAsk==='notes-all'?'var(--D)':'var(--NS)'};color:${delAsk==='notes-all'?'#fff':'var(--ink)'}" data-delall="1">${delAsk==='notes-all'?'Confirm: delete '+a.length+' notifications':'Delete all shown ('+a.length+')'}</button>`:''}</div>
 <div class="list">${a.map(n=>`<div class="it ${n.ts>rt?'unread':''}"><span class="tag" style="background:var(--${n.kind==='late'||n.kind==='aconex'?'D':n.kind==='just'?'UR':n.kind==='order'?'gold':'pri'})">${esc(n.kind.slice(0,3))}</span><div><div class="t">${refLinks(n.text)}</div><div class="m"><span class="n">${new Date(n.ts).toLocaleString('en-GB')}</span>${delBtn('notes',n,1)}</div></div></div>`).join('')||'<p class="cnt" style="padding:12px 0">None</p>'}</div>${olderBtn('notes')}</section>`;
}
// ---------- sources & sync
// ---------- changes made in the app: approval by the manager, then kept until the Excel log shows them
const HAS_AUTOSYNC=()=>!!COL.settings.find(s=>s.id==='autosync');
const chgPending=()=>COL.chg.filter(c=>c.st==='pending').sort((a,b)=>a.ts-b.ts);
const chgBehind=()=>COL.chg.filter(c=>c.st==='approved'&&!c.excelOk).sort((a,b)=>a.ts-b.ts);
async function chgDecide(id,ok){if(!isMgr())return;const c=COL.chg.find(x=>x.id===id);if(!c||c.st!=='pending')return;
 if(!ok){await save('chg',{...c,st:'rejected',ap:myPid()||'',apAt:Date.now()});audit('Change rejected ('+c.kind.toUpperCase()+')',c.item,'',(c.diffs||[]).join(' · ').slice(0,200));note('chgr'+c.id,'chg',`Not approved: ${c.item} — ${(c.diffs||[]).join(' · ').slice(0,160)}`,c.item,[c.by,'mgr']);return}
 const L=c.kind==='e1'?E1ALL:E2ALL,cur=L.find(x=>x.id===c.docId);
 if(c.type==='del'){if(cur)await del(c.kind,c.docId)}
 else if(c.type==='new'||!cur)await save(c.kind,{...c.doc,ts:Date.now(),by:c.by,src:'app (approved)'});
 else{const base=toDoc(cur,c.kind,cur._k||cur.k),pk={};(c.fields||[]).forEach(f=>pk[f]=c.doc[f]===undefined?null:c.doc[f]);await save(c.kind,{...base,...pk,id:c.docId,ord:cur.ord,ts:Date.now(),by:c.by,src:'app (approved)'})}
 await save('chg',{...c,st:'approved',ap:myPid()||'',apAt:Date.now()});audit('Change approved ('+c.kind.toUpperCase()+')',c.item,'',(c.diffs||[]).join(' · ').slice(0,200));
 note('chga'+c.id,'chg',`Approved: ${c.item} — ${(c.diffs||[]).join(' · ').slice(0,160)}.${HAS_AUTOSYNC()?' Document Control: update the Excel '+c.kind.toUpperCase()+' log too.':''}`,c.item,[c.by,'log','mgr'])}
function chgCard(){const P=chgPending(),B=chgBehind(),M=isMgr(),me=myPid();if(!P.length&&!B.length)return '';
 const row=(c,act)=>`<div class="it"><span class="tag" style="background:var(--${c.type==='del'?'D':c.type==='new'?'A':'UR'})">${c.kind.toUpperCase()}</span><div><div class="t">${esc(c.item)} <span class="cnt" style="margin:0">· ${c.type==='new'?'new item':c.type==='del'?'delete':'edit'}</span></div><div class="m"><span>${esc(first(pName(c.by))||'—')}</span><span>${new Date(c.ts).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</span></div><div class="cnt" style="margin:4px 0 0;color:var(--ink)">${(c.diffs||[]).map(esc).join('<br>')}</div>${act}</div></div>`;
 return `<div class="card" style="margin-bottom:14px;border-inline-start:4px solid var(--brand)"><h3 style="margin-top:0">Changes made in the app</h3><p class="cnt" style="margin:0 0 6px">The Excel logs are the master. A change made here goes to the manager first; once approved it shows in the app and stays until the Excel log has it too.</p>
 ${P.length?`<p style="font-weight:600;margin:10px 0 0">Waiting for approval <span class="pill n">${P.length}</span></p><div class="list flat">${P.map(c=>row(c,M?`<div class="act"><button type="button" class="btn sm" data-chgok="${esc(c.id)}">✓ Approve</button><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-chgno="${esc(c.id)}">✕ Reject</button></div>`:c.by===me?'<div class="cnt">Waiting for the manager.</div>':'')).join('')}</div>`:''}
 ${B.length?`<p style="font-weight:600;margin:12px 0 0">Approved — not in the Excel log yet <span class="pill n">${B.length}</span></p><div class="list flat">${B.map(c=>row(c,`<div class="act">${M||canEditLog()?`<button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-chgdone="${esc(c.id)}">Done in Excel</button>`:''}</div>`)).join('')}</div><p class="cnt">The automatic sync keeps these until the Excel log shows the same values, then clears them by itself.</p>`:''}</div>`}
// ---------- "Sync now": asks GitHub to run the OneDrive sync straight away.
// The GitHub key is kept in Firebase (secrets/gh): only managers and Document Control can read it, only managers can change it.
const GH_REPO='ahmedhassan015/vcc-tracker';let syncBusy=0,myReq=0;
const syncReq=()=>COL.settings.find(x=>x.id==='syncreq');
async function syncNow(){if(!HOSTED||!DB)return;if(!canEditLog()){flash('Only Document Control and managers can start a sync.');return}if(VIEWAS){flash('Viewing as someone else — press Exit first.');return}
 const r=syncReq();if(Date.now()-syncBusy<60000||(r&&Date.now()-r.ts<60000)){flash('A sync was just started — give it a minute.');return}syncBusy=Date.now();
 let key='';try{const d=await DB.collection('secrets').doc('gh').get();key=d.exists?String((d.data()||{}).token||''):''}catch(e){}
 if(!key){syncBusy=0;flash(isMgr()?'Add the GitHub key first: Sources & sync → "Sync now" button.':'The manager has not added the GitHub key yet.');return}
 try{const res=await fetch('https://api.github.com/repos/'+GH_REPO+'/actions/workflows/sync.yml/dispatches',{method:'POST',headers:{Authorization:'Bearer '+key,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},body:JSON.stringify({ref:'main'})});
  if(res.status===204){myReq=Date.now();await save('settings',{id:'syncreq',ts:myReq,by:myPid()||''});setTimeout(hdrIcons,100);flash('Sync started — the logs update in about a minute.');render();return}
  syncBusy=0;flash(res.status===401||res.status===403?'GitHub refused the key (expired or without Actions permission). The manager can add a new one in Sources & sync.':'GitHub did not accept the request ('+res.status+'). Try again in a minute.')}
 catch(e){syncBusy=0;flash('Could not reach GitHub — check your connection.')}}
function syncNowBox(){if(!HOSTED||!canEditLog())return '';const r=syncReq(),s=COL.settings.find(x=>x.id==='autosync')||{},run=r&&r.ts>(s.lastRun||0)&&Date.now()-r.ts<10*6e4;
 const meta=COL.settings.find(x=>x.id==='ghkey');
 return `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0 10px"><button type="button" class="btn r" data-syncnow="1">⟳ Sync now</button><span class="cnt">${run?'Running… started '+new Date(r.ts).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+(r.by?' by '+esc(first(pName(r.by))):''):r?'Last started by hand '+new Date(r.ts).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})+(r.by?' by '+esc(first(pName(r.by))):''):'Runs the sync now, besides the automatic runs.'}</span></div>
 ${isMgr()?`<details style="margin:0 0 10px"><summary class="cnt" style="cursor:pointer">GitHub key for this button ${meta&&meta.set?'· saved '+fd(meta.on)+(meta.exp?' · expires '+fd(meta.exp):''):'· <b class="late">not added yet</b>'}</summary><form class="f" id="ghkf" style="margin-top:8px" autocomplete="off"><label class="w">Fine-grained token (only the vcc-tracker repository, Actions: Read and write). It is kept in Firebase where only managers and Document Control can read it; it is never shown again.<input name="token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…" required></label><label>Expires on<input type="date" name="exp"></label><div style="align-self:end;display:flex;gap:8px"><button class="btn r" type="submit">Save key</button>${meta&&meta.set?'<button type="button" class="btn" style="background:var(--NS);color:var(--ink)" data-ghdel="1">Remove key</button>':''}</div></form></details>`:''}`}
// ---------- backup: weekly automatic copy (GitHub → Synology) and a download button for managers
const BK_COLS=['people','members','settings','posts','just','notes','audit','nummap','mails','targets','tasks','updates','actions','kpi','e1_packed','e2_packed','rfi','rfiblob','xer','boq','ir','tko','cert','acx','chg','mtgs','tpl'];
let BKBUSY=false;
async function backupDownload(){if(!isMgr()||!HOSTED||!DB||BKBUSY)return;if(VIEWAS){flash('Viewing as someone else — press Exit first.');return}BKBUSY=true;render();
 try{if(!window.JSZip)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
  const z=new JSZip(),D={};let docs=0;
  for(let i=0;i<BK_COLS.length;i++){const n=BK_COLS[i];flash(`Backup: reading ${n} (${i+1}/${BK_COLS.length})…`);try{const s=await DB.collection(n).get();D[n]=s.docs.map(d=>({...d.data(),__id:d.id}));docs+=D[n].length;z.file('data/'+n+'.json',JSON.stringify(D[n]))}catch(e){D[n]=[]}}
  const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));let xl=0,att=0;
  for(const k of ['e1','e2']){const h=(D.tpl||[]).find(x=>x.__id===k);if(!h)continue;let b='';for(let i=0;i<(h.n||1);i++){const c=(D.tpl||[]).find(x=>x.__id===k+'_'+i);if(!c){b='';break}b+=c.b||''}if(b){z.file('files/'+k.toUpperCase()+'_Log.xlsx',b64(b));xl++}}
  const bl=new Map((D.rfiblob||[]).map(x=>[x.__id,x.b||''])),safe=s=>String(s||'').replace(/[\\/:*?"<>|]+/g,'_').trim().slice(0,120)||'file';
  for(const r of D.rfi||[])for(const f of r.files||[]){let b='';for(let i=0;i<(f.n||1);i++){const c=bl.get(f.id+'_'+i);if(c==null){b='';break}b+=c}if(b){z.file('files/RFI/'+safe(r.no||r.id)+'/'+safe(f.name),b64(b));att++}}
  z.file('README.txt',`VCC Tracker backup — Civil Defense Building 811024 — ${fd(TODAY)}\n\ndata/   every record of the app (${docs} records). Private chats are not included.\nfiles/  E1 and E2 Excel logs as last synced, and the RFI attachments.\n\nThis copy is not password-protected: keep it on the Synology or another safe place.\n`);
  z.file('manifest.json',JSON.stringify({day:TODAY,ts:Date.now(),by:myPid()||'',collections:Object.fromEntries(BK_COLS.map(n=>[n,(D[n]||[]).length])),excel:xl,attachments:att}));
  flash('Backup: packing…');const blob=await z.generateAsync({type:'blob',compression:'DEFLATE'});
  const dl=await window.claude?.use('downloads');if(!dl)throw new Error('downloads');await dl.save({filename:'vcc-backup-'+TODAY+'.zip',data:blob});
  audit('Backup downloaded',String(docs)+' records','',xl+' Excel logs, '+att+' attachments');flash(`Backup saved — ${nf(docs)} records, ${xl} Excel logs, ${att} attachments.`)}
 catch(e){flash('Could not make the backup — check your connection and try again.')}finally{BKBUSY=false;render()}}
function backupCard(){if(!HOSTED||!isMgr())return '';const s=COL.settings.find(x=>x.id==='backup'),age=s?(Date.now()-s.ts)/864e5:null,late=s&&age>8.5;
 return `<div class="card" style="margin-bottom:14px${late?';border-inline-start:4px solid var(--D)':''}"><h3 style="margin-top:0">Backup</h3>
 <p class="cnt" style="margin:0 0 8px">Every week an encrypted copy of all the project data (logs, RFIs and their files, IRs, certificates, tasks, team, settings — not the private chats) is made on GitHub, and the Synology downloads it.</p>
 <p style="margin:0 0 10px">${s?`Last weekly backup: <b>${fd(s.day)}</b> · ${nf(s.docs||0)} records · ${nf(s.attachments||0)} attachments${late?' · <b class="late">more than a week ago</b>':''}`:'<span class="cnt">No weekly backup yet — it starts once the BACKUP_PASS secret is added on GitHub.</span>'}</p>
 <button type="button" class="btn r" data-bkdl="1" ${BKBUSY?'disabled':''}>${BKBUSY?'Making the backup…':'⬇ Download backup now'}</button> <span class="cnt">A .zip on this device, for an extra copy.</span></div>`}
function syncStatus(){const s=COL.settings.find(x=>x.id==='autosync');if(!s)return `<div class="card" style="margin-bottom:14px"><h3 style="margin-top:0">Automatic sync from OneDrive</h3><p class="cnt" style="margin:0">Not set up yet. Once the OneDrive links and the Firebase key are added on GitHub, the E1 and E2 logs update here every 15 minutes.</p></div>`;
 const ago=m=>m<1?'just now':m<60?Math.round(m)+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' days ago',mins=(Date.now()-(s.lastRun||0))/6e4;
 const ln=k=>{const r=s[k]||{};return `<li class="${r.ok?'':'hi'}"><b class="n">${r.ok?'✓':'!'}</b><p>${k.toUpperCase()} ${r.ok?`— ${nf(r.rows||0)} rows · last run: ${nf(r.add||0)} new, ${nf(r.chg||0)} changed, ${nf(r.del||0)} removed${r.behind?` · ${r.behind} approved app change(s) not in Excel yet`:''}`:`— <span class="late">${esc(r.msg||'not synced')}</span>${r.detail&&isMgr()?`<details><summary class="cnt" style="cursor:pointer">Technical details</summary><ul class="cnt" style="margin:4px 0 0;padding-inline-start:18px">${r.detail.map(d=>`<li>${esc(d)}</li>`).join('')}</ul></details>`:''}`}</p></li>`};
 const stale=mins>75;
 return `<div class="card" style="margin-bottom:14px${stale||!(s.e1||{}).ok||!(s.e2||{}).ok?';border-inline-start:4px solid var(--D)':''}"><h3 style="margin-top:0">Automatic sync from OneDrive</h3>${syncNowBox()}<p class="cnt" style="margin:0 0 6px">Every 15 minutes. Last run <b>${ago(mins)}</b>${s.lastOk?` · last good sync ${ago((Date.now()-s.lastOk)/6e4)}`:''}.</p>${stale?'<div class="msg" style="color:var(--D)">The sync has not run for more than an hour. Open GitHub → vcc-tracker → Actions and check that "Sync from OneDrive" is enabled.</div>':''}<ul class="al">${ln('e1')}${ln('e2')}</ul>${!(s.e1||{}).ok||!(s.e2||{}).ok?'<p class="cnt">If a link stopped working: make a new "Anyone with the link — can view" link in OneDrive, then on GitHub open vcc-tracker → Settings → Secrets and variables → Actions, and update E1_URL or E2_URL.</p>':''}</div>`}
const syncLine=()=>{const s=COL.settings.find(x=>x.id==='autosync');if(!s||!s.lastOk)return '';const m=(Date.now()-s.lastOk)/6e4;return `<p class="cnt" style="margin:0 0 8px">🟢 Last update from the Excel logs: <b>${new Date(s.lastOk).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</b> (${m<1?'just now':m<60?Math.round(m)+' min ago':Math.round(m/60)+' h ago'})</p>`};
const syncAlarm=()=>{const s=COL.settings.find(x=>x.id==='autosync');if(!s||!(isMgr()||canEditLog()))return '';const bad=(Date.now()-(s.lastRun||0))/6e4>75||!(s.e1||{}).ok||!(s.e2||{}).ok;return bad?`<div class="msg" style="border-inline-start:4px solid var(--D)">⚠ The automatic sync from OneDrive has a problem. <a href="#sync" style="color:var(--pri);font-weight:600">See Sources &amp; sync →</a></div>`:''};
function vSync(){
 const R=runAcx(),re=revErrors(),nn=E1.filter(x=>!x.no),st=[['Live E1 / E2 log',LIVE.e1&&LIVE.e2?1:0,'Kept in the app. Edited directly by Document Control, or synced from an uploaded Excel log. Export any time.'],['Aconex',0,'Postponed. Document Control records the Aconex codes and dates in the E1/E2 logs, so the logs are the single source.'],['Primavera P6 (XER)',XER?1:0,XER?'Loaded for comparison; planned dates come from '+(planSrc()==='xer'?'the XER':'the logs')+'.':'Optional: upload the XER to compare it with the logs, or to take the planned dates from it.'],['DataInsert (PO, MR, vendors)',0,'Needs an export or access to DataInsert.'],['SharePoint / OneDrive (automatic sync)',0,'Needs an app registration in Microsoft Entra by IT, plus a small server to read the files.'],['Outlook / Microsoft 365',0,'Later, through the same app registration, to send delay emails.'],['WhatsApp',0,'Needs a WhatsApp Business account.']];
 return `<section class="sec"><h2>Sources & sync</h2><p class="lead">${esc(SRC)}. The online Excel logs (E1 and E2 on OneDrive) are the master: the app follows them. A change made in the app goes to the manager for approval first.</p>${syncStatus()}${backupCard()}${chgCard()}
 <div class="grid two">${['e1','e2'].map(k=>{const docs=COL[k]||[],last=docs.reduce((a,d)=>d.ts>(a?a.ts:0)?d:a,null);return `<div class="card"><h3>${k==='e1'?'E1 — shop drawings':'E2 — material submittals'} <span class="pill">${LIVE[k]?'Live':'Not started'}</span></h3><div class="row"><span>Items</span><span class="n">${nf((k==='e1'?E1:E2).length)}</span></div><div class="row"><span>Last change</span><span class="n">${last?new Date(last.ts).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})+' · '+esc(pName(last.by)):'—'}</span></div><div class="row"><span>Last source</span><span>${last?esc(last.src||''):'bundled copy 07-12-2026'}</span></div><div class="act">${exportBtns(k)}</div></div>`}).join('')}</div>
 ${canEditLog()&&DB&&(!LIVE.e1||!LIVE.e2)?`<div class="msg" style="margin-top:12px">One time only: upload today's E1 and E2 logs below (each on its own)${HOSTED?'. The data and the Excel layout are kept in the database, behind sign-in.':', or start a log from the 07-12-2026 copy.'} ${HOSTED?'':['e1','e2'].filter(k=>!LIVE[k]).map(k=>`<button type="button" class="btn sm" data-startlive="${k}">Start ${k.toUpperCase()} from the 07-12 copy</button>`).join(' ')}</div>`:''}
 <form class="f" onsubmit="return false" style="margin-top:14px"><label class="w">Sync from Excel — upload the E1 or E2 log after editing it<input type="file" id="syncfile" accept=".xlsx" ${canEditLog()&&DB?'':'disabled'}></label><p class="w cnt" style="margin:0">Document Control can edit drawings and materials straight in the app, or keep working in Excel and upload the log here. You see every change before it is applied, and each sync is recorded in the audit log. ${canEditLog()?'':'Only the manager or document control can sync.'}</p><div class="w cnt" id="syncmsg">${esc(SYNCMSG)}</div></form>${syncCard()}</section>
 ${ACX_ON?` <section class="sec"><h2>Aconex (Document Register)</h2><p class="lead">In Aconex open Documents → Document Register, search the project, then Export to Excel, and upload the file here. The app never writes to Aconex.</p>
 <div class="card"><div class="m">${R.date?`Last read <b class="n">${fd(R.date)}</b> · ${esc(R.file)} · ${nf(R.total)} rows`:'No Aconex export uploaded yet.'}</div>
 <form class="f" style="margin:12px 0 0;box-shadow:none" onsubmit="return false"><label class="w">Upload Aconex export (.xlsx)<input type="file" id="acxfile" accept=".xlsx,.xls,.csv"></label><div class="w cnt">${esc(ACXMSG)}</div></form>
 <div class="kp" style="margin-top:12px"><div><b>${R.same}</b><span>Same</span></div><div class="${R.diff.length?'hot':''}"><b>${R.diff.length}</b><span>Differs</span></div><div><b>${R.nf.length}</b><span>Submitted in log, not on Aconex</span></div><div><b>${R.onlyA.length}</b><span>On Aconex, not in log</span></div><div><b>${R.term}</b><span>Terminated (excluded)</span></div></div></div></section>
`:''}
 ${xerCard()}
 <section class="sec"><h2>Pipeline</h2><div class="chips">${['Edit in app or sync Excel','Validate & preview','Calculate status from latest revision','Check targets','Raise alerts, posts & audit'].map((s,i)=>`<span class="chip">${i+1}. ${s}</span>`).join('')}</div><p class="cnt">Runs every time the log changes, for everyone who has the page open.</p></section>
 ${R.diff.length?`<section class="sec"><h2>Differences <span class="pill n">${R.diff.length}</span></h2><div class="list">${R.diff.slice(0,150).map(d=>`<div class="it tap" role="button" tabindex="0" data-e1="${d.x._i}">${tag(d.a.c)}<div><div class="t">${esc(d.x.no)} — ${esc(d.x.t)}</div><div class="m"><span>Log: <b>${esc(d.ec)}</b> Rev ${pad((e1last(d.x)||[0])[0])}</span><span>Aconex: <b>${esc(d.a.c)}</b> Rev ${pad(d.a.rev)}</span><span>${esc(gName(d.x.g))}</span></div></div></div>`).join('')}</div></section>`:''}
 ${R.onlyA.length?`<section class="sec"><h2>On Aconex, not in E1 <span class="pill n">${R.onlyA.length}</span></h2><p class="lead">Often an old number. Add a line to the number mapping in Settings to match it.</p><div class="list">${R.onlyA.slice(0,80).map(a=>`<div class="it">${tag(a.c==='T'?'D':a.c)}<div><div class="t"><code>${esc(a.no)}</code> ${esc(a.title||'')}</div><div class="m">Rev ${pad(a.rev)}</div></div></div>`).join('')}</div></section>`:''}
 <section class="sec"><h2>Log errors <span class="pill n">${re.length+nn.length}</span></h2><div class="list">${nn.map(x=>`<div class="it tap" role="button" tabindex="0" data-e1="${x._i}">${tag('D')}<div><div class="t">${esc(x.t)}</div><div class="m">Document number formula is broken in the log (${esc(x.err)}) · ${esc(gName(x.g))}</div></div></div>`).join('')}${re.map(e=>`<div class="it tap" role="button" tabindex="0" data-e1="${e.x._i}">${tag('C')}<div><div class="t">${esc(e.x.no)}</div><div class="m">Rev ${pad(e.b[0])} submitted <b class="n">${fd(e.b[1])}</b> before Rev ${pad(e.a[0])} <b class="n">${fd(e.a[1])}</b></div></div></div>`).join('')||''}${re.length+nn.length?'':'<p class="cnt" style="padding:12px 0">None</p>'}</div></section>
 <section class="sec"><h2>Integration status</h2><div class="list">${st.map(s=>`<div class="it"><span class="tag" style="background:var(--${s[1]?'A':'NS'});color:${s[1]?'#fff':'var(--ink)'}">${s[1]?'✓':'—'}</span><div><div class="t">${s[0]} · <span class="${s[1]?'ok':'no'}">${s[1]?'Working':'Not connected'}</span></div><div class="m">${s[2]}</div></div></div>`).join('')}</div></section>`;
}
// ---------- settings
function myAccess(){const p=person(myPid());if(!p)return '';const pg=pagesOf(p),all=pg==='*';
 return `<section class="sec"><h2>My access</h2><p class="lead">Set by the manager. Ask the manager if you need to see something else.</p><div class="card"><table class="t"><tbody>
 <tr><th style="width:38%">Name</th><td>${esc(p.n)}</td></tr><tr><th>Position</th><td>${esc(p.title||'—')}</td></tr><tr><th>Role</th><td>${esc(p.role)}</td></tr>
 <tr><th>Disciplines</th><td>${seesAll(p)||!scopedMe()?'All disciplines':esc((p.d||[]).map(gName).join(', ')||'None yet')}</td></tr>
 <tr><th>Duties</th><td>${esc(dutiesOf(p).map(k=>(DUTIES.find(d=>d[0]===k)||[k,k])[1]).join(', ')||'—')}</td></tr>
 <tr><th>Pages</th><td>${all?'Every page':esc(pg.filter(k=>ROUTES[k]||k==='disc').map(pageLabel).join(', '))}</td></tr>
 <tr><th>Email</th><td>${esc(p.email||'—')}</td></tr></tbody></table></div></section>`}
function vSettings(){
 const S=SET(),off=S.off||{},M=isMgr(),ro=M?'':'disabled';
 return `${canViewAs()&&!VIEWAS?`<section class="sec"><h2>Test the app as someone else</h2><p class="lead">See exactly what a team member sees — their menu, disciplines and pages. Read-only: nothing is saved while you do this.</p><div class="card"><div class="act" style="margin:0;gap:10px;align-items:center"><select id="viewasSel" style="height:44px;border:1px solid var(--line);border-radius:10px;padding:0 10px;min-width:240px;background:var(--bg)">${PPL().filter(p=>p.id!==myPid()).map(p=>`<option value="${esc(p.id)}">${esc(p.n)} · ${esc(p.role)}${(p.d||[]).length?' · '+esc(p.d.map(gName).join(', ')):''}</option>`).join('')}</select><button type="button" class="btn r" data-viewas="pick">👁 View as</button></div><p class="cnt" style="margin:8px 0 0">For a full test account with every permission, add a person with the <b>Developer</b> role and their own email (+ Add team member).</p></div></section>`:''}<section class="sec"><h2>Settings</h2>${dbNote()}${whoAmI()}${!M?'<p class="cnt">Only the manager can change settings. You can link yourself to your name with “This is me”.</p>':''}</section>
 ${myPid()?(()=>{const me=person(myPid());return `<section class="sec"><h2>My WhatsApp</h2><p class="lead">Link your WhatsApp so the team can notify you there when a new message is waiting for you in the app.</p><div class="card"><form class="f" id="myw" style="box-shadow:none;border:0;padding:0;margin:0"><label>WhatsApp number (with country code)<input name="mobile" value="${esc(me.mobile||'')}" placeholder="+966 5x xxx xxxx" inputmode="tel" maxlength="30"></label><label style="display:flex;gap:8px;align-items:center;align-self:end;font-size:14px;color:var(--ink)"><input type="checkbox" name="wa" ${me.wa===false?'':'checked'} style="width:20px;height:20px"> Notify me on WhatsApp</label><div style="align-self:end;display:flex;gap:8px;flex-wrap:wrap"><button class="btn r" type="submit">Save</button>${waNum(me.mobile)?`<a class="btn sm" style="background:#1f8f4e;height:44px" href="https://wa.me/${waNum(me.mobile)}?text=${encodeURIComponent('Test from the Technical Office Control Center ✓')}" target="_blank" rel="noopener">Test my number</a>`:''}</div></form><p class="cnt" style="margin:8px 0 0">${waNum(me.mobile)?(me.wa===false?'Notifications are off.':'✓ Linked: '+esc(me.mobile)):'Not linked yet.'}</p></div></section>`})():''}
 ${M?`<section class="sec"><h2>People & access</h2><p class="lead">The role decides which pages a person sees; engineers and back-office see only their own disciplines in the logs. Disciplines: ${ALLG.join(', ')}.</p>
 <div class="card" style="margin-bottom:14px"><h3>How the team signs in</h3>${HOSTED?`<p class="cnt" style="margin:0 0 8px">Write the person's email on their row, then press <b>Create login</b>. They get an email with a link to set their own password, and then sign in on this site with their email and password. Only people you create a login for can open the site.</p>`:`<p class="cnt" style="margin:0 0 8px">Each person signs in with their own Claude account — no separate username or password is kept in this app. 1) Share this page with the person's email from the Share menu (top right). 2) They open the link and sign in. 3) If their email matches the one below they are recognised at once; otherwise they press “This is me” on their row and you approve it here. Until then they see the page as a Viewer.</p>`}
 <div class="scroll"><table class="t"><thead><tr><th>Role</th><th>Pages</th></tr></thead><tbody>${ROLES.map(r=>`<tr><td><b>${r}</b></td><td class="cnt">${ACCESS[r]==='*'?'Everything, including settings, emails, sources and audit':ACCESS[r].map(k=>k==='disc'?'Discipline pages':(ROUTES[k]||[k])[0]).join(' · ')}</td></tr>`).join('')}</tbody></table></div></div>
 <div class="scroll card"><table class="t"><thead><tr><th>Name</th><th>Title</th><th>Role (access)</th><th>Disciplines</th><th>Duties</th><th>Email</th><th>WhatsApp mobile</th><th>Sign-in</th></tr></thead><tbody>${PPL().map(p=>{const me=p.uid&&p.uid===ME;
  const sg=HOSTED?(p.uid?(me?'<span class="ok">✓ This is you</span>':'<span class="ok">✓ Signed in before</span>'+(M?` <button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-punlink="${esc(p.id)}" title="Remove the account link, as if this person was just added">Unlink</button>`:'')):'')+(M&&p.email&&!(me)?` <button type="button" class="btn sm" data-mklogin="${esc(p.id)}">${(COL.members||[]).some(x=>x.id===p.email.toLowerCase())?'Resend password link':'Create login'}</button>`:M&&!p.email?'<span class="cnt">Add an email first</span>':''):p.uid?(me?'<span class="ok">✓ This is you</span>':`<span class="ok">✓ Linked</span>${M?` <button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-unlink="${esc(p.id)}">Unlink</button>`:''}`):p.claim?(M?`<span class="late">Request</span> <button type="button" class="btn sm" data-capp="${esc(p.id)}">Approve</button> <button type="button" class="btn sm" style="background:var(--D)" data-crej="${esc(p.id)}">Reject</button>`:p.claim===ME?'<span class="cnt">Waiting for manager</span>':'<span class="cnt">Request pending</span>'):(ME&&!myPid()||IS_OWNER&&!p.uid&&p.role==='Manager'?`<button type="button" class="btn sm" data-meis="${esc(p.id)}">This is me</button>`:p.email?'<span class="cnt">By email</span>':'<span class="cnt">Not linked</span>');
  return `<tr data-pid="${esc(p.id)}"><td><input data-pf="n" value="${esc(p.n)}" ${ro}></td><td><input data-pf="title" value="${esc(p.title||'')}" ${ro}></td><td><select data-pf="role" ${ro}>${ROLES.map(r=>`<option ${p.role===r?'selected':''}>${r}</option>`).join('')}</select></td><td style="min-width:190px">${dpreSel(p.d,`data-pdp="${esc(p.id)}" ${ro}`)}</td><td style="min-width:170px">${DUTIES.map(([k,l])=>`<label style="display:flex;gap:6px;align-items:center;font-size:12.5px;white-space:nowrap"><input type="checkbox" data-pduty="${esc(p.id)}" value="${k}" ${dutiesOf(p).includes(k)?'checked':''} ${ro} style="width:16px;height:16px;min-width:0">${l}</label>`).join('')}</td><td><input data-pf="email" type="email" value="${esc(p.email||'')}" placeholder="name@company.com" ${ro}>${(d=>d?`<div class="cnt late" style="margin:3px 0 0">Same email as ${esc(d.n)} — remove it from one of them</div>`:'')(dupEmail(p.email,p.id))}</td><td><input data-pf="mobile" value="${esc(p.mobile||'')}" placeholder="+966 5x xxx xxxx" ${ro}></td><td style="white-space:nowrap">${sg}${M?` <button type="button" class="btn sm" data-pedit="${esc(p.id)}">Edit access</button>`:''}${Array.isArray(p.pages)?' <span class="tag" style="background:var(--UR)">custom pages</span>':''}${M?` <button type="button" class="btn sm" style="background:var(--D)" data-pdel="${esc(p.id)}" aria-label="Remove ${esc(p.n)}">✕</button>`:''}</td></tr>`}).join('')||'<tr><td colspan="8" class="cnt">No team members yet.</td></tr>'}</tbody></table></div>
 ${M&&HOSTED&&colLive.people&&!COL.people.length?`<div class="msg" style="margin-top:12px">The team list is empty on this site. <button type="button" class="btn sm" data-seedteam="1">Add the 9 team members</button> (same names, roles and disciplines as before — add their emails after).</div>`:''}${M?`<div style="margin-top:12px"><button type="button" class="btn r" data-padd="1">+ Add team member</button> <span class="cnt">Set the position, access, disciplines and duties, and create the login in one step.</span></div>`:''}</section>
 <section class="sec"><h2>Submission targets</h2><p class="lead">By default the target is the planned submission date from the log (P6). Set a number of days to bring targets earlier for a discipline. Per-drawing targets are set from the drawing details.</p><div class="kp">${ALLG.map(g=>`<div><span>${esc(gName(g))}</span><input type="number" min="0" max="120" data-off="${g}" value="${esc(off[g]||0)}" ${ro} style="width:100%;height:40px;margin-top:6px;border:1px solid var(--line);border-radius:8px;background:var(--bg);padding:0 8px"> <span>days earlier</span></div>`).join('')}</div></section>
 ${ACX_ON?` <section class="sec"><h2>Number mapping (old → new)</h2><p class="lead">Approved by Document Control. Each line replaces part of an Aconex number before matching, for old numbering such as MASAR-…-CDC.</p>
 <div class="list">${COL.nummap.map(m=>`<div class="it"><span class="tag" style="background:var(--pri)">↔</span><div><div class="t"><code>${esc(m.old)}</code> → <code>${esc(m.nw)}</code></div><div class="m"><span>${esc(pName(m.by))}</span>${isDC()?`<button type="button" class="btn sm" data-nmdel="${esc(m.id)}">Delete</button>`:''}</div></div></div>`).join('')||'<p class="cnt" style="padding:12px 0">None</p>'}</div>
 ${isDC()?`<form class="f" id="nmf" style="margin-top:12px"><label>Old part<input name="old" required maxlength="80"></label><label>New part<input name="nw" required maxlength="80"></label><div style="align-self:end"><button class="btn r" type="submit">Add</button></div></form>`:''}</section>
`:''}
 <section class="sec"><h2>Status codes</h2><div class="card"><table class="t"><tbody>${[['A','Approved','Counted as approved'],['B','Approved as noted','Counted as approved'],['C','Revise & resubmit','Needs resubmission'],['D','Rejected','Needs resubmission'],['UR','Under review','Submitted, waiting for consultant'],['NS','Not submitted','Remaining']].map(r=>`<tr><td>${tag(r[0])}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div></section>
 <section class="sec"><h2>Notification rules</h2><div class="scroll card"><table class="t"><thead><tr><th>When</th><th>Who</th><th>Channel</th><th>Status</th></tr></thead><tbody>${[['Item passes its target, not submitted','Owner','Issues post, notification, email draft','Active'],['Late item, no justification after 24 h','Owner and document control','Email draft','Active'],['Late item, no justification after 48 h','Manager','Dashboard, notification','Active'],['Approved A/B with no PO','Procurement, manager','Issues post, email draft','Active'],['Expected delivery passed','Procurement, manager','Email','Needs DataInsert'],['Daily summary','Manager','WhatsApp / email','Copy from the dashboard snapshot']].map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td class="cnt">${r[3]}</td></tr>`).join('')}</tbody></table></div></section>
 <section class="sec"><h2>Email templates</h2><p class="lead">Fields: {Name} {DocNo} {Title} {Target} {Days} {Status} {By} {Count} {List} {Manager}</p>${Object.keys(TPL).map(k=>{const tp=tpl(k);return `<form class="f tplf" data-tpl="${k}"><label class="w">${k} — subject<input name="s" value="${esc(tp.s)}" ${ro}></label><label class="w">Body<textarea name="b" style="height:150px" ${ro}>${esc(tp.b)}</textarea></label>${M?'<div><button class="btn" type="submit">Save template</button></div>':''}</form>`}).join('')}
 <h3 style="margin-top:18px">Your own templates</h3><p class="cnt">Any email you send often — reminders, requests, meeting notes. Fields: {Name} {Manager} {Date} {Project} {Discipline} {Role}. Use them from Delay emails → “Write from a template”.</p>
 ${(S.ctpl||[]).map(c=>`<form class="f ctplf" data-ct="${esc(c.id)}"><label>Template name<input name="n" value="${esc(c.n)}" maxlength="60" ${ro}></label><label class="w">Subject<input name="s" value="${esc(c.s)}" maxlength="200" ${ro}></label><label class="w">Body<textarea name="b" style="height:150px" maxlength="3000" ${ro}>${esc(c.b)}</textarea></label>${M?`<div class="act"><button class="btn" type="submit">Save template</button><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink);height:44px" data-ctdel="${esc(c.id)}">Delete</button></div>`:''}</form>`).join('')||'<p class="cnt">None yet.</p>'}
 ${M?'<button type="button" class="btn r" data-ctnew="1">+ New email template</button>':''}</section>`:myAccess()}`;
}
function vAudit(){
 const a=COL.audit.slice().sort((x,y)=>y.ts-x.ts).slice(0,300);
 return `<section class="sec"><h2>Audit log</h2><p class="lead">Every change with who, source, old value, new value and time. There is no edit or delete for these rows in the app.</p>${dbNote()}
 <div class="scroll card"><table class="t"><thead><tr><th>Time</th><th>Who</th><th>Source</th><th>Action</th><th>Item</th><th>Old</th><th>New</th></tr></thead><tbody>${a.map(r=>`<tr><td class="n" style="white-space:nowrap">${new Date(r.ts).toLocaleString('en-GB')}</td><td>${esc(pName(r.who))}</td><td>${esc(r.src)}</td><td>${esc(r.action)}</td><td><code>${esc(r.item)}</code></td><td>${esc(r.old)}</td><td>${esc(r.nw)}</td></tr>`).join('')||'<tr><td colspan="7" class="cnt">None</td></tr>'}</tbody></table></div>${olderBtn('audit')}</section>`;
}
// ---------- online users: each signed-in app says "I'm here" every 3 minutes while it is on screen; managers see the list
const PRES_MS=3*6e4,ONLINE_MS=5*6e4;let presLast=0,presSub=null,PRES=[],presLive=false;
function presBeat(off){if(!HOSTED||!DB||!MYEMAIL||VIEWAS)return;const now=Date.now();if(!off&&now-presLast<6e4)return;presLast=off?0:now;const p=person(myPid())||{};
 DB.collection('presence').doc(lowE(MYEMAIL)).set({e:lowE(MYEMAIL),pid:p.id||'',n:p.n||'',ts:now,off:!!off,dev:/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)?'phone':'computer'}).catch(()=>{})}
setInterval(()=>{if(document.visibilityState==='visible')presBeat()},PRES_MS);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')presBeat();else presBeat(true)});
addEventListener('pagehide',()=>presBeat(true));
setTimeout(function w(){if(MYEMAIL&&DB)presBeat();else setTimeout(w,3000)},3000);
// managers listen only while the page is open, to keep reads low
function presWatch(){const on=route()==='online'&&canSee('online')&&DB&&HOSTED;if(on&&!presSub){presSub=DB.collection('presence').onSnapshot(s=>{PRES=s.docs.map(d=>({...d.data(),id:d.id}));presLive=true;if(route()==='online')render()},()=>{presLive=true})}else if(!on&&presSub){presSub();presSub=null}}
addEventListener('hashchange',presWatch);setInterval(()=>{if(route()==='online'&&!PEND)render()},60000);
const isOn=r=>r&&!r.off&&Date.now()-r.ts<ONLINE_MS;
function vOnline(){setTimeout(presWatch,0);
 const by={};PRES.forEach(r=>by[lowE(r.e)]=r);
 const rows=COL.people.filter(p=>!p.archived).map(p=>({p,r:by[lowE(p.email)]||null}));
 const known=new Set(COL.people.map(p=>lowE(p.email)).filter(Boolean));PRES.filter(r=>!known.has(lowE(r.e))).forEach(r=>rows.push({p:{n:r.n||r.e,role:''},r}));
 rows.sort((a,b)=>(isOn(b.r)?1:0)-(isOn(a.r)?1:0)||((b.r||{}).ts||0)-((a.r||{}).ts||0)||String(a.p.n).localeCompare(b.p.n));
 const n=rows.filter(x=>isOn(x.r)).length;
 const when=ts=>{const d=new Date(ts);return d.toLocaleDateString('en-GB',{day:'2-digit',month:'short'})+' '+d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})};
 return `<section class="sec"><h2>Online users</h2><p class="lead">Who has the app open right now, and when everyone else was last on. Updates every few minutes.</p>
 <div class="kp" style="margin-bottom:12px"><div><b class="n" style="color:#1b7f4b">${n}</b><span>Online now</span></div><div><b class="n">${rows.length}</b><span>Team members</span></div></div>
 ${!presLive?'<p class="cnt">Loading…</p>':`<div class="scroll"><table class="t"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Last seen</th><th>Device</th></tr></thead><tbody>${rows.map(({p,r})=>`<tr><td><b>${esc(short(p.n||'—'))}</b></td><td>${esc(p.role||'')}</td><td>${isOn(r)?'<span style="color:#1b7f4b;font-weight:600">● Online</span>':'<span class="cnt">○ Offline</span>'}</td><td>${r?(isOn(r)?'now':hpAgo(r.ts)+(Date.now()-r.ts<864e5?' ago':'')+` <span class="cnt">· ${when(r.ts)}</span>`):'<span class="cnt">Not since this page was added</span>'}</td><td>${r?esc(r.dev||''):''}</td></tr>`).join('')}</tbody></table></div>`}</section>`}
function vMore(){return `<section class="sec"><h2>More</h2><div class="dg">${Object.keys(ROUTES).filter(k=>!PRIM.includes(k)&&k!=='more'&&canSee(k)).map(x=>`<a class="dc" href="#${x}"><h3>${ROUTES[x][0]}</h3></a>`).join('')}</div>
 ${HOSTED?`<div class="act" style="margin-top:18px;gap:10px">${window.VCC_INSTALL?'<button type="button" class="btn r" data-install="1">📲 Install on this phone</button>':''}<button type="button" class="btn sm" style="background:var(--NS);color:var(--ink);height:44px" data-signout="1">Sign out</button></div>${window.VCC_INSTALL?'':'<p class="cnt">To put the app on your home screen: in Chrome tap ⋮ → <b>Add to Home screen</b> (or <b>Install app</b>). On iPhone: Share → <b>Add to Home Screen</b>.</p>'}`:''}</section>`}

// ---------- private messages: manager <-> each team member (db rule: only the page owner and that member can read a thread)
const DMS={};let chatSel=null,chatMode='msg',lastSent=null,chatOpen=false;const readMark={};
const HOSTED=!!(window.VCC_HOST&&window.VCC_HOST.hosted);
const APP_URL=HOSTED?((window.VCC_CONFIG||{}).appUrl||location.href.split('#')[0]):'https://claude.ai/artifact/2VJayThiGwjhFBnb9qfWrD';
function waNotify(pid,text){const p=person(pid);if(!p)return '';const w=waNum(p.mobile);if(!w)return `<span class="cnt">${esc(first(p.n))} has not linked WhatsApp yet.</span>`;if(p.wa===false)return `<span class="cnt">${esc(first(p.n))} turned WhatsApp notifications off.</span>`;
 const from=IS_OWNER?((mgrP()||{}).n||'the Technical Office Manager'):pName(myPid());
 const msg=`🔔 New message from ${from} in the Technical Office Control Center:\n\n"${text.slice(0,160)}${text.length>160?'…':''}"\n\nOpen: ${APP_URL}`;
 return `<a class="btn sm" style="background:#1f8f4e" href="https://wa.me/${w}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" data-wasent="1">🔔 Notify ${esc(first(p.n))} on WhatsApp</a>`}
function dmSubscribe(uid){if(!DB||!uid||DMS[uid])return;DMS[uid]={msgs:[],meta:{},live:false};
 DB.collection('dm/'+uid+'/m').onSnapshot(s=>{DMS[uid].msgs=s.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>a.ts-b.ts);DMS[uid].live=!(s.metadata&&s.metadata.fromCache);render()},()=>{});
 DB.doc('dm/'+uid).onSnapshot(s=>{DMS[uid].meta=s.exists?{...s.data()}:{};render()},()=>{})}
function dmSync(){if(!DB||!ME)return;if(HOSTED&&colLive.people){const p=person(myPid());if(p&&!IS_OWNER&&p.uid!==ME&&!VIEWAS)save('people',{...p,uid:ME})}if(HOSTED){c2Sync();if(IS_OWNER&&colLive.people)setTimeout(c2Migrate,3000);return}if(IS_OWNER)COL.people.filter(p=>p.uid&&p.uid!==ME).forEach(p=>dmSubscribe(p.uid));else dmSubscribe(ME)}
const threadOf=pid=>{const p=person(pid);return p&&p.uid?DMS[p.uid]:null};
function unreadIn(uid){const T=DMS[uid];if(!T)return 0;const k=IS_OWNER?'mgrRead':'memRead',r=Math.max(T.meta[k]||0,readMark[uid+k]||0);return T.msgs.filter(m=>m.from!==ME&&m.ts>r).length}
function unreadAll(){if(HOSTED)return c2UnreadAll();if(!ME)return 0;if(IS_OWNER)return COL.people.filter(p=>p.uid&&p.uid!==ME).reduce((a,p)=>a+unreadIn(p.uid),0);return unreadIn(ME)}
function markRead(uid){const T=DMS[uid];if(!T||!T.live||!unreadIn(uid))return;const k=IS_OWNER?'mgrRead':'memRead',now=Date.now();readMark[uid+k]=now;DB.doc('dm/'+uid).set({...T.meta,[k]:now}).catch(()=>{})}
function statusText(pid){
 const p=person(pid);if(!p)return '';const nm=first(p.n),lines=[`${nm}, here is your status for ${fd(TODAY)}:`];
 const ds=(p.d&&p.d.length)?p.d:(p.role==='Procurement'?[]:DISC);
 ds.forEach(g=>{const a=E1.filter(x=>x.g===g),b=E2.filter(x=>x.g===g);if(!a.length&&!b.length)return;const ca=count(a,e1s),cb=count(b,x=>x.st);
  const late=lateItems().filter(l=>l.g===g),ur=a.filter(x=>e1s(x)==='UR').map(x=>days(e1last(x)[1],TODAY)||0);
  lines.push('',`*${gName(g)}*`);
  if(a.length)lines.push(`• Shop drawings: ${a.length-(ca.NS||0)} of ${a.length} submitted · A/B ${(ca.A||0)+(ca.B||0)} · UR ${ca.UR||0}${ur.length?' (oldest '+Math.max(...ur)+' days)':''} · C/D ${(ca.C||0)+(ca.D||0)}`);
  if(b.length)lines.push(`• Materials: ${b.length-(cb.NS||0)} of ${b.length} submitted · A/B ${(cb.A||0)+(cb.B||0)} · UR ${cb.UR||0} · C/D ${(cb.C||0)+(cb.D||0)}`);
  if(late.length)lines.push(`• Late against target: ${late.length}`,...late.slice(0,8).map(l=>`   - ${l.key} — ${l.title} (target ${fd(l.target)}, ${l.late} days)`),...(late.length>8?[`   + ${late.length-8} more`]:[]));
  const cd=a.filter(x=>['C','D'].includes(e1s(x)));if(cd.length)lines.push(`• To resubmit (C/D): ${cd.slice(0,6).map(x=>x.no||x.t).join(', ')}${cd.length>6?' …':''}`)});
 if(p.role==='Procurement'){const np=noPOitems();lines.push('',`*Procurement*`,`• Approved materials without PO: ${np.length}`,...np.slice(0,10).map(x=>`   - ${x.t}${x.v?' ('+x.v+')':''}`))}
 const tk=COL.tasks.filter(t=>t.who===pid&&t.st<5);if(tk.length)lines.push('',`*Open tasks: ${tk.length}*`,...tk.slice(0,6).map(t=>`• ${t.title} — due ${fd(t.due)}`));
 return lines.join('\n');
}
function bubble(m,meIsMgr,pid){
 const mine=m.from===ME,who=mine?'You':(meIsMgr?first(pName(pid)):(mgrP()?first(mgrP().n):'Manager'));
 const kindTag=m.kind==='order'?`<span class="pill" style="background:color-mix(in srgb,var(--brand) 20%,transparent)">Order · due ${fd(m.due)} · ${m.st==='done'?'✓ Done':m.st==='ack'?'Acknowledged':'Open'}</span>`:m.kind==='status'?'<span class="pill">Status</span>':'';
 const act=m.kind==='order'&&!mine&&m.st!=='done'?`<div class="act" style="margin-top:6px">${m.st!=='ack'?`<button type="button" data-oack="${esc(m.id)}">Acknowledge</button>`:''}<button type="button" data-odone="${esc(m.id)}">Mark done</button></div>`:'';
 return `<div style="display:flex;justify-content:${mine?'flex-end':'flex-start'};margin:8px 0"><div style="max-width:min(560px,85%);background:${mine?'color-mix(in srgb,var(--pri) 10%,var(--card))':'var(--soft)'};border:1px solid var(--line);border-radius:14px;padding:9px 12px;${m.kind==='order'?'border-inline-start:4px solid var(--brand)':''}"><div class="cnt" style="margin:0 0 3px">${esc(who)} · ${new Date(m.ts).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})} ${kindTag}</div><div data-notr style="white-space:pre-wrap;font-size:14.5px">${refLinks(m.text)}</div>${act}</div></div>`;
}
function composer(pid){
 const bar=lastSent&&lastSent.pid===pid?`<div class="msg" style="margin:12px 0 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>✓ Sent.</span>${waNotify(pid,lastSent.text)}<button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-wadismiss="1">Dismiss</button></div>`:'';
 const modes=IS_OWNER?[['msg','Message'],['status','Discipline status'],['order','Order']]:[['msg','Message']];
 const pre=chatMode==='status'?statusText(pid):'';
 return `${bar}<div class="chips" style="margin-top:12px">${modes.map(([k,l])=>`<button type="button" class="chip ${chatMode===k?'on':''}" data-cmode="${k}">${l}</button>`).join('')}</div>
 <form class="f" id="chatf" data-pid="${esc(pid)}" style="margin:0"><label class="w">${chatMode==='order'?'What needs to be done':chatMode==='status'?'Status (edit before sending)':'Message'}<textarea name="text" required maxlength="4000" style="height:${chatMode==='status'?'220px':'90px'}">${esc(pre)}</textarea></label>${chatMode==='order'?`<label>Due<input type="date" name="due" value="${addDays(TODAY,2)}" required></label>`:''}<div style="align-self:end;display:flex;gap:10px;align-items:center"><button class="btn r" type="submit" style="white-space:nowrap;flex:none;min-width:84px">Send</button><span class="cnt">${chatMode==='status'?'Shift+Enter or Send':'Enter to send · Shift+Enter for a new line'}</span></div></form>`;
}
function vChat(){if(HOSTED)return vChat2();
 if(dbState!=='on')return `<section class="sec"><h2>Messages</h2>${dbNote()}</section>`;
 if(!ME)return `<section class="sec"><h2>Messages</h2><div class="msg">Sign in to Claude to use messages.</div></section>`;
 const intro='<p class="lead">Private: only you and the other person can read a conversation.</p>';
 if(!IS_OWNER){const p=person(myPid());
  if(!p)return `<section class="sec"><h2>Messages</h2>${intro}<div class="msg">Link your account to your name first (Settings → People → “This is me”); once the manager approves, your conversation with the manager appears here.</div></section>`;
  const T=DMS[ME]||{msgs:[]};setTimeout(()=>markRead(ME),400);
  return `<section class="sec"><h2>Messages with ${esc(ownerP()?ownerP().n:'the manager')}</h2>${intro}<div class="card" id="thread" style="max-height:60vh;overflow:auto">${T.msgs.map(m=>bubble(m,false,myPid())).join('')||'<p class="cnt">No messages yet.</p>'}</div>${lastSent&&ownerP()?`<div class="msg" style="margin:12px 0 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>✓ Sent.</span>${waNotify(ownerP().id,lastSent.text)}<button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-wadismiss="1">Dismiss</button></div>`:''}${composer('__me')}</section>`}
 const mine=myPid(),people=PPL().filter(p=>p.uid!==ME&&p.id!==mine);if(!chatSel||!person(chatSel))chatSel=(people[0]||{}).id;
 const sel=person(chatSel),T=sel&&sel.uid?DMS[sel.uid]:null;if(T)setTimeout(()=>markRead(sel.uid),400);
 const list=people.map(p=>{const t=p.uid?DMS[p.uid]:null,u=p.uid?unreadIn(p.uid):0,last=t&&t.msgs.length?t.msgs[t.msgs.length-1]:null,oo=t?t.msgs.filter(m=>m.kind==='order'&&m.st!=='done').length:0;
  return `<button type="button" data-chatsel="${esc(p.id)}" style="display:block;width:100%;text-align:start;border:0;border-bottom:1px solid var(--line);background:${p.id===chatSel?'var(--soft)':'transparent'};padding:10px 12px;${p.id===chatSel?'box-shadow:inset 3px 0 0 var(--brand)':''}"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:14px">${esc(p.n)}</b>${u?`<span class="tag" style="background:var(--brand);color:#3a1a00;height:22px;min-width:22px">${u}</span>`:''}</div><div class="cnt" style="margin:2px 0 0">${esc(p.title||p.role)}${oo?` · ${oo} open order${oo>1?'s':''}`:''}${p.uid?'':' · not signed in yet'}</div>${last?`<div class="cnt" style="margin:2px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(last.text.slice(0,70))}</div>`:''}</button>`}).join('');
 let right='';
 if(!sel)right='<p class="cnt">Add team members in Settings.</p>';
 else if(!sel.uid)right=`<h3>${esc(sel.n)}</h3><div class="msg">${esc(first(sel.n))} has not signed in yet. Share the page with them; once their account is linked, the conversation opens here. Meanwhile you can reach them outside the app:</div>${contactBtns(sel.id,'Message from the Technical Office',`Dear ${first(sel.n)},\n\n`)||'<p class="cnt">No WhatsApp or email saved yet — add them in Settings.</p>'}`;
 else right=`<div class="sh2"><h3>${esc(sel.n)} <span class="cnt">· ${esc(sel.title||sel.role)}</span></h3>${contactBtns(sel.id,'Message from the Technical Office',`Dear ${first(sel.n)},\n\n`)}</div><div id="thread" style="max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:6px 12px;background:var(--bg)">${(T&&T.msgs.length)?T.msgs.map(m=>bubble(m,true,sel.id)).join(''):'<p class="cnt">No messages yet. Send a message, their discipline status, or an order.</p>'}</div>${composer(sel.id)}`;
 return `<section class="sec"><h2>Messages</h2>${intro}<div class="grid chatg ${chatOpen?'open':''}" style="grid-template-columns:minmax(0,280px) minmax(0,1fr);gap:14px;align-items:start"><div class="card lst" style="padding:0;overflow:hidden">${list||'<p class="cnt" style="padding:12px">No team members yet.</p>'}</div><div class="card thr"><button type="button" class="btn sm mback" data-chatback="1" style="background:var(--NS);color:var(--ink);margin-bottom:10px">← All conversations</button>${right}</div></div></section>`;
}
async function sendDM(pid,o){
 const p=person(pid),uid=IS_OWNER?(p&&p.uid):ME;if(!uid||!DB)return;const tx=(o.text||'').trim();if(!tx)return;
 const m={id:'x'+uid_(),from:ME,kind:IS_OWNER?chatMode:'msg',text:tx.slice(0,4000),ts:Date.now()};if(m.kind==='order'){m.due=o.due;m.st='open'}
 try{await DB.collection('dm/'+uid+'/m').doc(m.id).set(m);chatMode='msg';lastSent={pid:IS_OWNER?pid:(ownerP()||{}).id,text:(m.kind==='order'?'ORDER (due '+fd(m.due)+'): ':'')+tx};const y=scrollY;flip=true;render();scrollTo(0,y);setTimeout(()=>{const t=$('#thread');if(t)t.scrollTop=t.scrollHeight;const ta=$('#chatf textarea');if(ta)ta.focus({preventScroll:true})},50)}catch(e){flash('Message not sent — you may only have view access.')}
}
async function setOrder(id,st){const uid=ME,T=DMS[uid];if(!T)return;const m=T.msgs.find(x=>x.id===id);if(!m)return;try{await DB.collection('dm/'+uid+'/m').doc(id).set({...m,st,[st+'At']:Date.now()})}catch(e){flash('Could not update.')}}
const uid_=uid;

// ---------- Messages (hosted): Messenger-style — every two team members have their own private thread.
// chats/{c_<emailA>__<emailB>} holds the two emails; Firebase lets only those two read it — not even the manager.
const MY_EM=()=>String(MYEMAIL||'').toLowerCase();
const pEmail=pid=>{const p=person(pid);if(!p)return '';const e=String(p.email||'').trim().toLowerCase();if(e)return e;const o=ownerP();return o&&o.id===pid&&OWNER_EMAIL?OWNER_EMAIL:''};
const emPid=e=>{e=String(e||'').toLowerCase();const p=person(pidByEmail(e));if(p)return p.id;const o=ownerP();return e===OWNER_EMAIL&&o?o.id:''};
const cidOf=(a,b)=>{const s=[a,b].sort();return 'c_'+s[0]+'__'+s[1]};
const C2={th:{},msgs:{},live:{},un:{}};let c2On='',c2Mark={};
function c2Sync(){const me=MY_EM();if(!HOSTED||!DB||!me||VIEWAS||c2On===me)return;c2On=me;
 DB.collection('chats').where('e','array-contains',me).onSnapshot(s=>{s.docs.forEach(d=>{const id=d.id;C2.th[id]={...d.data(),id};if(!C2.un[id])C2.un[id]=DB.collection('chats/'+id+'/m').onSnapshot(q=>{C2.msgs[id]=q.docs.map(x=>({...x.data(),id:x.id})).sort((a,b)=>a.ts-b.ts);C2.live[id]=!(q.metadata&&q.metadata.fromCache);render()},()=>{})});render()},()=>{});
 if(IS_OWNER)setTimeout(c2Migrate,4000)}
const c2H=id=>(((C2.th[id]||{}).h||{})[MY_EM()])||0;
const c2Msgs=id=>(C2.msgs[id]||[]).filter(m=>m.ts>c2H(id));
const c2Last=T=>T&&T.last&&T.last.ts>c2H(T.id)?T.last:null;
const c2Thread=pid=>{const me=MY_EM();if(!me)return null;const ex=Object.values(C2.th).filter(T=>emPid((T.e||[]).find(x=>x!==me))===pid).sort((a,b)=>(b.ts||0)-(a.ts||0))[0];if(ex)return ex.id;const e=pEmail(pid);return e&&e!==me?cidOf(e,me):null};
function c2Unread(id){const T=C2.th[id],me=MY_EM();if(!T)return 0;const r=Math.max(((T.r||{})[me])||0,c2Mark[id]||0);return c2Msgs(id).filter(m=>m.from!==me&&m.ts>r).length}
const c2UnreadAll=()=>Object.keys(C2.th).reduce((a,id)=>a+c2Unread(id),0);
function c2Read(id){const T=C2.th[id];if(!T||!C2.live[id]||!c2Unread(id))return;const now=Date.now();c2Mark[id]=now;DB.collection('chats').doc(id).set({...T,r:{...(T.r||{}),[MY_EM()]:now}}).catch(()=>{})}
async function c2Ensure(pid){const e=pEmail(pid),me=MY_EM();if(!e||!me||e===me)throw new Error('no email');const id=cidOf(e,me);if(!C2.th[id]){const s=[e,me].sort(),d={id,e:s,ts:Date.now(),r:{}};await DB.collection('chats').doc(id).set(d);C2.th[id]=d}return id}
async function c2Send(pid,m){const id=await c2Ensure(pid);const me=MY_EM(),mid='x'+uid(),msg={id:mid,from:me,kind:m.kind||'msg',text:String(m.text||'').slice(0,4000),ts:Date.now(),...(m.kind==='order'?{due:m.due||addDays(TODAY,2),st:'open'}:{})};
 await DB.collection('chats/'+id+'/m').doc(mid).set(msg);const T=C2.th[id]||{};DB.collection('chats').doc(id).set({...T,id,last:{text:msg.text.slice(0,120),from:me,ts:msg.ts,kind:msg.kind},ts:msg.ts,r:{...(T.r||{}),[me]:msg.ts}}).catch(()=>{});return msg}
async function c2SetOrder(id,mid,st){const m=(C2.msgs[id]||[]).find(x=>x.id===mid);if(!m)return;try{await DB.collection('chats/'+id+'/m').doc(mid).set({...m,st,[st+'At']:Date.now()})}catch(e){flash('Could not update.')}}
// the owner's earlier conversations (manager ↔ each person) are copied into the new threads once
let c2Mig=false;
async function c2Migrate(){if(c2Mig||!IS_OWNER||MY_EM()!==OWNER_EMAIL||VIEWAS||!colLive.people)return;c2Mig=true;const me=MY_EM();
 for(const p of COL.people){if(!p.uid||p.uid===ME)continue;const e=pEmail(p.id);if(!e||e===me)continue;const id=cidOf(e,me);if(C2.th[id]&&C2.th[id].mig)continue;
  try{const q=await DB.collection('dm/'+p.uid+'/m').get(),ms=q.docs.map(d=>({...d.data(),id:d.id}));if(!ms.length)continue;if(!C2.th[id])await c2Ensure(p.id);let last=null;
   for(const m of ms){const nm={...m,from:m.from===ME?me:e,mig:true};delete nm.fu;await DB.collection('chats/'+id+'/m').doc(m.id).set(nm);if(!last||m.ts>last.ts)last=nm}
   const T=C2.th[id]||{};await DB.collection('chats').doc(id).set({...T,id,mig:true,...(last&&!(T.last&&T.last.ts>last.ts)?{last:{text:String(last.text||'').slice(0,120),from:last.from,ts:last.ts,kind:last.kind||'msg'},ts:last.ts}:{})})}catch(x){}}}
function c2Bubble(m,id,pid){const me=MY_EM(),mine=m.from===me,who=mine?'You':first(pName(emPid(m.from)||pid));
 const kindTag=m.kind==='order'?`<span class="pill" style="background:color-mix(in srgb,var(--brand) 20%,transparent)">Order · due ${fd(m.due)} · ${m.st==='done'?'✓ Done':m.st==='ack'?'Acknowledged':'Open'}</span>`:m.kind==='status'?'<span class="pill">Status</span>':'';
 const act=m.kind==='order'&&!mine&&m.st!=='done'?`<div class="act" style="margin-top:6px">${m.st!=='ack'?`<button type="button" data-c2ack="${esc(id+'|'+m.id)}">Acknowledge</button>`:''}<button type="button" data-c2done="${esc(id+'|'+m.id)}">Mark done</button></div>`:'';
 return `<div style="display:flex;justify-content:${mine?'flex-end':'flex-start'};margin:8px 0"><div style="max-width:min(560px,85%);background:${mine?'color-mix(in srgb,var(--pri) 10%,var(--card))':'var(--soft)'};border:1px solid var(--line);border-radius:14px;padding:9px 12px;${m.kind==='order'?'border-inline-start:4px solid var(--brand)':''}"><div class="cnt" style="margin:0 0 3px">${esc(who)} · ${new Date(m.ts).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})} ${kindTag}</div><div data-notr style="white-space:pre-wrap;font-size:14.5px">${refLinks(m.text)}</div>${act}</div></div>`}
function c2Composer(pid){
 const bar=lastSent&&lastSent.pid===pid?`<div class="msg" style="margin:12px 0 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span>✓ Sent.</span>${waNotify(pid,lastSent.text)}<button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-wadismiss="1">Dismiss</button></div>`:'';
 const modes=isMgr()?[['msg','Message'],['status','Discipline status'],['order','Order']]:[['msg','Message']];if(!modes.some(x=>x[0]===chatMode))chatMode='msg';
 const pre=chatMode==='status'?statusText(pid):'';
 return `${bar}${modes.length>1?`<div class="chips" style="margin-top:12px">${modes.map(([k,l])=>`<button type="button" class="chip ${chatMode===k?'on':''}" data-cmode="${k}">${l}</button>`).join('')}</div>`:''}
 <form class="f" id="chatf" data-pid="${esc(pid)}" style="margin:${modes.length>1?0:'12px 0 0'}"><label class="w">${chatMode==='order'?'What needs to be done':chatMode==='status'?'Status (edit before sending)':'Message'}<textarea name="text" required maxlength="4000" style="height:${chatMode==='status'?'220px':'90px'}">${esc(pre)}</textarea></label>${chatMode==='order'?`<label>Due<input type="date" name="due" value="${addDays(TODAY,2)}" required></label>`:''}<div style="align-self:end;display:flex;gap:10px;align-items:center"><button class="btn r" type="submit" style="white-space:nowrap;flex:none;min-width:84px">Send</button><span class="cnt">${chatMode==='status'?'Shift+Enter or Send':'Enter to send · Shift+Enter for a new line'}</span></div></form>`}
function vChat2(){
 if(dbState!=='on')return `<section class="sec"><h2>Messages</h2>${dbNote()}</section>`;
 const intro='<p class="lead">Private, like Messenger: each conversation can be read only by the two people in it — nobody else, the manager included.</p>';
 if(VIEWAS)return `<section class="sec"><h2>Messages</h2>${intro}<div class="msg">Messages are private, so they are hidden while you view the app as someone else.</div></section>`;
 const me=MY_EM(),mine=myPid();if(!me)return `<section class="sec"><h2>Messages</h2>${intro}${dbNote()}</section>`;
 const lastTs=p=>{const id=c2Thread(p.id);return id&&C2.th[id]?(C2.th[id].ts||0):0};
 const people=PPL().filter(p=>p.id!==mine&&pEmail(p.id)!==me).sort((a,b)=>lastTs(b)-lastTs(a)||(a.order||99)-(b.order||99));
 if(!chatSel||!people.some(p=>p.id===chatSel))chatSel=(people[0]||{}).id;
 const sel=person(chatSel),sid=sel?c2Thread(sel.id):null;if(sid&&C2.th[sid])setTimeout(()=>c2Read(sid),400);
 const list=people.map(p=>{const id=c2Thread(p.id),T=id&&C2.th[id],u=id?c2Unread(id):0,last=c2Last(T),ms=id?c2Msgs(id):[],oo=ms.filter(m=>m.kind==='order'&&m.st!=='done').length;
  return `<button type="button" data-chatsel="${esc(p.id)}" style="display:block;width:100%;text-align:start;border:0;border-bottom:1px solid var(--line);background:${p.id===chatSel?'var(--soft)':'transparent'};padding:10px 12px;${p.id===chatSel?'box-shadow:inset 3px 0 0 var(--brand)':''}"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:14px">${esc(p.n)}</b>${u?`<span class="tag" style="background:var(--brand);color:#3a1a00;height:22px;min-width:22px">${u}</span>`:''}</div><div class="cnt" style="margin:2px 0 0">${esc(p.title||p.role)}${oo?` · ${oo} open order${oo>1?'s':''}`:''}${id?'':' · no login yet'}</div>${last?`<div class="cnt" style="margin:2px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${u?'font-weight:700;color:var(--ink)':''}">${last.from===me?'You: ':''}${esc(String(last.text||'').slice(0,70))}</div>`:''}</button>`}).join('');
 let right='';
 if(!sel)right='<p class="cnt">No one else on the team yet.</p>';
 else if(!sid)right=`<h3>${esc(sel.n)}</h3><div class="msg">${esc(first(sel.n))} has no login yet (the manager adds their email and creates the login in Settings → People). Meanwhile you can reach them outside the app:</div>${contactBtns(sel.id,'Message from the Technical Office',`Dear ${first(sel.n)},\n\n`)||'<p class="cnt">No WhatsApp or email saved yet.</p>'}`;
 else{const ms=c2Msgs(sid);right=`<div class="sh2"><h3>${esc(sel.n)} <span class="cnt">· ${esc(sel.title||sel.role)}</span></h3><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${contactBtns(sel.id,'Message from the Technical Office',`Dear ${first(sel.n)},\n\n`)}${C2.th[sid]&&ms.length?`<button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-c2clear="${esc(sid)}">Clear chat</button>`:''}</div></div><div id="thread" style="max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:6px 12px;background:var(--bg)">${ms.length?ms.map(m=>c2Bubble(m,sid,sel.id)).join(''):'<p class="cnt">No messages yet. Say hello.</p>'}</div>${c2Composer(sel.id)}`}
 return `<section class="sec"><h2>Messages</h2>${intro}<div class="grid chatg ${chatOpen?'open':''}" style="grid-template-columns:minmax(0,280px) minmax(0,1fr);gap:14px;align-items:start"><div class="card lst" style="padding:0;overflow:hidden">${list||'<p class="cnt" style="padding:12px">No team members yet.</p>'}</div><div class="card thr"><button type="button" class="btn sm mback" data-chatback="1" style="background:var(--NS);color:var(--ink);margin-bottom:10px">← All conversations</button>${right}</div></div></section>`}
async function c2SendForm(pid,o){const tx=(o.text||'').trim();if(!tx||!DB)return;const kind=isMgr()?chatMode:'msg';
 try{await c2Send(pid,{kind,text:tx,due:o.due});chatMode='msg';lastSent={pid,text:(kind==='order'?'ORDER (due '+fd(o.due)+'): ':'')+tx};const y=scrollY;flip=true;render();scrollTo(0,y);setTimeout(()=>{const t=$('#thread');if(t)t.scrollTop=t.scrollHeight;const ta=$('#chatf textarea');if(ta)ta.focus({preventScroll:true})},50)}catch(e){flash('Message not sent — '+(e.message==='no email'?'this person has no login yet.':'check your connection.'))}}


// ---------- RFIs: raised by anyone, with the other disciplines / people it may clash with
const RFIST=['Open','Answered','Closed'];
let rfiF='all',rfiNew=null,rfiOpen=null,rfiWA=null;
const myRfiTodo=()=>{const me=myPid();return me?COL.rfi.filter(r=>r.st!=='Closed'&&(r.cc||[]).includes(me)&&!((r.resp||{})[me])):[]};
const rfiLate=r=>r.st==='Open'&&r.need&&r.need<TODAY;
const nextRfiNo=()=>'RFI-'+String(Math.max(0,...COL.rfi.map(r=>+String(r.no||'').replace(/\D/g,'')||0))+1).padStart(3,'0');
function respChip(r,pid){const s=(r.resp||{})[pid];const c=s?(s.s==='impact'?'D':'A'):'NS';return `<span class="pill" style="background:color-mix(in srgb,var(--${c}) 18%,transparent);color:var(--ink)" title="${s?esc(s.c||''):'Waiting'}">${s?(s.s==='impact'?'⚠ ':'✓ '):'• '}${esc(first(pName(pid)))}</span>`}
function peoplePicker(sel,exclude){
 const ps=PPL().filter(p=>p.id!==exclude);const byG={};ps.forEach(p=>{const gs=p.d&&p.d.length?p.d:[p.role];gs.forEach(g=>(byG[g]=byG[g]||[]).push(p))});
 return `<div class="w"><b style="font-size:13px">Who should see it (other disciplines it may affect)</b><div class="chips" style="flex-wrap:wrap;margin-top:6px">${Object.keys(byG).map(g=>`<button type="button" class="chip" data-pickg="${esc(g)}">+ ${esc(gName(g))}</button>`).join('')}</div>
 <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px">${ps.map(p=>`<label style="display:flex;gap:8px;align-items:center;font-size:14px;color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--card)"><input type="checkbox" name="cc" value="${esc(p.id)}" ${sel.includes(p.id)?'checked':''} style="width:18px;height:18px;flex:none"><span>${esc(p.n)}<br><span class="cnt" style="margin:0">${esc(p.title||p.role)}</span></span></label>`).join('')}</div></div>`;
}
// ---------- RFI attachments: kept in the database in pieces (behind sign-in), any type, several per RFI
const RFIMAX=10*1024*1024,RFITOT=40*1024*1024,RFIACC='.pdf,.png,.jpg,.jpeg,.gif,.webp,.bmp,.heic,.tif,.tiff,.xlsx,.xls,.xlsm,.csv,.doc,.docx,.dwg,.zip,image/*';
let RFIPEND=[],RFIDEL=new Set();
const fsz=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
const ficon=n=>{const x=String(n).split('.').pop().toLowerCase();return /pdf/.test(x)?'PDF':/png|jpe?g|gif|webp|bmp|heic|tiff?/.test(x)?'IMG':/xls|csv/.test(x)?'XLS':/docx?/.test(x)?'DOC':x.slice(0,4).toUpperCase()}
const fchip=n=>{const k=ficon(n),c={PDF:'D',IMG:'UR',XLS:'A',DOC:'SUB'}[k]||'NS';return `<span class="tag" style="background:var(--${c});color:${c==='NS'?'var(--ink)':'#fff'};min-width:38px;font-size:11px">${k}</span>`};
function rfiAttList(r){const ex=((r&&r.files)||[]).filter(f=>!RFIDEL.has(f.id)),tot=ex.reduce((a,f)=>a+f.size,0)+RFIPEND.reduce((a,f)=>a+f.size,0);
 return ex.map(f=>`<div class="it" style="padding:6px 0">${fchip(f.name)}<div><div class="t" style="font-size:14px">${esc(f.name)}</div><div class="m"><span>${fsz(f.size)}</span><span>attached</span></div></div><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-rfixdel="${esc(f.id)}">Remove</button></div>`).join('')+
 RFIPEND.map((f,i)=>`<div class="it" style="padding:6px 0">${fchip(f.name)}<div><div class="t" style="font-size:14px">${esc(f.name)}</div><div class="m"><span>${fsz(f.size)}</span><span class="ok">new — uploads when you save</span></div></div><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-rfipdel="${i}">Remove</button></div>`).join('')+
 (ex.length||RFIPEND.length?`<p class="cnt" style="margin:4px 0 0">${ex.length+RFIPEND.length} file(s) · ${fsz(tot)} of ${fsz(RFITOT)}</p>`:'<p class="cnt" style="margin:4px 0 0">No files yet.</p>')}
function rfiAddFiles(files,r){const ex=((r&&r.files)||[]).filter(f=>!RFIDEL.has(f.id));let tot=ex.reduce((a,f)=>a+f.size,0)+RFIPEND.reduce((a,f)=>a+f.size,0);const bad=[];
 [...files].forEach(f=>{if(f.size>RFIMAX){bad.push(f.name+' is over 10 MB');return}if(tot+f.size>RFITOT){bad.push(f.name+': the RFI is over 40 MB in total');return}tot+=f.size;RFIPEND.push(f)});if(bad.length)flash(bad.join(' · '))}
async function rfiUpload(rid){const out=[],me=myPid()||'';for(let k=0;k<RFIPEND.length;k++){const f=RFIPEND[k];flash(`Uploading ${k+1} of ${RFIPEND.length}: ${f.name}…`);
  const b=b64of(await f.arrayBuffer()),C=700000,n=Math.max(1,Math.ceil(b.length/C)),fid='f'+uid();
  for(let i=0;i<n;i++)await DB.collection('rfiblob').doc(fid+'_'+i).set({id:fid+'_'+i,rfi:rid,b:b.slice(i*C,(i+1)*C)});
  out.push({id:fid,name:f.name.slice(0,160),type:f.type||'',size:f.size,n,by:me,ts:Date.now()})}RFIPEND=[];return out}
async function rfiDropFiles(fs){for(const f of fs)for(let i=0;i<(f.n||1);i++)try{await DB.collection('rfiblob').doc(f.id+'_'+i).delete()}catch(e){}}
async function rfiBlob(f){let b='';for(let i=0;i<(f.n||1);i++){const d=await DB.collection('rfiblob').doc(f.id+'_'+i).get();if(!d.exists)throw new Error('missing');b+=d.data().b}
 const bin=Uint8Array.from(atob(b),c=>c.charCodeAt(0));return new Blob([bin],{type:f.type||'application/octet-stream'})}
async function rfiOpenFile(rid,fid,dl){const r=COL.rfi.find(x=>x.id===rid),f=r&&(r.files||[]).find(x=>x.id===fid);if(!f)return;const view=!dl&&/\.(pdf|png|jpe?g|gif|webp)$/i.test(f.name);
 const w=view?window.open('','_blank'):null;if(w)w.document.write('<p style="font:16px system-ui;padding:20px">Opening '+esc(f.name)+'…</p>');flash('Loading '+f.name+'…');
 try{const blob=await rfiBlob(f),url=URL.createObjectURL(blob);if(w){w.location.href=url}else{const d=await window.claude?.use('downloads');if(d)await d.save({filename:f.name,data:blob})}flash('Done.')}catch(e){if(w)w.close();flash('Could not load '+f.name+'.')}}
async function rfiZip(rid){const r=COL.rfi.find(x=>x.id===rid);if(!r||!(r.files||[]).length)return;flash('Preparing the files…');
 try{if(!window.JSZip)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
  const z=new JSZip(),seen={};for(const f of r.files){let n=f.name;seen[n]=(seen[n]||0)+1;if(seen[n]>1)n=n.replace(/(\.[^.]*)?$/,` (${seen[n]})$1`);z.file(n,await rfiBlob(f))}
  const blob=await z.generateAsync({type:'blob'}),d=await window.claude?.use('downloads');if(d)await d.save({filename:(r.no+' attachments.zip').replace(/[^\w .-]/g,'_'),data:blob});flash('Done.')}catch(e){flash('Could not prepare the files.')}}
// all reviewers answered and nobody reported a clash
const rfiClear=r=>{const cc=r.cc||[];return cc.every(pid=>(r.resp||{})[pid]&&(r.resp||{})[pid].s!=='impact')};
const rfiWaiting=r=>(r.cc||[]).filter(pid=>!(r.resp||{})[pid]).length;
function rfiMail(r,to,note){const p=person(to);const files=(r.files||[]).map(f=>'- '+f.name+' ('+fsz(f.size)+')').join('\n');
 const body=`Dear ${first(p?p.n:'')},\n\nPlease upload ${r.no} to Aconex. All disciplines have reviewed it with no clashes.\n\nRFI: ${r.no}\nSubject: ${r.subj}\nDiscipline: ${gName(r.g)}\nReply needed by: ${fd(r.need)||'—'}\nRelated documents: ${r.refs||'—'}\n\nQuestion:\n${r.desc||'—'}\n${files?'\nAttachments ('+(r.files||[]).length+'):\n'+files+'\n':''}${note?'\nNote: '+note+'\n':''}\nThe RFI and its attachments are in the Control Center (RFIs → ${r.no}):\n${APP_URL}#rfi\n\nPlease reply with the Aconex reference once it is uploaded.\n\nRegards,\n${pName(myPid())||(ownerP()||{}).n||'Technical Office'}`;
 return `mailto:${encodeURIComponent(p&&p.email||'')}?subject=${encodeURIComponent(r.no+' — '+r.subj+' — please upload to Aconex')}&body=${encodeURIComponent(body)}`}
function rfiAconexBox(r){const ax=r.aconex||{},me=myPid();
 if(ax.st==='uploaded')return `<div class="msg" style="margin-top:12px">📤 <b>Uploaded to Aconex</b>${ax.ref?' · ref <b class="n">'+esc(ax.ref)+'</b>':''} · ${fd(ax.upOn)} by ${esc(pName(ax.upBy))}</div>`;
 let h='';
 if(ax.st==='sent'){h+=`<div class="msg" style="margin-top:12px;border-inline-start:4px solid var(--brand)">📤 <b>Sent for Aconex upload</b> to ${esc(pName(ax.to))} · ${fd(ax.on)}${ax.note?'<br>'+esc(ax.note):''}</div>`;
  if(me===ax.to||isMgr())h+=`<form class="f" id="rfiupf" data-id="${esc(r.id)}" style="margin-top:8px"><label>Aconex reference<input name="ref" maxlength="80" placeholder="e.g. VCC-RFI-000123"></label><div style="align-self:end"><button class="btn r" type="submit">✓ Uploaded to Aconex</button></div></form>`}
 if(!isMgr())return h;
 const ok=rfiClear(r),wait=rfiWaiting(r),imp=(r.cc||[]).filter(pid=>((r.resp||{})[pid]||{}).s==='impact').length;
 const opts=PPL().filter(p=>p.email).sort((a,b)=>(b.role==='Document Control')-(a.role==='Document Control')).map(p=>`<option value="${esc(p.id)}" ${p.id===(ax.to||dcId())?'selected':''}>${esc(p.n)} · ${esc(p.title||p.role)}</option>`).join('');
 h+=`<div class="card" style="margin-top:12px"><h3 style="margin-top:0">Send for Aconex upload</h3>${ok?`<p class="ok" style="margin:0 0 8px">✓ ${(r.cc||[]).length?'Every discipline reviewed it — no clashes.':'Nobody was picked for review.'}</p>`:`<p class="late" style="margin:0 0 8px">${wait?wait+' still to review':''}${wait&&imp?' · ':''}${imp?imp+' clash'+(imp>1?'es':'')+' reported':''} — you can send it once every discipline says no impact.</p>`}
 ${opts?`<form class="f" id="rfiaxf" data-id="${esc(r.id)}" style="box-shadow:none;border:0;padding:0;margin:0"><label>Send to<select name="to" ${ok?'':'disabled'}>${opts}</select></label><label class="w">Note (optional)<input name="note" maxlength="300" ${ok?'':'disabled'}></label><div class="w act"><button class="btn r" type="submit" ${ok?'':'disabled'}>✉ ${ax.st==='sent'?'Send again':'Email'}</button>${(r.files||[]).length?`<button type="button" class="btn sm" data-rfizip="${esc(r.id)}">⬇ All files (.zip) to attach</button>`:''}</div></form><p class="cnt" style="margin:6px 0 0">Opens your email app with the RFI details and the link to its files, addressed to that person, and tells them in the app.</p>`:'<p class="cnt">Add an email for Document Control in Settings first.</p>'}</div>`;
 return h}
const rfiFor=r=>{const me=myPid();return !scopedMe()||r.by===me||(r.cc||[]).includes(me)||inScope(r.g)};
function vRfi(){
 const me=myPid(),todo=myRfiTodo(),all=COL.rfi.filter(rfiFor).sort((a,b)=>(b.ts||0)-(a.ts||0));
 const f=all.filter(r=>rfiF==='all'||(rfiF==='mine'?(r.cc||[]).includes(me)&&!((r.resp||{})[me])&&r.st!=='Closed':rfiF==='late'?rfiLate(r):rfiF==='impact'?Object.values(r.resp||{}).some(s=>s.s==='impact'):rfiF==='ready'?!(r.aconex&&r.aconex.st)&&(r.cc||[]).length&&rfiClear(r)&&r.st!=='Closed':rfiF==='aconex'?r.aconex&&r.aconex.st==='sent':r.st===rfiF));
 const cnt=count(all,r=>r.st),can=!!me&&myRole()!=='Viewer'||isMgr();
 const tabs=[['all','All',all.length],['mine','For my review',todo.length],['Open','Open',cnt.Open||0],['late','Past required date',all.filter(rfiLate).length],['impact','Clash reported',all.filter(r=>Object.values(r.resp||{}).some(s=>s.s==='impact')).length],['ready','Ready for Aconex',all.filter(r=>!(r.aconex&&r.aconex.st)&&(r.cc||[]).length&&rfiClear(r)&&r.st!=='Closed').length],['aconex','Sent for Aconex',all.filter(r=>r.aconex&&r.aconex.st==='sent').length],['Answered','Answered',cnt.Answered||0],['Closed','Closed',cnt.Closed||0]];
 const waBar=rfiWA?(()=>{const r=COL.rfi.find(x=>x.id===rfiWA);if(!r)return '';return `<div class="msg"><b>${esc(r.no)} raised.</b> Everyone you picked sees it in the app now. Notify them on WhatsApp too: <div class="act">${(r.cc||[]).map(pid=>waNotifyText(pid,`RFI ${r.no} — ${r.subj}: please check it for clashes with your work.`)).join('')}<button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-rfiwadone="1">Done</button></div></div>`})():'';
 return `<section class="sec"><div class="sh2"><h2>RFIs</h2>${can&&dbState==='on'?'<button type="button" class="btn r" data-rfinew="1">+ New RFI</button>':''}</div><p class="lead">Whoever raises an RFI picks the people in other disciplines it may clash with. They get it in the app, “for information”, and answer whether it affects their work.</p>${dbNote()}${waBar}
 ${todo.length?`<div class="msg" style="border-inline-start:4px solid var(--brand)"><b>${todo.length} RFI${todo.length>1?'s':''} waiting for your review.</b> Open each one and say whether it affects your work.</div>`:''}
 ${rfiNew?rfiForm():''}
 <div class="chips">${tabs.map(t=>`<button type="button" class="chip ${rfiF===t[0]?'on':''}" data-rfif="${t[0]}">${t[1]} <b class="n">${t[2]}</b></button>`).join('')}</div>
 <div class="list">${f.map(r=>{const imp=Object.values(r.resp||{}).filter(s=>s.s==='impact').length,mine=(r.cc||[]).includes(me)&&!((r.resp||{})[me])&&r.st!=='Closed';
  return `<div class="it tap ${mine?'unread':''}" role="button" tabindex="0" data-rfi="${esc(r.id)}"><span class="tag" style="background:var(--${r.st==='Closed'?'A':r.st==='Answered'?'UR':rfiLate(r)?'D':'C'})">${esc(r.st[0])}</span><div><div class="t">${esc(r.no)} — ${esc(r.subj)}</div><div class="m"><span>${esc(gName(r.g))}</span><span>by ${esc(pName(r.by))}</span><span>Raised <b class="n">${fd(r.raised)}</b></span><span class="${rfiLate(r)?'late':''}">Reply needed <b class="n">${fd(r.need)}</b></span>${imp?`<span class="late">⚠ ${imp} clash${imp>1?'es':''} reported</span>`:''}${(r.files||[]).length?`<span>📎 ${r.files.length}</span>`:''}${r.aconex&&r.aconex.st==='uploaded'?'<span class="ok">✓ On Aconex</span>':r.aconex&&r.aconex.st==='sent'?`<span style="color:var(--pri)">📤 For Aconex — ${esc(first(pName(r.aconex.to)))}</span>`:(r.cc||[]).length&&rfiClear(r)&&r.st!=='Closed'?'<span class="ok">✓ All reviewed — ready for Aconex</span>':''}</div><div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px">${(r.cc||[]).map(pid=>respChip(r,pid)).join('')}</div></div></div>`}).join('')||'<p class="cnt" style="padding:12px 0">No RFIs here.</p>'}</div></section>`;
}
function rfiForm(){const r=rfiNew;
 return `<div class="card" style="margin-bottom:14px"><h3>${r.id?'Edit '+esc(r.no):'New RFI'}</h3><form class="f" id="rfif" style="box-shadow:none;border:0;padding:0;margin:0">
 <label>RFI no.<input name="no" value="${esc(r.no)}" required maxlength="40"></label><label>Discipline (raised by)<select name="g">${ALLG.map(g=>`<option value="${g}" ${r.g===g?'selected':''}>${gName(g)}</option>`).join('')}</select></label>
 <label>Raised on<input type="date" name="raised" value="${esc(r.raised)}"></label><label>Reply needed by<input type="date" name="need" value="${esc(r.need||'')}"></label>
 <label class="w">Subject<input name="subj" required maxlength="200" value="${esc(r.subj||'')}"></label><label class="w">Question / description<textarea name="desc" maxlength="3000" style="height:110px">${esc(r.desc||'')}</textarea></label>
 <label class="w">Related drawings / documents<input name="refs" maxlength="400" value="${esc(r.refs||'')}" placeholder="e.g. 811024-VCC-ZN2-1GS06-L01-SPD-EL-010304"></label>
 <div class="w"><b style="font-size:13px">Attachments</b> <span class="cnt">— images, PDF, Excel, Word… several files, up to 10 MB each</span><div style="margin-top:6px"><input type="file" id="rfifile" multiple accept="${RFIACC}"></div><div class="list flat" id="rfiatt" style="margin-top:6px">${rfiAttList(r)}</div></div>
 ${peoplePicker(r.cc||[],r.by||myPid())}
 <div class="w act"><button class="btn r" type="submit">${r.id?'Save':'Raise RFI and notify'}</button><button type="button" data-rficancel="1">Cancel</button></div></form></div>`}
function rfiDetail(id){
 const r=COL.rfi.find(x=>x.id===id);if(!r)return;const me=myPid(),isCc=(r.cc||[]).includes(me),mine=(r.resp||{})[me],canAdmin=isDC()||me===r.by;
 const row=(l,v)=>v?`<tr><th>${l}</th><td style="white-space:pre-wrap">${refLinks(v)}</td></tr>`:'';
 let h=`<h3>${esc(r.no)} — ${esc(r.subj)}</h3><p>${tag(r.st==='Closed'?'A':r.st==='Answered'?'UR':'C')} <b>${esc(r.st)}</b>${rfiLate(r)?' <span class="late">· past required date</span>':''}</p>
 <table class="t">${row('Discipline',gName(r.g))}${row('Raised by',pName(r.by))}${row('Raised on',fd(r.raised))}${row('Reply needed by',fd(r.need))}${row('Question',r.desc)}${row('Related documents',r.refs)}${r.reply?row('Consultant reply',r.reply)+row('Replied on',fd(r.replied)):''}</table>
 ${(r.files||[]).length?`<h3 style="margin-top:14px">Attachments <span class="cnt">(${r.files.length})</span></h3><div class="list flat">${r.files.map(f=>`<div class="it" style="padding:6px 0">${fchip(f.name)}<div><div class="t" style="font-size:14px">${esc(f.name)}</div><div class="m"><span>${fsz(f.size)}</span><span>by ${esc(first(pName(f.by)))}</span></div></div><div class="act" style="margin:0">${/\.(pdf|png|jpe?g|gif|webp)$/i.test(f.name)?`<button type="button" class="btn sm" data-rfiopen="${esc(r.id)}|${esc(f.id)}">Open</button>`:''}<button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-rfidl="${esc(r.id)}|${esc(f.id)}">Download</button></div></div>`).join('')}</div>${r.files.length>1?`<p style="margin:6px 0 0"><button type="button" class="btn sm" data-rfizip="${esc(r.id)}">⬇ Download all (.zip)</button></p>`:''}`:''}
 ${canAdmin&&r.st!=='Closed'?`<p style="margin:8px 0 0"><label class="btn sm" style="background:var(--NS);color:var(--ink);cursor:pointer">+ Add files<input type="file" id="rfiaddf" data-id="${esc(r.id)}" multiple accept="${RFIACC}" hidden></label></p>`:''}
 <h3 style="margin-top:14px">Review by other disciplines</h3><div class="list flat">${(r.cc||[]).map(pid=>{const s=(r.resp||{})[pid];return `<div class="it"><span class="tag" style="background:var(--${s?(s.s==='impact'?'D':'A'):'NS'});color:${s?'#fff':'var(--ink)'}">${s?(s.s==='impact'?'⚠':'✓'):'•'}</span><div><div class="t">${esc(pName(pid))}</div><div class="m"><span>${s?(s.s==='impact'?'Affects my work':'Seen — no impact'):'Not reviewed yet'}</span>${s?`<span class="n">${new Date(s.ts).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</span>`:''}</div>${s&&s.c?`<div class="m" style="white-space:pre-wrap">${esc(s.c)}</div>`:''}${!s&&canAdmin?`<div style="margin-top:4px">${waNotifyText(pid,`Reminder: RFI ${r.no} — ${r.subj} is waiting for your review.`)}</div>`:''}</div></div>`}).join('')||'<p class="cnt">Nobody picked.</p>'}</div>`;
 if(isCc&&r.st!=='Closed')h+=`<form class="f" id="rfirf" data-id="${esc(r.id)}" style="margin-top:12px"><label class="w">${mine?'Update your review':'Your review'} — comment (required if it affects your work)<textarea name="c" maxlength="1500">${esc(mine?mine.c||'':'')}</textarea></label><div class="w act"><button type="submit" class="btn r" name="s" value="none">✓ Seen — no impact on my work</button><button type="submit" class="btn" style="background:var(--D);color:#fff" name="s" value="impact">⚠ It affects my work</button></div></form>`;
 h+=rfiAconexBox(r);
 if(canAdmin)h+=`<form class="f" id="rfiaf" data-id="${esc(r.id)}" style="margin-top:12px"><label>Status<select name="st">${RFIST.map(s=>`<option ${r.st===s?'selected':''}>${s}</option>`).join('')}</select></label><label>Replied on<input type="date" name="replied" value="${esc(r.replied||'')}"></label><label class="w">Consultant reply<textarea name="reply" maxlength="3000">${esc(r.reply||'')}</textarea></label><div class="w act"><button class="btn r" type="submit">Save</button><button type="button" data-rfiedit="${esc(r.id)}">Edit RFI / people</button></div></form>`;
 $('#dlgBody').innerHTML=h;const d=$('#dlg');if(!d.open){try{d.showModal()}catch(e){d.setAttribute('open','')}}
}
function waNotifyText(pid,text){const p=person(pid);if(!p)return '';const w=waNum(p.mobile);if(!w||p.wa===false)return `<span class="cnt">${esc(first(p.n))}: no WhatsApp</span>`;
 return `<a class="btn sm" style="background:#1f8f4e" href="https://wa.me/${w}?text=${encodeURIComponent('🔔 '+text+'\n\nOpen: '+APP_URL)}" target="_blank" rel="noopener">WhatsApp ${esc(first(p.n))}</a>`}
async function saveRfi(f){
 const o=Object.fromEntries(new FormData(f).entries()),cc=[...f.querySelectorAll('input[name=cc]:checked')].map(i=>i.value),old=rfiNew&&rfiNew.id?COL.rfi.find(x=>x.id===rfiNew.id):null;
 const no=(o.no||'').trim();if(!old&&COL.rfi.some(x=>x.no===no)){flash('This RFI number already exists.');return}
 const r={...(old||{}),id:old?old.id:'rfi'+uid(),no,g:o.g,raised:o.raised||TODAY,need:o.need||'',subj:o.subj.trim(),desc:(o.desc||'').trim(),refs:(o.refs||'').trim(),cc,by:old?old.by:(myPid()||''),st:old?old.st:'Open',resp:old?old.resp||{}:{},ts:old?old.ts:Date.now(),upd:Date.now()};
 const btn=f.querySelector('button[type=submit]');if(btn){btn.disabled=true;btn.textContent='Saving…'}
 const gone=((old&&old.files)||[]).filter(x=>RFIDEL.has(x.id));let added0=[];
 try{added0=await rfiUpload(r.id)}catch(e){flash('A file could not be uploaded — nothing was saved. Try again.');if(btn){btn.disabled=false;btn.textContent='Save'}return}
 r.files=((old&&old.files)||[]).filter(x=>!RFIDEL.has(x.id)).concat(added0);RFIDEL=new Set();
 await save('rfi',r);if(gone.length)rfiDropFiles(gone);if(added0.length||gone.length)audit('RFI attachments',r.no,gone.map(x=>x.name).join(', '),added0.map(x=>x.name).join(', '));const added=cc.filter(p=>!(old&&(old.cc||[]).includes(p)));
 audit(old?'RFI edited':'RFI raised',r.no,'',r.subj+(added.length?' · for review: '+added.map(p=>first(pName(p))).join(', '):''));
 if(added.length)note('rfi'+r.id+hsh(added.join()),'rfi',`${r.no} — ${r.subj}: for review by ${added.map(p=>pName(p)).join(', ')}`,r.no,['mgr',...added]);
 rfiNew=null;rfiWA=added.length?r.id:null;render();
}
async function respondRfi(id,s,c){const r=COL.rfi.find(x=>x.id===id),me=myPid();if(!r||!me)return;if(s==='impact'&&!c.trim()){flash('Please say how it affects your work.');return}
 const resp={...(r.resp||{}),[me]:{s,c:c.trim().slice(0,1500),ts:Date.now()}};await save('rfi',{...r,resp,upd:Date.now()});
 audit('RFI review',r.no,'',(s==='impact'?'affects work: ':'no impact ')+c.trim().slice(0,120));
 note('rfr'+r.id+me+Date.now(),s==='impact'?'late':'rfi',`${pName(me)} ${s==='impact'?'reports a CLASH on':'saw'} ${r.no}${c.trim()?': '+c.trim().slice(0,120):''}`,r.no,['mgr',r.by]);
 if(s==='impact')save('posts',{id:'rfic'+r.id+me,kind:'auto',item:r.no,text:`Clash on ${r.no} — ${r.subj}: ${pName(me)} says it affects their work. ${c.trim()}`.slice(0,900),by:'system',owner:r.by,ment:[me],ts:Date.now()});
 closeDlg();
}

// ---------- Planning: progress of every P6 activity against the XER baseline
const ACTTYPE={SD:'Shop drawing submittal',SA:'Shop drawing approval',MT:'Material submittal',MA:'Material approval',PO:'Purchase order',DL:'Delivery'};
let planF={t:'all',s:'late',q:''},PLANMSG='';
const xd=s=>s&&s.length>=10?new Date(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10)):(s||'');
function planRows(){
 if(!XER)return [];const A={};
 const add=(id,type,item,done,date)=>{if(!id)return;const a=A[id]=A[id]||{id,type,items:0,done:0,dates:[],refs:[]};a.items++;a.refs.push(item);if(done){a.done++;if(date)a.dates.push(date)}};
 E1.forEach(x0=>{const x=logView(x0),sub=x.rv.find(r=>r[1]),ab=x.rv.find(r=>r[3]==='A'||r[3]==='B');add(x.sa,'SD',x.no||x.t,!!sub,sub&&sub[1]);add(x.aa,'SA',x.no||x.t,!!ab,ab&&(ab[2]||ab[1]))});
 E2.forEach(x0=>{const x=logView(x0);add(x.sa,'MT',x.t,!!x.msa||['UR','A','B','C','D'].includes(x.st),x.msa);add(x.aa,'MA',x.t,isApp(x.st),x.maa);add(x.pact,'PO',x.t,!!x.poa,x.poa);add(x.dact,'DL',x.t,!!x.d1a,x.d1a)});
 return Object.values(A).map(a=>{const p=XER.acts[a.id];if(!p)return null;const [s,f,n]=p,ds=a.dates.filter(d=>d&&d.length>=10).sort();
  const as=ds[0]||null,af=a.done===a.items?(ds[ds.length-1]||null):null,pct=a.items?Math.round(a.done/a.items*100):0;
  let st,v=0;
  if(a.done===a.items){v=af?days(f,af):0;st=v>0?'Finished late':'Complete'}
  else if(f<TODAY){v=days(f,TODAY);st='Overdue'}
  else if(s<TODAY&&!a.done){v=days(s,TODAY);st='Start late'}
  else st=a.done?'In progress':'Not due';
  const dm=(a.id.split('-')[4]||'');return {...a,name:n,s,f,as,af,pct,st,v,disc:dm}}).filter(Boolean).sort((a,b)=>(b.st==='Overdue')-(a.st==='Overdue')||b.v-a.v||a.f.localeCompare(b.f));
}
const PLST={Overdue:'D','Finished late':'C','Start late':'C','In progress':'UR','Not due':'NS',Complete:'A'};
const planLate=R=>(R||planRows()).filter(r=>r.st==='Overdue'||r.st==='Start late');
function planSummary(R){const c=count(R,r=>r.st),od=R.filter(r=>r.st==='Overdue');
 return `Schedule status vs P6 baseline (${XER.proj||''}, data date ${fd(XER.dataDate)}) — ${fd(TODAY)}\n\n• Activities tracked: ${R.length}\n• Complete: ${(c.Complete||0)+(c['Finished late']||0)} (finished late: ${c['Finished late']||0})\n• In progress: ${c['In progress']||0}\n• Overdue: ${c.Overdue||0}\n• Late start: ${c['Start late']||0}\n`+(od.length?`\n*Overdue activities*\n`+od.slice(0,15).map(r=>`• ${r.id} — ${r.name}: ${r.done}/${r.items} done, planned finish ${fd(r.f)} (${r.v} days late)`).join('\n')+(od.length>15?`\n+ ${od.length-15} more`:''):'')}
function vPlan(){
 if(!XER)return `<section class="sec"><h2>Planning</h2><div class="msg">Load the P6 XER in <a href="#sync" style="color:var(--pri);font-weight:600">Sources & sync</a> to see progress against the baseline.</div></section>`;
 const R=planRows(),c=count(R,r=>r.st),q=planF.q.toLowerCase();
 const f=R.filter(r=>(planF.t==='all'||r.type===planF.t)&&(planF.s==='all'||(planF.s==='late'?['Overdue','Start late','Finished late'].includes(r.st):r.st===planF.s))&&(!q||(r.id+' '+r.name).toLowerCase().includes(q)));
 const planners=COL.people.filter(p=>p.role==='Planning');
 const chip=(k,v,l)=>`<button type="button" class="chip ${planF[k]===v?'on':''}" data-planf="${k}" data-v="${v}">${l}</button>`;
 return `<section class="sec"><div class="sh2"><h2>Planning — progress vs P6 baseline</h2><div class="act" style="margin:0"><button type="button" class="btn sm" data-planxls="1">⬇ Export report (.xlsx)</button><button type="button" class="btn sm" data-plancopy="1">Copy summary</button>${isMgr()&&planners.length?'<button type="button" class="btn sm" data-plansend="1">Send to planning</button>':''}</div></div>
 <p class="lead">Each P6 activity is measured from the logs: a shop drawing submittal is done when the drawing is submitted, an approval when it gets A/B, a PO when the PO date is in, a delivery when it is delivered. Baseline: ${esc(XER.proj||XER.file)} · data date ${fd(XER.dataDate)}.${planners.length?'':' Add the planning team in Settings → People with the role “Planning” to link them.'}</p>
 <p class="cnt" id="planmsg">${PLANMSG}</p>
 <div class="grid k6">${kpi('pl1','Activities tracked',nf(R.length),'from the logs','NS')}${kpi('pl2','Overdue',nf(c.Overdue||0),'past planned finish, not complete','D')}${kpi('pl3','Late start',nf(c['Start late']||0),'past planned start, nothing done','C')}${kpi('pl4','In progress',nf(c['In progress']||0),'','UR')}${kpi('pl5','Complete',nf((c.Complete||0)+(c['Finished late']||0)),(c['Finished late']||0)+' finished late','A')}${kpi('pl6','Not due yet',nf(c['Not due']||0),'','NS')}</div>
 <div class="bar" style="margin-top:14px"><input type="search" id="planq" value="${esc(planF.q)}" placeholder="Search activity id or name…"></div>
 <div class="chips">${chip('s','late','⚠ Late')}${['Overdue','Start late','Finished late','In progress','Not due','Complete'].map(s=>chip('s',s,s)).join('')}${chip('s','all','All')}</div>
 <div class="chips">${chip('t','all','All types')}${Object.entries(ACTTYPE).map(([k,l])=>chip('t',k,l)).join('')}</div>
 <div class="scroll card"><table class="t"><thead><tr><th>Activity</th><th>Type</th><th>Planned start</th><th>Planned finish</th><th>Actual start</th><th>Actual finish</th><th>Done</th><th>Status</th><th>Days</th></tr></thead><tbody>${f.slice(0,300).map(r=>`<tr><td><code>${esc(r.id)}</code><div style="font-size:13px">${esc(r.name)}</div></td><td>${ACTTYPE[r.type]}</td><td class="n">${fd(r.s)}</td><td class="n">${fd(r.f)}</td><td class="n">${fd(r.as)}</td><td class="n">${fd(r.af)}</td><td class="n">${r.done}/${r.items} · ${r.pct}%</td><td style="white-space:nowrap"><i style="display:inline-block;width:10px;height:10px;border-radius:3px;margin-inline-end:6px;background:var(--${PLST[r.st]})"></i>${r.st}</td><td class="n ${r.v>0?'late':''}">${r.v>0?'+'+r.v:r.v||'—'}</td></tr>`).join('')||'<tr><td colspan="9" class="cnt">Nothing here.</td></tr>'}</tbody></table></div>${f.length>300?`<p class="cnt">Showing 300 of ${f.length}.</p>`:''}</section>`;
}
async function planXls(){
 try{await loadXLSX()}catch(e){flash('Could not load the Excel library.');return}const dl=await window.claude?.use('downloads');if(!dl){flash('Downloads are not available in this view.');return}
 const R=planRows(),H=['Activity ID','Activity name','Type','Planned start (XER)','Planned finish (XER)','Actual start','Actual finish','Items','Done','% complete','Status','Variance (days)'];
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([H,...R.map(r=>[r.id,r.name,ACTTYPE[r.type],xd(r.s),xd(r.f),xd(r.as),xd(r.af),r.items,r.done,r.pct/100,r.st,r.v])],{cellDates:true}),'Activities vs baseline');
 XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(planSummary(R).split('\n').map(l=>[l])),'Summary');
 const name=`Schedule status vs P6 baseline ${TODAY}.xlsx`;try{await dl.save({filename:name,data:new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})])});audit('Planning report exported',name,'','','export')}catch(e){if(e&&e.code!=='declined')flash('The file could not be saved here.')}
}
async function planSend(){
 const R=planRows(),tx=planSummary(R),ps=COL.people.filter(p=>p.role==='Planning'&&(HOSTED?pEmail(p.id)&&pEmail(p.id)!==MY_EM():p.uid));if(!ps.length){flash('No planning member has a login yet.');return}
 for(const p of ps){if(HOSTED){try{await c2Send(p.id,{kind:'status',text:tx})}catch(e){}}else await DB.collection('dm/'+p.uid+'/m').doc('x'+uid()).set({id:'x'+uid(),from:ME,kind:'status',text:tx.slice(0,4000),ts:Date.now()})}
 audit('Planning report sent',ps.map(p=>p.n).join(', '),'','');PLANMSG='✓ Sent in Messages to '+ps.map(p=>esc(p.n)).join(', ')+'. '+ps.map(p=>waNotifyText(p.id,'The schedule status report is waiting for you in Messages.')).join(' ');render();
}

// ================= SITE: IRs → quantities (take-off) → payment certificates =================
// Collections: boq (contract items), ir (inspection requests), tko (take-off per IR), cert (payment certificates)
const DUTIES=[['log','Updates the E1/E2 logs (Sources & sync, Aconex)'],['tasks','Adds tasks for others'],['sys','Gets the system notifications (manager deputy)'],['ir','Registers IRs'],['tko','Take-off (quantities)'],['cert','Prepares certificates'],['certok','Approves certificates']];
// duties saved before the 'log' duty existed keep Document Control's log access
const dutiesOf=p=>{if(!p)return [];const d=p.duties||ROLEDUTY[p.role]||[];return p.duties&&!p.dutyV&&p.role==='Document Control'&&!d.includes('log')?d.concat(['log']):d};
const hasDuty=d=>{if(isMgr())return true;return dutiesOf(person(myPid())).includes(d)};
const IRST=['Submitted','A','B','C','D'];const IRN={Submitted:'Submitted, waiting inspection',A:'Approved',B:'Approved with comments',C:'Revise & resubmit',D:'Rejected'};
const irOk=r=>r.st==='A'||r.st==='B';
const tkoOf=id=>COL.tko.find(t=>t.id===id);
const boqOf=c=>COL.boq.find(b=>b.code===c);
const certSorted=()=>COL.cert.slice().sort((a,b)=>(a.n||0)-(b.n||0));
// how much of an IR line is already in certificates (optionally excluding one certificate)
function certQty(irId,boq,except){let q=0;COL.cert.forEach(c=>{if(c.id===except)return;(c.lines||[]).forEach(l=>{if(l.ir===irId&&l.boq===boq)q+=+l.q||0})});return q}
function irCertState(r){const t=tkoOf(r.id);if(!t||!(t.lines||[]).length)return {st:'none',certs:[]};let tot=0,cer=0;const certs=new Set();(t.lines||[]).forEach(l=>{tot+=+l.q||0;const c=certQty(r.id,l.boq);cer+=c});COL.cert.forEach(c=>{if((c.lines||[]).some(l=>l.ir===r.id&&+l.q>0))certs.add(c.n)});return {st:cer<=0?'none':cer+1e-9<tot?'part':'full',certs:[...certs].sort((a,b)=>a-b),tot,cer}}
let siteF={q:'',st:'all',c:'all'},IMP=null,TKO=null,CERT=null,SITEMSG='';
const num=v=>{const n=typeof v==='number'?v:parseFloat(String(v??'').replace(/,/g,''));return isFinite(n)?n:0};
const q3=n=>(Math.round(n*1000)/1000).toLocaleString('en-US',{maximumFractionDigits:3});
const money=n=>(Math.round(n*100)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});

// ---------- generic Excel import with column mapping (ready for the real templates)
const IMPF={
 ir:{title:'IR log',key:'no',fields:[['no','IR no.',1,/\b(ir|inspection).*(no|number|ref)|^ir$|^no\.?$/i],['date','IR date',0,/date/i],['disc','Discipline',0,/disc/i],['loc','Location (floor / zone)',0,/loc|floor|zone|area/i],['desc','Description',0,/desc|activity|work|title/i],['boq','BOQ items (codes, comma separated)',0,/boq|item/i],['st','Status / result',0,/status|result|code/i],['insp','Inspection date',0,/insp|reply/i],['rm','Remarks',0,/remark|note|comment/i]]},
 boq:{title:'BOQ',key:'code',fields:[['code','Item code',1,/code|item|ref|no/i],['desc','Description',0,/desc/i],['unit','Unit',0,/unit|uom/i],['qty','Contract quantity',0,/qty|quant/i],['rate','Rate',0,/rate|price/i]]},
 tko:{title:'Take-off sheet',key:'ir',fields:[['ir','IR no.',1,/\bir\b|inspection/i],['boq','BOQ item code',1,/boq|item|code/i],['qty','Quantity',1,/qty|quant/i],['rm','Remarks',0,/remark|note/i]]}};
async function impRead(kind,file){
 try{await loadXLSX();const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true});IMP={kind,file:file.name,wb,sheet:wb.SheetNames[0]};impSheet(IMP.sheet);render()}catch(e){flash('Could not read this file.')}
}
function impSheet(sh){
 IMP.sheet=sh;const rows=XLSX.utils.sheet_to_json(IMP.wb.Sheets[sh],{header:1,raw:true,defval:null});IMP.rows=rows;
 let h=rows.findIndex(r=>r&&r.filter(c=>typeof c==='string'&&c.trim()).length>=3);if(h<0)h=0;IMP.hdr=h;impAuto();
}
function impAuto(){const H=(IMP.rows[IMP.hdr]||[]).map(c=>String(c??'').trim());IMP.map={};const used=new Set();IMPF[IMP.kind].fields.forEach(([f,,,re])=>{const i=H.findIndex((h,j)=>h&&!used.has(j)&&re.test(h));if(i>=0){IMP.map[f]=i;used.add(i)}})}
function impCard(kind){
 if(!IMP||IMP.kind!==kind)return '';const D=IMPF[kind],H=(IMP.rows[IMP.hdr]||[]).map((c,i)=>[i,String(c??'').trim()||'Column '+(i+1)]);
 const data=IMP.rows.slice(IMP.hdr+1).filter(r=>r&&r.some(c=>c!==null&&c!==''));const prev=data.slice(0,5);
 return `<div class="card" style="margin:12px 0"><h3>Import ${D.title} — ${esc(IMP.file)}</h3><p class="cnt">Match the columns of your sheet once; the same layout is read the same way next time.</p>
 <form class="f" id="impf" style="box-shadow:none;border:0;padding:0;margin:0"><label>Sheet<select name="sheet">${IMP.wb.SheetNames.map(s=>`<option ${s===IMP.sheet?'selected':''}>${esc(s)}</option>`).join('')}</select></label><label>Header row<input type="number" name="hdr" min="1" value="${IMP.hdr+1}"></label>
 ${D.fields.map(([f,l,req])=>`<label>${l}${req?' *':''}<select name="m_${f}"><option value="">—</option>${H.map(([i,h])=>`<option value="${i}" ${IMP.map[f]===i?'selected':''}>${esc(h)}</option>`).join('')}</select></label>`).join('')}
 <div class="w scroll"><table class="t"><thead><tr>${D.fields.map(([,l])=>`<th>${l}</th>`).join('')}</tr></thead><tbody>${prev.map(r=>`<tr>${D.fields.map(([f])=>`<td>${esc(impVal(r,f))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <div class="w act"><button class="btn r" type="submit" name="go" value="1">Import ${nf(data.length)} rows</button><button type="button" data-impcancel="1">Cancel</button></div></form></div>`;
}
function impVal(r,f){const i=IMP.map[f];if(i==null)return '';const v=r[i];return v instanceof Date?dstr(v):v==null?'':String(v).trim()}
async function impApply(){
 const D=IMPF[IMP.kind],miss=D.fields.filter(([f,,req])=>req&&IMP.map[f]==null);if(miss.length){flash('Match the required columns: '+miss.map(m=>m[1]).join(', '));return}
 const data=IMP.rows.slice(IMP.hdr+1).filter(r=>r&&r.some(c=>c!==null&&c!=='')),me=myPid()||'',ts=Date.now();let n=0;
 if(IMP.kind==='boq'){const sets=[];data.forEach(r=>{const code=impVal(r,'code');if(!code)return;const old=boqOf(code);sets.push({...(old||{}),id:old?old.id:'b'+hsh(code)+sid(code).slice(-10),code,desc:impVal(r,'desc')||(old&&old.desc)||'',unit:impVal(r,'unit')||(old&&old.unit)||'',qty:num(impVal(r,'qty'))||(old&&old.qty)||0,rate:num(impVal(r,'rate'))||(old&&old.rate)||0,ts,by:me})});await bulk('boq',sets,[],'Importing BOQ');n=sets.length}
 if(IMP.kind==='ir'){const sets=[];data.forEach(r=>{const no=impVal(r,'no');if(!no)return;const old=COL.ir.find(x=>x.no===no),st=(impVal(r,'st')||'').toUpperCase(),S=['A','B','C','D'].find(c=>st===c||st.startsWith(c+' ')||st.startsWith(c+'-'))||(/approved with|as noted/i.test(st)?'B':/approved/i.test(st)?'A':/reject/i.test(st)?'D':/revise|resubmit/i.test(st)?'C':(old?old.st:'Submitted'));
   sets.push({...(old||{}),id:old?old.id:'ir'+hsh(no)+sid(no).slice(-10),no,date:impVal(r,'date')||(old&&old.date)||TODAY,disc:impVal(r,'disc')||(old&&old.disc)||'',loc:impVal(r,'loc')||(old&&old.loc)||'',desc:impVal(r,'desc')||(old&&old.desc)||'',boq:(impVal(r,'boq')||'').split(/[,;\n]+/).map(s=>s.trim()).filter(Boolean).concat(old?old.boq||[]:[]).filter((v,i,a)=>a.indexOf(v)===i),st:S,insp:impVal(r,'insp')||(old&&old.insp)||'',rm:impVal(r,'rm')||(old&&old.rm)||'',ts,by:old?old.by:me})});await bulk('ir',sets,[],'Importing IRs');n=sets.length}
 if(IMP.kind==='tko'){const by={};data.forEach(r=>{const ir=impVal(r,'ir'),b=impVal(r,'boq');if(!ir||!b)return;(by[ir]=by[ir]||[]).push({boq:b,q:num(impVal(r,'qty')),rm:impVal(r,'rm')})});
  const sets=[],unknown=[];Object.entries(by).forEach(([no,lines])=>{const r=COL.ir.find(x=>x.no===no);if(!r){unknown.push(no);return}const old=tkoOf(r.id);sets.push({...(old||{}),id:r.id,ir:no,lines,st:old&&old.st==='done'?'done':'draft',file:IMP.file.slice(0,80),ts,by:me})});
  await bulk('tko',sets,[],'Importing take-off');n=sets.length;if(unknown.length)flash(`${unknown.length} IR numbers in the sheet are not in the IR log: ${unknown.slice(0,5).join(', ')}`)}
 audit('Imported '+D.title,IMP.file,'',n+' records','import');note('imp'+ts,'sync',`${D.title} imported from ${IMP.file}: ${n} records`);SITEMSG=`Imported ${n} records from ${IMP.file}.`;IMP=null;render();
}
const impBtn=(kind,label)=>hasDuty(kind==='boq'?'certok':kind==='tko'?'tko':'ir')&&DB?`<label class="btn sm" style="cursor:pointer">⬆ ${label}<input type="file" accept=".xlsx,.xls,.csv" data-imp="${kind}" style="display:none"></label>`:'';

// ---------- IR log
function vIr(){
 const q=siteF.q.toLowerCase(),all=COL.ir.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.no).localeCompare(String(a.no)));
 const cs=certSorted();const f=all.filter(r=>{const s=irCertState(r),t=tkoOf(r.id);
  if(siteF.st!=='all'){if(siteF.st==='notko'&&(!irOk(r)||(t&&t.st==='done')))return false;if(siteF.st==='tko'&&!(t&&t.st==='done'))return false;if(siteF.st==='ready'&&!(irOk(r)&&t&&t.st==='done'&&s.st!=='full'))return false;if(IRST.includes(siteF.st)&&r.st!==siteF.st)return false}
  if(siteF.c!=='all'){if(siteF.c==='none'&&s.st!=='none')return false;if(siteF.c==='part'&&s.st!=='part')return false;if(/^\d+$/.test(siteF.c)&&!s.certs.includes(+siteF.c))return false}
  return !q||[r.no,r.desc,r.loc,r.disc,(r.boq||[]).join(' ')].join(' ').toLowerCase().includes(q)});
 const chip=(k,v,l)=>`<button type="button" class="chip ${siteF[k]===v?'on':''}" data-sitef="${k}" data-v="${v}">${l}</button>`;
 const C=count(all,r=>r.st),tk=all.filter(r=>(tkoOf(r.id)||{}).st==='done').length,ready=all.filter(r=>{const t=tkoOf(r.id);return irOk(r)&&t&&t.st==='done'&&irCertState(r).st!=='full'}).length;
 return `<section class="sec"><div class="sh2"><h2>Site — IR log</h2><div class="act" style="margin:0">${hasDuty('ir')&&DB?'<button type="button" class="btn sm" data-irnew="1">+ New IR</button>':''}${impBtn('ir','Upload IR log')}</div></div>
 <p class="lead">Site engineers register IRs here or upload their IR log. The quantity surveyor adds the take-off per IR, and approved IRs with quantities go into payment certificates, whole or in parts.</p>${dbNote()}${SITEMSG?`<div class="msg">${esc(SITEMSG)}</div>`:''}${impCard('ir')}${TKO?tkoForm():''}
 <div class="grid k6">${kpi('s1','IRs',nf(all.length),'registered','NS')}${kpi('s2','Approved (A/B)',nf((C.A||0)+(C.B||0)),'','A')}${kpi('s3','Waiting inspection',nf(C.Submitted||0),'','UR')}${kpi('s4','C / D',nf((C.C||0)+(C.D||0)),'','C')}${kpi('s5','Take-off done',nf(tk),'quantities in','SUB')}${kpi('s6','Ready for a certificate',nf(ready),'approved, quantities in, not fully certified','A')}</div>
 <div class="bar" style="margin-top:14px"><input type="search" id="siteq" value="${esc(siteF.q)}" placeholder="Search IR no., description, location or BOQ item…"></div>
 <div class="chips">${chip('st','all','All')}${IRST.map(s=>chip('st',s,s==='Submitted'?'Waiting inspection':s+' · '+IRN[s])).join('')}${chip('st','notko','Approved, no take-off')}${chip('st','tko','Take-off done')}${chip('st','ready','Ready for certificate')}</div>
 <div class="chips">${chip('c','all','Any certificate')}${chip('c','none','Not in any certificate')}${chip('c','part','Partly certified')}${cs.map(c=>chip('c',String(c.n),'In certificate #'+c.n)).join('')}</div>
 <p class="cnt">Showing ${nf(f.length)} of ${nf(all.length)}</p>
 <div class="list">${f.slice(0,300).map(r=>{const t=tkoOf(r.id),s=irCertState(r);return `<div class="it tap" role="button" tabindex="0" data-ir="${esc(r.id)}">${tag(r.st==='Submitted'?'UR':r.st)}<div><div class="t">${esc(r.no)} — ${esc(r.desc||'')}</div><div class="m"><span>${esc(r.disc||'')}</span>${r.loc?`<span>${esc(r.loc)}</span>`:''}<span>IR <b class="n">${fd(r.date)}</b></span>${r.insp?`<span>Inspected <b class="n">${fd(r.insp)}</b></span>`:''}<span class="${t&&t.st==='done'?'ok':irOk(r)?'no':''}">${t?(t.st==='done'?'✓ Take-off done':'Take-off in progress'):irOk(r)?'No take-off yet':''}</span>${s.certs.length?`<span>Certificate ${s.certs.map(n=>'#'+n).join(', ')}${s.st==='part'?' (part)':''}</span>`:''}</div>${(r.boq||[]).length?`<div class="m"><span>BOQ: ${esc(r.boq.join(', '))}</span></div>`:''}</div></div>`}).join('')||'<p class="cnt" style="padding:12px 0">No IRs yet.</p>'}</div></section>`;
}
function irDetail(id,edit){
 const r=id?COL.ir.find(x=>x.id===id):{no:'',date:TODAY,disc:(myDisc()||[''])[0]||'',loc:'',desc:'',boq:[],st:'Submitted',insp:'',rm:''};if(!r)return;const t=id?tkoOf(id):null,s=id?irCertState(r):{certs:[]};
 let h;
 if(edit){h=`<h3>${id?'Edit '+esc(r.no):'New IR'}</h3><form class="f" id="irf" data-id="${esc(id||'')}" style="box-shadow:none;border:0;padding:0"><label>IR no. *<input name="no" required maxlength="60" value="${esc(r.no)}"></label><label>IR date<input type="date" name="date" value="${esc(r.date||'')}"></label><label>Discipline<input name="disc" maxlength="60" value="${esc(r.disc||'')}"></label><label>Location (floor / zone)<input name="loc" maxlength="100" value="${esc(r.loc||'')}"></label><label class="w">Description<input name="desc" maxlength="300" value="${esc(r.desc||'')}"></label><label class="w">BOQ items (codes, comma separated)<input name="boq" maxlength="400" value="${esc((r.boq||[]).join(', '))}" list="boqlist"><datalist id="boqlist">${COL.boq.slice(0,500).map(b=>`<option value="${esc(b.code)}">${esc(b.desc.slice(0,60))}</option>`).join('')}</datalist></label><label>Status<select name="st">${IRST.map(x=>`<option value="${x}" ${r.st===x?'selected':''}>${x} · ${IRN[x]}</option>`).join('')}</select></label><label>Inspection date<input type="date" name="insp" value="${esc(r.insp||'')}"></label><label class="w">Remarks<input name="rm" maxlength="300" value="${esc(r.rm||'')}"></label><div class="w act"><button class="btn r" type="submit">Save</button><button type="button" data-dlgclose="1">Cancel</button></div></form>`}
 else{const row=(l,v)=>v?`<tr><th>${l}</th><td>${esc(v)}</td></tr>`:'';
  h=`<div class="act" style="float:inline-end;margin:0 10px 0 0">${hasDuty('ir')?`<button type="button" class="btn sm" data-iredit="${esc(id)}">✎ Edit</button>`:''}${hasDuty('tko')?`<button type="button" class="btn sm" data-tko="${esc(id)}">${t?'Edit take-off':'+ Take-off'}</button>`:''}</div><h3>${esc(r.no)}</h3><p>${tag(r.st==='Submitted'?'UR':r.st)} <b>${IRN[r.st]}</b></p><table class="t">${row('Description',r.desc)}${row('Discipline',r.disc)}${row('Location',r.loc)}${row('IR date',fd(r.date))}${row('Inspection date',r.insp?fd(r.insp):'')}${row('BOQ items',(r.boq||[]).join(', '))}${row('Remarks',r.rm)}${row('Registered by',pName(r.by))}</table>
  <h3 style="margin-top:14px">Take-off ${t?`<span class="pill">${t.st==='done'?'Done':'In progress'}${t.by?' · '+esc(pName(t.by)):''}</span>`:''}</h3>${t&&(t.lines||[]).length?`<div class="scroll"><table class="t"><thead><tr><th>BOQ item</th><th>Description</th><th>Unit</th><th>Quantity</th><th>In certificates</th><th>Remaining</th></tr></thead><tbody>${t.lines.map(l=>{const b=boqOf(l.boq)||{},c=certQty(r.id,l.boq);return `<tr><td><code>${esc(l.boq)}</code></td><td>${esc(b.desc||'')}</td><td>${esc(b.unit||'')}</td><td class="n">${q3(+l.q)}</td><td class="n">${q3(c)}</td><td class="n ${+l.q-c>0?'':'ok'}">${q3(+l.q-c)}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="cnt">No quantities yet.</p>'}
  ${s.certs.length?`<p class="cnt">In certificate ${s.certs.map(n=>'#'+n).join(', ')}.</p>`:''}`}
 $('#dlgBody').innerHTML=h;const d=$('#dlg');if(!d.open){try{d.showModal()}catch(e){d.setAttribute('open','')}}
}
async function saveIr(f){const o=Object.fromEntries(new FormData(f).entries()),id=f.dataset.id,old=id?COL.ir.find(x=>x.id===id):null,no=o.no.trim();
 if(!old&&COL.ir.some(x=>x.no===no)){flash('This IR number already exists.');return}
 const r={...(old||{}),id:old?old.id:'ir'+hsh(no)+sid(no).slice(-10),no,date:o.date||TODAY,disc:o.disc.trim(),loc:o.loc.trim(),desc:o.desc.trim(),boq:o.boq.split(/[,;]+/).map(s=>s.trim()).filter(Boolean),st:o.st,insp:o.insp||'',rm:o.rm.trim(),ts:Date.now(),by:old?old.by:(myPid()||'')};
 await save('ir',r);audit(old?'IR edited':'IR registered',no,old?old.st:'',r.st);if(!old||old.st!==r.st)note('irn'+r.id+r.st,'sync',`${no} — ${r.desc||''}: ${IRN[r.st]}`,no,['mgr',r.by]);closeDlg();
}

// ---------- take-off (quantity surveyor)
function tkoForm(){const r=COL.ir.find(x=>x.id===TKO.id);if(!r)return '';const lines=TKO.lines;
 return `<div class="card" style="margin:12px 0;border-inline-start:4px solid var(--brand)"><h3>Take-off — ${esc(r.no)} ${esc(r.desc||'')}</h3><form class="f" id="tkof" style="box-shadow:none;border:0;padding:0;margin:0"><div class="w scroll"><table class="t"><thead><tr><th>BOQ item</th><th>Description</th><th>Unit</th><th>Quantity</th><th>Remarks</th><th></th></tr></thead><tbody>${lines.map((l,i)=>{const b=boqOf(l.boq)||{};return `<tr><td><input name="b${i}" value="${esc(l.boq)}" list="boqlist2" style="min-width:120px"></td><td class="cnt">${esc(b.desc||'')}</td><td class="cnt">${esc(b.unit||'')}</td><td><input name="q${i}" type="number" step="any" value="${esc(l.q)}"></td><td><input name="r${i}" value="${esc(l.rm||'')}" maxlength="200"></td><td><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-tkodel="${i}">✕</button></td></tr>`}).join('')}</tbody></table><datalist id="boqlist2">${COL.boq.slice(0,800).map(b=>`<option value="${esc(b.code)}">${esc(b.desc.slice(0,60))}</option>`).join('')}</datalist></div>
 <div class="w act"><button type="button" data-tkoadd="1">+ Line</button><button class="btn" type="submit" name="s" value="draft">Save draft</button><button class="btn r" type="submit" name="s" value="done">Take-off done — tell the manager</button><button type="button" data-tkocancel="1">Cancel</button></div></form>${COL.boq.length?'':'<p class="cnt">Tip: upload the BOQ in Certificates → BOQ so item codes show their description and unit.</p>'}</div>`}
function tkoRead(){const f=$('#tkof');if(!f)return TKO.lines;const o=Object.fromEntries(new FormData(f).entries());return TKO.lines.map((l,i)=>({boq:(o['b'+i]||'').trim(),q:num(o['q'+i]),rm:(o['r'+i]||'').trim()}))}
async function saveTko(s){const r=COL.ir.find(x=>x.id===TKO.id);if(!r)return;const lines=tkoRead().filter(l=>l.boq);if(s==='done'&&!lines.length){flash('Add at least one quantity line.');return}
 const old=tkoOf(r.id),me=myPid()||'';await save('tko',{...(old||{}),id:r.id,ir:r.no,lines,st:s,ts:Date.now(),by:me});audit('Take-off '+(s==='done'?'done':'saved'),r.no,old?old.st:'',lines.length+' lines');
 if(s==='done'&&(!old||old.st!=='done')){note('tko'+r.id+Date.now(),'sync',`Take-off done for ${r.no} by ${pName(me)} (${lines.length} BOQ lines)`,r.no);
  if(!isMgr()&&ME&&DB){const tx=`Take-off done for ${r.no} — ${r.desc||''}: ${lines.length} BOQ lines.\n${lines.map(l=>`• ${l.boq}: ${q3(l.q)} ${(boqOf(l.boq)||{}).unit||''}`).join('\n')}`.slice(0,4000);if(HOSTED){if(ownerP())c2Send(ownerP().id,{kind:'msg',text:tx}).catch(()=>{})}else DB.collection('dm/'+ME+'/m').doc('x'+uid()).set({id:'x'+uid(),from:ME,kind:'msg',text:tx,ts:Date.now()}).catch(()=>{})}}
 TKO=null;render()}

// ---------- payment certificates
const CST=['Preparing','Submitted','Approved','Paid'];
function vCert(){
 const cs=certSorted(),boqN=COL.boq.length;
 const ready=COL.ir.filter(r=>{const t=tkoOf(r.id);return irOk(r)&&t&&t.st==='done'&&irCertState(r).st!=='full'});
 return `<section class="sec"><div class="sh2"><h2>Payment certificates</h2><div class="act" style="margin:0">${isMgr()&&DB?'<button type="button" class="btn r" data-certnew="1">+ New certificate</button>':''}</div></div>
 <p class="lead">The manager starts a certificate and assigns who prepares it; that person picks the approved IRs (whole or part quantities). Certificates are cumulative per BOQ item. The final layout and deductions will follow your certificate template once it is added.</p>${dbNote()}${SITEMSG?`<div class="msg">${esc(SITEMSG)}</div>`:''}
 ${CERT&&CERT.newForm?certNewForm():''}${CERT&&CERT.id?certEditor():''}
 <div class="kp money" style="margin-bottom:12px"><div><b>${nf(cs.length)}</b><span>Certificates</span></div><div class="${ready.length?'hot':''}"><b>${nf(ready.length)}</b><span>IRs ready to certify</span></div><div><b>${nf(boqN)}</b><span>BOQ items</span></div><div><b>${money(cs.reduce((a,c)=>a+certTotals(c).gross,0))}</b><span>Gross certified to date</span></div></div>
 <div class="list">${cs.slice().reverse().map(c=>{const T=certTotals(c),irs=new Set((c.lines||[]).filter(l=>+l.q>0).map(l=>l.ir)).size;return `<div class="it tap" role="button" tabindex="0" data-cert="${esc(c.id)}"><span class="tag" style="background:var(--${c.st==='Paid'||c.st==='Approved'?'A':c.st==='Submitted'?'UR':'C'})">#${c.n}</span><div><div class="t">Certificate #${c.n} — ${esc(c.st)}</div><div class="m"><span>Prepared by ${esc(pName(c.owner))}</span>${c.from||c.to?`<span>Period ${fd(c.from)} → ${fd(c.to)}</span>`:''}<span>${irs} IRs</span><span>Gross ${money(T.gross)}</span><span>Net ${money(T.net)}</span></div></div></div>`}).join('')||'<p class="cnt" style="padding:12px 0">No certificates yet.</p>'}</div></section>
 <section class="sec"><div class="sh2"><h2>BOQ</h2><div class="act" style="margin:0">${impBtn('boq','Upload BOQ')}</div></div><p class="lead">Contract items with unit, quantity and rate; used by the take-off and certificates.</p>${impCard('boq')}
 <div class="scroll card"><table class="t"><thead><tr><th>Code</th><th>Description</th><th>Unit</th><th>Contract qty</th><th>Rate</th><th>Certified to date</th><th>%</th></tr></thead><tbody>${COL.boq.slice().sort((a,b)=>String(a.code).localeCompare(String(b.code),undefined,{numeric:true})).slice(0,400).map(b=>{const c=COL.cert.reduce((a,x)=>a+(x.lines||[]).filter(l=>l.boq===b.code).reduce((s,l)=>s+(+l.q||0),0),0);return `<tr><td><code>${esc(b.code)}</code></td><td>${esc(b.desc)}</td><td>${esc(b.unit)}</td><td class="n">${q3(+b.qty||0)}</td><td class="n">${money(+b.rate||0)}</td><td class="n">${q3(c)}</td><td class="n">${b.qty?Math.round(c/b.qty*100)+'%':'—'}</td></tr>`}).join('')||'<tr><td colspan="7" class="cnt">No BOQ yet.</td></tr>'}</tbody></table></div></section>
 <section class="sec"><div class="sh2"><h2>Take-off sheets</h2><div class="act" style="margin:0">${impBtn('tko','Upload take-off sheet')}</div></div><p class="lead">Upload the approved take-off template (one row per IR and BOQ item), or enter quantities per IR from the IR log.</p>${impCard('tko')}</section>`;
}
function certTotals(c){let gross=0;(c.lines||[]).forEach(l=>{gross+=(+l.q||0)*(+((boqOf(l.boq)||{}).rate)||0)});let ded=0;(c.ded||[]).forEach(d=>{ded+=d.t==='%'?gross*(+d.v||0)/100:(+d.v||0)});return {gross,ded,net:gross-ded}}
function certNewForm(){const n=Math.max(0,...COL.cert.map(c=>c.n||0))+1,prev=certSorted().slice(-1)[0];
 return `<div class="card" style="margin:12px 0"><h3>New certificate #${n}</h3><form class="f" id="certnf" data-n="${n}" style="box-shadow:none;border:0;padding:0;margin:0"><label>Prepared by<select name="owner">${pOpt('',p=>(p.duties||[]).includes('cert')||(p.duties||[]).includes('tko')||p.role==='Manager')}${pOpt('',p=>!((p.duties||[]).includes('cert')||(p.duties||[]).includes('tko')||p.role==='Manager'))}</select></label><label>Period from<input type="date" name="from" value="${esc(prev&&prev.to?addDays(prev.to,1):'')}"></label><label>Period to<input type="date" name="to" value="${TODAY}"></label><label>Due<input type="date" name="due" value="${addDays(TODAY,3)}"></label><label class="w">Note to the person preparing it<input name="msg" maxlength="400" value="Please prepare payment certificate #${n} with all approved IRs that have quantities."></label><div class="w act"><button class="btn r" type="submit">Create and send</button><button type="button" data-certcancel="1">Cancel</button></div></form><p class="cnt">Deductions are copied from the previous certificate; you can change them inside the certificate.</p></div>`}
function certEditor(){
 const c=COL.cert.find(x=>x.id===CERT.id);if(!c)return '';const canEd=(hasDuty('cert')||myPid()===c.owner||isMgr())&&c.st==='Preparing',canOk=hasDuty('certok');
 const sel={};(c.lines||[]).forEach(l=>{sel[l.ir+'|'+l.boq]=l.q});
 const cand=COL.ir.filter(r=>irOk(r)&&tkoOf(r.id)&&tkoOf(r.id).st==='done').map(r=>({r,lines:tkoOf(r.id).lines.map(l=>({...l,before:certQty(r.id,l.boq,c.id),now:sel[r.id+'|'+l.boq]||0}))})).filter(x=>x.lines.some(l=>l.now>0||(+l.q-l.before)>1e-9));
 const T=certTotals(c),prevG=certSorted().filter(x=>x.n<c.n).reduce((a,x)=>a+certTotals(x).gross,0);
 const byBoq={};(c.lines||[]).forEach(l=>{const b=byBoq[l.boq]=byBoq[l.boq]||{q:0};b.q+=+l.q||0});
 return `<div class="card" style="margin:12px 0;border-inline-start:4px solid var(--brand)"><div class="sh2"><h3>Certificate #${c.n} — ${esc(c.st)}</h3><div class="act" style="margin:0"><button type="button" class="btn sm" data-certxls="${esc(c.id)}">⬇ Export (.xlsx)</button><button type="button" data-certclose="1">Close</button></div></div>
 <p class="cnt">Prepared by ${esc(pName(c.owner))}${c.due?' · due '+fd(c.due):''}${c.from||c.to?' · period '+fd(c.from)+' → '+fd(c.to):''}</p>
 <form id="certf" data-id="${esc(c.id)}"><h3 style="margin-top:10px">IRs in this certificate</h3>${canEd?'<p class="cnt">Tick an IR to take all its remaining quantity, or type a part quantity per line.</p>':''}
 <div class="scroll"><table class="t"><thead><tr><th></th><th>IR</th><th>BOQ item</th><th>Unit</th><th>Take-off</th><th>Earlier certificates</th><th>This certificate</th><th>Remaining</th></tr></thead><tbody>${cand.map(({r,lines})=>lines.map((l,i)=>{const b=boqOf(l.boq)||{},rem=+l.q-l.before-l.now;return `<tr>${i===0?`<td rowspan="${lines.length}">${canEd?`<input type="checkbox" data-certall="${esc(r.id)}" ${lines.every(z=>z.now>0&&Math.abs(+z.q-z.before-z.now)<1e-9)?'checked':''} style="width:18px;height:18px">`:''}</td><td rowspan="${lines.length}"><b>${esc(r.no)}</b><div class="cnt" style="margin:0">${esc((r.desc||'').slice(0,60))}</div></td>`:''}<td><code>${esc(l.boq)}</code> <span class="cnt">${esc((b.desc||'').slice(0,40))}</span></td><td>${esc(b.unit||'')}</td><td class="n">${q3(+l.q)}</td><td class="n">${q3(l.before)}</td><td>${canEd?`<input type="number" step="any" min="0" max="${+l.q-l.before}" data-certq="${esc(r.id+'|'+l.boq)}" value="${l.now||''}" style="width:110px">`:`<span class="n">${q3(l.now)}</span>`}</td><td class="n ${rem<=1e-9?'ok':''}">${q3(rem)}</td></tr>`}).join('')).join('')||'<tr><td colspan="8" class="cnt">No approved IRs with remaining quantities.</td></tr>'}</tbody></table></div></form>
 <h3 style="margin-top:14px">Summary by BOQ item (cumulative)</h3><div class="scroll"><table class="t"><thead><tr><th>BOQ item</th><th>Unit</th><th>Rate</th><th>Previous</th><th>This certificate</th><th>Cumulative</th><th>Amount this certificate</th></tr></thead><tbody>${Object.entries(byBoq).map(([code,v])=>{const b=boqOf(code)||{},prev=certSorted().filter(x=>x.n<c.n).reduce((a,x)=>a+(x.lines||[]).filter(l=>l.boq===code).reduce((s,l)=>s+(+l.q||0),0),0);return `<tr><td><code>${esc(code)}</code> ${esc((b.desc||'').slice(0,50))}</td><td>${esc(b.unit||'')}</td><td class="n">${money(+b.rate||0)}</td><td class="n">${q3(prev)}</td><td class="n">${q3(v.q)}</td><td class="n">${q3(prev+v.q)}</td><td class="n">${money(v.q*(+b.rate||0))}</td></tr>`}).join('')||'<tr><td colspan="7" class="cnt">Nothing selected yet.</td></tr>'}</tbody></table></div>
 <h3 style="margin-top:14px">Deductions</h3><div class="scroll"><table class="t"><thead><tr><th>Deduction</th><th>Type</th><th>Value</th><th>Amount</th><th></th></tr></thead><tbody>${(c.ded||[]).map((d,i)=>`<tr><td>${canEd?`<input data-dedn="${i}" value="${esc(d.n)}">`:esc(d.n)}</td><td>${canEd?`<select data-dedt="${i}"><option value="%" ${d.t==='%'?'selected':''}>% of gross</option><option value="a" ${d.t!=='%'?'selected':''}>Amount</option></select>`:(d.t==='%'?'% of gross':'Amount')}</td><td>${canEd?`<input type="number" step="any" data-dedv="${i}" value="${esc(d.v)}">`:esc(d.v)}</td><td class="n">${money(d.t==='%'?T.gross*(+d.v||0)/100:+d.v||0)}</td><td>${canEd?`<button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-deddel="${i}">✕</button>`:''}</td></tr>`).join('')||'<tr><td colspan="5" class="cnt">No deductions.</td></tr>'}</tbody></table></div>${canEd?'<div class="act"><button type="button" data-dedadd="1">+ Deduction</button></div>':''}
 <div class="kp money" style="margin-top:12px"><div><b>${money(prevG)}</b><span>Previous certificates (gross)</span></div><div><b>${money(T.gross)}</b><span>This certificate (gross)</span></div><div><b>${money(prevG+T.gross)}</b><span>Cumulative (gross)</span></div><div><b>${money(T.ded)}</b><span>Deductions</span></div><div class="hot"><b>${money(T.net)}</b><span>Net this certificate</span></div></div>
 <div class="act" style="margin-top:12px">${canEd?`<button type="button" class="btn r" data-certst="Submitted">Submit to manager</button>`:''}${canOk&&c.st==='Submitted'?`<button type="button" class="btn r" data-certst="Approved">Approve</button><button type="button" data-certst="Preparing">Return for changes</button>`:''}${canOk&&c.st==='Approved'?`<button type="button" data-certst="Paid">Mark paid</button>`:''}${isMgr()&&c.st==='Preparing'&&!(c.lines||[]).length?`<button type="button" style="background:var(--D);color:#fff" data-certdel="${esc(c.id)}">Delete</button>`:''}</div></div>`;
}
let certSave=null;
function certPatch(fn){const c=COL.cert.find(x=>x.id===CERT.id);if(!c)return;const n={...c,lines:(c.lines||[]).map(l=>({...l})),ded:(c.ded||[]).map(d=>({...d}))};fn(n);n.upd=Date.now();COL.cert=COL.cert.map(x=>x.id===n.id?n:x);clearTimeout(certSave);certSave=setTimeout(()=>{save('cert',n);audit('Certificate #'+n.n+' edited','','',`${new Set(n.lines.map(l=>l.ir)).size} IRs`)},700);render()}
function setLine(n,ir,boq,q){n.lines=n.lines.filter(l=>!(l.ir===ir&&l.boq===boq));if(q>0)n.lines.push({ir,boq,q})}
async function certCreate(f){const o=Object.fromEntries(new FormData(f).entries()),n=+f.dataset.n,prev=certSorted().slice(-1)[0];
 const c={id:'c'+uid(),n,owner:o.owner,from:o.from||'',to:o.to||'',due:o.due||'',st:'Preparing',lines:[],ded:prev?(prev.ded||[]).map(d=>({...d})):[{n:'Retention',t:'%',v:10}],by:myPid()||'',ts:Date.now()};
 await save('cert',c);audit('Certificate #'+n+' started','',"",'prepared by '+pName(o.owner));note('cert'+c.id,'order',`Certificate #${n} started — prepared by ${pName(o.owner)}, due ${fd(o.due)}`,'',['mgr',o.owner]);
 const p=person(o.owner);if(isMgr()&&p&&(HOSTED?pEmail(p.id)&&pEmail(p.id)!==MY_EM():p.uid&&p.uid!==ME)&&DB){await (HOSTED?c2Send(p.id,{kind:'order',due:o.due||addDays(TODAY,3),text:`Payment certificate #${n}: ${o.msg||''}`}):DB.collection('dm/'+p.uid+'/m').doc('x'+uid()).set({id:'x'+uid(),from:ME,kind:'order',due:o.due||addDays(TODAY,3),st:'open',text:`Payment certificate #${n}: ${o.msg||''}`,ts:Date.now()})).catch(()=>{})}
 SITEMSG=`Certificate #${n} created${p&&p.uid?' and sent to '+p.n+' in Messages':''}.`;CERT={id:c.id};render();
}
async function certXls(id){const c=COL.cert.find(x=>x.id===id);if(!c)return;try{await loadXLSX()}catch(e){flash('Could not load the Excel library.');return}const dl=await window.claude?.use('downloads');if(!dl){flash('Downloads are not available in this view.');return}
 const prevC=certSorted().filter(x=>x.n<c.n),T=certTotals(c),wb=XLSX.utils.book_new();const codes=[...new Set(c.lines.map(l=>l.boq))];
 const sum=[['Payment certificate #'+c.n,'','Period',xd(c.from),xd(c.to)],[],['BOQ item','Description','Unit','Rate','Previous qty','This certificate qty','Cumulative qty','Amount this certificate'],...codes.map(code=>{const b=boqOf(code)||{},pv=prevC.reduce((a,x)=>a+x.lines.filter(l=>l.boq===code).reduce((s,l)=>s+(+l.q||0),0),0),q=c.lines.filter(l=>l.boq===code).reduce((s,l)=>s+(+l.q||0),0);return [code,b.desc||'',b.unit||'',+b.rate||0,pv,q,pv+q,q*(+b.rate||0)]}),[],['Gross this certificate','','','','','','',T.gross],...(c.ded||[]).map(d=>[d.n,d.t==='%'?d.v+'%':'','','','','','',-(d.t==='%'?T.gross*(+d.v||0)/100:+d.v||0)]),['Net this certificate','','','','','','',T.net]];
 XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(sum,{cellDates:true}),'Certificate');
 XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['IR','Description','BOQ item','Quantity'],...c.lines.map(l=>{const r=COL.ir.find(x=>x.id===l.ir)||{};return [r.no||l.ir,r.desc||'',l.boq,+l.q]})]),'IRs');
 try{await dl.save({filename:`Payment Certificate ${c.n} Civil Defense ${TODAY}.xlsx`,data:new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})])})}catch(e){if(e&&e.code!=='declined')flash('The file could not be saved here.')}}

// ---------- routing & nav
const ICON={ir:'M9 11l2 2 4-4M5 4h14v16H5zM9 4v2h6V4',cert:'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',plan:'M4 4h16v16H4zM4 9h16M9 4v16M13 13h4M13 16h2',rfi:'M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9a2.5 2.5 0 015 0c0 2-2.5 2-2.5 4M12 17h.01',chat:'M4 5h16v11H8l-4 4zM8 10h.01M12 10h.01M16 10h.01',dash:'M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z',issues:'M4 5h16v10H9l-5 4zM8 9h8M8 12h5',e1:'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h8',e2:'M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10',just:'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7zM9 12l2 2 4-4',meet:'M3 4h18v12H3zM8 20h8M12 16v4M7 12l3-3 3 2 4-4',po:'M3 4h2l2 12h12l2-8H6M9 20h.01M18 20h.01',tasks:'M9 6h12M9 12h12M9 18h12M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17',updates:'M4 4h16v12H8l-4 4zM8 9h8M8 12h5',mails:'M3 6h18v12H3zM3 7l9 6 9-6',notes:'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0',sync:'M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5',settings:'M12 9a3 3 0 100 6 3 3 0 000-6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4',audit:'M6 3h9l4 4v14H6zM9 9h6M9 13h6M9 17h4',online:'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 8h.01M16 11a3 3 0 012 5M19 20h2',more:'M5 12h.01M12 12h.01M19 12h.01'};
const ROUTES={dash:['Dashboard',vDash],chat:['Messages',vChat],issues:['Issues',vIssues],e1:['E1 log',()=>vLog('e1')],e2:['E2 log',()=>vLog('e2')],rfi:['RFIs',vRfi],plan:['Planning',vPlan],ir:['IR log',vIr],cert:['Certificates',vCert],just:['Justifications',vJust],meet:['Weekly meeting',vMeet],po:['Procurement',vPO],tasks:['Tasks',vTasks],updates:['Daily updates',vUpd],mails:['Delay emails',vMails],notes:['Notifications',vNotes],sync:['Sources & sync',vSync],settings:['Settings',vSettings],audit:['Audit log',vAudit],online:['Online users',vOnline],more:['More',vMore]};
const GROUPS={dash:'Overview',e1:'Technical office',ir:'Site',just:'Follow-up',mails:'Communication',sync:'Admin'};
const PRIM=['dash','chat','issues','e1','more'];
const DKEY={civil:'Civil',architectural:'Architectural',mechanical:'Mechanical',electrical:'Electrical',ict:'ICT'};
const route=()=>{const h=location.hash.slice(1);if(h.startsWith('d-')&&DKEY[h.slice(2)])return h;return ROUTES[h]?h:'dash'};
let flip=true,PEND=false,guestOK=false;
function vWelcome(){
 if(HOSTED)return `<div style="max-width:560px;margin:8vh auto 0;text-align:center"><img src="logo.png" alt="Vision Construction" style="height:84px"><h1 style="color:var(--pri);font-size:26px;margin:14px 0 6px">Technical Office Control Center</h1><div class="card" style="margin-top:20px;text-align:start"><h3>Almost there</h3><p class="cnt">You are signed in as <b>${esc(MYEMAIL||'')}</b>, but this email is not on the team list yet. Ask the manager to add it in Settings → People.</p></div><p style="margin-top:14px"><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-guest="1">Continue as viewer</button></p></div>`;
 const pend=COL.people.find(x=>x.claim&&x.claim===ME);
 return `<div style="max-width:620px;margin:6vh auto 0;text-align:center"><img src="logo.png" alt="Vision Construction" style="height:84px"><h1 style="color:var(--pri);font-size:28px;margin:14px 0 6px">Technical Office Control Center</h1><p class="cnt" style="font-size:15px">Civil Defense Building · 811024</p>
 ${!ME?`<div class="card" style="margin-top:22px;text-align:start"><h3>Sign in</h3><p class="cnt">Sign in to Claude with the email the manager shared this page with, then open this link again.</p></div>`:
 pend?`<div class="card" style="margin-top:22px;text-align:start"><h3>Waiting for approval</h3><p class="cnt">You asked to sign in as <b>${esc(pend.n)}</b>. The manager has been notified; once approved, your pages open here automatically.</p></div>`:
 `<div class="card" style="margin-top:22px;text-align:start"><h3>Who are you?</h3><p class="cnt">Pick your name once. The manager approves it, then you see your own pages and permissions.</p><div class="list flat" style="max-height:none">${PPL().filter(p=>!p.uid&&p.role!=='Manager').map(p=>`<div class="it" style="align-items:center"><span class="av" style="background:var(--pri)">${esc(first(p.n).slice(0,2))}</span><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><div class="t">${esc(p.n)}</div><div class="m"><span>${esc(p.title||p.role)}</span></div></div><button type="button" class="btn sm" data-meis="${esc(p.id)}">This is me</button></div></div>`).join('')||'<p class="cnt">No names are waiting to be linked. Ask the manager to add you in Settings → People.</p>'}</div></div>`}
 <p style="margin-top:16px"><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-guest="1">Continue as viewer</button></p></div>`;
}
document.addEventListener('focusout',()=>setTimeout(()=>{const a=document.activeElement;if(PEND&&!(a&&a.closest&&a.closest('#main')&&a.matches('input,textarea,select'))){PEND=false;render()}},60));
function render(){
 scopeLogs();
 let r=route();const base=r.startsWith('d-')?'disc':r;
 if(!canSee(base)&&base!=='more'){r='dash'}
 if(r.startsWith('d-')&&!inScope(DKEY[r.slice(2)]))r='dash';
 if(READY&&dbState==='on'&&!IS_OWNER&&!myPid()&&!guestOK&&colLive.people){$('#tabs').innerHTML='';$('#tabs').style.display='none';$('.shell').style.gridTemplateColumns='minmax(0,1fr)';$('#main').innerHTML=vWelcome();$('#whoTop').innerHTML='';return}
 $('#tabs').style.display='';$('.shell').style.gridTemplateColumns='';
 const p=myPid();$('#whoTop').innerHTML=p?`<b>${esc(pName(p))}</b>${esc(myRole())}`:IS_OWNER?'<b>Owner</b>Manager':'';
 $('#tabs').innerHTML=Object.keys(ROUTES).filter(k=>k==='more'||canSee(k)).map(k=>`${GROUPS[k]?`<span class="grp">${GROUPS[k]}</span>`:''}<a href="#${k}" class="${k===r||(k==='dash'&&r.startsWith('d-'))?'on':''} ${PRIM.includes(k)?'pm':''} ${k==='more'?'mo':''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${ICON[k]}"/></svg><span>${ROUTES[k][0]}${k==='rfi'&&myRfiTodo().length?` <b class="pill" style="background:var(--brand);color:#3a1a00">${myRfiTodo().length}</b>`:''}${k==='chat'&&unreadAll()?` <b class="pill" style="background:var(--brand);color:#3a1a00">${unreadAll()}</b>`:''}</span></a>`).join('');
 const ae=document.activeElement,keep=ae&&ae.id==='q'?ae.selectionStart:null;
 if(!flip&&ae&&ae.closest&&ae.closest('#main')&&ae.matches('input,textarea,select')&&ae.id!=='q'&&ae.type!=='file'){PEND=true;return}
 const opn=[...document.querySelectorAll('details.nf[open] form')].map(f=>f.id||f.dataset.key).filter(Boolean);const y=scrollY;
 $('#main').innerHTML=(VIEWAS?`<div class="msg" style="position:sticky;top:64px;z-index:4;background:#fff3cd;border-inline-start:4px solid var(--brand);display:flex;gap:10px;align-items:center;flex-wrap:wrap">👁 Viewing as <b>${esc(pName(VIEWAS))}</b> · ${esc(myRole())}${myDisc()?' · '+esc(myDisc().map(gName).join(', ')):''} — this is what they see. Nothing is saved.<button type="button" class="btn sm" data-viewas="" style="margin-inline-start:auto">Exit</button></div>`:'')+(VIEWAS&&r==='chat'?'<section class="sec"><h2>Messages</h2><p class="cnt">Private conversations are not shown while viewing as someone else.</p></section>':r.startsWith('d-')?vDisc(DKEY[r.slice(2)]):ROUTES[r][1]());
 opn.forEach(id=>{const f=document.getElementById(id)||document.querySelector(`form[data-key="${CSS.escape(id)}"]`);if(f)f.closest('details').open=true});
 if(!flip)scrollTo(0,y);flip=false;
 if(keep!==null){const q=$('#q');if(q){q.focus();q.setSelectionRange(keep,keep)}}
 {const th=$('#thread');if(th)th.scrollTop=th.scrollHeight}
 bell();setTimeout(autoEvents,0);setTimeout(saveKpi,0);setTimeout(prepSnap,300);
}
addEventListener('hashchange',()=>{flip=true;render();scrollTo(0,0)});

// ---------- events
const M=$('#main');
M.addEventListener('input',e=>{if(e.target.id==='siteq'){siteF.q=e.target.value;const pos=e.target.selectionStart;render();const el=$('#siteq');if(el){el.focus();el.setSelectionRange(pos,pos)}return}if(e.target.id==='planq'){planF.q=e.target.value;const pos=e.target.selectionStart;render();const el=$('#planq');if(el){el.focus();el.setSelectionRange(pos,pos)}return}if(e.target.id==='q'){const k=route();ui[k].q=e.target.value;ui[k].n=40;render()}});
M.addEventListener('change',e=>{const T=e.target;
 if(T.id==='rfifile'&&T.files.length){rfiAddFiles(T.files,rfiNew);T.value='';const el=$('#rfiatt');if(el)el.innerHTML=rfiAttList(rfiNew);return}
 if(T.id==='syncfile'&&T.files[0]){readLog(T.files[0]);T.value=''}
 if(T.id==='xerfile'&&T.files[0]){readXer(T.files[0]);T.value=''}
 if(T.dataset.imp&&T.files[0]){impRead(T.dataset.imp,T.files[0]);T.value='';return}
 if(T.closest&&T.closest('#impf')&&IMP){const f=T.closest('#impf'),o=Object.fromEntries(new FormData(f).entries());if(T.name==='sheet'){impSheet(o.sheet)}else if(T.name==='hdr'){IMP.hdr=Math.max(0,(+o.hdr||1)-1);impAuto()}else if(T.name.startsWith('m_')){IMP.map[T.name.slice(2)]=T.value===''?undefined:+T.value}render();return}
 if(T.dataset.pduty&&isMgr()){const q=person(T.dataset.pduty);if(q){const d=new Set(dutiesOf(q));T.checked?d.add(T.value):d.delete(T.value);save('people',{...q,duties:[...d],dutyV:2});audit('Duties',q.n,'',[...d].join(', '))}return}
 if(T.dataset.certq&&CERT){const [ir,boq]=T.dataset.certq.split('|'),t=tkoOf(ir),ln=t&&t.lines.find(l=>l.boq===boq),c=COL.cert.find(x=>x.id===CERT.id);if(!ln||!c)return;const max=+ln.q-certQty(ir,boq,c.id);let q=Math.max(0,Math.min(max,num(T.value)));certPatch(n=>setLine(n,ir,boq,q));return}
 if((T.dataset.dedn||T.dataset.dedt||T.dataset.dedv)!==undefined&&CERT){const i=+(T.dataset.dedn??T.dataset.dedt??T.dataset.dedv);certPatch(n=>{const d=n.ded[i];if(!d)return;if(T.dataset.dedn!==undefined)d.n=T.value.slice(0,80);if(T.dataset.dedt!==undefined)d.t=T.value;if(T.dataset.dedv!==undefined)d.v=num(T.value)});return}
 if(T.id==='acxfile'&&T.files[0])parseAcx(T.files[0]);
 if(T.dataset.pdp&&isMgr()){const q=person(T.dataset.pdp);if(!q)return;if(T.value==='custom'){personDlg(q.id);return}const d=(DPRE.find(x=>x[0]===T.value)||DPRE[0])[2].slice();save('people',{...q,d});audit('Person disciplines',q.n,(q.d||[]).join(', '),d.join(', '));return}
 if(T.dataset.pf&&isMgr()){const pid=T.closest('tr').dataset.pid,q=person(pid);if(!q)return;const f=T.dataset.pf,old=f==='d'?(q.d||[]).join(', '):q[f]||'';const v=f==='d'?T.value.split(',').map(s=>s.trim()).filter(Boolean).map(s=>ALLG.find(g=>g.toLowerCase()===s.toLowerCase())||s):T.value.trim().slice(0,120);if(f==='email'){const dd=dupEmail(v,q.id);if(dd){flash('This email is already on '+dd.n+'. Remove it there first.');T.value=q.email||'';return}}save('people',{...q,[f]:v,...(f==='email'&&lowE(v)!==lowE(q.email)?{uid:null,claim:null,emailTs:Date.now()}:{})});audit('Person '+f,q.n,old,Array.isArray(v)?v.join(', '):v)}
 if(T.dataset.off&&isMgr()){const S=SET(),off={...(S.off||{})},old=off[T.dataset.off]||0;off[T.dataset.off]=Math.max(0,Math.min(120,+T.value||0));save('settings',{...S,id:'main',off});audit('Target offset '+T.dataset.off,'',old,off[T.dataset.off])}
});
M.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.tap')){e.preventDefault();e.target.click()}});
// chat: Enter sends, Shift+Enter starts a new line (the long discipline-status text keeps Enter for new lines)
M.addEventListener('keydown',e=>{const T=e.target;if(e.key!=='Enter'||e.shiftKey||e.isComposing||e.keyCode===229||!T.matches('#chatf textarea')||chatMode==='status')return;e.preventDefault();if(!T.value.trim())return;const f=T.form;if(f.reportValidity()){f.requestSubmit?f.requestSubmit():f.querySelector('button[type=submit]').click()}});
M.addEventListener('click',e=>{
 const T=e.target,g=s=>T.closest(s);let b;
 if(b=g('[data-seedteam]')){if(!isMgr()||COL.people.length)return;b.disabled=true;Promise.resolve([{"id":"mgr","n":"Ahmed Hassan","title":"Technical Office Manager","role":"Manager","d":[],"order":1},{"id":"muqet","n":"Eng. Muqet","title":"Civil & Architectural","role":"Engineer","d":["Civil","Architectural","Staircase","External","Utilities"],"order":2},{"id":"sanad","n":"Eng. Sanad","title":"Mechanical","role":"Engineer","d":["Mechanical"],"order":3},{"id":"amr","n":"Eng. Amr Hussein","title":"Electrical","role":"Engineer","d":["Electrical"],"order":4},{"id":"abdullah","n":"Eng. Abdullah Al Qasem","title":"ICT","role":"Engineer","d":["ICT"],"order":5},{"id":"mousa","n":"Eng. Mousa","title":"Document control","role":"Document Control","d":[],"order":6},{"id":"mussab","n":"Mr. Mussab","title":"Procurement","role":"Procurement","d":[],"order":7},{"id":"waleed","n":"Eng. Waleed Fadl","title":"Egypt — MEP shop drawings","role":"Back-office","d":["Mechanical","Electrical","ICT"],"order":8},{"id":"mostafa","n":"Eng. Mostafa Taha","title":"Egypt — Civil & Arch. shop drawings","role":"Back-office","d":["Civil","Architectural"],"order":9}]).then(T=>bulk('people',T,[],'Adding team')).then(()=>{audit('Team added','9 people','','');render()}).catch(()=>flash('Could not add the team.'));return}
 if(b=g('[data-mklogin]')){const q=person(b.dataset.mklogin);if(!q||!q.email||!isMgr())return;const em=q.email.trim().toLowerCase();b.disabled=true;b.textContent='Working…';
  mkLogin(q).then(render);return}
 if(b=g('[data-acxf]')){ui.e1.s=b.dataset.acxf;ui.e1.g='all';ui.e1.q='';ui.e1.n=40;if(location.hash==='#e1'){e.preventDefault();flip=true;render();scrollTo(0,0)}return}
 if(b=g('[data-signout]')){window.VCC_HOST&&window.VCC_HOST.signOut&&window.VCC_HOST.signOut();return}
 if(b=g('[data-install]')){const ev=window.VCC_INSTALL;if(ev){ev.prompt();ev.userChoice.finally(()=>{window.VCC_INSTALL=null;render()})}return}
 if(b=g('[data-chgok]')){chgDecide(b.dataset.chgok,true);return}
 if(b=g('[data-chgno]')){chgDecide(b.dataset.chgno,false);return}
 if(b=g('[data-chgdone]')){const c=COL.chg.find(x=>x.id===b.dataset.chgdone);if(c)save('chg',{...c,excelOk:true,excelAt:Date.now(),excelBy:myPid()||''});return}
 if(b=g('[data-viewas]')){const s=b.dataset.viewas==='pick'?($('#viewasSel')||{}).value:b.dataset.viewas;viewAs(s||null);return}
 if(b=g('[data-ctnew]')){if(!isMgr())return;const S=SET(),l=(S.ctpl||[]).concat([{id:'ct'+uid(),n:'New template',s:'',b:'Dear {Name},\n\n\n\nRegards,\n{Manager}'}]);save('settings',{...S,id:'main',ctpl:l});return}
 if(b=g('[data-ctdel]')){if(!isMgr())return;const S=SET();save('settings',{...S,id:'main',ctpl:(S.ctpl||[]).filter(x=>x.id!==b.dataset.ctdel)});audit('Email template deleted',b.dataset.ctdel,'','');return}
 if(b=g('[data-ctgo]')){ctDraft();return}
 if(b=g('[data-mreq]')){MREQ=b.dataset.mreq==='1';flip=true;render();return}
 if(b=g('[data-mtgdel]')){if(!isMgr())return;const m=COL.mtgs.find(x=>x.id===b.dataset.mtgdel);if(m){save('mtgs',{...m,deleted:true});note('mc'+m.id,'order',`Meeting cancelled: ${m.title} — ${fd(m.date)} ${m.time||''}`,'',m.att||[])}return}
 if(b=g('[data-mtgno]')){if(!isMgr())return;const m=COL.mtgs.find(x=>x.id===b.dataset.mtgno);if(m){save('mtgs',{...m,st:'declined'});note('mn'+m.id,'order',`Your meeting request was declined: ${m.title}`,'',[m.reqBy])}return}
 if(b=g('[data-punlink]')){if(!isMgr())return;const q=person(b.dataset.punlink);if(!q)return;if(!confirm('Unlink '+q.n+' from the account that signed in on this row? The row stays, as if just added. A login is needed again (Create login).'))return;
  (async()=>{await save('people',{...q,uid:null,claim:null,claimTs:null});
  for(const m of (COL.members||[]).filter(x=>x.pid===q.id&&x.id!==lowE(q.email)))await DB.collection('members').doc(m.id).delete().catch(()=>{})})();
  audit('Person unlinked',q.n,'signed in before','not linked');flash(q.n+' is unlinked.');render();return}
 if(b=g('[data-padd]')){personDlg(null);return}
 if(b=g('[data-pedit]')){personDlg(b.dataset.pedit);return}
 if(b=g('[data-guest]')){guestOK=true;flip=true;render();return}
 if(b=g('[data-del2]')){const k=b.dataset.del2;if(delAsk!==k){delAsk=k;render();setTimeout(()=>{if(delAsk===k){delAsk=null;render()}},4000);return}delAsk=null;const [col,id]=[k.slice(0,k.indexOf(':')),k.slice(k.indexOf(':')+1)];softDel(col,id);if(col==='posts')COL.posts.filter(r=>r.parent===id).forEach(r=>softDel('posts',r.id));return}
 if(b=g('[data-delall]')){if(!isMgr())return;if(delAsk!=='notes-all'){delAsk='notes-all';render();setTimeout(()=>{if(delAsk==='notes-all'){delAsk=null;render()}},4000);return}delAsk=null;const list=COL.notes.filter(n=>!n.deleted&&(nFilter==='all'||n.kind===nFilter));bulk('notes',list.map(n=>({...n,deleted:true,delBy:myPid()||'',delTs:Date.now()})),[],'Deleting').then(()=>{audit('Notifications deleted',nFilter,list.length+' items','');render()});return}
 if(b=g('[data-sitef]')){siteF[b.dataset.sitef]=b.dataset.v;render();return}
 if(b=g('[data-impcancel]')){IMP=null;render();return}
 if(b=g('[data-irnew]')){irDetail(null,true);return}
 if(b=g('[data-ir]')){irDetail(b.dataset.ir);return}
 if(b=g('[data-tkoadd]')){TKO.lines=tkoRead();TKO.lines.push({boq:'',q:0,rm:''});render();return}
 if(b=g('[data-tkodel]')){TKO.lines=tkoRead();TKO.lines.splice(+b.dataset.tkodel,1);render();return}
 if(b=g('[data-tkocancel]')){TKO=null;render();return}
 if(b=g('[data-certnew]')){CERT={newForm:true};render();return}
 if(b=g('[data-certcancel]')){CERT=null;render();return}
 if(b=g('[data-certclose]')){CERT=null;render();return}
 if(b=g('[data-cert]')){CERT={id:b.dataset.cert};SITEMSG='';render();scrollTo(0,0);return}
 if(b=g('[data-certxls]')){certXls(b.dataset.certxls);return}
 if(b=g('[data-certall]')){const ir=b.dataset.certall,t=tkoOf(ir),c=COL.cert.find(x=>x.id===CERT.id);if(!t||!c)return;const on=b.checked;certPatch(n=>t.lines.forEach(l=>setLine(n,ir,l.boq,on?+l.q-certQty(ir,l.boq,c.id):0)));return}
 if(b=g('[data-dedadd]')){certPatch(n=>n.ded.push({n:'Deduction',t:'%',v:0}));return}
 if(b=g('[data-deddel]')){const i=+b.dataset.deddel;certPatch(n=>n.ded.splice(i,1));return}
 if(b=g('[data-certst]')){const c=COL.cert.find(x=>x.id===CERT.id),st=b.dataset.certst;if(!c)return;clearTimeout(certSave);save('cert',{...c,st,[st.toLowerCase()+'At']:Date.now()});audit('Certificate #'+c.n,'',c.st,st);note('cst'+c.id+st+Date.now(),'order',`Certificate #${c.n} is now ${st}`,'',['mgr',c.owner]);
  if(st==='Submitted'&&!isMgr()&&ME&&DB)(HOSTED?(ownerP()?c2Send(ownerP().id,{kind:'msg',text:`Payment certificate #${c.n} is ready for your review: gross ${money(certTotals(c).gross)}, net ${money(certTotals(c).net)}.`,ts:Date.now()}).catch(()=>{}):Promise.resolve()):DB.collection('dm/'+ME+'/m').doc('x'+uid()).set({id:'x'+uid(),from:ME,kind:'msg',text:`Payment certificate #${c.n} is ready for your review: gross ${money(certTotals(c).gross)}, net ${money(certTotals(c).net)}.`,ts:Date.now()})).catch(()=>{});return}
 if(b=g('[data-certdel]')){const c=COL.cert.find(x=>x.id===b.dataset.certdel);if(c){del('cert',c.id);audit('Certificate deleted','#'+c.n,'','');CERT=null}return}
 if(b=g('[data-planf]')){planF[b.dataset.planf]=b.dataset.v;render();return}
 if(b=g('[data-planxls]')){planXls();return}
 if(b=g('[data-plancopy]')){const tx=planSummary(planRows());try{navigator.clipboard.writeText(tx).then(()=>flash('Copied ✓'),()=>flash('Copy failed'))}catch(x){}return}
 if(b=g('[data-plansend]')){planSend();return}
 if(b=g('[data-plansrc]')){if(!canEditLog())return;const S=SET(),v=b.dataset.plansrc;if((S.planSrc||'log')===v)return;save('settings',{...S,id:'main',planSrc:v});audit('Planned dates source',' ',S.planSrc||'log',v);note('plan'+Date.now(),'sync','Planned dates now come from '+(v==='xer'?'the XER':'the logs'));return}
 if(b=g('[data-rfipdel]')){RFIPEND.splice(+b.dataset.rfipdel,1);const el=$('#rfiatt');if(el)el.innerHTML=rfiAttList(rfiNew);return}
 if(b=g('[data-rfixdel]')){RFIDEL.add(b.dataset.rfixdel);const el=$('#rfiatt');if(el)el.innerHTML=rfiAttList(rfiNew);return}
 if(b=g('[data-rfinew]')){RFIPEND=[];RFIDEL=new Set();rfiNew={no:nextRfiNo(),g:(myDisc()||['Civil'])[0],raised:TODAY,need:addDays(TODAY,7),cc:[]};render();return}
 if(b=g('[data-rficancel]')){RFIPEND=[];RFIDEL=new Set();rfiNew=null;render();return}
 if(b=g('[data-rfiwadone]')){rfiWA=null;render();return}
 if(b=g('[data-rfif]')){rfiF=b.dataset.rfif;render();return}
 if(b=g('[data-pickg]')){const gg=b.dataset.pickg;document.querySelectorAll('#rfif input[name=cc]').forEach(i=>{const p=person(i.value);if(p&&((p.d||[]).includes(gg)||p.role===gg))i.checked=true});return}
 if(b=g('[data-rfi]')){rfiDetail(b.dataset.rfi);return}
 if(b=g('[data-wadismiss]')){lastSent=null;render();return}
 if(b=g('[data-chatback]')){chatOpen=false;flip=true;render();scrollTo(0,0);return}
 if(b=g('[data-chatsel]')){chatSel=b.dataset.chatsel;chatOpen=true;if(innerWidth<760)scrollTo(0,0);chatMode='msg';lastSent=null;render();setTimeout(()=>{const t=$('#thread');if(t)t.scrollTop=t.scrollHeight},50);return}
 if(b=g('[data-cmode]')){chatMode=b.dataset.cmode;render();return}
 if(b=g('[data-oack]')){setOrder(b.dataset.oack,'ack');return}
 if(b=g('[data-odone]')){setOrder(b.dataset.odone,'done');return}
 if(g('[data-syncnow]')){syncNow();return}
 if(b=g('[data-older]')){loadOlder(b.dataset.older);return}
 if(g('[data-bkdl]')){backupDownload();return}
 if(g('[data-ghdel]')){if(confirm('Remove the GitHub key? The Sync now button stops working until a new key is added.')){DB.collection('secrets').doc('gh').delete().catch(()=>{});save('settings',{id:'ghkey',set:false,on:TODAY,by:myPid()||''});flash('Key removed.')}return}
 if(b=g('[data-c2clear]')){const id=b.dataset.c2clear,T=C2.th[id];if(!T)return;if(!confirm('Clear this chat? The messages so far are hidden for you only — the other person still sees them.'))return;DB.collection('chats').doc(id).set({...T,h:{...(T.h||{}),[MY_EM()]:Date.now()}}).then(()=>flash('Chat cleared.')).catch(()=>flash('Could not clear the chat.'));return}
 if(b=g('[data-c2ack]')){const [i,m]=b.dataset.c2ack.split('|');c2SetOrder(i,m,'ack');return}
 if(b=g('[data-c2done]')){const [i,m]=b.dataset.c2done.split('|');c2SetOrder(i,m,'done');return}
 if(b=g('[data-startlive]')){startLive(b.dataset.startlive);return}
 if(b=g('[data-applysync]')){applySync(!!($('#rmgone')||{}).checked);return}
 if(b=g('[data-cancelsync]')){SYNC=null;SYNCMSG='';render();return}
 if(b=g('[data-export]')){exportLog(b.dataset.export);return}
 if(b=g('[data-new]')){EDIT={kind:b.dataset.new,i:-1,rows:1};editForm();return}
 if(b=g('[data-ref]')){e.preventDefault();const x=E1.find(z=>z.no===b.dataset.ref);if(x)detail('e1',x._i);return}
 if(b=g('.chip[data-f]')){const k=route();ui[k][b.dataset.f]=b.dataset.v;ui[k].n=40;render();return}
 if(T.id==='more'){ui[route()].n+=60;render();return}
 if(b=g('[data-e1],[data-e2]')){b.dataset.e1!==undefined?detail('e1',+b.dataset.e1):detail('e2',+b.dataset.e2);return}
 if(T.closest('#shareSnap')){repDlg('share');return}
 if(T.closest('#dlSnap')){repDlg('save');return}
 if(b=g('[data-jtab]')){jTab=b.dataset.jtab;render();return}
 if(b=g('[data-nf]')){nFilter=b.dataset.nf;render();return}
 if(b=g('[data-mention]')){const ta=$('#pf textarea');if(ta){ta.value+=(ta.value&&!/\s$/.test(ta.value)?' ':'')+'@'+b.dataset.mention+' ';ta.focus()}return}
 if(b=g('[data-ord]')){const o=$('#ord-'+CSS.escape(b.dataset.ord));if(o)o.hidden=!o.hidden;return}
 if(b=g('[data-ordgo]')){const id=b.dataset.ordgo,box=$('#ord-'+CSS.escape(id)),p=COL.posts.find(x=>x.id===id),to=box.querySelector('[data-ordto]').value,due=box.querySelector('[data-orddue]').value;if(!to)return;
  const o={id:'o'+uid(),kind:'order',by:myPid()||'',to,due,ack:false,item:p&&p.item||'',text:`${first(pName(to))}: please act on this by ${fd(due)}. ${p?p.text:''}`.slice(0,900),ts:Date.now()};save('posts',o);audit('Order given',o.item,'',pName(to)+' due '+due);note('n'+o.id,'order',`Order to ${pName(to)} due ${fd(due)}`,o.item,['mgr',to]);return}
 if(b=g('[data-ack]')){const p=COL.posts.find(x=>x.id===b.dataset.ack);if(p){save('posts',{...p,ack:true,ackOn:TODAY});audit('Order acknowledged',p.item,'no','yes');note('na'+p.id,'order',`${pName(p.to)} acknowledged the order`,p.item,['mgr',p.by])}return}
 if(b=g('[data-japp]')){const j=COL.just.find(x=>x.id===b.dataset.japp);if(j){save('just',{...j,st:'approved',forecast:j.newDate,decidedBy:myPid(),decidedTs:Date.now()});audit('Justification approved',j.item,fd(j.target),fd(j.newDate));note('nj'+j.id+'a','just',`Justification approved for ${j.item}: new forecast ${fd(j.newDate)}`,j.item,['mgr',j.owner])}return}
 if(b=g('[data-jret]')){const j=COL.just.find(x=>x.id===b.dataset.jret),i=$(`[data-jnote="${CSS.escape(b.dataset.jret)}"]`),n=(i&&i.value||'').trim();if(!n){if(i){i.focus();i.placeholder='A note is required to return'}return}
  if(j){save('just',{...j,st:'returned',mnote:n.slice(0,300),decidedBy:myPid(),decidedTs:Date.now()});audit('Justification returned',j.item,'submitted',n);note('nj'+j.id+'r'+Date.now(),'just',`Justification returned for ${j.item}: ${n}`,j.item,['mgr',j.owner])}return}
 if(b=g('[data-mcopy]')){const d=drafts().find(x=>x.id===b.dataset.mcopy);if(d){try{navigator.clipboard.writeText(d.subj+'\n\n'+d.body).then(()=>{b.textContent='Copied ✓'},()=>{b.textContent='Select the text and copy'})}catch(x){}}return}
 if(b=g('[data-msent]')){const d=drafts().find(x=>x.id===b.dataset.msent);if(d){save('mails',{id:d.id,to:d.to,subj:d.subj,on:TODAY,ts:Date.now(),by:myPid()});audit('Delay email sent',d.subj,'',pName(d.to))}return}
 if(b=g('[data-meis]')){if(!ME)return;const pid=b.dataset.meis,q=person(pid);if(!q)return;
  if(IS_OWNER){COL.people.filter(p=>p.uid===ME&&p.id!==pid).forEach(p=>save('people',{...p,uid:''}));save('people',{...q,uid:ME,claim:''});audit('Linked account to person',q.n,'','owner')}
  else{save('people',{...q,claim:ME,claimTs:Date.now()});note('claim'+q.id+Date.now(),'sync',`Someone asked to sign in as ${q.n} — approve in Settings → People`);audit('Sign-in request',q.n,'','pending')}return}
 if(b=g('[data-capp]')){const q=person(b.dataset.capp);if(q&&isMgr()&&q.claim){COL.people.filter(p=>p.uid===q.claim&&p.id!==q.id).forEach(p=>save('people',{...p,uid:''}));save('people',{...q,uid:q.claim,claim:''});audit('Sign-in approved',q.n,'','linked')}return}
 if(b=g('[data-crej]')){const q=person(b.dataset.crej);if(q&&isMgr()){save('people',{...q,claim:''});audit('Sign-in rejected',q.n,'','')}return}
 if(b=g('[data-unlink]')){const q=person(b.dataset.unlink);if(q&&isMgr()){save('people',{...q,uid:'',claim:''});audit('Account unlinked',q.n,'linked','')}return}
 if(b=g('[data-copytxt]')){try{navigator.clipboard.writeText(b.dataset.copytxt).then(()=>{b.textContent='Copied ✓'},()=>{b.textContent='Copy failed'})}catch(x){}return}
 if(b=g('[data-pdel]')){const q=person(b.dataset.pdel);if(q&&isMgr()){del('people',q.id);audit('Person removed',q.n,q.role,'')}return}
 if(b=g('[data-nmdel]')){const m=COL.nummap.find(x=>x.id===b.dataset.nmdel);del('nummap',b.dataset.nmdel);ACXR.sig='';if(m)audit('Number mapping removed',m.old,m.nw,'');return}
 if(b=g('[data-adv]')){const k=COL.tasks.find(x=>x.id===b.dataset.adv);if(k){const st=Math.min(5,k.st+1);save('tasks',{...k,st,done:st===5?TODAY:(k.done||'')});audit('Task stage',k.title,STAGES[k.st],STAGES[st])}return}
 if(b=g('[data-tdel]')){const k=COL.tasks.find(x=>x.id===b.dataset.tdel);del('tasks',b.dataset.tdel);if(k)audit('Task deleted',k.title,'','');return}
 if(b=g('[data-atog]')){const a=COL.actions.find(x=>x.id===b.dataset.atog);if(a){save('actions',{...a,st:a.st==='closed'?'open':'closed',closed:a.st==='closed'?'':TODAY});audit('Meeting action '+(a.st==='closed'?'reopened':'closed'),a.txt,'','')}return}
 if(b=g('[data-adel]')){del('actions',b.dataset.adel);return}
});
M.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target,o=Object.fromEntries(new FormData(f).entries());const dt=f.closest('details');if(dt)dt.open=false;
 const me=myPid()||'';
 if(f.id==='rfif'){saveRfi(f);return}
 if(f.id==='impf'){impApply();return}
 if(f.id==='tkof'){saveTko((e.submitter&&e.submitter.value)||'draft');return}
 if(f.id==='certnf'){certCreate(f);return}
 if(f.id==='ghkf'){const k=String(o.token||'').trim();if(!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(k)){flash('That does not look like a GitHub token.');return}DB.collection('secrets').doc('gh').set({id:'gh',token:k,ts:Date.now()}).then(()=>{save('settings',{id:'ghkey',set:true,on:TODAY,exp:o.exp||'',by:myPid()||''});f.reset();flash('Key saved. Press Sync now to try it.')}).catch(()=>flash('Could not save the key.'));return}
 if(f.id==='chatf'){HOSTED?c2SendForm(f.dataset.pid,o):sendDM(f.dataset.pid,o);return}
 if(f.id==='myw'){const q=person(myPid());if(!q)return;const mob=(o.mobile||'').trim().slice(0,30),wa=!!o.wa;if(mob&&waNum(mob).length<8){flash('Please enter the full number with country code.');return}save('people',{...q,mobile:mob,wa});audit('WhatsApp linked',q.n,q.mobile||'',mob+(wa?'':' (notifications off)'));flash('Saved.');return}
 if(f.id==='mtgf'){if(!isMgr())return;const att=new FormData(f).getAll('att'),m={id:'mt'+uid(),title:o.title.trim().slice(0,120),date:o.date,time:o.time||'',g:o.g||'',place:(o.place||'').trim().slice(0,200),agenda:(o.agenda||'').trim().slice(0,1000),att,st:'scheduled',by:me,ts:Date.now()};save('mtgs',m);audit('Meeting scheduled',m.title,'',fd(m.date)+' '+m.time);note('mt'+m.id,'order',`Meeting: ${m.title} — ${fd(m.date)} ${m.time}${m.place?' · '+m.place:''}. You are invited.`,'',att);f.reset();flash('Meeting scheduled — '+att.length+' attendee(s) notified.');return}
 if(f.id==='mrqf'){if(!me)return;const m={id:'mt'+uid(),title:o.title.trim().slice(0,120),date:o.date||'',time:o.time||'',g:o.g||'',agenda:(o.agenda||'').trim().slice(0,600),att:[me],st:'requested',reqBy:me,by:me,ts:Date.now()};save('mtgs',m);note('mr'+m.id,'order',`${pName(me)} asks for a meeting: ${m.title}${m.g?' ('+gName(m.g)+')':''} — preferred ${fd(m.date)} ${m.time}`,'','mgr');MREQ=false;flash('Sent to the manager.');return}
 if(f.classList.contains('mapf')){if(!isMgr())return;const m=COL.mtgs.find(x=>x.id===f.dataset.id);if(!m)return;const att=new FormData(f).getAll('att');save('mtgs',{...m,date:o.date,time:o.time||'',place:(o.place||'').trim().slice(0,200),att:att.length?att:[m.reqBy],st:'scheduled',ap:me});note('mt'+m.id,'order',`Meeting: ${m.title} — ${fd(o.date)} ${o.time||''}${o.place?' · '+o.place:''}. You are invited.`,'',att.length?att:[m.reqBy]);return}
 if(f.id==='tf'){if(!canAddTask())return;const tt=o.title.trim(),k={id:'t'+uid(),title:tt,g:o.g,who:o.who,due:o.due,pri:o.pri,doc:(o.doc||'').trim(),st:0,by:me,ts:Date.now(),ment:COL.people.filter(q=>tt.includes('@'+first(q.n))).map(q=>q.id)};save('tasks',k);audit('Task added',k.title,'',pName(k.who));note('tk'+k.id,'order',`New task from ${pName(me)}: ${tt.slice(0,140)} — due ${fd(k.due)}`,k.doc,[k.who,...k.ment]);return}
 if(f.id==='af'){save('actions',{id:'a'+uid(),txt:o.txt.trim(),who:o.who,due:o.due,mtg:o.mtg,st:'open',by:me,ts:Date.now()});audit('Meeting action added',o.txt.trim(),'','');return}
 if(f.id==='uf'){const who=isMgr()?o.who:me;if(!who)return;const id='u'+uid();save('updates',{id,who,date:o.date,done:o.done.trim(),next:(o.next||'').trim(),iss:(o.iss||'').trim(),ts:Date.now()});note('up'+id,'order',`${pName(who)} posted the daily update for ${fd(o.date)}${(o.iss||'').trim()?' — with issues':''}`,'','mgr');f.reset();flash('Update posted.');return}
 if(f.id==='pf'){if(!isMgr())return;const tx=(o.text||'').trim();if(!tx)return;const p={id:'p'+uid(),kind:'post',by:me,text:tx.slice(0,1500),ts:Date.now(),ment:COL.people.filter(q=>tx.includes('@'+first(q.n))).map(q=>q.id)};save('posts',p);COL.people.forEach(q=>{if(tx.includes('@'+first(q.n)))note('nm'+p.id+q.id,'order',`${pName(me)} mentioned ${q.n}: ${tx.slice(0,120)}`,'',[q.id])});f.reset();return}
 if(f.classList.contains('rpf')){const tx=(o.text||'').trim();if(!tx)return;const par=f.dataset.parent,rt=COL.posts.find(x=>x.id===par);if(!rt||!postFor(rt))return;const rid='r'+uid();save('posts',{id:rid,parent:par,kind:'reply',by:me,text:tx.slice(0,600),ts:Date.now()});save('posts',{...rt,lastTs:Date.now()});
  const others=[rt.by,rt.owner,rt.to,...(rt.ment||[])].filter(x=>x&&x!=='system'&&x!==me);note('rp'+rid,'order',`${pName(me)} replied on “${String(rt.text).slice(0,70)}”: ${tx.slice(0,110)}`,rt.item||'',isMgr()?others:['mgr',rt.by]);return}
 if(f.classList.contains('jf')){const key=f.dataset.key,l=lateItems().find(x=>x.key===key);if(!l)return;const old=justOf(key);
  const j={id:old?old.id:'j'+uid(),item:key,title:l.title,owner:l.owner,target:l.target,late:l.late,reason:o.reason,root:(o.root||'').trim().slice(0,800),newDate:o.newDate,waiting:(o.waiting||'').trim().slice(0,100),st:'submitted',by:me,ts:Date.now()};
  save('just',j);audit('Justification submitted',key,old?old.st:'',o.reason+' → '+fd(o.newDate));note('nj'+j.id+'s'+j.ts,'just',`${pName(l.owner)} justified ${key}: ${o.reason}, new date ${fd(o.newDate)}`,key);return}
 if(f.id==='nmf'){if(!isDC())return;const m={id:'m'+uid(),old:(o.old||'').trim().toUpperCase(),nw:(o.nw||'').trim().toUpperCase(),by:me,ts:Date.now()};if(m.old&&m.nw){save('nummap',m);ACXR.sig='';audit('Number mapping added',m.old,'',m.nw)}f.reset();return}
 if(f.id==='pnew'){if(!isMgr())return;const p={id:'pp'+uid(),n:o.n.trim(),role:o.role,d:(o.d||'').split(',').map(s=>s.trim()).filter(Boolean).map(s=>ALLG.find(g=>g.toLowerCase()===s.toLowerCase())||s),email:(o.email||'').trim(),order:COL.people.length+1};save('people',p);audit('Person added',p.n,'',p.role);f.reset();return}
 if(f.classList.contains('ctplf')){if(!isMgr())return;const S=SET(),id=f.dataset.ct;save('settings',{...S,id:'main',ctpl:(S.ctpl||[]).map(x=>x.id===id?{...x,n:(o.n||'Template').slice(0,60),s:(o.s||'').slice(0,200),b:(o.b||'').slice(0,3000)}:x)});audit('Email template saved',(o.n||'').slice(0,60),'','');flash('Template saved.');return}
 if(f.classList.contains('tplf')){if(!isMgr())return;const k=f.dataset.tpl,S=SET(),tp={...(S.tpl||{})};tp[k]={s:(o.s||'').slice(0,200),b:(o.b||'').slice(0,3000)};save('settings',{...S,id:'main',tpl:tp});audit('Email template saved',k,'','');return}
});
$('#dlgX').addEventListener('click',()=>{try{$('#dlg').close()}catch(x){$('#dlg').removeAttribute('open')}});
$('#dlg').addEventListener('change',async e=>{const T=e.target;if(T.name==='dp'&&T.form&&T.form.id==='personf'){const c=$('#dcust');if(c)c.hidden=T.value!=='custom';return}if(T.closest&&T.closest('#repf')){repPrep();return}if(T.id==='rfiaddf'&&T.files.length){const r=COL.rfi.find(x=>x.id===T.dataset.id);if(!r)return;RFIPEND=[];RFIDEL=new Set();rfiAddFiles(T.files,r);if(!RFIPEND.length)return;try{const add=await rfiUpload(r.id);const cur=COL.rfi.find(x=>x.id===r.id)||r;await save('rfi',{...cur,files:(cur.files||[]).concat(add),upd:Date.now()});audit('RFI attachments',r.no,'',add.map(x=>x.name).join(', '));flash('Added '+add.length+' file(s).');setTimeout(()=>rfiDetail(r.id),300)}catch(x){flash('A file could not be uploaded.')}return}
 const F=e.target.form;if(F&&F.id==='personf'&&e.target.name==='role')personRole(F)});
$('#dlg').addEventListener('click',e=>{if(e.target.id==='dlg'){try{e.target.close()}catch(x){}return}
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.dlgclose){closeDlg();return}
 if(b.dataset.repall||b.dataset.repnone){document.querySelectorAll('#repf [name=x]').forEach(c=>c.checked=!!b.dataset.repall);repPrep();return}
 if(b.dataset.rfiopen){const [r,f]=b.dataset.rfiopen.split('|');rfiOpenFile(r,f,false);return}
 if(b.dataset.rfidl){const [r,f]=b.dataset.rfidl.split('|');rfiOpenFile(r,f,true);return}
 if(b.dataset.rfizip){rfiZip(b.dataset.rfizip);return}
 if(b.dataset.iredit){irDetail(b.dataset.iredit,true);return}
 if(b.dataset.tko){const id=b.dataset.tko,r=COL.ir.find(x=>x.id===id),t=tkoOf(id);TKO={id,lines:t?(t.lines||[]).map(l=>({...l})):((r&&r.boq||[]).map(c=>({boq:c,q:0,rm:''}))).concat(t||(r&&(r.boq||[]).length)?[]:[{boq:'',q:0,rm:''}])};closeDlg();location.hash='ir';render();scrollTo(0,0);return}
 if(b.dataset.rfiedit){const r=COL.rfi.find(x=>x.id===b.dataset.rfiedit);if(r){rfiNew={...r};closeDlg();location.hash='rfi';render();scrollTo(0,0)}return}
 if(b.dataset.edit){EDIT={kind:b.dataset.edit,i:+b.dataset.i,rows:0};editForm();return}
 if(b.dataset.addrev&&EDIT){const x=readEdit();EDIT.rows=Math.max(EDIT.rows||0,(x.rv||[]).length)+1;keepDraft(x);return}
 if(b.dataset.droprev&&EDIT){const x=readEdit();x.rv=(x.rv||[]).slice(0,-1);EDIT.rows=x.rv.length;keepDraft(x);return}
 if(b.dataset.canceledit){EDIT=null;closeDlg();return}
 if(b.dataset.delitem){if(b.dataset.delitem==='1'){EDIT.del=true;keepDraft(readEdit())}else deleteItem();return}
});
// re-draw the edit form keeping what was typed
function keepDraft(x){EDIT.draft=x;editForm()}
$('#dlg').addEventListener('submit',e=>{e.preventDefault();const F=e.target;
  if(F.id==='personf'){savePerson(F);return}
  if(F.id==='repf'){const sel=repSel(),m=$('#repmsg');REPSEL=sel;if((e.submitter&&e.submitter.value)==='save')saveSnap(sel,m);else shareSnap(sel,m);return}
  if(F.id==='rfiaxf'){const r=COL.rfi.find(x=>x.id===F.dataset.id),o=Object.fromEntries(new FormData(F).entries());if(!r||!o.to||!isMgr()||!rfiClear(r))return;const url=rfiMail(r,o.to,(o.note||'').trim());
   save('rfi',{...r,aconex:{st:'sent',to:o.to,by:myPid()||'',on:TODAY,ts:Date.now(),note:(o.note||'').trim().slice(0,300)},upd:Date.now()});audit('RFI sent for Aconex',r.no,'',pName(o.to));note('rax'+r.id+Date.now(),'rfi',`${r.no} — ${r.subj}: ${pName(o.to)}, please upload it to Aconex`,r.no,['mgr',o.to]);location.href=url;setTimeout(()=>rfiDetail(r.id),400);return}
  if(F.id==='rfiupf'){const r=COL.rfi.find(x=>x.id===F.dataset.id),o=Object.fromEntries(new FormData(F).entries());if(!r)return;save('rfi',{...r,aconex:{...(r.aconex||{}),st:'uploaded',ref:(o.ref||'').trim().slice(0,80),upBy:myPid()||'',upOn:TODAY},upd:Date.now()});audit('RFI uploaded to Aconex',r.no,'',(o.ref||'').trim());note('rup'+r.id,'rfi',`${r.no} uploaded to Aconex${o.ref?' · '+o.ref.trim():''} by ${pName(myPid())}`,r.no,['mgr',r.by]);setTimeout(()=>rfiDetail(r.id),400);return}
 if(F.id==='irf'){saveIr(F);return}
 if(F.id==='rfirf'){respondRfi(F.dataset.id,(e.submitter&&e.submitter.value)||'none',new FormData(F).get('c')||'');return}
 if(F.id==='rfiaf'){const r=COL.rfi.find(x=>x.id===F.dataset.id),o=Object.fromEntries(new FormData(F).entries());if(r){save('rfi',{...r,st:o.st,reply:(o.reply||'').trim(),replied:o.replied||'',upd:Date.now()});audit('RFI updated',r.no,r.st,o.st);if(o.st!==r.st)note('rfs'+r.id+o.st,'rfi',`${r.no} is now ${o.st}`,r.no,['mgr',r.by,...(r.cc||[])])}closeDlg();return}
 if(e.target.id==='editf'){saveEdit();return}if(e.target.id==='tgf'){const key=e.target.dataset.key,d=new FormData(e.target).get('d'),old=COL.targets.find(t=>t.id===sid(key));save('targets',{id:sid(key),item:key,date:d,by:myPid()||'',ts:Date.now()});audit('Target set',key,old&&fd(old.date),fd(d));try{$('#dlg').close()}catch(x){}}});

// ---------- boot
let restRefresh=null;
// to keep the daily free reads low, managers load the last 60 days of notifications, audit log and Issues; older ones on request
const HIST_DAYS=60,HIST_COLS=['notes','audit','posts'],HIST={};
function loadOlder(c){if(!HIST_COLS.includes(c)||HIST[c])return;HIST[c]=true;flash('Loading the older records…');if(restRefresh)restRefresh()}
function olderBtn(c){if(!HOSTED||!isMgr()||!HIST_COLS.includes(c))return '';return HIST[c]?'<p class="cnt" style="margin:12px 0 0">Showing the whole history.</p>':`<div style="margin:14px 0 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button type="button" class="btn sm" style="background:var(--NS);color:var(--ink)" data-older="${c}">⬇ Load older (before ${fd(addDays(TODAY,-HIST_DAYS))})</button><span class="cnt">Only the last ${HIST_DAYS} days are loaded, to keep the app fast and inside the free plan.</span></div>`}
// an item older than 60 days is not loaded: ask the server before writing a notification or post again with the same id
const SEEN=new Set();
async function rexists(c,id){if(SEEN.has(c+'/'+id))return true;try{const d=await DB.collection(c).doc(id).get();if(d.exists){SEEN.add(c+'/'+id);return true}}catch(e){}return false}
async function initDb(){
 const tm=setTimeout(()=>{if(dbState==='loading'){dbState='off';render()}},10000);
 try{const c=await window.claude?.use('db');if(!c){clearTimeout(tm);dbState='off';render();return}DB=c;
  const onCol=(name,docs,live)=>{clearTimeout(tm);dbState='on';COL[name]=docs.map(d=>({...d.data(),id:d.id}));if(live)colLive[name]=true;if(name==='e1'||name==='e2'||name==='xer')rebuild();if(name==='settings'&&READY){applyPlan()}if(name==='people')dmSync();if(name==='acx'||name==='nummap')ACXR.sig='';render();if(HOSTED){if(name==='people'&&restRefresh)restRefresh();if(name==='people'||name==='members')syncMembers();if(RCC.includes(name)||name==='people')rcBackfill()}};
  // the manager loads everything; everyone else asks only for what the rules let them read
  const RESTR=['notes','posts','tasks','updates','actions','just','rfi','chg','members','audit'];
  COLS.forEach(name=>{if(HOSTED&&RESTR.includes(name))return;DB.collection(name).onSnapshot(s=>onCol(name,s.docs,!(s.metadata&&s.metadata.fromCache)),()=>{})});
  if(HOSTED){let sig='',un=[],rec=null,em='',own=false;const cut=Date.now()-HIST_DAYS*864e5;
   const sub=()=>{const full=own||(rec&&(rec.v?rec.mgr:isMgr()));const pid=rec&&rec.v?rec.pid||'':(rec&&rec.pid)||myPid()||'',sec=rec&&rec.v?rec:(person(pid)?secOf(person(pid)):{});
    const s2=[full,pid,sec.all,sec.log,JSON.stringify(sec.d||[]),JSON.stringify(HIST)].join('|');if(s2===sig)return;sig=s2;un.forEach(f=>{try{f()}catch(e){}});un=[];
    RESTR.forEach(name=>{let sp=[];
     if(full)sp=HIST_COLS.includes(name)&&!HIST[name]?[['ts','>=',cut]]:[null];else if(pid){if(['notes','posts','tasks','just'].includes(name))sp=[['rc','array-contains',pid]];else if(name==='updates'||name==='actions')sp=[['who','==',pid]];else if(name==='rfi')sp=sec.all?[null]:[['rc','array-contains',pid]].concat((sec.d||[]).length?[['g','in',sec.d.slice(0,30)]]:[]);else if(name==='chg')sp=sec.log?[null]:[['by','==',pid]]}
     if(name==='members'&&!full){COL.members=rec?[{...rec,id:em}]:[];colLive.members=true;return}
     if(!sp.length){onCol(name,[],true);return}
     const parts=sp.map(()=>null),done=()=>{if(!parts.every(Boolean))return;const m=new Map();parts.forEach(p=>p.docs.forEach(d=>m.set(d.id,d)));onCol(name,[...m.values()],parts.every(p=>p.live))};
     sp.forEach((q,i)=>{const ref=q?DB.collection(name).where(q[0],q[1],q[2]):DB.collection(name);un.push(ref.onSnapshot(s=>{parts[i]={docs:s.docs,live:!(s.metadata&&s.metadata.fromCache)};done()},()=>{parts[i]={docs:[],live:true};done()}))})})};
   restRefresh=sub;
   try{const u=await window.claude.use('user'),m=await u.me();own=!!m.isOwner;em=String(m.email||'').toLowerCase();
    if(own||!em)sub();else DB.doc('members/'+em).onSnapshot(s=>{rec=s.exists?{...s.data()}:null;sub();render()},()=>{sub()})}catch(e){sub()}}
 }catch(e){clearTimeout(tm);dbState='off';DB=null;render()}
}
async function initUser(){try{const u=await window.claude?.use('user');if(!u)return;const m=await u.me();IS_OWNER=!!m.isOwner;ME=m.id;MYEMAIL=m.email;dmSync();render()}catch(e){}}
async function load(){
 if(HOSTED){BUNDLE={e1:[],e2:[]};rebuild();READY=true;flip=true;render();return}
 try{const [a,b]=await Promise.all([fetch('e1.json').then(r=>r.json()),fetch('e2.json').then(r=>r.json())]);BUNDLE={e1:a,e2:b};rebuild();READY=true;flip=true;render()}
 catch(e){$('#main').innerHTML='<p class="cnt">Could not load the project data files.</p>'}
}
load();initDb();initUser();
}
