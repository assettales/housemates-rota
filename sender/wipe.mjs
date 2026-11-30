// Wipes named test accounts: login, name claim, device record, their done-ticks and swaps.
import admin from "firebase-admin";
const slugs=(process.env.SLUGS||"").split(",").map(s=>s.trim().toLowerCase()).filter(Boolean);
if(!slugs.length){console.log("no slugs");process.exit(1)}
admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SA))});
const db=admin.firestore(),auth=admin.auth(),FV=admin.firestore.FieldValue;
const DRY=process.env.DRY==="1";
const NAMES=["Avrumi M.","Shloime S.","Sonny F.","Ari S.","Mordechai B.","Mendy S.","Moshe V.","Ari V.","Menachem K.","Zz T.","Zy U."];
const slugOf=n=>n.toLowerCase().replace(/[^a-z]/g,"");
const act=async(label,fn)=>{console.log((DRY?"[dry] ":"")+label);if(!DRY)await fn()};
for(const s of slugs){
  const name=NAMES.find(n=>slugOf(n)===s)||s;
  console.log("== "+s);
  try{const u=await auth.getUserByEmail(s+"@cleanrota.app");await act("delete auth user "+u.uid,()=>auth.deleteUser(u.uid))}catch(e){console.log("no auth user")}
  await act("delete claims/"+s,()=>db.doc("claims/"+s).delete());
  await act("delete people/"+s,()=>db.doc("people/"+s).delete());
  const dn=await db.collection("days").where("doneBy","==",name).get();
  for(const d of dn.docs)await act("reset done on days/"+d.id,()=>d.ref.update({done:false,doneBy:FV.delete(),doneAt:FV.delete()}));
  for(const f of ["from","acceptedBy"]){
    const sw=await db.collection("swaps").where(f,"==",name).get();
    for(const d of sw.docs){
      const x=d.data();
      if(x.status==="accepted"){
        if(x.date)await act("undo assignee days/"+x.date,()=>db.doc("days/"+x.date).set({assignee:FV.delete()},{merge:true}));
        if(x.swappedWith)await act("undo assignee days/"+x.swappedWith,()=>db.doc("days/"+x.swappedWith).set({assignee:FV.delete()},{merge:true}));
      }
      await act("delete swaps/"+d.id,()=>d.ref.delete());
    }
  }
}
console.log("done");
