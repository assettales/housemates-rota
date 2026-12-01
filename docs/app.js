import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,deleteUser,updatePassword,reauthenticateWithCredential,EmailAuthProvider} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {NAMES,slug,dayNum,fromNum,dowOf,baseAssignee,kind} from "./rota.js?v=9";
import {initializeFirestore,persistentLocalCache,collection,doc,getDoc,onSnapshot,setDoc,addDoc,writeBatch,arrayUnion,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const cfg={apiKey:"AIzaSyDrCjDE0P4Q0jsYTr91vk9B1sjpMX9iyJ4",authDomain:"clean-rota-adira.firebaseapp.com",projectId:"clean-rota-adira",storageBucket:"clean-rota-adira.firebasestorage.app",messagingSenderId:"41349612599",appId:"1:41349612599:web:f850466111ce0463a2abb2"};
const app=initializeApp(cfg),auth=getAuth(app),db=initializeFirestore(app,{localCache:persistentLocalCache(),experimentalAutoDetectLongPolling:true});

const DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];

const todayStr=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jerusalem"}).format(new Date());
const fmt=s=>{const d=dowOf(s),[y,m,dd]=s.split("-").map(Number);return `${DOW[d]} ${MONTHS[m-1].slice(0,3)} ${dd}`};

const SPLASH=`<div class="splash"><img src="icon.svg?v=7" width="88" height="88" alt=""><div class="sk w60"></div><div class="sk"></div><div class="sk"></div></div>`;
let selHours=[],asking={},dragging=false,dirty=false,swapPick="",swapMsg="",note="",peopleLoaded=false,claims={},days={},swaps=[],people={},me="",user=null,authReady=false,tab="today",viewMonth=null,err="",authMode="signin",busy=false,pickedName="",usernames={},usernamesLoaded=false;
const hasInst=()=>!!(isAndroid&&nat()&&nat().installStatus);
let devSt={notif:"?",batt:"?",inst:"?"},devBusy=false;
async function devRefresh(){
  const B=nat(),P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
  try{if(P)devSt.notif=(await P.checkPermissions()).receive==="granted"?"ok":"no"}catch(_){}
  try{if(B&&B.status)devSt.batt=(await B.status()).unrestricted?"ok":"no"}catch(_){}
  try{if(B&&B.installStatus)devSt.inst=(await B.installStatus()).allowed?"ok":"no"}catch(_){}
  if(document.getElementById("devst"))render();
}
async function devRun(){
  if(devBusy)return;devBusy=true;
  const B=nat(),P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
  try{if(P&&devSt.notif!=="ok")await P.requestPermissions()}catch(_){}
  await devRefresh();
  try{if(B&&B.request&&devSt.batt!=="ok")await B.request()}catch(_){}
  await devRefresh();
  try{if(B&&B.installSettings&&devSt.inst!=="ok")await B.installSettings()}catch(_){}
  devBusy=false;devRefresh();
}
const DEVKEY="devperm_v1";
const emailFor=n=>slug(n)+"@cleanrota.app";
const nameFromEmail=e=>NAMES.find(n=>slug(n)===(e||"").split("@")[0])||"";

function assignee(s){const o=days[s]&&days[s].assignee;return o||baseAssignee(s)}
const isDone=s=>!!(days[s]&&days[s].done);

function toast(s){
  const old=document.getElementById("toast");if(old)old.remove();
  const d=document.createElement("div");d.id="toast";
  d.style.cssText="position:fixed;left:14px;right:14px;bottom:92px;z-index:50;background:#0f766e;color:#fff;border-radius:16px;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 8px 24px rgba(0,0,0,.2)";
  d.innerHTML='<span>Marked done.</span><button style="width:auto;margin:0;min-height:40px;padding:6px 16px;background:#fff;color:#0f766e;border:0">Undo</button>';
  d.querySelector("button").onclick=()=>{d.remove();undo(s)};
  document.body.appendChild(d);setTimeout(()=>d.remove(),10000);
}
async function markDone(s){
  if(!me){err="Sign in first.";render();return}
  if(kind(s)==="single"&&assignee(s)!==me){err="Only "+assignee(s)+" can mark today done.";render();return}
  await setDoc(doc(db,"days",s),{done:true,doneBy:me,doneAt:Date.now()},{merge:true});
}
async function undo(s){if(kind(s)==="single"&&assignee(s)!==me&&!(days[s]&&days[s].doneBy===me))return;await setDoc(doc(db,"days",s),{done:false,doneBy:null,doneAt:null},{merge:true})}
const openFor=s=>swaps.find(w=>w.status==="open"&&w.from===me&&w.date===s);
async function requestSwap(s,msg){
  if(openFor(s)||asking[s])return;
  asking[s]=1;
  try{await setDoc(doc(db,"swaps",slug(me)+"_"+s),{date:s,from:me,msg:(msg||"").slice(0,200),status:"open",createdAt:Date.now()})}
  finally{delete asking[s]}
}
async function acceptSwap(sw){
  const t=todayStr();let mine=null;
  if(sw.date<t||isDone(sw.date)){err="That day is already past or done.";render();return}
  for(let i=1;i<=30;i++){const s=fromNum(dayNum(sw.date)+i);if(kind(s)==="single"&&assignee(s)===me&&!isDone(s)){mine=s;break}}
  if(!mine){err="You have no upcoming day within 30 days to swap with.";render();return}
  const b=writeBatch(db);
  b.set(doc(db,"days",sw.date),{assignee:me,swappedFrom:sw.from},{merge:true});
  b.set(doc(db,"days",mine),{assignee:sw.from,swappedFrom:me},{merge:true});
  b.update(doc(db,"swaps",sw.id),{status:"accepted",acceptedBy:me,swappedWith:mine});
  await b.commit();
}
async function cancelSwap(sw){await setDoc(doc(db,"swaps",sw.id),{status:"cancelled"},{merge:true})}


const VAPID="BFYb2nIGmmf4EDvIcDRpFN-TV0Rg8vh3J7APfOxruRKVZlKL1vNICJH6Ylq4jUkNrfwgVFF3J9GV_Bw1OPxYnpk";
let pushState=localStorage.getItem("pushOn")==="1"?"on":"off";
const b64=u=>{const p="=".repeat((4-u.length%4)%4),r=(u+p).replace(/-/g,"+").replace(/_/g,"/"),x=atob(r);return Uint8Array.from([...x].map(c=>c.charCodeAt(0)))};
async function saveDevice(field,val){if(localStorage.getItem("pushOn")==="0")return;await setDoc(doc(db,"people",slug(me)),{[field]:arrayUnion(val)},{merge:true})}
const APK_URL="https://github.com/littlerocketapps/housemates-rota/releases/download/latest/CleanRota.apk";
const T0=performance.now(),TM={};const tmark=(k,extra)=>{if(TM[k]===undefined)TM[k]=(((performance.now()-T0)/1000).toFixed(1))+" s"+(extra||"")};
let netLines=null,netBusy=false;
const NET_HOSTS=["firestore.googleapis.com","identitytoolkit.googleapis.com","securetoken.googleapis.com","fcm.googleapis.com","firebaseinstallations.googleapis.com","github.com","release-assets.githubusercontent.com","littlerocketapps.github.io","assettales.github.io","api.github.com"];
async function netCheck(){
  if(netBusy)return;netBusy=true;netLines=["Testing..."];render();
  const out=[];
  await Promise.all(NET_HOSTS.map(async h=>{
    const t=performance.now(),c=new AbortController(),to=setTimeout(()=>c.abort(),8000);
    try{await fetch("https://"+h+"/?cr="+Date.now(),{mode:"no-cors",cache:"no-store",signal:c.signal});out.push([h,"reached "+Math.round(performance.now()-t)+" ms"])}
    catch(e){out.push([h,(c.signal.aborted?"TIMEOUT 8000 ms":"FAILED "+Math.round(performance.now()-t)+" ms")])}
    clearTimeout(to);
  }));
  netLines=NET_HOSTS.map(h=>h+": "+(out.find(x=>x[0]===h)||["",""])[1]);
  netBusy=false;render();
}
let settingsPage="",pwOpen=false,pwMsg="";let updateAvail=false,updState="idle",updPct=0,updHooked=false,updMsg="",updSlow=false,curBuild=0,chkMsg="";
const nat=()=>window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Battery;
const updateCard=()=>{
  if(!updateAvail)return "";
  const dlLine=updSlow||/^Download finished/.test(updMsg)?updMsg:(updPct>0?`Downloading ${updPct}%`:"Starting download...");
  const b=updState==="dl"?`<div class="bar"><div style="width:${updPct}%"></div></div><div class="sub" id="updmsg">${dlLine}</div>`
    :updState==="perm"?`<div class="sub">Allow installs from Clean Rota in the screen that opened, come back, then tap Install.</div><button class="pri" id="upd">Install</button>`
    :updState==="err"?`<button class="pri" id="upd">Retry</button>`
    :`<div class="sub">The update downloads here, then Android asks you to confirm the install.</div><button class="pri" id="upd">Update the app</button>`;
  const st=updMsg&&updState!=="dl"?`<div class="sub" id="updmsg">${updMsg}</div>`:"";
  const alt="";
  return `<div class="card okbox"><b>${updState==="dl"?"Downloading update":"Update available"}</b>${b}${st}${alt}</div>`;
};
async function doUpdate(){
  const B=nat();
  if(!B||!B.download){updState="nodl";updMsg="This app version cannot download updates by itself.";render();return}
  try{
    if(updState!=="perm"){
      if(!updHooked){updHooked=true;B.addListener("progress",e=>{updPct=e.pct;render()})}
      updState="dl";updPct=0;updSlow=false;updMsg="Starting download...";render();
      setTimeout(()=>{if(updState==="dl"&&updPct===0){updSlow=true;updMsg="Still starting. This can take a moment on a slow connection.";render()}},20000);
      let dlOk=false,why="";
      for(let i=0;i<3&&!dlOk;i++){
        try{await B.download({url:APK_URL});dlOk=true}catch(e){why=(e&&e.message)||String(e);if(i<2)await new Promise(r=>setTimeout(r,1500))}
      }
      if(!dlOk){updState="err";updSlow=false;updMsg="The download did not finish. Check your connection and tap Retry."+(why?" ("+why.slice(0,80)+")":"");render();return}
      updMsg="Download finished. Opening the installer...";render();
    }
    const r=await B.install();
    if(r&&r.needsPermission){updState="perm";updMsg="Android needs your OK to install from this app. Allow it, come back and tap Install."}
    else{updState="idle";updSlow=false;updMsg="Installer opened. Tap Install in it. Nothing opened? Tap Update the app again."}
  }catch(e){updState="err";updMsg="Could not open the installer. Tap Retry."}
  render();
}
async function checkUpdate(manual){
  const B=nat();
  if(!B||!B.version){if(manual){chkMsg="This is the web version. It updates by itself.";render()}return}
  if(manual){chkMsg="Checking...";render()}
  try{
    curBuild=(await B.version()).code;
    let n=0;
    for(let i=0;i<4&&!n;i++){
      try{const sd=await getDoc(doc(db,"state","notified"));n=Number((sd.data()||{}).apkBuild)||0}catch(_){}
      if(!n&&i<3)await new Promise(r=>setTimeout(r,1500));
    }
    if(!n){
      let r;try{r=await fetch("https://api.github.com/repos/littlerocketapps/housemates-rota/releases/tags/latest",{cache:"no-store"})}catch(_){throw new Error("no connection to the update server. Tap Check for updates again")}
      if(!r.ok)throw new Error("server answered "+r.status);
      const m=/build=(\d+)/.exec((await r.json()).body||"");
      if(!m)throw new Error("no version info");
      n=Number(m[1]);
    }
    if(n>curBuild){updateAvail=true;chkMsg="Build "+n+" is available. You have build "+curBuild+"."}
    else chkMsg="You have the latest version (build "+curBuild+").";
    render();
  }catch(e){if(manual){chkMsg="Could not check: "+((e&&e.message)||e);render()}}
}
async function askBattery(force){
  const B=nat();
  if(!B||!B.status)return "old";
  try{
    const s=await B.status();if(s.unrestricted)return "ok";
    if(!force&&localStorage.getItem("battAsked"))return "asked";
    await B.request();localStorage.setItem("battAsked","1");return "asked";
  }catch(e){return "err:"+((e&&e.message)||e)}
}
async function reportApp(){
  try{
    const B=nat();let build=null;
    if(B&&B.version){try{build=(await B.version()).code}catch(_){}}
    await setDoc(doc(db,"people",slug(me)),{appInfo:{native:!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()),battery:!!B,build,at:Date.now()}},{merge:true});
  }catch(_){}
}
function hookFg(){
  try{const P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
    if(P&&!window.__fgHooked){window.__fgHooked=1;P.addListener("pushNotificationReceived",n=>showBanner(n&&n.title,n&&n.body));
      P.addListener("pushNotificationActionPerformed",a=>{const n=(a&&a.notification)||{};const t=String(n.title||(n.data&&n.data.title)||"");
        if(/update available/i.test(t)){tab="set";settingsPage="version";render();window.scrollTo(0,0);checkUpdate(true)}})}}catch(_){}
}
function showBanner(title,body){
  try{
    const old=document.getElementById("fgbanner");if(old)old.remove();
    const d=document.createElement("div");d.id="fgbanner";
    d.style.cssText="position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:9999;background:#0f766e;color:#fff;border-radius:14px;padding:12px 14px;box-shadow:0 6px 20px rgba(0,0,0,.25);font-size:15px";
    const t=document.createElement("b");t.textContent=title||"Clean Rota";const br=document.createElement("div");br.textContent=body||"";
    d.appendChild(t);d.appendChild(br);d.onclick=()=>d.remove();document.body.appendChild(d);
    setTimeout(()=>{if(d.parentNode)d.remove()},10000);
  }catch(_){}
}
async function disablePush(){
  // Switch off at once on this phone. The server copy is updated in the background, because a slow
  // connection must not hold the toggle (a redraw while waiting used to flip it back on).
  pushState="off";localStorage.setItem("pushOn","0");render();
  try{
    const P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
    if(!P&&"serviceWorker" in navigator){try{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(sub)await sub.unsubscribe()}catch(_){}}
    setDoc(doc(db,"people",slug(me)),{fcm:[],webSubs:[]},{merge:true}).catch(()=>{});
  }catch(_){}
}
async function enablePush(){
  err="";const prevPush=localStorage.getItem("pushOn");localStorage.setItem("pushOn","1");
  try{
    const P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
    if(P){
      const r=await P.requestPermissions();
      if(r.receive!=="granted"){if(prevPush===null)localStorage.removeItem("pushOn");else localStorage.setItem("pushOn",prevPush);err="Notifications are blocked. Allow them in the phone's app settings.";render();return}
      P.addListener("registration",t=>saveDevice("fcm",t.value));
      hookFg();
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
  }catch(e){if(prevPush===null)localStorage.removeItem("pushOn");else localStorage.setItem("pushOn",prevPush);err="Could not turn on notifications: "+(e.message||e)}
  render();
}
const HOURS=[16,17,18,19,20];
const hoursOf=p=>p.reminderHours&&p.reminderHours.length?p.reminderHours:(p.reminderHour?[p.reminderHour]:[]);
const fmtH=x=>((x+11)%12+1)+":00 "+(x<12?"AM":"PM");
const chips=sel=>HOURS.map(x=>`<button class="chip ${sel.includes(x)?"on":""}" data-h="${x}">${fmtH(x)}</button>`).join("")+`<button class="chip ${sel.length===HOURS.length?"on":""}" data-hall="1">Select all</button>`;
const saveHours=arr=>setDoc(doc(db,"people",slug(me)),{reminderHours:arr,reminderHour:arr[0]},{merge:true});
const full=n=>n?((people[slug(n)]||{}).fullName||n):"";
const hi=()=>`<div class="hi">Signed in as <b>${full(me)||"..."}</b></div>`;
function myOpenDays(){
  const t=todayStr(),out=[];
  for(let i=0;i<=30;i++){const s=fromNum(dayNum(t)+i);
    if(kind(s)==="single"&&assignee(s)===me&&!isDone(s)&&!swaps.some(w=>w.status==="open"&&w.from===me&&w.date===s))out.push(s)}
  return out;
}
function pwf(id,ph,ac){return `<div class="pw"><input id="${id}" type="password" placeholder="${ph}" autocomplete="${ac}"><button type="button" class="eye" data-eye="${id}" aria-label="Show password">&#128065;</button></div>`}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-eye]");if(!b)return;e.preventDefault();const i=document.getElementById(b.dataset.eye);if(!i)return;const show=i.type==="password";i.type=show?"text":"password";b.classList.toggle("on",show);b.setAttribute("aria-label",show?"Hide password":"Show password")});
const ini=n=>(n||"").split(" ").map(w=>w[0]||"").join("").slice(0,2).toUpperCase();
function weekStrip(t){
  const start=dayNum(t)-dowOf(t),L=["S","M","T","W","T","F","S"];let c="",total=0,got=0;
  for(let i=0;i<7;i++){
    const s=fromNum(start+i),k=kind(s),d=isDone(s),isT=s===t,past=dayNum(s)<dayNum(t);
    let cls="wd",inner="";
    if(k==="shabbat"){cls+=" sh";inner="&middot;"}
    else{total++;if(d){got++;cls+=" ok";inner="&#10003;"}else if(past){cls+=" miss";inner="&times;"}else inner=k==="everyone"?"All":ini(assignee(s))}
    if(isT)cls+=" now";
    c+=`<div class="${cls.indexOf("wd")>=0?"wcol":""}"><span class="wl">${L[i]}</span><span class="${cls}">${inner}</span></div>`;
  }
  return {html:`<div class="wk">${c}</div>`,got,total};
}
function streakOf(t){
  let n=0,i=isDone(t)?0:1;
  for(let guard=0;guard<400;guard++,i++){const s=fromNum(dayNum(t)-i);const k=kind(s);if(k==="shabbat")continue;if(isDone(s))n++;else break}
  if(isDone(t)&&kind(t)!=="shabbat")n++;
  return n;
}
function viewToday(){
  const t=todayStr(),k=kind(t),who=assignee(t),done=isDone(t),mine=k==="single"&&who===me;
  const sf=days[t]&&days[t].swappedFrom;
  let h=hi()+`<h1>Today, ${fmt(t)}</h1><div class="card hero full">`;
  if(k==="shabbat")h+=`<div class="big">Shabbat</div><div class="sub">No cleaning today. Everyone cleans after Shabbat ends.</div>`;
  else{
    h+=`<div class="sub">On duty today</div><div class="big">${k==="everyone"?"Everyone":full(who)}</div>`;
    if(k==="single"&&sf&&sf!==who)h+=`<div class="sub">&#8644; swapped from ${full(sf)}</div>`;
    if(mine)h+=`<div class="sub">That's you.</div>`;
    if(done&&days[t].doneBy===me)h+=`<div class="cheer">&#127881; Congratulations, and thank you!</div>`;
    h+=done?`<div class="status ok">&#10003; Done</div>${days[t].doneBy===me?"":`<div class="sub who">${full(days[t].doneBy)} cleaned today</div>`}`:`<div class="status bad">Not done yet</div>`;
    if(done&&k==="single"&&days[t].doneBy!==who)h+=`<div class="sub">Scheduled: ${full(who)}</div>`;
    if(done)h+=(k==="everyone"||mine||days[t].doneBy===me)?`<button class="sm" id="undo">Undo</button>`:"";
    else if(k==="everyone"||mine)h+=`<div class="slide" id="slide"><div class="slabel">Slide to ${k==="everyone"?"say you cleaned":"mark done"}</div><div class="thumb" id="thumb">&#10140;</div></div>`;
    if(!done&&mine)h+=`<button class="ghost" id="swap">Can't today? Ask for a swap</button>`;
  }
  {const o=localStorage.getItem("todayOpt")||"C",w=weekStrip(t),st=streakOf(t);
   let x="";
   if(o==="A"||o==="C")x+=`<div class="wkt">This week</div>${w.html}`;
      if(x)h+=`<div class="extra">${x}</div>`}
  h+=`</div>`;
  return h;
}
function viewCal(){
  const t=todayStr();if(!viewMonth)viewMonth=t.slice(0,7);
  const [y,m]=viewMonth.split("-").map(Number);
  let h=`<h1>${MONTHS[m-1]} ${y}</h1><div class="row"><button class="sm" id="pm">Previous</button><button class="sm" id="nm">Next</button></div><div class="grid">`;
  h+=DOW.map(d=>`<div class="dow">${d}</div>`).join("");
  const dk=Object.keys(days).filter(x=>days[x]&&days[x].done).sort(),floor=dk[0]||t;
  const first=`${viewMonth}-01`,lead=dowOf(first),dim=new Date(Date.UTC(y,m,0)).getUTCDate();
  for(let i=0;i<lead;i++)h+=`<div></div>`;
  for(let d=1;d<=dim;d++){
    const s=`${viewMonth}-${String(d).padStart(2,"0")}`,k=kind(s),past=s<t,done=isDone(s),miss=past&&!done&&k!=="shabbat"&&s>=floor;
    const sw=days[s]&&days[s].swappedFrom&&days[s].swappedFrom!==assignee(s)?"&#8644;":"";
    const by=done&&k==="single"&&days[s].doneBy&&days[s].doneBy!==assignee(s)?"<br>by "+full(days[s].doneBy).split(" ")[0]:"";
    const label=sw+(k==="single"?(assignee(s)===me?"You":`<span class="shab">${assignee(s).startsWith("Ari")?assignee(s):assignee(s).split(" ")[0]}</span>`):k==="everyone"?"All":"<span class=\"shab\">Shabbat</span>");
    const cls=["cell",s===t?"today":"",done?"done":"",miss?"miss":"",k==="shabbat"?"off":"",(k==="single"&&assignee(s)===me)?"mine":""].join(" ");
    h+=`<div class="cell ${cls}"><b>${d}</b>${label}${done?"<br>done":""}</div>`;
  }
  h+=`</div>`;
  h+=`<div class="card"><div class="sub"><span class="pill ok">Green</span> done &nbsp; <span class="pill bad">Red</span> not done &nbsp; &#8644; swapped<br>Friday: everyone cleans. Motzaei Shabbat: everyone cleans.</div></div>`;
  return h;
}
function viewSwaps(){
  const t=todayStr();
  const live=s=>s.status==="open"&&s.date>=t&&!isDone(s.date);
  const others=swaps.filter(s=>live(s)&&s.from!==me).sort((a,b)=>a.date<b.date?-1:1);
  const mine=[];for(let i=0;i<=30;i++){const s=fromNum(dayNum(t)+i);if(kind(s)==="single"&&assignee(s)===me&&!isDone(s))mine.push(s)}
  let h=hi()+`<h1>Swaps</h1>`;
  if(note)h+=`<div class="card okbox">${note}</div>`;
  h+=`<div class="card"><div class="big" style="font-size:20px">Your clean days</div>`;
  if(!mine.length)h+=`<div class="sub">You have no clean days in the next 30 days, so there is nothing to swap.</div>`;
  else{
    h+=`<div class="sub">Ask for a swap on a day you can't do. Someone else takes it and you take one of theirs.</div><input id="swm" maxlength="200" placeholder="Message (optional)" value="${swapMsg.replace(/"/g,"&quot;")}">`;
    for(const s of mine){
      const o=openFor(s);
      h+=`<div class="row dayrow"><b>${fmt(s)}</b>`+(o?`<span><span class="pill ok">Requested</span> <button class="sm" data-cancel="${o.id}">Cancel</button></span>`:`<button class="sm pri" data-ask="${s}">Ask for a swap</button>`)+`</div>`;
    }
  }
  h+=`</div><h2>Open requests from others</h2>`;
  if(!others.length)h+=`<div class="card sub">No open swap requests from others.</div>`;
  for(const s of others){
    h+=`<div class="card"><b>${full(s.from)}</b> can't clean on <b>${fmt(s.date)}</b>${s.msg?`<div class="sub">"${s.msg.replace(/</g,"&lt;")}"</div>`:""}<button class="pri" data-accept="${s.id}">I'll take it</button></div>`;
  }
  const rec=swaps.filter(s=>s.status==="accepted").sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).slice(0,5);
  if(rec.length){h+=`<h2>Recent swaps</h2>`;for(const s of rec)h+=`<div class="card sub">${full(s.acceptedBy)} took ${fmt(s.date)} from ${full(s.from)}</div>`}
  return h;
}
const isAndroid=/Android/i.test(navigator.userAgent);
const nativeBattery=()=>window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Battery;
function viewSettings(){
  const p=people[slug(me)]||{};
  const un=(Object.keys(usernames).find(k=>usernames[k].slug===slug(me)))||"";
  const LN=window.Capacitor&&window.Capacitor.isPluginAvailable&&window.Capacitor.isPluginAvailable("LocalNotifications");
  const row=(page,label,value="")=>`<button class="setrow" data-set="${page}"><span>${label}</span><span class="setvalue">${value}<span class="chev">›</span></span></button>`;
  if(!settingsPage)return `<h1>Settings</h1><div class="setidentity"><b>${me}</b>${un?`<span>@${un}</span>`:""}</div>
    <h2 class="setlabel">ACCOUNT</h2><div class="setgroup">${row("password","Change password")}</div>
    <h2 class="setlabel">PREFERENCES</h2><div class="setgroup">${row("notifications","Notifications",pushState==="on"?"On":"Off")}</div>
    <h2 class="setlabel">APP</h2><div class="setgroup">${row("version","Version & updates",curBuild?"Build "+curBuild:"")}${LN?row("test","Test notification"):""}</div>
    <button class="setout" id="out">Sign out</button><p style="text-align:center;font-size:13px;color:var(--mute);margin-top:18px">by Little Rocket</p>`;
  const titles={password:"Change password",notifications:"Notifications",version:"Version & updates",test:"Test notification"};
  let h=`<button class="setback" id="setback">‹ Settings</button><h1>${titles[settingsPage]||"Settings"}</h1>`;
  if(settingsPage==="password")h+=`<p class="sub">Use at least 8 characters for your new password.</p>${pwf("pw0","Current password","current-password")}${pwf("pw1","New password","new-password")}${pwf("pw2","New password again","new-password")}<button class="pri" id="pwgo">Save new password</button>${pwMsg?`<p class="sub" id="pwmsg">${pwMsg}</p>`:""}`;
  if(settingsPage==="notifications")h+=`<div class="setgroup"><label class="setrow" for="notiftoggle"><span>Notifications</span><span class="switch"><input type="checkbox" id="notiftoggle" ${pushState==="on"?"checked":""}><span class="slider"></span></span></label><div class="settimes ${pushState==="on"?"":"off"}"><div class="sub">If your clean day is not done, remind you at:</div><div class="chips">${chips(hoursOf(p))}</div></div></div><p class="sub" style="margin:8px 4px 0">Changes save automatically. You also get a 9:30 morning message on your clean day. No notifications from Friday candle lighting until Shabbat ends.</p>`;
  if(settingsPage==="version")h+=`<p>${curBuild?"Installed: build "+curBuild:"Version info appears in the Android app."}</p><button id="chk">Check for updates</button><p class="sub" id="chkmsg">${chkMsg}</p>${updateCard()}<h2 class="setlabel">CONNECTION</h2><div class="card"><div class="sub">Start-up: ${Object.keys(TM).length?Object.entries(TM).map(([k,v])=>k+" "+v).join(", "):"no data yet"}</div><button id="net" ${netBusy?"disabled":""}>Connection check</button>${netLines?`<div class="sub" id="netout" style="user-select:text;-webkit-user-select:text;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12.5px;margin-top:8px">${netLines.join("\n")}</div>`:""}</div>`;
  if(settingsPage==="test"&&LN)h+=`<p class="sub">Shows a notification made by this phone after 1 minute. Put the app in the background after tapping.</p><button class="pri" id="ltest">Test notification</button><p class="sub" id="ltmsg"></p>`;
  return h;
}
const allClaimed=()=>NAMES.every(n=>!!claims[slug(n)]);
function viewAuth(){
  if(allClaimed())authMode="signin";
  const pool=NAMES.filter(n=>!claims[slug(n)]);
  if(!pool.includes(pickedName))pickedName="";
  let h=`<h1>Clean Rota</h1>`;
  if(!allClaimed())h+=`<div class="row"><button class="${authMode==="signin"?"pri":""}" id="m1" style="flex:1">Sign in</button><button class="${authMode==="new"?"pri":""}" id="m2" style="flex:1">First time</button></div>`;
  h+=`<div class="card">`;
  if(authMode==="new"){
    h+=`<input type="hidden" id="an" value="${pickedName}"><button class="picker" id="pick" type="button"><span>${pickedName||"Choose your name"}</span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>`;
    h+=`<input id="au" type="text" placeholder="Create a username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="20">`;
    h+=`${pwf("ap","Create a password (8+ characters)","new-password")}`;
    h+=`${pwf("ap2","Repeat password","new-password")}`;
  }else{
    h+=`<input id="au" type="text" placeholder="Username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false">`;
    h+=`${pwf("ap","Password","current-password")}`;
  }
  h+=`<button class="pri" id="go">${authMode==="new"?"Create my login":"Sign in"}</button></div>`;
  return h;
}
function openPicker(){
  const pool=NAMES.filter(n=>!claims[slug(n)]);
  const old=document.getElementById("sheet");if(old)old.remove();
  const o=document.createElement("div");o.id="sheet";
  const close=()=>o.remove();
  o.onclick=e=>{if(e.target===o)close()};
  o.innerHTML=`<div class="panel"><div class="grab"></div><h2 style="margin:6px 0 10px;color:var(--ink)">Who are you?</h2>`+(pool.length?pool.map(n=>`<button class="nm ${n===pickedName?"on":""}" data-n="${n}"><span>${n}</span>${n===pickedName?"&#10003;":""}</button>`).join(""):`<div class="sub" style="padding:12px 4px">${authMode==="new"?"Every name already has a login. Use Sign in.":"Nobody has a login yet. Tap First time."}</div>`)+`<button class="nm" id="shx" style="justify-content:center;color:var(--mute)">Cancel</button></div>`;
  o.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{pickedName=b.dataset.n;close();render()});
  o.querySelector("#shx").onclick=close;
  document.body.appendChild(o);
}
const userOk=v=>/^[a-z0-9._-]{3,20}$/i.test(v);
const hasUsername=n=>Object.keys(usernames).some(k=>usernames[k].slug===slug(n));
const userTaken=u=>!!usernames[u.toLowerCase()];
const nameForUser=v=>{
  const x=(v||"").trim().toLowerCase();if(!x)return "";
  const e=usernames[x];
  if(e)return NAMES.find(n=>slug(n)===e.slug)||"";
  return NAMES.find(n=>claims[slug(n)]&&!hasUsername(n)&&(slug(n)===slug(x)||n.toLowerCase()===x))||"";
};
async function doAuth(){
  const g=id=>{const e=document.getElementById(id);return e?e.value:""};
  const pw=g("ap");err="";
  if(authMode==="new"){
    const n=g("an"),u=g("au").trim();
    if(!n){err="Choose your name.";render();return}
    if(!userOk(u)){err="Username: 3 to 20 letters, numbers, dot, dash or underscore.";render();return}
    if(NAMES.some(x=>slug(x)===slug(u)||x.toLowerCase()===u.toLowerCase())||userTaken(u)){err="That username is taken. Pick another.";render();return}
    if(pw.length<8){err="Password must be at least 8 characters.";render();return}
    if(pw!==g("ap2")){err="Passwords do not match.";render();return}
    busy=true;
    try{
      const cred=await createUserWithEmailAndPassword(auth,emailFor(n),pw);
      try{const wb=writeBatch(db);wb.set(doc(db,"claims",slug(n)),{name:n,uid:cred.user.uid,createdAt:Date.now()});wb.set(doc(db,"usernames",u.toLowerCase()),{slug:slug(n),name:n,uid:cred.user.uid,createdAt:Date.now()});wb.set(doc(db,"logins",slug(n)),{username:u.toLowerCase(),uid:cred.user.uid,createdAt:Date.now()});await wb.commit()}
      catch(e){try{await deleteUser(cred.user)}catch(_){}err="That name or username was just taken. Pick another or sign in.";busy=false;render();return}
    }catch(e){
      err=e.code==="auth/email-already-in-use"?"This name already has a login. Use Sign in.":"Could not create the login: "+(e.code||e.message);
    }
  }else{
    const n=nameForUser(g("au"));
    if(!g("au").trim()){err="Enter your username.";render();return}
    if(pw.length<1){err="Enter your password.";render();return}
    busy=true;
    try{
      if(!n)throw {code:"auth/user-not-found"};
      await signInWithEmailAndPassword(auth,emailFor(n),pw);
    }catch(e){
      err=(e.code==="auth/invalid-credential"||e.code==="auth/wrong-password"||e.code==="auth/user-not-found")?"Wrong username or password.":"Could not sign in: "+(e.code||e.message);
    }
  }
  busy=false;render();
}
const svg=p=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON={today:`<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M12 2.6 2.3 11.2c-.6.5-.2 1.5.6 1.5H4.4V20c0 .9.7 1.6 1.6 1.6h3.4v-6h5.2v6H18c.9 0 1.6-.7 1.6-1.6v-7.3h1.5c.8 0 1.2-1 .6-1.5z"/></svg>`,cal:svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),swaps:svg('<path d="M4 8h14l-3-3M20 16H6l3 3"/>'),set:svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>')};
function fitHome(){
  const h=document.querySelector(".hero.full");if(!h)return;
  h.classList.remove("t1","t2");
  if(h.scrollHeight>h.clientHeight+1){h.classList.add("t1");if(h.scrollHeight>h.clientHeight+1)h.classList.add("t2")}
}
window.addEventListener("resize",()=>fitHome());
function render(){
  if(dragging){dirty=true;return}
  const el=document.getElementById("app");
  document.documentElement.classList.remove("home");
  if(!authReady){el.innerHTML=SPLASH;return}
  if(hasInst()&&!localStorage.getItem(DEVKEY)){
    document.getElementById("nav").hidden=true;
    const row=(t,d,k)=>`<div class="card"><div class="big" style="font-size:18px">${t}</div><div class="sub">${d}</div><div class="status ${devSt[k]==="ok"?"ok":devSt[k]==="no"?"bad":""}" style="font-size:15px;padding:0;margin:6px 0 0;text-align:left;background:none;min-height:0;border:0">${devSt[k]==="ok"?"Allowed":devSt[k]==="no"?"Not allowed yet":"Checking..."}</div></div>`;
    el.innerHTML=`<h1 id="devst">Allow permissions</h1><div class="sub" style="margin-bottom:8px">Your phone will ask for each one. Tap Allow every time.</div>`+row("Notifications","The 9:30 message, reminders and swaps.","notif")+row("Run in background","So reminders arrive on time.","batt")+row("App updates","Lets Clean Rota install its own updates.","inst")+`<button class="pri" id="devgo" ${devBusy?"disabled":""}>${devSt.notif==="ok"&&devSt.batt==="ok"&&devSt.inst==="ok"?"Allowed, continue":"Allow"}</button><button id="devskip" style="margin-top:4px">Continue without allowing</button>`;
    el.querySelector("#devgo").onclick=()=>{if(devSt.notif==="ok"&&devSt.batt==="ok"&&devSt.inst==="ok"){localStorage.setItem(DEVKEY,"1");render()}else devRun()};
    el.querySelector("#devskip").onclick=()=>{localStorage.setItem(DEVKEY,"1");render()};
    if(!window.__devInit){window.__devInit=1;devRefresh()}
    return}
  if(!user){
    document.getElementById("nav").hidden=true;
    el.innerHTML=viewAuth()+(err?`<p id="err">${err}</p>`:"");
    const m1=el.querySelector("#m1"),m2=el.querySelector("#m2");if(m1)m1.onclick=()=>{authMode="signin";err="";render()};if(m2)m2.onclick=()=>{authMode="new";err="";render()};
    el.querySelector("#go").onclick=()=>{if(!busy)doAuth()};
    const pk=el.querySelector("#pick");if(pk)pk.onclick=openPicker;
    return}
  if(me&&usernamesLoaded&&!hasUsername(me)&&!sessionStorage.getItem("skipun")){
    document.getElementById("nav").hidden=true;
    el.innerHTML=`<h1>Welcome, ${me}</h1><div class="card"><div class="big" style="font-size:20px">Choose your username</div><div class="sub">From now on you sign in with this username and your password. 3 to 20 letters or numbers.</div><input id="un" type="text" placeholder="Username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="20"><button class="pri" id="ungo">Save username</button><button id="unskip" style="margin-top:8px;background:none;color:var(--mute)">Not now</button></div>`+(err?`<p id="err">${err}</p>`:"");
    el.querySelector("#unskip").onclick=()=>{sessionStorage.setItem("skipun","1");render()};
    el.querySelector("#ungo").onclick=async()=>{
      if(busy)return;const u=el.querySelector("#un").value.trim();err="";
      if(!userOk(u)){err="Username: 3 to 20 letters, numbers, dot, dash or underscore.";render();return}
      if(NAMES.some(x=>slug(x)===slug(u)||x.toLowerCase()===u.toLowerCase())||userTaken(u)){err="That username is taken. Pick another.";render();return}
      busy=true;
      try{const wb=writeBatch(db);wb.set(doc(db,"usernames",u.toLowerCase()),{slug:slug(me),name:me,uid:user.uid,createdAt:Date.now()});wb.set(doc(db,"logins",slug(me)),{username:u.toLowerCase(),uid:user.uid,createdAt:Date.now()});await wb.commit()}
      catch(e){err=e.code==="permission-denied"?"Could not save that username (taken, or not allowed yet). Pick another or tap Not now.":"Could not save: "+(e.code||e.message)}
      busy=false;render();
    };
    return}
  if(me&&peopleLoaded&&!hoursOf(people[slug(me)]||{}).length){
    document.getElementById("nav").hidden=true;
    el.innerHTML=`<h1>Welcome, ${me}</h1><div class="card"><div class="big" style="font-size:20px">When should we remind you?</div><div class="sub">If your clean day is not done yet, we send a reminder at each time you pick. Pick one or more.</div><div class="chips">${chips(selHours)}</div><button class="pri" id="hrgo" ${selHours.length?"":"disabled"}>Continue</button></div><div class="card sub">You also get a 9:30 morning message on your clean day. You can change this later in Settings.</div>`+(err?`<p id="err">${err}</p>`:"");
    el.querySelectorAll("[data-h]").forEach(b=>b.onclick=()=>{const x=Number(b.dataset.h);selHours=selHours.includes(x)?selHours.filter(v=>v!==x):[...selHours,x].sort();render()});
    el.querySelector("[data-hall]").onclick=()=>{selHours=selHours.length===HOURS.length?[]:[...HOURS];render()};
    el.querySelector("#hrgo").onclick=()=>{if(!selHours.length)return;saveHours(selHours).then(()=>{tab="set";render()}).catch(e=>{err="Could not save: "+e.message;render()})};
    return}
  if(me&&peopleLoaded&&!hasInst()&&!localStorage.getItem("setup_"+slug(me))){
    document.getElementById("nav").hidden=true;
    el.innerHTML=`<h1>Last step</h1><div class="card"><div class="big" style="font-size:18px">Notifications</div><div class="sub">Needed for the 9:30 message, reminders and swaps.</div><button class="${pushState==="on"?"":"pri"}" id="push">${pushState==="on"?"Notifications are on":"Turn on notifications"}</button></div><button class="pri" id="fin">Finish</button>`+(err?`<p id="err">${err}</p>`:"");
    el.querySelector("#push").onclick=enablePush;
    el.querySelector("#fin").onclick=async()=>{const r=await askBattery(false);if(r&&r.startsWith&&r.startsWith("err"))err="Could not open the phone's battery dialog. You can allow background running later in the phone's app settings.";localStorage.setItem("setup_"+slug(me),"1");tab="today";render()};
    return}
  el.innerHTML=((tab==="set"&&settingsPage==="version")?"":updateCard())+(tab==="today"?viewToday():tab==="cal"?viewCal():tab==="swaps"?viewSwaps():viewSettings())+(err?`<p id="err">${err}</p>`:"");
  document.documentElement.classList.toggle("home",tab==="today");
  fitHome();
  const nav=document.getElementById("nav");nav.hidden=false;
  const n=swaps.filter(s=>s.status==="open"&&s.from!==me&&s.date>=todayStr()&&!isDone(s.date)).length;
  nav.innerHTML=[["today","Home"],["cal","Calendar"],["swaps","Swaps"+(n?` (${n})`:"")],["set","Settings"]].map(([k,l])=>`<button class="${tab===k?"on":""}" data-tab="${k}" style="flex:1"><span class="ic">${ICON[k]}</span><span>${l}</span></button>`).join("");
  nav.querySelectorAll("button").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;settingsPage="";pwMsg="";err="";note="";render()});
  const q=s=>el.querySelector(s),t=todayStr();
  if(q("#slide")){
    const tr=q("#slide"),th=q("#thumb");let sx=0,sy=0,max=0,t0=0;
    const end=ok=>{dragging=false;if(ok){th.style.left=max+"px";tr.classList.add("full");markDone(t).then(()=>toast(t)).catch(e=>{err="Could not save: "+e.message;dirty=false;render()})}else{th.style.transition="left .2s";th.style.left="0px";setTimeout(()=>{th.style.transition="";if(dirty){dirty=false;render()}},220)}};
    th.addEventListener("pointerdown",e=>{dragging=true;sx=e.clientX;sy=e.clientY;t0=Date.now();max=tr.clientWidth-th.clientWidth-8;try{th.setPointerCapture(e.pointerId)}catch(_){}});
    th.addEventListener("pointermove",e=>{if(!dragging)return;if(Math.abs(e.clientY-sy)>40){end(false);return}th.style.left=Math.max(0,Math.min(max,e.clientX-sx))+"px"});
    th.addEventListener("pointerup",e=>{if(dragging)end(parseFloat(th.style.left||0)>=max*0.95&&Date.now()-t0>=400)});
    th.addEventListener("pointercancel",()=>{if(dragging)end(false)});
  }
  if(q("#undo"))q("#undo").onclick=()=>undo(t);
  if(q("#swap"))q("#swap").onclick=()=>{tab="swaps";render()};
  if(q("#swm"))q("#swm").oninput=e=>{swapMsg=e.target.value};
  el.querySelectorAll("[data-ask]").forEach(b=>b.onclick=()=>{b.disabled=true;requestSwap(b.dataset.ask,swapMsg).then(()=>{swapMsg="";note="Requested. The others can see it and get a notification.";render()}).catch(e=>{err="Could not post: "+e.message;render()})});
  if(q("#pm"))q("#pm").onclick=()=>{const [y,m]=viewMonth.split("-").map(Number);viewMonth=m===1?`${y-1}-12`:`${y}-${String(m-1).padStart(2,"0")}`;render()};
  if(q("#nm"))q("#nm").onclick=()=>{const [y,m]=viewMonth.split("-").map(Number);viewMonth=m===12?`${y+1}-01`:`${y}-${String(m+1).padStart(2,"0")}`;render()};
  el.querySelectorAll("[data-accept]").forEach(b=>b.onclick=()=>acceptSwap(swaps.find(s=>s.id===b.dataset.accept)));
  el.querySelectorAll("[data-cancel]").forEach(b=>b.onclick=()=>cancelSwap(swaps.find(s=>s.id===b.dataset.cancel)));
  if(q("#notiftoggle"))q("#notiftoggle").onchange=e=>{const t=e.target;if(t.dataset.busy)return;t.dataset.busy="1";(t.checked?enablePush():disablePush()).finally(()=>{delete t.dataset.busy})};
  if(q("#push"))q("#push").onclick=enablePush;
  if(q("#upd"))q("#upd").onclick=doUpdate;
  if(q("#chk"))q("#chk").onclick=()=>checkUpdate(true);
  if(q("#net"))q("#net").onclick=netCheck;
  el.querySelectorAll("[data-set]").forEach(b=>b.onclick=()=>{settingsPage=b.dataset.set;pwMsg="";err="";render();window.scrollTo(0,0)});
  if(q("#setback"))q("#setback").onclick=()=>{settingsPage="";pwMsg="";err="";render();window.scrollTo(0,0)};
  if(q("#pwopen"))q("#pwopen").onclick=()=>{pwOpen=true;pwMsg="";render()};
  if(q("#pwcancel"))q("#pwcancel").onclick=()=>{pwOpen=false;pwMsg="";render()};
  if(q("#pwgo"))q("#pwgo").onclick=async()=>{
    const v=id=>q("#"+id).value;const a0=v("pw0"),a1=v("pw1"),a2=v("pw2");
    if(!a0){pwMsg="Enter your current password.";render();return}
    if(a1.length<8){pwMsg="New password must be at least 8 characters.";render();return}
    if(a1!==a2){pwMsg="The new passwords do not match.";render();return}
    if(a1===a0){pwMsg="The new password is the same as the current one.";render();return}
    pwMsg="Saving...";render();
    try{
      const u=auth.currentUser;
      await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,a0));
      await updatePassword(u,a1);
      pwOpen=false;pwMsg="Password changed. Use the new one next time you sign in."
    }catch(e){
      pwMsg=(e.code==="auth/invalid-credential"||e.code==="auth/wrong-password")?"Current password is wrong.":e.code==="auth/too-many-requests"?"Too many tries. Wait a few minutes.":"Could not change it: "+(e.code||e.message);
    }
    render();
  };
  if(q("#out"))q("#out").onclick=()=>signOut(auth);
  const togg=arr=>{if(!arr.length){err="Keep at least one time.";render();return}err="";saveHours(arr)};
  el.querySelectorAll(".chips [data-h]").forEach(b=>b.onclick=()=>{const cur=hoursOf(people[slug(me)]||{}),x=Number(b.dataset.h);togg(cur.includes(x)?cur.filter(v=>v!==x):[...cur,x].sort())});
  el.querySelectorAll(".chips [data-hall]").forEach(b=>b.onclick=()=>{const cur=hoursOf(people[slug(me)]||{});togg(cur.length===HOURS.length?[HOURS[2]]:HOURS)});
}

document.addEventListener("click",async e=>{
  const lt=e.target.closest&&e.target.closest("#ltest");
  if(lt){
    const m=document.getElementById("ltmsg"),L=window.Capacitor.Plugins.LocalNotifications;
    try{
      const pr=await L.requestPermissions();
      if(pr.display!=="granted"){m.textContent="Notifications are blocked for this app in phone settings.";return}
      try{await L.createChannel({id:"rota_test",name:"Clean Rota test",description:"Test notification",importance:5,visibility:1,vibration:true})}catch(_){}
      const at=new Date(Date.now()+60000);
      await L.schedule({notifications:[{id:7001,smallIcon:"ic_stat_rota",iconColor:"#0d9488",title:"Clean Rota",body:"Test: notification shown by this phone itself.",channelId:"rota_test",schedule:{at,allowWhileIdle:true}}]});
      const t=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Jerusalem",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(at);
      m.textContent="Scheduled for "+t+". Press Home now and wait.";
    }catch(x){m.textContent="Could not schedule: "+(x&&x.message||x)}
    return;
  }
});
if("serviceWorker" in navigator&&!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()))navigator.serviceWorker.register("sw.js").catch(()=>{});
onSnapshot(collection(db,"usernames"),s=>{usernames={};s.forEach(d=>usernames[d.id]=d.data());usernamesLoaded=true;renderSoon()},()=>{});
onSnapshot(collection(db,"claims"),s=>{claims={};s.forEach(d=>claims[d.id]=d.data()||true);if(!user)renderSoon()},()=>{});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&hasInst()&&!localStorage.getItem(DEVKEY))setTimeout(devRefresh,400)});
let rq=0;const renderSoon=()=>{if(rq)return;rq=requestAnimationFrame(()=>{rq=0;render()})};
let unsubs=[];
let hiddenAt=0;
document.addEventListener("visibilitychange",()=>{if(document.hidden){hiddenAt=Date.now();tab="today";err="";note=""}else if(user){render();if(window.__instUpd)setTimeout(window.__instUpd,400)}});
window.addEventListener("pagehide",()=>{tab="today"});
setTimeout(()=>checkUpdate(false),2000);
setTimeout(()=>{if(me)reportApp()},6000);
let sessUid=null;
function clearSession(){unsubs.forEach(f=>f());unsubs=[];sessUid=null;user=null;me="";authReady=true;days={};swaps=[];people={};peopleLoaded=false}
function startSession(u){
  unsubs.forEach(f=>f());unsubs=[];tab="today";user=u;me=nameFromEmail(u.email);sessUid=u.uid;authReady=true;days={};swaps=[];people={};peopleLoaded=false;
  render();
  if(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()){hookFg();if(pushState!=="on"&&localStorage.getItem("pushOn")!=="0")setTimeout(enablePush,1500)}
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
  listen("days",s=>{days={};tmark("days",s.metadata&&s.metadata.fromCache?" (saved copy)":" (network)");s.forEach(d=>days[d.id]=d.data());renderSoon()});
  listen("swaps",s=>{swaps=s.docs.map(d=>({id:d.id,...d.data()}));renderSoon()});
  listen("people",s=>{people={};s.forEach(d=>people[d.id]=d.data());peopleLoaded=true;tmark("people",s.metadata&&s.metadata.fromCache?" (saved copy)":" (network)");renderSoon()});
}
// Firebase only reports the saved login after a network check, which can take very long on a slow
// or filtered connection. Show the app at once from the last known login; the real result corrects it.
try{const c=JSON.parse(localStorage.getItem("lastUser")||"null");if(c&&c.email&&c.uid){tmark("shown from saved login");startSession({email:c.email,uid:c.uid})}}catch(_){}
onAuthStateChanged(auth,u=>{
  tmark("login confirmed");
  if(u){
    try{localStorage.setItem("lastUser",JSON.stringify({email:u.email,uid:u.uid}))}catch(_){}
    if(sessUid===u.uid){user=u;authReady=true;return}
    startSession(u);
  }else{
    try{localStorage.removeItem("lastUser")}catch(_){}
    clearSession();render();
  }
});
window.__boot=1;try{sessionStorage.removeItem("rr")}catch(_){}
