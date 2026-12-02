import admin from "firebase-admin";
import webpush from "web-push";
import {NAMES,slug,fromNum,dayNum,dowOf,baseAssignee,kind,RATING,tallyRatings} from "../docs/rota.js";

const DRY=process.env.DRY==="1";

const FIX=JSON.parse(process.env.FIX);
const db={collection:c=>({
  doc:id=>({get:async()=>({data:()=>c==="state"?FIX.state:(FIX.days[id]||undefined)}),set:async()=>{}}),
  get:async()=>({forEach:cb=>Object.entries(FIX[c]||{}).forEach(([id,v])=>cb({id,data:()=>v})),docs:Object.entries(FIX[c]||{}).map(([id,v])=>({id,data:()=>v}))}),
  where:()=>({get:async()=>({docs:Object.entries(FIX.days||{}).filter(([id,v])=>v.done===true).map(([id,v])=>({id,data:()=>v}))})})
})};
webpush.setVapidDetails("mailto:assettalesusa@gmail.com",process.env.VAPID_PUBLIC,process.env.VAPID_PRIVATE);

const now=new Date();
const tz="Asia/Jerusalem";
const today=new Intl.DateTimeFormat("en-CA",{timeZone:tz}).format(now);
const hm=new Intl.DateTimeFormat("en-GB",{timeZone:tz,hour:"2-digit",minute:"2-digit",hour12:false}).format(now);
const mins=Number(hm.slice(0,2))*60+Number(hm.slice(3,5));
const log=(...a)=>console.log(...a);

// Shabbat window from Hebcal (Jerusalem). Fallback: Fri 15:00 to Sat 19:00.
async function shabbat(){
  const dow=dowOf(today);
  // Find the Friday/Saturday of this week's Shabbat
  const fri=dow===6?fromNum(dayNum(today)-1):fromNum(dayNum(today)+((5-dow+7)%7));
  let candle=null,havdalah=null;
  try{
    const r=await fetch("https://www.hebcal.com/shabbat?cfg=json&geonameid=281184&m=50&leyning=off&start="+fri+"&end="+fromNum(dayNum(fri)+1));
    const j=await r.json();
    for(const it of j.items||[]){
      if(it.category==="candles")candle=new Date(it.date);
      if(it.category==="havdalah")havdalah=new Date(it.date);
    }
  }catch(e){log("hebcal failed",e.message)}
  if(!candle||!havdalah){
    candle=new Date(fri+"T15:00:00+02:00");havdalah=new Date(fromNum(dayNum(fri)+1)+"T19:00:00+02:00");
    log("using fallback Shabbat window");
  }
  return {candle,havdalah};
}

const stateRef=db.collection("state").doc("notified");
let state=(await stateRef.get()).data()||{};
const seen=k=>!!state[k];
const mark=async k=>{state[k]=Date.now();if(!DRY)await stateRef.set({[k]:state[k]},{merge:true})};

const peopleSnap=await db.collection("people").get();
const people={};peopleSnap.forEach(d=>people[d.id]=d.data());

// One phone can be registered under two names (same install, two sign-ins). Give each token to the
// person whose app reported most recently, and send each token once per call.
const tokOwner={};
for(const k of Object.keys(people)){
  const at=(people[k].appInfo&&people[k].appInfo.at)||0;
  for(const t of people[k].fcm||[]){if(!tokOwner[t]||at>tokOwner[t].at)tokOwner[t]={k,at}}
}
// Message texts per language. To add a language, add its entry in HEB-style tables below and a case in fmtDate.
const HEM=["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"];
const HED=["א׳","ב׳","ג׳","ד׳","ה׳","ו׳","ש׳"];
const fmtDate=(d,lang)=>{const [y,m,dd]=d.split("-").map(Number);return lang==="he"?"יום "+HED[dowOf(d)]+", "+dd+" ב"+HEM[m-1]:d};
const MSG={
  morning:(l,n)=>l==="he"?"היום יום הניקיון שלך, "+n+".":"Today is your clean day, "+n+".",
  friday:l=>l==="he"?"יום שישי: היום כולם עוזרים לנקות לפני שבת.":"Friday: everyone helps clean today, before Shabbat.",
  remind:l=>l==="he"?"תזכורת: עוד לא סימנת שהניקיון בוצע.":"Reminder: you have not marked your clean as done.",
  motzei:l=>l==="he"?"השבת יצאה. הערב כולם מנקים.":"Shabbat is over. Everyone cleans tonight.",
  swap:(l,from,d)=>l==="he"?from+" לא יכול לנקות ב"+fmtDate(d,l)+". פתחו את האפליקציה כדי לקחת.":from+" can't clean on "+d+". Open the app to take it.",
  swapacc:(l,by,d)=>l==="he"?by+" לקח את "+fmtDate(d,l)+".":by+" took your day "+d+".",
  done:(l,by,d)=>l==="he"?(by||"מישהו")+" סיים לנקות. דרגו את העבודה באפליקציה.":(by||"Someone")+" just finished cleaning. Rate the job in the app.",
  // messages to the cleaner, by RATING level key (thresholds live in docs/rota.js)
  rate:{
    better:l=>l==="he"?"כמה מהשותפים חושבים שאפשר לעשות עבודה טובה יותר. כדאי לחזור ולתקן קצת.":"A few housemates think you can do a better job. Maybe take another look.",
    bad:l=>l==="he"?"עבודה גרועה. רוב השותפים לא מרוצים מהניקיון.":"Bad job. Most of the housemates are not happy with the cleaning.",
    verybad:l=>l==="he"?"עבודה גרועה מאוד. כולם דירגו את הניקיון לא טוב. נא לנקות שוב כמו שצריך.":"Very bad job. Everyone rated the cleaning badly. Please clean again, properly.",
    good:l=>l==="he"?"כל הכבוד! עבודה טובה. השותפים אהבו את הניקיון.":"Good job! The housemates liked how you cleaned."
  }
};
const langOf=p=>(p&&p.lang==="he")?"he":"en";
// msg is either [title,body] or a function lang => [title,body] (or {title,body,data}).
// Phones on build 27+ get data-only high-priority pushes, shown natively even if the app was swiped away.
const buildOf=p=>Number(p&&p.appInfo&&p.appInfo.build)||0;
const fcmMsg=(t,p,title,body,data,force)=>{
  const dataOnly=force==="data"||(force!=="notif"&&buildOf(p)>=27);
  return dataOnly
    ?{token:t,data:{...(data||{}),rota:"1",title,body},android:{priority:"high",ttl:10800000}}
    :{token:t,notification:{title,body},android:{priority:"high",ttl:10800000,notification:{channelId:"rota_alerts",defaultSound:true,priority:"high"}},...(data?{data}:{})};
};
async function sendTo(names,msg){
  const sentTok=new Set();
  for(const n of names){
    const p=people[slug(n)];if(!p){log("no device record for",n);continue}
    let m=typeof msg==="function"?msg(langOf(p)):msg;
    if(Array.isArray(m))m={title:m[0],body:m[1]};
    const title=m.title,body=m.body,data=m.data;
    for(const t of p.fcm||[]){
      if(tokOwner[t]&&tokOwner[t].k!==slug(n)){log("token owned by another name, skipped for",n);continue}
      if(sentTok.has(t))continue;sentTok.add(t);
      if(DRY){log("DRY fcm",n,title,body);continue}
      try{const id=await admin.messaging().send(fcmMsg(t,p,title,body,data));log("fcm ok",n,buildOf(p)>=27?"data":"notif",String(id).slice(-12))}
      catch(e){log("fcm fail",n,e.code)}
    }
    for(const s of p.webSubs||[]){
      if(DRY){log("DRY web",n,title,body);continue}
      try{await webpush.sendNotification(JSON.parse(s),JSON.stringify({title,body}))}
      catch(e){log("web fail",n,e.statusCode)}
    }
  }
}

// one-shot test send (sender/oneshot.json), runs once per id
try{
  const fs=await import("fs");
  if(fs.existsSync("oneshot.json")){
    const o=JSON.parse(fs.readFileSync("oneshot.json","utf8"));
    const k="oneshot:"+o.id;
    if(!seen(k)){
      const p=people[slug(o.name)];
      const nf=p?(p.fcm||[]).length:0,nw=p?(p.webSubs||[]).length:0;
      if(!p||(nf+nw)===0){console.log("::error::oneshot "+o.name+": no device registered (fcm "+nf+", web "+nw+")");}
      else{
        let ok=0,bad=[];
        for(const t of p.fcm||[]){try{await admin.messaging().send(fcmMsg(t,p,o.title,o.body,null,o.mode));ok++}catch(e){bad.push(e.code)}}
        for(const s of p.webSubs||[]){try{await webpush.sendNotification(JSON.parse(s),JSON.stringify({title:o.title,body:o.body}));ok++}catch(e){bad.push(e.statusCode)}}
        console.log("::notice::oneshot "+o.name+": sent "+ok+" of "+(nf+nw)+" devices, failures "+JSON.stringify(bad));
        if(ok>0)await mark(k);
      }
    }
  }
}catch(e){console.log("::error::oneshot error "+e.message)}

// read-only registration report, runs when sender/regreport.flag exists
try{
  const fs=await import("fs");
  if(fs.existsSync("regreport.flag")){
    for(const n of NAMES){
      const p=people[slug(n)];
      if(!p){console.log("::notice::reg "+n+": no people doc");continue}
      const a=p.appInfo||{};
      const age=a.at?Math.round((Date.now()-a.at)/60000)+" min ago":"never";
      console.log("::notice::reg "+n+": fcm "+(p.fcm||[]).length+", web "+(p.webSubs||[]).length+", appInfo native="+a.native+" battery="+a.battery+" build="+a.build+" seen "+age+", keys "+Object.keys(p).filter(k=>k!=="fcm"&&k!=="webSubs"&&k!=="fullName").join(","));
    }
  }
}catch(e){console.log("::error::regreport "+e.message)}

const {candle,havdalah}=await shabbat();
const inShabbat=now>=candle&&now<havdalah;
log("now",now.toISOString(),"today",today,"dow",dowOf(today),"candle",candle.toISOString(),"havdalah",havdalah.toISOString(),"inShabbat",inShabbat);
if(inShabbat){log("Shabbat: nothing sent");process.exit(0)}

const dayDoc=async d=>(await db.collection("days").doc(d).get()).data()||{};
const d0=dowOf(today),k0=kind(today);
const dd=await dayDoc(today);
const assignee=dd.assignee||baseAssignee(today);

// 9:30 morning
if(mins>=570&&mins<840&&!seen(today+":morning")){
  if(k0==="single"&&assignee){await sendTo([assignee],l=>["Clean Rota",MSG.morning(l,assignee.split(" ")[0])])}
  if(k0!=="shabbat")await mark(today+":morning");
}
// Friday 1:00 pm: everyone helps clean before Shabbat
if(k0==="everyone"&&mins>=780&&mins<900&&!seen(today+":friday")){
  await sendTo(NAMES,l=>["Clean Rota",MSG.friday(l)]);
  await mark(today+":friday");
}
// afternoon reminders per person if not done (one or more times)
if(k0==="single"&&assignee&&!dd.done){
  const p=people[slug(assignee)]||{};
  const hrs=(p.reminderHours&&p.reminderHours.length)?p.reminderHours:[p.reminderHour||18];
  for(const h of hrs){
    const key=today+":afternoon:"+h;
    if(mins>=h*60&&mins<h*60+180&&!seen(key)&&!seen(today+":afternoon")){
      await sendTo([assignee],l=>["Clean Rota",MSG.remind(l)]);
      await mark(key);
    }
  }
}
// Motzei Shabbat: everyone cleans (Saturday evening, after havdalah)
if(d0===6&&now>=new Date(havdalah.getTime()+5*60000)&&!seen(today+":motzei")){
  await sendTo(NAMES,l=>["Clean Rota",MSG.motzei(l)]);
  await mark(today+":motzei");
}
// New APK build: tell Android users to update (web users update by themselves)
try{
  const rr=await fetch("https://api.github.com/repos/littlerocketapps/housemates-rota/releases/tags/latest");
  const mm=/build=(\d+)/.exec(((await rr.json()).body)||"");
  if(mm){
    const b=Number(mm[1]);
    if(state.apkBuild===undefined){log("apk build baseline",b);if(!DRY)await stateRef.set({apkBuild:b},{merge:true})}
    else if(b>state.apkBuild){
      const nEn=String(state.apkNotes||"").trim(),nHe=String(state.apkNotesHe||"").trim();
      await sendTo(NAMES,l=>({title:l==="he"?"יש עדכון":"Update available",body:(l==="he"?(nHe||nEn?`${nHe||nEn}. פתחו את האפליקציה כדי לעדכן.`:"יצאה גרסה חדשה של Clean Rota. פתחו את האפליקציה כדי לעדכן."):(nEn?`${nEn}. Open the app to update.`:"A new Clean Rota version is ready. Open the app to update.")),data:{type:"update"}}));
      if(!DRY)await stateRef.set({apkBuild:b},{merge:true});
    }
  }
}catch(e){log("apk check failed",e.message)}
// Swap requests and done events
const sw=await db.collection("swaps").get();
for(const d of sw.docs){
  const s=d.data();
  if(s.status==="open"&&s.date>=today&&!seen("swap:"+d.id)&&!seen("swap:"+d.id+":"+s.createdAt)){
    await sendTo(NAMES.filter(n=>n!==s.from),l=>["Clean Rota",MSG.swap(l,s.from,s.date)]);
    await mark("swap:"+d.id+":"+s.createdAt);
  }
  if(s.status==="accepted"&&!seen("swapacc:"+d.id)){
    await sendTo([s.from],l=>["Clean Rota",MSG.swapacc(l,s.acceptedBy,s.date)]);
    await mark("swapacc:"+d.id);
  }
}
const days=await db.collection("days").where("done","==",true).get();
for(const d of days.docs){
  const v=d.data();
  if(d.id>=fromNum(dayNum(today)-2)&&!seen("done:"+d.id)){
    await sendTo(NAMES.filter(n=>n!==v.doneBy),l=>["Clean Rota",MSG.done(l,v.doneBy,d.id)]);
    await mark("done:"+d.id);
  }
  // rating messages to the cleaner, once per level per clean. net = good minus not-good votes.
  if(d.id>=fromNum(dayNum(today)-2)&&kind(d.id)==="single"&&v.doneBy&&Date.now()-(v.doneAt||0)<(RATING.windowHours+24)*3600000){
    const t=tallyRatings(v.ratings,v.doneBy,v.doneAt);
    const lv=[...RATING.down.filter(x=>t.net<=-x.net),...RATING.up.filter(x=>t.net>=x.net)];
    const fresh=lv.filter(x=>!seen("rate:"+d.id+":"+(v.doneAt||0)+":"+x.key));
    if(fresh.length){
      const top=fresh[fresh.length-1];
      await sendTo([v.doneBy],l=>["Clean Rota",MSG.rate[top.key](l)]);
      for(const x of fresh)await mark("rate:"+d.id+":"+(v.doneAt||0)+":"+x.key);
    }
  }
}
log("run complete");
