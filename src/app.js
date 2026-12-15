// ===== 状態 =====
const ATK_COLORS=["#ff5a5f","#ff8a5b","#ffb35a","#ff6fa8","#d46cff"];
const DEF_COLORS=["#3ec7c2","#4aa8ff","#6ee7a0","#8fb7ff","#b6f05a"];
let ATK_ZONE=[262,528,393,640];
let ATK_ZONES=null; /* ロビーの形に合わせて足す四角（バリアの手前まで）。ATK_ZONE と合わせた範囲が、攻めが準備中に動ける所 */
function inAtkZone(x,y,m=0){ const f=Z=>x>=Z[0]+m&&x<=Z[2]-m&&y>=Z[1]+m&&y<=Z[3]-m; return f(ATK_ZONE)||!!(ATK_ZONES&&ATK_ZONES.some(f)); }
const STORE="coach-game-sim-v1";
const DEFAULT_LINEUP={atk:["blitz","echo","haze","volt","lock"],def:["blitz","echo","haze","volt","lock"]};
let LU_FORCED=false;
{ const lu=new URLSearchParams(location.search).get("lu"); if(lu){ LU_FORCED=true; const [a,d]=lu.split("|"); if(a) DEFAULT_LINEUP.atk=a.split(","); if(d) DEFAULT_LINEUP.def=d.split(","); } }
// マップごとの既定の顔ぶれ（そのマップで読んだ試合の構成）。無ければ共通の既定。?lu= で指定した時はそれを使う
function lineupFor(id){ const m=typeof MAPS!=="undefined"?MAPS[id||MAP.id]:null; return (!LU_FORCED&&m&&m.lineup)||DEFAULT_LINEUP; }
const sameLu=(a,b)=>a&&b&&a.atk.join()===b.atk.join()&&a.def.join()===b.def.join();
// 顔ぶれを変えていなければ（どこかのマップの既定のままなら）、行き先のマップの既定に合わせる
function lineupCarry(cur,toMap){ if(!cur) return lineupFor(toMap); const isDef=sameLu(cur,DEFAULT_LINEUP)||Object.keys(MAPS).some(k=>MAPS[k].lineup&&sameLu(cur,MAPS[k].lineup)); return isDef?lineupFor(toMap):cur; }
// 攻めが準備中に立てる一番先（バリアの手前）：a から b への道の上で、バリアの中にいる最後の点
function zoneEdge(a,b,back){ const Z=ATK_ZONE, poly=pathBetween(a,b), L=polyLen(poly); let q=null, dq=0;
  for(let d=0; d<=L; d+=4){ const c=pointAtDist(poly,d); if(inAtkZone(c.x,c.y,5)){ q=c; dq=d; } else if(q) break; }
  return q&&back?pointAtDist(poly,Math.max(0,dq-back)):q; } // back＝先に並んだ味方のぶん後ろへ（縦一列）
const S={rounds:[],ri:0,t:0,playing:false,speed:1,sel:null,tool:"move",selUtil:-1,view:"all",
  opt:{paths:false,trail:true,face:true,snap:true,ulabel:false,fight:true,status:true,dim:true},drag:null,draft:null,ver:0,size:17,reveal:new Set(),mode:"sim",mSide:"atk",mPlan:{atk:"a_asplit",def:"d_std"},mScen:"A",mrd:null};
const R=()=>(S.mode==="macro"&&S.mrd)?S.mrd:S.rounds[S.ri];
const K=(t,x,y)=>({t,x,y});
function persist(){ LS(STORE,{rounds:S.rounds,ri:S.ri,match:S.match||null}); } // 保存だけ（判定のやり直しはしない）
function save(){ S.ver++; persist(); }
const T0=(r=R())=>-(r.buy??30);
let CLOCK_K=1; // 時計の縮め方。ゲーム（game.js）は再生を速めるので、残り時間も同じ割合で縮めて見せる
const totalDur=(r=R())=>{ if(r.auto&&S.mode!=="macro"&&r===S.rounds[S.ri]){ const c=combat(); return c.result?Math.max(c.result.t+3,1):r.duration+45; } return r.plant? Math.max(r.duration, r.plant.t+45): r.duration; };
function $(id){return document.getElementById(id);}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtE=s=>{s=Math.round(s*10)/10;const neg=s<0;s=Math.abs(s);return `${neg?"-":""}${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`};
const CUT={key:null,was:false,h:0,until:0}; // ラウンド開始のカットイン（cutin.js）の状態
function toast(m){const e=$("toast");e.textContent=m;e.style.opacity=1;clearTimeout(toast.h);toast.h=setTimeout(()=>e.style.opacity=0,1600);}

// ===== 移動 =====
// キーフレーム = 「その時刻に、その地点へ向かって走り出す」指示
function sim(p,r=R()){
  if (r.auto&&!S._inC&&S.mode!=="macro"&&r===S.rounds[S.ri]) combat(); // 自動判定のラウンドは、判定で決まった動き（AI）も含めて経路にする
  const spd=r.speed||30, ks=effKeys(p,r), base=`${S.ver}|${spd}|${S.opt.snap}|${r.auto?1:0}`, old=p._sks;
  const same=(a,b)=>a.t===b.t&&a.x===b.x&&a.y===b.y&&(a.v||1)===(b.v||1)&&!a.tp===!b.tp;
  let m=0; if (p._k===base&&old){ while(m<ks.length&&m<old.length&&same(ks[m],old[m])) m++; if(m===ks.length&&m===old.length) return p._sim; }
  const segs=m>1?p._sim.slice(0,m-1):[];
  let cur={x:ks[0].x,y:ks[0].y};
  for(let i=Math.max(1,m);i<ks.length;i++){
    // 扉の前で待っている途中に次の行き先が来た時：同じ扉へ進むなら、待った分を引き継ぐ（指示が変わるたびに待ち直して、扉の前で止まり続けないように）
    // dw＝待ちかけの扉 {n,ax,ay,rem(残り秒),t}。小さく動いて戻った後でも、8秒以内に同じ扉へ向かえば続きから
    let dw=null;
    if (segs.length){ const sg=segs[segs.length-1], dd=Math.min(sg.len,(ks[i].t-sg.t0)*sg.v); cur=pointAtDist(sg.poly,dd); dw=sg.dw||null;
      let acc=0; for(let j=1;j<sg.poly.length;j++){ const L=sg.poly[j].lk, sl=segLen(sg.poly[j-1],sg.poly[j]);
        if (L&&L.k==="door"){ if(dd>=acc+sl-DOOR_PASS) dw=null; /* くぐり終えた */ else if(dd>=acc) dw={n:L.n,ax:L.a.x,ay:L.a.y,rem:Math.max(0,(sl-DOOR_PASS-(dd-acc))/sg.v),t:ks[i].t}; break; }
        acc+=sl; if(acc>dd) break; }
      if (dw&&ks[i].t-dw.t>8) dw=null; }
    const k=ks[i], v=spd*(k.v||1); // v: ダッシュなどで速くなる  tp: テレポート（その場へ一瞬で移る）
    let poly=k.tp?[{x:k.x,y:k.y},{x:k.x,y:k.y}]:humanPath(pathBetween(cur,k),p);
    // 扉：待つ時間は歩く速さに関係なく同じ秒数（道のりの長さに直して持たせる）
    if (!k.tp&&poly.some(q=>q.lk&&q.lk.k==="door")){ let first=true; poly=poly.map(q=>{ if(!q.lk||q.lk.k!=="door") return q; const L=q.lk, same=first&&dw&&dw.n===L.n&&dw.ax===L.a.x&&dw.ay===L.a.y; first=false; return {...q,lk:{...L,c:(same?dw.rem:(L.ws||4))*v+DOOR_PASS}}; }); }
    const len=polyLen(poly); segs.push({t0:k.t,poly,len,v,arrive:k.t+len/v,tp:!!k.tp,dw});
  }
  hid(p,"_sim",segs); hid(p,"_sks",ks.map(k=>({t:k.t,x:k.x,y:k.y,v:k.v,tp:k.tp}))); hid(p,"_k",base);
  return segs;
}
function posRaw(p,t,r=R()){
  const ks=p.keys; if(!ks.length) return {x:0,y:0};
  const segs=sim(p,r);
  let sg=null; for(const s of segs){ if(s.t0<=t) sg=s; else break; }
  if(!sg) return {x:ks[0].x,y:ks[0].y};
  return pointAtDist(sg.poly,Math.min(sg.len,(t-sg.t0)*sg.v));
}
function deathOf(p){ if(p.death!=null) return p.death; const r=R(); if(!r.auto) return null; const c=combat(); return c.deaths[p.id]??null; }
// 復活した人：倒れてから起きるまで（revSpan）は倒れた場所に×で描く
const revAt=(p,t)=>{ const r=R(); return r.auto&&p.death==null?revSpan(combat(),p.id,t):null; };
const posAt=(p,t)=>{const v=revAt(p,t); if(v) return posRaw(p,v.d); const d=deathOf(p); return posRaw(p,d!=null?Math.min(t,d):t);};
const isDead=(p,t)=>{ if(revAt(p,t)) return true; const d=deathOf(p); return d!=null&&t>=d;};
function setKey(p,t,x,y){
  t=Math.round(t*2)/2;
  if (p.team==="atk"&&t<0&&!inAtkZone(x,y)){ x=Math.max(ATK_ZONE[0],Math.min(ATK_ZONE[2],x)); y=Math.max(ATK_ZONE[1],Math.min(ATK_ZONE[3],y)); }
  const s=snapWalk(x,y);
  if (t<=p.keys[0].t){ p.keys[0].x=s.x; p.keys[0].y=s.y; }
  else { const i=p.keys.findIndex(k=>Math.abs(k.t-t)<0.01);
    if(i>=0){p.keys[i].x=s.x;p.keys[i].y=s.y;} else {p.keys.push({t,x:s.x,y:s.y}); p.keys.sort((a,b)=>a.t-b.t);} }
  save();
}

// ===== スキルの効果・視界 =====
const uStart=u=>{ if(!(u.mv&&u.sx!=null)) return u.t; if(u._ts==null||u._k!==u.t+","+u.x+","+u.y+","+u.sx+","+u.sy){ Object.defineProperty(u,"_ts",{value:u.t+droneTrack(u).len/droneSpd(u),writable:true,enumerable:false,configurable:true}); Object.defineProperty(u,"_k",{value:u.t+","+u.x+","+u.y+","+u.sx+","+u.sy,writable:true,enumerable:false,configurable:true}); } return u._ts; };
const utilActive=(u,t)=>{ if(u._void) return false; const s0=uStart(u); return t>=s0&&t<=s0+u.dur&&(u._end==null||t<=u._end);};
function blocked(a,b,t,r){
  for(const u of r.utils){ if(!AT[u.type]?.blocks||!utilActive(u,t)) continue;
    if(u.x2!=null){ if(segSeg(a,b,{x:u.x,y:u.y},{x:u.x2,y:u.y2})) return true; }
    else if(segCircle(a,b,u,u.r||24)) return true; }
  return false;
}
const geoSee=(a,b,t,r)=>!a.hide&&!b.hide&&Math.hypot(a.x-b.x,a.y-b.y)<250&&wallLos(a,b)&&!blocked(a,b,t,r);
// 撃ち合い用：中心だけでなく体の幅（左右5px）でも壁に当たらないときだけ「顔を出している」とみなす
function bodyLos(a,b){ const dx=b.x-a.x, dy=b.y-a.y, L=Math.hypot(dx,dy)||1, ox=-dy/L*5, oy=dx/L*5;
  return wallLos(a,b)&&wallLos({x:a.x+ox,y:a.y+oy},{x:b.x+ox,y:b.y+oy})&&wallLos({x:a.x-ox,y:a.y-oy},{x:b.x-ox,y:b.y-oy}); }
const fightSee=(a,b,t,r)=>!a.hide&&!b.hide&&Math.hypot(a.x-b.x,a.y-b.y)<250&&bodyLos(a,b)&&!blocked(a,b,t,r);
// チェンバーのトレードマーク：持ち主が離れすぎる（約50m）か倒れると止まる
function leashOk(u,t,r){ const o=r.players.find(p=>p.id===u.owner); if(!o) return true; if(o.death!=null&&t>=o.death) return false; if(u._end!=null&&t>u._end) return false; const L=skillLeash(u)||AT[u.type]?.leash; if(!L) return true; const q=posRaw(o,t,r); return Math.hypot(q.x-u.x,q.y-u.y)<=L; }
// p が受けている効果（敵味方のスキルから）
function statusOf(p,t,pos,r){
  const st=new Set();
  for(const u of r.utils){
    const d=AT[u.type]; if(!d||!d.eff||!utilActive(u,t)) continue;
    if (d.self){ if(u.owner===p.id) st.add(d.eff); continue; }
    if (d.ally ? u.team!==p.team : u.team===p.team) continue;
    const dist=u.x2!=null?distSeg(pos,u):Math.hypot(pos.x-u.x,pos.y-u.y);
    const R0=u.x2!=null?(u.type==="trapline"?7:16):(u.r||d.r||20);
    if (dist>R0 && R0<900) continue;
    if (d.eff==="flashed"){ if(t-u.t>1.5) continue; if(u.x2==null&&!wallLos(u,pos)) continue; }
    if (d.needLos && !objSees(u,pos)) continue;
    if (u.type==="recon"&&u.x2==null&&WALL_ON&&skillSpec(u).k==="throw"&&dist>8&&!wallLos(u,pos)) continue;
    if (d.eff==="burning"&&u.x2==null&&WALL_ON&&dist>6&&!wallLos(u,pos)) continue; // 壁の向こうにはダメージが届かない // リコンボルト・ホーントは矢・目から見通せる敵だけ映す（公式の説明）
    if ((u.type==="recon")&&t-u.t>Math.min(u.dur,3)) continue;
    if ((d.leash||skillLeash(u))&&!leashOk(u,t,r)) continue;
    st.add(d.eff); if (d.also) st.add(d.also);
  }
  return st;
}
const canSee=(st)=>!st.has("flashed")&&!st.has("nearsight");
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

// ===== マクロからラウンドを組み立てる =====
const FALLBACK={recon:["recon","drone","cam"],drone:["drone","recon"],trap:["trap","slowtrap","trapline","cam","turret"],trapline:["trapline","trap","slowtrap"],cam:["cam","turret","trap","slowtrap"],turret:["turret","cam","trap","slowtrap"],
  stun:["stun","slow","nearsight"],suppress:["suppress","flash","stun"],slow:["slow","stun"],flash:["flash","nearsight"],smoke:["smoke"],molly:["molly"],wall:["wall"]};
function mkPlayer(team,i,ag){ const a=agentDef(ag); return {id:(team==="atk"?"a":"d")+i,team,ag,name:a?a.n:(team==="atk"?"ATK":"DEF")+(i+1),role:a?a.role:"",color:(team==="atk"?ATK_COLORS:DEF_COLORS)[i],keys:[],death:null}; }
function assign(players,slots){
  const res=new Array(slots.length), used=new Set();
  slots.forEach((sl,i)=>{ if(sl.role==="flex") return; const p=players.find(p=>!used.has(p)&&ROLE_KEYS[p.role]===sl.role); if(p){res[i]=p;used.add(p);} });
  slots.forEach((sl,i)=>{ if(res[i]) return; const p=players.find(p=>!used.has(p)); res[i]=p; used.add(p); });
  return res;
}
function addUtil(r,p,u){
  const ag=agentDef(p.ag); if(!ag) return;
  let ab=null;
  if (u.k){ const a=ag.ab.find(a=>a.k===u.k); if(a&&(FALLBACK[u.type]||[u.type]).includes(a.type)) ab=a; } // ウルトなどキーで指定（型が合うときだけ）
  if(!ab) for(const ty of (FALLBACK[u.type]||[u.type])){ ab=ag.ab.find(a=>a.type===ty&&a.k!=="X"); if(ab) break; } // ウルトは k:"X" で指定した時だけ
  if(!ab) return;
  const line=ab.shape==="line"||AT[ab.type]?.line;
  let x=u.x,y=u.y,x2=u.x2,y2=u.y2;
  if(line&&x2==null){ if(ab.type==="trapline"){ x2=x; y2=y; } else { const q=posRaw(p,u.setAt!=null?u.setAt:u.t,r); x2=x; y2=y; x=q.x; y=q.y; } }
  if(!line&&x2!=null){ x=x2; y=y2; }
  const o={type:ab.type,n:ab.n,r:ab.r,dur:ab.dur,t:u.t,team:p.team,owner:p.id,ab:ab.k,x,y,...(u.rt?{rt:1}:{}),...(u.keep?{keep:1}:{}),...(u.setAt!=null&&line?{setAt:u.setAt}:{}),...(u.ofs&&line?{ofs:u.ofs}:{})};
  if (u.any||(u.type==="cam"||u.type==="turret")&&["trap","slowtrap","trapline"].includes(ab.type)) o.fbk=1; // カメラ・タレットの指定を、持っていないキャラが感知トラップで代用した（場所は入口の決まりに従う）
  if (ab.type==="drone"||ab.mv){ const q=posRaw(p,u.t,r); o.mv=1; o.sx=Math.round(q.x); o.sy=Math.round(q.y); }
  if(line){o.x2=x2;o.y2=y2;}
  r.utils.push(o);
}
// リテイクのスモークを置く場所（攻めが入ってきた入口。守りが入っていく道にかかる所は除く）。1か所につき1つ
function retakeSm(site){ try{ return (retakeSpots()[site]||[]).filter(o=>!o.own); }catch(e){ return RETAKE_SMOKE[site]||[]; } }
function nearestStage(post,site){ let best=RETAKE_STAGE[site][0],bl=1e9; for(const st of RETAKE_STAGE[site]){const l=polyLen(pathBetween(post,st)); if(l<bl){bl=l;best=st;}} return best; }
function buildRound(ap,dp,lineup,buy,name){
  const r={map:MAP.id,name:name||`${ap.name} × ${dp.name}`,duration:100,buy,speed:30,auto:true,seed:1,plan:{atk:ap.id,def:dp.id},plant:{...ap.plant},utils:[],notes:[],phases:[],players:[]};
  r.players=[...lineup.atk.map((k,i)=>mkPlayer("atk",i,k)),...lineup.def.map((k,i)=>mkPlayer("def",i,k))];
  const atk=r.players.filter(p=>p.team==="atk"), def=r.players.filter(p=>p.team==="def");
  const aMap=assign(atk,ap.slots), dMap=assign(def,dp.slots);
  const SP=SPAWN_ATK;
  ap.slots.forEach((sl,i)=>{ const p=aMap[i]; p.keys=[K(-buy,...SP[i])]; sl.k.forEach(([t,x,y])=>p.keys.push(K(t,x,y))); if(sl.lurk) p.lurk=sl.lurk; });
  ap.slots.forEach((sl,i)=>sl.u.forEach(u=>addUtil(r,aMap[i],u)));
  // そのキャラがいる時だけ使う定型（動画：CGZのヴァイパーは毎ラウンド、購入時間にAロビー下からB右奥へ壁を張る）。立つ場所へ寄ってから、作戦の最初の位置に間に合う時だけ
  // setAt＝置く時刻（準備中）、t＝出す時刻。スプリットの動画：ヴァイパーは準備中にAロビーで壁を置き、置いたら味方のほうへ戻る
  for (const p of atk) for (const u of ((ap.agentU||{})[p.ag]||[])){ const tc=u.setAt!=null?u.setAt:u.t;
    if (u.from){ const F={x:u.from[0],y:u.from[1]}, sp=p.keys[0], dep=Math.floor((tc-polyLen(pathBetween(sp,F))/r.speed-0.5)*4)/4; if(dep<-buy+0.5||p.keys.some(k=>k.t>dep&&k.t<=tc)) continue;
      p.keys.splice(1,0,K(dep,F.x,F.y));
      if (u.setAt!=null) hid(p,"_ret",{F,t:tc+1}); } // 置いたら、向かう先のバリアの手前へ戻る（proMoves で並び順を決める）
    addUtil(r,p,{...u}); }
  // 設置後にボムへ撃つ遅延スキル（モロトフ・スタン・スロウ）は「解除を止める用」。自動判定では時刻で撃たず、解除の音がしたら撃つ
  for (const u of r.utils) if (u.team==="atk"&&["molly","stun","slow"].includes(u.type)&&u.t>=ap.plant.t-1&&Math.hypot(utilAnchor(u).x-ap.plant.x,utilAnchor(u).y-ap.plant.y)<80) u.pp=1;
  const site=ap.site, E=ap.exec+3, P=ap.plant.t; let into=0;
  dp.slots.forEach((sl,i)=>{
    const p=dMap[i], post=DEF_POST[sl.post], ks=[K(-buy,...SPAWN_DEF[i]),K(-buy+1,post.x,post.y)];
    (sl.early||[]).forEach(([t,x,y])=>ks.push(K(t,x,y)));
    const RK=(t,x,y)=>({t,x,y,rot:1}); // 「攻めの狙いを知っている」前提の動き。自動判定では使わず、選手が情報を見て決める
    if (ap.fake && ap.fake.site!==site && (MAPD.custom?(sl.area==="G"||sl.area==="B"):sl.area==="M")){ const st=RETAKE_STAGE[ap.fake.site][0]; ks.push(RK(ap.fake.t+3,(post.x+st.x)/2,(post.y+st.y)/2)); ks.push(RK(ap.fake.t+12,post.x,post.y)); }
    let rot=false;
    if (sl.area!==site){ rot=true; const st=nearestStage(post,site); ks.push(RK(E+((sl.area==="G"||sl.area==="B"||sl.area==="M")?0:2),st.x,st.y));
      const tg=RETAKE_INTO[site][into++%5]; ks.push(RK(Math.max(P+8,E+6),tg.x,tg.y)); }
    ks.push(RK(P+26+i,ap.plant.x+(i-2)*6,ap.plant.y+((i%2)?6:-6))); // 時間が迫ったら解除に向かう
    p.area=sl.area;
    const seen=new Map(); ks.forEach(k=>seen.set(k.t,k)); p.keys=[...seen.values()].sort((a,b)=>a.t-b.t);
    p._rot=rot;
  });
  dp.slots.forEach((sl,i)=>{ const p=dMap[i]; sl.u.forEach(u=>addUtil(r,p,u));
    if (p._rot){ const s=SITE_POS[site], into0=RETAKE_INTO[site][0];
      { const sm=retakeSm(site); r._rs=(r._rs||0); const q=sm[r._rs]; if(q){ if(agentDef(p.ag)?.ab.some(a=>a.type==="smoke")) r._rs++; addUtil(r,p,{t:P+7,type:"smoke",x:q.x,y:q.y,rt:1}); } } addUtil(r,p,{t:P+8,type:"recon",x:s.x,y:s.y,rt:1}); addUtil(r,p,{t:P+8.5,type:"flash",x:s.x,y:s.y,rt:1}); }
    delete p._rot; });
  // 守りの定型（そのキャラが、決まった持ち場の近くにいる時だけ）。スプリットの動画：守りのヴァイパーは中央を横に切る壁
  for (const p of def) for (const u of ((dp.agentU||{})[p.ag]||[])){ const post=p.keys.filter(k=>k.t<0).pop(); if(!post||u.near&&Math.hypot(post.x-u.near[0],post.y-u.near[1])>u.near[2]) continue;
    let x=u.x,y=u.y; if(u.alt&&Math.hypot(u.alt[0]-post.x,u.alt[1]-post.y)>Math.hypot(x-post.x,y-post.y)){ x=u.alt[0]; y=u.alt[1]; }
    addUtil(r,p,{...u,x,y}); }
  proMoves(r,ap,dp,buy);
  spreadKeys(r);
  syncEntry(r,ap);
  slowAdvance(r,ap);
  addBasics(r,ap,dp,buy);
  placeSentinelTraps(r,ap);
  sentinelKit(r);
  // 1人が同じスキルを重ねすぎないよう、同時刻の重複を間引く
  delete r._rs;
  const seenU=new Set(); r.utils=r.utils.filter(u=>{const k=u.owner+u.ab+Math.round(u.t*2); if(seenU.has(k)) return false; seenU.add(k); return true;});
  deliverPlan(r); secondWire(r);
  enforceCharges(r);
  r.phases=[{t:-buy,name:"準備：守りのセットアップ"},{t:0,name:"序盤：スペース確保・情報"},{t:Math.max(4,ap.exec-2),name:"中盤：エグゼキュート"},{t:P,name:"終盤：設置後・リテイク"}];
  r.notes=[{t:-buy,text:`守り：${dp.name}。${dp.desc}`},...ap.notes.map(([t,text])=>({t,text})),{t:E,text:"守りは確かな根拠（複数人の侵入・スキル）を見てからローテ開始"},{t:P+8,text:"守りは3人以上そろえてから同時にリテイク"}];
  return r;
}
// ===== プロの基本の動き（全マップ共通）=====
// 出典：本人提供の動画（VCJ CGZ対FENNEL ヘイヴン）のミニマップを2秒ごとに追った読み取り。秒数・間隔はヘイヴンの値で、他マップは通路の長さ（経路探索）に合わせて効く形にしている
const TRAP_NOTE="センチネルの置き物（アラームボット・トラップワイヤー・トレードマークなど）：守りは担当サイトのメインとリンクの入口、攻めは設置後にリンク側の入口。入口の位置は各マップの解説記事の置き場所に合わせ、地図上の一番狭い所に置く（記事のないマップや正確な位置は組み立て）。";
const MOVE_NOTE="基本の動き（全作戦共通）：準備中は向かう方向に寄る、縦一列で進む（デュエリスト先頭）、入口の手前で止まりスモーク後は約3秒で全員入る、守りは最初の撃ち合いの後に1段下がる・中央のデュエリストはリンクを行き来する・寄る時は別の入口から挟む。本人提供の動画（VCJ CGZ対FENNEL ヘイヴン）のミニマップから。他マップへの当てはめは組み立て。";
const MOVE_NOTE2="2本目の動画（VCT LEV対G2 スプリット、本人提供）から：突入を止められて組み直した後は逆のサイトへ回ることがある、設置後に遠くの見張りを1人残す、速攻は入口にデュエリストの壁を出して一気に入る。他マップへの当てはめは組み立て。";
const COL_ORDER={duelist:0,controller:1,initiator:2,sentinel:3};
function proMoves(r,ap,dp,buy){
  const atk=r.players.filter(p=>p.team==="atk"), def=r.players.filter(p=>p.team==="def"), E=ap.exec, PLt=ap.plant;
  const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), Z=ATK_ZONE;
  // 1) 準備中はバリアの中で、向かう方向の端に寄って待つ（R1・R2・R5・R6）
  const EDGE_Q=[], QGAP=22;
  for (const p of atk){ const k1=p.keys.find(k=>k.t>=0), k0=p._ret?p._ret.F:p.keys[0], ret=p._ret; if(ret) delete p._ret; if(!k1||!ret&&p.keys.some(k=>k.t>k0.t&&k.t<0)) continue;
    let q=zoneEdge(k0,k1);
    if (q&&MAPD.wide){ let n=0; while(n<7&&EDGE_Q.some(o=>D(o,q)<QGAP-1)){ const q2=zoneEdge(k0,k1,(++n)*QGAP); if(!q2||D(q2,k0)<6) break; q=q2; } EDGE_Q.push(q); } // バリアの前に重ならず縦に並ぶ（先に並んだ人から約22px後ろ）
    if (ret){ if(q&&D(q,k0)>12){ const qq=snapWalk(q.x,q.y), i=p.keys.findIndex(k=>k.t>=0); p.keys.splice(i,0,{t:ret.t,x:Math.round(qq.x),y:Math.round(qq.y)}); } continue; }
    if (q&&D(q,k0)>8){ const qq=snapWalk(q.x,q.y); p.keys.splice(1,0,{t:-buy+4,x:Math.round(qq.x),y:Math.round(qq.y)}); } }
  // 2) 同じ通路へ向かう人は縦一列で出る：デュエリスト→コントローラー→イニシエーター→センチネル、間隔は約0.7秒（約20px、R5・R6）
  const first=atk.map(p=>({p,k:p.keys.find(k=>k.t>=0&&k.t<=2),s:p.keys.filter(k=>k.t<0).pop()})).filter(o=>o.k&&o.s);
  const used=new Set();
  for (const o of first){ if(used.has(o)) continue; const grp=first.filter(x=>!used.has(x)&&(D(x.k,o.k)<70||D(x.s,o.s)<30)); grp.forEach(x=>used.add(x)); if(grp.length<2) continue;
    grp.sort((a,b)=>(COL_ORDER[ROLE_KEYS[a.p.role]]??2)-(COL_ORDER[ROLE_KEYS[b.p.role]]??2));
    grp.forEach((x,i)=>{ const nt=Math.round((x.k.t+i*0.7)*4)/4, nx=x.p.keys.find(k=>k.t>x.k.t); if(!nx||nx.t>nt+1) x.k.t=nt; }); }
  // 2b) 開始の合図と同時には走り出さない：先にスキルを出し、1〜3秒してから先頭が出る（動画 R5・R6）
  if (typeof HUM!=="undefined"&&HUM.start) for (const p of atk){ const k=p.keys.find(k=>k.t>=0&&k.t<=4.5), nx=k&&p.keys.find(q=>q.t>k.t); if(!k) continue; const d=1.5+((+p.id.slice(1))%3)*0.25; if(!nx||nx.t>k.t+d+1.5) k.t=Math.round((k.t+d)*4)/4; }
  // 3) 入口の手前で止まってから、スモークの後は約3秒で全員サイトへ（R6・R11・R12）。センチネルは3〜5秒遅れてよい（R6・R12）
  if (PLt&&!ap.react){ const ent=[];
    for (const p of atk){ const k=p.keys.find(k=>k.t>=E-2&&k.t<=E+12&&D(k,PLt)<95); if(k) ent.push({p,k}); }
    if (ent.length>=3){ const t0=Math.min(...ent.map(e=>e.k.t));
      ent.sort((a,b)=>a.k.t-b.k.t).forEach((e,i)=>{ const sen=ROLE_KEYS[e.p.role]==="sentinel";
        const lim=sen?t0+5:t0+Math.min(3,i*0.75); if(e.k.t<=lim) return;
        const prev=e.p.keys.filter(k=>k.t<e.k.t).pop(); const nt=Math.round(Math.max(lim,(prev?prev.t:0)+0.5)*4)/4; if(nt<e.k.t) e.k.t=nt; }); } }
  // 4) 守り：中央の担当のデュエリスト1人はリンクを行き来して情報を拾う（R2 のジェット）。台本に早い動きがない時だけ
  const mid=new Set(MAPD.custom?["B","G"]:["M"]);
  const ro=def.find(p=>ROLE_KEYS[p.role]==="duelist"&&mid.has(p.area)&&!p.keys.some(k=>k.t>=0&&k.t<35&&!k.rot));
  if (ro){ const post=ro.keys.filter(k=>k.t<0).pop(); const others=Object.keys(SITE_POS).filter(s=>RETAKE_STAGE[s]);
    const way=s=>{ const poly=pathBetween(post,RETAKE_STAGE[s][0]), L=polyLen(poly), q=pointAtDist(poly,Math.min(90,L*0.45)); return {x:Math.round(q.x),y:Math.round(q.y)}; };
    if (post&&others.length>=2){ const a=way(others[0]), b=way(others[others.length-1]);
      ro.keys.push({t:5,...a},{t:14,x:post.x,y:post.y},{t:22,...b},{t:31,x:post.x,y:post.y}); ro.keys.sort((x,y)=>x.t-y.t); } }
}
// ===== ロール別の基本行動（全プラン共通で足す）=====
// 出典の要旨：センチネルは守りでサイトの入口にトラップ、攻めでは裏取り（フランク）警戒にアラーム系を置き、設置後はボム周りを固める。
// イニシエーターは守りでも序盤に索敵スキルで攻めの位置を取り、攻めではエグゼキュート前にサイトをクリアする。
// （Dignitas「Role Breakdown: Sentinel」、Sportskeeda「Tips for Sentinel / Initiator players」、Dignitas「Guide to all Initiators」）
const BASIC_SRC=[{l:"Dignitas センチネル解説",u:"https://dignitas.gg/articles/role-breakdown-an-in-depth-overview-of-sentinel-in-valorant"},{l:"Sportskeeda センチネルのコツ",u:"https://sportskeeda.com/valorant/10-tips-tricks-sentinel-players-valorant-episode-3"},{l:"Sportskeeda イニシエーターのコツ",u:"https://sportskeeda.com/valorant/10-tips-tricks-initiator-players-valorant-episode-3"},{l:"Dignitas イニシエーター解説",u:"https://dignitas.gg/articles/an-in-depth-guide-to-all-initiators-in-valorant"}];
const TRAPS=["trap","trapline","cam","turret","slowtrap"], RECONS=["recon","drone"];
// 基本行動のスキルは、使う本人の場所から射程内に収める（届かない場所を狙わない）
function fitRange(u,at){ if(u.x2!=null) return; const sp=skillSpec(u); if(!["place","throw","remote"].includes(sp.k)) return; const R=(sp.rng||6)*PX_M-4, L=Math.hypot(u.x-at.x,u.y-at.y); if(L<=R) return;
  for(let f=R/L;f>0.1;f-=0.08){ const c={x:at.x+(u.x-at.x)*f,y:at.y+(u.y-at.y)*f}; if(isWalk(c.x,c.y)){ u.x=Math.round(c.x); u.y=Math.round(c.y); return; } } }
const FLANK_VIDEO={haven:[[176,505],[278,462],[417,508]]}; // 動画（VCJ CGZ対FL）で攻めのキルジョイが設置物を置いた場所：Cロビー右・ミッド左・Aロビー下
function addBasics(r,ap,dp,buy){
  const hasAb=(p,tys)=>{const a=agentDef(p.ag); return a&&a.ab.some(b=>tys.includes(b.type));};
  const own=(p,tys,t0,t1)=>r.utils.some(u=>u.owner===p.id&&tys.includes(u.type)&&u.t>=t0&&u.t<=t1);
  const along=(from,to,d)=>{const poly=pathBetween(from,to); const L=polyLen(poly); return pointAtDist(poly,Math.min(d,L*0.8));};
  const atkC={x:SPAWN_ATK.reduce((s,q)=>s+q[0],0)/SPAWN_ATK.length,y:SPAWN_ATK.reduce((s,q)=>s+q[1],0)/SPAWN_ATK.length};
  const site=ap.site, E=ap.exec, P=ap.plant.t, sites=Object.keys(SITE_POS);
  const R2=v=>({x:Math.round(v.x),y:Math.round(v.y)});
  // 設置物は自分のそばにしか置けないので、その場所に着いた時刻を探す
  const arriveAt=(p,pt,t0,t1,rad)=>{ for(let t=t0;t<=t1;t+=0.5){ const q=posRaw(p,t,r); if(Math.hypot(q.x-pt.x,q.y-pt.y)<=rad) return t; } return null; };
  for (const p of r.players){
    const role=p.role||"";
    if (p.team==="def"){
      const post=p.keys[1]||p.keys[0];
      // センチネル：準備時間中に担当の入口へトラップ
      if (/センチネル/.test(role)&&hasAb(p,TRAPS)&&!own(p,TRAPS,-buy,0)){ const ta=arriveAt(p,post,-buy,-2,20); if(ta!=null){ const q=along(post,atkC,40); const n0=r.utils.length; addUtil(r,p,{t:ta+1,type:"trap",...R2(q)}); if(r.utils.length>n0) r.utils[r.utils.length-1].bs=1; } }
      // 感知系を2種類持つセンチネル（ヴァイス：シアー＋レイザーヴァイン）は、もう1種類も準備中に入口へ置く
      if (/センチネル/.test(role)){ const a0=agentDef(p.ag); for (const b0 of (a0?a0.ab:[])){ if(!["trap","slowtrap","trapline"].includes(b0.type)||r.utils.some(u=>u.owner===p.id&&u.n===b0.n&&u.t<0)) continue;
        const ta=arriveAt(p,post,-buy,-2,20); if(ta==null) continue; const q=along(post,atkC,40), n0=r.utils.length; addUtil(r,p,{t:ta+1.5,type:b0.type,...R2(q)});
        if (r.utils.length>n0){ const nu=r.utils[r.utils.length-1]; if(nu.n===b0.n) nu.bs=1; else r.utils.pop(); } } }
      // チェンバー等：守る位置の少し後ろにテレポートの起点（ランデヴー）を置き、撃った後に下がれるようにする
      if (hasAb(p,["anchor"])&&!own(p,["anchor"],-buy,0)){ const defC={x:SPAWN_DEF.reduce((s,q)=>s+q[0],0)/SPAWN_DEF.length,y:SPAWN_DEF.reduce((s,q)=>s+q[1],0)/SPAWN_DEF.length}; const q=along(post,defC,45); const ta=arriveAt(p,post,-buy,-1,20); if(ta!=null) addUtil(r,p,{t:ta+2,type:"anchor",...R2(q)}); }
      // イニシエーター：序盤に担当方向へ索敵して攻めの位置を取る
      if (/イニシエーター/.test(role)&&hasAb(p,RECONS)&&!own(p,RECONS,0,30)){ const tR=12+(+p.id.slice(1))*1.5, at=posRaw(p,tR,r), q=along(at,atkC,110); const n0=r.utils.length; addUtil(r,p,{t:tR,type:"recon",...R2(q)}); if(r.utils.length>n0) fitRange(r.utils[r.utils.length-1],at); } // その時刻に本人がいる場所から、攻めが来る道の先へ（射程内）
    } else {
      // センチネル：エグゼキュート前に裏（他サイトからのローテ経路）へアラーム
      if (/センチネル/.test(role)&&hasAb(p,TRAPS)&&!own(p,TRAPS,0,E)){
        // プロの試合（CGZのキルジョイ）：設置物は敵サイトの中ではなく、味方の集合場所の後ろや横（ロビーの中央側の出口）へ、序盤に通りがかりに置く
        let fv=null; for(const [x,y] of (FLANK_VIDEO[MAP.id]||[])){ const ta=arriveAt(p,{x,y},1,Math.max(8,E-10),45); if(ta!=null&&(!fv||ta<fv.t)) fv={t:ta,x,y}; }
        const fty=hasAb(p,["turret"])?"turret":"trap"; // キルジョイは裏の見張りにタレットを置き、アラームボットは設置後のサイトに取っておく
        if (fv){ const n0=r.utils.length; addUtil(r,p,{t:fv.t+0.5,type:fty,x:fv.x,y:fv.y}); if(r.utils.length>n0){ r.utils[r.utils.length-1].bs=1; fitRange(r.utils[r.utils.length-1],posRaw(p,fv.t+0.5,r)); } }
        const t=Math.max(6,E-14), at=posRaw(p,t,r);
        const other=sites.filter(s=>s!==site).sort((a,b)=>polyLen(pathBetween(SITE_POS[site],SITE_POS[a]))-polyLen(pathBetween(SITE_POS[site],SITE_POS[b])))[0];
        if (other&&!fv){ const q=along(at,SITE_POS[other],25); const n0=r.utils.length; addUtil(r,p,{t,type:fty,...R2(q)}); if(r.utils.length>n0){ r.utils[r.utils.length-1].bs=1; fitRange(r.utils[r.utils.length-1],at); } }
      }
      // チェンバー等：エグゼキュート前、待機位置の少し後ろにテレポートの起点を置き、撃ち合った後に下がれるようにする
      if (hasAb(p,["anchor"])&&!own(p,["anchor"],0,P)){ const t=Math.max(4,E-8), at=posRaw(p,t,r), q=along(at,atkC,30); addUtil(r,p,{t,type:"anchor",...R2(q)}); }
      // センチネル：設置後はボム周りを固める
      if (/センチネル/.test(role)&&hasAb(p,TRAPS)&&!own(p,TRAPS,P,P+20)){ const ta=arriveAt(p,ap.plant,P,P+20,90); if(ta!=null){ const at=posRaw(p,ta,r), st=RETAKE_STAGE[site]?.[0]||SITE_POS[site], q=along(at,st,25); const n0=r.utils.length; addUtil(r,p,{t:ta+0.5,type:"trap",...R2(q)}); if(r.utils.length>n0) r.utils[r.utils.length-1].bs=1; } }
      // タレット・カメラ：まだ置いていなければ、設置後に自分のそばへ（守りが戻ってくる道のほうを向ける）
      if (/センチネル/.test(role)) for (const ty of ["turret","cam"]){ if(!hasAb(p,[ty])||own(p,[ty],0,P+30)) continue; const ta=arriveAt(p,ap.plant,P,P+20,90); if(ta==null) continue;
        const at=posRaw(p,ta,r), st=RETAKE_STAGE[site]?.[0]||SITE_POS[site], q2=along(at,st,12), n1=r.utils.length; addUtil(r,p,{t:ta+2.5,type:ty,...R2(q2)});
        if (r.utils.length>n1){ const nu=r.utils[r.utils.length-1]; if(nu.type===ty) nu.bs=1; else r.utils.pop(); } }
      // イニシエーター：エグゼキュート直前にサイトをクリア
      if (/イニシエーター/.test(role)&&hasAb(p,RECONS)&&!own(p,RECONS,E-10,E+3)){ const s0=SITE_POS[site]; addUtil(r,p,{t:Math.max(1,E-3),type:"recon",x:s0.x,y:s0.y}); }
    }
  }
}
// ===== 所持数を守る =====
// 置き物（トラップ・カメラ・タレット・テレポートの起点など）は同時に所持数まで。新しく置いたら古いものは回収したことにする。
// ウルトは1ラウンド1回。
const PERSIST=new Set(["trap","slowtrap","cam","turret","anchor","trapline","teleport","decoy"]);
const MAX_OBJ={"感知センサー":2};
// 回収してから置き直せるまでの秒数（公式Wiki・パッチノートの値。載っていないものは20秒の推定）
const RECALL_CD={"監視カメラ":15};
// 1ラウンドの使用回数（所持数）。[回数, 回復秒数(0=回復なし)]。出典: Valorant Wiki「Abilities」の所持数表。
// グループ名つきは共有（アストラの星、レイナのソウルオーブ）。表にないキャラ（テホ・ウェイレイ・ヴィトー・ミックス・ハッシュ）はC/Q 2回・E 1回(40秒回復)の推定。
const CHARGES={
 "ミニスモーク":[2],"閃光弾":[2],"ダッシュ":[1],
 "偵察ドローン":[1],"フラッシュビット":[2],"ソナー":[1,50],
 "スロウジェル":[1],"焼夷グレネード":[1],"スモーク":[3],
 "感知センサー":[2],"焼夷地雷":[2],"監視カメラ":[1,45],
 "火炎グレネード":[1],"スタンボルト":[2],"フラッシュ":[2]
};
const KNOWN_AG=new Set(Object.keys(AGENTS));
function chargeOf(p,u){
  if (CHARGES[u.n]) return CHARGES[u.n];
  if (KNOWN_AG.has(p.ag)) return null; // 表にない＝強化や武器など、回数で数えないもの
  return u.ab==="E"?[1,40]:u.ab==="X"?null:[2];
}
function enforceCharges(r){
  const by={}; r.utils.sort((a,b)=>a.t-b.t);
  const out=[]; const ult={}, rm=new Set();
  for (const u of r.utils){
    if (u.ab==="X"){ const k=u.owner; if(ult[k]) continue; ult[k]=1; }
    if (PERSIST.has(u.type)){ const k=u.owner+"|"+u.ab, live=(by[k]=(by[k]||[]).filter(o=>o.t+o.dur>u.t&&!rm.has(o))), max=MAX_OBJ[u.n]||1;
      // 置き直し：回収してから次を置けるまで待ち時間がある（準備時間中は待ちなし）。足りなければ置き直さない。基本行動で足した物より作戦で決めた物を優先
      if (live.length>=max&&u.t>=0&&u.type!=="trapline"&&!u.user){ const o=live[0], cd=RECALL_CD[u.n]??20;
        if (u.t-Math.max(o.t,0)<cd+1){ if(o.bs&&!u.bs){ rm.add(o); live.shift(); } else continue; }
        else { live.shift(); o.dur=Math.max(0.5,u.t-cd-o.t); } }
      while (live.length>=max){ const o=live.shift(); o.dur=Math.max(0.5,u.t-o.t); }
      live.push(u); }
    out.push(u);
  }
  if (rm.size){ for(let i=out.length-1;i>=0;i--) if(rm.has(out[i])) out.splice(i,1); }
  // 使用回数：所持数を超えた使用は消す（回復するスキルは回復時間ごとに1回戻る）
  const pool={}, final=[];
  for (const u of out){
    const p=r.players.find(q=>q.id===u.owner); const c=p&&chargeOf(p,u);
    if (!c||PERSIST.has(u.type)&&!c[2]&&u.type!=="trapline"&&u.type!=="teleport"){ final.push(u); continue; }
    const k=u.owner+"|"+(c[2]||u.n), st=pool[k]||(pool[k]={left:c[0],regen:[]});
    if (c[1]) st.regen=st.regen.filter(tr=>{ if(tr<=u.t){ st.left=Math.min(c[0],st.left+1); return false; } return true; });
    if (st.left<=0) continue;
    st.left--; if (c[1]) st.regen.push(u.t+c[1]);
    final.push(u);
  }
  r.utils=final;
}
function lineupOf(r){ const g=team=>r.players.filter(p=>p.team===team).map(p=>p.ag); return {atk:g("atk"),def:g("def")}; }
function blankRound(name,lineup=lineupFor()){
  const r={map:MAP.id,name,duration:100,buy:30,speed:30,auto:true,seed:1,plant:null,utils:[],notes:[],phases:[{t:-30,name:"準備"},{t:0,name:"序盤"},{t:40,name:"中盤"},{t:70,name:"終盤"}],players:[]};
  r.players=[...lineup.atk.map((k,i)=>mkPlayer("atk",i,k)),...lineup.def.map((k,i)=>mkPlayer("def",i,k))];
  r.players.forEach((p,i)=>{const j=i%5; p.keys=[p.team==="atk"?K(-30,...SPAWN_ATK[j]):K(-30,...SPAWN_DEF[j])];});
  return r;
}
function load(){
  const d=LS(STORE); if(d&&d.rounds&&d.rounds.length){S.rounds=d.rounds;S.rounds.forEach(r=>{try{deliverPlan(r); enforceCharges(r);}catch(e){}});S.ri=Math.min(d.ri||0,d.rounds.length-1);S.match=d.match||null;return;}
  useMap("arcade");
  const P=id=>ATTACK_PLANS.find(p=>p.id===id), Q=id=>DEF_PLANS.find(p=>p.id===id);
  S.rounds=[buildRound(ATTACK_PLANS[0],DEF_PLANS[0],lineupFor(),30)]; S.ri=0;
}

// ===== 描画 =====
const cv=$("map"), ctx=cv.getContext("2d"), tl=$("tl"), tctx=tl.getContext("2d");
uprightCtx(ctx);
let view={s:1,ox:0,oy:0}; const baseView={s:1,ox:0,oy:0}; const cam={x:345,y:345,span:691,w:1,h:1,snap:true,last:0};
function resize(){
  const dpr=window.devicePixelRatio||1;
  for (const c of [cv,tl]){const b=c.getBoundingClientRect();c.width=b.width*dpr;c.height=b.height*dpr;}
  const b=cv.getBoundingClientRect(), pad=10;
  view.s=Math.min((b.width-pad*2)/MAP.w,(b.height-pad*2)/MAP.h); view.ox=(b.width-MAP.w*view.s)/2; view.oy=(b.height-MAP.h*view.s)/2; Object.assign(baseView,view); cam.w=b.width; cam.h=b.height; cam.snap=true;
  draw();
}
// 指でのピンチ・パン用の追加ズーム（画面中心基準の倍率 k と画面上のずれ x,y）
const UZ={k:1,x:0,y:0};
function applyUserZoom(){ if(UZ.k===1&&!UZ.x&&!UZ.y) return; const cx=cam.w/2, cy=cam.h/2; view.ox=cx+(view.ox-cx)*UZ.k+UZ.x; view.oy=cy+(view.oy-cy)*UZ.k+UZ.y; view.s*=UZ.k; }
const toMap=(sx,sy)=>{ const q={x:(sx-view.ox)/view.s,y:(sy-view.oy)/view.s}; return flipView()?flipPt(q):q; };
const cssCache={}; const getCss=v=>cssCache[v]||(cssCache[v]=getComputedStyle(document.documentElement).getPropertyValue(v).trim());
function hexA(h,a){const n=parseInt(h.slice(1),16);return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`;}
const TEAMC={atk:"#ff4d55",def:"#2fd3cc"};
const rgba=(c,a)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;
// マップの移動装置：テレポーターは入口の輪と出口の印、ジップラインは細い点線（向きの矢印つき）
function drawLinks(px){ if(!LINKS.length) return; ctx.save();
  for(const l of LINKS){ const col="rgba(80,230,200,.85)"; if(l.k==="win") continue; /* 窓は地図の画像に描かれているので何も足さない */
    if (l.k==="door"){ if(LINKS.find(x=>x.k==="door"&&x.n===l.n)!==l) continue; /* 扉：閉まっている壁として太い線で描く（地図の画像には描かれていない） */
      const [x0,y0,x1,y1]=l.w, hz=(x1-x0)>=(y1-y0); ctx.lineCap="butt"; ctx.strokeStyle="rgba(12,14,18,.95)"; ctx.lineWidth=5; ctx.beginPath(); if(hz){ ctx.moveTo(x0,(y0+y1)/2); ctx.lineTo(x1,(y0+y1)/2); } else { ctx.moveTo((x0+x1)/2,y0); ctx.lineTo((x0+x1)/2,y1); } ctx.stroke();
      ctx.strokeStyle=l.dk==="break"?"rgba(120,190,255,.95)":"rgba(226,200,140,.95)"; ctx.lineWidth=2.2; ctx.stroke(); continue; }
    if (l.k==="zip"){ ctx.strokeStyle="rgba(80,230,200,.5)"; ctx.lineWidth=1.4*px; ctx.setLineDash([4*px,4*px]); ctx.beginPath(); ctx.moveTo(l.a.x,l.a.y); ctx.lineTo(l.b.x,l.b.y); ctx.stroke(); ctx.setLineDash([]);
      const mx=(l.a.x+l.b.x)/2, my=(l.a.y+l.b.y)/2, an=Math.atan2(l.b.y-l.a.y,l.b.x-l.a.x); ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(mx+Math.cos(an)*5,my+Math.sin(an)*5); ctx.lineTo(mx+Math.cos(an+2.5)*4,my+Math.sin(an+2.5)*4); ctx.lineTo(mx+Math.cos(an-2.5)*4,my+Math.sin(an-2.5)*4); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle=col; ctx.lineWidth=1.6*px; ctx.beginPath(); ctx.arc(l.a.x,l.a.y,4,0,Math.PI*2); ctx.stroke();
    if (l.k==="tp"){ ctx.fillStyle=col; ctx.beginPath(); ctx.arc(l.b.x,l.b.y,2.2,0,Math.PI*2); ctx.fill(); } }
  ctx.restore(); }
function strokePoly(poly){ctx.beginPath();poly.forEach((q,j)=>j&&!(q.lk&&q.lk.k==="tp")?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.stroke();} // テレポーターの区間は線を引かない
const IMG_CACHE={};
function imgFor(src){ if(!IMG_CACHE[src]){const im=new Image(); im.onload=()=>draw(); im.src=src; IMG_CACHE[src]=im;} return IMG_CACHE[src]; }
const BADGE={flashed:["眩","#fff6b0"],stunned:["揺","#ffd23c"],slowed:["遅","#6eaaff"],suppressed:["封","#b4b4ff"],burning:["ダメ","#ff7a3c"],revealed:["見","#ff5050"],healing:["癒","#5ae682"],nearsight:["暗","#a07ae0"],buffed:["強化","#ffc878"],ult:["ULT","#ffd23c"],agg:["強気","#ff8a5c"],cau:["慎重","#7fd3ff"]};

function draw(){
  const dpr=window.devicePixelRatio||1, r=R(), t=S.t, spd=r.speed||30;
  ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,cv.width,cv.height);
  applyCam();
  applyUserZoom();
  ctx.save(); ctx.translate(view.ox,view.oy); ctx.scale(view.s,view.s);
  const px=1/view.s, FL=flipView();
  if (FL){ ctx.translate(MAP.w,MAP.h); ctx.rotate(Math.PI); }
  drawMapImage(ctx,FL); ctx._fl=FL;
  if (S.opt.dim){ ctx.fillStyle="rgba(12,14,20,.42)"; ctx.fillRect(0,0,MAP.w,MAP.h); } // マップを少し暗くして、選手とスキルを目立たせる
  if (t<0&&!(S.mode==="macro"&&S.mSide==="def")){ ctx.strokeStyle="rgba(255,90,95,.9)"; ctx.lineWidth=2*px; ctx.setLineDash([6*px,4*px]); const BR=MAPD.barriers; /* バリアの線が分かっているマップは線で、ほかは準備中に動ける範囲の枠で描く */
    if (BR){ ctx.lineWidth=2.6*px; ctx.setLineDash([5*px,3*px]); for(const b of BR){ ctx.beginPath(); ctx.moveTo(b[0],b[1]); ctx.lineTo(b[2],b[3]); ctx.stroke(); } }
    else ctx.strokeRect(ATK_ZONE[0]-6,ATK_ZONE[1]-6,ATK_ZONE[2]-ATK_ZONE[0]+12,ATK_ZONE[3]-ATK_ZONE[1]+12); ctx.setLineDash([]);
    let lb=null; if(BR){ const ps=r.players.filter(p=>p.team==="atk").map(p=>posRaw(p,-1)); /* 準備の終わりに立つ場所から一番遠い線の上に出す（顔に重ねない、途中で動かない） */ let best=-1; for(const b of BR){ const c={x:(b[0]+b[2])/2,y:Math.min(b[1],b[3])-12}, d=Math.min(999,...ps.map(q=>Math.hypot(q.x-c.x,q.y-c.y))); if(d>best+0.5){ best=d; lb=b; } } }
    ctx.fillStyle="rgba(255,90,95,.95)"; ctx.font=`700 ${Math.max(10,12*px)}px system-ui`; ctx.textAlign="center"; ctx.fillText("攻めのバリア（準備中）",lb?(lb[0]+lb[2])/2:(ATK_ZONE[0]+ATK_ZONE[2])/2,lb?Math.min(lb[1],lb[3])-9:ATK_ZONE[1]-12); }
  drawLinks(px);
  r.utils.forEach((u,i)=>drawUtil(u,i,t,px));
  if (S.draft) drawUtil({...S.draft.u,t:S.t,dur:99},-2,S.t+0.5,px);
  // ウルトオーブ：取られるまで小さな金の玉。取っている2秒は外側に進み具合の弧、取ったら輪が広がって消える
  if (r.auto&&S.mode!=="macro"&&ORB_ON){ const cap=combat().orbs||[]; orbSpots().forEach((o,i)=>{ const c=cap.find(x=>x.i===i); if(c&&t>=c.t+0.7) return;
    ctx.save(); if(c&&t>=c.t){ const a=(t-c.t)/0.7; ctx.globalAlpha=1-a; ctx.strokeStyle="#f5c14b"; ctx.lineWidth=1.4*px; ctx.beginPath(); ctx.arc(o.x,o.y,4+9*a,0,7); ctx.stroke(); ctx.restore(); return; }
    ctx.fillStyle="rgba(245,193,75,.22)"; ctx.beginPath(); ctx.arc(o.x,o.y,5.2,0,7); ctx.fill();
    ctx.fillStyle="#fff3c4"; ctx.strokeStyle="#f5c14b"; ctx.lineWidth=1.1; ctx.beginPath(); ctx.arc(o.x,o.y,2.6,0,7); ctx.fill(); ctx.stroke();
    if (c&&t>=c.t0){ ctx.strokeStyle="#fff"; ctx.lineWidth=1.3; ctx.beginPath(); ctx.arc(o.x,o.y,6.4,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,(t-c.t0)/ORB_T)); ctx.stroke(); }
    ctx.restore(); }); }
  // 移動スキル・ジャンプピークの軌跡（一瞬だけ）
  if (r.auto&&S.mode!=="macro"&&t>=0) for(const f of combat().fx||[]){ const age=t-f.t; if(age<0||age>0.9) continue; const o=r.players.find(p=>p.id===f.id); if(!o) continue; const col=TEAMC[o.team], al=1-age/0.9;
    ctx.globalAlpha=al; ctx.strokeStyle=col; ctx.lineWidth=1.6*px;
    if (f.k==="tp"){ ctx.setLineDash([3*px,3*px]); ctx.beginPath(); ctx.moveTo(f.x,f.y); ctx.lineTo(f.x2,f.y2); ctx.stroke(); ctx.setLineDash([]); for(const [x,y] of [[f.x,f.y],[f.x2,f.y2]]){ ctx.beginPath(); ctx.arc(x,y,5+8*age,0,Math.PI*2); ctx.stroke(); } }
    else if (f.k==="mtp"){ ctx.lineWidth=2*px; for(const [x,y,k] of [[f.x,f.y,0],[f.x2,f.y2,1]]){ ctx.beginPath(); ctx.arc(x,y,4+10*age,0,Math.PI*2); ctx.stroke(); } }
    else if (f.k==="dash"){ ctx.lineWidth=3*px; ctx.strokeStyle="rgba(255,255,255,.8)"; ctx.beginPath(); ctx.moveTo(f.x,f.y); ctx.lineTo(f.x2,f.y2); ctx.stroke(); }
    else if (f.k==="rev"){ ctx.strokeStyle="#5fe08a"; ctx.lineWidth=2*px; ctx.beginPath(); ctx.arc(f.x,f.y,6+14*age,0,Math.PI*2); ctx.stroke(); }
    else if (f.k==="jump"){ const q=posAt(o,t); ctx.strokeStyle="#fff"; ctx.beginPath(); ctx.moveTo(q.x-4,q.y-11-age*4); ctx.lineTo(q.x,q.y-15-age*4); ctx.lineTo(q.x+4,q.y-11-age*4); ctx.stroke(); }
    ctx.globalAlpha=1; }
  if (r.auto&&S.mode!=="macro") for(const v of combat().revs||[]){ const lead=v.n===NDY_N?NDY_T:RES_CAST+RES_RISE; if(t<v.t-lead||t>=v.t) continue; // 起き上がりの途中：倒れた場所に緑の輪が回る
    ctx.strokeStyle="#5fe08a"; ctx.lineWidth=2*px; ctx.beginPath(); ctx.arc(v.x,v.y,11,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,(t-(v.t-lead))/lead)); ctx.stroke(); }
  const pl=effPlant(r);
  if (r.auto&&S.mode!=="macro"){ for(const d of combat().drops||[]) if(t>=d.t0&&t<d.t1){ ctx.globalAlpha=.75; ctx.fillStyle="#ff3b3b"; ctx.strokeStyle="#fff"; ctx.lineWidth=1*px; ctx.beginPath(); ctx.moveTo(d.x,d.y-6);ctx.lineTo(d.x+5,d.y+4);ctx.lineTo(d.x-5,d.y+4);ctx.closePath();ctx.fill();ctx.stroke(); ctx.globalAlpha=1; } } // 落ちたボム
  if (pl && t>=pl.t){ const {x,y}=pl; ctx.fillStyle=Math.floor(t*4)%2===0?"#ff3b3b":"#a01818"; ctx.beginPath(); ctx.moveTo(x,y-9);ctx.lineTo(x+8,y+6);ctx.lineTo(x-8,y+6);ctx.closePath();ctx.fill(); }
  // 状態と視界
  const alive=r.players.filter(p=>!isDead(p,t)), P={}, ST={};
  for(const p of r.players){ P[p.id]=posAt(p,t); }
  // 表示だけ：同じ場所に重なった選手は少し離して描き、2人いることが分かるようにする
  { const L=alive; for(let i=0;i<L.length;i++) for(let j=i+1;j<L.length;j++){ const a=P[L[i].id], b=P[L[j].id], d=Math.hypot(a.x-b.x,a.y-b.y); if(d<9){ const ux=d>0.1?(a.x-b.x)/d:Math.cos(i*2.1+j), uy=d>0.1?(a.y-b.y)/d:Math.sin(i*2.1+j), m=(9-d)/2; P[L[i].id]={x:a.x+ux*m,y:a.y+uy*m}; P[L[j].id]={x:b.x-ux*m,y:b.y-uy*m}; } } }
  for(const p of alive){ ST[p.id]=statusOf(p,t,P[p.id],r); }
  const visibleTo=team=>{ const v=new Set(); for(const e of alive){ if(e.team===team){v.add(e.id);continue;}
      if (ST[e.id].has("revealed")) { v.add(e.id); continue; }
      if (alive.some(m=>m.team===team&&canSee(ST[m.id])&&geoSee(P[m.id],P[e.id],t,r))) v.add(e.id); } return v; };
  const vis=S.view==="all"?null:visibleTo(S.view);
  if (S.opt.fight && t>=0){
    ctx.lineWidth=1.5*px;
    for(const a of alive) for(const d of alive){ if(a.team!=="atk"||d.team!=="def") continue;
      if (vis&&(!vis.has(a.id)||!vis.has(d.id))) continue;
      if (geoSee(P[a.id],P[d.id],t,r)&&(canSee(ST[a.id])||canSee(ST[d.id]))){ ctx.strokeStyle="rgba(255,220,90,.7)"; ctx.setLineDash([2*px,4*px]); ctx.beginPath(); ctx.moveTo(P[a.id].x,P[a.id].y); ctx.lineTo(P[d.id].x,P[d.id].y); ctx.stroke(); ctx.setLineDash([]); } }
  }
  // 予定ルート
  for (const p of r.players){ if(!S.opt.paths&&S.sel!==p.id) continue;
    const sel=S.sel===p.id;
    if (vis && p.team!==S.view) continue;
    const segs=sim(p), end=deathOf(p)??Infinity;
    ctx.strokeStyle=sel?"rgba(245,193,75,.95)":hexA(TEAMC[p.team],.3); ctx.lineWidth=(sel?2:1.2)*px; ctx.setLineDash([5*px,4*px]);
    const rvs=r.auto?(combat().revs||[]).filter(v=>v.id===p.id):[];
    segs.forEach((sg,i)=>{ if(sg.t0>=end) return; let stop=Math.min(i+1<segs.length?segs[i+1].t0:Infinity,end); { const v=rvs.find(v=>sg.t0<v.t&&stop>v.d); if(v){ if(sg.t0>=v.d) return; stop=v.d; } } /* 倒れている間の道は描かない */ strokePoly(truncPoly(sg.poly,Math.min(sg.len,(stop-sg.t0)*(sg.v||spd)))); });
    ctx.setLineDash([]);
    if (sel){ ctx.font=`600 ${Math.max(9,10*px)}px system-ui`; ctx.textAlign="center"; ctx.textBaseline="bottom";
      const lab=[]; // 同じ場所の時刻ラベルは重ねない（細かい動きで同じ所に何度も着くため）
      segs.forEach(sg=>{ if(sg.t0>=end) return; const k=sg.poly[sg.poly.length-1]; ctx.fillStyle="rgba(245,193,75,.95)"; ctx.beginPath(); ctx.rect(k.x-3,k.y-3,6,6); ctx.fill();
        if (lab.some(q=>Math.abs(q.x-k.x)<40*px&&Math.abs(q.y-k.y)<12*px)) return; lab.push(k);
        ctx.fillStyle="#fff"; ctx.fillText(`${fmtE(sg.t0)}→${fmtE(sg.arrive)}`,k.x,k.y-6); }); }
  }
  if (S.mode==="macro") drawMacroRoutes(px);
  if (S.drag && S.drag.moved){
    const p=r.players.find(p=>p.id===S.drag.id), from=posAt(p,S.t), to=snapWalk(S.drag.pos.x,S.drag.pos.y);
    if (S.t>p.keys[0].t){ const poly=pathBetween(from,to), L=polyLen(poly);
      ctx.strokeStyle=getCss("--acc"); ctx.lineWidth=2*px; ctx.setLineDash([6*px,4*px]); strokePoly(poly); ctx.setLineDash([]);
      const lbl=`${(L/spd).toFixed(1)}秒で到着（${fmtE(S.t+L/spd)}）`; ctx.font=`700 ${Math.max(10,12*px)}px system-ui`; const w=ctx.measureText(lbl).width;
      ctx.fillStyle="rgba(0,0,0,.75)"; ctx.fillRect(to.x-w/2-4,to.y-34,w+8,17); ctx.fillStyle=getCss("--acc"); ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(lbl,to.x,to.y-25); }
  }
  if (S.opt.trail) for (const p of r.players){ if(vis&&!vis.has(p.id)&&!isDead(p,t)) continue;
    ctx.strokeStyle=hexA(TEAMC[p.team],.45); ctx.lineWidth=2*px; ctx.beginPath();
    let lq=null; for(let k=0;k<=10;k++){ const q=posAt(p,Math.max(T0(),S.t-2.5+k*0.25)); (k&&Math.hypot(q.x-lq.x,q.y-lq.y)<40)?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y); lq=q;} ctx.stroke(); }
  const rad=S.size*Math.sqrt(baseView.s/view.s);
  if (typeof GM!=="undefined"&&GM){ // 見た目だけ：同じ場所に重なった選手を少し離して描く（実際の位置と撃ち合いの計算は変えない）
    const al=r.players.filter(p=>!isDead(p,t)&&P[p.id]), mn=rad*1.55; for(const p of al) P[p.id]={...P[p.id]};
    for(let it=0;it<4;it++) for(let i=0;i<al.length;i++) for(let j=i+1;j<al.length;j++){ const a=P[al[i].id], b=P[al[j].id]; let dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy); if(d>=mn) continue;
      if(d<0.01){ const an=(i*2.4+j)*1.3; dx=Math.cos(an); dy=Math.sin(an); d=1; } const k=(mn-d)/2/d; a.x-=dx*k; a.y-=dy*k; b.x+=dx*k; b.y+=dy*k; } }
  if (S.opt.face) for (const p of r.players){ if(isDead(p,t)||(vis&&!vis.has(p.id))) continue; drawFacing(p,P[p.id],t,rad,px); }
  for (const p of r.players){
    let q=P[p.id];
    if (S.drag&&S.drag.id===p.id&&S.drag.moved&&S.t<=p.keys[0].t) q=S.drag.pos;
    const dead=isDead(p,t);
    if (vis && !dead && !vis.has(p.id)) continue;
    const sel=S.sel===p.id;
    if (dead){ ctx.globalAlpha=.55; drawFace(p,q.x,q.y,rad*.75,true); ctx.globalAlpha=1; ctx.strokeStyle="#ff3b3b"; ctx.lineWidth=3*px*1.2;
      ctx.beginPath();ctx.moveTo(q.x-7,q.y-7);ctx.lineTo(q.x+7,q.y+7);ctx.moveTo(q.x+7,q.y-7);ctx.lineTo(q.x-7,q.y+7);ctx.stroke(); continue; }
    if (sel){ ctx.fillStyle=hexA(getCss("--acc"),.35); ctx.beginPath(); ctx.arc(q.x,q.y,rad+6,0,7); ctx.fill(); }
    const st=ST[p.id]||new Set();
    if (st.has("revealed")){ ctx.strokeStyle=`rgba(255,60,60,${.6+.4*Math.sin(t*12)})`; ctx.lineWidth=3*px; ctx.beginPath(); ctx.arc(q.x,q.y,rad+7,0,7); ctx.stroke(); }
    if (q.hide||(r.auto&&S.mode!=="macro"&&immSpan(combat(),p.id,t))) ctx.globalAlpha=.5; // テレポーター・ジップラインの途中（相手から見えない）、ワープの影・ドリフト・起き上がりの無敵中
    drawFace(p,q.x,q.y,rad,false);
    ctx.lineWidth=Math.max(3,rad*.22); ctx.strokeStyle=sel?getCss("--acc"):TEAMC[p.team]; ctx.beginPath(); ctx.arc(q.x,q.y,rad,0,7); ctx.stroke();
    ctx.lineWidth=1; ctx.strokeStyle="rgba(0,0,0,.6)"; ctx.beginPath(); ctx.arc(q.x,q.y,rad+Math.max(3,rad*.22)/2+.5,0,7); ctx.stroke(); ctx.globalAlpha=1;
    { const hp=hpAt(p,t); if(hp!=null&&hp<100){ const w=rad*1.7, h=Math.max(2.5,rad*.17), x0=q.x-w/2, y0=q.y+rad+Math.max(3,rad*.22)+2; ctx.fillStyle="rgba(0,0,0,.65)"; ctx.fillRect(x0-1,y0-1,w+2,h+2); ctx.fillStyle=hp>50?"#5fe08a":hp>25?"#f5c14b":"#ff5a5f"; ctx.fillRect(x0,y0,w*Math.max(0.04,hp/100),h); } } // 体力が減った選手だけ、下に体力の棒
    const stc=S.opt.status?stanceAt(p,t,R()):null;
    if (S.opt.status && (st.size||stc)){ // 強化がウルトなら「ULT」、それ以外の強化（スティムビーコン等）は「強化」。撃ち合いの姿勢（強気・慎重）も並べる
      const ultOn=st.has("buffed")&&R().utils.some(u=>u.owner===p.id&&u.type==="buff"&&u.ab==="X"&&utilActive(u,t));
      const arr=[...(stc?[stc]:[]),...[...st].map(s=>s==="buffed"&&ultOn?"ult":s)].filter(s=>BADGE[s]); noteBadges(arr,p.id); const W=s=>BADGE[s][0].length>1?24:13, tw=arr.reduce((a,s)=>a+W(s),0); let x0=q.x-tw/2;
      ctx.font=`700 10px system-ui`; ctx.textAlign="center"; ctx.textBaseline="middle";
      arr.forEach(s=>{ const bw=W(s); ctx.fillStyle="rgba(0,0,0,.8)"; ctx.fillRect(x0,q.y-rad-15,bw-1,12); ctx.fillStyle=BADGE[s][1]; ctx.font=s==="ult"?"800 9px system-ui":"700 10px system-ui"; ctx.fillText(BADGE[s][0],x0+bw/2-.5,q.y-rad-9); x0+=bw; }); }
  }
  ctx.restore(); ctx._fl=false;
  drawTimeline(); updateHud();
}
// ドローン系（オウルドローン・プラウラー・ブームボット・トレイルブレイザー等）：持ち主の位置から目標まで動いて見せる
const DRONE_SPD=70;
function droneTrack(u){ const a={x:u.sx,y:u.sy}, b={x:u.x,y:u.y}, poly=pathBetween(a,b); return {poly,len:polyLen(poly)}; }
// プラウラー：前を向いた小さな獣（丸い頭に金の目2つ、細長い胴、うしろに伸びる影の尾）。原点で+x向き
function drawProwler(s,teamCol){
  ctx.fillStyle=teamCol; ctx.strokeStyle="#fff";
  ctx.beginPath(); ctx.moveTo(-s*.7,0); ctx.quadraticCurveTo(-s*1.3,-s*.5,-s*1.7,-s*.1); ctx.quadraticCurveTo(-s*1.3,s*.15,-s*.7,s*.25); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-s*.1,0,s*.8,s*.5,0,0,7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(s*.75,0,s*.48,0,7); ctx.fill(); ctx.stroke();
  for(const k of [-1,1]){ ctx.beginPath(); ctx.moveTo(s*.2,k*s*.4); ctx.lineTo(s*.35,k*s*.85); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s*.5,k*s*.4); ctx.lineTo(-s*.65,k*s*.85); ctx.stroke(); }
  ctx.fillStyle=GOLD; for(const k of [-1,1]){ ctx.beginPath(); ctx.arc(s*.92,k*s*.2,s*.13,0,7); ctx.fill(); }
}
function drawDroneIcon(u,q,ang,px,teamCol){
  const n=u.n||"", s=7;
  ctx.save(); ctx.translate(q.x,q.y); ctx.rotate(ang);
  ctx.lineWidth=1.4*px; ctx.strokeStyle="#fff"; ctx.fillStyle=teamCol;
  if (/プラウラー/.test(n)){ ctx.lineWidth=1.2*px; drawProwler(s*.85,teamCol); }
  else if (/ブームボット/.test(n)){ ctx.beginPath(); ctx.roundRect(-s,-s*.75,s*2,s*1.5,3); ctx.fill(); ctx.stroke(); ctx.fillStyle="#111"; ctx.fillRect(-s*.9,-s*.95,s*.7,s*.35); ctx.fillRect(-s*.9,s*.6,s*.7,s*.35); ctx.fillRect(s*.2,-s*.95,s*.7,s*.35); ctx.fillRect(s*.2,s*.6,s*.7,s*.35); }
  else if (/トレイルブレイザー|ウィングマン/.test(n)){ ctx.beginPath(); ctx.ellipse(0,0,s*1.1,s*.75,0,0,7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s*.5,-s*.6); ctx.lineTo(s*1.2,-s*1.2); ctx.lineTo(s*1.1,-s*.3); ctx.moveTo(s*.5,s*.6); ctx.lineTo(s*1.2,s*1.2); ctx.lineTo(s*1.1,s*.3); ctx.stroke(); ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(s*.6,0,1.6,0,7); ctx.fill(); }
  else { ctx.beginPath(); ctx.moveTo(-s,-s); ctx.lineTo(s,s); ctx.moveTo(s,-s); ctx.lineTo(-s,s); ctx.stroke(); for(const [x,y] of [[-s,-s],[s,-s],[-s,s],[s,s]]){ ctx.beginPath(); ctx.arc(x,y,3.2,0,7); ctx.fill(); ctx.stroke(); } ctx.beginPath(); ctx.arc(0,0,3.6,0,7); ctx.fill(); ctx.stroke(); ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(1.5,0,1.4,0,7); ctx.fill(); }
  ctx.restore();
}
// ===== 設置系スキルの絵（ドローンと同じく、物として見分けられる小さな絵）=====
// 本体はチームの色＋白い縁取り。識別の目印（目・レンズ・銃身など）だけ別の色にする
const GOLD="#f5c14b";
function drawObj(u,x,y,px,teamCol,alpha=1){
  const n=u.n||""; let kind=null;
  if (/トレードマーク/.test(n)) kind="tm"; else if (/ランデヴー/.test(n)) kind="rv";
  else if (/アラームボット/.test(n)) kind="ab"; else if (/タレット/.test(n)) kind="tu";
  else if (/スパイカメラ/.test(n)) kind="cam"; else if (/ソニックセンサー/.test(n)) kind="ss";
  else if (/フェイクアウト/.test(n)) kind="fk"; else if (/ゲートクラッシュ|クロスカット/.test(n)) kind="gc";
  else if (/チョークホールド/.test(n)) kind="ch"; else if (/スティムビーコン/.test(n)) kind="sb";
  else if (/レイザーヴァイン/.test(n)) kind="rz"; else if (/シアー/.test(n)) kind="sh";
  else if (/リコンボルト|ハンターズフューリー/.test(n)) kind="rb"; else if (/ホーント/.test(n)) kind="ha";
  else if (/シーカー/.test(n)) kind="sk"; else if (/プラウラー/.test(n)) kind="pr";
  else if (u.type==="cam") kind="cam"; else if (u.type==="turret") kind="tu"; else if (u.type==="slowtrap") kind="tm"; else if (u.type==="anchor") kind="rv"; else if (u.type==="trap") kind="ss"; else if (u.type==="decoy") kind="fk"; else if (u.type==="teleport") kind="gc";
  if (!kind) return false;
  const s=Math.max(5.5,6*px);
  ctx.save(); ctx.globalAlpha*=alpha; ctx.translate(x,y); ctx.lineWidth=1.2*px; ctx.strokeStyle="#fff"; ctx.fillStyle=teamCol; ctx.lineJoin="round"; ctx.lineCap="round";
  const C=(cx,cy,r,f=true,st=true)=>{ctx.beginPath();ctx.arc(cx,cy,r,0,7); if(f)ctx.fill(); if(st)ctx.stroke();};
  switch(kind){
    case "tm": // トレードマーク：丸い本体に水色のレンズ（スロウの色）と3本足。丸い形
      ctx.lineWidth=1.6*px; for(const a of [0.45,Math.PI-0.45,Math.PI/2]){ ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.cos(a)*s*1.05,Math.sin(a)*s*1.05); ctx.stroke(); }
      ctx.lineWidth=1.2*px; C(0,-s*.12,s*.68); ctx.fillStyle="#8fd0ff"; C(0,-s*.12,s*.34,true,false); break;
    case "rv": // ランデヴー：金色の縦長のひし形（テレポートの起点）。細長い形
      ctx.fillStyle=GOLD; ctx.beginPath(); ctx.moveTo(0,-s*1.1); ctx.lineTo(s*.5,0); ctx.lineTo(0,s*1.1); ctx.lineTo(-s*.5,0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle=teamCol; C(0,0,s*.2,true,false); break;
    case "ab": // アラームボット：丸い体に大きな一つ目と短い足
      ctx.beginPath(); ctx.moveTo(-s*.45,s*.55); ctx.lineTo(-s*.6,s*.95); ctx.moveTo(s*.45,s*.55); ctx.lineTo(s*.6,s*.95); ctx.stroke();
      C(0,0,s*.75); ctx.fillStyle="#fff"; C(0,-s*.05,s*.36,true,false); ctx.fillStyle="#111"; C(0,-s*.05,s*.16,true,false); break;
    case "tu": // タレット：上から見た丸い台座と、向いている方向へ伸びる銃身。見ている側（180度）を薄い扇で示す
      if (u.dir!=null){ ctx.save(); ctx.rotate(u.dir);
        ctx.globalAlpha*=.16; ctx.beginPath(); ctx.moveTo(0,0); ctx.arc(0,0,s*3.4,-Math.PI/2,Math.PI/2); ctx.closePath(); ctx.fill(); ctx.globalAlpha/=.16;
        ctx.strokeStyle="#fff"; ctx.lineWidth=1.5*px; for(const a of [Math.PI,1.0,-1.0]){ ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.cos(a)*s*1.05,Math.sin(a)*s*1.05); ctx.stroke(); } /* 3本足 */
        ctx.fillStyle="#fff"; ctx.strokeStyle=teamCol; ctx.lineWidth=.7*px; ctx.beginPath(); ctx.rect(s*.25,-s*.2,s*1.35,s*.4); ctx.fill(); ctx.stroke(); /* 銃身 */
        ctx.fillStyle=GOLD; ctx.fillRect(s*1.35,-s*.3,s*.3,s*.6); /* 銃口 */
        ctx.fillStyle=teamCol; ctx.strokeStyle="#fff"; ctx.lineWidth=1.2*px; ctx.beginPath(); ctx.roundRect?ctx.roundRect(-s*.6,-s*.55,s*1.1,s*1.1,s*.25):ctx.rect(-s*.6,-s*.55,s*1.1,s*1.1); ctx.fill(); ctx.stroke(); ctx.restore(); }
      else { ctx.beginPath(); ctx.roundRect?ctx.roundRect(-s*.75,-s*.1,s*1.5,s*.75,s*.2):ctx.rect(-s*.75,-s*.1,s*1.5,s*.75); ctx.fill(); ctx.stroke();
        C(0,-s*.25,s*.5); ctx.fillStyle="#fff"; ctx.fillRect(0,-s*.38,s*1.15,s*.26); }
      break;
    case "cam": // スパイカメラ：ドーム型のカメラと赤いレンズ
      ctx.beginPath(); ctx.arc(0,s*.15,s*.8,Math.PI,0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle=GOLD; C(0,-s*.15,s*.26,true,false); ctx.fillStyle="#111"; C(0,-s*.15,s*.11,true,false); break;
    case "ss": // センサー：四角い本体から音の波
      ctx.fillRect(-s*.45,-s*.45,s*.9,s*.9); ctx.strokeRect(-s*.45,-s*.45,s*.9,s*.9); ctx.strokeStyle=GOLD; for(const r0 of [.75,1.05]){ ctx.beginPath(); ctx.arc(0,0,s*r0,-.6,.6); ctx.stroke(); ctx.beginPath(); ctx.arc(0,0,s*r0,Math.PI-.6,Math.PI+.6); ctx.stroke(); } break;
    case "fk": // フェイクアウト：半透明の人影
      ctx.globalAlpha*=.75; C(0,-s*.5,s*.35); ctx.beginPath(); ctx.moveTo(-s*.55,s*.85); ctx.quadraticCurveTo(-s*.55,-s*.1,0,-s*.1); ctx.quadraticCurveTo(s*.55,-s*.1,s*.55,s*.85); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case "gc": // テレポート：渦巻きの輪
      C(0,0,s*.8); ctx.strokeStyle="#fff"; ctx.beginPath(); for(let a=0;a<10;a+=.3){ const r0=s*.08*a*.85; ctx[a?"lineTo":"moveTo"](Math.cos(a)*r0,Math.sin(a)*r0);} ctx.stroke(); break;
    case "rz": // レイザーヴァイン：とげの生えた巣
      for(let a=0;a<6;a++){ const q=a*Math.PI/3+.2; ctx.beginPath(); ctx.moveTo(Math.cos(q)*s*.4,Math.sin(q)*s*.4); ctx.lineTo(Math.cos(q)*s*1.05,Math.sin(q)*s*1.05); ctx.stroke(); } C(0,0,s*.5); ctx.fillStyle=GOLD; C(0,0,s*.18,true,false); break;
    case "sh": // シアー：地面の細い帯（越えると壁が出る）と、せり上がる向きの山形
      ctx.beginPath(); ctx.rect(-s*.95,s*.15,s*1.9,s*.4); ctx.fill(); ctx.stroke(); ctx.strokeStyle=GOLD; ctx.lineWidth=1.4*px; ctx.beginPath(); ctx.moveTo(-s*.5,-s*.15); ctx.lineTo(0,-s*.7); ctx.lineTo(s*.5,-s*.15); ctx.stroke(); break;
    case "ch": // チョークホールド：爪のある罠
      C(0,0,s*.55); for(let a=0;a<4;a++){ const q=a*Math.PI/2+Math.PI/4; ctx.beginPath(); ctx.moveTo(Math.cos(q)*s*.55,Math.sin(q)*s*.55); ctx.lineTo(Math.cos(q+.35)*s*1.05,Math.sin(q+.35)*s*1.05); ctx.stroke(); } break;
    case "sb": // スティムビーコン：三角の旗
      ctx.beginPath(); ctx.moveTo(0,-s*.95); ctx.lineTo(s*.7,s*.7); ctx.lineTo(-s*.7,s*.7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle="#fff"; ctx.fillRect(-s*.08,-s*.15,s*.16,s*.6); ctx.fillRect(-s*.3,s*.07,s*.6,s*.16); break;
    case "rb": // リコンボルト：刺さった矢
      ctx.beginPath(); ctx.moveTo(-s*.9,s*.9); ctx.lineTo(s*.45,-s*.45); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s*.85,-s*.85); ctx.lineTo(s*.2,-s*.55); ctx.lineTo(s*.55,-s*.2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s*.9,s*.9); ctx.lineTo(-s*.95,s*.45); ctx.moveTo(-s*.9,s*.9); ctx.lineTo(-s*.45,s*.95); ctx.stroke(); break;
    case "ha": // ホーント：浮かぶ目
      ctx.beginPath(); ctx.ellipse(0,0,s*.95,s*.55,0,0,7); ctx.fill(); ctx.stroke(); ctx.fillStyle="#fff"; C(0,0,s*.32,true,false); ctx.fillStyle="#111"; C(0,0,s*.15,true,false); break;
    case "pr": drawProwler(s*.85,teamCol); break; // プラウラー（止まった後・古い保存データ）
    case "sk": // シーカー：小さな鳥
      ctx.beginPath(); ctx.moveTo(-s,-s*.2); ctx.quadraticCurveTo(-s*.4,-s*.8,0,0); ctx.quadraticCurveTo(s*.4,-s*.8,s,-s*.2); ctx.quadraticCurveTo(s*.4,s*.1,0,s*.5); ctx.quadraticCurveTo(-s*.4,s*.1,-s,-s*.2); ctx.fill(); ctx.stroke(); break;
  }
  ctx.restore(); return true;
}
// ===== スキルの見分け：種類アイコン・使った人の顔・投げた線・波紋 =====
const CAST_T=2.4;
function drawTypeIcon(type,x,y,R,px,ring){
  const d=AT[type]||AT.buff, c=d.col, col=type==="cam"||type==="trap"||type==="trapline"||type==="turret"?"#ffffff":rgba(c,1);
  ctx.save(); ctx.translate(x,y);
  ctx.fillStyle="rgba(12,14,18,.92)"; ctx.beginPath(); ctx.arc(0,0,R,0,7); ctx.fill();
  ctx.strokeStyle=ring||col; ctx.lineWidth=1.4*px; ctx.stroke();
  const k=R*0.62; ctx.scale(k,k); ctx.strokeStyle=col; ctx.fillStyle=col; ctx.lineWidth=0.22; ctx.lineCap="round"; ctx.lineJoin="round";
  const P=(pts,close)=>{ctx.beginPath();pts.forEach(([a,b],j)=>j?ctx.lineTo(a,b):ctx.moveTo(a,b)); if(close)ctx.closePath();};
  switch(type){
    case "smoke": ctx.beginPath(); ctx.arc(-.45,.15,.45,0,7); ctx.arc(.05,-.2,.55,0,7); ctx.arc(.5,.2,.4,0,7); ctx.fill(); break;
    case "wall": ctx.fillRect(-.9,-.3,1.8,.6); break;
    case "flash": for(let a=0;a<8;a++){const q=a*Math.PI/4; ctx.beginPath(); ctx.moveTo(Math.cos(q)*.25,Math.sin(q)*.25); ctx.lineTo(Math.cos(q)*.9,Math.sin(q)*.9); ctx.stroke();} ctx.beginPath(); ctx.arc(0,0,.25,0,7); ctx.fill(); break;
    case "nearsight": ctx.beginPath(); ctx.ellipse(0,0,.85,.45,0,0,7); ctx.stroke(); P([[-.7,.6],[.7,-.6]]); ctx.stroke(); break;
    case "molly": P([[0,-.9],[.55,.05],[.4,.55],[0,.8],[-.4,.55],[-.55,.05]],true); ctx.fill(); break;
    case "stun": P([[.15,-.9],[-.45,.1],[0,.1],[-.15,.9],[.45,-.15],[0,-.15]],true); ctx.fill(); break;
    case "slow": for(let a=0;a<3;a++){const q=a*Math.PI/3; P([[Math.cos(q)*.85,Math.sin(q)*.85],[-Math.cos(q)*.85,-Math.sin(q)*.85]]); ctx.stroke();} break;
    case "suppress": ctx.beginPath(); ctx.arc(0,0,.7,0,7); ctx.stroke(); P([[-.5,.5],[.5,-.5]]); ctx.stroke(); break;
    case "recon": case "drone": ctx.beginPath(); ctx.arc(0,.5,.18,0,7); ctx.fill(); for(const r of [.55,.95]){ctx.beginPath(); ctx.arc(0,.5,r,-2.4,-.74); ctx.stroke();} break;
    case "cam": ctx.beginPath(); ctx.ellipse(0,0,.85,.5,0,0,7); ctx.stroke(); ctx.beginPath(); ctx.arc(0,0,.25,0,7); ctx.fill(); break;
    case "slowtrap": P([[0,-.85],[.85,0],[0,.85],[-.85,0]],true); ctx.stroke(); for(let a=0;a<3;a++){const q=a*Math.PI/3; P([[Math.cos(q)*.45,Math.sin(q)*.45],[-Math.cos(q)*.45,-Math.sin(q)*.45]]); ctx.stroke();} break;
    case "anchor": ctx.beginPath(); ctx.arc(0,0,.7,0,5.2); ctx.stroke(); P([[.55,-.75],[.62,-.35],[.25,-.3]]); ctx.stroke(); break;
    case "trap": P([[0,-.8],[.8,0],[0,.8],[-.8,0]],true); ctx.stroke(); ctx.beginPath(); ctx.arc(0,0,.2,0,7); ctx.fill(); break;
    case "trapline": P([[-.85,0],[.85,0]]); ctx.stroke(); for(const a of [-.85,.85]){ctx.beginPath(); ctx.arc(a,0,.2,0,7); ctx.fill();} break;
    case "turret": ctx.fillRect(-.55,-.15,.8,.7); ctx.fillRect(.15,-.05,.75,.22); P([[-.4,.55],[-.6,.9]]); ctx.stroke(); P([[.1,.55],[.3,.9]]); ctx.stroke(); break;
    case "heal": case "revive": ctx.fillRect(-.2,-.75,.4,1.5); ctx.fillRect(-.75,-.2,1.5,.4); break;
    case "move": P([[-.7,-.5],[-.2,0],[-.7,.5]]); ctx.stroke(); P([[0,-.5],[.5,0],[0,.5]]); ctx.stroke(); break;
    case "teleport": ctx.beginPath(); ctx.arc(0,0,.7,0,5.2); ctx.stroke(); P([[.55,-.75],[.62,-.35],[.25,-.3]]); ctx.stroke(); break;
    case "decoy": ctx.beginPath(); ctx.arc(0,-.4,.3,0,7); ctx.fill(); P([[-.55,.8],[-.45,.15],[.45,.15],[.55,.8]],true); ctx.fill(); break;
    default: P([[0,.8],[0,-.6]]); ctx.stroke(); P([[-.5,-.1],[0,-.7],[.5,-.1]]); ctx.stroke();
  }
  ctx.restore();
}
function utilAnchor(u){ return u.x2!=null?{x:(u.x+u.x2)/2,y:(u.y+u.y2)/2}:{x:u.x,y:u.y}; }
function drawCastFx(u,i,t,px,at,focus){
  const r=R(), o=r.players.find(p=>p.id===u.owner), teamCol=u.team==="atk"?"#ff5a5f":"#3ec7c2";
  const age=t-u.t, fresh=age>=0&&age<CAST_T;
  if (!fresh&&!focus) return;
  const a=Math.max(0,fresh?1-Math.max(0,age-CAST_T*.6)/(CAST_T*.4):.9);
  ctx.save(); ctx.globalAlpha=a;
  // 投げた線：使った人の位置からスキルの位置へ（弧）
  if (o&&!u.mv&&fresh){ const q=u.cx!=null?{x:u.cx,y:u.cy}:posAt(o,u.t), dx=at.x-q.x, dy=at.y-q.y, L=Math.hypot(dx,dy);
    if (L>14){ const k=u.ct!=null&&u.t-u.ct>0.15?1:Math.min(1,age/0.35), mx=(q.x+at.x)/2-dy*.18, my=(q.y+at.y)/2+dx*.18;
      ctx.strokeStyle=teamCol; ctx.lineWidth=1.3*px; ctx.setLineDash([4*px,3*px]); ctx.beginPath(); ctx.moveTo(q.x,q.y);
      for(const b of polyPart(flightPoly(u,q,at),k).slice(1)) ctx.lineTo(b.x,b.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle=teamCol; ctx.beginPath(); ctx.arc(q.x,q.y,1.8*px,0,7); ctx.fill(); } }
  // 着弾の波紋
  if (fresh&&age<0.9){ const k=age/0.9; ctx.strokeStyle=`rgba(255,255,255,${.85*(1-k)})`; ctx.lineWidth=2.5*px; ctx.beginPath(); ctx.arc(at.x,at.y,(5+k*16)*px,0,7); ctx.stroke(); }
  // 札：使った人の顔＋スキルの種類アイコン
  const fr=7*px, ir=5.5*px, bx=at.x+10*px, by=at.y-11*px;
  if (o){ drawFace(o,bx,by,fr,false); ctx.strokeStyle=teamCol; ctx.lineWidth=1.2*px; ctx.beginPath(); ctx.arc(bx,by,fr,0,7); ctx.stroke(); }
  drawTypeIcon(u.type,bx+fr+ir+1*px,by,ir,px);
  ctx.restore();
}
// 投げたスキルが飛んでいる途中：使った位置から弧を描いて飛ぶ／線のスキルは伸びていく
// 飛ぶ道すじ：投げ物・矢は壁を抜けない折れ線（まっすぐ、または壁で跳ね返る）。遠隔で出すスキルなどは今までどおりの弧
function flightPoly(u,q,at){ let fp=u._fp;
  if (fp&&(Math.hypot(fp[0].x-q.x,fp[0].y-q.y)>4||Math.hypot(fp[fp.length-1].x-at.x,fp[fp.length-1].y-at.y)>4)) fp=undefined; // 位置が変わっていたら作り直す
  if (fp===undefined&&WALL_ON&&isThrow(u)){ fp=throwPath(q,at)||null; hidS(u,"_fp",fp); }
  if (fp&&fp.length>=2) return fp;
  const dx=at.x-q.x, dy=at.y-q.y, mx=(q.x+at.x)/2-dy*.18, my=(q.y+at.y)/2+dx*.18, out=[];
  for(let j=0;j<=16;j++){ const s2=j/16; out.push({x:(1-s2)*(1-s2)*q.x+2*(1-s2)*s2*mx+s2*s2*at.x,y:(1-s2)*(1-s2)*q.y+2*(1-s2)*s2*my+s2*s2*at.y}); } return out; }
function polyPart(pts,k){ let L=0; for(let i=1;i<pts.length;i++) L+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y); L*=Math.max(0,Math.min(1,k)); const out=[pts[0]]; let acc=0;
  for(let i=1;i<pts.length;i++){ const d=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y); if(acc+d>=L){ const s2=d?(L-acc)/d:0; out.push({x:pts[i-1].x+(pts[i].x-pts[i-1].x)*s2,y:pts[i-1].y+(pts[i].y-pts[i-1].y)*s2}); return out; } acc+=d; out.push(pts[i]); } return out; }
function drawFlight(u,t,px){
  const teamCol=u.team==="atk"?"#ff5a5f":"#3ec7c2", k=Math.max(0,Math.min(1,(t-u.ct)/(u.t-u.ct)));
  const sp=skillSpec(u);
  ctx.save();
  if (u.x2!=null&&(sp.k==="line"||sp.k==="wire")){ // 線：使う人から伸びる（ワイヤーは張る準備）
    if (sp.k==="line"){ const kk=u.setAt!=null?Math.min(1,(t-u.ct)/0.7):k; /* 準備中に置いた壁：出すまでは細い点線で「置いてある」ことだけ見せる */ ctx.strokeStyle=hexA(teamCol,u.setAt!=null?.55:.7); ctx.lineWidth=(u.setAt!=null?1.4:2)*px; ctx.setLineDash([3*px,3*px]); ctx.beginPath(); ctx.moveTo(u.x,u.y); ctx.lineTo(u.x+(u.x2-u.x)*kk,u.y+(u.y2-u.y)*kk); ctx.stroke(); }
    ctx.restore(); return; }
  if (sp.k==="self"||sp.k==="free"){ // その場で溜める・遠隔で出す：着く場所に小さな予告
    const a=utilAnchor(u); ctx.strokeStyle=hexA(teamCol,.8); ctx.lineWidth=1.3*px; ctx.setLineDash([2*px,2*px]); ctx.beginPath(); ctx.arc(a.x,a.y,(4+6*k)*px,0,7); ctx.stroke(); ctx.restore(); return; }
  const at=utilAnchor(u), q={x:u.cx,y:u.cy}, dx=at.x-q.x, dy=at.y-q.y, mx=(q.x+at.x)/2-dy*.18, my=(q.y+at.y)/2+dx*.18;
  const B=s=>({x:(1-s)*(1-s)*q.x+2*(1-s)*s*mx+s*s*at.x,y:(1-s)*(1-s)*q.y+2*(1-s)*s*my+s*s*at.y});
  ctx.strokeStyle=hexA(teamCol,.55); ctx.lineWidth=1.2*px; ctx.setLineDash([3*px,3*px]); ctx.beginPath(); ctx.moveTo(q.x,q.y);
  const part=polyPart(flightPoly(u,q,at),k); for(const b of part.slice(1)) ctx.lineTo(b.x,b.y); ctx.stroke(); ctx.setLineDash([]);
  const b=part[part.length-1]; ctx.fillStyle=teamCol; ctx.strokeStyle="#fff"; ctx.lineWidth=1*px; ctx.beginPath(); ctx.arc(b.x,b.y,2.6*px,0,7); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function drawUtil(u,i,t,px){
  if (u._void) return; // 使えなかったスキル（死亡・届かない・ウルト未所持など）は描かない
  if (u.mv&&u.sx!=null){
    const tr=droneTrack(u), travel=tr.len/droneSpd(u);
    if (t<u.t||t>u.t+travel+u.dur) return;
    const teamCol=u.team==="atk"?"#ff5a5f":"#3ec7c2", d=Math.min(tr.len,(t-u.t)*droneSpd(u)), q=pointAtDist(tr.poly,d), q2=pointAtDist(tr.poly,Math.min(tr.len,d+3));
    ctx.save(); ctx.strokeStyle=hexA(teamCol,.55); ctx.lineWidth=1.6*px; ctx.setLineDash([3*px,3*px]); strokePoly(truncPoly(tr.poly,d)); ctx.setLineDash([]);
    if (d>=tr.len){ const k=Math.min(1,(t-u.t-travel)/0.5), R1=(u.r||24)*k; ctx.strokeStyle=hexA(teamCol,.9); ctx.fillStyle=hexA(teamCol,.12); ctx.lineWidth=1.5*px; ctx.beginPath(); ctx.arc(q.x,q.y,R1,0,7); ctx.fill(); ctx.stroke(); }
    ctx.restore();
    drawDroneIcon(u,q,Math.atan2(q2.y-q.y,q2.x-q.x)||0,px,teamCol);
    drawCastFx(u,i,t,px,q,u.owner===S.sel||i===S.selUtil);
    if (u.n&&(S.opt.ulabel||u.owner===S.sel||i===S.selUtil)){ ctx.font=`600 ${Math.max(9,10*px)}px system-ui`; ctx.textAlign="center"; ctx.textBaseline="top"; ctx.fillStyle="#fff"; ctx.fillText(u.n,q.x,q.y+10); }
    return;
  }
  if (u._void) return;
  if (u.ct!=null&&u.cx!=null&&t>=u.ct&&t<u.t&&u.t-u.ct>0.15){ drawFlight(u,t,px); return; }
  if (t<u.t || t>utilEnd(u)) return;
  const d=AT[u.type]||AT.buff, life=(t-u.t)/u.dur, c=d.col, line=u.x2!=null, R0=u.r||d.r||16, teamCol=u.team==="atk"?"#ff5a5f":"#3ec7c2";
  ctx.save();
  if (line){
    const w={wall:6,stun:10,slow:10,recon:12,nearsight:12,molly:10,flash:8,trapline:1.5}[u.type]||6;
    ctx.lineCap="round"; ctx.strokeStyle=u.type==="trapline"?"rgba(255,255,255,.95)":u.type==="wall"?(u.team==="atk"?"rgba(255,128,150,.85)":"rgba(95,205,225,.85)"):rgba(c,.55*(1-life*.5)); /* 壁はチームの色（攻め＝赤系、守り＝水色） */
    ctx.lineWidth=w; ctx.beginPath(); ctx.moveTo(u.x,u.y); ctx.lineTo(u.x2,u.y2); ctx.stroke();
    if (u.type==="trapline"){ const a=Math.atan2(u.y2-u.y,u.x2-u.x), s=Math.max(3,3.5*px); ctx.fillStyle=teamCol; ctx.strokeStyle="#fff"; ctx.lineWidth=1*px; for(const [x,y,k] of [[u.x,u.y,1],[u.x2,u.y2,-1]]){ ctx.save(); ctx.translate(x,y); ctx.rotate(a); ctx.fillRect(-s*.6-k*s*.3,-s,s*1.2,s*2); ctx.strokeRect(-s*.6-k*s*.3,-s,s*1.2,s*2); ctx.fillStyle=GOLD; ctx.fillRect(-s*.2,-s*.25,s*.4,s*.5); ctx.restore(); ctx.fillStyle=teamCol; } }
  } else if (u.type==="smoke"){ ctx.fillStyle=u.team==="atk"?"rgba(150,120,200,.92)":"rgba(90,150,190,.92)"; ctx.beginPath(); ctx.arc(u.x,u.y,R0,0,7); ctx.fill(); ctx.strokeStyle="rgba(255,255,255,.7)"; ctx.lineWidth=1.2*px; ctx.stroke(); }
  else if (u.type==="molly"){ ctx.fillStyle=rgba(c,.55-.2*life); ctx.beginPath(); ctx.arc(u.x,u.y,R0,0,7); ctx.fill(); }
  else if (u.type==="flash"){ const k=Math.min(1,(t-u.t)/1.5); ctx.fillStyle=rgba(c,.9*(1-k)); ctx.beginPath(); ctx.arc(u.x,u.y,6+k*R0,0,7); ctx.fill(); }
  else if (["stun","slow","suppress","nearsight"].includes(u.type)){ ctx.fillStyle=rgba(c,.22); ctx.strokeStyle=rgba(c,.9); ctx.lineWidth=2.5*px; if(u.type!=="stun") ctx.setLineDash([4*px,3*px]); ctx.beginPath(); ctx.arc(u.x,u.y,R0>900?0:R0,0,7); ctx.fill(); ctx.stroke(); }
  else if (u.type==="recon"||u.type==="drone"){ const rr=R0>900?0:Math.min(1,(t-u.t)/0.6)*R0; ctx.strokeStyle=rgba(c,.9); ctx.lineWidth=2*px; ctx.fillStyle=rgba(c,.1);
    if(rr){ctx.beginPath(); ctx.arc(u.x,u.y,rr,0,7); ctx.fill(); ctx.stroke();} if(!drawObj(u,u.x,u.y,px,teamCol)){ ctx.fillStyle=rgba(c,1); ctx.beginPath(); ctx.arc(u.x,u.y,3.5,0,7); ctx.fill(); } }
  else if (u.type==="heal"||u.type==="revive"){ ctx.fillStyle=rgba(c,.3); ctx.beginPath(); ctx.arc(u.x,u.y,R0,0,7); ctx.fill(); ctx.fillStyle=rgba(c,1); ctx.fillRect(u.x-1.5,u.y-6,3,12); ctx.fillRect(u.x-6,u.y-1.5,12,3); }
  else if (u.type==="slowtrap"){ const rr=R(), on=leashOk(u,t,rr), trig=on&&rr.players.some(p=>p.team!==u.team&&!isDead(p,t)&&(()=>{const q=posAt(p,t);return Math.hypot(q.x-u.x,q.y-u.y)<=R0;})());
    if (trig){ ctx.fillStyle=rgba(c,.28); ctx.strokeStyle=rgba(c,.9); ctx.lineWidth=1.5*px; ctx.beginPath(); ctx.arc(u.x,u.y,R0,0,7); ctx.fill(); ctx.stroke(); }
    else if (u.owner===S.sel||i===S.selUtil){ ctx.strokeStyle=rgba(c,.45); ctx.setLineDash([2*px,3*px]); ctx.lineWidth=1*px; ctx.beginPath(); ctx.arc(u.x,u.y,R0,0,7); ctx.stroke(); ctx.setLineDash([]); }
    if(!drawObj(u,u.x,u.y,px,teamCol,on?1:.35)){ ctx.globalAlpha=on?1:.3; drawTypeIcon(u.type,u.x,u.y,Math.max(3.5,4.5*px),px,teamCol); ctx.globalAlpha=1; } }
  else if (u.type==="anchor"){ if (u.owner===S.sel||i===S.selUtil||t-u.t<3){ ctx.strokeStyle=rgba(c,.5); ctx.setLineDash([4*px,4*px]); ctx.lineWidth=1.2*px; ctx.beginPath(); ctx.arc(u.x,u.y,R0,0,7); ctx.stroke(); ctx.setLineDash([]); }
    drawObj(u,u.x,u.y,px,teamCol)||drawTypeIcon(u.type,u.x,u.y,Math.max(3.5,4.5*px),px,teamCol); }
  else if (u.type==="cam"||u.type==="turret"){ if(u.owner===S.sel||i===S.selUtil){ ctx.strokeStyle=rgba(teamCol==="#ff5a5f"?[255,90,95]:[62,199,194],.35); ctx.setLineDash([2*px,3*px]); ctx.lineWidth=1*px; ctx.beginPath(); if(u.dir!=null){ ctx.moveTo(u.x,u.y); ctx.arc(u.x,u.y,R0,u.dir-Math.PI/2,u.dir+Math.PI/2); ctx.closePath(); } else ctx.arc(u.x,u.y,R0,0,7); ctx.stroke(); ctx.setLineDash([]); }
    drawObj(u,u.x,u.y,px,teamCol)||drawTypeIcon(u.type,u.x,u.y,Math.max(3.5,4.5*px),px,teamCol); }
  else drawObj(u,u.x,u.y,px,teamCol)||drawTypeIcon(u.type,u.x,u.y,Math.max(3.5,4.5*px),px,teamCol);
  const showLbl=u.n&&(S.opt.ulabel||u.owner===S.sel||i===S.selUtil);
  if (showLbl){ ctx.font=`600 ${Math.max(9,10*px)}px system-ui`; ctx.textAlign="center"; ctx.textBaseline="top";
    const lx=line?(u.x+u.x2)/2:u.x, ly=line?(u.y+u.y2)/2+6:u.y+(R0<900&&["smoke","molly","stun","slow","heal","suppress","nearsight"].includes(u.type)?Math.min(R0,40)*0.2:9);
    ctx.fillStyle="#fff"; ctx.fillText(u.n,lx,ly); }
  ctx.restore(); if(i>=0) drawCastFx(u,i,t,px,utilAnchor(u),u.owner===S.sel||i===S.selUtil); ctx.save();
  if (i===S.selUtil){ ctx.strokeStyle=getCss("--acc"); ctx.lineWidth=2*px; ctx.setLineDash([]); ctx.beginPath(); ctx.arc(line?(u.x+u.x2)/2:u.x,line?(u.y+u.y2)/2:u.y,Math.min(R0,40)+4,0,7); ctx.stroke(); }
  ctx.restore();
}
function drawFace(p,x,y,rr,gray){
  ctx.save(); ctx.beginPath(); ctx.arc(x,y,rr,0,7); ctx.clip();
  const f=faceOf(p.ag);
  if (gray) ctx.filter="grayscale(1)";
  if (f&&f.face!=null&&SHEET.complete) ctx.drawImage(SHEET,(f.face%7)*64,Math.floor(f.face/7)*64,64,64,x-rr,y-rr,rr*2,rr*2);
  else if (f&&f.img){ const im=imgFor(f.img); if(im.complete) ctx.drawImage(im,x-rr,y-rr,rr*2,rr*2); }
  else { ctx.fillStyle=p.color; ctx.fillRect(x-rr,y-rr,rr*2,rr*2); ctx.fillStyle="#111"; ctx.font=`700 ${Math.round(rr*.8)}px system-ui`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText((p.name||"?").slice(0,2),x,y+.5); }
  ctx.restore();
}
function drawTimeline(){
  const dpr=window.devicePixelRatio||1, r=R(), w=tl.width/dpr, D=totalDur(), t0=T0();
  tctx.setTransform(dpr,0,0,dpr,0,0); tctx.clearRect(0,0,w,tl.height/dpr);
  const X=t=>8+(w-16)*(t-t0)/(D-t0);
  tctx.fillStyle="#1f2430"; tctx.fillRect(8,22,w-16,22);
  tctx.fillStyle="rgba(62,199,194,.12)"; tctx.fillRect(X(t0),22,X(0)-X(t0),22);
  const pl=effPlant(r);
  if (pl){ tctx.fillStyle="rgba(255,59,59,.16)"; tctx.fillRect(X(pl.t),22,X(D)-X(pl.t),22); }
  phases().forEach(ph=>{ const x0=X(ph.t); tctx.fillStyle="rgba(255,255,255,.28)"; tctx.fillRect(x0,18,2,30);  });
  tctx.textAlign="center"; tctx.fillStyle="#8a91a1"; tctx.font="10px system-ui";
  for(let s=Math.ceil(t0/5)*5;s<=D;s+=5){ const x=X(s); tctx.fillRect(x,44,1,s%10?3:6); if(s%10===0) tctx.fillText(s+"s",x,60); }
  const EDIT=document.body.classList.contains("edit")&&S.mode!=="macro";
  tctx.fillStyle=getCss("--acc"); if(EDIT) for(const n of r.notes) tctx.fillRect(X(n.t)-1,2,2,14);
  if(EDIT) r.utils.forEach(u=>{ tctx.fillStyle=u.team==="atk"?"rgba(255,90,95,.55)":"rgba(62,199,194,.55)"; tctx.fillRect(X(u.t),24,Math.max(2,X(Math.min(u.t+u.dur,D))-X(u.t)),3); });
  const c=r.auto?combat():{kills:[]};
  for(const k of (r.auto?c.kills:r.players.filter(p=>p.death!=null).map(p=>({t:p.death,victim:p.id})))){ const v=r.players.find(p=>p.id===k.victim); tctx.fillStyle=v?v.color:"#fff"; tctx.font="700 11px system-ui"; tctx.fillText("✕",X(k.t),20); }
  if (r.auto) for(const v of c.revs||[]){ tctx.fillStyle="#5fe08a"; tctx.font="700 11px system-ui"; tctx.fillText("✚",X(v.t),20); }
  const p=r.players.find(p=>p.id===S.sel);
  if (p){ sim(p).forEach(sg=>{ tctx.fillStyle=hexA(p.color,.35); tctx.fillRect(X(sg.t0),30,Math.max(2,X(sg.arrive)-X(sg.t0)),6); });
    for(const k of p.keys){ tctx.fillStyle=p.color; tctx.save(); tctx.translate(X(k.t),33); tctx.rotate(Math.PI/4); tctx.fillRect(-4,-4,8,8); tctx.restore(); } }
  if (pl){ tctx.fillStyle="#ff3b3b"; tctx.font="600 10px system-ui"; tctx.fillText("▼設置",X(pl.t),12); }
  if (r.auto && c.result){ tctx.fillStyle=c.result.win==="atk"?"#ff5a5f":"#3ec7c2"; tctx.fillRect(X(c.result.t)-1,18,3,30); }
  tctx.fillStyle="#fff"; tctx.fillRect(X(S.t)-1,0,2,48);
}
const phases=()=>[...(R().phases||[])].sort((a,b)=>a.t-b.t);
const phIndex=t=>{const a=phases();let k=-1;a.forEach((p,i)=>{if(p.t<=t+1e-6)k=i;});return k;};
function gotoPhase(i){const a=phases(); if(!a.length)return; i=Math.max(0,Math.min(a.length-1,i)); S.t=a[i].t; draw(); toast(a[i].name);}
const nameOf=id=>{const p=R().players.find(p=>p.id===id); return p?p.name:"?";};
function updateHud(){
  const r=R(), t=S.t, clk=$("clock"), sp=$("spike");
  if (t<0){ clk.textContent=`準備 ${Math.ceil(-t/CLOCK_K)}`; sp.textContent="守りはサイトへ移動可・攻めはバリア内"; }
  else if (effPlant(r) && t>=effPlant(r).t){ clk.textContent="設置済"; sp.textContent=`ボム残り ${(Math.max(0,45-(t-effPlant(r).t))/CLOCK_K).toFixed(1)}s`; }
  else { const left=Math.ceil(Math.max(0,r.duration-t)/CLOCK_K); clk.textContent=`${Math.floor(left/60)}:${String(Math.floor(left%60)).padStart(2,"0")}`; sp.textContent=""; }
  const alive=team=>r.players.filter(p=>p.team===team&&!isDead(p,t)).length;
  $("elapsed").innerHTML=`<span class="a">${alive("atk")}</span><small>生存</small><span class="d">${alive("def")}</span>${matchChip(r)}`; $("cntAtk").textContent=alive("atk")+" / "+r.players.filter(p=>p.team==="atk").length; $("cntDef").textContent=alive("def")+" / "+r.players.filter(p=>p.team==="def").length;
  const nn=[...r.notes].filter(n=>n.t<=t&&t-n.t<7).sort((a,b)=>b.t-a.t)[0];
  const el=$("noteNow");
  if (S.mode==="macro") el.style.display="none";
  else { // シミュレーションでは「誰がどこへ」「誰が何のスキル」だけを短く出す
    const ev=[];
    for(const p of r.players){ const d=deathOf(p), ks=effKeys(p,r); ks.forEach((k,i)=>{ if(i&&p.keys.includes(k)&&k.t<=t&&t-k.t<2.5&&(d==null||k.t<d)) ev.push({t:k.t,c:TEAMC[p.team],f:p.ag,s:`→ ${callout(k.x,k.y)}`}); }); }
    if (r.auto) for(const s of combat().says||[]){ if(s.t<=t&&t-s.t<2.5&&s.s!=="ボム設置"){ const o=r.players.find(p=>p.id===s.id); ev.push({t:s.t,c:TEAMC[o.team],f:o.ag,s:s.s}); } }
    for(const u of r.utils){ if(!u._void&&u.t<=t&&t-u.t<2.5){ const o=r.players.find(p=>p.id===u.owner); ev.push({t:u.t,c:TEAMC[u.team],f:o?o.ag:null,u:1,s:`${u.n||TYPE_JA[u.type]||u.type}`}); } }
    const pl=effPlant(r); if (pl&&pl.t<=t&&t-pl.t<3) ev.push({t:pl.t,c:"#ff3b3b",s:"ボム設置"});
    ev.sort((a,b)=>b.t-a.t);
    if(ev.length){el.style.display="block";el.innerHTML=ev.slice(0,5).map(e=>`<div style="color:${e.u?"#fff":e.c}">${e.f?faceHtml(e.f,"face mini",`border-color:${e.c}`):""}${e.u?"✦ ":""}${esc(e.s)}</div>`).join("");} else el.style.display="none"; }
  document.querySelectorAll(".plist .p").forEach(d=>{const p=r.players.find(x=>x.id===d.dataset.id); if(p) d.classList.toggle("deadp",isDead(p,t));});
  const pi=phIndex(t); document.querySelectorAll("#phChips .chip").forEach(b=>b.classList.toggle("on",+b.dataset.i===pi));
  $("btnPlay").textContent=S.playing?"❚❚":"▶";
  // キルフィードと結果
  const c=r.auto?combat():null, kills=c?c.kills:r.players.filter(p=>p.death!=null).map(p=>({t:p.death,victim:p.id,killer:null}));
  const shown=kills.concat(c&&c.revs?c.revs.map(v=>({t:v.t,rev:1,victim:v.id,killer:v.by!==v.id?v.by:null})):[]).sort((a,b)=>a.t-b.t).filter(k=>k.t<=t).slice(-6);
  $("feed").innerHTML=shown.map(k=>{const v=r.players.find(p=>p.id===k.victim), kl=k.killer&&r.players.find(p=>p.id===k.killer);
    if (k.rev) return `<div title="${fmtE(k.t)} 復活 ${esc(v.name)}">${kl?faceHtml(kl.ag,"face",`border-color:${TEAMC[kl.team]}`):""}<span class="kx rv">✚</span>${faceHtml(v.ag,"face",`border-color:${TEAMC[v.team]}`)}</div>`; // 復活：起こした人 ✚ 起きた人
    return `<div title="${fmtE(k.t)} ${kl?esc(kl.name)+" → ":""}${esc(v.name)}">${kl?gFace(kl)+`<span class="kx">✕</span>`:""}${gFace(v,true)}</div>`;}).join("");
  const res=$("result");
  if (c&&c.result&&t>=c.result.t){ res.style.display="block"; res.className=c.result.win; res.textContent=`${c.result.win==="atk"?"攻め":"守り"}の勝利（${c.result.why}）`; } else res.style.display="none";
  if (S.mode==="macro") macroHud();
}

// ===== パネル =====
document.documentElement.style.setProperty("--sheet",`url(${SHEET_URL})`);
function faceHtml(ag,cls="face",extra="",label=null){
  const f=faceOf(ag), a=label?{n:label}:agentDef(ag);
  if (f&&f.face!=null) return `<span class="${cls}" style="background-position:${(f.face%7)/6*100}% ${Math.floor(f.face/7)/3*100}%;${extra}"></span>`;
  if (f&&f.img) return `<span class="${cls}" style="background-image:url(${f.img});background-size:cover;${extra}"></span>`;
  return `<span class="${cls} noface" style="${extra}">${esc((a?a.n:"?").slice(0,2))}</span>`;
}
function renderPanels(){
  if (S.mode==="macro"){ renderPhases(); renderMacro(); return; }
  const r=R(), rs=$("roundSel"); rs.innerHTML="";
  // 1試合通しのラウンドは試合の中の番号で並べ、ふつうのラウンドとは分けて出す（行き来は一番下の項目）
  { const inM=!!r.mt, mid=inM?r.mt.id:null; let n=0, other=-1; S.rounds.forEach((x,i)=>{ if((x.map||"arcade")!==MAP.id) return; if(!!x.mt!==inM||(inM&&x.mt.id!==mid)){ other=i; return; } const o=document.createElement("option");o.value=i;o.textContent=inM?`R${x.mt.n}`:`R${++n}`;rs.appendChild(o);});
    if (other>=0){ const o=document.createElement("option"); o.value=other; o.textContent=inM?"1ラウンド":"試合"; rs.appendChild(o); } rs.value=S.ri; }
  $("mapSel").value=MAP.id;
  $("roundName").value=r.name; $("btnMacro").textContent=planLabel(r)||r.name||"プランを選ぶ"; $("dur").value=r.duration; $("mspd").value=r.speed||30; $("buy").value=r.buy??30; $("optAuto").checked=!!r.auto;
  const US=(r.auto&&S.mode!=="macro")?(combat().ultStart||null):null; // ラウンド開始時のウルトポイント
  const LDm=(r.auto&&S.mode!=="macro")?(combat().load||null):null; // 武器とアーマー
  for (const tm of ["atk","def"]){ const b=$(tm==="atk"?"ecoAtk":"ecoDef"); if(b){ b.textContent=LDm?BUY_JA[(r.eco&&r.eco[tm])||"full"]:""; b.disabled=!!r.load; /* 1試合通しのラウンドは買い方が試合の流れで決まる */
    b.onclick=()=>{ const order=["full","force","eco","pistol"], cur=(r.eco&&r.eco[tm])||"full"; r.eco={...(r.eco||{}),[tm]:order[(order.indexOf(cur)+1)%order.length]}; save(); renderPanels(); draw(); toast((tm==="atk"?"攻め":"守り")+"："+BUY_JA[r.eco[tm]]); }; } }
  for (const team of ["atk","def"]){
    const box=$(team+"List"); box.innerHTML="";
    r.players.filter(p=>p.team===team).forEach(p=>{
      const d=document.createElement("div"); d.className="p"+(S.sel===p.id?" sel":""); d.dataset.id=p.id;
      d.innerHTML=`${faceHtml(p.ag,"face",`border-color:${TEAMC[p.team]}`)}<span class="pn">${esc(p.name)}</span>${US&&US[p.id]!=null?(US[p.id]>=ultCost(p)?`<span class="ultp full">ULT</span>`:`<span class="ultp" title="ウルトポイント">${US[p.id]}/${ultCost(p)}</span>`):""}<span class="role">${LDm&&LDm[p.id]?esc(WEAPONS[LDm[p.id].w].ja):esc(p.role)}</span>`;
      d.onclick=()=>{S.sel=S.sel===p.id?null:p.id; if(S.tool.startsWith("ab:")) S.tool="move"; renderPanels();draw();};
      box.appendChild(d);
    });
  }
  renderSel(); renderUtils(); renderNotes(); renderPlant(); renderPhases();
}
function renderSel(){
  const r=R(), p=r.players.find(p=>p.id===S.sel), el=$("selInfo");
  if(!p){el.className="muted";el.innerHTML="選手をクリックして選択";return;}
  el.className="";
  const ag=agentDef(p.ag), segs=sim(p);
  const ld=(r.auto&&S.mode!=="macro")?(combat().load||{})[p.id]:null;
  el.innerHTML=`<div class="row"><b style="color:${TEAMC[p.team]}">${esc(p.name)}</b><span class="muted">${esc(p.role)}${ld?"・"+esc(WEAPONS[ld.w].ja)+(ld.ar!=="none"?"・"+ARMOR[ld.ar].ja+"アーマー":""):""}</span><button id="btnPick" style="margin-left:auto">キャラを変える</button></div>
    <div id="pickBox" class="pick" hidden></div>
    ${ag?`<h2>スキル（押してから地図をクリック／線はドラッグ）</h2><div class="abs">${ag.ab.map((a,i)=>`<button data-ab="${i}" class="${S.tool==="ab:"+i?"on":""}" title="${TYPE_JA[a.type]||a.type}・${a.dur>=300?"ラウンド中ずっと":a.dur+"秒"}"><b>${esc(a.k)}</b> ${esc(a.n)}<small>${esc(TYPE_JA[a.type]||"")}</small></button>`).join("")}</div>`:""}
    <div class="row"><button id="btnKey">この時刻で止まる</button><button id="btnDeath">${p.death!=null?`手動の死亡を取消（${fmtE(p.death)}）`:"この時刻で死亡にする"}</button></div>
    <h2>移動指示</h2><div class="list">
    <div class="item"><span class="t" data-t="${p.keys[0].t}">${fmtE(p.keys[0].t)}</span><span class="muted">初期位置</span></div>
    ${segs.map((sg,i)=>`<div class="item"><span class="t" data-t="${sg.t0}">${fmtE(sg.t0)}</span><span class="muted">移動 → ${fmtE(sg.arrive)} 着</span><button class="x" data-i="${i+1}">✕</button></div>`).join("")}</div>`;
  $("btnPick").onclick=()=>{const b=$("pickBox"); b.hidden=!b.hidden; if(!b.hidden) b.innerHTML=pickerHtml(p);
    b.querySelectorAll("[data-ag]").forEach(x=>x.onclick=()=>{ p.ag=x.dataset.ag; const a=agentDef(p.ag); p.name=a.n; p.role=a.role; S.tool="move"; save(); renderPanels(); draw(); }); };
  el.querySelectorAll(".abs button").forEach(b=>b.onclick=()=>setTool(S.tool==="ab:"+b.dataset.ab?"move":"ab:"+b.dataset.ab));
  $("btnKey").onclick=()=>{const q=posAt(p,S.t);setKey(p,S.t,q.x,q.y);renderSel();draw();};
  $("btnDeath").onclick=()=>{p.death=p.death!=null?null:Math.round(S.t*2)/2;save();renderPanels();draw();};
  el.querySelectorAll(".t").forEach(s=>s.onclick=()=>{S.t=+s.dataset.t;draw();});
  el.querySelectorAll(".x").forEach(b=>b.onclick=()=>{p.keys.splice(+b.dataset.i,1);save();renderSel();draw();});
}
function pickerHtml(p){
  const used=new Set(R().players.filter(x=>x.team===p.team&&x!==p).map(x=>x.ag));
  const groups=[...ROLE_LIST,"その他"];
  return groups.map(g=>{ const ks=allAgentKeys().filter(k=>{const a=agentDef(k); return g==="その他"?!ROLE_LIST.includes(a.role):a.role===g;}); if(!ks.length) return "";
    return `<div class="pg"><div class="muted">${g}</div><div class="pgrid">${ks.map(k=>`<button data-ag="${k}" class="pa ${p.ag===k?"on":""} ${used.has(k)?"used":""}" title="${esc(agentDef(k).n)}">${faceHtml(k,"face")}<span>${esc(agentDef(k).n)}</span></button>`).join("")}</div></div>`; }).join("");
}
function renderUtils(){
  const r=R(), box=$("utilList");
  box.innerHTML=r.utils.length?"":`<div class="muted">なし</div>`;
  r.utils.map((u,i)=>[u,i]).sort((a,b)=>a[0].t-b[0].t).forEach(([u,i])=>{
    const d=document.createElement("div"); d.className="item"; if(i===S.selUtil) d.style.outline="1px solid var(--acc)";
    const owner=r.players.find(p=>p.id===u.owner);
    d.innerHTML=`<span class="t">${fmtE(u.t)}</span><span class="un" style="color:${u.team==="atk"?"var(--atk)":"var(--def)"}" title="${esc((owner?owner.name+"：":"")+(u.n||TYPE_JA[u.type]))}">${owner?esc(owner.name)+"・":""}${esc(u.n||TYPE_JA[u.type]||u.type)}</span>
      <input type="number" value="${u.dur}" min="0.5" max="300" step="0.5" style="width:64px" title="持続秒">s<button class="x">✕</button>`;
    d.querySelector(".t").onclick=()=>{S.t=u.t;S.selUtil=i;renderUtils();draw();};
    d.querySelector("input").onchange=e=>{u.dur=Math.max(0.5,+e.target.value||1);save();draw();};
    d.querySelector(".x").onclick=()=>{r.utils.splice(i,1);S.selUtil=-1;save();renderUtils();draw();};
    box.appendChild(d);
  });
}
function renderNotes(){
  const r=R(), box=$("noteList"); box.innerHTML="";
  r.notes.map((n,i)=>[n,i]).sort((a,b)=>a[0].t-b[0].t).forEach(([n,i])=>{
    const d=document.createElement("div"); d.className="item";
    d.innerHTML=`<span class="t">${fmtE(n.t)}</span><span>${esc(n.text)}</span><button class="x">✕</button>`;
    d.querySelector(".t").onclick=()=>{S.t=n.t;draw();};
    d.querySelector(".x").onclick=()=>{r.notes.splice(i,1);save();renderNotes();draw();};
    box.appendChild(d);
  });
}
function renderPlant(){
  const r=R(), el=$("plantInfo");
  el.innerHTML=r.plant?`ボム設置 ${fmtE(r.plant.t)} <button id="btnUnplant">取消</button>`:"ボム未設置（ツール「ボム設置」で地図をクリック）";
  const b=$("btnUnplant"); if(b) b.onclick=()=>{r.plant=null;save();renderPlant();draw();};
}
function renderPhases(){
  const a=phases(), box=$("phList"); box.innerHTML="";
  a.forEach(ph=>{ const d=document.createElement("div"); d.className="item";
    d.innerHTML=`<input type="number" value="${ph.t}" min="-45" max="145" step="0.5" style="width:58px"><input value="${esc(ph.name)}" style="flex:1"><button class="x">✕</button>`;
    const [ti,ni]=d.querySelectorAll("input");
    ti.onchange=()=>{ph.t=Math.max(T0(),+ti.value||0);save();renderPhases();draw();};
    ni.onchange=()=>{ph.name=ni.value||ph.name;save();renderPhases();draw();};
    d.querySelector(".x").onclick=()=>{R().phases.splice(R().phases.indexOf(ph),1);save();renderPhases();draw();};
    box.appendChild(d); });
  const chips=$("phChips"); chips.innerHTML="";
  a.forEach((ph,i)=>{const b=document.createElement("button");b.className="chip";b.dataset.i=i;b.textContent=ph.name.split("：")[0];b.title=ph.name;b.onclick=()=>gotoPhase(i);chips.appendChild(b);});
}

// ===== ダイアログ：マクロ選択 =====
function openDlg(html){ $("dlgBody").innerHTML=html; $("dlg").style.display="grid"; }
const closeDlg=()=>{$("dlg").style.display="none";};
$("dlgClose").onclick=closeDlg;
$("dlg").onclick=e=>{ if(e.target.id==="dlg") closeDlg(); };
const srcHtml=p=>`<span class="basis ${p.basis==="出典あり"?"ok":"mix"}">${esc(p.basis==="スモークのみ出典"?"スモーク出典":(p.basis||"組み立て"))}</span><details class="src" onclick="event.stopPropagation()"><summary>根拠</summary>${esc(p.basisNote||"")}<br>${esc(MOVE_NOTE)}<br>${esc(MOVE_NOTE2)}<br>${MAPD.agentNote?esc(MAPD.agentNote)+"<br>":""}${MAPD.lineupNote?esc(MAPD.lineupNote)+"<br>":""}${esc(TRAP_NOTE)}<br>${[...(p.src||[]),...(MAPD.lineupSrc||[])].map(x=>x.u?`<a href="${x.u}" target="_blank" rel="noopener">${esc(x.l)}</a>`:`<span>${esc(x.l)}</span>`).join(" ・ ")}</details>`;
function openMacro(){
  const r=R(), cur=r.plan||{};
  openDlg(`<h3>マクロ（定石）からラウンドを作る</h3>
   <p class="muted">攻めと守りのプランを選ぶと、選手のキャラとロールに合わせて動き・スキル・展開の区切りを自動で組み立てます。「出典あり」は解説記事や試合分析に載っている形、「組み立て」は解説の原則を組み合わせて作った形です。どちらも、立ち位置や秒数はこのマップ画像に合わせて当てはめた推定です。</p>
   <div class="cols"><div><h2>攻めのプラン</h2>${ATTACK_PLANS.map((p,i)=>`<label class="plan"><input type="radio" name="ap" value="${i}" ${p.id===(cur.atk||ATTACK_PLANS[0].id)?"checked":""}><b>${esc(p.name)}</b><span>${esc(p.desc)}</span><em>狙い: ${p.site}サイト・設置 ${fmtE(p.plant.t)}</em>${srcHtml(p)}</label>`).join("")}</div>
   <div><h2>守りのプラン</h2>${DEF_PLANS.map((p,i)=>`<label class="plan"><input type="radio" name="dp" value="${i}" ${p.id===(cur.def||DEF_PLANS[0].id)?"checked":""}><b>${esc(p.name)}</b><span>${esc(p.desc)}</span>${srcHtml(p)}</label>`).join("")}
   <h2>オプション</h2><label class="muted"><input type="checkbox" id="mKeep" checked> 今のラウンドのキャラ構成を使う</label><br>
   <label class="muted">準備時間 <select id="mBuy"><option value="30">30秒</option><option value="45">45秒（ピストル）</option></select></label></div></div>
   <div class="row" style="justify-content:flex-end"><button id="mReplace">今のラウンドを置き換え</button><button id="mNew" class="on">新しいラウンドとして作成</button></div>`);
  $("mBuy").value=r.buy??30;
  const make=()=>{ const ap=ATTACK_PLANS[+document.querySelector("input[name=ap]:checked").value], dp=DEF_PLANS[+document.querySelector("input[name=dp]:checked").value];
    const lu=$("mKeep").checked?lineupOf(R()):lineupFor(); return buildRound(ap,dp,lu,+$("mBuy").value); };
  $("mNew").onclick=()=>{ const nr=make(); S.rounds.push(nr); S.ri=S.rounds.length-1; afterRoundChange(); closeDlg(); toast("ラウンドを作成しました"); };
  $("mReplace").onclick=()=>{ const nr=make(); S.rounds[S.ri]=nr; afterRoundChange(); closeDlg(); toast("ラウンドを置き換えました"); };
}
function afterRoundChange(){ if((R().map||"arcade")!==MAP.id){ useMap(R().map||"arcade"); resize(); } S.t=T0(); S.sel=null; S.selUtil=-1; S.tool="move"; save(); renderPanels(); draw(); }

// ===== ダイアログ：キャラ管理 =====
function openAgents(){
  openDlg(`<h3>キャラ管理</h3><p class="muted">キャラの追加、名前・ロール・顔・スキルの編集ができます。変更はこのブラウザに保存されます。</p>
    <div class="row"><button id="agAdd" class="on">＋ キャラを追加</button></div>
    <div class="pgrid big">${allAgentKeys().map(k=>`<button class="pa" data-ed="${k}">${faceHtml(k,"face")}<span>${esc(agentDef(k).n)}</span><small>${esc(agentDef(k).role)}${CFG.custom[k]?"・自作":CFG.ovr[k]?"・編集済":""}</small></button>`).join("")}</div>`);
  document.querySelectorAll("[data-ed]").forEach(b=>b.onclick=()=>editAgent(b.dataset.ed));
  $("agAdd").onclick=()=>{ const k="c_"+Date.now().toString(36); CFG.custom[k]={n:"新キャラ",role:"デュエリスト",ab:[A("C","スキルC","smoke"),A("Q","スキルQ","flash"),A("E","スキルE","recon"),A("X","アルティメット","buff")]}; saveCfg(); editAgent(k); };
}
function editAgent(k){
  const a=JSON.parse(JSON.stringify(agentDef(k))), isCustom=!!CFG.custom[k];
  const f=faceOf(k);
  openDlg(`<h3>${esc(a.n)} を編集</h3>
   <div class="row"><label>名前 <input id="eN" value="${esc(a.n)}"></label><label>ロール <select id="eR">${ROLE_LIST.map(r=>`<option ${r===a.role?"selected":""}>${r}</option>`).join("")}</select></label></div>
   <h2>顔</h2><div class="row">${faceHtml(k,"face big")}<button id="eUp">画像をアップロード</button><input type="file" id="eFile" accept="image/*" hidden>${!isCustom?`<button id="eFaceBtn">ティア表の顔から選ぶ</button>`:""}</div>
   <div id="eFaces" class="pgrid" hidden>${Array.from({length:28},(_,i)=>`<button class="pa" data-fi="${i}"><span class="face" style="background-position:${(i%7)/6*100}% ${Math.floor(i/7)/3*100}%"></span><small>${esc(agentDef(CFG.face[i])?.n||"")}</small></button>`).join("")}</div>
   <h2>スキル</h2><div id="eAbs">${a.ab.map((b,i)=>`<div class="abrow" data-i="${i}"><input class="k" value="${esc(b.k)}" style="width:40px"><input class="n" value="${esc(b.n)}"><select class="ty">${Object.keys(AT).map(t=>`<option value="${t}" ${t===b.type?"selected":""}>${AT[t].ja}</option>`).join("")}</select>
     <label class="muted">半径<input class="r" type="number" value="${b.r??""}" style="width:56px"></label><label class="muted">秒<input class="d" type="number" value="${b.dur}" step="0.5" style="width:56px"></label><label class="muted"><input class="ln" type="checkbox" ${b.shape==="line"?"checked":""}>線</label><button class="x">✕</button></div>`).join("")}</div>
   <div class="row"><button id="eAddAb">＋ スキルを追加</button></div>
   <div class="row" style="justify-content:flex-end">${isCustom?`<button id="eDel">このキャラを削除</button>`:`<button id="eReset">元に戻す</button>`}<button id="eBack">一覧へ</button><button id="eSave" class="on">保存</button></div>`);
  let img=a.img||null;
  const collect=()=>{ const ab=[...document.querySelectorAll(".abrow")].map(row=>{ const ty=row.querySelector(".ty").value; const o={k:row.querySelector(".k").value||"?",n:row.querySelector(".n").value||"スキル",type:ty,r:+row.querySelector(".r").value||AT[ty].r,dur:+row.querySelector(".d").value||AT[ty].dur};
      if(row.querySelector(".ln").checked||AT[ty].line) o.shape="line"; return o; });
    return {n:$("eN").value||a.n,role:$("eR").value,ab,...(img?{img}:{})}; };
  document.querySelectorAll(".abrow .x").forEach(b=>b.onclick=()=>b.parentElement.remove());
  $("eAddAb").onclick=()=>{ const cur=collect(); cur.ab.push(A("?","新スキル","smoke")); if(isCustom) CFG.custom[k]=cur; else CFG.ovr[k]=cur; saveCfg(); editAgent(k); };
  $("eUp").onclick=()=>$("eFile").click();
  $("eFile").onchange=e=>{ const file=e.target.files[0]; if(!file) return; const im=new Image(); im.onload=()=>{ const c=document.createElement("canvas"); c.width=c.height=96; const x=c.getContext("2d"); const s=Math.min(im.width,im.height); x.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,96,96); img=c.toDataURL("image/jpeg",.85);
      const cur=collect(); if(isCustom) CFG.custom[k]=cur; else CFG.ovr[k]=cur; saveCfg(); editAgent(k); }; im.src=URL.createObjectURL(file); };
  const fb=$("eFaceBtn"); if(fb) fb.onclick=()=>{ $("eFaces").hidden=!$("eFaces").hidden; };
  document.querySelectorAll("[data-fi]").forEach(b=>b.onclick=()=>{ const i=+b.dataset.fi, j=CFG.face.indexOf(k), prev=CFG.face[i]; CFG.face[i]=k; if(j>=0) CFG.face[j]=prev; else if(prev){} ; if(CFG.ovr[k]) delete CFG.ovr[k].img; saveCfg(); editAgent(k); draw(); });
  $("eSave").onclick=()=>{ const cur=collect(); if(isCustom) CFG.custom[k]=cur; else CFG.ovr[k]=cur; saveCfg(); syncNames(); toast("保存しました"); openAgents(); };
  $("eBack").onclick=openAgents;
  const del=$("eDel"); if(del) del.onclick=()=>{ if(del.dataset.arm){ delete CFG.custom[k]; saveCfg(); openAgents(); } else { del.dataset.arm=1; del.textContent="本当に削除？"; } };
  const rs=$("eReset"); if(rs) rs.onclick=()=>{ delete CFG.ovr[k]; saveCfg(); syncNames(); editAgent(k); };
}
function syncNames(){ for(const r of S.rounds) for(const p of r.players){ const a=agentDef(p.ag); if(a){p.name=a.n;p.role=a.role;} } save(); if(S.mode==="macro") buildMacro(); renderPanels(); draw(); }

// ===== 入力 =====
const HELP={move:"選手をドラッグすると、今の時刻に「そこへ移動」の指示が入ります。到着までの秒数が表示されます。",smoke:"地図をクリックしてスモークを置きます（選択中の選手のチーム）。",flash:"地図をクリックしてフラッシュを置きます。",molly:"地図をクリックして範囲ダメージを置きます。",spike:"地図をクリックすると、今の時刻でボム設置になります。"};
function curAbility(){ if(!S.tool.startsWith("ab:")) return null; const p=R().players.find(p=>p.id===S.sel), ag=agentDef(p&&p.ag); return ag?{p,a:ag.ab[+S.tool.slice(3)]}:null; }
const isLineAb=a=>a.shape==="line"||AT[a.type]?.line;
function setTool(tool){
  S.tool=tool; document.querySelectorAll("#tools button").forEach(x=>x.classList.toggle("on",x.dataset.tool===tool));
  const ca=curAbility();
  $("toolHelp").textContent=ca?`${ca.p.name}の${ca.a.n}（${TYPE_JA[ca.a.type]}）：${isLineAb(ca.a)?"地図上でドラッグして線を引きます":"地図をクリックして置きます"}。Escで解除。`:(HELP[tool]||"");
  cv.style.cursor=tool==="move"?"default":"crosshair"; renderSel();
}
$("tools").onclick=e=>{const b=e.target.closest("button");if(!b)return;setTool(b.dataset.tool);};
const COARSE=matchMedia("(pointer:coarse)").matches;
function hitPlayer(m){ let best=null,bd=Math.max(S.size+3,(COARSE?24:8)/view.s);
  for(const p of R().players){ if(isDead(p,S.t)) continue; const q=posAt(p,S.t), d=Math.hypot(q.x-m.x,q.y-m.y); if(d<bd){bd=d;best=p;} } return best; }
function mouse(e){const b=cv.getBoundingClientRect();return toMap(e.clientX-b.left,e.clientY-b.top);}
cv.addEventListener("pointerdown",e=>{
  const m=mouse(e), r=R();
  if (S.mode==="macro"){ const p=hitPlayer(m); S.sel=p&&S.sel!==p.id?p.id:null; renderMacro(); draw(); return; }
  if (S.tool==="move"){
    const p=hitPlayer(m);
    if (p){ S.sel=p.id; S.drag={id:p.id,pos:m,moved:false}; S.playing=false; cv.setPointerCapture(e.pointerId); renderPanels(); draw(); return; }
    const ui=r.utils.findIndex(u=>utilActive(u,S.t)&&(u.x2!=null?distSeg(m,u)<10:Math.hypot(u.x-m.x,u.y-m.y)<Math.max(12,Math.min(u.r||16,30))));
    S.selUtil=ui; if(ui<0) S.sel=null; renderPanels(); draw(); return;
  }
  if (S.tool==="spike"){ const s=snapWalk(m.x,m.y); r.plant={t:Math.round(S.t*2)/2,x:s.x,y:s.y}; save(); renderPlant(); draw(); toast("ボム設置を記録"); return; }
  const ca=curAbility();
  if (ca){ const u={type:ca.a.type,n:ca.a.n,r:ca.a.r,dur:ca.a.dur,t:Math.round(S.t*2)/2,team:ca.p.team,owner:ca.p.id,ab:ca.a.k,x:m.x,y:m.y};
    if (ca.a.type==="drone"||ca.a.mv){ const q=posAt(ca.p,S.t); u.mv=1; u.sx=Math.round(q.x); u.sy=Math.round(q.y); capDrone(u); }
    if (isLineAb(ca.a)){ S.draft={u:{...u,x2:m.x+1,y2:m.y}}; cv.setPointerCapture(e.pointerId); draw(); return; }
    u.user=1; r.utils.push(u); S.selUtil=r.utils.length-1; save(); renderUtils(); draw(); return; }
  const sp=r.players.find(p=>p.id===S.sel), team=sp?sp.team:"atk", ty=S.tool;
  r.utils.push({type:ty,n:{smoke:"スモーク",flash:"フラッシュ",molly:"範囲ダメージ"}[ty],x:m.x,y:m.y,r:AT[ty].r,t:Math.round(S.t*2)/2,dur:AT[ty].dur,team,owner:sp?sp.id:null,user:1}); S.selUtil=r.utils.length-1; save(); renderUtils(); draw();
});
cv.addEventListener("pointermove",e=>{ if(S.draft){const m=mouse(e);S.draft.u.x2=m.x;S.draft.u.y2=m.y;draw();return;} if(!S.drag) return; S.drag.pos=mouse(e); S.drag.moved=true; draw(); });
cv.addEventListener("pointerup",()=>{
  if(S.draft){ const u=S.draft.u; S.draft=null; if(Math.hypot(u.x2-u.x,u.y2-u.y)<8){u.x-=30;u.x2=u.x+60;u.y2=u.y;} const r=R(); u.user=1; r.utils.push(u); S.selUtil=r.utils.length-1; save(); renderUtils(); draw(); return; }
  if(!S.drag) return; const d=S.drag; S.drag=null;
  if (d.moved){ const p=R().players.find(p=>p.id===d.id), init=S.t<=p.keys[0].t; setKey(p,S.t,d.pos.x,d.pos.y);
    toast(init?`${p.name}: 初期位置を変更`:`${p.name}: ${fmtE(Math.round(S.t*2)/2)} に移動開始`); renderSel(); }
  draw();
});
let tlDrag=false;
function tlSeek(e){const b=tl.getBoundingClientRect(), f=(e.clientX-b.left-8)/(b.width-16), t0=T0(); S.t=Math.max(t0,Math.min(totalDur(),t0+f*(totalDur()-t0))); draw();}
tl.addEventListener("pointerdown",e=>{tlDrag=true;S.playing=false;tl.setPointerCapture(e.pointerId);tlSeek(e);});
tl.addEventListener("pointermove",e=>{if(tlDrag)tlSeek(e);});
tl.addEventListener("pointerup",()=>tlDrag=false);
let last=performance.now();
function togglePlay(){ if(!S.playing&&S.t>=totalDur()) S.t=T0(); S.playing=!S.playing; last=performance.now(); draw(); }
$("btnPlay").onclick=togglePlay;
$("btnBack").onclick=()=>{S.t=Math.max(T0(),S.t-1);draw();};
$("btnFwd").onclick=()=>{S.t=Math.min(totalDur(),S.t+1);draw();};
$("btnPrevPh").onclick=()=>{const i=phIndex(S.t), a=phases(); gotoPhase(a[i]&&S.t-a[i].t>1.5?i:i-1);};
$("btnNextPh").onclick=()=>gotoPhase(phIndex(S.t)+1);
$("btnAddPh").onclick=()=>{R().phases=R().phases||[];R().phases.push({t:Math.round(S.t*2)/2,name:`展開${R().phases.length+1}`});save();renderPhases();draw();};
$("speed").onchange=e=>S.speed=+e.target.value;
$("optSize").oninput=e=>{S.size=+e.target.value;draw();};
$("viewSel").onchange=e=>{S.view=e.target.value;cam.snap=true;draw();};
$("dur").onchange=e=>{R().duration=Math.max(20,Math.min(145,+e.target.value||100));save();draw();};
$("mspd").onchange=e=>{R().speed=Math.max(5,Math.min(80,+e.target.value||30));save();renderSel();draw();};
$("buy").onchange=e=>{const r=R(),nb=+e.target.value,ob=r.buy??30; r.players.forEach(p=>{p.keys.forEach(k=>{if(k.t===-ob)k.t=-nb; else if(k.t===-ob+1)k.t=-nb+1;});}); (r.phases||[]).forEach(ph=>{if(ph.t===-ob)ph.t=-nb;}); r.buy=nb; save(); S.t=Math.max(S.t,T0()); renderPanels(); draw();};
$("optAuto").onchange=e=>{R().auto=e.target.checked;save();draw();};
$("btnSeed").onclick=()=>{if(R().mt){toast("1試合通しのラウンドは判定し直せません");return;}R().seed=(R().seed||1)+1;save();draw();const c=combat();toast(c.result?`別の展開：${c.result.win==="atk"?"攻め":"守り"}の勝利（${c.result.why}）`:"別の展開で判定しました");};
$("btnNote").onclick=()=>{const v=$("noteText").value.trim(); if(!v)return; R().notes.push({t:Math.round(S.t*2)/2,text:v}); $("noteText").value=""; save(); renderNotes(); draw();};
$("noteText").onkeydown=e=>{if(e.key==="Enter")$("btnNote").click();};
for (const k of Object.keys(S.opt)){ const el=$("opt"+k[0].toUpperCase()+k.slice(1)); if(el) el.onchange=e=>{S.opt[k]=e.target.checked;draw();}; }
$("roundSel").onchange=e=>{S.ri=+e.target.value;afterRoundChange();};
$("roundName").onchange=e=>{R().name=e.target.value;save();$("btnMacro").textContent=planLabel(R())||R().name;};
$("btnMacro").onclick=openMacro;
function switchMap(id){
  S.playing=false; S.sel=null;
  if (S.mode==="macro"){ useMap(id); buildMacro(); S.t=T0(); renderPanels(); resize(); return; }
  let i=S.rounds.findIndex(r=>(r.map||"arcade")===id);
  if (i<0){ const lu=lineupCarry(lineupOf(R()),id); useMap(id); S.rounds.push(buildRound(ATTACK_PLANS[0],DEF_PLANS[0],lu,30)); i=S.rounds.length-1; }
  S.ri=i; afterRoundChange(); toast(`${MAPS[id].name}に切り替えました`);
}
$("mapSel").innerHTML=MAP_ORDER.map(k=>`<option value="${k}">${MAPS[k].name}</option>`).join("");
$("mapSel").onchange=e=>switchMap(e.target.value);
$("btnAgents").onclick=openAgents;
$("btnNewRound").onclick=()=>{S.rounds.push(blankRound(`ラウンド${S.rounds.length+1}`,lineupOf(R())));S.ri=S.rounds.length-1;afterRoundChange();};
$("btnDupRound").onclick=()=>{const c=JSON.parse(JSON.stringify(R()));delete c.mt;c.name+="（コピー）";S.rounds.splice(S.ri+1,0,c);S.ri++;afterRoundChange();};
$("btnDelRound").onclick=()=>{ if(S.rounds.length<=1){toast("最後のラウンドは削除できません");return;}
  const b=$("btnDelRound"); if(!b.dataset.arm){b.dataset.arm=1;b.textContent="本当に削除？";setTimeout(()=>{delete b.dataset.arm;b.textContent="削除";},2500);return;}
  delete b.dataset.arm; b.textContent="削除"; S.rounds.splice(S.ri,1);S.ri=Math.max(0,S.ri-1);afterRoundChange();};
$("btnExport").onclick=()=>{openDlg(`<h3>書き出し（JSON）</h3><p class="muted">コピーして保存してください。「読み込み」で戻せます。自作キャラも含まれます。</p><textarea id="dlgText" readonly></textarea><div class="row"><button id="dlgCopy" class="on">コピー</button><span class="muted" id="dlgMsg"></span></div>`);
  $("dlgText").value=JSON.stringify({rounds:S.rounds,cfg:CFG});
  $("dlgCopy").onclick=async()=>{try{await navigator.clipboard.writeText($("dlgText").value);$("dlgMsg").textContent="コピーしました";}catch(_){$("dlgText").select();$("dlgMsg").textContent="選択しました。Ctrl+C / ⌘C でコピーしてください";}};};
$("btnImport").onclick=()=>$("fileImport").click();
$("fileImport").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!d.rounds?.length)throw 0; if(d.cfg){Object.assign(CFG,d.cfg);saveCfg();} S.rounds=d.rounds;S.ri=0;afterRoundChange();toast("読み込みました");}catch(_){toast("読み込めないファイルです");} e.target.value="";};
document.addEventListener("keydown",e=>{
  if (["INPUT","SELECT","TEXTAREA"].includes(e.target.tagName)) return;
  if (e.code==="Space"){e.preventDefault();togglePlay();}
  else if (e.key==="Escape"){ if($("dlg").style.display==="grid") closeDlg(); else setTool("move"); }
  else if (e.key==="]") $("btnNextPh").click();
  else if (e.key==="[") $("btnPrevPh").click();
  else if (e.key==="ArrowLeft"){S.t=Math.max(T0(),S.t-1);draw();}
  else if (e.key==="ArrowRight"){S.t=Math.min(totalDur(),S.t+1);draw();}
  else if ((e.key==="Delete"||e.key==="Backspace")&&S.selUtil>=0&&S.mode!=="macro"){R().utils.splice(S.selUtil,1);S.selUtil=-1;save();renderUtils();draw();}
});
function loop(now){
  const dt=Math.min(.1,(now-last)/1000); last=now;
  cutTick();
  if (S.playing){ const before=phIndex(S.t), prevT=S.t; S.slowK=(S.slowK??1)+(slowTarget(S.t)-(S.slowK??1))*Math.min(1,dt*8); S.t+=dt*S.speed*S.slowK;
    if ($("optPhStop").checked){ const a=phases(), nx=a[before+1]; if(nx&&S.t>=nx.t){S.t=nx.t;S.playing=false;toast(`次は ${nx.name}`);} }
    if (S.mode==="macro"&&$("optStepStop").checked){ const nx=(S.mrd._steps||[]).find(st=>st.t>prevT+1e-6&&st.t<=S.t); if(nx){S.t=nx.t;S.playing=false;toast(nx.plain);} }
    if(S.t>=totalDur()){S.t=totalDur();S.playing=false; matchOnEnd(); } draw(); }
  requestAnimationFrame(loop);
}
function start(){
  load(); useMap(R().map||"arcade"); S.t=T0(); $("toolHelp").textContent=HELP.move;
  window.addEventListener("resize",resize);
  renderPanels(); resize(); requestAnimationFrame(loop);
  const q=new URLSearchParams(location.search); if(q.get("ultmid")) S._ultMid=1; if(q.get("ultfull")) S._ultFull=1; if(q.has("paths")) S.opt.paths=true; if(q.has("map")&&!q.has("mode")) switchMap(q.get("map")); if(q.get("rp")){ const [m,a,d,sd]=q.get("rp").split("|"); switchMap(m); const rr=buildRound(ATTACK_PLANS.find(p=>p.id===a)||ATTACK_PLANS[0],DEF_PLANS.find(p=>p.id===d)||DEF_PLANS[0],lineupFor(),30); rr.seed=+sd||1; S.rounds=[rr]; S.ri=0; S.ver++; } if(q.has("t")){S.t=+q.get("t");S.sel=q.get("sel");if(q.get("view"))S.view=q.get("view");renderPanels();draw();}
  if(q.has("play")){ S.playing=true; last=performance.now(); }
  if(q.has("batch")){ const out=[]; const save0=S.rounds;
    for(const ap of ATTACK_PLANS) for(const dp of DEF_PLANS){ const rr=buildRound(ap,dp,lineupFor(),30); S.rounds=[rr]; S.ri=0; const row={a:ap.id,d:dp.id,res:[]};
      for(let sd=1;sd<=6;sd++){ rr.seed=sd; S.ver++; const c=combat(); row.res.push(`${c.result?c.result.win+"/"+c.result.why+"@"+Math.round(c.result.t):"none"} k${c.kills.length} f${c.kills[0]?Math.round(c.kills[0].t):"-"}`); }
      out.push(row); }
    S.rounds=save0; const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(out); document.body.appendChild(pre); }
  if(q.has("audit")){ const ms=q.get("audit")==="all"?MAP_ORDER:[q.get("audit")==="1"?"arcade":q.get("audit")]; const o=runAudit(ms,+(q.get("seeds")||3)); const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(o); document.body.appendChild(pre); }
  if(q.has("obtest")){ const o={}; for(const id of MAP_ORDER){ const run=()=>{ useMap(id); const pts=[]; const P2=v=>Array.isArray(v)?{x:v[0],y:v[1]}:v; (CALLOUTS||[]).forEach(c=>pts.push([c[0],c[1],c[2]])); Object.entries(DEF_POST||{}).forEach(([k,v])=>{v=P2(v); if(v&&v.x!=null) pts.push(["post"+k,v.x,v.y]);}); Object.entries(SITE_POS||{}).forEach(([k,v])=>{v=P2(v); if(v&&v.x!=null) pts.push(["site"+k,v.x,v.y]);}); const A=P2(SPAWN_ATK[0]), D=P2(SPAWN_DEF[0]); return pts.map(([n,x,y])=>[n,Math.round(polyLen(pathBetween(A,{x,y}))),Math.round(polyLen(pathBetween(D,{x,y})))]); };
      const sv=OBST[id]; OBST[id]=[]; delete WALK_CACHE[id]; const b=run(); OBST[id]=sv; delete WALK_CACHE[id]; const a=run();
      o[id]=a.map((r,i)=>[r[0],b[i][1],r[1],b[i][2],r[2]]).filter(r=>r[2]>r[1]*1.15+12||r[4]>r[3]*1.15+12); o[id+"_sum"]=[b.reduce((s,r)=>s+r[1]+r[2],0),a.reduce((s,r)=>s+r[1]+r[2],0),walk.reduce((s,v)=>s+v,0)]; }
    const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(o); document.body.appendChild(pre); }
  if(q.has("ptest")){ useMap(q.get("ptest")); const pairs=JSON.parse(q.get("pp")||"[]"); const o={links:LINKS.map(l=>({n:l.n,a:l.a,b:l.b,c:Math.round(l.c)})),paths:pairs.map(([a,b,c,d])=>{ const P=pathBetween({x:a,y:b},{x:c,y:d}); return {L:Math.round(polyLen(P)),via:P.filter(x=>x.lk).map(x=>x.lk.n)}; })}; const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(o); document.body.appendChild(pre); }
  if(q.has("dbg")){ const [m,ap,dp,sd]=q.get("dbg").split("|"); const o=debugRound(m,ap,dp,+sd); if(q.has("at")){ S.t=+q.get("at"); S.opt.paths=q.has("paths"); renderPanels(); resize(); draw(); } else { const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(o,null,1); document.body.appendChild(pre); } }
  if(q.has("pcount")){ const o={}; for(const m of Object.keys(MAPS)){ useMap(m); o[m]=[ATTACK_PLANS.length,DEF_PLANS.length,ATTACK_PLANS.map(p=>p.id+":"+p.site),DEF_PLANS.map(p=>p.id)]; } const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(o); document.body.appendChild(pre); }
  if(q.has("ulist")){ const r=R(); combat(); const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify({name:r.name,u:r.utils.filter(u=>!q.get("ulist")||u.owner===q.get("ulist")).map(u=>({n:u.n,ty:u.type,t:u.t,ct:u.ct,x:u.x,y:u.y,x2:u.x2,y2:u.y2,cx:u.cx,cy:u.cy,dur:u.dur,v:u._void,e:u._end}))}); document.body.appendChild(pre); }
  if(q.has("wires")){ const m=q.get("wires"); useMap(m); const all=[]; for(const ap of ATTACK_PLANS) for(const dp of DEF_PLANS){ const rr=buildRound(ap,dp,lineupFor(),30); for(const u of rr.utils) if(["trapline","trap","slowtrap"].includes(u.type)&&(u.team==="def"||q.has("atkw"))) all.push({...u,_pl:ap.id+"|"+dp.id+"|"+u.t,t:-30,ct:-30,dur:999}); } const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify({ents:trapEntrances().map(e=>[e.site,e.n,e.kind,Math.round(e.x),Math.round(e.y),Math.round(e.L),Math.round(e.ax),Math.round(e.ay),Math.round(e.bx),Math.round(e.by)]),n:all.length,far:all.filter(u=>u.ent&&!u._void).map(u=>{const e=trapEntrances().find(e=>e.n===u.ent); const m=u.x2!=null?{x:(u.x+u.x2)/2,y:(u.y+u.y2)/2}:u; return [u.n,u.ent,Math.round(Math.hypot(m.x-e.x,m.y-e.y)),u._pl,u.owner,Math.round(m.x),Math.round(m.y)];}).filter(v=>v[2]>30),off:all.filter(u=>!u.ent&&!u._void).map(u=>[u.n,u.x,u.y,u.owner,u.t,u._pl])}); document.body.appendChild(pre); const r=buildRound(ATTACK_PLANS[0],DEF_PLANS[0],lineupFor(),30); r.auto=false; r.utils=all; r.players.forEach(p=>p.keys=[p.keys[0]]); S.rounds=[r]; S.ri=0; S.ver++; S.t=-29; renderPanels(); resize(); draw(); }
  initMacroUI(); if(q.has("mode")){ if(q.get("map")) useMap(q.get("map")); S.mSide=q.get("side")||"atk"; if(q.get("scen")) S.mScen=q.get("scen"); if(q.get("plan")) S.mPlan[S.mSide]=q.get("plan"); setMode("macro"); if(q.has("mt")){S.t=+q.get("mt"); if(q.get("sel"))S.sel=q.get("sel"); renderMacro(); draw();} }
  if(q.has("dlg")) (q.get("dlg")==="macro"?openMacro:openAgents)();
  if(q.get("pick")) IS.pick=q.get("pick"); if(q.get("len")) IS.len=q.get("len");
  if(q.has("pk")){ const [m,a1,d1,pid]=q.get("pk").split("|"); useMap(m); const rr=buildRound(ATTACK_PLANS.find(p=>p.id===a1),DEF_PLANS.find(p=>p.id===d1),lineupFor(),30); const p=rr.players.find(x=>x.id===pid); const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify({ag:p.ag,area:p.area,keys:p.keys.slice(0,8),u:rr.utils.filter(u=>u.owner===pid).map(u=>[u.n,u.t,u.ct,u.x,u.y,u.ent])}); document.body.appendChild(pre); }
  if(q.has("picktest")){ const o={}; for(const id of MAP_ORDER) for(const pk of ["atk","def","both"]){ IS.pick=pk; IS.map=id; IS.mode="sim"; useMap(id); IS.atk=ATTACK_PLANS[1]?.id||ATTACK_PLANS[0].id; IS.def=DEF_PLANS[1]?.id||DEF_PLANS[0].id; const seen={atk:new Set(),def:new Set()}; let err=null;
      for(let k=0;k<6;k++){ try{ startFromIntro(); S.playing=false; const r=R(); seen.atk.add(r.plan.atk); seen.def.add(r.plan.def); const c=combat(); if(!c.result) err="結果なし"; if(r.map!==id) err="マップ違い"; }catch(e){ err=String(e); } }
      o[id+"/"+pk]={atk:[...seen.atk].length,def:[...seen.def].length,fixedA:pk!=="def"?[...seen.atk][0]===IS.atk:null,fixedD:pk!=="atk"?[...seen.def][0]===IS.def:null,err}; }
    const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(o); document.body.appendChild(pre); }
  if(q.has("intro")){ openIntro(+q.get("intro")); if(q.get("pdet")) setTimeout(()=>showPlanDetail(q.get("pdet")),100); } else if(![...q.keys()].some(k=>["t","mode","batch","map","dlg","paths","audit","dbg","ptest","obtest","uview","utext","pcount","ndt","smk","smklist","mask","seal","sealb","smkall","rp","look","gzd","picktest","wires","pk","thr","mt","mta","match","orbs"].includes(k))) openIntro(LS(IKEY)?.skip?2:-1);
}
SHEET.onload=()=>{ if(S.rounds.length){ renderPanels(); draw(); } };
SHEET.src=SHEET_URL;
{ let left=MAP_ORDER.length; for(const k of MAP_ORDER){ const im=new Image(); MAP_IMGS[k]=im; im.onload=()=>{ if(--left===0) start(); }; im.src=MAPS[k].img; } }
