// Pure rota logic, shared by the app and the notification sender.
export const NAMES=["Avrumi M.","Shloime S.","Sonny F.","Ari S.","Mordechai B.","Mendy S.","Moshe V.","Ari V.","Menachem K."];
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
  return NAMES[k];
}
export function kind(s){const d=dowOf(s);return d===5?"everyone":d===6?"shabbat":"single"}

// Cleaning ratings. Everyone but the cleaner can vote once on a finished clean (good = 1, not good = -1).
// net = good votes minus not-good votes. Change the numbers here, nothing else needs touching.
export const RATING={
  windowHours:24,                       // the rating prompt stays up this long after the clean was marked done
  down:[{net:3,key:"better"},{net:6,key:"bad"},{net:8,key:"verybad"}], // net not-good votes that trigger a message to the cleaner
  up:[{net:3,key:"good"}]               // net good votes that trigger a message to the cleaner
};
// Count the valid votes on one done day. A vote only counts for the same clean (doneAt), never for the cleaner themself.
export function tallyRatings(ratings,doneBy,doneAt){
  let up=0,down=0;const me=doneBy?slug(doneBy):"";
  for(const k of Object.keys(ratings||{})){
    const r=ratings[k];if(!r||k===me||(r.t||0)!==(doneAt||0))continue;
    if(r.v===1)up++;else if(r.v===-1)down++;
  }
  return {up,down,net:up-down};
}
