import admin from "firebase-admin";
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SA))});
const db=admin.firestore();
try{const rs=await admin.securityRules().getFirestoreRuleset();console.log("RULES:\n"+rs.source[0].content)}catch(e){console.log("rules err",e.message)}
for(const c of ["days","swaps","people","claims"]){const s=await db.collection(c).get();console.log("== "+c+" "+s.size);s.forEach(d=>{const x=d.data();delete x.fcm;delete x.webSubs;console.log(d.id,JSON.stringify(x))})}
