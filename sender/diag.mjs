import admin from "firebase-admin";
import crypto from "crypto";
const tag=n=>crypto.createHash("sha256").update(String(n)).digest("hex").slice(0,6);
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SA))});
const db=admin.firestore();
if(process.env.FULLNAMES){const m=JSON.parse(process.env.FULLNAMES);for(const k of Object.keys(m))await db.doc("people/"+k).set({fullName:m[k]},{merge:true});console.log("fullnames set",Object.keys(m).length)}
if(process.env.SETA)await db.doc("days/"+process.env.SETA.split("=")[0]).set({assignee:process.env.SETA.split("=")[1]},{merge:true});
if(process.env.DELDAY)await db.doc("days/"+process.env.DELDAY).delete();
try{const rs=await admin.securityRules().getFirestoreRuleset();console.log("RULES:\n"+rs.source[0].content)}catch(e){console.log("rules err",e.message)}
for(const id of (process.env.DELSWAPS||"").split(",").filter(Boolean)){await db.doc("swaps/"+id).delete();console.log("deleted swap",id)}
for(const c of ["days","swaps","people","claims"]){const s=await db.collection(c).get();console.log("== "+c+" "+s.size);s.forEach(d=>{const x=d.data();delete x.fcm;delete x.webSubs;delete x.fullName;delete x.uid;delete x.ratings;if(x.doneBy)x.doneBy=tag(x.doneBy);if(x.from)x.from=tag(x.from);if(x.acceptedBy)x.acceptedBy=tag(x.acceptedBy);if(x.assignee)x.assignee=tag(x.assignee);if(x.swappedFrom)x.swappedFrom=tag(x.swappedFrom);if(x.swappedWith)x.swappedWith=tag(x.swappedWith);if(x.name)x.name=tag(x.name);console.log(tag(d.id),JSON.stringify(x))})}
