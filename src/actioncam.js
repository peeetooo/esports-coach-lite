// ===== アクションで寄る・スロー =====
// スキルを使った瞬間・撃ち合い（キル）・ボム設置を「アクション」として拾い、
// その場所へカメラを寄せ、その瞬間だけ再生をゆっくりにする。準備時間中（t<0）は対象外。
const ACT={key:"",ev:[]};
let ACT_MIN=260, ACT_MAXZ=2.2, ACT_SLOW=0.45; // 寄る時の最小の範囲(px)・最大の倍率・スローの速さ（ゲーム側で控えめに変える）
function actionEvents(){
  const r=R(); if (S.mode!=="macro"&&r.auto) combat();
  const key=`${S.mode}|${S.ver}|${S.ri}|${r.utils.length}|${r.seed}|${r.map}`;
  if (ACT.key===key&&ACT.r===r) return ACT.ev;
  const ev=[], P=id=>r.players.find(p=>p.id===id);
  for (const u of r.utils){ if(u.t<0||u._void) continue; const pts=[utilAnchor(u)]; const o=P(u.owner); if(o) pts.push(posRaw(o,u.t,r)); ev.push({t:u.t,pts,k:"u"}); }
  if (S.mode!=="macro"&&r.auto){ const c=combat(); for(const k of c.kills){ const v=P(k.victim), kl=k.killer&&P(k.killer); const pts=[posRaw(v,k.t,r)]; if(kl) pts.push(posRaw(kl,k.t,r)); ev.push({t:k.t,pts,k:"k"}); } }
  const pl=effPlant(r); if (pl) ev.push({t:pl.t,pts:[pl],k:"p"});
  if (S.mode!=="macro"&&r.auto) for(const s of combat().says||[]) if(s.s==="解除"){ ev.push({t:s.t,pts:[effPlant(r)||posRaw(P(s.id),s.t,r)],k:"p"}); }
  ACT.key=key; ACT.r=r; ACT.ev=ev; return ev;
}
const NOAC=new URLSearchParams(location.search).has("noac"); /* 検査用：?noac=1 で寄らない */
const actOn=()=>!NOAC&&$("optAction").checked&&!(S.mode!=="macro"&&document.body.classList.contains("edit"));
function actionFocus(t){
  if (!actOn()) return null;
  const act=actionEvents().filter(e=>t>=e.t-0.4&&t<=e.t+1.8&&(!S.sel||S.mode!=="macro"||true));
  if (!act.length) return null;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const e of act) for(const q of e.pts){x0=Math.min(x0,q.x);y0=Math.min(y0,q.y);x1=Math.max(x1,q.x);y1=Math.max(y1,q.y);}
  const pad=60, w=Math.max(ACT_MIN,x1-x0+pad*2), h=Math.max(ACT_MIN,y1-y0+pad*2);
  return {x:(x0+x1)/2,y:(y0+y1)/2,span:Math.max(w*cam.h/cam.w,h),act:true};
}
// スローは「かたまりの最初の1回」だけ。続けて起きるアクションでは遅くしない（テンポを保つ）
function slowWins(){
  const ev=actionEvents(); if (ACT.sw&&ACT.swFor===ev) return ACT.sw;
  const out=[]; let last=-99;
  for (const e of [...ev].sort((a,b)=>a.t-b.t)){ const gap=e.k==="u"?3:2; if(e.t-last>=gap||e.k==="p"){ out.push([e.t-0.1,e.t+(e.k==="p"?1.2:0.7)]); last=e.t; } }
  ACT.sw=out; ACT.swFor=ev; return out;
}
function slowTarget(t){
  if (hintFocus()) return 0.3; // 初めての印の説明中はゆっくり
  if (!actOn()) return 1; // 「スロー」の文字は出さない（本人 12-11）
  return slowWins().some(([a,b])=>t>=a&&t<=b)?ACT_SLOW:1;
}
// カメラ：両モード共通。macro は従来の「味方全体を入れる」寄り、sim は全体表示が基準
function applyCam(){
  const full={x:MAP.w/2,y:MAP.h/2,span:cam.h/baseView.s};
  const f=hintFocus()||actionFocus(S.t);
  let g=f;
  if (!g) g=S.mode==="macro"&&$("optZoom").checked?camTarget():full;
  if (flipView()&&g!==full) g={...g,...flipPt(g)}; // 守り視点は地図を回しているので、寄せる先も回す
  if (!f&&!hintFocus()&&S.mode==="macro"&&!$("optZoom").checked&&!actOn()){ Object.assign(view,baseView); return; }
  const now=performance.now(), dt=Math.min(.2,(now-cam.last)/1000); cam.last=now;
  if (cam.snap||!S.playing){ cam.x=g.x; cam.y=g.y; cam.span=g.span; cam.snap=false; }
  else { const k=1-Math.exp(-dt*(f?3.2:2.2)); cam.x+=(g.x-cam.x)*k; cam.y+=(g.y-cam.y)*k; cam.span+=(g.span-cam.span)*k; }
  const s=cam.h/cam.span, half=MAP.w/2;
  view.s=Math.max(baseView.s,Math.min(baseView.s*(HINT.focus?2.8:ACT_MAXZ),s));
  const vw=cam.w/view.s, vh=cam.h/view.s;
  const cx=vw>=MAP.w?half:Math.max(vw/2,Math.min(MAP.w-vw/2,cam.x)), cy=vh>=MAP.h?MAP.h/2:Math.max(vh/2,Math.min(MAP.h-vh/2,cam.y));
  view.ox=cam.w/2-cx*view.s; view.oy=cam.h/2-cy*view.s;
}
$("optAction").onchange=()=>{cam.snap=true;draw();};
