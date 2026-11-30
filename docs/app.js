import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,signInAnonymously} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,collection,doc,onSnapshot,setDoc,addDoc,writeBatch,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const cfg={apiKey:"AIzaSyDrCjDE0P4Q0jsYTr91vk9B1sjpMX9iyJ4",authDomain:"clean-rota-adira.firebaseapp.com",projectId:"clean-rota-adira",storageBucket:"clean-rota-adira.firebasestorage.app",messagingSenderId:"41349612599",appId:"1:41349612599:web:f850466111ce0463a2abb2"};
const app=initializeApp(cfg),auth=getAuth(app),db=getFirestore(app);

// Short names in code. Full names live in Firestore (config/people) and replace these when loaded.
let NAMES=["Avrumi M.","Shloime S.","Sonny F.","Ari S.","Mordechai B.","Mendy S.","Moshe V.","Ari V.","Menachem K."];
const ANCHOR={date:"2026-11-29",idx:1}; // Sun Nov 29 = 2nd name; Mon Nov 30 = 3rd (Sonny); Tue Dec 1 = Ari S.
const DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];

const dayNum=s=>{const [y,m,d]=s.split("-").map(Number);return Math.round(Date.UTC(y,m-1,d)/864e5)};
const fromNum=n=>new Date(n*864e5).toISOString().slice(0,10);
const dowOf=s=>(dayNum(s)+4)%7; // 0=Sun
const wi=s=>{const n=dayNum(s),d=(n+4)%7;return ((n-d)/7)*5+d};
const todayStr=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jerusalem"}).format(new Date());
const fmt=s=>{const d=dowOf(s),[y,m,dd]=s.split("-").map(Number);return `${DOW[d]} ${MONTHS[m-1].slice(0,3)} ${dd}`};

let days={},swaps=[],people={},me=localStorage.getItem("me")||"",tab="today",viewMonth=null,err="";

function baseAssignee(s){
  const d=dowOf(s);
  if(d>=5)return null; // Fri/Sat handled as group days
  const k=((ANCHOR.idx+wi(s)-wi(ANCHOR.date))%9+9)%9;
  return NAMES[k];
}
function assignee(s){const o=days[s]&&days[s].assignee;return o||baseAssignee(s)}
function kind(s){const d=dowOf(s);return d===5?"everyone":d===6?"shabbat":"single"}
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
  const p=people[me]||{};
  let h=`<h1>Settings</h1><div class="card"><div class="sub">Who are you?</div><select id="who"><option value="">Choose your name</option>${NAMES.map(n=>`<option ${n===me?"selected":""}>${n}</option>`).join("")}</select></div>`;
  h+=`<div class="card"><div class="sub">Afternoon reminder if not done</div><select id="hr">${[17,18,19,20].map(x=>`<option value="${x}" ${(p.reminderHour||18)===x?"selected":""}>${x-12}:00 pm</option>`).join("")}</select></div>`;
  h+=`<div class="card sub">Morning reminder is at 9:30 for the person on duty. No notifications from Friday candle lighting until Shabbat ends.</div>`;
  return h;
}
function render(){
  const el=document.getElementById("app");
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
  if(q("#who"))q("#who").onchange=e=>{me=e.target.value;localStorage.setItem("me",me);render()};
  if(q("#hr"))q("#hr").onchange=e=>{if(!me){err="Pick your name first.";render();return}setDoc(doc(db,"people",me),{reminderHour:Number(e.target.value)},{merge:true})};
}

if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
render();
(async()=>{
  try{await signInAnonymously(auth)}catch(e){err="Offline mode: could not connect ("+e.code+")";render()}
  onSnapshot(collection(db,"days"),s=>{days={};s.forEach(d=>days[d.id]=d.data());render()},e=>{err="Cannot read data: "+e.code;render()});
  onSnapshot(collection(db,"swaps"),s=>{swaps=s.docs.map(d=>({id:d.id,...d.data()}));render()},()=>{});
  onSnapshot(collection(db,"people"),s=>{people={};s.forEach(d=>people[d.id]=d.data());render()},()=>{});
})();
