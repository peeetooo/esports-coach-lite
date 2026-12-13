// ===== 始めの流れ：説明スライド → モード → マップ(と攻め/守り) → 作戦 → 試合 =====
const IKEY="valo-sim-pro-intro";
const PKEY="valo-sim-pro-pick"; // シミュレーションで選ぶ作戦：atk=攻めだけ、def=守りだけ、both=両方
const IS={pick:(LS(PKEY)?.pick)||"both",len:(LS(PKEY)?.len)||"round",step:0,mode:"sim",map:"arcade",side:"atk",scen:"A",atk:null,def:null,first:true,from:null};
const STEP_LABEL=["説明","説明","モード","マップ","作戦","作戦"];

// 作戦図：その作戦の動き（実際の経路）とスモーク、狙うサイトを小さな地図に描く
function planThumb(cv2,ap,dp,side,opt={}){
  const lu=lineupCarry(S.rounds[S.ri]?lineupOf(S.rounds[S.ri]):null,MAP.id);
  const r=buildRound(ap,dp,lu,30); r.auto=false;
  const W=cv2.width, H=cv2.height, k=Math.min(W/MAP.w,H/MAP.h), g=cv2.getContext("2d");
  g.setTransform(1,0,0,1,0,0); g.fillStyle="#000"; g.fillRect(0,0,W,H);
  g.translate((W-MAP.w*k)/2,(H-MAP.h*k)/2); g.scale(k,k);
  const FL=side==="def"; if (FL){ g.translate(MAP.w,MAP.h); g.rotate(Math.PI); } // 守りの作戦図は守り側から見た向き
  drawMapImage(g,FL);
  g.fillStyle="rgba(0,0,0,.5)"; g.fillRect(0,0,MAP.w,MAP.h);
  const px=1/k, sides=side==="both"?["def","atk"]:[side];
  const rx=side==="atk"&&ap.react; // 見て決める作戦：待つ位置までを描き、サイトは全部「？」つきで囲む
  const tEnd=opt.tEnd??(side==="def"?20:rx?ap.react.t0:ap.plant.t+1);
  // 狙うサイト
  const site=side==="def"?(opt.site||ap.site):ap.site, sp=SITE_POS[site];
  if (rx) for(const k2 in SITE_POS){ const q=SITE_POS[k2]; g.strokeStyle="rgba(245,193,75,.8)"; g.lineWidth=2*px; g.setLineDash([4*px,5*px]); g.beginPath(); g.arc(q.x,q.y,40,0,7); g.stroke(); g.setLineDash([]);
    g.fillStyle="#f5c14b"; g.font=`800 ${15*px}px system-ui`; g.textAlign="center"; g.textBaseline="middle"; g.fillText(k2+"？",q.x,q.y-40-10*px); }
  else if (sp&&side!=="both"){ g.strokeStyle="rgba(245,193,75,.95)"; g.lineWidth=2.5*px; g.setLineDash([6*px,4*px]); g.beginPath(); g.arc(sp.x,sp.y,46,0,7); g.stroke(); g.setLineDash([]);
    g.fillStyle="#f5c14b"; g.font=`800 ${15*px}px system-ui`; g.textAlign="center"; g.textBaseline="middle"; const ly=FL?sp.y+46+10*px:sp.y-46-10*px; g.save(); g.translate(sp.x,ly); if(FL) g.rotate(Math.PI); g.fillText(site,0,0); g.restore(); }
  // スモーク・スキル
  for (const u of r.utils){ if(!sides.includes(u.team)||u.t>tEnd) continue;
    if (u.type==="smoke"){ g.fillStyle=u.team==="atk"?"rgba(170,140,220,.85)":"rgba(110,170,210,.85)"; g.beginPath(); g.arc(u.x,u.y,u.r||24,0,7); g.fill(); }
    else if (u.x2!=null){ g.strokeStyle="rgba(120,200,255,.8)"; g.lineWidth=4*px; g.beginPath(); g.moveTo(u.x,u.y); g.lineTo(u.x2,u.y2); g.stroke(); } }
  // 経路
  for (const p of r.players){ if(!sides.includes(p.team)) continue;
    const col=p.team==="atk"?"#ff5a5f":"#3ec7c2", pts=[];
    const t0=p.team==="def"&&side!=="both"?0:T0r(r);
    for (let t=t0; t<=tEnd; t+=0.5) pts.push(posRaw(p,t,r));
    if (t0===0){ g.fillStyle=col; g.strokeStyle="#fff"; g.lineWidth=1.5*px; g.beginPath(); g.arc(pts[0].x,pts[0].y,7*px,0,7); g.fill(); g.stroke(); }
    g.strokeStyle=col; g.lineWidth=3*px; g.lineJoin="round"; g.lineCap="round"; g.globalAlpha=.9;
    g.beginPath(); pts.forEach((q,j)=>j&&Math.hypot(q.x-pts[j-1].x,q.y-pts[j-1].y)<40?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)); g.stroke(); g.globalAlpha=1; // テレポーターの所は線をつながない
    const e=pts[pts.length-1], e0=pts[Math.max(0,pts.length-4)], a=Math.atan2(e.y-e0.y,e.x-e0.x);
    if (Math.hypot(e.x-e0.x,e.y-e0.y)>1){ g.fillStyle=col; g.beginPath(); g.moveTo(e.x+Math.cos(a)*9*px,e.y+Math.sin(a)*9*px); g.lineTo(e.x+Math.cos(a+2.5)*8*px,e.y+Math.sin(a+2.5)*8*px); g.lineTo(e.x+Math.cos(a-2.5)*8*px,e.y+Math.sin(a-2.5)*8*px); g.closePath(); g.fill(); }
    else { g.fillStyle=col; g.beginPath(); g.arc(e.x,e.y,5*px,0,7); g.fill(); }
  }
}
const T0r=r=>-(r.buy??30);

function introCtx(){ return {lu:lineupCarry(S.rounds[S.ri]?lineupOf(S.rounds[S.ri]):null,MAP.id)}; }
function openIntro(step,from){ cutHide();
  if (step===4&&S.mode!=="macro"&&IS.pick==="def") step=5; // 守りだけ選ぶ設定なら守りの作戦から
  IS.step=step; IS.from=from||null; IS.first=step<=2&&!from; IS.map0=MAP.id;
  IS.mode=S.mode==="macro"?"macro":"sim"; IS.map=MAP.id; IS.side=S.mSide||"atk"; IS.scen=SITE_POS[S.mScen]?S.mScen:Object.keys(SITE_POS)[0];
  const r=S.rounds[S.ri]; IS.atk=(IS.mode==="macro"?S.mPlan.atk:r&&r.plan&&r.plan.atk)||null; IS.def=(IS.mode==="macro"?S.mPlan.def:r&&r.plan&&r.plan.def)||null;
  if (IS.mode==="macro"&&IS.side==="def") IS.def=S.mPlan.def;
  S.playing=false; IS.det=null; $("intro").classList.add("open"); renderIntro();
}
function closeIntro(){ $("intro").classList.remove("open"); if(MAP.id!==IS.map0) useMap(IS.map0); resize(); }
function planList(kind){ return kind==="atk"?ATTACK_PLANS:DEF_PLANS; }
function curPlanKind(){ return IS.mode==="macro"?IS.side:(IS.step===5||IS.pick==="def"?"def":"atk"); }
const PICK_TXT={atk:"攻めだけ",def:"守りだけ",both:"両方"};
/* 選択肢の説明（本人「1試合にするか攻めだけにするかとかの説明がない」12-12）。選んでいる項目の説明を、その下にいつも出す */
const LEN_NOTE={round:"1ラウンドだけを見ます。作戦は自分で選べます",match:"13ラウンド先取まで続けて見ます。作戦と買い物は毎ラウンド自動で決まります"};
const PICK_NOTE={atk:"攻めの作戦を自分で選びます。守りの作戦はランダムです",def:"守りの作戦を自分で選びます。攻めの作戦はランダムです",both:"攻めと守りの作戦を、両方とも自分で選びます"};
const SIDE_NOTE={atk:"攻めの5人の動きと、やることだけを見ます",def:"守りの5人の動きと、やることだけを見ます。攻めが来るサイトは次で選びます"};

function renderIntro(){
  const el=$("introBody"), st=IS.step; let h="";
  const dots=[-1,0,1,2,3,4].map(i=>`<span class="${(st===5?4:st)===i?"on":""}"></span>`).join("");
  $("introDots").innerHTML=dots;
  $("introClose").style.visibility=IS.first?"hidden":"visible";
  $("introSkip").style.display=st<2?"":"none";
  $("introBack").style.visibility=st>-1&&!(st===2&&IS.first&&LS(IKEY)?.skip)?"visible":"hidden";
  let next="次へ", nextOk=true;
  if (st===-1){
    h=`<div class="overview"><div class="kicker">はじめに</div><h1>このシミュレーターには<br>2つのモードがあります</h1>
      <div class="ov2"><div class="ovc"><canvas id="ovSim" width="420" height="420"></canvas><div><span class="num">1</span><b>シミュレーション</b><small>両チーム10人が動いて撃ち合う</small></div></div>
      <div class="ovc"><canvas id="ovMac" width="420" height="420"></canvas><div><span class="num">2</span><b>マクロ</b><small>片方のチームの立ち回りだけを見る</small></div></div></div></div>`;
  } else if (st===0){
    h=`<div class="slide"><div class="ill"><canvas id="ilSim" width="560" height="560"></canvas></div><div class="txt">
      <div class="kicker">モード 1</div><h1>シミュレーション</h1>
      <p>攻めと守りの作戦を選ぶと、<b>両チーム10人</b>が動き、スキルを使い、撃ち合いまで自動で進みます。</p>
      <ul><li>どちらが勝つか、どこで撃ち合いが起きるかを見る</li><li><b>1ラウンド</b>だけか、13ラウンド先取の<b>1試合</b>かを選べる</li><li>作戦は<b>攻めだけ・守りだけ・両方</b>から選べる（選ばない側はランダム）</li><li>選手の動きやスキルの位置・時間を編集できる</li></ul></div></div>`;
  } else if (st===1){
    h=`<div class="slide"><div class="ill"><canvas id="ilMac" width="560" height="560"></canvas>
      <div class="mock"><div><b>0:18</b> → Aロビー</div><div><b>0:19</b> リコンボルト → Aサイト</div><div><b>0:36</b> → Aロング</div></div></div><div class="txt">
      <div class="kicker">モード 2</div><h1>マクロ</h1>
      <p><b>攻めか守りを選ぶ</b>と、そのチームの5人の配置と「いつ・どこへ・何を使うか」だけが流れます。</p>
      <ul><li>敵は出ないので、自分のチームの動きに集中できる</li><li>右に「やること」が時間順に出る</li><li>動きのある所へ自動でズーム</li></ul></div></div>`;
  } else if (st===2){
    h=`<h1 class="q">どちらのモードで見ますか？</h1><div class="modes">
      <button class="mcardbtn ${IS.mode==="sim"?"sel":""}" data-mode="sim"><span class="mi2">⚔</span><b>シミュレーション</b><small>両チームが動いて撃ち合う</small></button>
      <button class="mcardbtn ${IS.mode==="macro"?"sel":""}" data-mode="macro"><span class="mi2">🗺</span><b>マクロ</b><small>片方のチームの立ち回りだけを見る</small></button></div>
      <label class="skipchk"><input type="checkbox" id="introNoSlides" ${LS(IKEY)?.skip?"checked":""}>次からは説明スライドを飛ばす</label>`;
  } else if (st===3){
    if (IS.mode==="sim"&&IS.len==="match") next="▶ 試合を始める";
    h=`<h1 class="q">マップを選んでください</h1>
      ${IS.mode==="sim"?`<div class="pickrow"><div class="sidepick"><span>長さ</span><span class="seg big"><button data-len="round" class="${IS.len!=="match"?"on":""}">1ラウンド</button><button data-len="match" class="${IS.len==="match"?"on":""}">1試合</button></span></div><p class="pickdesc">${LEN_NOTE[IS.len==="match"?"match":"round"]}</p></div>`:""}
      ${IS.mode==="sim"&&IS.len==="match"?`<p class="pickhint">お金の数字は出典あり（<a href="${esc(WEAPON_SRC[0].u)}" target="_blank" rel="noopener">Turbosmurfs ↗</a>）、買い方と作戦選びは組み立て</p>${(m=>m?`<button class="resume" data-resume="1">続きから<b>R${m.r.mt.n}</b><span><i class="a">${m.r.mt.sc[0]}</i> - <i class="d">${m.r.mt.sc[1]}</i></span><small>${esc(MAPS[m.M.map].name)}</small></button>`:"")(matchResumable())}`:""}
      ${IS.mode==="sim"&&IS.len!=="match"?`<div class="pickrow"><div class="sidepick"><span>選ぶ作戦</span><span class="seg big">${["atk","def","both"].map(k=>`<button data-pick="${k}" class="${IS.pick===k?"on"+(k==="both"?"":" "+k):""}">${PICK_TXT[k]}</button>`).join("")}</span></div><p class="pickdesc">${PICK_NOTE[IS.pick]||PICK_NOTE.both}</p></div>`:""}
      ${IS.mode==="macro"?`<div class="pickrow"><div class="sidepick"><span>見るチーム</span><span class="seg big"><button data-side="atk" class="${IS.side==="atk"?"on atk":""}">攻め</button><button data-side="def" class="${IS.side==="def"?"on def":""}">守り</button></span></div><p class="pickdesc">${SIDE_NOTE[IS.side==="def"?"def":"atk"]}</p></div>`:""}
      <div class="maps">${MAP_ORDER.map(k=>`<button class="mapc ${IS.map===k?"sel":""}" data-map="${k}"><img src="${MAPS[k].img}" alt=""><span>${esc(MAPS[k].name)}</span></button>`).join("")}</div>`;
  } else {
    const kind=curPlanKind(), plans=planList(kind); if(!plans.find(p=>p.id===IS[kind])) IS[kind]=plans[0].id; const cur=IS[kind];
    const title=IS.mode==="sim"?(kind==="atk"?"攻めの作戦を選んでください":"守りの作戦を選んでください"):(kind==="atk"?"攻めの作戦を選んでください":"守りの作戦を選んでください");
    const step=IS.mode==="sim"?`<span class="kicker">${IS.pick==="both"?(kind==="atk"?"1 / 2　攻め":"2 / 2　守り"):(kind==="atk"?"守りはランダム":"攻めはランダム")}</span>`:"";
    h=`${step}<h1 class="q">${title}</h1>
      ${kind==="def"&&IS.mode==="macro"?`<div class="sidepick"><span>攻めが来るのは</span><span class="seg big">${Object.keys(SITE_POS).map(s=>`<button data-scen="${s}" class="${IS.scen===s?"on":""}">${s}</button>`).join("")}</span></div>`:""}
      <div class="plans">${plans.map(p=>`<button class="pcard ${cur===p.id?"sel":""}" data-plan="${p.id}"><canvas width="420" height="420" data-th="${p.id}"></canvas>
        <div class="pc"><div class="pt"><b>${esc(shortName(p))}</b></div><div class="pd">${esc(p.desc||"")}</div>
        <div class="pm">${kind==="atk"?`<span class="tag">狙い ${p.react?"？":p.site}</span>`:""}<span class="basis ${p.basis==="出典あり"?"ok":"mix"}">${esc(p.basis==="スモークのみ出典"?"スモーク出典":(p.basis||"組み立て"))}</span></div></div></button>`).join("")}</div>`;
    nextOk=!!plans.find(p=>p.id===cur);
    next=(IS.mode==="sim"&&kind==="atk"&&IS.pick==="both")?"次へ（守りを選ぶ）":"▶ この作戦で始める";
  }
  el.innerHTML=h; el.scrollTop=0;
  $("introNext").textContent=next; $("introNext").disabled=!nextOk;
  // 動き
  el.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{IS.mode=b.dataset.mode; go(3);});
  el.querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>{IS.pick=b.dataset.pick; LS(PKEY,{pick:IS.pick,len:IS.len}); renderIntro();});
  el.querySelectorAll("[data-resume]").forEach(b=>b.onclick=()=>{ $("intro").classList.remove("open"); matchResume(); });
  el.querySelectorAll("[data-len]").forEach(b=>b.onclick=()=>{IS.len=b.dataset.len; LS(PKEY,{pick:IS.pick,len:IS.len}); renderIntro();});
  el.querySelectorAll("[data-side]").forEach(b=>b.onclick=()=>{IS.side=b.dataset.side; renderIntro();});
  el.querySelectorAll("[data-map]").forEach(b=>b.onclick=()=>{IS.map=b.dataset.map; useMap(IS.map); IS.scen=Object.keys(SITE_POS)[0]; if(introMatch()) return startMatchFromIntro(); go(firstPlanStep());});
  el.querySelectorAll("[data-scen]").forEach(b=>b.onclick=()=>{IS.scen=b.dataset.scen; renderIntro();});
  el.querySelectorAll("[data-plan]").forEach(b=>b.onclick=()=>{IS[curPlanKind()]=b.dataset.plan; el.querySelectorAll(".pcard").forEach(c=>c.classList.toggle("sel",c===b)); $("introNext").disabled=false; showPlanDetail(b.dataset.plan);});
  showPlanDetail(st>=4?IS.det:null);
  const ns=$("introNoSlides"); if(ns) ns.onchange=()=>LS(IKEY,{skip:ns.checked});
  // 作戦図（少しずつ描く）
  if (st<=1){ const prev=MAP.id; if(MAP.id!=="arcade") useMap("arcade");
    const ap=ATTACK_PLANS.find(p=>p.id==="a_asplit")||ATTACK_PLANS[0];
    if (st===-1){ planThumb($("ovSim"),ap,DEF_PLANS[0],"both",{tEnd:40}); planThumb($("ovMac"),ap,DEF_PLANS[0],"atk"); }
    else if (st===0) planThumb($("ilSim"),ap,DEF_PLANS[0],"both",{tEnd:40}); else planThumb($("ilMac"),ap,DEF_PLANS[0],"atk");
    if(prev!=="arcade") useMap(prev); }
  if (st>=4){ const kind=curPlanKind(), cvs=[...el.querySelectorAll("canvas[data-th]")], mapAt=MAP.id;
    const opp=kind==="atk"?DEF_PLANS[0]:ATTACK_PLANS.find(p=>p.id===SCEN_ATK[IS.scen])||ATTACK_PLANS[0];
    const stepDraw=()=>{ if(!$("intro").classList.contains("open")||MAP.id!==mapAt) return; const c=cvs.shift(); if(!c) return;
      const p=planById(c.dataset.th); try{ kind==="atk"?planThumb(c,p,opp,"atk"):planThumb(c,opp,p,"def",{site:IS.scen}); }catch(e){}
      setTimeout(stepDraw,0); };
    setTimeout(stepDraw,30); }
}
function firstPlanStep(){ return IS.mode==="sim"&&IS.pick==="def"?5:4; }
function go(st){ IS.step=st; IS.det=null; renderIntro(); }
// 作戦カードを選んだら、下にその作戦の全文と根拠を出す
function showPlanDetail(id){
  const box=$("pdet"), p=id&&planById(id);
  if (!p||IS.step<4){ box.classList.remove("open"); box.innerHTML=""; IS.det=null; return; }
  IS.det=id; const kind=curPlanKind();
  const b=p.basis==="スモークのみ出典"?"スモーク出典":(p.basis||"組み立て");
  box.innerHTML=`<div class="pdh"><b>${esc(shortName(p))}</b><button class="ghost icon" id="pdetX" title="閉じる">✕</button></div>
    ${shortName(p)!==p.name?`<p class="pdlong">${esc(p.name)}</p>`:""}
    <div class="pm">${kind==="atk"&&p.site?`<span class="tag">狙い ${p.react?"見て決める":p.site}</span>`:""}<span class="basis ${p.basis==="出典あり"?"ok":"mix"}">${esc(b)}</span></div>
    ${p.desc?`<p class="pdfull">${esc(p.desc)}</p>`:""}
    ${p.basisNote?`<p class="pdnote">${esc(p.basisNote)}</p>`:""}
    ${MAPD.agentNote?`<p class="pdnote">${esc(MAPD.agentNote)}</p>`:""}
    ${MAPD.lineupNote?`<p class="pdnote">${esc(MAPD.lineupNote)} ${(MAPD.lineupSrc||[]).map(x=>`<a href="${x.u}" target="_blank" rel="noopener">${esc(x.l)} ↗</a>`).join(" ")}</p>`:""}
    <p class="pdnote">${esc(MOVE_NOTE)}</p>
    <p class="pdnote">${esc(MOVE_NOTE2)}</p>
    <p class="pdnote">${esc(TRAP_NOTE)}${(TRAP_SRC[MAP.id]||[]).map(x=>` <a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.l)} ↗</a>`).join("")}</p>
    ${kind==="def"?`<p class="pdnote">${esc(KIT_NOTE)}${KIT_SRC.map(x=>` <a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.l)} ↗</a>`).join("")}</p>`:""}
    ${kind==="def"?`<p class="pdnote">${esc(retakeNote())}${RETAKE_SRC.map(x=>` <a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.l)} ↗</a>`).join("")}</p>`:""}
    ${IS.mode==="macro"?"":`<p class="pdnote">${esc(BUY_NOTE)}${[...WEAPON_SRC,...ABIL_SRC].map(x=>` <a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.t)} ↗</a>`).join("")}</p>`}
    ${IS.mode==="macro"?"":`<p class="pdnote">${esc(ULT_NOTE)}${[...ORB_SRC,...REV_SRC,...WARP_SRC].map(x=>` <a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.l.replace("VALORANT公式Wiki：",""))} ↗</a>`).join("")}</p>`}
    ${(p.src||[]).length?`<div class="pdsrc">${p.src.map(x=>x.u?`<a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.l)} ↗</a>`:`<span>${esc(x.l)}</span>`).join("")}</div>`:""}`;
  box.classList.add("open"); box.scrollTop=0;
  $("pdetX").onclick=()=>showPlanDetail(null);
  const c=$("introBody").querySelector(`.pcard[data-plan="${CSS.escape(id)}"]`); if(c) requestAnimationFrame(()=>c.scrollIntoView({block:"nearest",behavior:"smooth"}));
}
function introNext(){
  const st=IS.step;
  if (st===-1) return go(0);
  if (st===0) return go(1);
  if (st===1) return go(2);
  if (st===2) return go(3);
  if (st===3){ useMap(IS.map); if(introMatch()) return startMatchFromIntro(); return go(firstPlanStep()); }
  if (st===4&&IS.mode==="sim"&&IS.pick==="both"){ if(!IS.def||!DEF_PLANS.find(p=>p.id===IS.def)) IS.def=DEF_PLANS[0].id; return go(5); }
  startFromIntro();
}
const introMatch=()=>IS.mode==="sim"&&IS.len==="match";
function startMatchFromIntro(){ $("intro").classList.remove("open"); matchStart(IS.map); }
function introBack(){ const st=IS.step; if(st===2&&IS.first&&LS(IKEY)?.skip) return; if(st>-1) go(st===firstPlanStep()?3:st===4&&IS.mode==="sim"?3:st-1); }
function startFromIntro(){
  useMap(IS.map);
  if (IS.mode==="sim"){
    // 片方だけ選んだときは、相手の作戦をランダムに決める
    const rnd=L=>L[Math.floor(Math.random()*L.length)];
    const ap=IS.pick==="def"?rnd(ATTACK_PLANS):(ATTACK_PLANS.find(p=>p.id===IS.atk)||ATTACK_PLANS[0]), dp=IS.pick==="atk"?rnd(DEF_PLANS):(DEF_PLANS.find(p=>p.id===IS.def)||DEF_PLANS[0]);
    const nr=buildRound(ap,dp,introCtx().lu,30); if(IS.pick!=="both") nr.rand=IS.pick==="atk"?"def":"atk";
    let i=(R()&&!R().mt&&(R().map||"arcade")===IS.map)?S.ri:S.rounds.findIndex(r=>!r.mt&&(r.map||"arcade")===IS.map); // 1試合通しのラウンドは置き換えない
    if (i<0){ S.rounds.push(nr); i=S.rounds.length-1; } else S.rounds[i]=nr;
    S.ri=i; if (S.mode!=="sim") setMode("sim"); afterRoundChange();
  } else {
    S.mSide=IS.side; S.mPlan[IS.side]=IS[IS.side]; S.mScen=IS.scen;
    if (S.mode!=="macro") setMode("macro"); else { buildMacro(); renderPanels(); resize(); }
    LS(MCFG,{mode:"macro",side:S.mSide,plan:S.mPlan,scen:S.mScen,stop:$("optStepStop").checked});
  }
  $("intro").classList.remove("open"); resize();
  S.t=T0(); S.playing=true; last=performance.now(); draw();
  /* 相手（ランダム）の作戦名は、ラウンド開始のカットインに「ランダム」の印つきで出る（cutin.js） */
}
$("introNext").onclick=introNext; $("introBack").onclick=introBack; $("introSkip").onclick=()=>go(2);
$("introClose").onclick=closeIntro;
$("btnMacro").onclick=()=>openIntro(4,4);
$("mPlanBtn").onclick=()=>openIntro(4,4);
$("btnPlanDetail").onclick=openMacro;
$("btnIntro").onclick=()=>openIntro(-1);
