// Pure rota logic, shared by the app and the notification sender.
export const NAMES=["Avrumi M.","Shloime S.","Sonny F.","Ari S.","Mordechai B.","Moshe V.","Ari V.","Menachem K."];
export const FREE="Free day"; // the removed 6th slot: nobody cleans, no reminders
const CYCLE=["Avrumi M.","Shloime S.","Sonny F.","Ari S.","Mordechai B.",FREE,"Moshe V.","Ari V.","Menachem K."];
export const ANCHOR={date:"2026-11-29",idx:1}; // Sun Nov 29 = 2nd name; Mon Nov 30 = Sonny F.; Tue Dec 1 = Ari S.
export const slug=n=>n.toLowerCase().replace(/[^a-z]/g,"");
export const dayNum=s=>{const [y,m,d]=s.split("-").map(Number);return Math.round(Date.UTC(y,m-1,d)/864e5)};
export const fromNum=n=>new Date(n*864e5).toISOString().slice(0,10);
export const dowOf=s=>(dayNum(s)+4)%7; // 0=Sun
const wi=s=>{const n=dayNum(s),d=(n+4)%7;return ((n-d)/7)*5+d};
export function baseAssignee(s){
  const d=dowOf(s);
  if(d>=5)return null; // Fri = everyone, Sat = Shabbat
  const k=((ANCHOR.idx+wi(s)-wi(ANCHOR.date))%9+9)%9;
  return CYCLE[k];
}
export function kind(s){const d=dowOf(s);return d===5?"everyone":d===6?"shabbat":"single"}
