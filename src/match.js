// ===== 1試合通し：13ラウンド先取・12ラウンドで攻守交代・お金とウルトの持ち越し・前のラウンドを見た作戦選び =====
// チームX＝最初に攻める側、チームY＝最初に守る側。選手は「チーム＋キャラ」で覚える（攻守が入れ替わると a0〜/d0〜 の番号が変わるため）
// お金の数字（開始800・勝ち3000・負け1900/2400/2900・キル200・設置300・上限9000・延長5000・負けて生き残ると1000）は weapons.js と同じ出典。買い方の判断と作戦の選び方は組み立て
const MT_AB={full:600,force:350,eco:150,pistol:0};
function mtRng(M){ const a=M.rs=(M.rs+0x6D2B79F5)|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }
function mtSide(n){ return n<=12?"X":n<=24?"Y":(n%2?"X":"Y"); }
function mtNew(mapId,lu,seed){ const f=(a,v)=>Object.fromEntries(a.map(k=>[k,v]));
  return {id:"m"+Date.now().toString(36)+Math.floor(Math.random()*1e4),map:mapId,X:lu.atk.slice(),Y:lu.def.slice(),n:0,sc:{X:0,Y:0},cr:{X:f(lu.atk,800),Y:f(lu.def,800)},ult:{X:f(lu.atk,0),Y:f(lu.def,0)},carry:{X:{},Y:{}},ls:{X:0,Y:0},hist:[],over:null,rs:(seed??Math.floor(Math.random()*2147483647))|0}; }
// 買い方：揃うならフルバイ。次で揃うなら我慢（エコ）、相手が買えない時・前半/後半の最後・我慢しても揃わない時はフォース
function mtBuyType(M,T,n){ if(n===1||n===13) return "pistol"; if(n>24) return "full";
  const O=T==="X"?"Y":"X", sum=t=>M[t].reduce((a,k)=>a+M.cr[t][k]+(M.carry[t][k]&&WEAPONS[M.carry[t][k].w]&&WEAPONS[M.carry[t][k].w].cost>=2000?WEAPONS[M.carry[t][k].w].cost:0),0), s=sum(T), so=sum(O);
  if (s>=5*3900) return "full";
  const wonLast=M.hist.length&&M.hist[M.hist.length-1].win===T; if (wonLast) return "force"; // 前のラウンドを取った側は、揃わなくても買えるだけ買って押し切る（ピストルを取った次のラウンドなど）
  const last=n===12||n===24||M.sc[O]>=12, lb=[1900,2400,2900][Math.min(2,M.ls[T])]; // 前半/後半の最後と、相手がマッチポイントの時は我慢しない
  if (!last&&so>=5*2200&&s-5*300+5*lb>=5*3900) return "eco";
  return s>=5*2000?"force":"eco"; }
// お金が足りない時に1段ずつ安い武器へ（組み立て）
const MT_DOWN={operator:"vandal",odin:"vandal",vandal:"bulldog",phantom:"bulldog",guardian:"bulldog",outlaw:"marshal",bulldog:"spectre",judge:"spectre",ares:"spectre",spectre:"stinger",stinger:"sheriff",marshal:"sheriff",bucky:"sheriff",sheriff:"ghost",bandit:"ghost",ghost:"classic",frenzy:"classic",shorty:"classic"};
function mtApplyBuy(M,T,r,team,type){ const ps=r.players.filter(p=>p.team===team), base={eco:r.eco,players:r.players,plan:r.plan,name:r.name}, L={}, kept=new Set(); let short=0;
  for(const p of ps){ const l={...loadoutOf(p,base)}, cv=M.carry[T][p.ag]; let wc=WEAPONS[l.w].cost;
    if (cv&&WEAPONS[cv.w]&&WEAPONS[cv.w].cost>=wc){ l.w=cv.w; wc=0; kept.add(p.id); } // 生き残って持ち越した武器のほうが良ければそのまま使う
    const cost=type==="pistol"?Math.min(800,wc+ARMOR[l.ar].cost+200):wc+ARMOR[l.ar].cost+MT_AB[type], c=M.cr[T][p.ag], pay=Math.min(c,cost);
    M.cr[T][p.ag]=c-pay; short+=cost-pay; L[p.id]=l; }
  // 足りない分は余っている味方が出す。それでも足りなければ、ヘビーアーマーをライトに → 高い武器から1段ずつ安く → アーマーなし、の順で払える所まで下げる
  for(const p of ps.slice().sort((a,b)=>M.cr[T][b.ag]-M.cr[T][a.ag])){ if(short<=0) break; const g=Math.min(short,M.cr[T][p.ag]); M.cr[T][p.ag]-=g; short-=g; }
  for(let guard=0;short>0&&guard<80;guard++){
    const h=ps.find(p=>L[p.id].ar==="heavy"); if(h){ L[h.id].ar="light"; short-=ARMOR.heavy.cost-ARMOR.light.cost; continue; }
    let b=null; for(const p of ps){ if(kept.has(p.id)||!MT_DOWN[L[p.id].w]) continue; if(!b||WEAPONS[L[p.id].w].cost>WEAPONS[L[b.id].w].cost) b=p; }
    if (b){ const w=L[b.id].w, d=MT_DOWN[w]; short-=WEAPONS[w].cost-WEAPONS[d].cost; L[b.id].w=d; continue; }
    const a=ps.find(p=>L[p.id].ar!=="none"); if(a){ short-=ARMOR[L[a.id].ar].cost; L[a.id].ar="none"; continue; }
    break; }
  if (short<0) M.cr[T][ps[0].ag]+=-short; // 下げすぎた分は戻す
  Object.assign(r.load,L); }
// 作戦選び：前のラウンドまでの相手の傾向と結果、買い方を見て重みをつけ、その中からランダムに選ぶ
function mtPick(M,aT,dT,eA,eD){
  const H=M.hist.filter(h=>h.atk===aT), last=H[H.length-1], last2=H[H.length-2], sites=Object.keys(SITE_POS);
  const defN=(dp,s)=>dp.slots.filter(sl=>sl.area===s).length, isRush=ap=>!!(ap.rush||/rush/.test(ap.id)||ap.exec<=10);
  const W=(list,fn)=>{ const ws=list.map(p=>{ let w=1,why=null,top=1.2; const mul=(k,t)=>{ w*=k; if(t&&k>top){top=k;why=t;} }; fn(p,mul); return {p,w,why}; });
    let x=mtRng(M)*ws.reduce((a,e)=>a+e.w,0); for(const e of ws){ x-=e.w; if(x<=0) return e; } return ws[ws.length-1]; };
  const recD=H.slice(-3).map(h=>DEF_PLANS.find(d=>d.id===h.dp)).filter(Boolean), avgD=s=>recD.reduce((a,d)=>a+defN(d,s),0)/Math.max(1,recD.length);
  const A=W(ATTACK_PLANS,(ap,mul)=>{
    if ((eA==="pistol"||eA==="eco")&&isRush(ap)) mul(2.2,"速く入る");
    if (!H.length) return;
    if (recD.length&&sites.includes(ap.site)){ const mn=Math.min(...sites.map(avgD)), mx=Math.max(...sites.map(avgD)), me=avgD(ap.site);
      if (mx-mn>=0.6){ if(me<=mn+0.01) mul(1.9,`守りの薄い${ap.site}へ`); else if(me>=mx-0.01) mul(0.55); } }
    if (last2&&last.site===last2.site&&ap.fake&&ap.fake.site===last.site) mul(1.8,`${last.site}を見せて${ap.site}へ`);
    if (ap.id===last.ap) mul(last.win===aT?(last2&&last2.ap===ap.id?0.5:1.5):0.4,last.win===aT?"勝った形をもう一度":null);
    else if (last.win!==aT&&ap.site===last.site&&!ap.fake) mul(0.6); });
  const avgAll=s=>DEF_PLANS.reduce((a,d)=>a+defN(d,s),0)/DEF_PLANS.length;
  const D=W(DEF_PLANS,(dp,mul)=>{ const mxN=Math.max(...sites.map(s=>defN(dp,s)));
    if (eD!=="full"&&mxN>=3) mul(1.6,"固まって守る");
    if (!H.length) return;
    if (last2&&last.site===last2.site&&sites.includes(last.site)){ const s=last.site, d=defN(dp,s)-avgAll(s); if(d>0.4) mul(1.9,`${s}を厚く守る`); else if(d<-0.4) mul(0.6); }
    else if (last.win===aT&&sites.includes(last.site)&&defN(dp,last.site)-avgAll(last.site)>0.4) mul(1.35,`${last.site}を厚く守る`);
    if (last.fake&&mxN<=2) mul(1.3,"均等に守る");
    if (dp.id===last.dp) mul(last.win===dT?(last2&&last2.dp===dp.id?0.6:1.5):0.45,last.win===dT?"止めた形を続ける":null); });
  return {ap:A.p,dp:D.p,read:[A.why,D.why]}; }
function mtBuild(M){ const n=M.n+1, aT=mtSide(n), dT=aT==="X"?"Y":"X"; if(MAP.id!==M.map) useMap(M.map);
  const eA=mtBuyType(M,aT,n), eD=mtBuyType(M,dT,n), pk=mtPick(M,aT,dT,eA,eD);
  const r=buildRound(pk.ap,pk.dp,{atk:M[aT],def:M[dT]},30,`${pk.ap.name} × ${pk.dp.name}`);
  r.seed=1+Math.floor(mtRng(M)*9999); r.eco={atk:eA,def:eD}; r.load={}; mtApplyBuy(M,aT,r,"atk",eA); mtApplyBuy(M,dT,r,"def",eD);
  r.ult0={}; for(const p of r.players) r.ult0[p.id]=M.ult[p.team==="atk"?aT:dT][p.ag]||0;
  // 守りの寄り方も前のラウンドを見て変える：フェイクで取られた次は長く様子を見る（×1.6）、同じサイトにまっすぐ来るのが続いたら早く寄る（×0.7）
  const Hh=M.hist.filter(h=>h.atk===aT), l1=Hh[Hh.length-1], l2=Hh[Hh.length-2]; let rotW=1;
  if (l1&&l1.fake&&l1.win===aT) rotW=1.6; else if (l1&&l2&&l1.site===l2.site&&!l1.fake&&!l2.fake) rotW=0.7;
  if (rotW!==1&&!pk.read[1]) pk.read[1]=rotW>1?"フェイクを警戒して寄りを遅く":"寄りを早く";
  // 気分の波：直前まで3連勝以上のチームは +1、3連敗以上のチームは -1（brain.js が当たりの良さ・深追い・先走りに少しだけ反映する）。攻守交代をまたいで数える
  const run=T=>{ let w=0,l=0; for(let i=M.hist.length-1;i>=0;i--){ if(M.hist[i].win===T){ if(l) break; w++; } else { if(w) break; l++; } } return {w,l}; }, ra=run(aT), rd=run(dT), md=o=>o.w>=3?1:o.l>=3?-1:0;
  r.mt={id:M.id,n,atk:aT,sc:[M.sc[aT],M.sc[dT]],read:pk.read,rotW,mood:{atk:md(ra),def:md(rd)},run:{atk:ra.w>=3?ra.w:ra.l>=3?-ra.l:0,def:rd.w>=3?rd.w:rd.l>=3?-rd.l:0}}; return r; }
function mtSettle(M,r,c){ if(r.mt.done) return; r.mt.done=1;
  const aT=r.mt.atk, dT=aT==="X"?"Y":"X", win=c.result&&c.result.win==="atk"?"atk":"def", wT=win==="atk"?aT:dT, lT=wT==="X"?"Y":"X", n=r.mt.n;
  M.sc[wT]++; M.n=n; const lb=[1900,2400,2900][Math.min(2,M.ls[lT])]; M.ls[lT]++; M.ls[wT]=0;
  for(const p of r.players){ const T=p.team==="atk"?aT:dT, alive=c.deaths[p.id]==null, k=c.kills.filter(x=>x.killer===p.id).length;
    M.cr[T][p.ag]=Math.min(9000,M.cr[T][p.ag]+(T===wT?3000:alive?1000:lb)+k*200+(p.team==="atk"&&c.plant?300:0));
    M.ult[T][p.ag]=c.ultEnd&&c.ultEnd[p.id]!=null?c.ultEnd[p.id]:0;
    if (alive){ const l=loadoutOf(p,r); M.carry[T][p.ag]={w:l.w,ar:l.ar}; } else delete M.carry[T][p.ag]; }
  const ap=ATTACK_PLANS.find(p=>p.id===r.plan.atk)||{}, q=c.plant||null; let site=c.react&&c.react.site||ap.site;
  if (q){ let bd=1e9; for(const s in SITE_POS){ const d=Math.hypot(SITE_POS[s].x-q.x,SITE_POS[s].y-q.y); if(d<bd){bd=d;site=s;} } }
  M.hist.push({n,atk:aT,ap:r.plan.atk,dp:r.plan.def,site,fake:!!ap.fake,win:wT,why:c.result?c.result.why:"時間切れ",eco:{...r.eco}});
  r.mt.res={win,why:c.result?c.result.why:"時間切れ",sc:[M.sc[aT],M.sc[dT]]};
  // 攻守交代（12ラウンド後）と延長：お金・持ち越し武器・連敗数を戻す。ウルトのポイントは持ち越す
  if (n===12||n>=24){ const v=n===12?800:5000; for(const T of ["X","Y"]){ for(const k of M[T]) M.cr[T][k]=v; M.carry[T]={}; M.ls[T]=0; } }
  const a=M.sc.X, b=M.sc.Y;
  if (n<=24){ if(a>=13||b>=13) M.over={win:a>b?"X":"Y"}; }
  else { const ot=n-24; if(ot%2===0&&a!==b) M.over={win:a>b?"X":"Y"}; else if(ot>=30) M.over={win:a>=b?"X":"Y"}; } }

// ---- 画面 ----
function matchStart(mapId){ const M0=S.match, cur=S.rounds[S.ri];
  const lu=M0&&M0.map===mapId?{atk:M0.X,def:M0.Y}:lineupCarry(cur&&!cur.mt?lineupOf(cur):null,mapId);
  useMap(mapId); S.rounds=S.rounds.filter(r=>!r.mt); // 前の試合のラウンドは片づける
  const M=S.match=mtNew(mapId,lu), r=mtBuild(M); S.rounds.push(r); S.ri=S.rounds.length-1; if(S.mode!=="sim") setMode("sim");
  mtHide(); afterRoundChange(); resize(); S.t=T0(); S.playing=true; last=performance.now(); draw(); }
// 途中の試合（まだ決着していない）があれば、その最新のラウンド
function matchResumable(){ const M=S.match; if(!M||M.over) return null; let r=null; for(const x of S.rounds) if(x.mt&&x.mt.id===M.id&&(!r||x.mt.n>r.mt.n)) r=x; return r&&(r.mt.n===M.n+1||r.mt.n===M.n)?{M,r}:null; }
function matchResume(){ const m=matchResumable(); if(!m) return; S.ri=S.rounds.indexOf(m.r); if(S.mode!=="sim") setMode("sim"); mtHide(); afterRoundChange(); resize(); S.t=T0(); S.playing=true; last=performance.now(); draw(); }
function matchChip(r){ if(!r||!r.mt||S.mode==="macro") return ""; const sc=r.mt.res&&S.t>=totalDur(r)-3.01?r.mt.res.sc:r.mt.sc; // 決着がついた後は、このラウンドを足したスコア
  return `<i class="ms">R${r.mt.n}<b class="a">${sc[0]}</b><u>-</u><b class="d">${sc[1]}</b></i>`; }
// 再生が最後まで来た時：結果を集計し、スコアと次のラウンドの買い方・読みを出して、次のラウンドへ進む
function matchOnEnd(){ const M=S.match, r=R(); if(!M||!r||!r.mt||r.mt.id!==M.id||S.mode==="macro"||S.rounds[S.ri]!==r) return;
  if (!r.mt.done){ if(r.mt.n!==M.n+1) return; mtSettle(M,r,combat()); }
  if (r.mt.n!==M.n) return; // 途中のラウンドを見直しているだけ
  let nx=S.rounds.find(x=>x.mt&&x.mt.id===M.id&&x.mt.n===M.n+1);
  if (!nx&&!M.over){ nx=mtBuild(M); S.rounds.push(nx); }
  persist(); mtCard(M,r,nx); }
function mtHide(){ const e=$("mcard"); if(e){ e.classList.remove("open"); clearTimeout(mtHide.h); } }
function mtGo(nx){ mtHide(); const i=S.rounds.indexOf(nx); if(i<0) return; S.ri=i; afterRoundChange(); S.t=Math.max(T0(),-6); S.playing=true; last=performance.now(); draw(); }
function mtCard(M,r,nx){
  let e=$("mcard"); if(!e){ e=document.createElement("div"); e.id="mcard"; (document.querySelector("main")||document.body).appendChild(e); }
  const res=r.mt.res, swap=nx&&nx.mt.atk!==r.mt.atk, rd=nx&&nx.mt.read||[];
  const rn=nx&&nx.mt.run||{}, runTx=v=>!v||!HUM.mood?"":`<em class="${v>0?"up":"dn"}">${Math.abs(v)}${v>0?"連勝":"連敗"}</em>`;
  const line=(cls,type,why,v)=>`<div class="${cls}"><i></i><span>${BUY_JA[type]}</span>${runTx(v)}${why?`<small>${esc(why)}</small>`:""}</div>`;
  // 勝敗と理由は上の結果の帯に出ているので、ここはスコアと次のラウンドの買い方・読みだけ
  e.innerHTML=`<div class="mk">${M.over?"試合終了":"R"+r.mt.n}</div><div class="msc"><b class="a">${res.sc[0]}</b><u>–</u><b class="d">${res.sc[1]}</b></div>
    ${M.over?`<button id="mAgain">もう1試合</button>`:`${swap&&r.mt.n===12?`<div class="msw">攻守交代</div>`:r.mt.n>=24?`<div class="msw">延長</div>`:""}<div class="mn"><div class="mh">R${nx.mt.n}</div>${line("a",nx.eco.atk,rd[0],rn.atk)}${line("d",nx.eco.def,rd[1],rn.def)}</div>`}`;
  e.classList.add("open"); clearTimeout(mtHide.h);
  if (M.over){ $("mAgain").onclick=ev=>{ ev.stopPropagation(); matchStart(M.map); }; e.onclick=()=>mtHide(); }
  else { e.onclick=()=>mtGo(nx); mtHide.h=setTimeout(()=>{ if(e.classList.contains("open")&&S.rounds[S.ri]===r) mtGo(nx); },3200); } }
const MT_CSS=`#mcard{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:4;display:none;min-width:210px;width:max-content;max-width:86%;padding:14px 20px 12px;border-radius:14px;background:#0b0d11ee;border:1px solid var(--line);text-align:center;cursor:pointer;box-shadow:0 10px 40px #000a}
#mcard.open{display:block}#mcard .mk{font-size:11px;color:var(--muted);font-weight:700;letter-spacing:.08em}
#mcard .msc{font-size:40px;font-weight:800;line-height:1.15;font-variant-numeric:tabular-nums;display:flex;gap:12px;justify-content:center;align-items:baseline}#mcard .msc u{text-decoration:none;color:var(--faint);font-size:26px}
#mcard .a{color:var(--atk)}#mcard .d{color:var(--def)}#mcard .mw{font-size:13px;font-weight:700}#mcard .mw small{display:block;color:var(--muted);font-weight:500;font-size:11px;margin-top:1px}
#mcard .msw{margin-top:8px;font-size:12px;font-weight:700;color:var(--acc)}
#mcard .mn{margin-top:10px;padding-top:9px;border-top:1px solid var(--line);display:grid;gap:4px;text-align:left;font-size:12px;font-weight:600}
#mcard .mn .mh{color:var(--muted);font-size:11px;font-weight:700;letter-spacing:.08em;justify-content:center}
#mcard .mn span{flex:none;white-space:nowrap}
#mcard .mn div{display:flex;align-items:baseline;gap:6px;color:var(--text)}#mcard .mn i{width:7px;height:7px;border-radius:50%;flex:none;background:currentColor;transform:translateY(-1px)}#mcard .mn .a i{color:var(--atk)}#mcard .mn .d i{color:var(--def)}
#mcard .mn small{color:var(--muted);font-weight:500;font-size:11px}#mcard .mn em{font-style:normal;font-size:10px;font-weight:700;padding:0 5px;border-radius:999px;white-space:nowrap;flex:none}#mcard .mn em.up{color:#f5c542;border:1px solid #f5c54266}#mcard .mn em.dn{color:var(--muted);border:1px solid var(--line)}#mcard button{margin-top:10px;padding:6px 14px;border-radius:999px;background:var(--acc);color:#111;font-weight:700;border:none}
#elapsed .ms{font-style:normal;display:inline-flex;gap:4px;align-items:baseline;margin-left:4px;padding-left:10px;border-left:1px solid #fff3;color:var(--muted);font-size:.85em}#elapsed .ms b{font-size:1.18em}#elapsed .ms u{text-decoration:none;color:var(--faint)}`;
{ const st=document.createElement("style"); st.textContent=MT_CSS; document.head.appendChild(st); }
// 検査用 ?mta=マップ[&mtseed=数][&mtn=試合数]：1試合を最後まで自動で回し、ラウンドごとの作戦・買い方・結果・検査フラグを出す
function mtAuto(mapId,seed,games){ const out=[]; const keep=S.rounds, ri=S.ri, km=S.match;
  for(let g=0;g<(games||1);g++){ useMap(mapId); const M=S.match=mtNew(mapId,lineupFor(mapId),(seed||1)+g*7919), log=[], flags={};
    while(!M.over&&M.n<40){ const r=mtBuild(M); S.rounds=[r]; S.ri=0; S.ver++; const c=combat(), F=auditRound(r,c);
      for(const f of F){ flags[f.k]=(flags[f.k]||0)+1; }
      const crA=M[r.mt.atk].map(k=>M.cr[r.mt.atk][k]), dT=r.mt.atk==="X"?"Y":"X", crD=M[dT].map(k=>M.cr[dT][k]);
      const ult=r.utils.filter(u=>u.ab==="X"&&u._paid).length, u0=Object.values(r.ult0).reduce((a,b)=>a+b,0);
      mtSettle(M,r,c);
      log.push(`R${r.mt.n} ${r.mt.atk} ${r.plan.atk}(${r.eco.atk}) vs ${r.plan.def}(${r.eco.def}) → ${r.mt.res.win}/${r.mt.res.why} ${M.sc.X}-${M.sc.Y} | 残金A${Math.round(crA.reduce((a,b)=>a+b,0)/5)} D${Math.round(crD.reduce((a,b)=>a+b,0)/5)} | ult開始${u0} 使用${ult} | ${F.map(f=>f.k).join(",")} | ${(r.mt.read||[]).map(x=>x||"-").join(" / ")} | ${r.players.map(p=>r.load[p.id].w.slice(0,4)).join(",")}`); }
    out.push({sc:M.sc,over:M.over,n:M.n,flags,log}); }
  S.rounds=keep; S.ri=ri; S.match=km; return out; }
