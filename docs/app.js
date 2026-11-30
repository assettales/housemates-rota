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

let dragging=false,dirty=false,swapPick="",swapMsg="",note="",peopleLoaded=false,claims={},days={},swaps=[],people={},me="",user=null,authReady=false,tab="today",viewMonth=null,err="",authMode="signin",busy=false;
const emailFor=n=>slug(n)+"@cleanrota.app";
const nameFromEmail=e=>NAMES.find(n=>slug(n)===(e||"").split("@")[0])||"";

function assignee(s){const o=days[s]&&days[s].assignee;return o||baseAssignee(s)}
const isDone=s=>!!(days[s]&&days[s].done);

async function markDone(s){
  if(!me){err="Sign in first.";render();return}
  if(kind(s)==="single"&&assignee(s)!==me){err="Only "+assignee(s)+" can mark today done.";render();return}
  await setDoc(doc(db,"days",s),{done:true,doneBy:me,doneAt:Date.now()},{merge:true});
}
async function undo(s){if(kind(s)==="single"&&assignee(s)!==me&&!(days[s]&&days[s].doneBy===me))return;await setDoc(doc(db,"days",s),{done:false,doneBy:null,doneAt:null},{merge:true})}
async function requestSwap(s,msg){
  await addDoc(collection(db,"swaps"),{date:s,from:me,msg:(msg||"").slice(0,200),status:"open",createdAt:Date.now()});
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
const APK_URL="https://github.com/assettales/housemates-rota/releases/download/latest/CleanRota.apk";
let updateAvail=false,updState="idle",updPct=0,updHooked=false;
const nat=()=>window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Battery;
const updateCard=()=>{
  if(!updateAvail)return "";
  const b=updState==="dl"?`<div class="bar"><div style="width:${updPct}%"></div></div><div class="sub">Downloading ${updPct}%</div>`
    :updState==="perm"?`<div class="sub">Allow installs from Clean Rota in the screen that opened, come back, then tap Install.</div><button class="pri" id="upd">Install</button>`
    :`<div class="sub">The update downloads here, then Android asks you to confirm the install.</div><button class="pri" id="upd">Update the app</button>`;
  return `<div class="card okbox"><b>Update available</b>${b}${updState==="err"?`<div id="err">Download failed. Try again.</div>`:""}</div>`;
};
async function doUpdate(){
  const B=nat();if(!B||!B.download){return}
  try{
    if(updState!=="perm"){
      if(!updHooked){updHooked=true;B.addListener("progress",e=>{updPct=e.pct;render()})}
      updState="dl";updPct=0;render();
      await B.download({url:APK_URL});
    }
    const r=await B.install();
    updState=r&&r.needsPermission?"perm":"idle";
  }catch(e){updState="err"}
  render();
}
async function checkUpdate(){
  const B=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Battery;
  if(!B||!B.version)return;
  try{
    const mine=(await B.version()).code;
    const r=await fetch("https://api.github.com/repos/assettales/housemates-rota/releases/tags/latest",{cache:"no-store"});
    const m=/build=(\d+)/.exec((await r.json()).body||"");
    if(m&&Number(m[1])>mine){updateAvail=true;render()}
  }catch(_){}
}
async function askBattery(){
  const B=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Battery;
  if(!B)return;
  try{const s=await B.status();if(!s.unrestricted&&!localStorage.getItem("battAsked")){localStorage.setItem("battAsked","1");await B.request()}}catch(_){}
}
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
      await askBattery();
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
const hi=()=>`<div class="hi">Signed in as <b>${me||"..."}</b></div>`;
function myOpenDays(){
  const t=todayStr(),out=[];
  for(let i=0;i<=30;i++){const s=fromNum(dayNum(t)+i);
    if(kind(s)==="single"&&assignee(s)===me&&!isDone(s)&&!swaps.some(w=>w.status==="open"&&w.from===me&&w.date===s))out.push(s)}
  return out;
}
function viewToday(){
  const t=todayStr(),k=kind(t),who=assignee(t),done=isDone(t),mine=k==="single"&&who===me;
  let h=hi()+`<h1>Today, ${fmt(t)}</h1><div class="card">`;
  if(k==="shabbat")h+=`<div class="big">Shabbat</div><div class="sub">No cleaning today. Everyone cleans after Shabbat ends.</div>`;
  else{
    h+=k==="everyone"?`<div class="sub">On duty today</div><div class="big">Everyone</div>`:`<div class="sub">On duty today</div><div class="big">${who}</div>${mine?`<div class="sub">That's you.</div>`:""}`;
    if(done&&days[t].doneBy===me)h+=`<div class="cheer">&#127881; Congratulations, thank you!</div>`;
    h+=`<p><span class="pill ${done?"ok":"bad"}">${done?"Done by "+days[t].doneBy:"Not done yet"}</span></p>`;
    if(done)h+=(k==="everyone"||mine||days[t].doneBy===me)?`<button class="sm" id="undo">Undo</button>`:"";
    else if(k==="everyone"||mine)h+=`<div class="slide" id="slide"><div class="slabel">Slide to ${k==="everyone"?"say you cleaned":"mark done"}</div><div class="thumb" id="thumb">&#10140;</div></div>`;
    else h+=`<button disabled>Not your day</button>`;
    if(!done&&mine)h+=`<button class="ghost" id="swap">Can't today? Post a swap</button>`;
  }
  h+=`</div>`;
  h+=`<h2>Coming up</h2>`;
  for(let i=1;i<=7;i++){const s=fromNum(dayNum(t)+i);const kk=kind(s),w=assignee(s);h+=`<div class="card row ${kk==="single"&&w===me?"me":""}"><div>${fmt(s)}</div><b>${kk==="single"?(w===me?"You":w):kk==="everyone"?"Everyone":"Shabbat (all after)"}</b></div>`}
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
    const label=k==="single"?(assignee(s)===me?"You":assignee(s).startsWith("Ari")?assignee(s):assignee(s).split(" ")[0]):k==="everyone"?"All":"Rest";
    const cls=["cell",s===t?"today":"",done?"done":"",(past&&!done&&k!=="shabbat")?"miss":"",k==="shabbat"?"off":"",(k==="single"&&assignee(s)===me)?"mine":""].join(" ");
    h+=`<div class="cell ${cls}"><b>${d}</b>${label}${done?"<br>done":""}</div>`;
  }
  h+=`</div><p class="sub">Green = done. Red = missed. Shabbat evening: everyone cleans.</p>`;
  return h;
}
function viewSwaps(){
  const open=swaps.filter(s=>s.status==="open"&&s.date>=todayStr()&&!isDone(s.date)).sort((a,b)=>a.date<b.date?-1:1);
  const my=myOpenDays();if(!swapPick||!my.includes(swapPick))swapPick=my[0]||"";
  let h=hi()+`<h1>Swaps</h1>`;
  if(note)h+=`<div class="card okbox">${note}</div>`;
  h+=`<div class="card"><div class="big" style="font-size:20px">Post a swap</div>`;
  if(!my.length)h+=`<div class="sub">You have no upcoming day in the next 30 days that needs a swap.</div>`;
  else h+=`<div class="sub">Pick one of your days. Someone else takes it and you take one of theirs.</div><select id="swd">${my.map(s=>`<option value="${s}" ${s===swapPick?"selected":""}>${fmt(s)}</option>`).join("")}</select><input id="swm" maxlength="200" placeholder="Message (optional)" value="${swapMsg.replace(/"/g,"&quot;")}"><button class="pri" id="swpost">Post swap request</button>`;
  h+=`</div><h2>Open requests</h2>`;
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
const isAndroid=/Android/i.test(navigator.userAgent);
const nativeBattery=()=>window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Battery;
const batteryHelp=()=>`<div class="card"><div class="big" style="font-size:18px">Keep reminders reliable</div><div class="sub">Android can put the app to sleep and block notifications.</div><button class="pri" id="batt">Allow background running</button><div class="sub" id="battmsg"></div><div class="sub" style="margin-top:8px">If that does not open, do it by hand:</div><ol class="steps"><li>Press and hold the Clean Rota icon, tap <b>App info</b>.</li><li>Tap <b>Battery</b>.</li><li>Choose <b>Unrestricted</b> (on some phones: <b>Don't optimize</b> or <b>No restrictions</b>).</li><li>On Xiaomi, Oppo, Huawei or OnePlus also turn on <b>Autostart</b>.</li></ol><div class="sub">The app can't open this setting for you. Android only allows it from the phone's own settings.</div></div>`;
function viewSettings(){
  const p=people[slug(me)]||{};
  let h=hi()+`<h1>Settings</h1><div class="card"><div class="sub">Signed in as</div><div class="big">${me}</div><button id="out">Sign out</button></div>`;
  h+=`<div class="card"><div class="sub">Afternoon reminder if not done</div><select id="hr"><option value="" disabled ${p.reminderHour?"":"selected"}>Choose a time</option>${[17,18,19,20].map(x=>`<option value="${x}" ${p.reminderHour===x?"selected":""}>${x-12}:00 pm</option>`).join("")}</select></div>`;
  h+=`<div class="card"><div class="sub">Notifications on this phone: ${pushState==="on"?"on":"off"}</div><button class="${pushState==="on"?"":"pri"}" id="push">${pushState==="on"?"Turn on again (if you changed phone settings)":"Turn on notifications"}</button></div>`;
  if(isAndroid)h+=batteryHelp();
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
const svg=p=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON={today:svg('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>'),cal:svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),swaps:svg('<path d="M4 8h14l-3-3M20 16H6l3 3"/>'),set:svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>')};
function render(){
  if(dragging){dirty=true;return}
  const el=document.getElementById("app");
  if(!authReady){el.innerHTML='<p class="sub">Loading...</p>';return}
  if(!user){
    document.getElementById("nav").hidden=true;
    el.innerHTML=viewAuth()+(err?`<p id="err">${err}</p>`:"");
    el.querySelector("#m1").onclick=()=>{authMode="signin";err="";render()};
    el.querySelector("#m2").onclick=()=>{authMode="new";err="";render()};
    el.querySelector("#go").onclick=()=>{if(!busy)doAuth()};
    return}
  if(me&&peopleLoaded&&!(people[slug(me)]||{}).reminderHour){
    document.getElementById("nav").hidden=true;
    el.innerHTML=`<h1>Welcome, ${me}</h1><div class="card"><div class="big" style="font-size:20px">When should we remind you?</div><div class="sub">If your clean day is not done yet, we send one reminder at this time. Pick one.</div>${[17,18,19,20].map(x=>`<button class="pri" data-hr="${x}">${x-12}:00 pm</button>`).join("")}</div><div class="card sub">You also get a 9:30 morning message on your clean day. You can change this later in Settings.</div>`;
    el.querySelectorAll("[data-hr]").forEach(b=>b.onclick=()=>{setDoc(doc(db,"people",slug(me)),{reminderHour:Number(b.dataset.hr)},{merge:true}).then(()=>{tab="set";render()}).catch(e=>{err="Could not save: "+e.message;render()})});
    return}
  if(me&&peopleLoaded&&!localStorage.getItem("setup_"+slug(me))){
    document.getElementById("nav").hidden=true;
    el.innerHTML=`<h1>Last step</h1><div class="card"><div class="big" style="font-size:18px">1. Notifications</div><div class="sub">Needed for the 9:30 message, reminders and swaps.</div><button class="${pushState==="on"?"":"pri"}" id="push">${pushState==="on"?"Notifications are on":"Turn on notifications"}</button><div class="sub">On Android this also asks to allow background running, so reminders arrive on time.</div></div>${isAndroid?batteryHelp().replace("Keep reliable","").replace("Keep reminders reliable","2. Battery"):""}<button class="pri" id="fin">${isAndroid?"I did both, finish":"Finish"}</button>`+(err?`<p id="err">${err}</p>`:"");
    el.querySelector("#push").onclick=enablePush;
    el.querySelector("#fin").onclick=()=>{localStorage.setItem("setup_"+slug(me),"1");tab="today";render()};
    return}
  el.innerHTML=updateCard()+(tab==="today"?viewToday():tab==="cal"?viewCal():tab==="swaps"?viewSwaps():viewSettings())+(err?`<p id="err">${err}</p>`:"");
  const nav=document.getElementById("nav");nav.hidden=false;
  const n=swaps.filter(s=>s.status==="open"&&s.date>=todayStr()&&!isDone(s.date)).length;
  nav.innerHTML=[["today","Today"],["cal","Calendar"],["swaps","Swaps"+(n?` (${n})`:"")],["set","Settings"]].map(([k,l])=>`<button class="${tab===k?"on":""}" data-tab="${k}" style="flex:1"><span class="ic">${ICON[k]}</span><span>${l}</span></button>`).join("");
  nav.querySelectorAll("button").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;err="";note="";render()});
  const q=s=>el.querySelector(s),t=todayStr();
  if(q("#slide")){
    const tr=q("#slide"),th=q("#thumb");let sx=0,max=0;
    const end=ok=>{dragging=false;if(ok){th.style.left=max+"px";tr.classList.add("full");markDone(t).catch(e=>{err="Could not save: "+e.message;dirty=false;render()})}else{th.style.transition="left .2s";th.style.left="0px";setTimeout(()=>{th.style.transition="";if(dirty){dirty=false;render()}},220)}};
    th.addEventListener("pointerdown",e=>{dragging=true;sx=e.clientX;max=tr.clientWidth-th.clientWidth-8;try{th.setPointerCapture(e.pointerId)}catch(_){}});
    th.addEventListener("pointermove",e=>{if(!dragging)return;th.style.left=Math.max(0,Math.min(max,e.clientX-sx))+"px"});
    th.addEventListener("pointerup",e=>{if(dragging)end(parseFloat(th.style.left||0)>=max*0.9)});
    th.addEventListener("pointercancel",()=>{if(dragging)end(false)});
  }
  if(q("#undo"))q("#undo").onclick=()=>undo(t);
  if(q("#swap"))q("#swap").onclick=()=>{swapPick=t;tab="swaps";render()};
  if(q("#swd"))q("#swd").onchange=e=>{swapPick=e.target.value};
  if(q("#swm"))q("#swm").oninput=e=>{swapMsg=e.target.value};
  if(q("#swpost"))q("#swpost").onclick=()=>{const d=q("#swd").value;if(!d)return;q("#swpost").disabled=true;requestSwap(d,swapMsg).then(()=>{swapMsg="";note="Posted. The others can see it in this tab and get a notification.";render()}).catch(e=>{err="Could not post: "+e.message;render()})};
  if(q("#pm"))q("#pm").onclick=()=>{const [y,m]=viewMonth.split("-").map(Number);viewMonth=m===1?`${y-1}-12`:`${y}-${String(m-1).padStart(2,"0")}`;render()};
  if(q("#nm"))q("#nm").onclick=()=>{const [y,m]=viewMonth.split("-").map(Number);viewMonth=m===12?`${y+1}-01`:`${y}-${String(m+1).padStart(2,"0")}`;render()};
  el.querySelectorAll("[data-accept]").forEach(b=>b.onclick=()=>acceptSwap(swaps.find(s=>s.id===b.dataset.accept)));
  el.querySelectorAll("[data-cancel]").forEach(b=>b.onclick=()=>cancelSwap(swaps.find(s=>s.id===b.dataset.cancel)));
  if(q("#push"))q("#push").onclick=enablePush;
  if(q("#upd"))q("#upd").onclick=doUpdate;
  if(q("#out"))q("#out").onclick=()=>signOut(auth);
  if(q("#hr"))q("#hr").onchange=e=>{if(!me){err="Pick your name first.";render();return}setDoc(doc(db,"people",slug(me)),{reminderHour:Number(e.target.value)},{merge:true})};
}

document.addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest("#batt");if(!b)return;
  const m=document.getElementById("battmsg"),P=nativeBattery();
  if(P){P.request().catch(()=>{if(m)m.textContent="Could not open it. Use the steps below."})}
  else{if(m)m.textContent="If nothing opened, this installed app is an older version. Use the steps below, or install the newest APK.";
    location.href="intent:#Intent;action=android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS;end"}
});
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
onSnapshot(collection(db,"claims"),s=>{claims={};s.forEach(d=>claims[d.id]=true);if(!user)render()},()=>{});
let unsubs=[];
setTimeout(checkUpdate,2000);
onAuthStateChanged(auth,u=>{
  unsubs.forEach(f=>f());unsubs=[];user=u;me=u?nameFromEmail(u.email):"";authReady=true;days={};swaps=[];people={};peopleLoaded=false;
  render();
  if(!u)return;
  if(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()&&pushState!=="on")setTimeout(enablePush,1500);
  // A new sign-up creates its name claim a moment after the login. Listeners started before the claim
  // exists are refused and stay dead, so retry until they work.
  let alive=true;unsubs.push(()=>{alive=false});
  const listen=(col,cb)=>{
    const go=()=>{
      if(!alive)return;
      let un=()=>{};
      un=onSnapshot(collection(db,col),cb,e=>{un();if(alive)setTimeout(go,1500)});
      unsubs.push(()=>un());
    };
    go();
  };
  listen("days",s=>{days={};s.forEach(d=>days[d.id]=d.data());render()});
  listen("swaps",s=>{swaps=s.docs.map(d=>({id:d.id,...d.data()}));render()});
  listen("people",s=>{people={};s.forEach(d=>people[d.id]=d.data());peopleLoaded=true;render()});
});
