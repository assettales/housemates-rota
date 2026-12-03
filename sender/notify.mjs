import admin from "firebase-admin";
import webpush from "web-push";
import crypto from "crypto";
import {NAMES,slug,fromNum,dayNum,dowOf,baseAssignee,kind,RATING,tallyRatings} from "../docs/rota.js";
import {isGuided,convoSystem,ackSystem,parseConvo,fallbackAsk,fallbackHandoff,displayText} from "./convo.mjs";

const DRY=process.env.DRY==="1";
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SA))});
const db=admin.firestore();
webpush.setVapidDetails("mailto:363495148+littlerocketapps@users.noreply.github.com",process.env.VAPID_PUBLIC,process.env.VAPID_PRIVATE);

const now=new Date();
const tz="Asia/Jerusalem";
const today=new Intl.DateTimeFormat("en-CA",{timeZone:tz}).format(new Date(now.getTime()-8*3600*1000));
const hm=new Intl.DateTimeFormat("en-GB",{timeZone:tz,hour:"2-digit",minute:"2-digit",hour12:false}).format(now);
const mins=Number(hm.slice(0,2))*60+Number(hm.slice(3,5));
const log=(...a)=>console.log(...a);
const tag=n=>crypto.createHash("sha256").update(String(n)).digest("hex").slice(0,6);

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
    const p=people[slug(n)];if(!p){log("no device record for",tag(n));continue}
    let m=typeof msg==="function"?msg(langOf(p)):msg;
    if(Array.isArray(m))m={title:m[0],body:m[1]};
    const title=m.title,body=m.body,data=m.data;
    for(const t of p.fcm||[]){
      if(tokOwner[t]&&tokOwner[t].k!==slug(n)){log("token owned by another name, skipped for",tag(n));continue}
      if(sentTok.has(t))continue;sentTok.add(t);
      if(DRY){log("DRY fcm",tag(n),title,body);continue}
      try{const id=await admin.messaging().send(fcmMsg(t,p,title,body,data));log("fcm ok",tag(n),buildOf(p)>=27?"data":"notif",String(id).slice(-12))}
      catch(e){log("fcm fail",tag(n),e.code)}
    }
    for(const s of p.webSubs||[]){
      let sub=null;try{sub=JSON.parse(s)}catch(_){}
      const host=sub&&sub.endpoint?new URL(sub.endpoint).hostname:"";
      const ok=/^([a-z0-9-]+[.])*push[.]apple[.]com$/.test(host)||host==="fcm.googleapis.com"||host==="updates.push.services.mozilla.com"||host==="notify.windows.com";
      if(!sub||!ok){log("web sub rejected",tag(n));continue}
      if(DRY){log("DRY web",tag(n),title,body);continue}
      try{await webpush.sendNotification(sub,JSON.stringify({title,body}))}
      catch(e){log("web fail",tag(n),e.statusCode)}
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
  if(s.status==="open"&&/^\d{4}-\d{2}-\d{2}$/.test(s.date||"")&&NAMES.includes(s.from)&&s.date>=today&&!seen("swap:"+d.id)&&!seen("swap:"+d.id+":"+s.createdAt)){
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
  if(d.id>=fromNum(dayNum(today)-2)&&NAMES.includes(v.doneBy)&&!seen("done:"+d.id)){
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
// Used invite codes are dead once the claim exists; delete them.
try{
  const [claimsSnap,invSnap]=await Promise.all([db.collection("claims").get(),db.collection("invites").get()]);
  const claimed=new Set(claimsSnap.docs.map(d=>d.id));
  for(const d of invSnap.docs)if(claimed.has(d.id)){if(!DRY)await d.ref.delete();log("invite used, deleted",tag(d.id))}
}catch(e){log("invite cleanup failed",e.message)}
// Pre-provision day docs 30 days out so rules can check the server-written assignee.
try{
  for(let i=0;i<=30;i++){
    const dt=fromNum(dayNum(today)+i);
    if(kind(dt)==="shabbat")continue;
    const ref=db.collection("days").doc(dt);
    const ex=await ref.get();
    if(!ex.exists){if(!DRY)await ref.set({assignee:baseAssignee(dt)||"*",done:false,doneBy:null,doneAt:null});log("day pre-provisioned",dt)}
  }
}catch(e){log("day pre-provision failed",e.message)}
let aiKey="";
// AI acknowledgement via Gemini (free tier). Returns "" on any problem so the template is used instead.
async function aiCall(sys,userText,maxTok){
  const key=process.env.GEMINI_API_KEY||aiKey;if(!key)return "";
  for(const model of ["gemini-3.5-flash-lite","gemini-flash-lite-latest"]){
    try{
      const r=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",{method:"POST",headers:{"content-type":"application/json","x-goog-api-key":key},
        body:JSON.stringify({systemInstruction:{parts:[{text:sys}]},contents:[{role:"user",parts:[{text:userText}]}],generationConfig:{maxOutputTokens:maxTok||400,temperature:0.3}}),signal:AbortSignal.timeout(20000)});
      if(!r.ok){log("ai reply http",model,r.status);continue}
      const j=await r.json();
      const t=(j.candidates&&j.candidates[0]&&j.candidates[0].content&&j.candidates[0].content.parts||[]).map(x=>x.text||"").join("").trim();
      if(t)return t;
    }catch(e){log("ai reply failed",model,e.message)}
  }
  return "";
}
const cleanTxt=t=>String(t||"").replace(/\s+/g," ").replace(/[*_`#<>]/g,"").replace(/https?:\/\/\S+/g,"").trim();
// One conversational exchange with the feedback AI. Returns {reply,understood,confirmed,summary} or null.
async function aiConverse(fb,lg,first,ctx,stage){
  const o=parseConvo(await aiCall(convoSystem(lg,first,fb.kind,stage),"Sender first name: "+first+"\nConversation so far (oldest first):\n"+ctx.slice(-3000)));
  if(!o)return null;
  o.reply=cleanTxt(o.reply).slice(0,350);
  o.summary=cleanTxt(o.summary).slice(0,300);
  return o.reply?o:null;
}
// Feedback: acknowledge each new message to its sender (written into the feedback doc, shown in the app)
// and tell the owner. Replies are automatic templates; only docs in the new shape (with uid) are handled.
try{
  if(!process.env.GEMINI_API_KEY){try{const k=await db.collection("private").doc("ai").get();aiKey=(k.exists&&k.data().geminiKey)||""}catch(e){log("ai key read failed",e.message)}}
  const [fbSnap,clSnap]=await Promise.all([db.collection("feedback").get(),db.collection("claims").get()]);
  const byUid={};clSnap.forEach(d=>{const c=d.data();if(c&&c.uid)byUid[c.uid]={slug:d.id,name:c.name}});
  let n=0;
  for(const d of fbSnap.docs){
    const f=d.data();
    if(f.reply!==undefined||!f.uid||n>=20)continue;
    const who=byUid[f.uid];if(!who)continue;
    n++;
    const lg=langOf(people[who.slug]),first=String(who.name).split(" ")[0];
    const rawText=String(f.text||"");
    const snip=rawText.replace(/\s+/g," ").trim().slice(0,100);
    let reply="",extra={};
    if(isGuided(rawText)){
      // Guided flow: the report is already structured - thank and hand straight to the team.
      const desc=rawText.slice(rawText.indexOf("\n")+1).trim()||snip;
      reply=cleanTxt(await aiCall(ackSystem(lg),"Report filed by "+first+":\n"+desc.slice(0,800))).slice(0,350)||fallbackHandoff(lg);
      extra={aiStage:"done",readyForTeam:true,aiSummary:cleanTxt(desc).slice(0,300)};
    }else{
      const o=await aiConverse(f,lg,first,"User: "+rawText.replace(/\s+/g," ").slice(0,500),"collecting");
      reply=o?o.reply:fallbackAsk(lg);
      extra={aiStage:o&&o.understood?"confirming":"collecting",aiDay:today,aiCount:1};
      if(o&&o.understood&&o.summary)extra.aiSummary=o.summary;
    }
    if(!DRY)await d.ref.set({reply,replyAt:Date.now(),seen:true,...extra},{merge:true});
    log("feedback acknowledged",tag(who.slug),f.kind);
    await sendTo(["Shloime S."],l=>({title:"Clean Rota",body:(l==="he"?"משוב חדש מ":"New feedback from ")+first+": "+displayText(rawText,l).replace(/\s+/g," ").trim().slice(0,60),data:{type:"feedback",fid:d.id}}));
    await sendTo([who.name],l=>({title:"Clean Rota",body:(l==="he"?"תשובה מהצוות: ":"Reply from the team: ")+reply.slice(0,80),data:{type:"feedback",fid:d.id}}));
  }
  // Follow-ups: each new user message in a thread gets a team (AI) reply in context, unless the owner already replied after it.
  try{
    const msSnap=await db.collection("fbmsgs").get();
    const fbById={};fbSnap.docs.forEach(d=>fbById[d.id]=d.data());
    const byFid={};msSnap.docs.forEach(d=>{const m=d.data();(byFid[m.fid]=byFid[m.fid]||[]).push({ref:d.ref,m,at:m.at&&m.at.toMillis?m.at.toMillis():0})});
    let k=0;
    for(const fid of Object.keys(byFid)){
      const fb=fbById[fid];if(!fb||!fb.uid)continue;const who=byUid[fb.uid];if(!who)continue;
      const arr=byFid[fid].sort((a,b)=>a.at-b.at);
      const pend=arr.filter(x=>x.m.from==="user"&&!x.m.handled);
      const lg=langOf(people[who.slug]),first=String(who.name).split(" ")[0];
      if(pend.length&&k<20){
        k++;
        const last=pend[pend.length-1];
        const ownerLater=arr.some(x=>x.m.from==="team"&&x.at>last.at)||(fb.ownerReplyAt&&Number(fb.ownerReplyAt)>last.at);
        const items=[{from:"user",text:fb.text,at:0},...(fb.reply?[{from:"team",text:fb.reply,at:1}]:[]),...(fb.ownerReply?[{from:"team",text:fb.ownerReply,at:2}]:[]),...arr.map(x=>({from:x.m.from==="user"?"user":"team",text:x.m.text,at:x.at}))];
        const ctx=items.map(i=>(i.from==="user"?"User: ":"Team: ")+String(i.text||"").replace(/\s+/g," ").slice(0,500)).join("\n");
        const stage=fb.aiStage||(isGuided(fb.text)?"done":"collecting");
        const dayC=fb.aiDay===today?Number(fb.aiCount)||0:0;
        let text="";
        if(!ownerLater&&stage!=="done"){
          const setF={aiDay:today,aiCount:dayC+1};
          if(dayC>=6){
            text=fallbackHandoff(lg);setF.aiStage="done";setF.readyForTeam=true;
            if(!fb.aiSummary)setF.aiSummary=String(last.m.text).replace(/\s+/g," ").trim().slice(0,300);
          }else{
            const o=await aiConverse(fb,lg,first,ctx,stage==="confirming"?"confirming":"collecting");
            if(o){text=o.reply;
              if(o.confirmed){setF.aiStage="done";setF.readyForTeam=true;if(o.summary)setF.aiSummary=o.summary}
              else if(o.understood){setF.aiStage="confirming";if(o.summary)setF.aiSummary=o.summary}
              else setF.aiStage="collecting";
            }else text=fallbackAsk(lg);
          }
          if(!DRY)await db.collection("feedback").doc(fid).set(setF,{merge:true});
          if(!DRY)await db.collection("fbmsgs").add({fid,uid:fb.uid,from:"ai",text,at:admin.firestore.Timestamp.now(),notified:true});
          await sendTo([who.name],l=>({title:"Clean Rota",body:(l==="he"?"תשובה מהצוות: ":"Reply from the team: ")+text.slice(0,80),data:{type:"feedback",fid}}));
        }
        for(const x of pend)if(!DRY)await x.ref.set({handled:true},{merge:true});
        log("follow-up handled",tag(who.slug),ownerLater?"owner-replied":"ai");
        const snip=String(last.m.text).replace(/\s+/g," ").trim().slice(0,60);
        await sendTo(["Shloime S."],l=>({title:"Clean Rota",body:(l==="he"?"תגובה חדשה מ":"New reply from ")+first+": "+snip,data:{type:"feedback",fid}}));
      }
      for(const x of arr.filter(x=>x.m.from==="team"&&!x.m.notified)){
        if(!DRY)await x.ref.set({notified:true},{merge:true});
        if(!DRY)await db.collection("feedback").doc(fid).set({seen:true},{merge:true});
        const snip=String(x.m.text).replace(/\s+/g," ").trim().slice(0,80);
        await sendTo([who.name],l=>({title:"Clean Rota",body:(l==="he"?"תשובה מהצוות: ":"Reply from the team: ")+snip,data:{type:"feedback",fid}}));
        log("team msg notified",tag(who.slug));
      }
    }
  }catch(e){log("follow-up failed",e.message)}
  // Owner replied: tell the sender once
  let m=0;
  for(const d of fbSnap.docs){
    const f=d.data();
    if(!f.ownerReply||f.ownerNotified||!f.uid||m>=20)continue;
    const who=byUid[f.uid];if(!who)continue;
    m++;
    const snip=String(f.ownerReply).replace(/\s+/g," ").trim().slice(0,80);
    if(!DRY)await d.ref.set({ownerNotified:true,seen:true},{merge:true});
    log("owner reply notified",tag(who.slug));
    await sendTo([who.name],l=>({title:"Clean Rota",body:(l==="he"?"תשובה מהצוות: ":"Reply from the team: ")+snip,data:{type:"feedback",fid:d.id}}));
  }
}catch(e){log("feedback ack failed",e.message)}
log("run complete");
