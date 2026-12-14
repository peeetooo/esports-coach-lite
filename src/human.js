// ===== 人っぽさ：選手ごとの癖・角の曲がり方・視線の向き =====
// 検査用：?nohum=all か ?nohum=path,fov,off,aim,rx,walk,lsn,eager,jp,pre,info で個別に切って勝率への影響を比べる
const HUM={path:1,fov:1,off:1,aim:1,rx:1,walk:1,lsn:1,eager:1,jp:1,pre:1,info:1,sync:1,start:1,slow:1,wait:1,gaze:1,delay:1,regroup:1,plantNow:1,retake:1,swap:1,lookout:1,flank:1,fake:1,err:1,chase:1,drift:1,mood:1,fidget:1,clock:1,read:1,pick:1,group:1,early:1,stackRot:1};
{ const v=new URLSearchParams(location.search).get("nohum"); if(v) for(const k of (v==="all"?Object.keys(HUM):v.split(","))) HUM[k]=0; }
function hashStr(s){ let h=2166136261; for(const ch of String(s)){ h^=ch.charCodeAt(0); h=Math.imul(h,16777619); } return h>>>0; }
const h01=s=>hashStr(s)/4294967296;
// 選手ごとの癖（同じ選手・同じキャラなら同じ）と、その日の調子（シードで少し変わる）
//  aim: 撃ち合いの強さ  rx: 情報を聞いてから動き出すまでの秒  eager: 音やスキルに釣られやすい  hes: 迷いやすさ
function traitOf(p,r){ const b=p.id+"|"+p.ag, f=b+"|"+(r.seed||1);
  const g=typeof gameTrait==="function"?gameTrait(p,r,b,f):null; if (g) return g;
  return { aim:HUM.aim?0.86+0.28*h01(b+"aim"):1, form:HUM.aim?0.94+0.12*h01(f+"form"):1, rx:HUM.rx?0.25+0.6*h01(b+"rx"):0.5, eager:HUM.eager&&h01(b+"eager")<0.3, hes:HUM.rx?h01(f+"hes"):0 }; }
// 角は壁にこすりつけて曲がらず、少し外側にふくらんで曲がる（角の先を見ながら曲がる）。ふくらみ方は選手ごとに少し違う
function humanPath(poly,p){
  if (!HUM.path||!poly||poly.length<3) return poly;
  const base=4+hashStr(p.id+p.ag)%5, out=[poly[0]];
  for(let i=1;i<poly.length-1;i++){
    const v=poly[i], a=poly[i-1], b=poly[i+1];
    if (v.lk||b.lk){ out.push(v); continue; }
    const ax=a.x-v.x, ay=a.y-v.y, La=Math.hypot(ax,ay), bx=b.x-v.x, by=b.y-v.y, Lb=Math.hypot(bx,by);
    if (La<4||Lb<4){ out.push(v); continue; }
    let mx=ax/La+bx/Lb, my=ay/La+by/Lb; const Lm=Math.hypot(mx,my); if(Lm<0.15){ out.push(v); continue; }
    mx/=Lm; my/=Lm; let put=v; const pv=out[out.length-1];
    for(const s of [1,0.5]){ const o=base*s, c={x:v.x-mx*o,y:v.y-my*o}; if(isWalk(c.x,c.y)&&los(pv,c)&&los(c,b)){ put=c; break; } }
    out.push(put);
  }
  out.push(poly[poly.length-1]); return out;
}
// 視線の向き（ラジアン）。自動判定のラウンドは判定中に決めた向き、それ以外は動いている方向か相手側
function faceAngle(p,t,r){
  if (r.auto&&S.mode!=="macro"&&r===S.rounds[S.ri]){ const c=combat(), A=c.face&&c.face[p.id];
    if (A&&A.length){ const f=(t-c.t0f)/0.25, i=Math.max(0,Math.floor(f)), a0=A[Math.min(i,A.length-1)], a1=A[Math.min(i+1,A.length-1)];
      if (a0!=null){ if(a1==null) return a0*Math.PI/180; let d=a1-a0; d=((d+540)%360)-180; return (a0+d*Math.min(1,f-i))*Math.PI/180; } } }
  const q=posRaw(p,t,r);
  for (const dt of [0.5,1]){ const a=posRaw(p,t+dt,r); if(Math.hypot(a.x-q.x,a.y-q.y)>2) return Math.atan2(a.y-q.y,a.x-q.x); }
  const b=posRaw(p,t-0.6,r); if (Math.hypot(b.x-q.x,b.y-q.y)>2) return Math.atan2(q.y-b.y,q.x-b.x);
  if (typeof sideField!=="function") return null;
  // 止まっている時：敵が自分の所へ来る道のうち、今いる場所から見えている一番先（角・入口）を見る
  const key=MAP.id+"|"+p.team+"|"+Math.round(q.x/3)+"|"+Math.round(q.y/3); let g=FA_CACHE[key];
  if (g===undefined){ const ef=sideField(p.team==="atk"?"def":"atk"); g=(typeof visPoint==="function"&&visPoint(q,descendPts(ef,q,240)))||descend(ef,q,45); FA_CACHE[key]=g; }
  return Math.hypot(g.x-q.x,g.y-q.y)>1?Math.atan2(g.y-q.y,g.x-q.x):null;
}
const FA_CACHE={};
// 視界の扇（薄いチーム色）と、リングの外の向きの印
function drawFacing(p,q,t,rad,px){
  const fa=faceAngle(p,t,R()); if(fa==null||!isFinite(fa)) return;
  ctx.fillStyle=hexA(TEAMC[p.team],.17); ctx.beginPath(); ctx.moveTo(q.x,q.y); ctx.arc(q.x,q.y,rad*3.4,fa-0.5,fa+0.5); ctx.closePath(); ctx.fill();
  const R1=rad+Math.max(3,rad*.22)/2+0.5; ctx.fillStyle=TEAMC[p.team]; ctx.strokeStyle="rgba(0,0,0,.55)"; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(q.x+Math.cos(fa)*(R1+5.5),q.y+Math.sin(fa)*(R1+5.5)); ctx.lineTo(q.x+Math.cos(fa+0.38)*R1,q.y+Math.sin(fa+0.38)*R1); ctx.lineTo(q.x+Math.cos(fa-0.38)*R1,q.y+Math.sin(fa-0.38)*R1); ctx.closePath(); ctx.fill(); ctx.stroke();
}

// ===== 突入をそろえる（動画メモ 2-2・2-5）=====
// 先頭の2人は一緒にサイトへ入り、後続は約2秒後に続く。作戦の時刻のままだと1人ずつばらばらに入るので、早く着く人の出発を遅らせて合わせる
function syncEntry(r,ap){
  if (!HUM.sync||!ap||!ap.plant) return;
  const P=ap.plant, atk=r.players.filter(p=>p.team==="atk"), au=r.auto; r.auto=false; S.ver++;
  try{
    const arr=[];
    for(const p of atk){ let ti=null; for(let t=0.5;t<=P.t;t+=0.25){ const q=posRaw(p,t,r); if(Math.hypot(q.x-P.x,q.y-P.y)<140){ ti=t; break; } } if(ti!=null) arr.push({p,t:ti}); }
    if (arr.length<3) return;
    arr.sort((a,b)=>a.t-b.t);
    const lim=[0,0.6,2.5,3.5]; let T=arr[0].t; for(let i=1;i<Math.min(arr.length,4);i++) T=Math.max(T,arr[i].t-lim[i]);
    const d0=Math.min(T-arr[0].t,6,P.t-3-arr[0].t); if (!(d0>=0.4)) return;
    const a0=arr[0].t+d0, gap=[0,0.3,1.8,2.3];
    arr.forEach((e,i)=>{ if(i>3) return; const want=Math.min(Math.max(e.t,a0+gap[i]),P.t-1.5), d=want-e.t; if(d<0.2) return;
      const ks=e.p.keys, k0=ks.filter(k=>!k.rot&&k.t<=e.t).pop(); if(!k0||k0.t<0) return;
      for(const k of ks) if(!k.rot&&k.t>=k0.t&&k.t<P.t) k.t=Math.round(Math.min(k.t+d,P.t-0.25)*4)/4;
      ks.sort((a,b)=>a.t-b.t); for(let j=1;j<ks.length;j++) if(ks[j].t<=ks[j-1].t) ks[j].t=ks[j-1].t+0.25; });
    // 突入に合わせるスキル（フラッシュ・スタン・索敵など）も先頭の遅れの分だけ後ろへ
    for(const u of r.utils) if(u.team==="atk"&&!u.user&&u.t>=arr[0].t-2.5&&u.t<P.t-0.5&&["flash","stun","nearsight","recon","drone","molly","slow","suppress"].includes(u.type)) u.t=Math.round(Math.min(u.t+d0,P.t-0.5)*4)/4;
    hidS(r,"_sync",Math.round(d0*10)/10);
  } finally { r.auto=au; S.ver++; }
}

// ===== 角ごとに止まりながら進む（動画メモ 2-3・2-4）=====
// ラッシュ以外では、次の持ち場まで走り切ってから長く待つのではなく、途中の角で1〜2.5秒止まって先を見てから進む。着く時刻は台本の次の動きに間に合う範囲だけ
function slowAdvance(r,ap){
  if (!HUM.slow||!ap||!ap.plant||ap.rush||/rush/.test(ap.id||"")) return;
  const spd=r.speed||30, P=ap.plant.t, au=r.auto; r.auto=false; S.ver++;
  try{
    for(const p of r.players.filter(p=>p.team==="atk")){ let guard=0;
      // サイトへ入る区間は止めない（突入は一気に入る）。止まるのは、それより前の「持ち場へ進む」区間だけ
      let ti=P; for(let t=0.5;t<=P;t+=0.25){ const q=posRaw(p,t,r); if(Math.hypot(q.x-ap.plant.x,q.y-ap.plant.y)<140){ ti=t; break; } }
      for(let i=1;i<p.keys.length-1&&guard<12;i++){ const k=p.keys[i], nx=p.keys[i+1]; if(k.t<0.5||k.t>=P-8||k.rot||k.v||k.tp||k._sa||nx.tp) continue;
        const from=posRaw(p,k.t,r), poly=pathBetween(from,k); if(poly.some(q=>q.lk)) continue; const L=polyLen(poly); if(L<110) continue;
        if (k.t+L/spd>=ti-0.5||Math.hypot(k.x-ap.plant.x,k.y-ap.plant.y)<140) continue;
        const slack=nx.t-k.t-L/spd; if(slack<3.5) continue;
        const hsh=((Math.round(k.x/24)*31+Math.round(k.y/24)*17+Math.round(k.t))%10)/10, pause=Math.min(slack-1.5,1+hsh*1.5);
        // 途中の角（道の折れ目）で止まる。折れ目が無ければ道のりの半分あたり
        let acc=0,best=null,bd=1e9; for(let j=1;j<poly.length-1;j++){ acc+=Math.hypot(poly[j].x-poly[j-1].x,poly[j].y-poly[j-1].y); if(acc<L*0.3||acc>L*0.75) continue; const dd=Math.abs(acc-L*0.55); if(dd<bd){bd=dd;best=acc;} }
        const d=best??L*0.55, mid=pointAtDist(poly,d); if(!isWalk(mid.x,mid.y)) continue;
        const t2=Math.round((k.t+d/spd+pause)*4)/4; if(t2>=nx.t-0.5) continue;
        const dest={t:t2,x:k.x,y:k.y}; hidS(dest,"_sa",2); k.x=Math.round(mid.x); k.y=Math.round(mid.y); hidS(k,"_sa",1); p.keys.splice(i+1,0,dest); i++; guard++; S.ver++; } }
    hidS(r,"_slow",1);
  } finally { r.auto=au; S.ver++; }
}
