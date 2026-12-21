window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.VCC_INSTALL=e});
// VCC Project Tracker — hosting layer.
// Gives the app the same storage / sign-in / download interface it uses on Claude,
// backed by Firebase (Authentication + Cloud Firestore). Shows the login page first.
(function(){
const CFG=window.VCC_CONFIG||{};
const SDK='https://www.gstatic.com/firebasejs/10.14.1/';
let fb=null,auth=null,fs=null,user=null,readyRes;const ready=new Promise(r=>readyRes=r);
const OWNER=(CFG.ownerEmail||'').toLowerCase();const OWNERS=[OWNER].concat((CFG.coOwners||[]).map(e=>String(e).toLowerCase())).filter(Boolean);
// big collections are packed into a few documents so each page load costs a dozen reads, not a thousand
const PACKED={e1:12,e2:4};
const PC={};
const hsh=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h};

// ---------- login page
const css=`#vccLogin{position:fixed;inset:0;z-index:100;background:#f6f3f0;display:grid;place-items:center;font-family:Inter,system-ui,sans-serif;color:#2a1f1f}
#vccLogin .box{width:min(420px,92vw);background:#fff;border:1px solid #e8dfda;border-radius:16px;box-shadow:0 10px 40px rgba(112,32,32,.12);padding:28px;border-top:5px solid #F89808}
#vccLogin img{height:72px;display:block;margin:0 auto 10px}#vccLogin h1{font-size:21px;color:#702020;text-align:center;margin:0 0 4px}#vccLogin p{font-size:13px;color:#6e6160;text-align:center;margin:0 0 18px}
#vccLogin label{display:grid;gap:5px;font-size:13px;color:#6e6160;margin-bottom:12px}#vccLogin input{height:46px;border:1px solid #e8dfda;border-radius:10px;padding:0 12px;font-size:16px}
#vccLogin button{width:100%;height:46px;border:0;border-radius:10px;background:#702020;color:#fff;font-weight:600;font-size:15px;cursor:pointer}#vccLogin .lnk{background:none;color:#702020;height:auto;margin-top:12px;font-weight:500;font-size:13px}
#vccLogin .err{color:#b3261e;font-size:13px;min-height:18px;text-align:center;margin:8px 0 0}@media(max-width:899px){#vccOut{display:none!important}}#vccOut{position:fixed;bottom:12px;inset-inline-start:12px;z-index:60;font:12px Inter,sans-serif;background:#fff;border:1px solid #e8dfda;border-radius:8px;padding:6px 10px;cursor:pointer;color:#702020}`;
function loginPage(msg){
 let el=document.getElementById('vccLogin');if(!el){const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);el=document.createElement('div');el.id='vccLogin';document.body.appendChild(el)}
 el.innerHTML=`<form class="box" id="vccLf"><img src="logo.png" alt="Vision Construction"><h1>Technical Office Control Center</h1><p>${CFG.project||'Civil Defense Building · 811024'}</p>
 <label>Email<input name="e" type="email" autocomplete="username" required></label><label>Password<input name="p" type="password" autocomplete="current-password" required></label>
 <button type="submit">Sign in</button><button type="button" class="lnk" id="vccForgot">Forgot password? / first sign-in</button><div class="err" id="vccErr">${msg||''}</div></form>`;
 const f=el.querySelector('#vccLf'),err=el.querySelector('#vccErr');
 f.onsubmit=async e=>{e.preventDefault();err.style.color='';err.textContent='Signing in…';const em=f.e.value.trim();try{await fb.auth.signInWithEmailAndPassword(auth,em,f.p.value)}catch(x){
  if(OWNER&&em.toLowerCase()===OWNER&&/invalid|not-found|credential/i.test(x.code||'')){err.innerHTML='Wrong password, or the admin account does not exist yet. <a href="#" id="vccMk" style="color:#702020;font-weight:600">Create the admin account with this password</a>';
   document.getElementById('vccMk').onclick=async ev=>{ev.preventDefault();if(f.p.value.length<8){err.textContent='Use at least 8 characters.';return}try{await fb.auth.createUserWithEmailAndPassword(auth,em,f.p.value)}catch(y){err.textContent=/already/.test(y.code||'')?'The admin account already exists — use “Forgot password” to reset it.':'Could not create it ('+(y.code||'error')+').'}};return}
  err.textContent=/invalid|wrong|not-found|credential/i.test(x.code||'')?'Wrong email or password.':/too-many/i.test(x.code||'')?'Too many tries — wait a few minutes.':'Could not sign in ('+(x.code||'error')+').'}};
 el.querySelector('#vccForgot').onclick=async()=>{const e=f.e.value.trim();if(!e){err.textContent='Type your email first, then press this again.';return}try{await fb.auth.sendPasswordResetEmail(auth,e);err.style.color='#1b7f4b';err.textContent='We sent a link to '+e+' to set your password. Check your inbox (and spam).'}catch(x){err.style.color='';err.textContent='Could not send the link ('+(x.code||'error')+').'}};
}
function signedIn(){const el=document.getElementById('vccLogin');if(el)el.remove();if(!document.getElementById('vccOut')){const b=document.createElement('button');b.id='vccOut';b.textContent='Sign out';b.onclick=()=>window.VCC_HOST.signOut();document.body.appendChild(b)}}

// ---------- Firestore adapter with the same surface the app uses
function wrapDoc(s){return {id:s.id,exists:s.exists(),data:()=>s.data(),metadata:s.metadata}}
function packedCollection(name){
 const N=PACKED[name],pend={},timers={};
 const chunkOf=id=>'p'+(hsh(id)%N);
 async function flush(ch){const ops=pend[ch];delete pend[ch];if(!ops)return;
  try{await fb.store.runTransaction(fs,async tx=>{const ref=fb.store.doc(fs,name+'_packed',ch);const s=await tx.get(ref);const items={...((s.exists()&&s.data().items)||{})};ops.forEach(o=>{if(o.del)delete items[o.id];else items[o.id]=o.data});tx.set(ref,{items,ts:Date.now()})});ops.forEach(o=>o.ok())}
  catch(e){ops.forEach(o=>o.no(e))}}
 const queue=(id,o)=>new Promise((ok,no)=>{const ch=chunkOf(id);(pend[ch]=pend[ch]||[]).push({...o,id,ok,no});clearTimeout(timers[ch]);timers[ch]=setTimeout(()=>flush(ch),250)});
 return {
  onSnapshot(next,error){return fb.store.onSnapshot(fb.store.collection(fs,name+'_packed'),{includeMetadataChanges:false},qs=>{const docs=[];qs.docs.forEach(d=>{const it=(d.data().items)||{};Object.keys(it).forEach(id=>docs.push({id,exists:true,data:()=>it[id],metadata:qs.metadata}))});next({docs,size:docs.length,empty:!docs.length,metadata:qs.metadata})},e=>error&&error({code:'unavailable',message:String(e.message||e)}))},
  doc(id){return {id,set:d=>queue(id,{data:JSON.parse(JSON.stringify(d))}),delete:()=>queue(id,{del:true})}}
 };
}
function collectionRef(path){
 if(PACKED[path])return PC[path]||(PC[path]=packedCollection(path));
 const c=fb.store.collection(fs,path);
 return {
  onSnapshot(next,error){return fb.store.onSnapshot(c,{includeMetadataChanges:true},qs=>next({docs:qs.docs.map(wrapDoc),size:qs.size,empty:qs.empty,metadata:qs.metadata}),e=>error&&error({code:'unavailable',message:String(e.message||e)}))},
  doc(id){const r=fb.store.doc(fs,path,id||fb.store.doc(c).id);return docRef(r)},
  // filtered listen: only what the security rules let this person read
  where(f,op,v){const q=fb.store.query(c,fb.store.where(f,op,v));return {onSnapshot(next,error){return fb.store.onSnapshot(q,{includeMetadataChanges:true},qs=>next({docs:qs.docs.map(wrapDoc),size:qs.size,empty:qs.empty,metadata:qs.metadata}),e=>error&&error({code:e.code||'unavailable',message:String(e.message||e)}))}}},
  async get(){const qs=await fb.store.getDocs(c);return {docs:qs.docs.map(wrapDoc),size:qs.size,empty:qs.empty,metadata:qs.metadata}}
 };
}
const clean=d=>JSON.parse(JSON.stringify(d,(k,v)=>v===undefined?null:v));
function docRef(r){return {id:r.id,path:r.path,set:d=>fb.store.setDoc(r,clean(d)),update:d=>fb.store.updateDoc(r,clean(d)),delete:()=>fb.store.deleteDoc(r),async get(){return wrapDoc(await fb.store.getDoc(r))},onSnapshot(next,error){return fb.store.onSnapshot(r,s=>next(wrapDoc(s)),e=>error&&error({code:'unavailable',message:String(e.message||e)}))},collection:p=>collectionRef(r.path+'/'+p)}}
const DB={collection:collectionRef,doc:p=>docRef(fb.store.doc(fs,p))};

const USER={async me(){return {id:user?user.uid:null,email:user?user.email:null,name:user&&user.displayName||'',isOwner:isOwner(),canEdit:isOwner(),avatarUrl:'',color:'#702020'}},async isOwner(){return isOwner()},async id(){return user?user.uid:null},async canEdit(){return isOwner()},async can(){return true},async profiles(ids){const o={};[].concat(ids).forEach(i=>o[i]={id:i,name:'',email:null,isMe:user&&i===user.uid});return o}};
const isOwner=()=>!!(user&&OWNERS.includes((user.email||'').toLowerCase()));
const DOWNLOADS={async save({filename,data}){const blob=data instanceof Blob?data:new Blob([data]);const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);return {status:'saved'}}};

// manager creates a login for a team member; they get an email to set their own password
window.VCC_HOST={hosted:true,signOut:()=>fb.auth.signOut(auth).then(()=>location.reload()),
 async createLogin(email){if(!isOwner())throw new Error('Only the manager can create logins.');const sec=fb.app.initializeApp(CFG.firebase,'creator'+Date.now());const sa=fb.auth.getAuth(sec);
  const tmp=Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(36)).join('').slice(0,20)+'A!9';
  try{await fb.auth.createUserWithEmailAndPassword(sa,email,tmp)}catch(e){if(!/email-already-in-use/.test(e.code||''))throw e}finally{try{await fb.auth.signOut(sa)}catch(x){}}
  await fb.auth.sendPasswordResetEmail(auth,email);return true},
 async resetPassword(email){await fb.auth.sendPasswordResetEmail(auth,email);return true}};

window.claude={use:async n=>{await ready;if(n==='db')return DB;if(n==='user')return USER;if(n==='downloads')return DOWNLOADS;return null}};

// ---------- boot
(async()=>{
 if(!CFG.firebase||!CFG.firebase.apiKey){document.addEventListener('DOMContentLoaded',()=>loginPage('This copy is not connected to Firebase yet (config.js).'));return}
 const [app,au,st]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-firestore.js')]);
 fb={app,auth:au,store:st};const a=app.initializeApp(CFG.firebase);auth=au.getAuth(a);
 try{fs=st.initializeFirestore(a,{localCache:st.persistentLocalCache({tabManager:st.persistentMultipleTabManager()})})}catch(e){fs=st.getFirestore(a)}
 let first=true;
 au.onAuthStateChanged(auth,u=>{if(u){user=u;signedIn();if(first){first=false;readyRes()}}else{user=null;const go=()=>loginPage();document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go()}});
})().catch(e=>{document.addEventListener('DOMContentLoaded',()=>loginPage('Could not load the sign-in service. Check your internet connection.'))});
})();
