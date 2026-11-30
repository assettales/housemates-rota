import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,deleteUser} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {NAMES,slug,dayNum,fromNum,dowOf,baseAssignee,kind} from "./rota.js";
import {getFirestore,collection,doc,onSnapshot,setDoc,addDoc,writeBatch,arrayUnion,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const cfg={apiKey:"AIzaSyDrCjDE0P4Q0jsYTr91vk9B1sjpMX9iyJ4",authDomain:"clean-rota-adira.firebaseapp.com",projectId:"clean-rota-adira",storageBucket:"clean-rota-adira.firebasestorage.app",messagingSenderId:"41349612599",appId:"1:41349612599:web:f850466111ce0463a2abb2"};
const app=initializeApp(cfg),auth=getAuth(app),db=getFirestore(app);

const DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];

const todayStr=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jerusalem"}).format(new Date());
const fmt=s=>{const d=dowOf(s),[y,m,dd]=s.split("-").map(Number);return `${DOW[d]} ${MONTHS[m-1].slice(0,3)} ${dd}`};

let claims={},days={},swaps=[],people={},me="",user=null,authReady=false,tab="today",viewMonth=null,err="",authMode="signin",busy=false;
const emailFor=n=>slug(n)+"@cleanrota.app";
const nameFromEmail=e=>NAMES.find(n=>slug(n)===(e||"").split("@")[0])||"";

function assignee(s){const o=days[s]&&days[s].assignee;return o||baseAssignee(s)}
const isDone=s=>!!(days[s]&&days[s].done);

async function markDone(s){
  if(!me){err="Pick your name first (Settings).";render();return}
  await setDoc(doc(db,"days",s),{done:true,doneBy:me,doneAt:Date.now()},{merge:true});
}
async function undo(s){await setDoc(doc(db,"days",s),{done:false,doneBy:null,doneAt:null},{merge:true})}
async function requestSwap(s){
  const msg=prompt("Message for the others (optional)","")||"";
  await addDoc(collection(db,"swaps"),{date:s,from:me,msg,status:"open",createdAt:Date.now()});
}
async function acceptSwap(sw){
  const t=todayStr();let mine=null;
  for(let i=1;i<=30;i++){const s=fromNum(dayNum(sw.date)+i);if(kind(s)==="single"&&assignee(s)===me&&!isDone(s)){mine=s;break}}
  if(!mine){err="You have no upcoming day within 30 days to swap with.";render();return}
  const b=writeBatch(db);
  b.set(doc(db,"days",sw.date),{assignee:me},{merge:true});
  b.set(doc(db,"days",mine),{assignee:sw.from},{merge:true});
  b.update(doc(db,"swaps",sw.id),{status:"accepted",acceptedBy:me,swappedWith:mine});
  await b.commit();
}
async function cancelSwap(sw){await setDoc(doc(db,"swaps",sw.id),{status:"cancelled"},{merge:true})}


const VAPID="BFYb2nIGmmf4EDvIcDRpFN-TV0Rg8vh3J7APfOxruRKVZlKL1vNICJH6Ylq4jUkNrfwgVFF3J9GV_Bw1OPxYnpk";
let pushState=localStorage.getItem("pushOn")==="1"?"on":"off";
const b64=u=>{const p="=".repeat((4-u.length%4)%4),r=(u+p).replace(/-/g,"+").replace(/_/g,"/"),x=atob(r);return Uint8Array.from([...x].map(c=>c.charCodeAt(0)))};
async function saveDevice(field,val){await setDoc(doc(db,"people",slug(me)),{[field]:arrayUnion(val)},{merge:true})}
async function enablePush(){
  err="";
  try{
    const P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
    if(P){
      const r=await P.requestPermissions();
      if(r.receive!=="granted"){err="Notifications are blocked. Allow them in the phone's app settings.";render();return}
      P.addListener("registration",t=>saveDevice("fcm",t.value));
      P.addListener("registrationError",e=>{err="Push setup failed: "+JSON.stringify(e);render()});
      await P.register();
    }else{
      if(!("serviceWorker" in navigator)||!("PushManager" in window)){err="This browser can't do notifications. On iPhone: Share > Add to Home Screen, then open the app from the home screen.";render();return}
      if(await Notification.requestPermission()!=="granted"){err="Notifications are blocked in this browser.";render();return}
      const reg=await navigator.serviceWorker.ready;
      const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(VAPID)});
      await saveDevice("webSubs",JSON.stringify(sub));
    }
    pushState="on";localStorage.setItem("pushOn","1");
  }catch(e){err="Could not turn on notifications: "+(e.message||e)}
  render();
}
function viewToday(){
  const t=todayStr(),k=kind(t),who=assignee(t),done=isDone(t);
  let h=`<h1>Today, ${fmt(t)}</h1><div class="card">`;
  if(k==="shabbat")h+=`<div class="big">Shabbat. No cleaning.</div><div class="sub">Everyone cleans after Shabbat ends.</div>`;
  else{
    h+=k==="everyone"?`<div class="big">Everyone cleans</div>`:`<div class="big">${who}</div><div class="sub">cleans today${who===me?" (that's you)":""}</div>`;
    h+=`<p><span class="pill ${done?"ok":"bad"}">${done?"Done by "+days[t].doneBy:"Not done yet"}</span></p>`;
    if(!done)h+=`<button class="pri" id="done">${k==="everyone"||who===me?"I cleaned":"Mark done"}</button>`;
    else h+=`<button class="sm" id="undo">Undo</button>`;
    if(!done&&k==="single"&&who===me)h+=`<button class="warn" id="swap">I can't today, ask for a swap</button>`;
  }
  h+=`</div>`;
  let n=0;h+=`<h2>Coming up</h2>`;
  for(let i=1;i<=7;i++){const s=fromNum(dayNum(t)+i);const kk=kind(s);h+=`<div class="card row"><div>${fmt(s)}</div><b>${kk==="single"?assignee(s):kk==="everyone"?"Everyone":"Shabbat (all after)"}</b></div>`}
  return h;
}
function viewCal(){
  const t=todayStr();if(!viewMonth)viewMonth=t.slice(0,7);
  const [y,m]=viewMonth.split("-").map(Number);
  let h=`<h1>${MONTHS[m-1]} ${y}</h1><div class="row"><button class="sm" id="pm">Previous</button><button class="sm" id="nm">Next</button></div><div class="grid">`;
  h+=DOW.map(d=>`<div class="dow">${d}</div>`).join("");
  const first=`${viewMonth}-01`,lead=dowOf(first),dim=new Date(Date.UTC(y,m,0)).getUTCDate();
  for(let i=0;i<lead;i++)h+=`<div></div>`;
  for(let d=1;d<=dim;d++){
    const s=`${viewMonth}-${String(d).padStart(2,"0")}`,k=kind(s),past=s<t,done=isDone(s);
    const label=k==="single"?(assignee(s).startsWith("Ari")?assignee(s):assignee(s).split(" ")[0]):k==="everyone"?"All":"Rest";
    const cls=["cell",s===t?"today":"",done?"done":"",(past&&!done&&k!=="shabbat")?"miss":"",k==="shabbat"?"off":""].join(" ");
    h+=`<div class="cell ${cls}"><b>${d}</b>${label}${done?"<br>done":""}</div>`;
  }
  h+=`</div><p class="sub">Green = done. Red = missed. Shabbat evening: everyone cleans.</p>`;
  return h;
}
function viewSwaps(){
  const open=swaps.filter(s=>s.status==="open").sort((a,b)=>a.date<b.date?-1:1);
  let h=`<h1>Swaps</h1>`;
  if(!open.length)h+=`<div class="card sub">No open swap requests.</div>`;
  for(const s of open){
    h+=`<div class="card"><b>${s.from}</b> can't clean on <b>${fmt(s.date)}</b>${s.msg?`<div class="sub">"${s.msg.replace(/</g,"&lt;")}"</div>`:""}`;
    h+=s.from===me?`<button data-cancel="${s.id}">Cancel my request</button>`:`<button class="pri" data-accept="${s.id}">I'll take it</button>`;
    h+=`</div>`;
  }
  const rec=swaps.filter(s=>s.status==="accepted").sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).slice(0,5);
  if(rec.length){h+=`<h2>Recent swaps</h2>`;for(const s of rec)h+=`<div class="card sub">${s.acceptedBy} took ${fmt(s.date)} from ${s.from}</div>`}
  return h;
}
function viewSettings(){
  const p=people[slug(me)]||{};
  let h=`<h1>Settings</h1><div class="card"><div class="sub">Signed in as</div><div class="big">${me}</div><button id="out">Sign out</button></div>`;
  h+=`<div class="card"><div class="sub">Afternoon reminder if not done</div><select id="hr">${[17,18,19,20].map(x=>`<option value="${x}" ${(p.reminderHour||18)===x?"selected":""}>${x-12}:00 pm</option>`).join("")}</select></div>`;
  h+=`<div class="card"><div class="sub">Notifications on this phone: ${pushState==="on"?"on":"off"}</div><button class="${pushState==="on"?"":"pri"}" id="push">${pushState==="on"?"Turn on again (if you changed phone settings)":"Turn on notifications"}</button></div>`;
  h+=`<div class="card sub">Morning reminder is at 9:30 for the person on duty. No notifications from Friday candle lighting until Shabbat ends.</div>`;
  return h;
}
function viewAuth(){
  const pool=NAMES.filter(n=>authMode==="new"?!claims[slug(n)]:!!claims[slug(n)]);
  const opts=`<option value="">Choose your name</option>`+pool.map(n=>`<option value="${n}">${n}</option>`).join("");
  let h=`<h1>Clean Rota</h1><div class="row"><button class="${authMode==="signin"?"pri":""}" id="m1" style="flex:1">Sign in</button><button class="${authMode==="new"?"pri":""}" id="m2" style="flex:1">First time</button></div><div class="card">`;
  h+=`<select id="an">${opts}</select>`;
  h+=`<input id="ap" type="password" placeholder="${authMode==="new"?"Create a password (8+ characters)":"Password"}" autocomplete="${authMode==="new"?"new-password":"current-password"}">`;
  if(authMode==="new")h+=`<input id="ap2" type="password" placeholder="Repeat password" autocomplete="new-password">`;
  h+=`<button class="pri" id="go">${authMode==="new"?"Create my login":"Sign in"}</button></div>`;
  return h;
}
async function doAuth(){
  const g=id=>document.getElementById(id).value;
  const n=g("an"),pw=g("ap");err="";
  if(!n){err="Choose your name.";render();return}
  if(pw.length<8){err="Password must be at least 8 characters.";render();return}
  busy=true;
  try{
    if(authMode==="new"){
      if(pw!==g("ap2")){err="Passwords do not match.";busy=false;render();return}
      const cred=await createUserWithEmailAndPassword(auth,emailFor(n),pw);
      try{await setDoc(doc(db,"claims",slug(n)),{name:n,uid:cred.user.uid,createdAt:Date.now()})}
      catch(e){try{await deleteUser(cred.user)}catch(_){}err="That name was just taken. Pick another or sign in.";busy=false;render();return}
    }else await signInWithEmailAndPassword(auth,emailFor(n),pw);
  }catch(e){
    err=e.code==="auth/email-already-in-use"?"This name already has a login. Use Sign in.":(e.code==="auth/invalid-credential"||e.code==="auth/wrong-password"||e.code==="auth/user-not-found")?"Wrong name or password.":"Could not sign in: "+(e.code||e.message);
  }
  busy=false;render();
}
function render(){
  const el=document.getElementById("app");
  if(!authReady){el.innerHTML='<p class="sub">Loading...</p>';return}
  if(!user){
    document.getElementById("nav").hidden=true;
    el.innerHTML=viewAuth()+(err?`<p id="err">${err}</p>`:"");
    el.querySelector("#m1").onclick=()=>{authMode="signin";err="";render()};
    el.querySelector("#m2").onclick=()=>{authMode="new";err="";render()};
    el.querySelector("#go").onclick=()=>{if(!busy)doAuth()};
    return}
  el.innerHTML=(tab==="today"?viewToday():tab==="cal"?viewCal():tab==="swaps"?viewSwaps():viewSettings())+(err?`<p id="err">${err}</p>`:"");
  const nav=document.getElementById("nav");nav.hidden=false;
  const n=swaps.filter(s=>s.status==="open").length;
  nav.innerHTML=[["today","Today"],["cal","Calendar"],["swaps","Swaps"+(n?` (${n})`:"")],["set","Settings"]].map(([k,l])=>`<button class="${tab===k?"on":""}" data-tab="${k}" style="flex:1">${l}</button>`).join("");
  nav.querySelectorAll("button").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;err="";render()});
  const q=s=>el.querySelector(s),t=todayStr();
  if(q("#done"))q("#done").onclick=()=>markDone(t).catch(e=>{err="Could not save: "+e.message;render()});
  if(q("#undo"))q("#undo").onclick=()=>undo(t);
  if(q("#swap"))q("#swap").onclick=()=>requestSwap(t).then(()=>{tab="swaps";render()});
  if(q("#pm"))q("#pm").onclick=()=>{const [y,m]=viewMonth.split("-").map(Number);viewMonth=m===1?`${y-1}-12`:`${y}-${String(m-1).padStart(2,"0")}`;render()};
  if(q("#nm"))q("#nm").onclick=()=>{const [y,m]=viewMonth.split("-").map(Number);viewMonth=m===12?`${y+1}-01`:`${y}-${String(m+1).padStart(2,"0")}`;render()};
  el.querySelectorAll("[data-accept]").forEach(b=>b.onclick=()=>acceptSwap(swaps.find(s=>s.id===b.dataset.accept)));
  el.querySelectorAll("[data-cancel]").forEach(b=>b.onclick=()=>cancelSwap(swaps.find(s=>s.id===b.dataset.cancel)));
  if(q("#push"))q("#push").onclick=enablePush;
  if(q("#out"))q("#out").onclick=()=>signOut(auth);
  if(q("#hr"))q("#hr").onchange=e=>{if(!me){err="Pick your name first.";render();return}setDoc(doc(db,"people",slug(me)),{reminderHour:Number(e.target.value)},{merge:true})};
}

if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
onSnapshot(collection(db,"claims"),s=>{claims={};s.forEach(d=>claims[d.id]=true);if(!user)render()},()=>{});
let unsubs=[];
onAuthStateChanged(auth,u=>{
  unsubs.forEach(f=>f());unsubs=[];user=u;me=u?nameFromEmail(u.email):"";authReady=true;days={};swaps=[];people={};
  render();
  if(!u)return;
  if(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()&&pushState!=="on")setTimeout(enablePush,1500);
  const bad=e=>{err="Cannot read data: "+e.code;render()};
  unsubs.push(onSnapshot(collection(db,"days"),s=>{days={};s.forEach(d=>days[d.id]=d.data());render()},bad));
  unsubs.push(onSnapshot(collection(db,"swaps"),s=>{swaps=s.docs.map(d=>({id:d.id,...d.data()}));render()},()=>{}));
  unsubs.push(onSnapshot(collection(db,"people"),s=>{people={};s.forEach(d=>people[d.id]=d.data());render()},()=>{}));
});
