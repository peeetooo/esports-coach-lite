// ===== マクロモード：片方のチームの「配置」と「やること」だけを時間順に流す =====
const HAVEN_CALLOUTS=[["ディフェンス側スポーン",410,110],["アタック側スポーン",330,610],["Aサイト",590,262],["Aタワー",592,205],["Aリンク",450,258],["A下水道",428,328],
  ["Aロング",580,393],["Aロビー",445,428],["Aガーデン",420,512],["Bサイト",350,278],["Bバック",348,198],["Cサイト",112,260],["Cリンク",250,225],["Cウィンドウ",258,282],
  ["Cガレージ",262,345],["C小部屋",115,410],["Cロング",130,470],["Cロビー",210,528],["中央コートヤード",348,390],["中央ドア",255,425],["中央ウィンドウ",345,465],["Aヘル（タワー下）",600,238],["ガレージ連絡口",205,315],["中央（B手前）",332,332]];
let CALLOUTS=HAVEN_CALLOUTS;
function callout(x,y){ let b=CALLOUTS[0],bd=1e9; for(const c of CALLOUTS){const d=Math.hypot(c[1]-x,c[2]-y); if(d<bd){bd=d;b=c;}} return b[0]; }
const HAVEN_SCEN={A:"a_asplit",B:"a_brush",C:"a_csplit"}; let SCEN_ATK=HAVEN_SCEN; // 守り側で「攻めがここに来た場合」に使う攻めプラン（いずれも出典あり）
const MCFG="valo-sim-pro-mode";
const SIDE_JA={atk:"攻め",def:"守り"};
const planById=id=>ATTACK_PLANS.find(p=>p.id===id)||DEF_PLANS.find(p=>p.id===id);

function buildMacro(){
  const side=S.mSide, lu=lineupCarry(S.rounds[S.ri]?lineupOf(S.rounds[S.ri]):null,MAP.id);
  const plans=side==="atk"?ATTACK_PLANS:DEF_PLANS;
  if (!plans.some(p=>p.id===S.mPlan[side])) S.mPlan[side]=plans[0].id;
  if (!SITE_POS[S.mScen]) S.mScen=Object.keys(SITE_POS)[0];
  const ap=side==="atk"?planById(S.mPlan.atk):planById(SCEN_ATK[S.mScen]);
  const dp=side==="def"?planById(S.mPlan.def):DEF_PLANS[0];
  const r=buildRound(ap,dp,lu,30); r.auto=false;
  const E=ap.exec+3, P=ap.plant.t, site=ap.site;
  r.players=r.players.filter(p=>p.team===side);
  r.utils=r.utils.filter(u=>u.team===side);
  if (side==="atk"){
    r.notes=ap.notes.map(([t,text])=>({t,text}));
  } else {
    r.notes=[{t:-30,text:`初期配置につく：${dp.desc}`}];
    if (ap.fake) r.notes.push({t:ap.fake.t,text:`想定：攻めが${ap.fake.site}で音を出す（フェイクの可能性）`});
    r.notes.push({t:ap.exec,text:`想定：攻めが${site}に本格的に入ってくる`},{t:E,text:"確かな根拠（複数人の侵入・スキル）を見てからローテ開始"},
      {t:P,text:`想定：${site}にボム設置。すぐ飛び込まず集合`},{t:P+8,text:"3人以上そろえてから同時にリテイク"},{t:P+26,text:"残り時間が少ない。解除に向かう"});
    r.phases=[{t:-30,name:"準備：初期配置とセットアップ"},{t:0,name:"序盤：持ち場で情報を取る"},{t:ap.exec,name:"中盤：攻めが来る→ローテ"},{t:P,name:"終盤：設置後のリテイク"}];
  }
  r._ap=ap; r._dp=dp; r._side=side;
  S.mrd=r; S.ver++;
  r._steps=makeSteps(r);
  LS(MCFG,{mode:S.mode,side:S.mSide,plan:S.mPlan,scen:S.mScen,stop:$("optStepStop").checked});
}

function makeSteps(r){
  const side=r._side, ap=r._ap, E=ap.exec+3, P=ap.plant.t, RT=Math.max(P+8,E+6), out=[];
  for (const p of r.players){
    let prevC=null, prevK=p.keys[0];
    p.keys.forEach((k,i)=>{
      if (i===0) return;
      if (k._sa===1) return; // 途中の角で止まるだけの動きは「やること」に出さない（文字を増やさない）
      const c=callout(k.x,k.y); let txt=null;
      if (side==="def"&&i===1) txt=`${c}で構える`;
      else if (side==="def"&&i===p.keys.length-1&&k.t>=P+20) txt=`解除へ`;
      else if (side==="def"&&ap.fake&&k.t===ap.fake.t+3) txt=`${c}寄りへ`;
      else if (side==="def"&&ap.fake&&k.t===ap.fake.t+12) txt=`持ち場へ戻る`;
      else if (side==="def"&&(k.t===E||k.t===E+2)) txt=`ローテ → ${c}`;
      else if (side==="def"&&k.t===RT) txt=`リテイク → ${c}`;
      else if (side==="atk"&&k.t>=P) txt=`設置後 ${c}`;
      else if (c===prevC&&Math.hypot(k.x-prevK.x,k.y-prevK.y)<45) txt=null;
      else txt=`→ ${c}`;
      if (txt&&LINKS.length){ const lk=pathBetween(prevK,k).find(q=>q.lk); if(lk) txt+=lk.lk.k==="zip"?"（ジップライン）":lk.lk.k==="door"?"（扉）":lk.lk.k==="win"?"（窓）":"（テレポーター）"; }
      prevC=c; prevK=k;
      if (txt) out.push({t:k.t,pid:p.id,ag:p.ag,txt,plain:`${p.name} ${txt}`});
    });
  }
  for (const u of r.utils){
    const p=r.players.find(x=>x.id===u.owner); if(!p) continue;
    const c=callout(u.x2!=null?u.x2:u.x,u.x2!=null?u.y2:u.y);
    out.push({t:u.t,pid:p.id,ag:p.ag,txt:`${u.n} → ${c}${u.pp?"（解除されたら）":""}`,plain:`${p.name}：${u.n}`,util:true});
  }
  if (r.plant) out.push({t:P,spike:true,txt:side==="atk"?"ボム設置":"敵がボム設置（想定）",plain:"ボム設置"});
  out.sort((a,b)=>a.t-b.t||(b.spike?1:0)-(a.spike?1:0));
  return out;
}

function restPoly(poly,d){
  let acc=0; for(let i=1;i<poly.length;i++){ const a=poly[i-1],b=poly[i],L=Math.hypot(b.x-a.x,b.y-a.y);
    if (acc+L>=d){ const f=L?(d-acc)/L:0; return [{x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f},...poly.slice(i)]; } acc+=L; }
  return [poly[poly.length-1]];
}
const curSeg=(segs,t)=>segs.find((sg,i)=>sg.t0<=t&&t<sg.arrive&&!(segs[i+1]&&segs[i+1].t0<=t));
function drawMacroRoutes(px){
  const r=R(), t=S.t, spd=r.speed||30, labels=new Map();
  for (const p of r.players){
    if (S.sel&&S.sel!==p.id) continue;
    const segs=sim(p,r), col=TEAMC[p.team], cur=curSeg(segs,t);
    if (!cur) continue;
    const rest=restPoly(cur.poly,(t-cur.t0)*spd), end=cur.poly[cur.poly.length-1];
    ctx.strokeStyle=hexA(col,.9); ctx.lineWidth=2.2*px; ctx.setLineDash([7*px,5*px]); strokePoly(rest); ctx.setLineDash([]);
    ctx.fillStyle=col; ctx.beginPath(); ctx.arc(end.x,end.y,4,0,7); ctx.fill();
    labels.set(callout(end.x,end.y),end);
  }
  ctx.font=`700 ${Math.max(10,12*px)}px system-ui`; ctx.textAlign="center"; ctx.textBaseline="bottom";
  for (const [c,e] of labels){ ctx.lineWidth=3*px; ctx.strokeStyle="rgba(0,0,0,.85)"; ctx.strokeText(c,e.x,e.y-7); ctx.fillStyle="#fff"; ctx.fillText(c,e.x,e.y-7); }
}

// アクションが起きている所へ寄るカメラ
function camTarget(){
  const r=R(), t=S.t, pts=[];
  for (const p of r.players){ if(S.sel&&S.sel!==p.id) continue; const segs=sim(p,r), cur=curSeg(segs,t);
    if (cur){ pts.push(posRaw(p,t,r)); pts.push(cur.poly[cur.poly.length-1]); } }
  for (const u of r.utils){ if((!S.sel||u.owner===S.sel)&&u.t<=t&&t-u.t<3){ pts.push({x:u.x,y:u.y}); if(u.x2!=null) pts.push({x:u.x2,y:u.y2}); } }
  if (r.plant&&t>=r.plant.t&&t-r.plant.t<3) pts.push(r.plant);
  for (const p of r.players) if(!S.sel||S.sel===p.id) pts.push(posRaw(p,t,r)); // 味方が画面外に出ないよう全員を入れる
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const q of pts){x0=Math.min(x0,q.x);y0=Math.min(y0,q.y);x1=Math.max(x1,q.x);y1=Math.max(y1,q.y);}
  const pad=55, w=Math.max(380,x1-x0+pad*2), h=Math.max(380,y1-y0+pad*2);
  return {x:(x0+x1)/2,y:(y0+y1)/2,span:Math.max(w*cam.h/cam.w,h)}; // span は画面の縦方向の長さ（地図単位）
}

function nowOf(p,r){
  const t=S.t, cur=curSeg(sim(p,r),t);
  if (cur){ const e=cur.poly[cur.poly.length-1], lk=cur.poly.find(q=>q.lk); return `→ ${callout(e.x,e.y)}${lk?(lk.lk.k==="zip"?"（ジップライン）":lk.lk.k==="door"?"（扉）":lk.lk.k==="win"?"（窓）":"（テレポーター）"):""}`; }
  const q=posRaw(p,t,r); return `${callout(q.x,q.y)}`;
}

function renderMacro(){
  const r=S.mrd; if(!r) return;
  $("mapSel").value=MAP.id;
  const side=S.mSide, ap=r._ap, dp=r._dp, plan=side==="atk"?ap:dp;
  $("mSideAtk").classList.toggle("on",side==="atk"); $("mSideDef").classList.toggle("on",side==="def");
  $("mScenWrap").style.display=side==="def"?"":"none"; $("mScen").innerHTML=Object.keys(SITE_POS).map(k=>`<option value="${k}">${k}に来た場合</option>`).join(""); $("mScen").value=S.mScen;
  const sel=$("mPlan"), plans=side==="atk"?ATTACK_PLANS:DEF_PLANS;
  sel.innerHTML=plans.map(p=>`<option value="${p.id}">${p.basis==="出典あり"?"":p.basis==="スモークのみ出典"?"［スモーク出典］":"［組み立て］"}${esc(p.name)}</option>`).join(""); sel.value=S.mPlan[side]; $("mPlanBtn").textContent=shortName(plan);
  $("mLeft").innerHTML=`<div class="mcard"><b>${esc(plan.name)}</b> ${srcHtml(plan)}<details class="src"><summary>説明</summary>${esc(plan.desc)}${side==="def"?`<br>想定する攻め：${esc(ap.name)}`:""}</details></div>
    <div>${r.players.map(p=>`<div class="job${S.sel===p.id?" sel":""}" data-id="${p.id}">${faceHtml(p.ag,"face",`border-color:${TEAMC[p.team]}`)}<div><div class="jn">${esc(p.name)}</div><div class="jnow" data-now="${p.id}"></div></div></div>`).join("")}</div>
    <div class="muted" style="margin-top:8px;font-size:12px">選手をクリックでその人だけ表示</div>`;
  $("mLeft").querySelectorAll(".job").forEach(d=>d.onclick=()=>{S.sel=S.sel===d.dataset.id?null:d.dataset.id; cam.snap=true; renderMacro(); draw();});
  const steps=r._steps.filter(st=>!S.sel||st.spike||st.pid===S.sel);
  $("mSteps").innerHTML=steps.map((st,i)=>`<div class="step${st.spike?" team":""}" data-t="${st.t}" data-k="${i}">${st.spike?`<span style="text-align:center">💣</span>`:faceHtml(st.ag,"face")}<span class="t">${fmtE(st.t)}</span><span class="tx">${esc(st.txt)}</span></div>`).join("");
  $("mSteps").querySelectorAll(".step").forEach(d=>d.onclick=()=>{S.t=+d.dataset.t; S.playing=false; draw();});
  macroHud();
}
function macroHud(){
  const r=S.mrd; if(!r) return; const t=S.t;
  $("elapsed").textContent="";
  const els=[...document.querySelectorAll("#mSteps .step")];
  let fi=els.findIndex(d=>+d.dataset.t>t+1e-6); if(fi<0) fi=els.length;
  els.forEach((d,i)=>{ const st=+d.dataset.t, done=st<=t+1e-6, isNow=done&&t-st<2.5;
    d.style.display=(i>=fi-3&&i<fi+5)?"":"none"; d.classList.toggle("now",isNow); d.classList.toggle("past",done&&!isNow); });
  for (const p of r.players){ const e=document.querySelector(`[data-now="${p.id}"]`); if(e) e.textContent=nowOf(p,r); }
}

function setMode(m){
  S.mode=m; S.playing=false; S.sel=null; S.tool="move"; S.selUtil=-1;
  document.body.classList.toggle("macro",m==="macro");
  $("modeSim").classList.toggle("on",m==="sim"); $("modeMacro").classList.toggle("on",m==="macro");
  cv.style.cursor="default";
  if (m==="macro") buildMacro(); else LS(MCFG,{mode:m,side:S.mSide,plan:S.mPlan,scen:S.mScen,stop:$("optStepStop").checked});
  S.t=T0(); renderPanels(); resize();
}
function initMacroUI(){
  const c=LS(MCFG);
  if (c){ S.mSide=c.side||"atk"; Object.assign(S.mPlan,c.plan||{}); S.mScen=c.scen||"A"; $("optStepStop").checked=!!c.stop; }
  const rebuild=()=>{ S.playing=false; S.sel=null; buildMacro(); S.t=T0(); renderPanels(); draw(); };
  $("modeSim").onclick=()=>{ if(S.mode!=="sim") setMode("sim"); };
  $("modeMacro").onclick=()=>{ if(S.mode!=="macro") setMode("macro"); };
  $("mSideAtk").onclick=()=>{ S.mSide="atk"; rebuild(); };
  $("mSideDef").onclick=()=>{ S.mSide="def"; rebuild(); };
  $("mPlan").onchange=e=>{ S.mPlan[S.mSide]=e.target.value; rebuild(); };
  $("mScen").onchange=e=>{ S.mScen=e.target.value; rebuild(); };
  $("optZoom").onchange=()=>{cam.snap=true;draw();};
  $("optStepStop").onchange=()=>LS(MCFG,{mode:S.mode,side:S.mSide,plan:S.mPlan,scen:S.mScen,stop:$("optStepStop").checked});
  if (c&&c.mode==="macro") setMode("macro");
}
