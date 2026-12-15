// ===== 選手の判断（AI）=====
// 作戦のキーフレームは「序盤の台本」。設置・撃ち合い・リテイクなど状況が動いたら、各選手がラウンドの状況
// （ボムの状態と残り時間、人数差、見えた／聞こえた敵の位置、自分のスキル残数）から次の動きを決める。
// AI の指示は p._ai（移動先）と p._aw（台本を止める時間帯）に入れ、保存データには残さない。
function hid(o,k,v){ Object.defineProperty(o,k,{value:v,writable:true,enumerable:false,configurable:true}); }
function effKeys(p,r){
  let ks=p.keys;
  if (r&&r.auto&&ks.some(k=>k.rot)) ks=ks.filter(k=>!k.rot); // 情報で動くローテ・リテイクは AI が担当する
  const ai=p._ai; if (!r||!r.auto||!ai||!ai.length) return ks;
  const W=p._aw, inW=t=>W.some(w=>t>=w.t0&&t<w.t1);
  const out=ks.filter((k,i)=>i===0||!inW(k.t));
  for (const o of ai) out.push(o);
  for (const w of W) if (w.t1<Infinity&&!inW(w.t1)){ let tg=null; for(const k of ks) if(k.t<=w.t1) tg=k; if(tg) out.push({t:w.t1,x:tg.x,y:tg.y}); }
  out.sort((a,b)=>a.t-b.t);
  return out;
}
// 経路の距離（ボムからの距離場など）。8方向のダイクストラ
function distField(pt){
  const N=GW*GH, d=new Float64Array(N).fill(Infinity), q=snapWalk(pt.x,pt.y), s=Math.floor(q.y/CELL)*GW+Math.floor(q.x/CELL);
  const heap=[[0,s]]; d[s]=0;
  const push=(f,i)=>{heap.push([f,i]);let k=heap.length-1;while(k>0){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p;}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){const l=2*k+1,r=l+1;let m=k;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m;}}return top;};
  const dirs=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
  while(heap.length){ const [f,c]=pop(); if(f>d[c]) continue; const cx=c%GW, cy=(c/GW)|0;
    if (LINKS.length) for(const l of LINKS){ if(l.ca!==c||(l.k!=="door"&&l.k!=="win")) continue; const g=f+l.c/CELL; if(g<d[l.cb]){d[l.cb]=g;push(g,l.cb);} } /* 扉・窓は通れる道として距離に入れる（道順 pathBetween と同じ扱い） */
    for(const [dx,dy,w] of dirs){ const nx=cx+dx, ny=cy+dy; if(nx<0||ny<0||nx>=GW||ny>=GH) continue; const n=ny*GW+nx; if(!walk[n]) continue;
      if(dx&&dy&&(!walk[cy*GW+nx]||!walk[ny*GW+cx])) continue; const g=f+w; if(g<d[n]){d[n]=g;push(g,n);} } }
  return d;
}
const FIELD_CACHE={};
function sideField(team){ const k=MAP.id+"|"+team+"|"+GW; if(!FIELD_CACHE[k]){ const sp=team==="atk"?SPAWN_ATK:SPAWN_DEF; FIELD_CACHE[k]=distField({x:sp.reduce((s,q)=>s+q[0],0)/sp.length,y:sp.reduce((s,q)=>s+q[1],0)/sp.length}); } return FIELD_CACHE[k]; }
// 距離場を下る方向へ d だけ進んだ点（相手スポーン方向・自陣方向など、遠い目標への最初の数歩を安く求める）
// 距離場を下る途中で扉・窓の前に来たら、その先（より近い側）へ続ける（視線用の descendPts だけ。敵が扉から来る向きを見るため）
function linkDown(F,c,v){ for(const l of LINKS) if((l.k==="door"||l.k==="win")&&l.ca===c&&F[l.cb]<v) return l; return null; }
function descend(F,from,d){ let gx=Math.floor(from.x/CELL), gy=Math.floor(from.y/CELL), moved=0;
  if (!(F[gy*GW+gx]<Infinity)){ let ok=false; for(let rr=1;rr<5&&!ok;rr++) for(let yy=-rr;yy<=rr&&!ok;yy++) for(let xx=-rr;xx<=rr;xx++){ const x=gx+xx,y=gy+yy; if(x>=0&&y>=0&&x<GW&&y<GH&&F[y*GW+x]<Infinity){gx=x;gy=y;ok=true;break;} } if(!ok) return {x:from.x,y:from.y}; }
  while(moved<d){ let best=-1,bv=F[gy*GW+gx],bw=0;
    for(const [dx,dy,w] of [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]]){ const nx=gx+dx, ny=gy+dy; if(nx<0||ny<0||nx>=GW||ny>=GH) continue; const v=F[ny*GW+nx]; if(v<bv){bv=v;best=ny*GW+nx;bw=w;} }
    if (best<0) break; /* 扉・窓の前で止まる（小さく覗く・下がる動きで扉をくぐらない） */ gx=best%GW; gy=(best/GW)|0; moved+=bw*CELL; }
  return {x:gx*CELL+CELL/2,y:gy*CELL+CELL/2}; }
// 距離場を下る道筋の点の並び（敵が自分の所へ来る道を逆にたどる）
function descendPts(F,from,d){ const out=[]; let gx=Math.floor(from.x/CELL), gy=Math.floor(from.y/CELL), moved=0;
  if (!(F[gy*GW+gx]<Infinity)){ let ok=false; for(let rr=1;rr<5&&!ok;rr++) for(let yy=-rr;yy<=rr&&!ok;yy++) for(let xx=-rr;xx<=rr;xx++){ const x=gx+xx,y=gy+yy; if(x>=0&&y>=0&&x<GW&&y<GH&&F[y*GW+x]<Infinity){gx=x;gy=y;ok=true;break;} } if(!ok) return out; }
  while(moved<d){ let best=-1,bv=F[gy*GW+gx],bw=0;
    for(const [dx,dy,w] of [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]]){ const nx=gx+dx, ny=gy+dy; if(nx<0||ny<0||nx>=GW||ny>=GH) continue; const v=F[ny*GW+nx]; if(v<bv){bv=v;best=ny*GW+nx;bw=w;} }
    if (best<0){ const l=linkDown(F,gy*GW+gx,bv); if(!l) break; gx=l.cb%GW; gy=(l.cb/GW)|0; moved+=l.k==="door"?DOOR_PASS:l.c; out.push({x:gx*CELL+CELL/2,y:gy*CELL+CELL/2}); continue; }
    gx=best%GW; gy=(best/GW)|0; moved+=bw*CELL; out.push({x:gx*CELL+CELL/2,y:gy*CELL+CELL/2}); }
  return out; }
function seeRay(P,dx,dy,max){ for(let k=1;k<=max;k++) if(!canSeeXY(P.x+dx*k,P.y+dy*k)) return k; return Infinity; } // 見通せる長さ（px）
function samplePoly(poly,step){ const out=[]; for(let i=1;i<poly.length;i++){ const a=poly[i-1], b=poly[i]; if(b.lk){ if(b.lk.k==="door"||b.lk.k==="win"){ out.push({x:b.x,y:b.y}); continue; } break; } const L=Math.hypot(b.x-a.x,b.y-a.y); for(let d=step;d<=L;d+=step) out.push({x:a.x+(b.x-a.x)*d/L,y:a.y+(b.y-a.y)*d/L}); out.push({x:b.x,y:b.y}); } return out; }
// 道筋の上で、今いる場所から見えている一番先の点＝そこから来る敵が最初に見える所（角・入口）
function visPoint(q,pts){ let best=null; for(const c of pts){ const d=Math.hypot(c.x-q.x,c.y-q.y); if(d<8) continue; if(!wallLos(q,c)) break; best=c; if(d>230) break; } return best; }
// 敵が来られる入口の候補：その場所から見えている方向のうち、敵側へ近づく通路の先。敵が先に現れうる順（プロの試合：並んだ2人は別の入口を見る）
const LC_CACHE={};
function lookCands(q,team,planted){
  const key=MAP.id+"|"+team+"|"+(planted?1:0)+"|"+Math.round(q.x/4)+","+Math.round(q.y/4)+"|"+GW; if(LC_CACHE[key]) return LC_CACHE[key];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), es=team==="atk"?"def":"atk", ef=sideField(es), of=sideField(team), f0=fieldAt(ef,q), ad=(a,b)=>Math.abs(((a-b+3*Math.PI)%(2*Math.PI))-Math.PI);
  const home=descend(of,q,40), ha=dist(home,q)>10?Math.atan2(home.y-q.y,home.x-q.x):null, N=36, rays=[];
  for(let k=0;k<N;k++){ const ang=k*2*Math.PI/N-Math.PI, dx=Math.cos(ang), dy=Math.sin(ang), L=Math.min(240,seeRay(q,dx,dy,240)-2); let bv=Infinity,bc=null,far=null;
    if(L>=28) for(let d=24;d<=L;d+=8){ const c={x:q.x+dx*d,y:q.y+dy*d}; if(!isWalk(c.x,c.y)) continue; far=c; const v=fieldAt(ef,c); if(v<bv-4){bv=v;bc=c;} }
    rays.push({ang,L,v:bv,c:bc,far}); }
  const out=[], okSep=(a,sep)=>out.every(o=>ad(o.ang,a)>=sep);
  const come=visPoint(q,descendPts(ef,q,240)); if(come&&dist(come,q)>4) out.push({x:come.x,y:come.y,ang:Math.atan2(come.y-q.y,come.x-q.x),L:dist(come,q),gain:f0-fieldAt(ef,come),k:"come"});
  // 道の先がすぐ角で切れているとき（箱のかげなど）は、同じ側でもっと先まで見通せる入口を見る
  if(out[0]&&out[0].L<45){ const o=out[0], r=rays.filter(r=>r.c&&ad(r.ang,o.ang)<0.7&&dist(r.c,q)>=50&&f0-r.v>=o.gain).sort((a,b)=>a.v-b.v)[0]; if(r) out[0]={x:r.c.x,y:r.c.y,ang:r.ang,L:dist(r.c,q),gain:f0-r.v,k:"come+"}; }
  for(const r of rays.filter(r=>r.c&&f0-r.v>14).sort((a,b)=>a.v-b.v)){ if(out.length>=4) break; if(!okSep(r.ang,0.7)) continue; if(ha!=null&&ad(r.ang,ha)<0.8) continue; out.push({x:r.c.x,y:r.c.y,ang:r.ang,L:dist(r.c,q),gain:f0-r.v,k:"in"}); }
  // 敵側の入口が足りないときの控え：長く見通せる横の通路（自陣側は設置前は見ない）
  for(const r of rays.filter(r=>r.far&&r.L>=70).sort((a,b)=>b.L-a.L)){ if(out.length>=5) break; if(!okSep(r.ang,0.85)) continue; if(ha!=null&&ad(r.ang,ha)<1.25) continue; if(f0-r.v<-40) continue; out.push({x:r.far.x,y:r.far.y,ang:r.ang,L:r.L,gain:f0-r.v,k:"open"}); }
  return LC_CACHE[key]=out;
}
function fieldAt(F,q){ const gx=Math.floor(q.x/CELL), gy=Math.floor(q.y/CELL);
  for(let rr=0;rr<4;rr++) for(let yy=-rr;yy<=rr;yy++) for(let xx=-rr;xx<=rr;xx++){ const x=gx+xx,y=gy+yy; if(x<0||y<0||x>=GW||y>=GH) continue; const v=F[y*GW+x]; if(v<Infinity) return v*CELL; }
  return 1e5; }
// ウルトに必要なポイント（公式Wiki wiki.playvalorant.com「Abilities」の表。載っていない分は valorant.fandom.com / namu.wiki、ヴィトーは不明のため8と推定）
const ULT_COST={blitz:8,echo:8,haze:8,lock:8,volt:8};
const ultCost=p=>ULT_COST[p.ag]||8;
// ラウンド開始時のウルトポイント：同じマップ・同じ顔ぶれの前のラウンドがあれば、その終わりの値を持ち越す。最初のラウンドは全員0（検査の ?ultmid=1 の時だけ試合途中を想定して0〜満タン）
const _ultMemo=new WeakMap();
function ultStartOf(r){
  if (r.ult0) return {...r.ult0}; // 1試合通し：前のラウンドまでに溜めたポイント（match.js）
  const i=S.rounds.indexOf(r), prev=i>0?S.rounds[i-1]:null;
  const same=prev&&prev.map===r.map&&prev.auto&&prev.players.length===r.players.length&&prev.players.every((q,k)=>q.id===r.players[k].id&&q.ag===r.players[k].ag);
  if (same){ const key=S.ver+"|"+(prev.seed||1); const m=_ultMemo.get(prev); let end;
    if (m&&m.key===key) end=m.end; else { const keep=S._inC; S._inC=true; try{ end=runRound(prev).ultEnd; } finally{ S._inC=keep; } _ultMemo.set(prev,{key,end}); }
    if (end) return {...end}; }
  const o={}; if(S._ultFull){ for(const p of r.players) o[p.id]=ultCost(p); return o; } /* 検査用 ?ultfull=1：全員ウルトが溜まった状態から */ if(!S._ultMid){ for(const p of r.players) o[p.id]=0; return o; } // 1ラウンド目（前のラウンドがない）は全員0から
  for(const p of r.players){ let h=2166136261; for(const ch of `${r.map}|${r.plan?.atk}|${r.plan?.def}|${p.id}|${p.ag}|ult`){ h^=ch.charCodeAt(0); h=Math.imul(h,16777619); } o[p.id]=(h>>>0)%(ultCost(p)+1); }
  return o;
}
const BUFF_MUL={"ツール・ド・フォース":1.8,"ヘッドハンター":1.05,"ブレードストーム":1.5,"エンプレス":1.35,"オーバードライブ":1.35,"キルコントラクト":1.25,"ランイットバック":1.2,"ノット・デッド・イェット":1,"ダブルタップ":1.15,"ピック・ミー・アップ":1.1,"スティムビーコン":1.1,"エヴォリューション":1.2,"ハーモナイズ":1.1};
const ESC_DASH=["テイルウィンド","ディスミス","ライトスピード","ゲートクラッシュ","シュラウドステップ","ブラストパック"], ESC_TP=["ゲートクラッシュ","シュラウドステップ"];
const ENTRY_DASH=["テイルウィンド","ブラストパック","ライトスピード","ハイギア"];
const SPIKE_T=45, PLANT_T=4, DEFUSE_T=7, HALF_T=3.5;
const FLANK_P=+(new URLSearchParams(location.search).get("flp")||0.6), FLANK_PRE_P=+(new URLSearchParams(location.search).get("flpp")||0.35); // 裏取りを選ぶ割合（設置後・設置前）
const MOOD_K=+(new URLSearchParams(location.search).get("mdk")||0.025), DRIFT_P=+(new URLSearchParams(location.search).get("drp")||0.45);
const HASTY_LAG=+(new URLSearchParams(location.search).get("hsl")||2); const HASTY_P=+(new URLSearchParams(location.search).get("hsp")||0.08), SLOW_P=+(new URLSearchParams(location.search).get("slp")||0.15), SLOW_TL=[6,14], CHASE_P=+(new URLSearchParams(location.search).get("chp")||0.3); // 先走り・深追いの割合
const READ_P=+(new URLSearchParams(location.search).get("rdp")||0.6), PICK_P=+(new URLSearchParams(location.search).get("pkp")||0.35), EARLY_P=+(new URLSearchParams(location.search).get("erp")||0.1), GROUP_P=+(new URLSearchParams(location.search).get("grp")||0.6); // 攻めの読み：スタックを見て変える・倒した所へ切り替える・先に入ってしまう・人数不利で固まる
const FAKE_P=+(new URLSearchParams(location.search).get("fkp")||0.5), FAKE_HOLD=2.75; // フェイク解除をする割合と、離れて待つ秒数
const SAVE_ON=false; const DEF_HOLD=+(new URLSearchParams(location.search).get("dh")||1.2); // 武器温存のセーブ（設置後に引いて生き残る）。本人の指示でいったん止めている（12-12）。守りは最後までリテイク・解除を狙う

function combat(){
  const r=R(), key=`${S.ver}|${r.seed}|${r.auto}|${S.ri}|${S.opt.snap}|${MAP.id}`;
  if (S._ck===key) return S._cr;
  S._inC=true; let res;
  try{ res=r.auto?runRound(r):scriptedRound(r); } finally { S._inC=false; skillsMark(r); }
  S._ck=key; S._cr=res; return res;
}
// 手で作ったラウンド（自動判定オフ）：キーフレームどおりに設置・解除だけ判定
function scriptedRound(r){
  skillsReset(r); for(const p of r.players) hid(p,"_stD",[]); hidS(r,"_stP",planStance(r)); const res={deaths:{},kills:[],result:null,plant:r.plant||null,says:[],drops:[]};
  const ps=r.players, D=r.plant?Math.max(r.duration,r.plant.t+SPIKE_T):r.duration, dt=0.25; let planted=false; const defuse={};
  const deadAt=(p,t)=>p.death!=null&&t>=p.death;
  for(let t=T0(r);t<=D&&!res.result;t+=dt){
    const A=ps.filter(p=>p.team==="atk"&&!deadAt(p,t)), Dd=ps.filter(p=>p.team==="def"&&!deadAt(p,t));
    if (r.plant&&!planted&&t>=r.plant.t&&A.length) planted=true;
    if (!A.length) res.result=planted?{t:r.plant.t+SPIKE_T,win:"atk",why:"ボム爆破"}:{t,win:"def",why:"攻め全滅"};
    else if (!Dd.length) res.result={t,win:"atk",why:"守り全滅"};
    else if (planted&&Dd.some(d=>{const q=posRaw(d,t,r); defuse[d.id]=Math.hypot(q.x-r.plant.x,q.y-r.plant.y)<14?(defuse[d.id]||0)+dt:0; return defuse[d.id]>=DEFUSE_T;})) res.result={t,win:"def",why:"ボム解除"};
    else if (planted&&t>=r.plant.t+SPIKE_T) res.result={t,win:"atk",why:"ボム爆破"};
    else if (!planted&&t>=r.duration) res.result={t:r.duration,win:"def",why:"時間切れ"};
  }
  for(const p of ps) if(p.death!=null) res.kills.push({t:p.death,killer:null,victim:p.id});
  res.kills.sort((a,b)=>a.t-b.t); return res;
}

// ===== 自動判定つきラウンド：時間順に進め、各選手が状況を見て判断する =====
function runRound(r){
  const ps=r.players, dt=0.25, spd=r.speed||30; let PL=r.plant;
  const RX=r.plan&&typeof ATTACK_PLANS!=="undefined"?ATTACK_PLANS.find(p=>p.id===r.plan.atk)?.react:null; const EXEC=r.plan&&typeof ATTACK_PLANS!=="undefined"?(ATTACK_PLANS.find(p=>p.id===r.plan.atk)?.exec??null):null; /* 作戦の突入の時刻 */ // 詰め待ちの作戦（行き先を試合中に決める）
  r.utils=r.utils.filter(u=>!u.dyn&&!u.rt); skillsReset(r); for(const u of r.utils) if(u.pp){ hidS(u,"_void",true); hidS(u,"_vr","解除待ち"); }
  for (const p of ps){ hid(p,"_ai",[]); hid(p,"_aw",[]); hid(p,"_stD",[]); }
  hidS(r,"_stP",planStance(r)); const STC={};
  const res={deaths:{},kills:[],result:null,plant:null,says:[],drops:[],saved:[],fx:[]};
  const manual=Object.fromEntries(ps.filter(p=>p.death!=null).map(p=>[p.id,p.death]));
  const deadAt=(id,t)=>{const d=res.deaths[id]??manual[id]; return d!=null&&t>=d;};
  const WARP={}; res.imm=[]; // ワープの途中の人（その間はほかの移動の指示を受けない）／res.imm＝{id,t0,t1,k}：弾が当たらない時間帯（半透明で描く）
  const rng=mulberry((r.seed||1)*104729+7);
  const say=(p,t,s)=>res.says.push({t,id:p.id,s});
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const atkP=ps.filter(p=>p.team==="atk"), defP=ps.filter(p=>p.team==="def");
  // ---- 移動の指示 ----
  const curTarget=(p,t)=>{ let k0=null; for(const k of effKeys(p,r)) if(k.t<=t+1e-6) k0=k; return k0; };
  const inAI=(p,t)=>p._aw.some(w=>t>=w.t0&&t<w.t1);
  function order(p,t,x,y,o={}){
    { const w=WARP[p.id]; if(w&&!o.wp&&t<w.until) return false; }
    let q=isWalk(x,y)?{x,y}:snapWalk(x,y);
    { const fz=fireAt(q,p.team,t); if(fz){ const c0=posRaw(p,Math.min(t,END),r), out=outOfFire(fz,dist(c0,fz)>fz.rr?c0:q,p.team); if(out) q=out; } } // 火の中は目的地にしない（手前で待つ）
    if (!o.exact){ // 味方と同じ地点に重ならないよう少しずらす
      const mates=ps.filter(m=>m.team===p.team&&m!==p&&!deadAt(m.id,t)).map(m=>curTarget(m,t+3)).filter(Boolean);
      if (mates.some(m=>Math.hypot(m.x-q.x,m.y-q.y)<7)){ for(let k2=0;k2<12;k2++){ const ang=k2*0.52+(+p.id.slice(1))*1.3, rr=k2<6?10:16, c={x:q.x+Math.cos(ang)*rr,y:q.y+Math.sin(ang)*rr};
        if (isWalk(c.x,c.y)&&!mates.some(m=>Math.hypot(m.x-c.x,m.y-c.y)<7)){ q=c; break; } } } }
    const k={t:Math.round(t*4)/4,x:Math.round(q.x),y:Math.round(q.y)}; if(o.tp) k.tp=1; if(o.v) k.v=o.v;
    if (S._dbgId===p.id) (res.dbgO=res.dbgO||[]).push(t+">"+k.x+","+k.y+" L"+(((new Error().stack||"").split("\n")[2]||"").match(/:(\d+):\d+\)?$/)||[])[1]); // 検査用：誰がこの指示を出したか（組み立て後のHTMLの行番号）
    const until=o.until??Infinity, ct=curTarget(p,k.t);
    if (!o.tp&&!o.v&&inAI(p,k.t)&&ct&&Math.hypot(ct.x-k.x,ct.y-k.y)<(o.exact?1.5:8)){ const lw=p._aw[p._aw.length-1]; if(lw&&until>lw.t1) lw.t1=until; return false; }
    const ai=p._ai, last=ai[ai.length-1];
    if (last&&last.tp&&last.t===k.t&&!o.tp) k.t=last.t+0.25; // 同じ時刻のテレポート（復活・ワープ）は上書きしない：消すと、その時刻の位置が撃ち合いで使った位置とずれる（復活した瞬間のキルが壁越しになった）
    if (last&&last.t>=k.t) ai[ai.length-1]=k; else ai.push(k);
    const W=p._aw, lw=W[W.length-1];
    if (lw&&lw.t0<=k.t&&lw.t1>=k.t) lw.t1=Math.max(lw.t1,until); else W.push({t0:k.t,t1:until});
    if (o.m) say(p,t,o.m);
    return true;
  }
  // ---- スキルをその場で使う（所持数の範囲で）----
  function abil(p,type){ const ag=agentDef(p.ag); if(!ag) return null; for(const ty of (FALLBACK[type]||[type])){ const ab=ag.ab.find(a=>a.type===ty&&a.k!=="X"); if(ab) return ab; } return null; }
  function canUse(p,type){ const ab=abil(p,type); if(!ab) return null;
    if (LD[p.id].ab<99&&(ab.k==="C"||ab.k==="Q")&&r.utils.filter(u=>u.owner===p.id&&(u.ab==="C"||u.ab==="Q")&&!u._void).length>=LD[p.id].ab) return null; const c=chargeOf(p,{n:ab.n,ab:ab.k}); const n=c?c[0]:1;
    const used=r.utils.filter(u=>u.owner===p.id&&u.n===ab.n&&!u._void).length; return used<n?ab:null; }
  function useNow(p,type,x,y,t,opt){ const ab=canUse(p,type); if(!ab) return false; const pp=posRaw(p,t,r); if(pp.hide) return false;
    if (ab.type==="molly"){ const R0=(ab.r||17)+6; if(ps.some(m=>m.team===p.team&&!deadAt(m.id,t)&&Math.hypot(posRaw(m,t,r).x-x,posRaw(m,t,r).y-y)<R0)) return false; } // 自分や味方が立っている場所には撃ち込まない（自分の足元にショックダーツを撃っていた）
    const o={type:ab.type,n:ab.n,r:ab.r,dur:ab.dur,t:Math.round(t*4)/4,team:p.team,owner:p.id,ab:ab.k,x:Math.round(x),y:Math.round(y),dyn:1}; if(opt&&opt.pre) o.pre=1;
    if (ab.type==="drone"||ab.mv){ o.mv=1; o.sx=Math.round(pp.x); o.sy=Math.round(pp.y); }
    if (ab.shape==="line"||AT[ab.type]?.line){ o.x2=o.x; o.y2=o.y; o.x=Math.round(pp.x); o.y=Math.round(pp.y); }
    if (!deliverNow(r,o,p,Math.max(T0(r),o.t-0.5),true)){ res.noReach=(res.noReach||0)+1; return false; }
    if (opt&&opt.near!=null&&o.x2==null&&Math.hypot(o.x-x,o.y-y)>opt.near){ res.noReach=(res.noReach||0)+1; return false; } // 狙った場所から外れて落ちるなら使わない（入口をふさぐスモークが手前の変な所に出ていた）
    r.utils.push(o); return true; }
  // ---- 情報（チームで共有）：見えた・スキルで映った・足音が聞こえた敵の位置 ----
  const know={atk:{},def:{}}; let KP={atk:{},def:{}}; // KP＝1つ前の時点で知っていた敵（撃ち合いの前から居場所を知っていたか）
  // 行き先のサイトを変える：元のサイトへ撃つ予定だったスキルは使わず、新しいサイトの手前（70px）に集まってから入る
  function retarget(S,t,A,pos,msg,all){
    if (PL&&(S!==SITE||RX||all)) for(const u of r.utils) if(u.team==="atk"&&!u.dyn&&!u._void&&u.t>t&&dist(u,SITE_POS[SITE]||PL)<190){ hidS(u,"_void",true); hidS(u,"_vr","行き先変更"); }
    const q0=snapWalk(SITE_POS[S].x,SITE_POS[S].y); PL={t:0,x:Math.round(q0.x),y:Math.round(q0.y)}; PLW=PL; SITE=S;
    let mx=0; const stg={}; for(const a of A){ const poly=pathBetween(pos[a.id],PL), L=polyLen(poly); stg[a.id]=pointAtDist(poly,Math.max(0,L-70)); mx=Math.max(mx,(L-70)/spd); }
    const ex=t+Math.max(3,mx)+1.5; B.rx={S,ex,done:false}; PL.t=ex+6; B.plantGo=false; B.prog=0;
    A.forEach((a,i)=>order(a,t,stg[a.id].x,stg[a.id].y,{m:i===0?msg:null}));
    if (B.sp&&B.sp.st==="c") B.carrier=A.slice().sort((x,y)=>dist(pos[x.id],PL)-dist(pos[y.id],PL))[0];
  }
  // 入り直す時のスモーク位置：ヘイヴンは詰め待ち作戦の表、ほかのマップは「そのサイトを攻める時の定番」
  const execSmk=()=>{ if(MAPD.custom){ const p=ATTACK_PLANS.find(p=>p.react&&p.react.smk); return p?p.react.smk:{}; } const o={}; for(const s in (MAPD.smokes||{})) o[s]=MAPD.smokes[s].slice(0,2); return o; };
  const known=(team,t,age)=>Object.entries(know[team]).filter(([id,k])=>t-k.t<=age&&!deadAt(id,t)).map(([id,k])=>({id,...k}));
  // ---- ボム ----
  let PLW=PL?(isWalk(PL.x,PL.y)?PL:snapWalk(PL.x,PL.y)):null; // 設置位置（歩ける場所に合わせる）
  let SITE=PL?Object.keys(SITE_POS).sort((a,b)=>dist(SITE_POS[a],PL)-dist(SITE_POS[b],PL))[0]:null;
  const B={tpT:{},sp:null,carrier:null,picker:null,plantGo:false,prog:0,tp:null,late:false,rotTo:null,rotN:0,
    field:null,holds:{},contest:{},commit:false,defuser:null,dmode:{},dprog:0,half:false,defSay:false,lastAtkSeen:-99,stage:null,mollied:{},afterKill:[],tpCD:{},ultTried:{},entry:{},fb:{}};
  const J={}, IDLE={}, FC={}, FACE={}, OFF={}, TR={}, HF={}, WALK={}, LSN={}, JP={}, WHY={}, LS={}, SMW={}; res.why=WHY; for(const p of ps){ TR[p.id]=traitOf(p,r); FACE[p.id]=[]; } res.face=FACE; res.t0f=T0(r);
  // 気分の波（1試合通し）：3連勝以上のチームは少し強気で当たりも良くなる（そのぶん深追いもしやすい）、3連敗以上のチームは少し当たりが悪くなり、焦って先走りやすい
  const MOOD=HUM.mood&&r.mt&&r.mt.mood||null; if (MOOD) for(const p of ps){ const m=MOOD[p.team]||0; if(m) TR[p.id].form*=1+MOOD_K*m; }
  const FID={};
  // 武器・アーマー・体力
  const LD={}, HP={}, AR={}, HPT={}, ART={}, HEAL=[], BURST=new Set(), LEAVE={}, LOW={}, MOL={}, GL={};
  for(const p of ps){ LD[p.id]=loadoutOf(p,r); HP[p.id]=100; AR[p.id]=ARMOR[LD[p.id].ar]?.v||0; HPT[p.id]=[]; ART[p.id]=[]; }
  res.load=LD; res.hpT=HPT; res.arT=ART;
  const hurt=(id,d)=>{ const ab=Math.min(AR[id],d*0.66); AR[id]-=ab; HP[id]-=d-ab; };
  // エコやピストルラウンドは、買えるスキルの数が少ない（E＝シグネチャーとウルトは別）
  for(const p of ps){ const n=LD[p.id].ab; if(n>=99) continue; let c=0; for(const u of r.utils.filter(u=>u.owner===p.id&&(u.ab==="C"||u.ab==="Q")&&!u._void).sort((a,b)=>a.t-b.t)){ if(++c>n){ hidS(u,"_void",true); hidS(u,"_vr","未購入"); } } }
  const ORBS=ORB_ON?orbSpots().map((o,i)=>({...o,i,by:null,go:null,ch:null})):[]; res.orbs=[];
  const orbGoer=p=>ORBS.some(o=>!o.by&&o.go&&o.go.id===p.id);
  B.up=ultStartOf(r); res.ultStart={...B.up}; // ウルトポイント：キル・デス・設置・解除で1ずつ溜まり、溜まったら使う
  const ultFull=p=>(B.up[p.id]||0)>=ultCost(p), gain=(id,n=1)=>{ const p=ps.find(q=>q.id===id); if(p) B.up[id]=Math.min(ultCost(p),(B.up[id]||0)+n); };
  // ===== 復活 =====
  // res.deaths は「今倒れている人」。起きたら res.deaths から外して res.revs に {id,d:倒れた時刻,t:起きた時刻,x,y,by,n} を残す（画面と検査はこの区間を倒れている扱いにする）
  res.revs=[]; const REV={}, NDY={}, RVNEW=[], IMM={}, RVW={}; // IMM＝無敵（撃てない・撃たれない）の終わり、RVW＝起きた直後で撃ち合えない時間の終わり
  const xAb=p=>(agentDef(p.ag)?.ab||[]).find(b=>b.k==="X");
  const pendRev=team=>ps.some(p=>p.team===team&&REV[p.id]);
  function onDeath(id,t,q){ if(NDY[id]) delete NDY[id]; delete WARP[id]; if(!REV_ON) return; const p=ps.find(x=>x.id===id), ab=p&&xAb(p);
    // クローヴ：ウルトが溜まっていれば、倒れた後に自分で起きる（倒れた時にもらう1ポイントで溜まった場合も）
    if (ab&&ab.n===NDY_N&&ultFull(p)&&!B.ultTried[id]&&manual[id]==null&&canUseAb(p,ab,t)){ B.ultTried[id]=1; B.up[id]=0; REV[id]={t:Math.round((t+NDY_T)*4)/4,x:Math.round(q.x),y:Math.round(q.y),by:id,n:ab.n}; } }
  function revStep(t){
    for(const id in REV){ const v=REV[id];
      if (v.need&&t<=v.need.until&&deadAt(v.need.id,t)){ delete REV[id]; continue; } // 詠唱の途中でセージが倒された
      if (t<v.t) continue;
      const p=ps.find(x=>x.id===id), d=res.deaths[id]; delete res.deaths[id]; delete REV[id]; HP[id]=100; LOW[id]=0; delete IDLE[id]; delete B.dmode[id]; delete B.holds[id]; delete B.contest[id]; if(B.defuser===p) B.defuser=null;
      res.revs.push({id,d,t,x:v.x,y:v.y,by:v.by,n:v.n}); delete know.atk[id]; delete know.def[id]; for(const kk in exp) if(kk.includes(id)) exp[kk]=0;
      for(let i=p._ai.length-1;i>=0;i--) if(p._ai[i].t>=t) p._ai.splice(i,1); for(const w of p._aw) if(w.t1>t) w.t1=Math.max(w.t0,t); // 倒れる前に出ていた先の指示は消す
      order(p,t,v.x,v.y,{tp:1,exact:1,until:planted?Infinity:t+1}); say(p,t,"復活"); fx({t,id,k:"rev",x:v.x,y:v.y}); RVNEW.push(p);
      { const es=p.team==="atk"?"def":"atk"; if(ps.some(e=>e.team===es&&!deadAt(e.id,t)&&dist(posRaw(e,t,r),v)<170)) know[es][id]={t,x:v.x,y:v.y,s:"snd"}; } // 復活の音は近くの敵に聞こえる
      if (v.n===NDY_N){ NDY[id]={until:t+NDY_NEED}; immSet(id,t,t+NDY_IMM,"ndy"); RVW[id]=t+NDY_IMM+NDY_WEAK; stanceSet(p,t,t+NDY_NEED,"agg"); pushAb(p,xAb(p),v.x,v.y,t,NDY_NEED); const u=r.utils[r.utils.length-1]; if(u&&u.owner===id) hidS(u,"_paid",true);
        // 無敵の2秒で、敵に見られている場所から自陣側へ少し動く
        const es=p.team==="atk"?"def":"atk"; if(known(p.team,t,6).some(k=>dist(k,v)<260&&wallLos(k,v))){ const q=along(v,sideC(p.team),45); order(p,t+0.25,q.x,q.y,{exact:1,until:planted?Infinity:t+NDY_IMM+NDY_WEAK}); } }
      else RVW[id]=t+RES_WEAK;
    }
    for(const id in NDY){ const n=NDY[id]; if(deadAt(id,t)){ delete NDY[id]; continue; } if(n.ok||t<n.until) continue;
      delete NDY[id]; res.deaths[id]=t; HP[id]=0; res.kills.push({t,killer:null,victim:id,by:NDY_N}); for(const kk in exp) if(kk.includes(id)) exp[kk]=0; } // 10秒以内にキルもアシストも無かった
  }
  function immSet(id,t0,t1,k){ IMM[id]=t1; res.imm.push({id,t0,t1,k}); }
  const paidX=p=>{ const u=r.utils[r.utils.length-1]; if(u&&u.owner===p.id&&u.ab==="X") hidS(u,"_paid",true); B.ultTried[p.id]=1; B.up[p.id]=0; };
  const hearAt=(p,q,R0,t)=>{ const es=p.team==="atk"?"def":"atk"; if(ps.some(e=>e.team===es&&!deadAt(e.id,t)&&dist(posRaw(e,t,r),q)<R0)) know[es][p.id]={t,x:q.x,y:q.y,s:"snd"}; };
  // オーメン：遠くへ走っている途中（寄り・リテイクの集合・設置後の見張り位置）なら、行き先へワープする。行き先や今いる場所を敵が見ている時は使わない
  function omenWarp(p,ab,t,pos,mov){
    if ((p.team==="atk"&&!planted)||(p.team==="def"&&t<10)) return;
    if (!inAI(p,t)||!mov[p.id]||p===B.defuser||p===B.picker||B.dmode[p.id]==="defuse") return;
    const last=p._ai[p._ai.length-1]; if(!last||last.tp||last.t>t) return; const me=pos[p.id], dest={x:last.x,y:last.y}; if(me.hide) return;
    if (dist(me,dest)<170||polyLen(pathBetween(me,dest))<WARP_MIN) return;
    const kn=known(p.team,t,6); if (kn.some(k=>dist(k,dest)<170&&wallLos(k,dest))||kn.some(k=>dist(k,me)<200&&wallLos(k,me))) return;
    const t1=Math.round((t+OMEN_W)*4)/4, t2=t1+OMEN_A;
    pushAb(p,ab,dest.x,dest.y,t,OMEN_W+OMEN_A); paidX(p); order(p,t,me.x,me.y,{exact:1,until:Infinity});
    WARP[p.id]={k:"omen",t1,t2,until:t2,ox:Math.round(me.x),oy:Math.round(me.y),x:dest.x,y:dest.y,seen:0};
    p._ai.push({t:t1,x:dest.x,y:dest.y,tp:1}); fx({t:t1,id:p.id,k:"tp",x:me.x,y:me.y,x2:dest.x,y2:dest.y}); say(p,t,"ワープ"); res.warpO=(res.warpO||0)+1;
  }
  // ヨル：ディメンショナルドリフト。入る直前に姿を消してサイトの奥（守りの後ろ側）まで歩き、敵の位置を味方に教えてから現れる
  function yoruDrift(p,ab,t,pos){
    const me=pos[p.id]; if(!PL||me.hide) return; const d0=dist(me,PL);
    const go=p.team==="atk"?(!planted&&t>=8&&t>=PL.t-12&&d0<230&&d0>60&&p!==B.carrier&&p!==B.picker):(planted&&B.commit&&d0<260&&d0>60&&p!==B.defuser);
    if (!go) return;
    const q=p.team==="atk"?along(PL,sideC("def"),55):along(PL,sideC("atk"),45), t1=Math.round((t+DRIFT_CAST)*4)/4, t2=t1+DRIFT_T;
    pushAb(p,ab,me.x,me.y,t,DRIFT_CAST+DRIFT_T); paidX(p); order(p,t,q.x,q.y,{until:Infinity});
    WARP[p.id]={k:"drift",t1,t2,until:t2}; RVW[p.id]=t2+DRIFT_EXIT; say(p,t,"ドリフト"); res.drift=(res.drift||0)+1;
  }
  // ヨル：ゲートクラッシュ。サイトの手前で敵がいると分かったら、ビーコンを入口の先へ送ってそこへ飛ぶ（着地の音は広く聞こえる）
  function yoruGate(p,ab,t,pos){
    const me=pos[p.id], d0=dist(me,PL), q=along(me,PL,Math.min(80,d0-12)); if(dist(q,me)<40||!wallLos(me,q)) return false;
    const fly=dist(me,q)/GATE_FLY, t1=Math.round((t+fly+GATE_TP)*4)/4;
    pushAb(p,ab,q.x,q.y,t,fly+GATE_TP); order(p,t,me.x,me.y,{exact:1,until:inAI(p,t)?Infinity:Math.max(t1+1,Math.min(nextPlanKey(p,t),t1+2.5))});
    WARP[p.id]={k:"gate",t1,t2:t1,until:t1+0.25,x:Math.round(q.x),y:Math.round(q.y)};
    p._ai.push({t:t1,x:Math.round(q.x),y:Math.round(q.y),tp:1}); fx({t:t1,id:p.id,k:"tp",x:me.x,y:me.y,x2:q.x,y2:q.y}); stanceSet(p,t1,t1+4,"agg");
    useNow(p,"flash",PL.x,PL.y,t1-0.25); res.gate=(res.gate||0)+1; return true;
  }
  function warpStep(t,A,Dd,pos,st){
    for(const id in WARP){ const w=WARP[id], p=ps.find(x=>x.id===id);
      if (deadAt(id,t)){ delete WARP[id]; continue; }
      if (w.k==="gate"){ if(t>=w.t1){ if(!w.snd){ w.snd=1; hearAt(p,w,GATE_SND,t); } if(t>=w.until) delete WARP[id]; } continue; }
      if (w.k==="drift"){ if(t>=w.t1&&!w.imm){ w.imm=1; immSet(id,w.t1,w.t2,"drift"); }
        // 行き先に着いて（または6秒たって）敵に見られていなければ、時間を待たずに現れる
        if (w.imm&&t<w.t2-0.5&&t>=w.t1+2&&pos[id]){ const last=p._ai[p._ai.length-1], foes=p.team==="atk"?Dd:A;
          const arrived=t>=w.t1+6||(last&&dist(pos[id],last)<14), seen=foes.some(e=>fightSee(pos[e.id],pos[id],t,r));
          // 着いた所が敵に見られていたら、分かっている敵から見えない近くの場所へ移ってから現れる（敵の真横で現れて倒されていた）
          if (arrived&&seen&&PL&&!(w.nx>t)&&(w.n=(w.n||0)+1)<=3){ w.nx=t+1.5; const kn=known(p.team,t,4), left=(w.t2-t-1)*spd, me=pos[id]; let best=null,bd=1e9;
            for(let a=0;a<16;a++) for(const R0 of [45,75,105]){ const c={x:Math.round(PL.x+Math.cos(a*Math.PI/8)*R0),y:Math.round(PL.y+Math.sin(a*Math.PI/8)*R0)}; if(!isWalk(c.x,c.y)||kn.some(k=>wallLos(k,c))) continue; const L=polyLen(pathBetween(me,c)); if(L<left&&L<bd){bd=L;best=c;} }
            if (best) order(p,t,best.x,best.y,{wp:1,exact:1,until:Infinity}); }
          if (arrived&&!seen){ const tc=Math.round((t+0.25)*4)/4; w.t2=tc; w.until=tc; IMM[id]=tc; RVW[id]=tc+DRIFT_EXIT;
            const sp=res.imm.find(v=>v.id===id&&v.k==="drift"&&v.t1>tc); if(sp) sp.t1=tc; const u=r.utils.find(u=>u.owner===id&&u.ab==="X"&&u.dyn); if(u) u.dur=Math.max(0.5,tc-u.t); stanceSet(p,tc,tc+4,"agg"); } }
        if (t>=w.t2){ delete WARP[id]; if(!planted&&p.team==="atk") for(const w2 of p._aw) if(w2.t1===Infinity) w2.t1=Math.round((t+3)*4)/4; } continue; }
      if (t>=w.t2){ delete WARP[id]; continue; }
      if (t<w.t1) continue;
      if (!w.imm){ w.imm=1; immSet(id,w.t1,w.t2,"shade"); hearAt(p,w,OMEN_SND,t); }
      const foes=p.team==="atk"?Dd:A; if(pos[id]&&foes.some(e=>fightSee(pos[e.id],pos[id],t,r)&&canSee(st[e.id]))) w.seen+=dt;
      if (w.seen>=0.5){ // 現れる途中の影を撃たれた：元の場所へ戻される
        const tc=Math.round((t+0.25)*4)/4; p._ai.push({t:tc,x:w.ox,y:w.oy,tp:1}); fx({t:tc,id,k:"tp",x:w.x,y:w.y,x2:w.ox,y2:w.oy}); IMM[id]=tc; const sp=res.imm[res.imm.length-1]; if(sp&&sp.id===id) sp.t1=tc;
        delete WARP[id]; res.warpX=(res.warpX||0)+1; }
    }
  }
  // セージ：近くで倒れた味方を、敵に見られていなければ起こしに行く
  function resThink(p,ab,t,A,Dd,pos){
    if ((p===B.carrier&&B.plantGo)||p===B.picker||p===B.defuser||B.dmode[p.id]==="defuse"||B.dmode[p.id]==="save") return;
    const me=pos[p.id]; if(me.hide) return;
    const mates=ps.filter(m=>m.team===p.team&&m!==p&&res.deaths[m.id]!=null&&manual[m.id]==null&&!REV[m.id]&&t-res.deaths[m.id]>=1);
    if (!mates.length) return;
    const foes=p.team==="atk"?Dd:A, kn=known(p.team,t,4);
    if (foes.some(e=>!pos[e.id].hide&&dist(pos[e.id],me)<230&&bodyLos(me,pos[e.id])&&!blocked(me,pos[e.id],t,r))) return; // 目の前に敵がいる間は使わない
    let best=null,bd=1e9;
    for(const m of mates){ const c=posRaw(m,res.deaths[m.id],r); if(c.hide||(B.rvSkip&&B.rvSkip[m.id])) continue;
      if (kn.some(k=>dist(k,c)<190&&wallLos(k,c))) continue; // 倒れた場所を敵が見ている
      const L=polyLen(pathBetween(me,c)); if(L<=RES_GO&&L<bd){bd=L;best={m,c};} }
    if (!best) return;
    const {m,c}=best;
    if (dist(me,c)<=RES_RNG&&wallLos(me,c)){
      B.ultTried[p.id]=1; castUlt(p,ab,c.x,c.y,t); const u=r.utils[r.utils.length-1]; if(u&&u.owner===p.id&&u.ab==="X"){ hidS(u,"_paid",true); B.up[p.id]=0; u.dur=RES_CAST+RES_RISE; }
      const t1=Math.round((t+RES_CAST)*4)/4; REV[m.id]={t:t1+RES_RISE,x:Math.round(c.x),y:Math.round(c.y),by:p.id,n:ab.n,need:{id:p.id,until:t1}};
      order(p,t,me.x,me.y,{exact:1,until:Math.max(t1+0.25,inAI(p,t)?Infinity:0)}); say(p,t,"蘇生"); res.resN=(res.resN||0)+1; return; }
    // 届いて見える所まで歩く（道の途中で、倒れた場所が見えて12m以内になる最初の地点。無ければ倒れた場所まで）。着いても使えないままなら、その人は諦める
    { const T=(B.rvTry=B.rvTry||{}), key=p.id+m.id; if(T[key]==null) T[key]=t+bd/spd+5; else if(t>T[key]){ (B.rvSkip=B.rvSkip||{})[m.id]=1; return; } }
    if (!((B.rvGo=B.rvGo||{})[p.id]>t)){ const poly=pathBetween(me,c); let q=c; for(let d=6;d<bd;d+=6){ const z=pointAtDist(poly,d); if(dist(z,c)<=RES_RNG*0.85&&wallLos(z,c)){ q=z; break; } }
      B.rvGo[p.id]=t+2; order(p,t,q.x,q.y,{exact:1,until:inAI(p,t)||planted?Infinity:t+bd/spd+RES_CAST+1}); }
  }
  res._ult=u=>{ if(u._paid) return true; const p=ps.find(q=>q.id===u.owner); if(!p||!ultFull(p)) return false; B.up[p.id]=0; hidS(u,"_paid",true); return true; };
  const areaOf=p=>{ if(p.area) return p.area; const k0=p.keys[1]||p.keys[0]; let best=null,bd=120; for(const s in SITE_POS){const d=dist(SITE_POS[s],k0); if(d<bd){bd=d;best=s;}} return best||"M"; };
  const exp={}, lastKill={}; let step=0, planted=false;
  const END=r.duration+SPIKE_T+2;
  for(let t=T0(r);t<=END;t+=dt,step++){
    revStep(t);
    const alive=ps.filter(p=>!deadAt(p.id,t)), A=alive.filter(p=>p.team==="atk"), Dd=alive.filter(p=>p.team==="def");
    const pos={}; for(const p of alive) pos[p.id]=posRaw(p,t,r);
    if(S._det){ (res.tr=res.tr||[]).push(t+" "+alive.map(p=>p.id+":"+pos[p.id].x.toFixed(2)+","+pos[p.id].y.toFixed(2)+"/"+Math.round(HP[p.id])).join(" ")); if(step===0){ res.us=r.utils.map(u=>u.owner+" "+(u.n||u.type)+" "+uSig(u)+" k"+Object.keys(u).join("")); res.ks=ps.map(p=>p.id+":"+p.keys.map(k=>k.t+","+k.x+","+k.y+","+(k.v||"")).join(";")); } }
    for(const p of ps){ HPT[p.id][step]=Math.max(0,Math.round(HP[p.id])); ART[p.id][step]=Math.round(AR[p.id]); }
    skillsStep(r,t,dt,pos,deadAt,id=>res.deaths[id]??manual[id],res);
    // マップのテレポーター：入った音はマップ全体に聞こえる（出口の側に誰か来たと分かる）
    // 扉（ロータスの回る扉など）：開け始めると大きな音がして、相手にも「誰かが扉を開けた」と分かる
    for(const p of alive){ const q=pos[p.id]; if(!q.lk||q.lk.k!=="door") continue; const dk=p.id+"|"+q.lk.n, DT=B.drT||(B.drT={}); if(DT[dk]>t-((q.lk.ws||4)+6)) continue; DT[dk]=t; const L=q.lk;
      res.tps=(res.tps||[]).concat({t,id:p.id,team:p.team,n:L.n,x:L.a.x,y:L.a.y,door:1}); if(t>=0){ know[p.team==="atk"?"def":"atk"][p.id]={t,x:L.a.x,y:L.a.y,s:"snd"}; say(p,t,L.dk==="break"?"扉を壊す":"扉を開ける"); } }
    for(const p of alive){ const q=pos[p.id]; if(!q.lk||q.lk.k!=="tp"||B.tpT[p.id]>t-2) continue; B.tpT[p.id]=t;
      const L=q.lk; res.tps=(res.tps||[]).concat({t,id:p.id,team:p.team,n:L.n,x:L.b.x,y:L.b.y}); if(t>=0) know[p.team==="atk"?"def":"atk"][p.id]={t,x:L.b.x,y:L.b.y,s:"snd"};
      fx({t,id:p.id,k:"mtp",x:L.a.x,y:L.a.y,x2:L.b.x,y2:L.b.y}); }
    // ===== 勝敗 =====
    const waitRev=(!A.length&&!planted&&pendRev("atk"))||(!Dd.length&&pendRev("def")); // 全員倒れても、復活が決まっている人がいる間は終わらない
    if (!waitRev&&!A.length&&!planted){ res.result={t,win:"def",why:"攻め全滅"}; break; }
    if (!waitRev&&!Dd.length){ res.result={t,win:"atk",why:"守り全滅"}; break; }
    if (planted&&t>=B.tp+SPIKE_T){ res.result={t:B.tp+SPIKE_T,win:"atk",why:"ボム爆破"}; break; }
    if (!planted&&t>=r.duration){ res.result={t:r.duration,win:"def",why:"時間切れ"}; break; }
    if (t<0&&HUM.fidget&&step%2===0) fidget(t,alive,pos);
    if (t<0||waitRev){ const mv0={}; for(const p of alive){ mv0[p.id]=dist(pos[p.id],posRaw(p,t-dt,r))>0.5; } updFace(t,alive,pos,null,mv0,step,mv0); continue; }
    const st={}, mov={};
    const BM={}, RG={}; const bu=r.utils.filter(u=>u.type==="buff"&&utilActive(u,t));
    const RUN={}, seeM={}; for(const p of alive){ const q=posRaw(p,t-dt,r), mvd=dist(pos[p.id],q); mov[p.id]=mvd>0.5; RUN[p.id]=HUM.walk?mvd>spd*dt*0.72:mov[p.id]; st[p.id]=statusOf(p,t,pos[p.id],r);
      let m=1,g=250; for(const u of bu) if(u.owner===p.id){ m*=BUFF_MUL[u.n]??1.15; if(u.n==="ツール・ド・フォース") g=330; } BM[p.id]=m; RG[p.id]=g; }
    // 情報の更新
    for(const a of A) for(const d of Dd){ const pa=pos[a.id], pd=pos[d.id], dd=dist(pa,pd);
      const see=geoSee(pa,pd,t,r); seeM[a.id+d.id]=see; // 見えるのは視線の向き（左右70度）の中か、すぐ近く。足音は走っている時だけ
      { const sv=see&&canSee(st[d.id])&&(dd<45||inFov(d,pd,pa)), rv=st[a.id].has("revealed"); if (sv||rv||(RUN[a.id]&&dd<100)) know.def[a.id]={t,x:pa.x,y:pa.y,s:sv?"see":rv?"rev":"snd"}; }
      { const sv=see&&canSee(st[a.id])&&(dd<45||inFov(a,pa,pd)), rv=st[d.id].has("revealed"); if (sv||rv||(RUN[d.id]&&dd<100)) know.atk[d.id]={t,x:pd.x,y:pd.y,s:sv?"see":rv?"rev":"snd"}; } }
    const FP={...FC}; updFace(t,alive,pos,seeM,mov,step,RUN);
    const burned=areaDamage(t,alive,pos);
    warpStep(t,A,Dd,pos,st);
    const think=step%2===0; // 判断は0.5秒ごと
    if (ORBS.length) orbStep(t,A,Dd,pos,mov,think);
    // ===== 設置前 =====
    if (PL&&!planted){
      // 詰め待ち（動画 R4・R7・R10・R12）：ミッドなどで待ち、相手の動きを見てから行き先を決める
      if (RX&&!B.reacted&&think&&t>=RX.t0-8){
        const ka=known("atk",t,15), sites=Object.keys(SITE_POS), cnt=s=>ka.filter(k=>dist(k,SITE_POS[s])<170).length;
        const midN=RX.mid?known("atk",t,5).filter(k=>dist(k,RX.mid)<RX.mid.r).length:0;
        let S=null;
        if (midN===1&&RX.soloMid) S=RX.soloMid; // ミッドにソロで来た＝他はAかCに寄っている（R7）
        else if (t>=RX.t0){ const seen=sites.filter(s=>cnt(s)>0), mx=Math.max(...sites.map(cnt));
          if (seen.length&&(mx>=2||t>=RX.t1)) S=sites.slice().sort((a,b)=>cnt(a)-cnt(b)||RX.pref.indexOf(a)-RX.pref.indexOf(b))[0]; // 人の多いサイトを避ける
          else if (!seen.length&&t>=RX.t1) S=RX.none; } // AもCも上がってこない＝Bに寄っている（R4）
        if (S){ B.reacted=S; retarget(S,t,A,pos,`${S}へ`); res.react={t,site:S}; }
      }
      // 突入に失敗して組み直した後：守りが寄っている元のサイトへ入り直さず、逆のサイトへ回る（動画 スプリット R10・R13：最初の入口で止められたら、ミッドか来た道を通って逆へ）
      if (HUM.swap&&!RX&&B.rgUntil&&!B.swapChk&&think&&t>=B.rgUntil-0.5){ B.swapChk=1;
        const ka=known("atk",t,14), cnt=s=>ka.filter(k=>dist(k,SITE_POS[s])<190).length, here=cnt(SITE);
        const cand=Object.keys(SITE_POS).filter(s=>s!==SITE&&RETAKE_STAGE[s]).map(s=>{ let mx=0; for(const a of A) mx=Math.max(mx,(polyLen(pathBetween(pos[a.id],SITE_POS[s]))-70)/spd); return {s,n:cnt(s),mx}; })
          .filter(o=>t+Math.max(3,o.mx)+1.5+6+PLANT_T+5<r.duration).sort((a,b)=>a.n-b.n||a.mx-b.mx)[0];
        if (cand&&A.length>=2&&(here>=2||here>cand.n)&&rng()<0.8){ B.swapped=cand.s; res.swap={t,from:SITE,site:cand.s}; retarget(cand.s,t,A,pos,`${cand.s}へ回る`); A.forEach(a=>stanceSet(a,t,t+6,"cau")); } }
      // 攻めの読み（突入の前）。行き先を変えたら重ねない
      if (think&&!RX&&!B.rx&&!B.regroup&&!B.swapped&&t<PL.t-3&&!A.some(a=>dist(pos[a.id],PL)<80)){
        const HK=MAP.id+"|"+(r.seed||1)+"|"+r.plan.atk+"|"+r.plan.def, sites=Object.keys(SITE_POS).filter(s=>RETAKE_STAGE[s]);
        const ka=known("atk",t,8), cnt=s=>ka.filter(k=>dist(k,SITE_POS[s])<170).length;
        const reach=s=>{ let mx=0; for(const a of A) mx=Math.max(mx,(polyLen(pathBetween(pos[a.id],SITE_POS[s]))-70)/spd); return mx<=17&&t+Math.max(3,mx)+1.5+6+PLANT_T+5<r.duration?mx:null; }; /* いちばん遠い人が17秒以内に着ける所だけ */
        const pk=HUM.pick&&!B.pickChk&&t>=6&&A.length>=4&&A.length>Dd.length?res.kills.find(k=>t-k.t<=1&&k.victim[0]==="d"&&k._l):null;
        // 1) スタックを読む：狙うサイトに守りが3人以上いると分かったら、空いているサイトへ変える
        if (HUM.read&&!B.readChk&&t>=10&&(EXEC==null||t<=EXEC+1)&&A.length>=3&&cnt(SITE)>=3){ /* 突入を始める前まで（入り始めてからは引き返さない） */ B.readChk=1; const n=cnt(SITE), c=sites.filter(s=>s!==SITE).map(s=>({s,n:cnt(s),mx:reach(s)})).filter(o=>o.mx!=null).sort((a,b)=>a.n-b.n||a.mx-b.mx)[0];
          if (c&&c.n<=1&&h01(HK+"|read")<READ_P*(typeof gameIglK==="function"?gameIglK(r,res,t):1)){ B.swapped=c.s; res.read={t,from:SITE,site:c.s,n}; retarget(c.s,t,A,pos,`${SITE}に${n}人、${c.s}へ`); A.forEach(a=>stanceSet(a,t,t+5,"cau")); } }
        // 2) 守りを倒して人数有利：倒した場所のサイトが手薄なので、そこへすぐ切り替える（同じサイトや中央なら、予定を早めて入る）
        else if (pk){ B.pickChk=1; const S2=sites.slice().sort((a,b)=>dist(pk._l,SITE_POS[a])-dist(pk._l,SITE_POS[b]))[0], near=S2&&dist(pk._l,SITE_POS[S2])<200;
          if (h01(HK+"|pick")<PICK_P*(typeof gameIglK==="function"?gameIglK(r,res,t):1)){
            if (near&&S2!==SITE&&t<PL.t-10&&reach(S2)!=null&&cnt(S2)<=1){ B.swapped=S2; res.pick={t,from:SITE,site:S2}; retarget(S2,t,A,pos,`${S2}へ切り替え`); }
            else if ((!near||S2===SITE)&&EXEC!=null&&t<EXEC-6&&cnt(SITE)<=2){ res.pick={t,site:SITE,fast:1}; retarget(SITE,t,A,pos,"今入る",1); } } }
        // 3) 人数不利（2人以上の差）：ばらばらに作戦を続けず、守りの少ないサイトへ固まって入る
        else if (HUM.group&&!B.groupChk&&t>=8&&t<PL.t-8&&A.length>=2&&Dd.length-A.length>=2&&!res.kills.some(k=>t-k.t<=6.5&&k.victim[0]==="a"&&k._l&&dist(k._l,PL)<240)){ B.groupChk=1; /* サイトの入口で止められた直後は「下がって組み直す」に任せる */
          if (h01(HK+"|group")<GROUP_P*(typeof gameIglK==="function"?gameIglK(r,res,t):1)){ const c=sites.map(s=>({s,n:cnt(s),mx:reach(s)})).filter(o=>o.mx!=null).sort((a,b)=>a.n-b.n||a.mx-b.mx)[0];
            if (c){ res.group={t,site:c.s,from:SITE}; if(c.s!==SITE) B.swapped=c.s; retarget(c.s,t,A,pos,"固まって入る",1); A.forEach(a=>stanceSet(a,t,t+6,"cau")); } } }
      }
      // 攻めの先走り：突入の合図の3〜4秒前に、1人が先にサイトへ入ってしまう（味方のスモークやフラッシュがまだ出ていない）
      if (HUM.early&&think&&!B.earlyChk&&EXEC!=null&&!RX&&!B.rx&&!B.regroup&&t>=EXEC-4&&t<EXEC-2.5&&A.length>=4){ B.earlyChk=1;
        if (h01(MAP.id+"|"+(r.seed||1)+"|"+r.plan.atk+"|"+r.plan.def+"|early")<EARLY_P+(MOOD&&MOOD.atk<0?0.1:0)){
          const c=A.filter(a=>a!==B.carrier&&!inAI(a,t)&&!a.lurk).map(a=>{ const P=pathBetween(pos[a.id],PL); return {a,P,L:polyLen(P)}; }).filter(o=>o.L>80&&o.L<240&&!o.P.some(z=>z.lk)).sort((x,y)=>(TR[y.a.id].eager-TR[x.a.id].eager)||x.L-y.L)[0];
          if (c){ const q=pointAtDist(c.P,c.L-26); order(c.a,t+TR[c.a.id].rx*0.5,q.x,q.y,{until:t+8,m:"先に入る"}); stanceSet(c.a,t,t+7,"agg"); res.early={t,id:c.a.id}; } } }
      if (B.rx&&!B.rx.done&&t>=B.rx.ex){ B.rx.done=true; const S=B.rx.S, sm=((RX&&RX.smk)||execSmk())[S]||[];
        const ctl=A.filter(a=>canUse(a,"smoke")); sm.forEach((q,i)=>{ const c=ctl[i%Math.max(1,ctl.length)]; if(!(c&&useNow(c,"smoke",q[0],q[1],t))) A.some(a=>a!==c&&useNow(a,"smoke",q[0],q[1],t)); });
        A.some(a=>useNow(a,"recon",PL.x,PL.y,t));
        A.some(a=>useNow(a,"flash",PL.x,PL.y,t+1.5)); // フラッシュは入った後の撃ち合いで（R1・R5）
        A.forEach((a,i)=>{ const ang=i*1.26; order(a,t+0.5+(i%2)*0.5,PL.x+Math.cos(ang)*22,PL.y+Math.sin(ang)*22); });
      }
      if (!B.sp){ let best=null,bd=1e9; for(const a of A){ const d=dist(posRaw(a,PL.t,r),PL); if(d<bd){bd=d;best=a;} } B.carrier=best; B.sp={st:"c"}; }
      if (B.sp.st==="c"&&deadAt(B.carrier.id,t)){ const d=res.deaths[B.carrier.id]??manual[B.carrier.id], q=posRaw(B.carrier,d,r); B.sp={st:"d",x:q.x,y:q.y,t0:d}; B.spWaitT=null; B.spGo=false; B.picker=null; B.plantGo=false; B.prog=0; }
      if (B.sp.st==="d"){
        if (!B.picker||deadAt(B.picker.id,t)) B.picker=A.slice().sort((a,b)=>dist(pos[a.id],B.sp)-dist(pos[b.id],B.sp))[0];
        // 落ちたボムを見ている敵がいたら、1人ずつ走り込まない：スモークで切るか、味方が先にその敵を見に行ってから拾う
        const danger=known("atk",t,6).filter(k=>dist(k,B.sp)<230&&wallLos(k,B.sp)).sort((x,y)=>dist(x,B.sp)-dist(y,B.sp))[0];
        let wait=false;
        if (danger&&think){
          if (!B.spSmoke||t-B.spSmoke>14){ if(A.some(x=>dist(pos[x.id],danger)<300&&useNow(x,"smoke",(danger.x+B.sp.x)/2,(danger.y+B.sp.y)/2,t+0.5))){ B.spSmoke=t; } }
          if (!B.spSmoke||t-B.spSmoke>14){ const esc=A.filter(x=>x!==B.picker).sort((x,y)=>dist(pos[x.id],pos[B.picker.id])-dist(pos[y.id],pos[B.picker.id]))[0];
            if (esc){ order(esc,t,danger.x,danger.y); wait=dist(pos[esc.id],danger)>80; } }
          else wait=t-B.spSmoke<1.5;
          if (B.spGo) wait=false; if (wait&&B.spWaitT==null) B.spWaitT=t;
          if (wait&&t-B.spWaitT>=6){ B.spGo=true; wait=false; } B.spWait=wait; // 合計6秒以上は待たない（待ちと取りに行くのを繰り返さない）
        } else if (!danger) B.spWait=false;
        if (S._dbgId==="sp"&&think) res.dbgP=(res.dbgP||[]).concat(`${t}:drop(${Math.round(B.sp.x)},${Math.round(B.sp.y)}) pk${B.picker.id}(${Math.round(pos[B.picker.id].x)},${Math.round(pos[B.picker.id].y)}) wait${B.spWait} go${B.spGo} dg${danger?Math.round(danger.x)+','+Math.round(danger.y):'-'} ai${inAI(B.picker,t)}`);
        if (B.spWait){ if(think) order(B.picker,t,pos[B.picker.id].x,pos[B.picker.id].y,{exact:1}); }
        else if (think||!inAI(B.picker,t)) order(B.picker,t,B.sp.x,B.sp.y,{exact:1});
        if (dist(pos[B.picker.id],B.sp)<9){ res.drops.push({t0:B.sp.t0,t1:t,x:B.sp.x,y:B.sp.y}); B.carrier=B.picker; B.sp={st:"c"};
          if (t<PL.t-18&&t<r.duration-35){ const lw=B.carrier._aw[B.carrier._aw.length-1]; if(lw&&lw.t1===Infinity) lw.t1=t+0.25; } }
      }
      if (B.sp.st==="c"){
        const c=B.carrier, dc=Math.min(dist(pos[c.id],PL),dist(pos[c.id],PLW));
        if (!B.plantGo&&((t>=PL.t-8&&dc<45)||t>=PL.t+2||t>=r.duration-26)){ B.plantGo=true; order(c,t,PL.x,PL.y,{exact:1}); }
        // サイトを取れたら予定の時刻を待たずに設置へ（味方2人がサイトにいて、近くに敵がいると分かっていない）。ボムを拾い直した人が作戦の持ち場で待ち続けるのを防ぐ
        if (HUM.plantNow&&!B.plantGo&&think&&t>=8&&A.filter(a=>a!==c&&dist(pos[a.id],PL)<110&&!mov[a.id]).length>=2&&!known("atk",t,4).some(k=>dist(k,PL)<190)){ B.plantGo=true; res.plantNow=(res.plantNow||0)+1; order(c,t+TR[c.id].rx*0.5,PL.x,PL.y,{exact:1}); }
        if (B.plantGo&&(think||!inAI(c,t))) order(c,t,PL.x,PL.y,{exact:1});
        const threat=Dd.some(d=>dist(pos[c.id],pos[d.id])<140&&fightSee(pos[c.id],pos[d.id],t,r)&&canSee(st[c.id])); // 目の前に敵がいる間は設置せず撃ち合う（140px＝慎重な相手が撃ち合いを始める距離と同じ。150だと「撃ち合わないのに設置もしない」にらみ合いで時間切れになった）
        if (S._dbgId==="sp"&&think&&t%4===0&&t>=40) res.dbgP=(res.dbgP||[]).concat(`${t}:car${c.id} dc${dc.toFixed(1)} go${B.plantGo} mv${mov[c.id]} th${threat} p${B.prog} PLt${PL.t} at(${Math.round(pos[c.id].x)},${Math.round(pos[c.id].y)}) PL(${PL.x},${PL.y})`);
        if (S._dbgId===c.id&&think) res.dbgP=(res.dbgP||[]).concat(`${t}:dc${dc.toFixed(1)} go${B.plantGo} mv${mov[c.id]} th${threat} p${B.prog}`);
        if (B.plantGo&&dc<=6&&!mov[c.id]&&!threat) B.prog+=dt; else if (dc>6) B.prog=0;
        if (B.prog>=PLANT_T){ planted=true; B.tp=t; { const cq=pos[c.id]; if(dist(cq,PL)>3){ PL={...PL,x:Math.round(cq.x),y:Math.round(cq.y)}; PLW=PL; } } res.plant={t,x:PL.x,y:PL.y}; /* ボムは設置した人の足元に置かれる */ gain(c.id); say(c,t,"ボム設置"); onPlant(t,A,Dd,pos); }
      }
      // 突入に失敗したら1人ずつ入り続けない（プロの試合：先頭が倒されて後続が入れなかったら無理に入らない。止まって下がり、まとまってから入り直す）
      if (HUM.regroup&&think&&!B.regroup&&A.length>=2&&t>12&&t<r.duration-38){
        const rec=res.kills.filter(k=>t-k.t<=6&&k._l), lost=rec.filter(k=>k.victim[0]==="a"&&dist(k._l,PL)<240).length, got=rec.filter(k=>k.victim[0]==="d").length;
        if (lost>=2&&lost-got>=2&&!A.some(a=>dist(pos[a.id],PL)<70)){ B.regroup=t; const until=Math.round((t+9+rng()*3)*4)/4, aF=sideField("atk"); B.rgUntil=until; B.plantGo=false; B.prog=0; { const same=PLW===PL; PL={...PL,t:Math.max(PL.t,until+5)}; if(same) PLW=PL; } // r.plant そのものは書き換えない（次の判定に残ってしまう）
          A.forEach((a,i)=>{ if(B.sp&&B.sp.st==="d"&&a===B.picker) return; const q=descend(aF,pos[a.id],100+i*12); order(a,t+TR[a.id].rx*0.5,q.x,q.y,{until,m:i===0?"下がって組み直す":null}); stanceSet(a,t,until,"cau"); });
          res.regroup=(res.regroup||0)+1; } }
      // 終盤：時間が迫ったら全員でサイトへ
      if (!planted&&!B.late&&t>=r.duration-30){ B.late=true;
        A.forEach((a,i)=>{ if(a===B.carrier||a===B.picker||dist(pos[a.id],PL)<70) return; const ang=i*1.26; order(a,t+TR[a.id].rx*0.5,PL.x+Math.cos(ang)*35,PL.y+Math.sin(ang)*35); }); }
      // 守り：人数有利（2人以上）になったら前に出ている人はラインを1つ下げて相手の動きを待つ（動画 R14）
      if (think&&!planted&&!B.lineBack&&Dd.length-A.length>=2){ B.lineBack=1; let said=false;
        for (const d of Dd){ const s=SITE_POS[d.area]; if(!s||inAI(d,t)) continue; const dd=dist(pos[d.id],s); if(dd<70) continue;
          const poly=pathBetween(pos[d.id],s), L=polyLen(poly), q=pointAtDist(poly,Math.min(45,L-30)); order(d,t,q.x,q.y,{m:said?null:"ラインを下げる"}); said=true; stanceSet(d,t,t+20,"cau"); } }
      // 終盤の時間の使い方：設置されないまま残り25秒を切ったら、前に出ている守りは無理に撃ち合わず自分のサイトまで下がって時間を使う
      if (HUM.clock&&think&&!B.clock&&t>=r.duration-25&&Dd.length&&A.length){ B.clock=1; let n=0;
        for (const d of Dd){ const s=SITE_POS[d.area]; if(!s||inAI(d,t)) continue; const dd=dist(pos[d.id],s); if(dd<85) continue;
          const poly=pathBetween(pos[d.id],s), L=polyLen(poly), q=pointAtDist(poly,Math.max(10,Math.min(60,L-45))); order(d,t+TR[d.id].rx*0.5,q.x,q.y,{m:n?null:"時間を使う"}); stanceSet(d,t,t+8,"cau"); n++; }
        if (n) res.clock={t,n}; }
      // 静かなサイトから寄る：自分のサイトに20秒以上なにも来ず、反対側だけで音や姿があれば、2人いるサイトの1人が中間まで寄っておく（当たれば早く着き、フェイクなら振られる）
      if (HUM.drift&&think){ const LI=(B.lastInfo=B.lastInfo||{}), k1=known("def",t,1.5);
        for (const s in SITE_POS) if (k1.some(k=>dist(k,SITE_POS[s])<230)||r.utils.some(u=>u.team==="atk"&&!PERSIST.has(u.type)&&u.t<=t&&t-u.t<2&&dist(u,SITE_POS[s])<200)) LI[s]=t;
        if (!B.drift&&B.rotN===0&&t>=22&&t<r.duration-35&&Dd.length>=4&&h01(MAP.id+"|"+(r.seed||1)+"|"+r.plan.def+"|"+r.plan.atk+"|drift")<DRIFT_P){
          const ss=Object.keys(SITE_POS), hot=ss.filter(s=>LI[s]!=null&&t-LI[s]<5), quiet=ss.filter(s=>LI[s]==null||t-LI[s]>=20);
          if (hot.length===1) for (const q0 of quiet){ const s=hot[0], g=Dd.filter(d=>d.area===q0&&!inAI(d,t)&&dist(pos[d.id],SITE_POS[q0])<150); if(g.length<2) continue;
            const d=g.sort((x,y)=>dist(pos[x.id],SITE_POS[s])-dist(pos[y.id],SITE_POS[s]))[0];
            const st0=(RETAKE_STAGE[s]||[SITE_POS[s]]).map(u=>({u,P:pathBetween(pos[d.id],u)})).filter(o=>o.P&&!o.P.some(z=>z.lk)).sort((x,y)=>polyLen(x.P)-polyLen(y.P))[0]; if(!st0) continue; const L=polyLen(st0.P); if(L<140) continue;
            const w=pointAtDist(st0.P,L*0.45); B.drift={id:d.id,t,from:q0,to:s}; res.lean={t,id:d.id,from:q0,to:s}; order(d,t+TR[d.id].rx,w.x,w.y,{m:"寄る"}); break; } } }
      // 守り：情報でローテ。2人以上見えた／聞こえたサイトへ。中央の選手は全員、他サイトは2人いれば1人だけ向かい、アンカーは残る（3人以上確認できたら全員）
      if (think&&!planted&&B.rotN<3){
        const ka=known("def",t,3);
        for (const s in SITE_POS){ if (s===B.rotTo&&(B.rotAll||!HUM.stackRot)) continue;
          const heard=r.utils.filter(u=>u.team==="atk"&&!PERSIST.has(u.type)&&u.t<=t&&t-u.t<4&&dist(u,SITE_POS[s])<180).length; // スキルの音・見た目（フェイクにも反応してしまう）
          const tpH=(res.tps||[]).filter(e=>e.team==="atk"&&e.t>=0&&t-e.t<5&&dist(e,SITE_POS[s])<230&&!ka.some(k=>dist(k,e)<5)).length; // テレポーターの音（出口側に来た）
          const n=ka.filter(k=>dist(k,SITE_POS[s])<170).length+Math.min(2,heard+tpH);
          // 逆サイトに敵が固まった（3人以上の情報）：一度1人だけ寄せたあとでも、残りも追加で寄る（2回目の寄り）
          const esc=s===B.rotTo; if (esc&&n<3) continue;
          if (S._dbgId==="rot"&&t>15&&t<40) res.dbgR=(res.dbgR||[]).concat(`${t}:${s}:k${n-Math.min(2,heard)}h${heard}`);
          if (n<2){ // 音だけで1人分の情報：釣られやすい選手が1人だけ先に寄ってしまう（フェイクに引っかかる）
            if (n===1&&heard+tpH>=1&&!B.eagerGo){ const e=Dd.filter(d=>TR[d.id].eager&&!inAI(d,t)&&dist(pos[d.id],SITE_POS[s])>150&&dist(pos[d.id],SITE_POS[s])<420).sort((x,y)=>dist(pos[x.id],SITE_POS[s])-dist(pos[y.id],SITE_POS[s]))[0];
              if (e){ B.eagerGo=true; if(rng()<0.4){ const sts=RETAKE_STAGE[s]||[SITE_POS[s]], q=sts.slice().sort((u,v)=>dist(u,pos[e.id])-dist(v,pos[e.id]))[0]; order(e,t+TR[e.id].rx,q.x,q.y,{m:"寄る"}); res.eager=(res.eager||0)+1; } } }
            continue; }
          // 情報が入ってもすぐには動かない（プロの試合：6〜7秒は様子を見て、本当に来ていると分かったら2秒で位置を変える）。3人以上見えた・味方が倒された時はすぐ動く
          if (HUM.wait&&!esc){ const RS=(B.rotSeen=B.rotSeen||{}), kn3=ka.filter(k=>dist(k,SITE_POS[s])<170).length>=3, hit=res.kills.some(k=>t-k.t<4&&k.victim[0]==="d"&&k._l&&dist(k._l,SITE_POS[s])<190);
            if (!RS[s]||t-RS[s].last>4) RS[s]={t0:t,w:(t<6?Math.max(2,6.5+rng()*1.5-t):2.5+rng()*2.5)*(r.mt&&r.mt.rotW||1)};
            if (HUM.stackRot&&n>=3&&!RS[s].big){ RS[s].big=1; RS[s].w=Math.min(RS[s].w,(t<6?3:1)+rng()*1.2); } // 姿と音で3人以上：様子見を短く /* 1試合通し：前のラウンドでフェイクに振られた守りは長く様子を見る、同じサイトが続いたら早く寄る（match.js） */ RS[s].last=t; // 動画の「6〜7秒」は開始からの時間。開始直後の情報は7〜8秒まで、途中の情報は2.5〜5秒様子を見る
            if (!kn3&&!hit&&!ka.some(k=>dist(k,SITE_POS[s])<85)&&t-RS[s].t0<RS[s].w) continue; } // サイトの中まで入られていたら待たない
          if (esc){ B.rotAll=1; } else { B.rotTo=s; B.rotN++; } if (n>=3) B.rotAll=1; let said=false; const RG=(B.rotGo=B.rotGo||{}); if(B.drift&&res.lean&&s===B.drift.from) res.lean.back=1;
          const areaNow=d=>{ let b="M",bd=170; for(const s2 in SITE_POS){ const dd=dist(SITE_POS[s2],pos[d.id]); if(dd<bd){bd=dd;b=s2;} } return b; };
          const bySite={}; Dd.forEach(d=>{ const ar=areaNow(d); (bySite[ar]=bySite[ar]||[]).push(d); });
          const go=[];
          for (const ar in bySite){ if (ar===s) continue; const g=bySite[ar].filter(d=>!(esc&&RG[d.id]));
            if (!SITE_POS[ar]||n>=3) go.push(...g);
            else if (g.length>=2) go.push(g.sort((x,y)=>dist(pos[x.id],SITE_POS[s])-dist(pos[y.id],SITE_POS[s]))[0]); }
          // 裏取り（動画 スプリット R2・R7・R17、アビス R7：攻めが片方のサイトに寄り切ったら、逆のサイトの守りの1人が攻めのスポーン側を回って背後へ）。3人以上が見えた時だけ
          if (HUM.flank&&!B.flankPre&&n>=3&&t>12&&go.length>=2&&Dd.length>=4&&h01(MAP.id+"|"+(r.seed||1)+"|"+s+"|"+r.plan.def+"|fpre")<FLANK_PRE_P){ const fs=flankSpot(s);
            const c=fs&&go.map(d=>({d,L:flankWay(pos[d.id],fs,SITE_POS[s])})).filter(o=>o.L!=null&&o.L<=560&&dist(pos[o.d.id],SITE_POS[s])>230).sort((x,y)=>x.L-y.L)[0];
            if (c){ B.flankPre=c.d.id; B.flankS=s; go.splice(go.indexOf(c.d),1); order(c.d,t+TR[c.d.id].rx,fs.x,fs.y,{m:"裏へ回る"}); res.flank={t,id:c.d.id,L:Math.round(c.L),pre:1,site:s}; } }
          go.forEach((d,i)=>{ const sts=RETAKE_STAGE[s]||[SITE_POS[s]];
            const ls=sts.map(q=>({q,L:polyLen(pathBetween(pos[d.id],q))})).sort((a,b)=>a.L-b.L); let best=ls[0].q;
            // 2人目以降は、遠回りでなければ別の入口から寄って挟む（動画 R13・R14 のミニマップ：近い人が正面、遠い人は別の通路から横・後ろへ）
            if (i%2===1&&ls[1]&&ls[1].L<=ls[0].L*1.5+40) best=ls[1].q;
            const tr=TR[d.id], big=HUM.stackRot&&n>=3, dl=big?tr.rx*0.5:tr.rx+(tr.hes>0.8?1+tr.hes*1.5:0); // 動き出すまでの反応と、迷い（固まって来たと分かれば迷わない）
            RG[d.id]=1; order(d,t+dl+i*(big?0.15:0.3),best.x+(i-2)*8,best.y+((i%2)?8:-8),{m:said?null:esc?"全員寄る":"ローテ"}); said=true; });
          if (esc) res.rotEsc=(res.rotEsc||0)+1;
          break;
        }
      }
    }
    // ===== 設置後 =====
    if (planted){
      for(const p of RVNEW.splice(0)) if(p.team==="atk"&&!deadAt(p.id,t)) assignHold(p,t,A,pos); // 設置後に起きた攻めにも見張り位置を割り当てる
      const tl=B.tp+SPIKE_T-t, onSpike=Dd.filter(d=>dist(pos[d.id],PL)<10);
      if (known("def",t,0).length) B.lastAtkSeen=t;
      // 解除の進み（3.5秒で半分のチェックポイント）
      const burning=r.utils.some(u=>u.type==="molly"&&utilActive(u,t)&&dist(u,PL)<(u.r||17)+6);
      if (onSpike.length&&!burning){ if(B.defT0==null) B.defT0=t; if(!B.defSay){ say(onSpike[0],t,"解除"); B.defSay=true; } B.dprog+=dt; if(B.dprog>=HALF_T) B.half=true; }
      else { B.dprog=B.half?HALF_T:0; B.defSay=false; }
      if (B.dprog>=DEFUSE_T){ res.result={t,win:"def",why:"ボム解除"}; if(onSpike[0]) gain(onSpike[0].id); break; }
      if (think){
        // ---- 攻め：ボムを見張り、解除の音がしたら止めに行く ----
        const defusing=onSpike.length>0;
        if (B.look&&think){ const a=A.find(x=>x.id===B.look), h=a&&B.holds[a.id]; // 見張り：守りがサイトに集まってきたか、サイトの味方が1人以下になったら寄る
          if (!a||!h||!h.far) B.look=null;
          else if (known("atk",t,5).filter(k=>dist(k,PL)<170).length>=2||A.filter(x=>x!==a&&dist(pos[x.id],PL)<190).length<=1){ B.look=null; delete B.holds[a.id]; assignHold(a,t+TR[a.id].rx*0.5,A,pos); } }
        for (const a of A){
          const h=B.holds[a.id];
          if (defusing){
            const tgt=onSpike[0], seeIt=fightSee(pos[a.id],pos[tgt.id],t,r);
            if (!seeIt){ const v={x:pos[a.id].x-PL.x,y:pos[a.id].y-PL.y}, L=Math.hypot(v.x,v.y)||1; order(a,t,PL.x+v.x/L*18,PL.y+v.y/L*18); B.contest[a.id]=t; stanceSet(a,t,t+3,"agg"); }
            if (!B.mollied[a.id]&&dist(pos[a.id],PL)<260&&["molly","slow","stun"].some(ty=>useNow(a,ty,PL.x,PL.y,t+0.5))) B.mollied[a.id]=1;
          } else if (B.contest[a.id]!=null&&t-B.contest[a.id]>1.5&&h){ order(a,t,h.x,h.y); B.contest[a.id]=null; }
          else if (!h&&!inAI(a,t)) assignHold(a,t,A,pos);
          else if (h&&!mov[a.id]&&dist(pos[a.id],h)>24){ const ct=curTarget(a,t+2); if(!ct||dist(ct,h)>24) order(a,t,h.x,h.y,HUM.walk&&dist(pos[a.id],h)<90?{v:0.58}:{}); } // 見張り位置への指示がほかの動きで消えた人（設置した本人がボムの上に残っていた）
        }
        // ---- 守り：リテイクかセーブか、解除役とカバー役 ----
        defThink(t,tl,A,Dd,pos,mov);
      }
    }
    RVNEW.length=0;
    micro(t,think,A,Dd,pos,mov,st);
    // ===== 撃ち合い =====
    const killed=new Set(burned);
    A.forEach((a,ia)=>Dd.forEach((d,id)=>{
      if (killed.has(a.id)||killed.has(d.id)) return;
      if (IMM[a.id]>t||IMM[d.id]>t){ exp[a.id+d.id]=0; return; } // 無敵の間は撃てない・撃たれない
      const k=a.id+d.id, rng0=Math.max(RG[a.id],RG[d.id]), dd1=dist(pos[a.id],pos[d.id]), see=dd1<rng0&&!pos[a.id].hide&&!pos[d.id].hide&&bodyLos(pos[a.id],pos[d.id])&&(dd1<16||!blocked(pos[a.id],pos[d.id],t,r)); // すぐ目の前ならスモークの中でも撃ち合う
      const cA=see&&canSee(st[a.id]), cD=see&&canSee(st[d.id]);
      if (!cA&&!cD){ exp[k]=0; return; }
      const dd=dist(pos[a.id],pos[d.id]);
      const jg=x=>J[x.id]&&t<J[x.id].until?J[x.id].f:1; // ジグル・ジャンプピーク中は当てにくい（情報だけ取って戻る）
      const mA=mov[a.id]&&jg(a)===1, mD=mov[d.id]&&jg(d)===1;
      const planting=(!planted&&a===B.carrier&&B.prog>0)||(planted&&PL&&B.dprog>(B.half?HALF_T:0)&&dist(pos[d.id],PL)<12); // 設置中・解除中の相手が見えているなら、遠くても慎重でも撃つ
      if (!planted&&!mA&&!mD&&dd>150&&!planting){ exp[k]=0; return; } // お互い止まって遠くの角を見合っている＝にらみ合い
      if (t<12&&dd>110){ exp[k]=0; return; } // 開幕は遠距離で撃ち合わずスペースを取る
      const sa=stanceAt(a,t,r), sd=stanceAt(d,t,r), ag=sa==="agg"||sd==="agg";
      if (!ag&&(sa==="cau"||sd==="cau")&&dd>140&&!planting){ exp[k]=0; return; } // 慎重：遠くの撃ち合いはしない
      const sk=(ag?1.4:1)*(sa==="cau"&&!ag?0.7:1)*(sd==="cau"&&!ag?0.7:1); // 強気は撃ち合いを早く始め、慎重は顔を出す時間が短い
      if (!exp[k]){ // 撃ち合いの始まり：見ていない方向から出られた側は不利。近くの味方は一緒に顔を出す
        OFF[k]=HUM.off?{a:!inFovO(FP[a.id],pos[a.id],pos[d.id]),d:!inFovO(FP[d.id],pos[d.id],pos[a.id])}:{};
        { const kn=(K,e)=>{ const q=K[e.id]; return !!q&&t-q.t<=4&&dist(q,pos[e.id])<50; }, pa=(f,from,to)=>f!=null&&Math.abs(((Math.atan2(to.y-from.y,to.x-from.x)-f+3*Math.PI)%(2*Math.PI))-Math.PI)<0.45;
          OFF[k].ka=kn(KP.atk,d); OFF[k].kd=kn(KP.def,a); OFF[k].pa=!mov[a.id]&&pa(FP[a.id],pos[a.id],pos[d.id]); OFF[k].pd=!mov[d.id]&&pa(FP[d.id],pos[d.id],pos[a.id]);
          const F=res.fst||(res.fst={n:0,stA:0,stD:0,offStA:0,offStD:0,preA:0,preD:0,offMvA:0,offMvD:0}); F.n++; if(!mov[a.id]){ F.stA++; if(OFF[k].a) F.offStA++; if(OFF[k].pa) F.preA++; } else if(OFF[k].a) F.offMvA++; if(!mov[d.id]){ F.stD++; if(OFF[k].d) F.offStD++; if(OFF[k].pd) F.preD++; } else if(OFF[k].d) F.offMvD++; }
        if (HUM.jp&&t>=0&&!planted) for(const [x,y,T] of [[a,d,A],[d,a,Dd]]){ if(!mov[x.id]) continue;
          const m=T.filter(m=>m!==x&&!killed.has(m.id)&&!mov[m.id]&&!(JP[m.id]>t)&&!inAI(m,t)&&m!==B.carrier&&dist(pos[m.id],pos[x.id])<70&&!seeM[m.team==="atk"?m.id+y.id:y.id+m.id]).sort((u,v)=>dist(pos[u.id],pos[x.id])-dist(pos[v.id],pos[x.id]))[0];
          if (m){ JP[m.id]=t+6; const px=pos[x.id], vx=pos[y.id].x-px.x, vy=pos[y.id].y-px.y, L=Math.hypot(vx,vy)||1, sg=((pos[m.id].x-px.x)*(-vy)+(pos[m.id].y-px.y)*vx)>=0?1:-1;
            for (const o of [10,6]){ const q={x:px.x-vy/L*o*sg,y:px.y+vx/L*o*sg}; if(isWalk(q.x,q.y)&&los(pos[m.id],q)){ order(m,t,q.x,q.y,{until:t+3}); stanceSet(m,t,t+3,"agg"); res.jp=(res.jp||0)+1; break; } } } }
      }
      exp[k]=(exp[k]||0)+dt*Math.min(jg(a),jg(d))*sk; if (exp[k]<0.25+dd/1000) return; // 視界に入ってから約0.3〜0.5秒で決着
      const busy=x=>(planted&&x.team==="def"&&dist(pos[x.id],PL)<10)||(!planted&&x===B.carrier&&B.prog>0);
      const score=(x,y,can,team)=>{
        let s=can?1:0.12; const ss=st[x.id];
        if (OFF[k]&&OFF[k][x===a?"a":"d"]) s*=0.5; // 見ていない方向から撃たれた（振り向く分遅れる）
        s*=TR[x.id].aim*TR[x.id].form; // 選手ごとの撃ち合いの強さと調子
        s*=wEff(LD[x.id].w,dd,mov[x.id]); // 武器の得意距離
        if (WPF.hp) s*=0.55+0.45*Math.min(1,(HP[x.id]+AR[x.id])/150); // 体力とアーマーが減っていると撃ち負けやすい
        { const dk=TR[x.id].dk??1, db=f=>1-(1-f)*dk; // dk＝相手チームのスキルの上手さ（ゲーム側の能力値）。高いほど妨害が強く効く
        if(ss.has("stunned")) s*=db(0.45); if(ss.has("slowed")) s*=db(0.8); if(ss.has("burning")) s*=db(0.8); if(ss.has("suppressed")) s*=db(0.9);
        if(ss.has("revealed")) s*=db(0.85); if(ss.has("healing")) s*=1.1; }
        if (TR[x.id].men!=null){ const less=(x.team==="atk"?Dd.length-A.length:A.length-Dd.length); if(less>0) s*=1-Math.min(3,less)*0.07*(1-TR[x.id].men); } // 人数不利の時、メンタルが低いほど崩れる
        if(!mov[x.id]) s*=HUM.pre?(OFF[k]&&OFF[k][x===a?"pa":"pd"]?1.5:1.15):1.3; // 角待ち：止まって、相手が出てくる所に照準を置いていた側が有利（置きエイム）
        if (HUM.info&&OFF[k]&&!OFF[k][x===a?"ka":"kd"]) s*=0.82; // 相手の居場所を前もって知らなかった（どこにいるか探しながら撃つ）
        if (!planted&&x.team==="def"&&!mov[x.id]) s*=DEF_HOLD; // 設置前の守り：遮蔽物と決まった射線を使って待てる
        if(busy(x)) s*=0.4;    // 設置中・解除中は撃ち合えない
        if(RVW[x.id]>t) s*=0.3; // 起き上がった直後はまだ撃てない
        s*=BM[x.id];       // ウルトなどの強化（ツール・ド・フォース等）
        const mates=team.filter(m=>m!==x&&!killed.has(m.id)&&fightSee(pos[m.id],pos[y.id],t,r)&&canSee(st[m.id])).length;
        return s*(1+0.4*mates);
      };
      const sA=score(a,d,cA,A), sD=score(d,a,cD,Dd);
      const rnd=mulberry((r.seed||1)*7919+step*131+ia*17+id)();
      const [w,l]=rnd<sA/(sA+sD)?[a,d]:[d,a];
      if (manual[l.id]!=null&&manual[l.id]>t) return;
      if (lastKill[w.id]!=null&&t-lastKill[w.id]<0.6) return; // 1人を倒した直後は次の相手に照準を合わせ直す時間がいる
      lastKill[w.id]=t; B.afterKill.push({id:w.id,t});
      { // 撃ち勝った側も、きわどい撃ち合いほど弾をもらう（相手の武器の胴体ダメージ×0〜2発）
        const sW=w===a?sA:sD, sL=w===a?sD:sA, q=sL/(sW+sL), r2=mulberry((r.seed||1)*7919+step*131+ia*17+id+977)(), n=r2<q*0.5?2:r2<Math.min(0.85,q*1.5)?1:0;
        if (n&&WPF.chip){ const WL=WEAPONS[LD[l.id].w]||WEAPONS.vandal; hurt(w.id,n*WL.body*Math.min(1,wEff(LD[l.id].w,dd,false))); if(HP[w.id]<1) HP[w.id]=1; } }
      res.deaths[l.id]=t; onDeath(l.id,t,pos[l.id]); gain(w.id); gain(l.id); res.kills.push({t,killer:w.id,victim:l.id,_w:{x:Math.round(pos[w.id].x),y:Math.round(pos[w.id].y)},_l:{x:Math.round(pos[l.id].x),y:Math.round(pos[l.id].y)}}); killed.add(l.id);
      for(const cid in NDY){ if(cid[0]!==w.id[0]||!pos[cid]) continue; if(cid===w.id||(fightSee(pos[cid],pos[l.id],t,r)&&canSee(st[cid]))) NDY[cid].ok=true; } // クローヴ：自分のキルか、一緒に撃っていた味方のキル（アシスト）で生き残る
      for(const kk in exp) if(kk.includes(l.id)) exp[kk]=0;
      know[l.team][w.id]={t,x:pos[w.id].x,y:pos[w.id].y,s:"see"}; // 倒された位置から撃った敵はばれる
      if (!planted) trade(l,w,t,alive,pos);
    }));
    KP={atk:{...know.atk},def:{...know.def}};
  }
  for(const p of ps) if(manual[p.id]!=null&&!res.kills.some(k=>k.victim===p.id)) res.kills.push({t:manual[p.id],killer:null,victim:p.id});
  res.kills.sort((a,b)=>a.t-b.t);
  if (B.sp&&B.sp.st==="d") res.drops.push({t0:B.sp.t0,t1:Infinity,x:B.sp.x,y:B.sp.y});
  res.says.sort((a,b)=>a.t-b.t);
  res.ultEnd={...B.up};
  if (B.tp!=null) res.rtk={tp:B.tp,commit:B.commitT??null,def0:B.defT0??null,stageT:B.stageT??null,saved:res.saved.length,svw:B.svw||null};
  return res;

  // ---- 味方がやられたら、近くの味方がその場所を撃ち返しに行く（トレード）----
  function trade(victim,killer,t,alive,pos){
    const vp=pos[victim.id]; let best=null,bd=150;
    for(const m of alive){ if(m.team!==victim.team||m===victim||deadAt(m.id,t)) continue; if((m===B.carrier&&B.plantGo)||(B.sp&&B.sp.st==="d"&&m===B.picker)) continue;
      const d=dist(pos[m.id],vp); if(d<bd&&polyLen(pathBetween(pos[m.id],vp))<210){bd=d;best=m;} }
    if (best){ const v={x:pos[best.id].x-vp.x,y:pos[best.id].y-vp.y}, L=Math.hypot(v.x,v.y)||1; order(best,t+0.15+TR[best.id].rx*0.4,vp.x+v.x/L*8,vp.y+v.y/L*8,{until:t+5}); }
  }
  // ---- 設置した瞬間：攻めは見張り位置へ、守りは状況判断開始 ----
  function onPlant(t,A,Dd,pos){
    B.field=distField(PL);
    const stages=RETAKE_STAGE[SITE]||[SITE_POS[SITE]];
    const cands=[];
    // アビスは設置後、来た通路（サイトの外）まで下がってボムを見ることが多い（動画 アビス R3・R5・R11）：遠い見張り位置も候補に入れ、遠いほど選びやすくする
    const far=!!MAPD.ppFar, rads=far?[40,60,80,100,125,150,180,210]:[40,60,80,100,125,150], rw=far?0.6:0.35;
    for(let ang=0;ang<360;ang+=12) for(const rad of rads){
      const q={x:PL.x+Math.cos(ang*Math.PI/180)*rad,y:PL.y+Math.sin(ang*Math.PI/180)*rad};
      if (!isWalk(q.x,q.y)||!wallLos(q,PL)) continue;
      const pd=fieldAt(B.field,q); if (pd>rad*1.8+20) continue;
      const ds=Math.min(...stages.map(s=>dist(s,q)));
      cands.push({x:q.x,y:q.y,sc:Math.min(ds,170)+rad*rw});
    }
    B.cands=cands.sort((a,b)=>b.sc-a.sc);
    // 遠くの見張り（動画 スプリット R14・R15：設置後も中央の下に1人残り、守りの寄りを見張る）。潜伏役がボムから遠い時だけ、その場に残す
    { const far=A.filter(a=>a.lurk&&fieldAt(B.field,pos[a.id])>300); if(HUM.lookout&&far.length===1&&A.length>=3){ const a=far[0], q=pos[a.id]; B.holds[a.id]={x:q.x,y:q.y,far:1}; B.look=a.id; res.lookout=(res.lookout||0)+1; } }
    for(const a of A.slice().sort((x,y)=>dist(pos[x.id],PL)-dist(pos[y.id],PL))) if(!(B.holds[a.id]&&B.holds[a.id].far)) assignHold(a,t+TR[a.id].rx*0.6,A,pos);
    // 守り：集合場所＝全員の移動距離の合計が最小になる待機位置
    let bs=stages[0],bl=1e9; for(const s of stages){ const L=Dd.reduce((acc,d)=>acc+polyLen(pathBetween(pos[d.id],s)),0); if(L<bl){bl=L;bs=s;} }
    B.stage=bs;
    // リテイクは2方向から（動画 R5：Cリンク側2人＋Cの奥側2人が同時に入る）。60px以上離れた別の集合場所があり、そちらのほうが近い人はそこに集まる
    // 集合場所は2つ（RETAKE_SPLIT＝動画の位置、無ければ60px以上離れた別の待機位置）。近いほうへ集まり、3人以上で片側が空なら遠回りの少ない人が回る（4人以上は2人ずつ）
    B.stg={}; if (HUM.retake&&Dd.length){ const SP=typeof RETAKE_SPLIT!=="undefined"&&RETAKE_SPLIT[MAP.id]&&RETAKE_SPLIT[MAP.id][SITE]||null;
      const tot=s=>Dd.reduce((acc,d)=>acc+polyLen(pathBetween(pos[d.id],s)),0), alt=SP?null:stages.filter(s=>dist(s,bs)>=60).sort((x,y)=>tot(x)-tot(y))[0], two=SP||(alt?[bs,alt]:null);
      if (two){ const L=Dd.map(d=>({d,l:two.map(s=>polyLen(pathBetween(pos[d.id],s)))})), side=L.map(e=>e.l[1]<e.l[0]-25?1:0), n=L.length, want=n>=4?2:n===3?1:0;
        for(const k of [0,1]){ let guard=0; while(side.filter(x=>x===k).length<want&&side.filter(x=>x!==k).length>want&&guard++<4){ let bi=-1,bd=260; L.forEach((e,i)=>{ if(side[i]===k) return; const det=e.l[k]-e.l[1-k]; if(det<bd){bd=det;bi=i;} }); if(bi<0) break; side[bi]=k; } }
        L.forEach((e,i)=>{ B.stg[e.d.id]=two[side[i]]; }); if(SP) B.stage=two[side.filter(x=>x===1).length>n/2?1:0]; res.rtk2=[side.filter(x=>x===0).length,side.filter(x=>x===1).length]; } }
    // 3方向目＝裏取り（動画 ロータス R1：守りの1人が攻めのスポーン側を回って攻めの背後から入り、3方向で取り返した。スプリット R2・R7、アビス R7 も同じ回り方）
    // 遠くにいる守り（別のサイトにいた人）のうち、ボムの近くを通らずに攻めの入口の外側へ回れる人が1人だけ回る。設置前から回っていた人はそのまま続ける
    if (HUM.flank&&HUM.retake&&Dd.length>=3){ const fs=flankSpot(SITE), pre=Dd.find(d=>d.id===B.flankPre&&B.flankS===SITE);
      if (fs){ let best=null;
        if (pre){ const L=flankWay(pos[pre.id],fs,PL); if(L!=null&&L<=560) best={d:pre,L}; }
        if (!best&&h01(MAP.id+"|"+(r.seed||1)+"|"+SITE+"|"+r.plan.atk+"|flank")<FLANK_P) for(const d of Dd){ if(fieldAt(B.field,pos[d.id])<230) continue; const L=flankWay(pos[d.id],fs,PL); if(L==null||L>520) continue;
          const base=polyLen(pathBetween(pos[d.id],B.stg[d.id]||B.stage)); if(L>base+330) continue; if(!best||L<best.L) best={d,L}; }
        if (best){ B.stg[best.d.id]=fs; B.flank=best.d.id; res.flank={t,id:best.d.id,L:Math.round(best.L),post:1,pre:pre?1:0}; } } }
  }
  // 裏取りの行き先：攻めが入ってきた入口（メイン）の外側＝攻めのスポーン寄りへ約75px
  function flankSpot(s){ const sp=(retakeSpots()[s]||[]).filter(q=>!q.own)[0]; if(!sp) return null; const q=descend(sideField("atk"),sp,75); return isWalk(q.x,q.y)&&dist(q,SITE_POS[s])>80&&dist(q,sp)>40?q:null; }
  // そこまでの道：サイト（ボム）の近くを通らない・マップのテレポーターを使わない時だけ、長さ（px）を返す
  function flankWay(from,fs,ref){ const P=pathBetween(from,fs); if(!P||P.length<2||P.some(q=>q.lk&&q.lk.k!=="door"&&q.lk.k!=="win")) return null; if(samplePoly(P,8).some(q=>dist(q,ref)<105)) return null; return polyLen(P); }
  function assignHold(a,t,A,pos){
    if (!B.cands||!B.cands.length) return;
    const taken=Object.entries(B.holds).filter(([id])=>id!==a.id&&!deadAt(id,t)).map(([,h])=>h);
    let best=null,bs=-1e9;
    for(const c of B.cands.slice(0,60)){ if(taken.some(h=>dist(h,c)<45)) continue; const s=c.sc-0.5*dist(pos[a.id],c); if(s>bs){bs=s;best=c;} }
    if (!best) best=B.cands[0];
    B.holds[a.id]=best; order(a,t,best.x,best.y,HUM.walk&&dist(pos[a.id],best)<90?{v:0.58}:{}); // 近い見張り位置へは歩いて（足音を出さずに）移る
    if (S._dbgId===a.id) (res.dbgI=res.dbgI||[]).push(`${t}:hold ${Math.round(best.x)},${Math.round(best.y)} cands${B.cands.length} PL${PL.x},${PL.y} → ${JSON.stringify(curTarget(a,t+0.3))}`);
  }
  // ===== 強化・射程 =====
  function activeBuffs(p,t){ return r.utils.filter(u=>u.owner===p.id&&u.type==="buff"&&utilActive(u,t)); }
  function buffMul(p,t){ let m=1; for(const u of activeBuffs(p,t)) m*=BUFF_MUL[u.n]??1.15; return m; }
  function rangeOf(p,t){ return activeBuffs(p,t).some(u=>u.n==="ツール・ド・フォース")?330:250; }
  function abByName(p,names){ const ag=agentDef(p.ag); if(!ag) return null; return ag.ab.find(b=>names.includes(b.n))||null; }
  function canUseAb(p,ab,t){ if(!ab) return false; if(posRaw(p,t,r).hide) return false; // テレポーター・ジップラインの途中は使えない
 if(ab.k==="X") return !r.utils.some(u=>u.owner===p.id&&u.ab==="X"); const c=chargeOf(p,{n:ab.n,ab:ab.k}); const n=c?c[0]:1;
    return r.utils.filter(u=>u.owner===p.id&&u.n===ab.n&&!u._void).length<n; }
  function pushAb(p,ab,x,y,t,dur){ const o={type:ab.type,n:ab.n,r:ab.r,dur:dur??ab.dur,t:Math.round(t*4)/4,team:p.team,owner:p.id,ab:ab.k,x:Math.round(x),y:Math.round(y),dyn:1}; const sp=skillSpec(o), q=posRaw(p,t,r); o.ct=o.t; o.cx=Math.round(q.x); o.cy=Math.round(q.y); if(sp.k==='self'&&ab.type!=='move'&&ab.type!=='teleport'){ o.x=o.cx; o.y=o.cy; } r.utils.push(o); }
  // ---- ウルトの使いどころ（見えている敵・サイトへの突入・設置後・リテイク）----
  function ultPlan(p,ab,t,A,Dd,pos){
    const me=pos[p.id], foes=p.team==="atk"?Dd:A;
    const seenE=foes.filter(e=>!pos[e.id].hide&&dist(pos[e.id],me)<200&&bodyLos(me,pos[e.id])&&!blocked(me,pos[e.id],t,r));
    const cen=L=>L.length?{x:L.reduce((s0,e)=>s0+pos[e.id].x,0)/L.length,y:L.reduce((s0,e)=>s0+pos[e.id].y,0)/L.length}:null;
    const kn=(c,R0)=>known(p.team,t,3).filter(k=>dist(k,c)<R0);
    const kc=L=>L.length?{x:L.reduce((s0,k)=>s0+k.x,0)/L.length,y:L.reduce((s0,k)=>s0+k.y,0)/L.length}:null;
    if (ab.type==="revive"||ab.type==="move"||ab.n===NDY_N) return null; // 蘇生は resThink、死後の復活は onDeath、ワープは warpThink が担当
    if (ab.n==="ニューラルセフト"){ const k=res.kills.find(k=>{ const v=ps.find(x=>x.id===k.victim); return v&&v.team!==p.team&&t-k.t<6&&dist(posRaw(v,k.t,r),me)<18*PX_M; }); if(!k) return null; const v=ps.find(x=>x.id===k.victim); return posRaw(v,k.t,r); }
    if (ab.type==="buff"){
      const entering=PL&&!planted&&dist(me,PL)<150&&t>=8;
      const go=ab.n==="ツール・ド・フォース"?(p.team==="def"?t>=1:(PL&&!planted&&dist(me,PL)<230)):(p.team==="atk"?entering||(seenE.length>=1&&t>=8):seenE.length>=2||(planted&&seenE.length>=1)||(B.commit&&dist(me,PL)<220));
      return go?me:null; }
    if (p.team==="atk"){
      if (!planted){ if(!PL||t<8||dist(me,PL)>220) return seenE.length>=2?cen(seenE):null; const k=kn(PL,200); return kc(k)||cen(seenE)||PL; }
      // 設置後：ヴァイパーズピットとロックダウンはすぐボムに、火・スロウは解除が始まったら、他は守りが見えたら
      if (ab.n==="ヴァイパーズピット"||ab.n==="ロックダウン") return PL;
      if (ab.type==="molly"||ab.type==="slow") return B.dprog>0?PL:null;
      const k=kn(PL,220); return (k.length||seenE.length)?(kc(k)||cen(seenE)):null; }
    // 守り
    if (planted){ if(!(B.commit&&dist(me,PL)<260)) return null; const k=kn(PL,200); return kc(k)||PL; }
    if (t<10) return null; // 守りが開幕すぐに使うことはない（攻めが来てから）
    const k=kn(me,160); if (seenE.length>=2||k.length>=2) return cen(seenE)||kc(k);
    return null;
  }
  function castUlt(p,ab,x,y,t){ const pp=posRaw(p,t,r);
    const o={type:ab.type,n:ab.n,r:ab.r,dur:ab.dur,t:Math.round(t*4)/4,team:p.team,owner:p.id,ab:ab.k,x:Math.round(x),y:Math.round(y),dyn:1};
    if (ab.shape==="line"||AT[ab.type]?.line){ o.x2=o.x; o.y2=o.y; o.x=Math.round(pp.x); o.y=Math.round(pp.y); }
    deliverNow(r,o,p,Math.round(t*4)/4); r.utils.push(o); }
  function sideC(team){ const sp=team==="atk"?SPAWN_ATK:SPAWN_DEF; return {x:sp.reduce((s,q)=>s+q[0],0)/sp.length,y:sp.reduce((s,q)=>s+q[1],0)/sp.length,side:team}; }
  function along(from,to,d){ if(to&&to.side) return descend(sideField(to.side),from,d); if(to===PL&&B.field) return descend(B.field,from,d);
    { const v={x:to.x-from.x,y:to.y-from.y}, L=Math.hypot(v.x,v.y)||1, q={x:from.x+v.x/L*Math.min(d,L),y:from.y+v.y/L*Math.min(d,L)}; if(isWalk(q.x,q.y)&&los(from,q)) return q; } // まっすぐ行けるならそれで（経路探索を省く）
    if (dist(from,to)>160){ const v={x:to.x-from.x,y:to.y-from.y}, L=Math.hypot(v.x,v.y); to={x:from.x+v.x/L*160,y:from.y+v.y/L*160}; if(!isWalk(to.x,to.y)) to=snapWalk(to.x,to.y); }
    const poly=pathBetween(from,to), L=polyLen(poly), q=pointAtDist(poly,Math.min(d,L));
    if (q.lk&&(q.hide||q.wait)&&(q.lk.k==="door"||q.lk.k==="win")) return {x:q.lk.a.x,y:q.lk.a.y,atLink:1}; /* 扉・窓の途中は行き先にしない（その手前まで） */
    return q; }
  function nextPlanKey(p,t){ let n=Infinity; for(const k of p.keys) if(!k.rot&&k.t>t+0.01&&k.t<n) n=k.t; return n; }
  function fx(o){ res.fx.push(o); }
  // 撃ち合いの後：まだ敵が見えていたらスキルで下がる（ジェットのテイルウィンド、チェンバーのランデヴーなど）
  function escape(id,t,A,Dd,pos,st){
    t=Math.round((t+0.5)*4)/4; // 倒した瞬間の位置はそのまま（その時刻から動かすと、撃った時と違う場所に描かれて壁越しに見える）
    const p=ps.find(q=>q.id===id); if(!p||deadAt(id,t)||!pos[id]) return;
    const foes=(p.team==="atk"?Dd:A).filter(e=>pos[e.id]&&geoSee(pos[id],pos[e.id],t,r)&&dist(pos[id],pos[e.id])<230);
    const anc0=r.utils.find(u=>u.owner===id&&u.type==="anchor"&&utilActive(u,t)&&dist(u,pos[id])<=(u.r||100));
    if (!foes.length&&!(anc0&&dist(anc0,pos[id])>25)) return; // チェンバーは倒したらランデヴーで下がる（トレードされない位置へ）
    const back=along(pos[id],p.team==="atk"&&planted?(B.holds[id]||sideC(p.team)):sideC(p.team),40);
    const stick=planted||inAI(p,t)?Infinity:t+4;
    // チェンバー：ランデヴーの範囲内ならテレポート（30秒に1回）
    const anc=r.utils.find(u=>u.owner===id&&u.type==="anchor"&&utilActive(u,t)&&dist(u,pos[id])<=(u.r||100));
    if (anc&&!(B.tpCD[id]>t)){ B.tpCD[id]=t+30; order(p,t,anc.x,anc.y,{tp:1,exact:1,until:stick}); say(p,t,"ランデヴー"); fx({t,id,k:"tp",x:pos[id].x,y:pos[id].y,x2:anc.x,y2:anc.y}); if(B.holds[id]) B.holds[id]={x:anc.x,y:anc.y}; return; }
    const ab=abByName(p,ESC_DASH); if (ab&&canUseAb(p,ab,t)&&wallLos(pos[id],back)){
      const tp=ab.type==="teleport"||ESC_TP.includes(ab.n);
      pushAb(p,ab,back.x,back.y,t,1.2); order(p,t,back.x,back.y,tp?{tp:1,exact:1,until:stick}:{v:5,exact:1,until:stick});
      fx({t,id,k:tp?"tp":"dash",x:pos[id].x,y:pos[id].y,x2:back.x,y2:back.y}); if(B.holds[id]) B.holds[id]={x:back.x,y:back.y}; return; }
    // スキルがなくても、守りは最初の撃ち合いの後に1段後ろへ下がって構え直す（動画 R2 のミニマップ：接敵後にサイト側へ下がった）
    if (p.team==="def"&&!planted&&!(B.fell||(B.fell={}))[id]){ B.fell[id]=1; const s=SITE_POS[p.area], q=s&&dist(pos[id],s)>60?along(pos[id],s,35):back;
      order(p,t+0.5,q.x,q.y,{exact:1}); stanceSet(p,t,t+6,"cau"); }
  }
  // ---- スキルのダメージ：敵の範囲ダメージの中にいると体力が減る。中にいる選手は外へ出る ----
  function dmgUtils(team,t){ return !WPF.dmg?[]:r.utils.filter(u=>u.team!==team&&!u._void&&ABIL_DMG[u.n]&&utilActive(u,t)); }
  function fireAt(q,team,t){ if(!WPF.fire) return null; for(const u of dmgUtils(team,t)){ const D=ABIL_DMG[u.n]; if(!D.dps||u.x2!=null) continue; const rr=(u.r||17)+3; if(dist(u,q)<rr&&(!WALL_ON||dist(u,q)<=6||wallLos(u,q))) return {x:u.x,y:u.y,rr,u}; } return null; }
  function outOfFire(fz,from,team){ const vx=from.x-fz.x, vy=from.y-fz.y, L=Math.hypot(vx,vy);
    if (L>1) for(const m of [7,12,18]){ const c={x:fz.x+vx/L*(fz.rr+m),y:fz.y+vy/L*(fz.rr+m)}; if(isWalk(c.x,c.y)&&!fireAt(c,team,Math.max(fz.u.t,0)+0.01)) return c; }
    for(let k2=0;k2<12;k2++){ const ang=k2*0.524, c={x:fz.x+Math.cos(ang)*(fz.rr+9),y:fz.y+Math.sin(ang)*(fz.rr+9)}; if(isWalk(c.x,c.y)&&los(from,c)) return c; }
    return null; }
  function areaDamage(t,alive,pos){
    const dead=new Set();
    for(let i=HEAL.length-1;i>=0;i--){ const h=HEAL[i]; if(t>h.until||deadAt(h.id,t)){ HEAL.splice(i,1); continue; } HP[h.id]=Math.min(100,HP[h.id]+h.rate*dt); }
    for (const p of alive){ const q=pos[p.id]; if(q.hide||IMM[p.id]>t) continue;
      for (const u of dmgUtils(p.team,t)){ const D=ABIL_DMG[u.n], inR=u.x2!=null?distSeg(q,u)<9:dist(u,q)<(u.r||17);
        if (!inR) continue;
        if (WALL_ON&&u.x2==null&&dist(u,q)>6&&!wallLos(u,q)) continue; // 爆発・炎は壁の向こうには届かない
        res.dmgN=(res.dmgN||0)+1;
        if (D.burst){ const k=r.utils.indexOf(u)+"|"+p.id; if(BURST.has(k)) continue; BURST.add(k); const d0=u.x2!=null?0:dist(u,q)/(u.r||17); hurt(p.id,D.burst*(1-0.6*d0)); } // 爆発は中心から離れるほど弱い
        else { hurt(p.id,D.dps*dt);
          if (!(LEAVE[p.id]>t)&&u.x2==null){ LEAVE[p.id]=t+1; const out=outOfFire({x:u.x,y:u.y,rr:(u.r||17)+3,u},q,p.team); if(out) order(p,t,out.x,out.y,{exact:1,until:inAI(p,t)?Infinity:Math.min(nextPlanKey(p,t),utilEnd(u)+0.25)}); } }
        if (HP[p.id]<=0){ HP[p.id]=0; res.deaths[p.id]=t; dead.add(p.id); onDeath(p.id,t,q); gain(p.id); if(u.owner){ gain(u.owner); } res.kills.push({t,killer:u.owner||null,victim:p.id,by:u.n}); for(const kk in exp) if(kk.includes(p.id)) exp[kk]=0; if(u.owner&&NDY[u.owner]) NDY[u.owner].ok=true; break; }
      }
      if (HP[p.id]>0&&HP[p.id]<45&&!LOW[p.id]){ LOW[p.id]=1; stanceSet(p,t,999,"cau"); } // 体力が少ない選手は無理に撃ち合わない
    }
    return dead;
  }
  // 回復：セージは体力の減った味方（いなければ自分）、スカイは近くの味方、レイナは倒した直後に自分
  function healThink(p,t,alive,pos){
    if (p.ag==="sage"||p.ag==="skye"){ const self=p.ag==="sage";
      const c=alive.filter(m=>m.team===p.team&&(self||m!==p)&&HP[m.id]<(m===p?50:65)&&!HEAL.some(h=>h.id===m.id)&&dist(pos[m.id],pos[p.id])<(p.ag==="sage"?70:45)&&wallLos(pos[m.id],pos[p.id])).sort((x,y)=>(x===p)-(y===p)||HP[x.id]-HP[y.id])[0];
      if (c&&useNow(p,"heal",pos[c.id].x,pos[c.id].y,t)){ HEAL.push({id:c.id,rate:c===p?6:20,until:t+5}); res.heals=(res.heals||0)+1; } }
  }
  function inFovA(f,from,to){ if(f==null||!HUM.fov) return true; const g=Math.atan2(to.y-from.y,to.x-from.x); return Math.abs(((g-f+3*Math.PI)%(2*Math.PI))-Math.PI)<1.22; }
  function inFovO(f,from,to){ if(f==null) return true; const g=Math.atan2(to.y-from.y,to.x-from.x); return Math.abs(((g-f+3*Math.PI)%(2*Math.PI))-Math.PI)<1.22; }
  function inFov(p,from,to){ return inFovA(FC[p.id],from,to); }
  // 視線の向き：見えている敵 → 少し前に聞こえた・知った敵 → 動いているなら進む先（角の先を先に見る）→ 止まっているなら敵が来る道
  function updFace(t,alive,pos,seeM,mov,step,run){
    for (const p of alive){ const q=pos[p.id]; if(q.hide){ if(FC[p.id]!=null) FACE[p.id][step]=Math.round(FC[p.id]*180/Math.PI); continue; }
      let tg=null, snap=false, why='h';
      if (seeM){ let bd=1e9; for(const e of alive){ if(e.team===p.team||pos[e.id].hide) continue; if(!seeM[p.team==="atk"?p.id+e.id:e.id+p.id]) continue; const d=dist(q,pos[e.id]); if(d<bd){bd=d;tg=pos[e.id];} } if(tg) snap=true; }
      if (!tg&&q.wait&&q.lk){ tg={x:q.lk.b.x,y:q.lk.b.y}; why='d'; } /* 扉が開くのを待つ間は、扉のほうを見る */
      // すぐ近くで知った敵：見通しがあればその場所を、壁の向こうなら「そこから出てくる角・入口」を見る（壁そのものは見ない）
      let knNew=false;
      if (!tg&&t>=0){ let bd=180; for(const k of known(p.team,t,2.5)){ const d=dist(k,q); if(!(d<bd&&d>4)) continue; if(HUM.gaze&&!wallLos(q,k)){ if(!run[p.id]||d<=70) knNew=true; continue; } bd=d;tg=k;why='k'; } }
      // 走っている時だけ進む先を見る。ゆっくり動く時（歩き・じりじり）は、止まっている時と同じく敵が来る入口に照準を置いたまま動く（プロの試合の読み取り）
      // 小さく覗いて戻る・数歩だけ位置を変える動きは、走っていても照準は入口に置いたまま（横にずれるだけ）
      if(!mov[p.id]) LS[p.id]={x:q.x,y:q.y};
      const dst=HUM.gaze&&mov[p.id]&&run[p.id]?posRaw(p,t+1.6,r):null, jig=HUM.gaze&&mov[p.id]&&((J[p.id]&&t<J[p.id].until)||(dst&&dist(dst,q)<45&&LS[p.id]&&dist(dst,LS[p.id])<45));
      if (!tg&&mov[p.id]&&!jig&&(run[p.id]||!HUM.gaze)){ const a=posRaw(p,t+(HUM.gaze?0.35:0.6),r); if(dist(a,q)>(HUM.gaze?7:3)){ tg=a; why='r';
          // 進みながら、ときどき敵が来そうな横の道にも目をやる（角の確認）
          const gph=Math.floor((t+(+p.id.slice(1))*0.4)/0.75);
          if (HUM.fov&&gph%(HUM.gaze?5:3)===0){ const G=GL[p.id]; if(!G||G.ph!==gph) GL[p.id]={ph:gph,g:visPoint(q,descendPts(sideField(p.team==="atk"?"def":"atk"),q,160))}; const g=GL[p.id].g||q;
            if (dist(g,q)>8){ const d=Math.abs(((Math.atan2(g.y-q.y,g.x-q.x)-Math.atan2(a.y-q.y,a.x-q.x)+3*Math.PI)%(2*Math.PI))-Math.PI); if(d>0.6&&d<2.3){ tg=g; why='g'; } } } } }
      if (!tg){ const H=HF[p.id], sl=mov[p.id]; if(!H||(knNew&&!H.kn&&t-H.t>=0.5)||(!jig||dist(H.q,q)>40)&&(t-H.t>(sl?1.2:2)||dist(H.q,q)>(sl?16:6))){ const L=holdLook(p,t,pos,q);
          // 近くの味方と同じ方向を見ているなら、もう1つの入口を主に見る（見る方向を分担する）
          const same=H&&dist(H.q,q)<=6, t0=same&&H.t0!=null?H.t0:t; L.t0=t0;
          if (HUM.gaze&&L.c){ // 並んだ味方（先にそこに構えた人）がもう見ている入口は外し、次の入口を見る。空いた入口が無ければ一番ちがう向き
            const adf=(a,b)=>Math.abs(((a-b+3*Math.PI)%(2*Math.PI))-Math.PI);
            const ma=alive.filter(m=>m!==p&&m.team===p.team&&!run[m.id]&&HF[m.id]&&t-HF[m.id].t<=2.5&&dist(pos[m.id],q)<62&&dist(HF[m.id].q,pos[m.id])<26&&m.id<p.id).map(m=>Math.atan2(HF[m.id].a.y-HF[m.id].q.y,HF[m.id].a.x-HF[m.id].q.x));
            L.nm=ma.length;
            if (ma.length&&L.kn){ // 知った敵のほうは先に構えた味方が見ている。自分は、その味方の横や背中に出る別の入口を見る（空いた入口があるときだけ）
              const ka=Math.atan2(L.a.y-q.y,L.a.x-q.x); if(ma.some(a=>adf(a,ka)<0.5)){ const pick=L.c.find(c=>c.k!=="open"&&adf(c.ang,ka)>0.62&&ma.every(a=>adf(a,c.ang)>0.62)); if(pick){ L.b=L.a; L.a=pick; L.sw=1; } } }
            else if (ma.length){ let pick=L.c.find(c=>ma.every(a=>adf(a,c.ang)>0.62))||null;
              if(!pick){ let bv=-1; for(const c of L.c){ const v=Math.min(...ma.map(a=>adf(a,c.ang))); if(v>bv){bv=v;pick=c;} } }
              if(pick&&pick!==L.a){ L.b=L.a; L.a=pick; L.sw=1; } } }
          else if (HUM.fov&&L.b){ const mate=alive.find(m=>m!==p&&m.team===p.team&&!run[m.id]&&HF[m.id]&&!HF[m.id].sw&&t-HF[m.id].t<=2.5&&dist(pos[m.id],q)<80&&dist(HF[m.id].q,pos[m.id])<17&&angBetween(q,L.a,{x:q.x+(HF[m.id].a.x-pos[m.id].x),y:q.y+(HF[m.id].a.y-pos[m.id].y)})<0.6);
            if (mate){ const a0=L.a; L.a=L.b; L.b=a0; L.sw=1; } }
          HF[p.id]={t,q:{x:q.x,y:q.y},...L}; }
        const h=HF[p.id]; tg=h.b&&(HUM.gaze?((t+(+p.id.slice(1))*4.7)%20)>18.3:((t+(+p.id.slice(1))*1.3)%5)>3.6)?h.b:h.a; why=tg===h.b?'b':h.kn?(h.sw?'w':'n'):h.c?(jig?'j':h.sw?'w':'h'):'n'; } // ふだんは同じ入口を見続け、別の入口へ振り向くのは約20秒に1回（プロの試合では1秒で15度以内が9割）
      let des=Math.atan2(tg.y-q.y,tg.x-q.x); if(!isFinite(des)||dist(tg,q)<1) des=FC[p.id]??0;
      if (!snap&&!(HUM.gaze&&why==='r')){ const ok=a=>seeRay(q,Math.cos(a),Math.sin(a),26)>=26; // 目の前の壁は見ない：一番近い、先が開けている向きへずらす
        if (!ok(des)) for(const d of [0.26,-0.26,0.52,-0.52,0.79,-0.79,1.05,-1.05,1.4,-1.4,1.8,-1.8]){ if(ok(des+d)){ des+=d; break; } } }
      if (!snap&&!mov[p.id]) des+=(HUM.gaze?0.09:0.16)*Math.sin(t*1.1+(+p.id.slice(1))*1.7); // 構えている間も少し左右を見る
      const cur=FC[p.id]; let nv=des;
      if (cur!=null&&!snap){ const d=((des-cur+3*Math.PI)%(2*Math.PI))-Math.PI, mx=1.75; nv=cur+Math.max(-mx,Math.min(mx,d)); }
      nv=Math.atan2(Math.sin(nv),Math.cos(nv)); // 向きは±180度に収める（回り続けて値が大きくなると、視界の判定の引き算が狂う）
      FC[p.id]=nv; FACE[p.id][step]=Math.round(nv*180/Math.PI); (WHY[p.id]=WHY[p.id]||[])[step]=snap?'s':why;
      if(S._gzd){ const h=HF[p.id]; ((res.gd=res.gd||{})[p.id]=res.gd[p.id]||{})[step]=`${t} ${p.id} (${Math.round(q.x)},${Math.round(q.y)}) ${snap?'see':mov[p.id]?(run[p.id]?'run':'slow'):'still'} tg=${Math.round(tg.x)},${Math.round(tg.y)} des${Math.round(des*180/Math.PI)} f${Math.round((((nv*180/Math.PI)%360)+540)%360-180)}`+(h?` H.t${h.t} t0=${h.t0} nm${h.nm||0} a=${Math.round(h.a.x)},${Math.round(h.a.y)} b=${h.b?Math.round(h.b.x)+','+Math.round(h.b.y):'-'} sw${h.sw||0}`:''); } }
  }
  // 止まっている時に見る場所：最近見た・聞いた敵 → 設置後は攻め＝ボムと守りが来る道、守り＝ボムへの道 → それ以外は敵が自分の所へ来る道（敵スポーンからの道順を逆にたどる）
  function holdLook(p,t,pos,q){
    const es=p.team==="atk"?"def":"atk", ef=sideField(es), come=visPoint(q,descendPts(ef,q,240))||descend(ef,q,50);
    const toward=T=>wallLos(q,T)&&dist(q,T)>8?T:(visPoint(q,samplePoly(pathBetween(q,T),5))||along(q,T,45));
    // 知った敵のほうを向くのは、歩いてすぐ来られる相手だけ。壁の向こうで遠回りが必要な相手（中央の物音など）のために、自分の入口から目を離さない
    if (t>=0){ const kn=known(p.team,t,8).filter(k=>dist(k,q)<320).sort((a,b)=>dist(a,q)-dist(b,q))[0]; if(kn&&dist(kn,q)>6&&(!HUM.gaze||polyLen(pathBetween(q,kn))<=Math.max(200,dist(kn,q)*1.4))) return HUM.gaze?{a:toward(kn),b:null,kn:1,c:lookCands(q,p.team,!!(planted&&PL))}:{a:toward(kn),b:null}; }
    const C=HUM.gaze?lookCands(q,p.team,!!(planted&&PL)):null, alt=C&&C.find((c,i)=>i>0&&c.k!=="open")||null;
    if (planted&&PL){ if(p.team==="def") return {a:dist(q,PL)>12?toward(PL):come,b:null};
      if (C&&C.length) return {a:C[0],b:alt,c:C}; // 設置後の攻めは、守りが戻ってくる道（リンク・CT側）を見る。ボムそのものは見ない
      if (HUM.gaze&&dist(come,q)>8){ const b0=altLook(ef,q,come), sp=dist(q,PL)>25?toward(PL):null; return {a:come,b:b0||(sp&&angBetween(q,sp,come)>0.8?sp:null)}; }
      const a=dist(q,PL)>25?toward(PL):come; return {a,b:dist(come,q)>8&&angBetween(q,a,come)>0.8?come:null}; }
    if (C&&C.length) return {a:C[0],b:alt,c:C};
    return {a:dist(come,q)>4?come:along(q,lookAt(p,Math.max(t,0),pos),45),b:altLook(ef,q,come)};
  }
  function angBetween(q,a,b){ return Math.abs(((Math.atan2(a.y-q.y,a.x-q.x)-Math.atan2(b.y-q.y,b.x-q.x)+3*Math.PI)%(2*Math.PI))-Math.PI); }
  // もう1つの入口：一番来そうな道から60度以上離れた方向で、敵側へ近づく通路
  function altLook(ef,q,a){ const f0=fieldAt(ef,q); let best=null,bv=f0-14;
    // 24方向に見通せる所まで目を走らせ、主に見る道と50度以上ちがう向きで、自分より敵側に近い場所（別の入口・通路の先）を探す
    for(let k=0;k<24;k++){ const ang=k*Math.PI/12, dx=Math.cos(ang), dy=Math.sin(ang); if(angBetween(q,a,{x:q.x+dx*20,y:q.y+dy*20})<0.9) continue;
      const L=Math.min(220,seeRay(q,dx,dy,220)-2); if(L<30) continue;
      for(let d=30;d<=L;d+=18){ const c={x:q.x+dx*d,y:q.y+dy*d}; if(!isWalk(c.x,c.y)) continue; const v=fieldAt(ef,c); if(v<bv){bv=v;best=c;} } }
    return best; }
  function lookAt(p,t,pos){
    const kn=known(p.team,t,8).filter(k=>dist(k,pos[p.id])<320).sort((a,b)=>dist(a,pos[p.id])-dist(b,pos[p.id]))[0];
    if (kn) return kn;
    if (planted) return p.team==="atk"?(B.stage||sideC("def")):PL;
    if (p.team==="def") return sideC("atk");
    return PL||sideC("def");
  }
  // ===== ウルトオーブ（公式Wiki：各サイト手前の通路に1つずつ、2秒しゃがんで取ると+1）=====
  // 取りに行くのは、近く（道のり90px以内）で止まって待っている人だけ。自分より敵側にあるオーブへは出て行かない（1人で前に出て撃たれていた）。ウルトが満タンの人・ボムを置きに行く人・次の動きまで時間がない人は行かない。近くに敵がいると分かっている時も行かない。
  // 攻めは仕掛ける前の待ち時間に、守りは攻め2人以上が別の所にいると分かっている時だけ。取ったら元の場所へ戻る
  function orbStep(t,A,Dd,pos,mov,think){
    for(const o of ORBS){ if(o.by) continue;
      const c=o.ch&&!deadAt(o.ch.id,t)&&!mov[o.ch.id]&&dist(pos[o.ch.id],o)<8?o.ch:null;
      if (c){ if(t-c.t0>=ORB_T){ o.by=c.id; gain(c.id); res.orbs.push({i:o.i,x:o.x,y:o.y,id:c.id,t0:c.t0,t}); continue; } }
      else { o.ch=null; const g=o.go&&ps.find(p=>p.id===o.go.id); if(g&&!deadAt(g.id,t)&&!mov[g.id]&&dist(pos[g.id],o)<8) o.ch={id:g.id,t0:t}; }
      if (!think) continue;
      if (o.go&&(deadAt(o.go.id,t)||t>o.go.until)) o.go=null;
      if (o.go||planted||t<1) continue;
      for(const [team,L] of [["atk",A],["def",Dd]]){
        const kn=known(team,t,team==="def"?8:6), eF=sideField(team==="atk"?"def":"atk");
        if (kn.some(k=>dist(k,o)<(team==="def"?260:200))) continue;
        if (team==="def"&&kn.filter(k=>dist(k,o)>330).length<2) continue;   /* 守りは攻めの居場所（2人以上）が別の所だと分かっている時だけ */
        let best=null,bd=1e9;
        for(const p of L){ if(ultFull(p)||inAI(p,t)||mov[p.id]||(p===B.carrier&&B.plantGo)||p===B.picker||orbGoer(p)) continue; if(!IDLE[p.id]||IDLE[p.id].still<1) continue;
          const far=team==="def"?150:90; /* 守りは持ち場がサイトの中なので、通路のオーブまで少し遠くても行く */ if (dist(pos[p.id],o)>far) continue; const d=polyLen(pathBetween(pos[p.id],o)); if(d>far||d>=bd) continue;
          if (team==="atk"&&fieldAt(eF,o)<fieldAt(eF,pos[p.id])-12) continue;   /* 自分より敵側にあるオーブへは出て行かない（取るのは通り道・手前にある時だけ） */
          if (nextPlanKey(p,t)-t<2*d/spd+ORB_T+3) continue;
          best=p; bd=d; }
        if (!best) continue;
        const here={x:pos[best.id].x,y:pos[best.id].y}, tt=bd/spd, end=t+2*tt+ORB_T+1.2;
        order(best,t,o.x,o.y,{exact:1,until:end}); order(best,t+tt+ORB_T+0.6,here.x,here.y,{exact:1,until:end});
        o.go={id:best.id,until:t+tt+ORB_T+1.5}; break; }
    }
  }
  // 準備時間：持ち場や列で待つ間、じっと立ち続けない（横に一歩出て戻る）。スキルを置く前後・移動の前後は動かない。乱数は選手と回数から作り、試合の乱数の流れは変えない
  function fidget(t,alive,pos){
    for(const p of alive){ const F=FID[p.id]||(FID[p.id]={next:T0(r)+5+h01(p.id+"f0"+(r.seed||1))*6,n:0});
      if (t<F.next||t>-3.5) continue; const here=pos[p.id]; if(here.hide){ F.next=t+1; continue; }
      if (dist(here,posRaw(p,t-1.5,r))>0.5||dist(here,posRaw(p,t+2.6,r))>0.5){ F.next=t+1; continue; }
      if (r.utils.some(u=>u.owner===p.id&&(Math.abs((u.ct??u.t)-t)<3.2||u.setAt!=null&&Math.abs(u.setAt-t)<3.2))){ F.next=t+1; continue; }
      const h=h01(p.id+"|"+F.n+"|"+(r.seed||1)+"|"+MAP.id+"|fid"), h2=h01(p.id+"|"+F.n+"|"+(r.seed||1)+"|fd2"); F.n++; F.next=t+3.5+h2*5;
      const ang=h*6.2832, d=6+h2*5, q={x:here.x+Math.cos(ang)*d,y:here.y+Math.sin(ang)*d};
      if (!isWalk(q.x,q.y)||!los(here,q)) continue; if (p.team==="atk"?!inAtkZone(q.x,q.y,2):inAtkZone(q.x,q.y)) continue;
      if (alive.some(m=>m!==p&&dist(pos[m.id],q)<10)) continue;
      const dur=0.5+h2*0.5; order(p,t,q.x,q.y,{exact:1,until:t+dur+0.5}); order(p,t+dur,here.x,here.y,{exact:1,until:t+dur+0.5}); res.fidget=(res.fidget||0)+1; } }
  function canIdle(p,t,pos,A,Dd){ canIdle.why="";
    if (orbGoer(p)||WARP[p.id]){ canIdle.why="orb"; return false; }
    if ((B.rvGo&&B.rvGo[p.id]>t-1)||(NDY[p.id]&&!NDY[p.id].ok)){ canIdle.why="rev"; return false; }
    if (t<0) return false; canIdle.why="role";
    if (!planted&&p===B.carrier&&B.plantGo&&!(B.rgUntil>t)) return false; /* 組み直しで待っている間は、ボム持ちも小さく動く */ if (B.sp&&B.sp.st==="d"&&p===B.picker) return false;
    if (p===B.defuser) return false; const dm=B.dmode[p.id]; if (dm==="clear"||dm==="defuse") return false;
    if (planted&&B.contest[p.id]!=null) return false;
    if (planted&&p.team==="atk"&&B.holds[p.id]&&dist(pos[p.id],B.holds[p.id])>24){ canIdle.why="hold"; return false; } // 見張り位置へ移る前に「覗いて戻る」を始めると、移動の指示が消えてボムの上に残ってしまう
    canIdle.why="plankey"; if (nextPlanKey(p,t-0.3)<t+2.5&&!inAI(p,t)) return false; /* ちょうど今の時刻の指示も数える（数えないと、動き出す瞬間に「角を変える」が入って作戦の移動が消え、その場に残り続けた） */ canIdle.why="foe";
    // 目の前で撃ち合っている最中は除く（弾が当たらない相手＝ドリフト中のヨルなどは数えない）。慎重どうしは140pxを超えると撃ち合わないので、その距離は「撃ち合い中」に数えない（140〜150pxで向かい合うと、撃たない・動かないまま固まっていた）
    const foes=p.team==="atk"?Dd:A, sp0=stanceAt(p,t,r); if (foes.some(e=>{ if(IMM[e.id]>t) return false; const dd=dist(pos[p.id],pos[e.id]); if(dd>=150||pos[e.id].hide) return false;
      if (dd>140){ const se=stanceAt(e,t,r); if(sp0!=="agg"&&se!=="agg"&&(sp0==="cau"||se==="cau")) return false; }
      return bodyLos(pos[p.id],pos[e.id])&&!blocked(pos[p.id],pos[e.id],t,r); })) return false;
    return true;
  }
  function micro(t,think,A,Dd,pos,mov,st){
    if (t<0) return;
    for(const p of [...A,...Dd]){ const I=IDLE[p.id]||(IDLE[p.id]={still:0,next:t+1+rng()*3}); I.still=mov[p.id]?0:I.still+dt; }
    for(const e of B.afterKill){ const k=ps.find(q=>q.id===e.id); if(k&&k.ag==="reyna"&&!deadAt(k.id,t)&&HP[k.id]<70&&useNow(k,"heal",pos[k.id].x,pos[k.id].y,t)){ HEAL.push({id:k.id,rate:33,until:t+3}); res.heals=(res.heals||0)+1; } }
    for(const e of B.afterKill.splice(0)){
      // ミス＝深追い：倒した直後、釣られやすい守りがそのまま前へ追いかけてしまう（持ち場を空け、次の敵に1人で当たる）。設置前だけ
      const k=ps.find(q=>q.id===e.id);
      if (HUM.chase&&k&&k.team==="def"&&!planted&&PL&&t>10&&!deadAt(k.id,t)&&pos[k.id]&&!(B.chased&&B.chased[k.id])&&A.length>=2&&Dd.length>=2){ const tr=TR[k.id], pm=(r.mt&&r.mt.mood&&r.mt.mood.def>0)?0.15:0;
        if ((tr.eager||stanceAt(k,t,r)==="agg")&&h01(MAP.id+"|"+(r.seed||1)+"|"+k.id+"|"+r.plan.atk+"|chase")<CHASE_P+pm&&!Dd.some(m=>m!==k&&dist(pos[m.id],pos[k.id])<60)){ const q=descend(sideField("atk"),pos[k.id],70+Math.round(h01(k.id+"cd"+(r.seed||1))*30));
          if (dist(q,pos[k.id])>35){ (B.chased=B.chased||{})[k.id]=t; (res.chase=res.chase||[]).push({t,id:k.id}); stanceSet(k,t,t+6,"agg"); order(k,t+0.5,q.x,q.y,{until:t+7,m:"追う"}); continue; } } }
      escape(e.id,e.t,A,Dd,pos,st); }
    if (!think) return;
    // 遅らせるスモーク（プロの試合：守りのオーメン）：攻めが2人以上で入口へ寄ってきたのが分かったら、その入口をふさいで足を止める。作戦で使う予定のない残りのスモークだけ
    if (HUM.delay&&!planted&&t>=8&&!(B.dsm>t)&&Dd.length){ const kn=known("def",t,3);
      if (kn.length>=2){ const dF=sideField("def");
        for(const e of delaySpots()){ const fe=fieldAt(dF,e), n=kn.filter(k=>dist(k,e)<95&&dist(k,e)>20&&fieldAt(dF,k)>fe-6).length; if(n<2) continue;
          if (Dd.some(d=>dist(pos[d.id],e)<34||fieldAt(dF,pos[d.id])>fe+20&&dist(pos[d.id],e)<120)) continue; // 味方がそこにいる・入口の外へ出ている時は置かない
          if (r.utils.some(u=>AT[u.type]?.blocks&&u.x2==null&&!u._void&&u.t<=t+15&&u.t+u.dur>t+1&&dist(u,e)<40)) continue;
          if (Dd.some(d=>useNow(d,"smoke",e.x,e.y,t+0.5))){ B.dsm=t+12; res.delaySm=(res.delaySm||0)+1; break; } } } }
    for (const p of [...A,...Dd]){
      healThink(p,t,[...A,...Dd],pos);
      // 範囲ダメージ：撃てない所（壁の向こう・スモークの中）にいると分かった敵をどかす。守りは設置を止める。設置後の攻めは解除止め用に残す
      if (WPF.dmg&&!(MOL[p.id]>t)&&!(p.team==="atk"&&(planted||r.utils.some(u=>u.owner===p.id&&u.pp)))){ const ab=canUse(p,"molly");
        if (ab&&ABIL_DMG[ab.n]){ const me=pos[p.id];
          if (p.team==="def"&&!planted&&PL&&B.prog>0&&dist(me,PL)<220&&known("def",t,2).some(k=>dist(k,PL)<20)){ // キルジョイは自分のサイトの設置位置にナノスウォームを先に置いてあり、設置の音で離れた所から作動させる（投げないので壁は関係ない）
            if(useNow(p,"molly",PL.x,PL.y,t+0.25,ab.n==="ナノスウォーム"&&p.area===SITE?{pre:1}:null)){ MOL[p.id]=t+8; res.flush=(res.flush||0)+1; } }
          else { // 見えて隠れた敵・スキルで映った敵は約30mまで、音だけなら約20mまで。壁を何枚も越える遠回りの先（歩いて倍以上かかる所）へは投げない
            const k=known(p.team,t,1.5).filter(k=>{ const d=dist(k,me); return d>50&&d<(k.s==="snd"?115:170)&&!fightSee(me,k,t,r); }).sort((x,y)=>dist(x,me)-dist(y,me))[0];
            if (k&&rng()<0.3&&(k.s==="rev"||polyLen(pathBetween(me,k))<dist(k,me)*1.9+50)&&useNow(p,"molly",k.x,k.y,t+0.25)){ MOL[p.id]=t+8; res.flush=(res.flush||0)+1; } } } }
      if (REV_ON&&ultFull(p)&&!B.ultTried[p.id]){ const ab=xAb(p); if(ab&&ab.type==="revive"&&canUseAb(p,ab,t)) resThink(p,ab,t,A,Dd,pos); }
      if (WARP_ON&&ultFull(p)&&!B.ultTried[p.id]&&!WARP[p.id]){ const ab=xAb(p); if(ab&&canUseAb(p,ab,t)){ if(ab.n==="フロム・ザ・シャドウズ") omenWarp(p,ab,t,pos,mov); else if(ab.n==="ディメンショナルドリフト") yoruDrift(p,ab,t,pos); } }
      // クローヴ：起きた後は10秒以内にキルが要るので、分かっている敵のほうへ出る
      if (NDY[p.id]&&!NDY[p.id].ok&&!(RVW[p.id]>t)&&!(NDY[p.id].nx>t)){ const me=pos[p.id], k=known(p.team,t,8).sort((x,y)=>dist(x,me)-dist(y,me))[0];
        if (k&&dist(k,me)<320){ NDY[p.id].nx=t+1.5; order(p,t,k.x,k.y,{until:inAI(p,t)||planted?Infinity:NDY[p.id].until}); } }
      // ウルト：ポイントが溜まっていれば、使いどころが来たら基本すぐ使う
      if (ultFull(p)&&!B.ultTried[p.id]){ const ab=(agentDef(p.ag)?.ab||[]).find(b=>b.k==="X");
        if (ab&&canUseAb(p,ab,t)){ const g=ultPlan(p,ab,t,A,Dd,pos);
          if (g){ B.ultTried[p.id]=1; if(ab.type==="buff") pushAb(p,ab,pos[p.id].x,pos[p.id].y,t,ab.n==="ツール・ド・フォース"?300:ab.dur); else castUlt(p,ab,g.x,g.y,t);
            const u=r.utils[r.utils.length-1]; if(u&&u.owner===p.id&&u.ab==="X"){ hidS(u,"_paid",true); B.up[p.id]=0; } } } }
      // 入り：ダッシュ系の攻めは、サイト手前で敵がいるならダッシュで飛び込む
      if (p.team==="atk"&&PL&&!planted&&!B.entry[p.id]&&mov[p.id]){ const d0=dist(pos[p.id],PL);
        if (WARP_ON&&d0<150&&d0>60&&!WARP[p.id]&&p!==B.carrier&&known("atk",t,5).some(k=>dist(k,PL)<170)){ const gb=abByName(p,["ゲートクラッシュ"]); if(gb&&canUseAb(p,gb,t)&&yoruGate(p,gb,t,pos)) B.entry[p.id]=1; }
        if (!B.entry[p.id]&&d0<150&&d0>45&&known("atk",t,5).some(k=>dist(k,PL)<170)){ const ab=abByName(p,ENTRY_DASH);
          if (ab&&canUseAb(p,ab,t)){ const q=along(pos[p.id],PL,38); if(wallLos(pos[p.id],q)&&!q.atLink){ /* 扉・窓の手前へはダッシュしない */ B.entry[p.id]=1; stanceSet(p,t,t+4,"agg"); pushAb(p,ab,q.x,q.y,t,1.2); const nk=nextPlanKey(p,t);
            order(p,t,q.x,q.y,{v:5,exact:1,until:inAI(p,t)?Infinity:Math.min(nk,t+1.5)}); fx({t,id:p.id,k:"dash",x:pos[p.id].x,y:pos[p.id].y,x2:q.x,y2:q.y}); } } } }
      // 守り：自分の所に3人以上来ていて味方が近くにいなければ下がる（引いてリテイクに回る）
      if (p.team==="def"&&!planted&&!(B.fb[p.id]>t)){ const kn=known("def",t,3).filter(k=>dist(k,pos[p.id])<190).length;
        if (kn>=(stanceAt(p,t,r)==="cau"?2:3)&&!Dd.some(m=>m!==p&&dist(pos[m.id],pos[p.id])<120)){ B.fb[p.id]=t+12; stanceSet(p,t,t+6,"cau"); const q=along(pos[p.id],sideC("def"),60); order(p,t,q.x,q.y,{until:Math.min(nextPlanKey(p,t),Infinity)}); say(p,t,"下がる"); continue; } }
      // 歩き：潜伏役（慎重）の攻めはサイトに近づいたら足音を消して歩く
      if (HUM.walk&&p.team==="atk"&&!planted&&PL&&mov[p.id]&&!(WALK[p.id]>t)&&!inAI(p,t)&&p!==B.carrier&&stanceAt(p,t,r)==="cau"&&t<PL.t-4){
        const ns=Math.min(...Object.values(SITE_POS).map(s=>dist(s,pos[p.id]))); if (ns<210){ const ct=curTarget(p,t), nk=nextPlanKey(p,t); if(ct&&dist(ct,pos[p.id])>12){ WALK[p.id]=nk; order(p,t,ct.x,ct.y,{v:0.58,exact:1,until:nk}); res.walk=(res.walk||0)+1; } } }
      // 止まって音を聞く：攻めは仕掛ける前、移動の途中でときどき一瞬止まって相手の足音やスキルの音を聞く
      // 敵のスモークには突っ込まない：守りが入口に置いたスモークの手前で止まり、晴れるのを待つ（最長6〜7秒。待ち切れなければ抜ける）
      if (HUM.delay&&p.team==="atk"&&!planted&&PL&&mov[p.id]&&!inAI(p,t)&&t>3&&t<PL.t-4&&!(p===B.carrier&&B.plantGo)&&!(SMW[p.id]>t)&&stanceAt(p,t,r)!=="agg"){ const me=pos[p.id], nx=posRaw(p,t+1.3,r);
        const u=r.utils.find(u=>u.team==="def"&&u.x2==null&&AT[u.type]?.blocks&&!u._void&&u.t<=t&&u.t+u.dur>t+1.5&&dist(me,u)>(u.r||24)+4&&dist(nx,u)<(u.r||24)+2);
        if (u){ const until=Math.min(u.t+u.dur+0.3+rng()*0.6,t+6+rng()); SMW[p.id]=until+8; order(p,t,me.x,me.y,{exact:1,until}); res.smw=(res.smw||0)+1; continue; } }
      if (HUM.lsn&&p.team==="atk"&&!planted&&PL&&mov[p.id]&&!inAI(p,t)&&t>3&&t<PL.t-10&&!(p===B.carrier&&B.plantGo)&&!(LSN[p.id]>t)&&stanceAt(p,t,r)!=="agg"&&rng()<0.05){
        LSN[p.id]=t+9; const h=pos[p.id]; order(p,t,h.x,h.y,{exact:1,until:t+0.7+rng()*0.7}); res.lsn=(res.lsn||0)+1; continue; }
      // スモークの中で立ち止まらない（見えないまま待たない）：少し自陣側へ出る
      const inSm=r.utils.find(u=>AT[u.type]?.blocks&&u.x2==null&&utilActive(u,t)&&dist(u,pos[p.id])<(u.r||24)-2);
      if (inSm&&IDLE[p.id].still>1.5&&!(planted&&(p===B.defuser&&dist(pos[p.id],PL)<10))&&!(p===B.carrier&&B.plantGo&&!planted)&&!(planted&&p.team==="atk"&&B.holds[p.id]&&dist(pos[p.id],B.holds[p.id])>24)){ /* 設置後、見張り位置へ向かう前の攻めは除く（煙の端＝ボムのすぐ横を見張り位置にしてしまっていた） */ const v={x:pos[p.id].x-inSm.x,y:pos[p.id].y-inSm.y}, L=Math.hypot(v.x,v.y)||1, rr=(inSm.r||24)+8;
        let q={x:inSm.x+v.x/L*rr,y:inSm.y+v.y/L*rr}; if(!isWalk(q.x,q.y)) q=along(pos[p.id],sideC(p.team),rr);
        if (planted&&p.team==="atk"&&dist(q,PL)<26){ /* 煙から出た先がボムのすぐ横にならないようにする（そこが見張り位置になり、ボムの上に居続けた）：ボムと反対側の縁か、自陣側へ */ const w={x:inSm.x-PL.x,y:inSm.y-PL.y}, L2=Math.hypot(w.x,w.y)||1, c1={x:inSm.x+w.x/L2*rr,y:inSm.y+w.y/L2*rr}, c2=along(pos[p.id],sideC("atk"),rr+14);
          const sms=r.utils.filter(u=>AT[u.type]?.blocks&&u.x2==null&&utilActive(u,t)), ok=c=>isWalk(c.x,c.y)&&dist(c,PL)>=26&&!sms.some(u=>dist(u,c)<(u.r||24)+4);
          const alt=[c1,c2].find(ok)||(B.cands||[]).filter(ok).sort((x,y)=>dist(x,pos[p.id])-dist(y,pos[p.id]))[0]; if(alt) q={x:alt.x,y:alt.y}; }
        order(p,t,q.x,q.y,{until:inAI(p,t)||planted?Infinity:t+3}); if(B.holds[p.id]) B.holds[p.id]={x:q.x,y:q.y}; IDLE[p.id].still=0; continue; }
      const I=IDLE[p.id]; if (I.still<1.5||t<I.next) continue;
      if (pos[p.id].wait) continue; /* 扉が開くのを待っている間は、その場で待つ（小さく動くと待ち直しになる） */
      if (!canIdle(p,t,pos,A,Dd)){ if(S._dbgId===p.id) res.dbgI=(res.dbgI||[]).concat(t+":"+canIdle.why); continue; }
      I.next=t+2.5+rng()*4;
      const here=pos[p.id], look=lookAt(p,t,pos), roll=rng();
      if (roll<0.47||I.still<6||t<(I.noCorner||0)){
        // ジグル（小さく覗いてすぐ戻る）／ジャンプピーク（少し大きく跳んで覗く）で情報を取る
        const jump=roll>=0.32&&roll<0.47||(roll>0.47&&rng()<0.35), d=jump?18+rng()*6:11+rng()*5, dur=jump?0.55:0.6+rng()*0.5;
        let q=along(here,look,d);
        if (dist(q,here)<6||fireAt(q,p.team,t)){ /* 前へ出られない所（壁ぎわ・ダメージの中）では、横か後ろへ小さく動いて戻る（そのまま10秒以上固まっていた） */ const v={x:look.x-here.x,y:look.y-here.y}, L=Math.hypot(v.x,v.y)||1, s0=rng()<0.5?1:-1;
          const c=[[-v.y*s0,v.x*s0],[v.y*s0,-v.x*s0],[-v.x,-v.y]].map(([ax,ay])=>({x:here.x+ax/L*d,y:here.y+ay/L*d})).find(c=>isWalk(c.x,c.y)&&los(here,c)&&!fireAt(c,p.team,t)); if(c) q=c; }
        if (dist(q,here)<6) continue;
        if (S._dbgId===p.id) res.dbgI=(res.dbgI||[]).concat(`${t}:jig here${Math.round(here.x)},${Math.round(here.y)} q${Math.round(q.x)},${Math.round(q.y)} look${Math.round(look.x)},${Math.round(look.y)} fire${fireAt(q,p.team,t)?1:0} warp${WARP[p.id]?1:0} inAI${inAI(p,t)?1:0}`);
        order(p,t,q.x,q.y,{exact:1,until:t+dur+0.3}); order(p,t+dur,here.x,here.y,{exact:1,until:t+dur+0.3});
        J[p.id]={until:t+dur+0.3,f:jump?0.3:0.45}; if(jump) fx({t,k:"jump",id:p.id});
      } else {
        // 角を変える（同じ場所で待ち続けない）。攻めの設置前は前に出てスペースを取る
        let q=null;
        if (p.team==="atk"&&!planted) q=along(here,look,22+rng()*14);
        else { const fw=along(here,look,12), v={x:fw.x-here.x,y:fw.y-here.y}, L=Math.hypot(v.x,v.y)||1, s=rng()<0.5?1:-1, m=18+rng()*14;
          for (const sg of [s,-s]){ const c={x:here.x-v.y/L*m*sg,y:here.y+v.x/L*m*sg}; if(isWalk(c.x,c.y)&&los(here,c)){ q=c; break; } } }
        if (!q||dist(q,here)<8){ I.next=t+0.5; I.noCorner=t+8; continue; } /* 角を変えられない場所：すぐ次で小さく覗く動きに切り替える */
        const until=inAI(p,t)||planted?Infinity:nextPlanKey(p,t);
        const tpAb=abByName(p,["シュラウドステップ"]);
        if (tpAb&&canUseAb(p,tpAb,t)&&rng()<0.4){ pushAb(p,tpAb,q.x,q.y,t,1.2); order(p,t+0.25,q.x,q.y,{tp:1,exact:1,until}); fx({t:t+0.25,id:p.id,k:"tp",x:here.x,y:here.y,x2:q.x,y2:q.y}); } /* テレポートは次の時刻から（同じ時刻にすると、この時刻の撃ち合いで使った位置と最終的な位置がずれる） */
        else order(p,t,q.x,q.y,{until,v:HUM.walk&&(p.team==="def"||planted)?0.58:undefined});
        if (B.holds[p.id]) B.holds[p.id]={x:q.x,y:q.y};
        I.still=0;
      }
    }
  }
  function defThink(t,tl,A,Dd,pos,mov){
    const tt=d=>fieldAt(B.field,pos[d.id])/spd;
    const save=d=>{ if(B.dmode[d.id]==="save") return; B.dmode[d.id]="save"; res.saved.push(d.id); stanceSet(d,t,999,"cau"); const s=SPAWN_DEF[+d.id.slice(1)%SPAWN_DEF.length]; order(d,t,s[0],s[1],{m:B.saveSaid?null:"セーブ"}); B.saveSaid=true; };
    // 間に合わない選手はセーブ
    if (SAVE_ON) for(const d of Dd){ if(B.dmode[d.id]==="save") continue; const need=(d===B.defuser&&dist(pos[d.id],PL)<10)?DEFUSE_T-B.dprog:tt(d)+DEFUSE_T-(B.half?HALF_T:0)+0.5; if(need>tl){ (B.svw=B.svw||[]).push(d.id+':'+Math.round(need)+'>'+Math.round(tl)); save(d);} }
    if (A.length===0) for(const d of Dd) if(B.dmode[d.id]==="save"&&tt(d)+DEFUSE_T-(B.half?HALF_T:0)<tl){ B.dmode[d.id]=null; } // 攻めが全滅したら、間に合う選手は解除に戻る
    const nA=A.length;
    if (B.numSave&&!B.commit&&Dd.length>=nA-1){ B.numSave=false; // 人数が戻ったら（味方が倒した等）、間に合う選手はリテイクに切り替える
      for(const d of Dd) if(B.dmode[d.id]==="save"&&tt(d)+1.5+2*nA+DEFUSE_T-(B.half?HALF_T:0)+3<tl){ B.dmode[d.id]=null; res.saved=res.saved.filter(x=>x!==d.id); stanceSet(d,t,999,"agg"); } }
    const rt=Dd.filter(d=>B.dmode[d.id]!=="save");
    if (!rt.length) return;
    if (SAVE_ON&&!B.commit&&nA>0&&rt.length<nA-1){ rt.forEach(d=>{save(d);B.numSave=true;}); return; } // 人数で大きく負けている
    if (!B.commit){
      if (nA===0) B.commit=true;
      else {
        if (B.stageT==null) B.stageT=t;
        const stg=d=>(B.stg&&B.stg[d.id])||B.stage;
        rt.forEach((d,i)=>{ if(B.dmode[d.id]!=="stage"&&!(d.id===B.hasty&&B.hastyGo!=null)){ B.dmode[d.id]="stage"; const q=stg(d), fl=d.id===B.flank; if(fl) order(d,t+TR[d.id].rx*0.5,q.x,q.y,{m:"裏へ回る"}); else order(d,t+TR[d.id].rx*0.5,q.x+((i%3)-1)*10,q.y+(i>2?10:0),{m:i===0?"リテイク集合":null}); } });
        // 集合の指示が別の動き（覗いて戻る等）で消えた人には出し直す（集合場所に来ないまま止まっている人がいた）
        if (HUM.retake){ const ST=(B.stgT=B.stgT||{}); rt.forEach((d,i)=>{ if(d.id===B.hasty&&B.hastyGo!=null) return; if(ST[d.id]==null) ST[d.id]=t; else if(t-ST[d.id]>=2&&!mov[d.id]&&dist(pos[d.id],stg(d))>=40){ ST[d.id]=t; const q=stg(d); if(d.id===B.flank) order(d,t,q.x,q.y); else order(d,t,q.x+((i%3)-1)*10,q.y+(i>2?10:0)); } }); }
        // ミス＝先走り（動画5本に共通：リテイクは同時に入ると成功し、1人ずつ入ると失敗する）。ときどき1人が味方を待たずに入ってしまう
        if (HUM.err&&B.hasty===undefined){ const pm=(r.mt&&r.mt.mood&&r.mt.mood.def<0)?0.14:0; B.hasty=null;
          if (rt.length>=3&&nA>=2&&h01(MAP.id+"|"+(r.seed||1)+"|"+r.plan.atk+"|"+r.plan.def+"|hasty")<HASTY_P+pm){ const c=rt.filter(d=>d.id!==B.flank).sort((x,y)=>(TR[y.id].eager-TR[x.id].eager)||tt(x)-tt(y))[0]; if(c) B.hasty=c.id; } }
        if (B.hasty){ const d=rt.find(x=>x.id===B.hasty); if(!d) B.hasty=null;
          else if (B.hastyGo!=null||dist(pos[d.id],stg(d))<40&&t-B.stageT>=2.5){ if(B.hastyGo==null){ B.hastyGo=t; res.hasty={t,id:d.id}; say(d,t,"先に入る"); stanceSet(d,t,999,"agg"); }
            const k=known("def",t,6).sort((x,y)=>dist(x,pos[d.id])-dist(y,pos[d.id]))[0]||PL; order(d,t,k.x,k.y); B.dmode[d.id]="clear"; } }
        // ミス＝リテイクの遅れ：ときどき残り時間を読み違えて集合場所で待ちすぎ、爆破の6〜14秒前まで入らない（解除が間に合わず爆発するラウンドが出る。12-15 本人指摘「時間切れの爆発が無い」）
        if (HUM.err&&B.slowAt===undefined){ const pm=(r.mt&&r.mt.mood&&r.mt.mood.def<0)?0.1:0, hk=MAP.id+"|"+(r.seed||1)+"|"+r.plan.atk+"|"+r.plan.def; B.slowAt=h01(hk+"|slow")<SLOW_P+pm?SLOW_TL[0]+(SLOW_TL[1]-SLOW_TL[0])*h01(hk+"|slowAt"):null; if(B.slowAt!=null) res.slowRtk={t,at:B.slowAt}; }
        const gone=d=>d.id===B.hasty&&B.hastyGo!=null;
        const at=rt.filter(d=>gone(d)||dist(pos[d.id],stg(d))<40), gathered=at.length===rt.length, maxT=Math.max(...rt.map(tt));
        // 爆破までの残り時間から逆算：サイトまでの移動＋敵を倒す時間（敵1人につき約2秒）＋解除（半分済みなら残り）＋余裕3秒
        const fight=1.5+2*nA+DEFUSE_T-(B.half?HALF_T:0)+3, need=maxT+fight;
        // 1人ずつ入らない（動画 R5：全員が位置につくまで15〜20秒待ち、2方向から同時に入る）。先に着いた人は、自分たちが間に合うぎりぎりまで遠い味方を待つ
        const flOut=B.flank&&rt.some(d=>d.id===B.flank&&dist(pos[d.id],stg(d))>=40); // 裏へ回っている人がまだ着いていなければ、少し長く待つ
        if (B.slowAt!=null){ if (tl<=B.slowAt||B.hastyGo!=null&&t-B.hastyGo>=HASTY_LAG) B.commit=true; }
        else if (HUM.retake){ if (gathered||tl<=(at.length?Math.max(...at.map(tt))+fight:need)||t-B.stageT>=(flOut?21:18)&&at.length>=Math.min(2,rt.length)||B.hastyGo!=null&&t-B.hastyGo>=HASTY_LAG) B.commit=true; /* 1人が先に入ったら、残りも少し遅れてついていく（そろわないリテイク） */ if(B.commit){ res.rtkG=[at.length,rt.length]; if(res.flank&&res.flank.post) res.flank.at=flOut?0:1; } }
        else if (gathered&&rt.length>=Math.min(nA,3)||tl<=need||gathered&&rt.length===Dd.length||t-B.stageT>9&&at.length>=Math.min(2,rt.length)) B.commit=true;
      }
      if (B.commit){ B.commitT=t; say(rt[0],t,B.slowAt!=null?"急げ、時間がない":"リテイク"); for(const d of rt) stanceSet(d,t,999,"agg");
        // 突入のスキル：見張っている敵へスモーク、ボムへフラッシュと索敵
        B.rtu={}; }
    }
    if (!B.commit) return;
    // 突入のスキル：見張っている敵へスモーク（同じ所に2つ重ねない）、ボムへ索敵かフラッシュ。届く距離に入ってから使う（突入から8秒まで）
    if (B.rtu&&A.length&&t-B.commitT<=8){ const ka=known("def",t,12).filter(k=>dist(k,PL)>30);
      // リテイクのスモーク：攻めが入ってきた入口（メインなど）をふさぐ（retakeSpots）。自分たちが入っていく道・ボムの上・もう煙がある所には置かない。
      // 以前は「見えた敵の真上」に置いていて、サイトの中やCT側に出ていた（本人指摘 12-12）
      if (RTK_ON){
        if (!B.rsp){ const all=(retakeSpots()[SITE]||[]).map((q,i)=>({...q,i})), ways=rt.map(d=>samplePoly(pathBetween(pos[d.id],PL),4));
          B.rsp=all.filter(q=>dist(q,PL)>=40&&!ways.some(P=>P.some(a=>Math.hypot(a.x-q.x,a.y-q.y)<=26))&&!Dd.some(d=>dist(pos[d.id],q)<=30)); res.rtkSp=[all.length,B.rsp.length]; }
        const near=q=>ka.some(k=>dist(k,q)<90)?0:1, todo=B.rsp.filter(q=>!q.done).sort((a,b)=>near(a)-near(b)||a.i-b.i); // 敵がいると分かっている入口を先に、あとは表の順（メインが先）
        for (const q of todo){
          if (r.utils.some(u=>AT[u.type]?.blocks&&u.x2==null&&!u._void&&u.t<=t+0.5&&u.t+u.dur>t+2&&dist(u,q)<26)){ q.done=1; continue; }
          if (Dd.some(d=>dist(pos[d.id],q)<=26)) continue; // 味方がそこに立っている間は置かない
          const d=rt.find(d=>useNow(d,"smoke",q.x,q.y,t+0.25,{near:8})); if(d){ q.done=1; (res.rtkSm=res.rtkSm||[]).push({t,x:q.x,y:q.y,by:d.id,nm:q.nm}); break; } } }
      rt.forEach((d,i)=>{ const U=B.rtu[d.id]||(B.rtu[d.id]={});
        if (!RTK_ON&&!U.sm){ const k=ka.find(k=>!r.utils.some(u=>AT[u.type]?.blocks&&u.x2==null&&!u._void&&u.t+u.dur>t&&dist(u,k)<26)); if(k&&useNow(d,"smoke",k.x,k.y,t+0.25)) U.sm=1; }
        if (!U.rc&&t-B.commitT>=0.5+i*0.3){ if(useNow(d,"recon",PL.x,PL.y,t)||(wallLos(pos[d.id],PL)===false&&dist(pos[d.id],PL)<150&&useNow(d,"flash",PL.x,PL.y,t))) U.rc=1; } }); }
    if (!B.defuser||deadAt(B.defuser.id,t)||B.dmode[B.defuser.id]==="save"){ const c=rt.filter(d=>d.id!==B.flank); B.defuser=(c.length?c:rt).slice().sort((a,b)=>tt(a)-tt(b))[0]; } // 裏へ回った人は解除役にしない（敵を探す役）
    const others=rt.filter(d=>d!==B.defuser);
    const ka=known("def",t,6);
    // カバー役：見えた敵の位置へ。いなければ、攻めが隠れていそうな角（ボムが見える位置）を近い順に1つずつ確認していく
    if (!B.checked) B.checked=new Set();
    others.forEach((d,i)=>{ B.dmode[d.id]="clear";
      let tg=null; const kn=ka.filter(k=>!(dist(k,pos[d.id])<14&&t-k.t>1)&&!r.utils.some(u=>AT[u.type]?.blocks&&u.x2==null&&utilActive(u,t)&&dist(u,k)<(u.r||24))); if(kn.length){ tg=kn.slice().sort((a,b)=>dist(a,pos[d.id])-dist(b,pos[d.id]))[0]; }
      if (!tg){ const cur=B.clr&&B.clr[d.id]; if (cur&&dist(cur,pos[d.id])<14) B.checked.add(cur);
        if (!cur||B.checked.has(cur)){ const c=(B.cands||[]).filter(c=>!B.checked.has(c)&&!Object.values(B.clr||{}).includes(c)&&!(c.chk=wallLos(pos[d.id],c)&&dist(c,pos[d.id])<120?(B.checked.add(c),1):0)).sort((x,y)=>dist(x,pos[d.id])-dist(y,pos[d.id]))[0];
          if(!B.clr) B.clr={}; B.clr[d.id]=c||{x:PL.x+(i-1)*20,y:PL.y+20,dflt:1}; }
        tg=B.clr[d.id]; }
      if (tg.dflt&&dist(pos[d.id],tg)<14) B.dmode[d.id]="cover"; // 確認する角が残っていない：ボムの横で待つ間も小さく動く（10秒以上固まっていた）
      order(d,t,tg.x,tg.y); });
    const d=B.defuser, molly=r.utils.some(u=>u.type==="molly"&&utilActive(u,t)&&dist(u,PL)<(u.r||17)+6);
    const must=tl<=tt(d)+DEFUSE_T-(B.half?HALF_T:0)+3+(A.length?1.5:0)||B.slowAt!=null; // 爆破に間に合う最後の時刻より前に解除を始める
    if (dist(pos[d.id],PL)>14&&!mov[d.id]){ if(B.coverT==null) B.coverT=t; } else B.coverT=null;
    const tap=!molly&&(A.length===0||must||(t-B.lastAtkSeen>2.5&&t-B.commitT>3)||(B.coverT!=null&&t-B.coverT>3)); // 待ちすぎたら解除を始めて敵を誘い出す
    B.dmode[d.id]="defuse";
    // フェイク解除：時間に余裕があって敵の居場所が分からない時、解除の音を1秒ほど出してすぐ離れ、止めに出てきた敵を待って撃つ（1ラウンド1回。そのあと本当に解除する）
    if (HUM.fake&&B.fakeT==null&&tap&&!must&&A.length>0&&dist(pos[d.id],PL)<10&&B.dprog>=0.75&&B.dprog<=1.5&&!B.half&&tl>tt(d)+DEFUSE_T+8.5&&t-B.lastAtkSeen>2&&h01(MAP.id+"|"+(r.seed||1)+"|"+r.plan.atk+"|"+r.plan.def+"|fake")<FAKE_P){ B.fakeT=t; res.fakeDef={t,id:d.id}; say(d,t,"フェイク解除"); }
    if (B.fakeT!=null&&t-B.fakeT<FAKE_HOLD&&A.length>0&&!must&&B.defuser&&res.fakeDef.id===d.id){ const v={x:B.stage.x-PL.x,y:B.stage.y-PL.y}, L=Math.hypot(v.x,v.y)||1; let q={x:PL.x+v.x/L*20,y:PL.y+v.y/L*20}; if(!isWalk(q.x,q.y)||!wallLos(q,PL)) q=along(PL,B.stage,20);
      order(d,t,q.x,q.y,{exact:1}); B.coverT=null; return; }
    // 1人だけ残ったら：時間に余裕があれば見えている敵を倒しに行く、敵の位置が分からなければ解除して誘う
    const solo=!others.length&&A.length>0&&!must, kn=known("def",t,8);
    if (solo&&kn.length&&!(dist(pos[d.id],PL)<10&&B.dprog>0)){ const k0=kn.sort((a,b)=>dist(a,pos[d.id])-dist(b,pos[d.id]))[0]; order(d,t,k0.x,k0.y); }
    else if (tap||solo) order(d,t,PL.x,PL.y,{exact:1});
    else { const v={x:B.stage.x-PL.x,y:B.stage.y-PL.y}, L=Math.hypot(v.x,v.y)||1; order(d,t,PL.x+v.x/L*32,PL.y+v.y/L*32); }
  }
}
// 実際に設置された場所と時刻（自動判定のラウンドは判定結果、手動はキーフレーム）
function effPlant(r=R()){ if (r.auto&&S.mode!=="macro"&&r===S.rounds[S.ri]) return combat().plant; return r.plant; }

// ===== 不自然な動きの自動検出（?audit=1）=====
function auditRound(r,c){
  const F=[], pl=c.plant, end=c.result?c.result.t:r.duration, alive=(p,t)=>{const d=c.deaths[p.id]??p.death; return (d==null||t<d)&&!revSpan(c,p.id,t);};
  const P=(p,t)=>posRaw(p,t,r), D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const at=ps=>ps;
  const A=r.players.filter(p=>p.team==="atk"), Df=r.players.filter(p=>p.team==="def");
  // 0. 壁越しのキル（最終的な経路で、倒した瞬間に体の幅の視線が通っていない）
  for (const k of c.kills||[]){ if(!k.killer||k.by) continue; const w=r.players.find(p=>p.id===k.killer), l=r.players.find(p=>p.id===k.victim); if(!w||!l) continue;
    const a=P(w,k.t), b=P(l,k.t); if(!bodyLos(a,b)) F.push({k:"壁越しのキル",who:w.id+">"+l.id,t:k.t}); }
  // 1. 解除中に遠くで止まっている攻め
  const dz=(c.says||[]).filter(s=>s.s==="解除");
  for(const s of dz) for(const a of A){ const t=s.t+2; if(t>end||!alive(a,t)) continue; if(pl&&D(P(a,t),pl)>200&&D(P(a,t),P(a,t-1))<5&&!P(a,t).wait) F.push({k:"解除中に遠い攻め",id:a.id,t}); }
  // 2. 時間切れで攻めが生きている
  if (c.result&&c.result.why==="時間切れ") F.push({k:"時間切れ（設置できず）",t:end});
  // 3. 爆破まで守りが一度もボムに近づかない（人数が足りているのに）
  if (c.result&&c.result.why==="ボム爆破"&&pl){ const nD=Df.filter(d=>alive(d,end-1)&&!(c.saved||[]).includes(d.id)).length, nA=A.filter(a=>alive(a,end-1)).length;
    const tried=Df.some(d=>{ for(let t=pl.t;t<end;t+=1) if(alive(d,t)&&D(P(d,t),pl)<160) return true; return false; });
    if (!tried&&nD>=nA-1&&nD>0) F.push({k:"リテイクしないまま爆破",t:end,n:`${nA}v${nD}`}); }
  // 4. 設置後に長く止まっている（見張り・セーブ以外）
  if (pl) for(const p of r.players){ let still=0; for(let t=pl.t+1;t<end;t+=0.5){ if(!alive(p,t)) break; const m=D(P(p,t),P(p,t-0.5))>0.3; still=m?0:still+0.5;
      const far=D(P(p,t),pl)>230; if(still>=12&&far&&p.team==="def"){ const sv=(c.saved||[]).includes(p.id); if(!sv){ F.push({k:"設置後に守りが遠くで静止",id:p.id,t}); break; } } } }
  // 5. 落ちたボムが拾われない
  for(const d of c.drops||[]){ if((Math.min(d.t1,end)-d.t0)>30&&A.some(a=>alive(a,d.t0+30))) F.push({k:"ボム放置",t:d.t0}); }
  // 6. 味方と重なったまま
  for(const team of [A,Df]) for(let i=0;i<team.length;i++) for(let j=i+1;j<team.length;j++){ let n=0; for(let t=0;t<end;t+=0.5){ if(alive(team[i],t)&&alive(team[j],t)&&D(P(team[i],t),P(team[j],t))<4) n+=0.5; else n=0; if(n>=6){ const ai=[team[i],team[j]].some(q=>(q._aw||[]).some(w=>t>=w.t0&&t<w.t1)); F.push({k:"味方と重なる"+(ai?"(AI)":"(作戦)"),id:team[i].id+team[j].id,t}); break; } } }
  // 8. 長時間まったく動かない（生きているのに10秒以上同じ場所）
  // 視線：止まっている選手が4秒以上、目の前（12px以内）の壁を見続けている
  for(const p of r.players){ const FA=c.face&&c.face[p.id]; if(!FA) continue; let run=0; for(let t=0.5;t<end;t+=0.5){ if(!alive(p,t)) break; const fa=FA[Math.round((t-c.t0f)/0.25)]; if(fa==null){ run=0; continue; }
    const q=P(p,t), still=D(q,P(p,t-0.5))<0.3, fr=fa*Math.PI/180, rl=Math.max(seeRay(q,Math.cos(fr),Math.sin(fr),14),seeRay(q,Math.cos(fr-0.3),Math.sin(fr-0.3),14),seeRay(q,Math.cos(fr+0.3),Math.sin(fr+0.3),14)); run=(still&&rl<12&&!q.wait)?run+0.5:0; /* 扉が開くのを待っている間は数えない */ if(run>=4){ F.push({k:"壁を見続ける",id:p.id,t}); break; } } }
  for(const p of r.players){ let still=0; for(let t=0.5;t<end;t+=0.5){ if(!alive(p,t)) break; still=D(P(p,t),P(p,t-0.5))>0.3?0:still+0.5; if(still>=10){ F.push({k:"10秒以上まったく動かない",id:p.id,t}); break; } } }
  // 準備時間に攻めがバリアの外へ出ていないか（準備中の小さな動きで出てしまわないこと）
  for(const a of A){ for(let t=-(r.buy||30)+1;t<=-0.5;t+=0.5){ const q=P(a,t); if(!q.hide&&!inAtkZone(q.x,q.y,-9)){ F.push({k:"準備中にバリアの外",id:a.id,t}); break; } } }
  // 7. 勝てる人数なのに負け（4人以上残して時間切れ・爆破）
  if (c.result){ const t=c.result.t-0.1, nA=A.filter(p=>alive(p,t)).length, nD=Df.filter(p=>alive(p,t)).length;
    if (c.result.why==="ボム爆破"&&nD>=nA+2) F.push({k:"人数有利の守りが爆破を許す",t,n:`${nA}v${nD}`}); }
  // 設置した人などが、設置後もボムの真上（14px以内）に合計10秒以上いる（見張り位置へ動いていない）
  if (pl) for(const p of A){ let n=0; for(let t=pl.t+1;t<end;t+=0.5){ if(!alive(p,t)) break; if(D(P(p,t),pl)<14) n+=0.5; if(n>=10){ F.push({k:"設置後にボムの上に居続ける",id:p.id,t}); break; } } }
  // 投げ物・矢が壁を抜けていないか（使った位置から落ちた位置まで、まっすぐか跳ね返りの道すじが壁に当たらない）
  if (WALL_ON) for(const u of r.utils){ if(u._void||!isThrow(u)||u.cx==null||u.user||u.t>end) continue; const fp=u._fp, a0={x:u.cx,y:u.cy};
    let ok=!!fp&&fp.length>=2&&Math.hypot(fp[0].x-a0.x,fp[0].y-a0.y)<=6&&Math.hypot(fp[fp.length-1].x-u.x,fp[fp.length-1].y-u.y)<=6; if(ok) for(let k=1;k<fp.length;k++) if(!wallLos(fp[k-1],fp[k])){ ok=false; break; }
    if (!ok) F.push({k:"投げ物が壁を抜ける",t:u.t,n:u.n}); }
  return F;
}
// 視線の統計（プロの試合の読み取りと比べる）：止まっている時に自分のスポーン側を向く割合、1秒で15度以内の割合、近くの味方と同じ向きの割合、走り/ゆっくりで進行方向を向く割合、設置後の攻めがボムを見る割合
function gazeStats(rr,c,G){
  const end=c.result?c.result.t:rr.duration, pt=c.plant?c.plant.t:1e9, FA=c.face; if(!FA) return;
  const fa=(p,t)=>{ const A=FA[p.id], v=A&&A[Math.round((t-c.t0f)/0.25)]; return v==null?null:v*Math.PI/180; }, ad=(a,b)=>{ const d=a-b; return Math.abs(Math.atan2(Math.sin(d),Math.cos(d))); };
  const cen=sp=>({x:sp.reduce((s,q)=>s+q[0],0)/sp.length,y:sp.reduce((s,q)=>s+q[1],0)/sp.length}), SP={atk:cen(SPAWN_ATK),def:cen(SPAWN_DEF)};
  const wy=(p,t)=>{ const A=c.why&&c.why[p.id]; return (A&&A[Math.round((t-c.t0f)/0.25)])||'?'; }, bump=(k,w)=>{ const B=(G[k]=G[k]||{}); B[w]=(B[w]||0)+1; };
  for(let t=1;t<end;t+=1){ const st=[];
    for(const p of rr.players){ const d=c.deaths[p.id]; if(d!=null&&t>=d) continue; if(revSpan(c,p.id,t)||revSpan(c,p.id,t-1)) continue; const q=posRaw(p,t,rr), q0=posRaw(p,t-1,rr), f=fa(p,t), f0=fa(p,t-1); if(f==null||q.hide) continue;
      const mv=Math.hypot(q.x-q0.x,q.y-q0.y), S0=SP[p.team], far=Math.hypot(S0.x-q.x,S0.y-q.y)>60, toSp=Math.atan2(S0.y-q.y,S0.x-q.x);
      if (mv<5){ if(t<pt){ if(far){ G.stN++; if(ad(f,toSp)<=Math.PI/4){ G.stSp++; (G.ex2=G.ex2||[]).length<14&&t%5===0&&G.ex2.push(`${rr.plan.atk}|${rr.plan.def}|${rr.seed} ${p.id} t${t} (${Math.round(q.x)},${Math.round(q.y)}) f${Math.round(f*180/Math.PI)} sp${Math.round(toSp*180/Math.PI)}`); } } st.push({p,q,f}); }
          else if(p.team==="atk"){ G.ppN++; if(far&&ad(f,toSp)<=Math.PI/4){ G.ppSp++; (G.ex=G.ex||[]).length<14&&t%4===0&&G.ex.push(`${rr.plan.atk}|${rr.plan.def}|${rr.seed} ${p.id} t${t} (${Math.round(q.x)},${Math.round(q.y)}) f${Math.round(f*180/Math.PI)} sp${Math.round(toSp*180/Math.PI)}`); } if(Math.hypot(c.plant.x-q.x,c.plant.y-q.y)>25&&ad(f,Math.atan2(c.plant.y-q.y,c.plant.x-q.x))<=Math.PI/6) G.ppSpk++; }
        if(f0!=null){ G.stabN++; const dd=ad(f,f0); if(dd<=Math.PI/12) G.stab15++; else if(dd>Math.PI/4){ G.stab45++; bump('whyTurn',wy(p,t-1)+wy(p,t)); } } }
      else if(t<pt){ const q1=posRaw(p,t+1,rr), fw=Math.hypot(q1.x-q.x,q1.y-q.y)>=24; const ok=ad(f,Math.atan2(q.y-q0.y,q.x-q0.x))<=Math.PI/6||(mv>=24&&fw&&ad(f,Math.atan2(q1.y-q.y,q1.x-q.x))<=Math.PI/6); if(mv>=24){ G.runN++; if(ok) G.runF++; else { bump('whyRun',wy(p,t)); if(wy(p,t)==='r'&&(G.ex4=G.ex4||[]).length<16&&(t+p.id.charCodeAt(1))%9===0) G.ex4.push(`${rr.plan.atk}|${rr.plan.def}|${rr.seed} ${p.id} t${t} (${Math.round(q0.x)},${Math.round(q0.y)})>(${Math.round(q.x)},${Math.round(q.y)}) mv${Math.round(Math.atan2(q.y-q0.y,q.x-q0.x)*180/Math.PI)} f${Math.round((((f*180/Math.PI)%360)+540)%360-180)}`); } } else { G.slowN++; if(ok) G.slowF++; } } }
    for(let i=0;i<st.length;i++) for(let j=i+1;j<st.length;j++){ if(st[i].p.team!==st[j].p.team||Math.hypot(st[i].q.x-st[j].q.x,st[i].q.y-st[j].q.y)>50) continue; G.prN++; const d=ad(st[i].f,st[j].f); if(d<=Math.PI/6) G.pr30++; else if(d>Math.PI/2) G.pr90++; const bk=st[i].p.team+(t<12?'0':t<35?'1':'2'), B=(G.br=G.br||{}); (B[bk]=B[bk]||[0,0])[0]++; if(d<=Math.PI/6){ B[bk][1]++; bump('whyPair',[wy(st[i].p,t),wy(st[j].p,t)].sort().join('')); (G.ex3=G.ex3||[]).length<24&&t%7===3&&G.ex3.push(`${S.mapId||''} ${rr.plan.atk}|${rr.plan.def}|${rr.seed} ${st[i].p.id},${st[j].p.id} t${t} (${Math.round(st[i].q.x)},${Math.round(st[i].q.y)}) f${Math.round(st[i].f*180/Math.PI)}`); } } }
}
function runAudit(maps,seeds){
  const out={rounds:0,why:{},flags:{},ex:{},atk:0,plants:0,ms:0,fx:{},dyn:{},say:{},sk:{},skx:{}}; const t0=performance.now(); const save0=S.rounds, ri0=S.ri;
  const QF=new URLSearchParams(location.search), AF=QF.get('apf')?new RegExp(QF.get('apf')):null, DF=QF.get('dpf')?new RegExp(QF.get('dpf')):null; // 検査用 ?apf=攻め作戦の正規表現&dpf=守り作戦
  for (const mid of maps){ useMap(mid);
    for(const ap of ATTACK_PLANS) for(const dp of DEF_PLANS){ if(AF&&!AF.test(ap.id)||DF&&!DF.test(dp.id)) continue; const rr=buildRound(ap,dp,lineupFor(),30); S.rounds=[rr]; S.ri=0; for(const d of rr._drop||[]){ const n=d.split("|")[0]; (out.drop=out.drop||{})[n]=(out.drop[n]||0)+1; } for(const d of rr._drop||[]){ (out.dropx=out.dropx||[]).push(mid+"|"+ap.id+"|"+dp.id+"|"+d); } { const e=new URLSearchParams(location.search).get("eco"); if(e){ const [ea,ed]=e.split(","); rr.eco={atk:ea||"full",def:ed||"full"}; } } // 検査用 ?eco=攻め,守り
      for(let sd=1;sd<=seeds;sd++){ rr.seed=sd; S.ver++; const c=combat(); out.rounds++; if(QF.get('kseg')) for(const k of c.kills) if(k._w&&k._l) (out.kseg=out.kseg||[]).push([mid,Math.round(k._w.x),Math.round(k._w.y),Math.round(k._l.x),Math.round(k._l.y),k.by?1:0]); /* 検査用 ?kseg=1：撃ち合いの線（倒した人→倒された人）を全部出す */ { const w=c.result&&c.result.win==='atk'?1:0, pa=(out.pa=out.pa||{}), pd=(out.pd=out.pd||{}); const x=pa[ap.id]||(pa[ap.id]=[0,0]), y=pd[dp.id]||(pd[dp.id]=[0,0]); x[0]+=w; x[1]++; y[0]+=w; y[1]++; } gazeStats(rr,c,out.gz||(out.gz={stN:0,stSp:0,stabN:0,stab15:0,stab45:0,prN:0,pr30:0,pr90:0,runN:0,runF:0,slowN:0,slowF:0,ppN:0,ppSp:0,ppSpk:0})); out.wp=out.wp||{byKill:0,heals:0,unbought:0,lowWin:0}; out.wp.byKill+=c.kills.filter(k=>k.by).length; out.wp.heals+=c.heals||0; out.wp.delaySm=(out.wp.delaySm||0)+(c.delaySm||0); out.wp.smw=(out.wp.smw||0)+(c.smw||0); out.wp.regroup=(out.wp.regroup||0)+(c.regroup||0); out.wp.plantNow=(out.wp.plantNow||0)+(c.plantNow||0); if(c.swap){ out.wp.swap=(out.wp.swap||0)+1; if(c.plant) out.wp.swapPl=(out.wp.swapPl||0)+1; if(c.result&&c.result.win==="atk") out.wp.swapAtk=(out.wp.swapAtk||0)+1; if((out.swapEx=out.swapEx||[]).length<8) out.swapEx.push([ap.id,dp.id,sd,c.swap.t,c.swap.from+">"+c.swap.site,c.result&&c.result.win]); } out.wp.lookout=(out.wp.lookout||0)+(c.lookout||0); { const W=out.wp, inc=(k,v)=>{ W[k]=(W[k]||0)+(v==null?1:v); }, dw=c.result&&c.result.win==="def";
          if(c.flank){ const f=c.flank, k=f.post?(f.pre?"flankKeep":"flankPost"):"flankPre"; inc(k); if(dw) inc(k+"W"); const dT=c.deaths[f.id]; if(dT!=null) inc("flankDie"); inc("flankK",c.kills.filter(x=>x.killer===f.id&&x.t>=f.t).length); if(f.post&&f.at!=null) inc("flankAt",f.at); (out.flankEx=out.flankEx||[]).length<14&&out.flankEx.push([mid,ap.id,dp.id,sd,f.t,f.id,f.pre?"pre":"post",f.L,c.result&&c.result.win]); }
          if(c.fakeDef){ inc("fake"); if(dw) inc("fakeW"); inc("fakeK",c.kills.filter(x=>x.killer===c.fakeDef.id&&x.t>=c.fakeDef.t&&x.t<=c.fakeDef.t+6).length); if(c.deaths[c.fakeDef.id]!=null&&c.deaths[c.fakeDef.id]<=c.fakeDef.t+6) inc("fakeDie"); }
          if(c.hasty){ inc("hasty"); if(dw) inc("hastyW"); if(c.deaths[c.hasty.id]!=null) inc("hastyDie"); }
          if(c.chase){ inc("chase",c.chase.length); inc("chaseDie",c.chase.filter(e=>c.deaths[e.id]!=null&&c.deaths[e.id]<=e.t+7).length); inc("chaseK",c.chase.reduce((n,e)=>n+c.kills.filter(x=>x.killer===e.id&&x.t>e.t&&x.t<=e.t+7).length,0)); }
          if(c.lean){ inc("lean"); if(dw) inc("leanW"); if(c.lean.back) inc("leanBack"); }
          { const aw=c.result&&c.result.win==="atk"; if(c.read){ inc("read"); if(aw) inc("readW"); if(c.plant) inc("readPl"); } if(c.pick){ const k=c.pick.fast?"pickFast":"pick"; inc(k); if(aw) inc(k+"W"); } if(c.group){ inc("group"); if(aw) inc("groupW"); if(c.plant) inc("groupPl"); }
            if(c.early){ inc("early"); if(aw) inc("earlyW"); const dT=c.deaths[c.early.id]; if(dT!=null&&dT<=c.early.t+10) inc("earlyDie"); inc("earlyK",c.kills.filter(x=>x.killer===c.early.id&&x.t>=c.early.t&&x.t<=c.early.t+10).length); } }
          if(c.clock){ inc("clock"); if(dw) inc("clockW"); }
          inc("fidget",c.fidget||0);
          { const HX=out.humEx||(out.humEx={}), ex=(k,o)=>{ if(!o) return; const L=HX[k]||(HX[k]=[]); if(L.length<8) L.push([mid,ap.id,dp.id,sd,Array.isArray(o)?o[0].t:o.t,Array.isArray(o)?o[0].id:o.id,c.result&&c.result.win].join("|")); }; ex("fake",c.fakeDef); ex("hasty",c.hasty); ex("chase",c.chase); ex("lean",c.lean); ex("clock",c.clock); ex("read",c.read); ex("pick",c.pick); ex("group",c.group); ex("early",c.early); } } { for(const k of ["warpO","warpX","drift","gate"]) out.wp[k]=(out.wp[k]||0)+(c[k]||0); if((c.imm||[]).some(v=>v.k==="shade")&&(out.immEx=out.immEx||[]).length<10) out.immEx.push([ap.id,dp.id,sd].concat(c.imm.map(v=>v.id+v.k+"@"+v.t0))); const rv=c.revs||[]; out.wp.resCast=(out.wp.resCast||0)+(c.resN||0); out.wp.res=(out.wp.res||0)+rv.filter(v=>v.n!==NDY_N).length; out.wp.ndy=(out.wp.ndy||0)+rv.filter(v=>v.n===NDY_N).length; out.wp.ndyDie=(out.wp.ndyDie||0)+c.kills.filter(k=>k.by===NDY_N).length; if(rv.length&&(out.revEx=out.revEx||[]).length<12) out.revEx.push([ap.id,dp.id,sd].concat(rv.map(v=>v.id+"@"+Math.round(v.d)+">"+Math.round(v.t)+(c.deaths[v.id]!=null?"x"+Math.round(c.deaths[v.id]):"")))); }
          { const ob=c.orbs||[]; out.wp.orbA=(out.wp.orbA||0)+ob.filter(x=>x.id[0]==="a").length; out.wp.orbD=(out.wp.orbD||0)+ob.filter(x=>x.id[0]==="d").length; ob.forEach(x=>{ const k=x.id[0]==="a"?"orbTa":"orbTd"; out.wp[k]=(out.wp[k]||0)+Math.round(x.t); if((out.orbEx=out.orbEx||[]).length<14&&x.id[0]==="d") out.orbEx.push([ap.id,dp.id,sd,x.id,x.i,Math.round(x.t)]); }); } if(c.rtk2){ out.wp.rtk2=(out.wp.rtk2||0)+(Math.min(...c.rtk2)>0?1:0); out.wp.rtk2n=(out.wp.rtk2n||0)+1; } if(c.rtkG){ out.wp.rtkAt=(out.wp.rtkAt||0)+c.rtkG[0]; out.wp.rtkN=(out.wp.rtkN||0)+c.rtkG[1]; } if(c.regroup&&c.result) out.wp.rgAtk=(out.wp.rgAtk||0)+(c.result.win==="atk"?1:0); out.wp.noReach=(out.wp.noReach||0)+(c.noReach||0); { const B2=out.bal||(out.bal={plant:0,ppAtk:0,noPlAtk:0,fbAtk:0,fb:0,preKA:0,preKD:0,ppKA:0,ppKD:0,tPlant:0,tFb:0}); const pt=c.plant?c.plant.t:1e9; if(c.plant){ B2.plant++; B2.tPlant+=pt; if(c.result&&c.result.win==="atk") B2.ppAtk++; } else if(c.result&&c.result.win==="atk") B2.noPlAtk++;
          const k0=c.kills.find(k=>k.killer); if(k0){ B2.fb++; B2.tFb+=k0.t; if(k0.killer[0]==="a") B2.fbAtk++; } for(const k of c.kills){ if(!k.killer) continue; const a=k.killer[0]==="a"; if(k.t<pt){ a?B2.preKA++:B2.preKD++; } else { a?B2.ppKA++:B2.ppKD++; } } } out.wp.flush=(out.wp.flush||0)+(c.flush||0); out.wp.dmgN=(out.wp.dmgN||0)+(c.dmgN||0); out.wp.unbought+=rr.utils.filter(u=>u._vr==="未購入").length; out.hum=out.hum||{}; for(const k of ["walk","lsn","jp","eager"]) out.hum[k]=(out.hum[k]||0)+(c[k]||0); if(c.fst){ const F=out.fst||(out.fst={}); for(const k in c.fst) F[k]=(F[k]||0)+c.fst[k]; }
        if (new URLSearchParams(location.search).has("det")){ const k1=c.kills.map(k=>k.t+":"+k.killer+">"+k.victim).join(","); S.ver++; const c2=combat(), k2=c2.kills.map(k=>k.t+":"+k.killer+">"+k.victim).join(","); if(k1!==k2){ out.nondet=(out.nondet||0)+1; (out.ndx=out.ndx||[]).length<5&&out.ndx.push(`${mid}|${ap.id}|${dp.id}|${sd} :: ${k1} :: ${k2}`); } }
        { // リズムの検査：最初のキルの時刻、トレードまでの時間、キルの固まり方、突入の間隔
          const Y=out.rhy||(out.rhy={fb18:0,fbN:0,fbLate:0,kills:0,tr15:0,tr4:0,tr8:0,clus:0,entN:0,g2:0,g3:0,g5:0,rotN:0,rotLat:0});
          const ks=c.kills.filter(k=>k.killer&&!k.by).sort((a,b)=>a.t-b.t); if(ks.length){ Y.fbN++; if(ks[0].t<=18) Y.fb18++; if(ks[0].t>=45) Y.fbLate++; }
          ks.forEach((k,i)=>{ Y.kills++; const tm=k.victim[0]; const tr=ks.find((q,j)=>j>i&&q.victim===k.killer&&q.killer[0]===tm&&q.t-k.t<=8); if(tr){ const d=tr.t-k.t; if(d<=1.5) Y.tr15++; else if(d<=4) Y.tr4++; else Y.tr8++; }
            if (ks.some((q,j)=>j!==i&&Math.abs(q.t-k.t)<=3)) Y.clus++; });
          if (c.plant&&sd===1){ const ins=[]; for(const a of rr.players){ if(a.team!=="atk") continue; let ti=null; for(let tt=Math.max(0,c.plant.t-40);tt<=c.plant.t;tt+=0.5){ if(c.deaths[a.id]!=null&&tt>c.deaths[a.id]) break; const q=posRaw(a,tt,rr); if(Math.hypot(q.x-c.plant.x,q.y-c.plant.y)<140){ ti=tt; break; } } if(ti!=null) ins.push(ti); }
            ins.sort((a,b)=>a-b); if(ins.length>=3){ Y.entN++; Y.g2+=ins[1]-ins[0]; Y.g3+=ins[2]-ins[0]; Y.g5+=ins[ins.length-1]-ins[0]; }
            { const au=rr.auto; rr.auto=false; S.ver++; const PP=ap.plant, in2=[]; for(const a of rr.players){ if(a.team!=="atk") continue; for(let tt=Math.max(0,PP.t-40);tt<=PP.t;tt+=0.5){ const q=posRaw(a,tt,rr); if(Math.hypot(q.x-PP.x,q.y-PP.y)<140){ in2.push(tt); break; } } } rr.auto=au; S.ver++;
              in2.sort((a,b)=>a-b); if(in2.length>=3){ Y.sN=(Y.sN||0)+1; Y.s2=(Y.s2||0)+in2[1]-in2[0]; Y.s3=(Y.s3||0)+in2[2]-in2[0]; Y.s5=(Y.s5||0)+in2[in2.length-1]-in2[0]; } } }
          if (c.rotLat!=null){ Y.rotN++; Y.rotLat+=c.rotLat; } }
        const w=c.result?c.result.win+"/"+c.result.why:"none"; out.why[w]=(out.why[w]||0)+1; for(const u of rr.utils) if(u.ab==="X"&&!u._void&&u.ct!=null&&u.ct<8&&u.n!=="ツール・ド・フォース"&&u.n!==NDY_N){ /* クローヴの復活は倒れた時に使うものなので除く */ out.flags["開始8秒以内のウルト"]=(out.flags["開始8秒以内のウルト"]||0)+1; (out.ex.ult8=out.ex.ult8||[]); if(out.ex.ult8.length<40) out.ex.ult8.push(`${mid}|${ap.id}|${dp.id}|${u.owner}|${u.n}|${u.ct}|${u.dyn?"AI":"作戦"}`); } if(c.result&&c.result.win==="atk") out.atk++; if(c.plant) out.plants++;
        if(c.rtk){ const R=out.rtk||(out.rtk={n:0,commitTl:{},late:0,noCommit:0,defuse:0,lateEx:[]}); R.n++; const ex=c.result&&c.result.why==="ボム爆破";
          if(c.rtk.commit!=null){ const tl=Math.round((c.rtk.tp+SPIKE_T-c.rtk.commit)/5)*5; R.commitTl[tl]=(R.commitTl[tl]||0)+1; }
          if(ex&&c.rtk.def0!=null){ R.late++; if(R.lateEx.length<6) R.lateEx.push(`${mid}|${ap.id}|${dp.id}|${sd} commit残${c.rtk.commit!=null?Math.round(c.rtk.tp+SPIKE_T-c.rtk.commit):"-"} 解除開始残${Math.round(c.rtk.tp+SPIKE_T-c.rtk.def0)}`); }
          if(ex&&c.rtk.commit==null){ R.noCommit++; const aliveD=rr.players.filter(p=>p.team==="def"&&c.deaths[p.id]==null).length, aliveA=rr.players.filter(p=>p.team==="atk"&&c.deaths[p.id]==null).length; const k=`${aliveA}v${aliveD} save${c.rtk.saved}`; R.nc=R.nc||{}; R.nc[k]=(R.nc[k]||0)+1; R.ncx=R.ncx||{}; if(!R.ncx[k]) R.ncx[k]=`${mid}|${ap.id}|${dp.id}|${sd}`; } if(c.result&&c.result.why==="ボム解除") R.defuse++; }
        for(const f of c.fx||[]) out.fx[f.k]=(out.fx[f.k]||0)+1; for(const u of rr.utils) if(u.dyn) out.dyn[u.n]=(out.dyn[u.n]||0)+1; for(const s of c.says||[]) out.say[s.s]=(out.say[s.s]||0)+1;
        for(const u of rr.utils){ const k=u.n||u.type; const sk=out.sk[k]||(out.sk[k]={n:0,void:0,bad:{}}); sk.n++; if(u._void){ sk.void++; sk.bad['無効:'+(u._vr||'?')]=(sk.bad['無効:'+(u._vr||'?')]||0)+1; continue; }
          const bad=w=>{ sk.bad[w]=(sk.bad[w]||0)+1; if(!out.skx[k+w]) out.skx[k+w]=`${mid}|${ap.id}|${dp.id}|${u.owner}@${u.ct}`; if(["敵と逆向き","設置後にボムから遠い","スモークが重なる"].includes(w)){ const qq=posRaw(rr.players.find(z=>z.id===u.owner),u.ct,rr); (out.skd=out.skd||[]).push(`${mid}|${ap.id}|${dp.id}|s${sd}|${u.owner}|${k}|${w}|ct${Math.round(u.ct*10)/10}|from${Math.round(qq.x)},${Math.round(qq.y)}|to${Math.round(u.x)},${Math.round(u.y)}|${u.dyn?"AI":u.bs?"基本":u.rt?"rt":"作戦"}`); } };
          const o=rr.players.find(q=>q.id===u.owner); if(!o||u.user) continue; const sp=skillSpec(u), dd=c.deaths[o.id];
          if (u.ct==null) { bad("時刻なし"); continue; } const endT=c.result?c.result.t:rr.duration; if(u.ct>=endT) continue;
          if (dd!=null&&u.ct>dd&&sp.dead!=="after") bad("死後に使用");
          const q=posRaw(o,u.ct,rr); if(u.cx!=null&&Math.hypot(q.x-u.cx,q.y-u.cy)>12&&sp.k!=="free"&&u.type!=="move"&&u.type!=="teleport") bad("使う位置がずれ");
          const at=u.x2!=null?{x:(u.x+u.x2)/2,y:(u.y+u.y2)/2}:u;
          if (["place","throw","remote"].includes(sp.k)&&Math.hypot(q.x-at.x,q.y-at.y)>(sp.rng||6)*PX_M+8) bad("射程外");
          if (u.x2==null&&!isWalk(u.x,u.y)&&!(u.top&&boxAt(u.x,u.y))&&!(snapWalk(u.x,u.y)&&Math.hypot(snapWalk(u.x,u.y).x-u.x,snapWalk(u.x,u.y).y-u.y)<6)) bad("壁の中");
          if (u.mv&&u.sx!=null&&DRONE_SPEC[u.n]){ const L=polyLen(pathBetween({x:u.sx,y:u.sy},{x:u.x,y:u.y})); if(L>droneMax(u)+2) bad("ドローンが寿命より遠く"); }
          if (sp.k==="wire"){ const L=Math.hypot(u.x2-u.x,u.y2-u.y); if(L>sp.len*PX_M+1) bad("長すぎ"); if(isWalk(u.x-(u.x2-u.x)/L*3,u.y-(u.y2-u.y)/L*3)||isWalk(u.x2+(u.x2-u.x)/L*3,u.y2+(u.y2-u.y)/L*3)) bad("壁に付いていない"); if(Math.hypot(q.x-at.x,q.y-at.y)>sp.rng*PX_M+25) bad("遠くに張った"); }
          if (sp.k==="line"&&Math.hypot(u.x-(u.ofs?u.ofs[0]:0)-q.x,u.y-(u.ofs?u.ofs[1]:0)-q.y)>12) bad("線の根元がずれ");
          if ((sp.dead==="off")&&dd!=null&&dd<endT-0.3&&utilEnd(u)>dd+0.3&&uStart(u)<dd) bad("死後も作動");
          if (u.t<u.ct-0.01) bad("使う前に効果");
          if (u.clamp>12){ bad("届かず手前に寄せた"); (out.clampx=out.clampx||[]).length<60&&sd===1&&out.clampx.push(`${mid}|${ap.id}|${dp.id}|${u.owner}|${k}|${u.clamp}px|t${u.t}`); }
          // 位置の点検：攻撃的なスキルが敵と逆向き（自陣側）に飛んでいないか、設置後にボムから遠すぎないか、効果の間ずっと近くに敵がいないか
          if (["flash","stun","molly","slow","recon","nearsight","suppress"].includes(u.type)&&u.x2==null&&sp.k!=="self"&&u.ab!=="X"){
            const EF=sideField(u.team==="atk"?"def":"atk"), pt=c.plant?c.plant.t:1e9;
            if (u.t<pt){ const fa=fieldAt(EF,at), fq=fieldAt(EF,q); if(fa>fq+45) bad("敵と逆向き"); }
            else if (c.plant&&Math.hypot(at.x-c.plant.x,at.y-c.plant.y)>230) bad("設置後にボムから遠い");
            let near=1e9; for(const e of rr.players){ if(e.team===u.team) continue; for(let tt=u.t-1;tt<=Math.min(endT,u.t+Math.min(u.dur,8)+2);tt+=0.5){ const de=c.deaths[e.id]; if(de!=null&&tt>de) break; const pe=posRaw(e,tt,rr); near=Math.min(near,Math.hypot(pe.x-at.x,pe.y-at.y)); } }
            if (near>190) bad("近くに敵なし");
            { const g=(u.dyn?"AI ":u.rt?"R ":"")+k, A2=(out.aim=out.aim||{})[g]||(out.aim[g]={n:0,in:0,near:0,mid:0,far:0}); A2.n++; if(near<=(u.r||17)+10) A2.in++; else if(near<=90) A2.near++; else if(near<=190) A2.mid++; else A2.far++; } }
          if (u.type==="smoke"&&u.x2==null){ const dup=rr.utils.find(v=>v!==u&&v.type==="smoke"&&v.team===u.team&&!v._void&&v.x2==null&&Math.hypot(v.x-u.x,v.y-u.y)<12&&Math.abs(v.t-u.t)<Math.min(u.dur,v.dur)*0.6); if(dup) bad("スモークが重なる"); } }
        for(const f of auditRound(rr,c)){ out.flags[f.k]=(out.flags[f.k]||0)+1; (out.ex[f.k]=out.ex[f.k]||[]); if(out.ex[f.k].length<6) out.ex[f.k].push(`${mid}|${ap.id}|${dp.id}|s${sd}|${f.id||""}@${Math.round(f.t)}${f.n?"|"+f.n:""}`); } } } }
  out.ms=Math.round(performance.now()-t0); S.rounds=save0; S.ri=ri0; return out;
}
function debugRound(mid,apid,dpid,seed){
  useMap(mid); const ap=ATTACK_PLANS.find(p=>p.id===apid), dp=DEF_PLANS.find(p=>p.id===dpid);
  const rr=buildRound(ap,dp,lineupFor(),30); rr.seed=seed; S.rounds=[rr]; S.ri=0; S.ver++; const c=combat();
  const o0=0; S._dbgId=new URLSearchParams(location.search).get("dbgid"); S.ver++; const c2=combat(); S._dbgId=null;
  const o={kchk:c.kills.filter(k=>k.killer&&!k.by).map(k=>{ const w=rr.players.find(p=>p.id===k.killer), l=rr.players.find(p=>p.id===k.victim), a=posRaw(w,k.t,rr), b=posRaw(l,k.t,rr); return `${k.t}:${k.killer}>${k.victim} now(${Math.round(a.x)},${Math.round(a.y)})-(${Math.round(b.x)},${Math.round(b.y)}) los${bodyLos(a,b)?1:0} then(${k._w.x},${k._w.y})-(${k._l.x},${k._l.y}) los${bodyLos(k._w,k._l)?1:0}`; }),react:c.react,rtk:c.rtk,dbgR:c2.dbgR,fx:c.fx.filter(f=>f.k!=='jump').map(f=>f.t+':'+f.id+':'+f.k),jumps:c.fx.filter(f=>f.k==='jump').length,dbgP:(c2.dbgP||[]).slice(0,30),dbgI:c2.dbgI,plan:r2(ap.plant),plant:c.plant,result:c.result,says:c.says.map(s=>`${s.t}:${s.id}:${s.s}`),kills:c.kills.map(k=>`${k.t}:${k.killer}>${k.victim}`),drops:c.drops,stage:null,pos:{}};
  function r2(p){return p&&{t:p.t,x:Math.round(p.x),y:Math.round(p.y)};}
  const end=c.result?c.result.t:130;
  for(const p of rr.players){ const arr=[]; for(let t=0;t<=end;t+=3){ const d=c.deaths[p.id]; if(d!=null&&t>d){arr.push("x");break;} const q=posRaw(p,t,rr); arr.push(Math.round(q.x)+","+Math.round(q.y)); } o.pos[p.id+"("+p.ag+")"]=arr.join(" "); }
  o.fc={}; for(const p of rr.players){ const arr=[], FA=c.face&&c.face[p.id]; if(!FA) continue; for(let t=0;t<=end;t+=1){ const d=c.deaths[p.id]; if(d!=null&&t>d) break; const q=posRaw(p,t,rr), fa=FA[Math.round((t-c.t0f)/0.25)]; if(fa==null) continue; arr.push(`${t}:${Math.round(q.x)},${Math.round(q.y)}>${((fa%360)+360)%360}/${seeRay(q,Math.cos(fa*Math.PI/180),Math.sin(fa*Math.PI/180),60)}`); } o.fc[p.id]=arr.join(" "); }
  o.ai=Object.fromEntries(rr.players.map(p=>[p.id,(p._ai||[]).map(k=>`${k.t}>${k.x},${k.y}`).join(" ")]));
  o.dbgO=c2.dbgO; o.hum={flank:c.flank,fake:c.fakeDef,hasty:c.hasty,chase:c.chase,lean:c.lean,clock:c.clock,fidget:c.fidget,read:c.read,pick:c.pick,group:c.group,early:c.early};
  o.thr=rr.utils.filter(u=>isThrow(u)&&u.cx!=null).map(u=>{ const fp=u._fp; let bad=''; if(!fp) bad='nofp'; else { if(Math.hypot(fp[0].x-u.cx,fp[0].y-u.cy)>6) bad+='start '; if(Math.hypot(fp[fp.length-1].x-u.x,fp[fp.length-1].y-u.y)>6) bad+='end '; for(let k=1;k<fp.length;k++) if(!wallLos(fp[k-1],fp[k])) bad+='seg'+k+' '; } return `${u.n}|${u.owner}|t${u.t}|ct${u.ct}|c${u.cx},${u.cy}|at${u.x},${u.y}|${u._void?'void:'+u._vr:''}|${u.dyn?'dyn':u.rt?'rt':u.bs?'bs':'plan'}|fp ${fp?fp.map(q=>Math.round(q.x)+','+Math.round(q.y)).join(' > '):'-'}|${bad}`; });
  if(c.plant){ const F=distField(c.plant); o.tt=rr.players.map(p=>p.id+":"+Math.round(fieldAt(F,posRaw(p,c.plant.t,rr)))+"/"+Math.round(Math.hypot(posRaw(p,c.plant.t,rr).x-c.plant.x,posRaw(p,c.plant.t,rr).y-c.plant.y))).join(" "); let n=0; for(const v of F) if(v<Infinity) n++; o.reach=n+"/"+F.length; }
  return o;
}
// 作戦の移動先が味方と同じ地点に重なるとき、少しずらして並ぶ（同じ場所に2人重なって1人に見えるのを防ぐ）
function spreadKeys(r){
  for (const team of ["atk","def"]){
    const ps=r.players.filter(p=>p.team===team), used=[];
    ps.forEach((p,pi)=>{ p.keys.forEach((k,i)=>{ if(i===0) return;
      if (used.some(u=>Math.hypot(u.x-k.x,u.y-k.y)<7&&u.p!==p)){
        for(let j=0;j<12;j++){ const ang=j*0.52+pi*1.3, rr=j<6?10:15, c={x:k.x+Math.cos(ang)*rr,y:k.y+Math.sin(ang)*rr};
          if (team==="atk"&&k.t<0&&inAtkZone(k.x,k.y)&&!inAtkZone(c.x,c.y)) continue; /* 準備中の攻めは、ずらした先もバリアの内側（アセントで1人だけ10px外へ出ていた） */
          if (isWalk(c.x,c.y)&&!used.some(u=>Math.hypot(u.x-c.x,u.y-c.y)<7)){ k.x=Math.round(c.x); k.y=Math.round(c.y); break; } } }
      used.push({x:k.x,y:k.y,p}); }); });
  }
}
