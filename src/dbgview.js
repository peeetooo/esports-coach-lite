// ===== 検査用：作戦ごとのスキル位置の一覧（?uview=マップ&side=atk|def&pg=0）=====
function utilSheet(mapId,side,pg,per){
  useMap(mapId);
  const plans=(side==="atk"?ATTACK_PLANS:DEF_PLANS), list=plans.slice(pg*per,pg*per+per), cols=Math.min(+(new URLSearchParams(location.search).get("cols")||3),list.length)||1, rows=Math.ceil(list.length/cols)||1;
  const TW=+(new URLSearchParams(location.search).get("tw")||620), k=TW/MAP.w, TH=Math.round(MAP.h*k)+22, cv=document.createElement("canvas"); cv.width=cols*TW; cv.height=rows*TH; cv.id="usheet";
  const g=cv.getContext("2d"); g.fillStyle="#000"; g.fillRect(0,0,cv.width,cv.height);
  const COL={smoke:"#c9b8f0",wall:"#7cc8ff",flash:"#fff5a0",molly:"#ff7a30",stun:"#ffd23c",slow:"#6eaaff",recon:"#ff5a5a",drone:"#ff5a5a",trap:"#ffffff",trapline:"#ffffff",slowtrap:"#ffffff",cam:"#ffffff",turret:"#ffffff",heal:"#5fe08a",nearsight:"#b08cff",suppress:"#b4b4ff",anchor:"#ffd88a"};
  list.forEach((pl,i)=>{
    const ap=side==="atk"?pl:ATTACK_PLANS[+(new URLSearchParams(location.search).get("vs")||0)], dp=side==="def"?pl:DEF_PLANS[+(new URLSearchParams(location.search).get("vs")||0)];
    const r=buildRound(ap,dp,lineupFor(),30); const pre=r.utils.filter(u=>u.team===side).map(u=>({...u,_rt:u.rt}));
    S.rounds=[r]; S.ri=0; S.ver++; let dyn=[]; try{ const c=combat(); dyn=r.utils.filter(u=>u.team===side&&u.dyn); for(const u of pre){ const m=r.utils.find(v=>!v.dyn&&v.owner===u.owner&&v.n===u.n&&v.t===u.t&&v.x===u.x); if(m&&m._void) u._v=m._vr||"無効"; } }catch(e){}
    const ox=(i%cols)*TW, oy=Math.floor(i/cols)*TH;
    g.save(); g.translate(ox,oy+22); g.scale(k,k); drawMapImage(g,false); g.fillStyle="rgba(0,0,0,.45)"; g.fillRect(0,0,MAP.w,MAP.h);
    const all=[...pre,...dyn.map(u=>({...u,_dyn:1}))], LB=[];
    for(const u of all){ const c=COL[u.type]||"#aaa"; g.globalAlpha=u._v?0.3:1; g.strokeStyle=c; g.fillStyle=c; g.lineWidth=1.3; g.setLineDash(u._rt?[4,3]:u._dyn?[1.5,2.5]:[]);
      if(u.cx!=null){ g.globalAlpha*=0.5; g.beginPath(); g.moveTo(u.cx,u.cy); g.lineTo(u.x2!=null&&u.type!=="trapline"&&u.type!=="wall"?u.x:u.x,u.y); g.stroke(); g.globalAlpha=u._v?0.3:1; g.beginPath(); g.arc(u.cx,u.cy,2,0,7); g.fill(); }
      if(u.x2!=null){ g.lineWidth=3; g.beginPath(); g.moveTo(u.x,u.y); g.lineTo(u.x2,u.y2); g.stroke(); }
      else { g.beginPath(); g.arc(u.x,u.y,Math.max(4,Math.min(u.r||8,30)),0,7); g.stroke(); g.globalAlpha*=0.25; g.fill(); g.globalAlpha=u._v?0.3:1; }
      g.setLineDash([]); g.font="700 7.5px system-ui"; g.textAlign="center"; const lx=u.x2!=null?(u.x+u.x2)/2:u.x, ly=u.x2!=null?(u.y+u.y2)/2:u.y;
      const txt=`${(u.n||u.type).slice(0,6)}${u._dyn?"*":u._rt?"(R)":""}${Math.round(u.t)}`, tw=g.measureText(txt).width+2, rr=(u.r&&u.x2==null)?Math.min(u.r,30)+2:5;
      let best=null; for(const [ox2,oy2] of [[0,-rr],[0,rr+7],[rr+tw/2,2],[-rr-tw/2,2],[0,-rr-9],[0,rr+16],[rr+tw/2,-9],[-rr-tw/2,-9],[rr+tw/2,12],[-rr-tw/2,12],[0,-rr-18],[0,rr+25],[rr+tw/2+10,-18],[-rr-tw/2-10,-18],[rr+tw/2+10,22],[-rr-tw/2-10,22]]){ const bx=lx+ox2, by=ly+oy2; if(!LB.some(b=>Math.abs(b[0]-bx)<(b[2]+tw)/2&&Math.abs(b[1]-by)<8)){ best=[bx,by]; break; } }
      if(!best) best=[lx,ly-rr]; LB.push([best[0],best[1],tw]); g.fillStyle="rgba(0,0,0,.55)"; g.fillRect(best[0]-tw/2,best[1]-7,tw,9); g.fillStyle=c; g.fillText(txt,best[0],best[1]); if(Math.hypot(best[0]-lx,best[1]-ly)>rr+10){ g.globalAlpha=0.5; g.lineWidth=0.5; g.beginPath(); g.moveTo(lx,ly); g.lineTo(best[0],best[1]-3); g.stroke(); g.globalAlpha=1; } }
    g.globalAlpha=1;
    for(const p of r.players){ if(p.team!==side) continue; const q=posRaw(p,side==="def"?0:8,r); g.fillStyle=side==="atk"?"#ff5a5f":"#3ec7c2"; g.beginPath(); g.arc(q.x,q.y,4,0,7); g.fill(); g.fillStyle="#000"; g.font="700 6px system-ui"; g.fillText(p.id[1],q.x,q.y+2); }
    g.restore(); g.fillStyle="#fff"; g.font="600 13px system-ui"; g.textAlign="left"; g.fillText(`${i+pg*per}. ${pl.name||pl.id}  ×  ${(side==="atk"?dp:ap).name}`,ox+6,oy+15);
  });
  document.body.innerHTML=""; document.body.style.cssText="margin:0;background:#000;overflow:auto"; document.body.appendChild(cv);
}
{ const q=new URLSearchParams(location.search); if(q.has("uview")) setTimeout(()=>utilSheet(q.get("uview"),q.get("side")||"atk",+(q.get("pg")||0),+(q.get("per")||6)),400); }
// 検査用：1ラウンドのスキルを文字で（?utext=map|ap|dp|seed）
function utilText(mid,apid,dpid,seed){
  useMap(mid); const ap=ATTACK_PLANS.find(p=>p.id===apid)||ATTACK_PLANS[+apid||0], dp=DEF_PLANS.find(p=>p.id===dpid)||DEF_PLANS[+dpid||0];
  const rr=buildRound(ap,dp,lineupFor(),30); rr.seed=seed||1; S.rounds=[rr]; S.ri=0; S.ver++; const c=combat();
  const near=(x,y)=>{ let b=null,bd=1e9; for(const [n,cx,cy] of CALLOUTS){ const d=Math.hypot(cx-x,cy-y); if(d<bd){bd=d;b=n;} } return b+(bd>40?"+"+Math.round(bd):""); };
  const L=[`${ap.name} × ${dp.name} | 設置 ${c.plant?c.plant.t+"@"+near(c.plant.x,c.plant.y):"なし"} | ${c.result?c.result.win+" "+c.result.why+" "+c.result.t:""}`];
  for(const u of [...rr.utils].sort((a,b)=>(a.ct??a.t)-(b.ct??b.t))){ const p=rr.players.find(z=>z.id===u.owner), q=u.cx!=null?{x:u.cx,y:u.cy}:posRaw(p,u.ct??u.t,rr);
    const tx=u.x2!=null&&AT[u.type]?.line?u.x2:u.x, ty=u.x2!=null&&AT[u.type]?.line?u.y2:u.y;
    L.push(`${u.team==="atk"?"攻":"守"} ${u.owner} ${p.ag} ${u.n||u.type}(${u.type}${u.ab?"/"+u.ab:""}) t${Math.round((u.ct??u.t)*10)/10}→${Math.round(u.t*10)/10} ${near(q.x,q.y)}(${Math.round(q.x)},${Math.round(q.y)}) ⇒ ${near(tx,ty)}(${Math.round(tx)},${Math.round(ty)}) ${Math.round(Math.hypot(tx-q.x,ty-q.y))}px ${u.dyn?"AI":u.bs?"基本":u.rt?"リテイク":u.pp?"解除待ち":"作戦"}${u._void?" ×"+(u._vr||"無効"):""}${u.short?" 短縮":""}`); }
  return L.join("\n");
}
{ const q=new URLSearchParams(location.search); if(q.has("utext")) setTimeout(()=>{ const [m,a,d,s]=q.get("utext").split("|"); const pre=document.createElement("pre"); pre.id="out"; pre.textContent=utilText(m,a,d,+s||1); document.body.appendChild(pre); },300); }

// 検査用：同じ条件で2回判定して、最初に食い違う所を出す（?ndt=map|ap|dp|seed）
{ const q=new URLSearchParams(location.search); if(q.has("ndt")) setTimeout(()=>{ const [m,a,d,sd]=q.get("ndt").split("|"); useMap(m); const ap=ATTACK_PLANS.find(p=>p.id===a), dp=DEF_PLANS.find(p=>p.id===d);
  const pre0=+(q.get("warm")||0); for(let i=0;i<pre0;i++){ const w=buildRound(ATTACK_PLANS[i%ATTACK_PLANS.length],DEF_PLANS[i%DEF_PLANS.length],lineupFor(),30); w.seed=1; S.rounds=[w]; S.ri=0; S.ver++; combat(); }
  const rr=buildRound(ap,dp,lineupFor(),30); rr.seed=+sd||1; S.rounds=[rr]; S.ri=0; S._det=1; S.ver++; const c1=combat(); S.ver++; const c2=combat(); S.ver++; const c3=combat(); S._det=0;
  const L=[]; const cmp=(x,y,nm)=>{ const A=x.tr,B=y.tr; let i=0; while(i<A.length&&i<B.length&&A[i]===B[i]) i++; L.push(nm+": "+(i>=A.length&&i>=B.length?"same":"diff at step "+i+"\n  "+A[i]+"\n  "+B[i]));
    const du=x.us.map((u,j)=>u===y.us[j]?null:u+"\n   vs "+y.us[j]).filter(Boolean); L.push(" utils "+x.us.length+"/"+y.us.length+" diff "+du.length); L.push(...du.slice(0,12).map(z=>"  "+z));
    const dk=x.ks.map((u,j)=>u===y.ks[j]?null:u+"\n   vs "+y.ks[j]).filter(Boolean); L.push(" keys diff "+dk.length); L.push(...dk.slice(0,6).map(z=>"  "+z)); };
  cmp(c1,c2,"run1 vs run2"); cmp(c2,c3,"run2 vs run3");
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=L.join("\n"); document.body.appendChild(pre); },300); }
// ===== 検査用：スモークが通路をふさいでいるか（?smk=マップ&z=1.9 で全体図、&cx=&cy=&z= で拡大、?smklist=all|マップ で一覧）=====
const VIDEO_SMK={haven:[[593,225,"A:ヘヴン下"],[527,228,"A:CT/リンク"],[593,362,"A:ロング出口右"],[265,270,"B:左ドア"],[407,292,"B:右ドア"],[187,338,"C:ガレージ窓"],[170,233,"C:リンク"],[573,408,"序盤Aロング"],[100,368,"序盤Cロング上"],[333,468,"守:中央窓"],[333,493,"守:中央下"],[333,350,"守:B前"],[97,385,"守:Cロング上"],[540,347,"守:Aショート上"],[592,357,"守:Aロング出口"],[428,348,"守:Aショート口"]]};
function smokeRows(mid){ // そのマップの全作戦のスモークを場所ごとにまとめる
  useMap(mid); const rows=[], by={};
  for(const side of ["atk","def"]) for(const pl of (side==="atk"?ATTACK_PLANS:DEF_PLANS)){ const r=side==="atk"?buildRound(pl,DEF_PLANS[0],lineupFor(),30,null,{raw:1}):buildRound(ATTACK_PLANS[0],pl,lineupFor(),30,null,{raw:1});
    for(const u of r.utils){ if(u.team!==side||u.dyn||u.type!=="smoke"||u.x2!=null) continue; const x=u._px??u.x, y=u._py??u.y, k=side+"|"+Math.round(x)+","+Math.round(y)+"|"+(u.r||23); let o=by[k];
      if(!o){ o=by[k]={side,x,y,r:u.r||23,n:u.n,plans:[],ts:[],rt:0,nx:u.x,ny:u.y}; rows.push(o); } if(!o.plans.includes(pl.id)) o.plans.push(pl.id); o.ts.push(Math.round(u.t)); if(u.rt) o.rt=1; } }
  rows.forEach((o,i)=>{ o.i=i; o.now=smokeScore(o.x,o.y,o.r,o.side); o.best=smokeBest(o.x,o.y,o.r,o.side); o.fin=(o.nx!==o.x||o.ny!==o.y)?smokeScore(o.nx,o.ny,o.r,o.side):o.now; });
  return rows; }
function smokeSheet(mapId){
  const rows=smokeRows(mapId), Q=new URLSearchParams(location.search), Z=+(Q.get("z")||1.9); let cx=+(Q.get("cx")||MAP.w/2), cy=+(Q.get("cy")||MAP.h/2);
  if(Q.get("site")&&SITE_POS[Q.get("site")]){ const S0=SITE_POS[Q.get("site")], near=rows.filter(o=>Math.hypot(o.x-S0.x,o.y-S0.y)<190); cx=(S0.x*2+near.reduce((a,o)=>a+o.x,0))/(near.length+2); cy=(S0.y*2+near.reduce((a,o)=>a+o.y,0))/(near.length+2); }
  const W=+(Q.get("w")||Math.round(MAP.w*Z)), H=+(Q.get("h")||Math.round(MAP.h*Z));
  const cv=document.createElement("canvas"); cv.width=W; cv.height=H; cv.id="usheet"; const g=cv.getContext("2d"); g.fillStyle="#000"; g.fillRect(0,0,W,H);
  g.save(); g.translate(W/2,H/2); g.scale(Z,Z); g.translate(-cx,-cy); drawMapImage(g,false); const vw=W/Z, vh=H/Z;
  for(let y=Math.max(0,cy-vh/2);y<Math.min(MAP.h,cy+vh/2);y+=CELL) for(let x=Math.max(0,cx-vw/2);x<Math.min(MAP.w,cx+vw/2);x+=CELL){ const gx=Math.floor(x/CELL)*CELL, gy=Math.floor(y/CELL)*CELL, see=canSeeXY(gx+1,gy+1), wk=isWalk(gx+1,gy+1); if(!see){ g.fillStyle="rgba(0,0,0,.78)"; g.fillRect(gx,gy,CELL,CELL); } else if(!wk){ g.fillStyle="rgba(255,150,40,.22)"; g.fillRect(gx,gy,CELL,CELL); } }
  for(const R of smokeRoutes()){ g.strokeStyle=R.fam==="def"?"rgba(60,220,210,.8)":R.fam==="atk"?"rgba(255,90,95,.8)":"rgba(255,255,255,.55)"; g.lineWidth=0.8; g.setLineDash(R.fam==="rot"?[3,3]:[]); g.beginPath(); R.pts.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)); g.stroke(); } g.setLineDash([]);
  if(!Q.has("novid")) for(const [vx,vy,nm] of VIDEO_SMK[mapId]||[]){ g.strokeStyle="#39ff88"; g.lineWidth=0.7; g.setLineDash([2,2]); g.beginPath(); g.arc(vx,vy,23,0,7); g.stroke(); g.setLineDash([]); g.fillStyle="#39ff88"; g.font="600 5px system-ui"; g.textAlign="center"; g.fillText(nm,vx,vy+10); }
  const only=Q.get("only");
  if(Q.has("rtk")){ const RS=retakeSpots(); for(const st in RS){ RS[st].forEach((o,i)=>{ const col=o.own?"#ff5a5a":"#ffe14a"; g.strokeStyle=col; g.fillStyle=col; g.lineWidth=1.4; g.beginPath(); g.arc(o.x,o.y,24,0,7); g.stroke(); g.globalAlpha=0.28; g.fill(); g.globalAlpha=1; g.font="800 7px system-ui"; g.textAlign="center"; g.fillStyle="#000"; g.fillText(st+(i+1)+" "+o.nm,o.x+0.5,o.y+3.5); g.fillStyle="#fff"; g.fillText(st+(i+1)+" "+o.nm,o.x,o.y+3); g.font="600 4.5px system-ui"; g.fillText(o.x+","+o.y+(o.own?" 自分の道":""),o.x,o.y+10); });
      (RETAKE_STAGE[st]||[]).forEach(q=>{ g.strokeStyle="#3cdcd2"; g.lineWidth=1; g.strokeRect(q.x-4,q.y-4,8,8); const P=samplePoly(pathBetween(q,SITE_POS[st]),4); g.setLineDash([2,2]); g.beginPath(); P.forEach((a,i)=>i?g.lineTo(a.x,a.y):g.moveTo(a.x,a.y)); g.stroke(); g.setLineDash([]); }); } }
  for(const o of rows){ if(Q.has("rtk")) break; if(only&&only!==o.side) continue; const fx=o.nx!==o.x||o.ny!==o.y, I=fx?o.fin:o.now, col=I.seal&&I.sc>0?(o.side==="atk"?"#d9b8ff":"#8fe8ff"):I.seal?"#ffd23c":"#ff5a5a";
    if(fx){ g.strokeStyle="rgba(255,90,90,.9)"; g.lineWidth=0.6; g.setLineDash([2,2]); g.beginPath(); g.arc(o.x,o.y,o.r,0,7); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(o.x,o.y); g.lineTo(o.nx,o.ny); g.stroke(); }
    g.strokeStyle=col; g.fillStyle=col; g.lineWidth=1; g.setLineDash(o.rt?[3,2]:[]); g.beginPath(); g.arc(fx?o.nx:o.x,fx?o.ny:o.y,o.r,0,7); g.stroke(); g.globalAlpha=0.2; g.fill(); g.globalAlpha=1; g.setLineDash([]);
    g.font="800 8px system-ui"; g.textAlign="center"; g.fillStyle="#000"; g.fillText(o.i,(fx?o.nx:o.x)+0.6,(fx?o.ny:o.y)+3.4); g.fillStyle=col; g.fillText(o.i,fx?o.nx:o.x,fx?o.ny:o.y+0+3);
    if(!fx&&o.best&&(o.best.x!==o.x||o.best.y!==o.y)){ g.strokeStyle="#fff"; g.lineWidth=0.7; g.beginPath(); g.moveTo(o.x,o.y); g.lineTo(o.best.x,o.best.y); g.stroke(); g.fillStyle="#fff"; g.beginPath(); g.arc(o.best.x,o.best.y,1.8,0,7); g.fill(); } }
  { const CH=siteChokes(); for(const st in CH) for(const c of CH[st]){ const col=c.kinds.includes("def")?"#3cdcd2":c.kinds.includes("atk")?"#ff5a5f":"#fff"; g.strokeStyle=col; g.lineWidth=1.2; g.beginPath(); g.moveTo(c.x,c.y-5); g.lineTo(c.x+5,c.y); g.lineTo(c.x,c.y+5); g.lineTo(c.x-5,c.y); g.closePath(); g.stroke(); g.fillStyle=col; g.font="700 4.5px system-ui"; g.textAlign="left"; g.fillText(`${st}:${c.x},${c.y}`,c.x+6,c.y+1.5); } }
  for(const [nm,x,y] of CALLOUTS){ g.fillStyle="rgba(255,255,255,.8)"; g.font="600 5.5px system-ui"; g.textAlign="center"; g.fillText(nm,x,y-3); }
  for(const s in SITE_POS){ g.fillStyle="#ff3b3b"; g.fillRect(SITE_POS[s].x-2.5,SITE_POS[s].y-2.5,5,5); }
  // 座標の目盛り（20pxごと）
  g.font="500 4px system-ui"; g.textAlign="left"; for(let x=Math.ceil((cx-vw/2)/20)*20;x<cx+vw/2;x+=20){ g.strokeStyle="rgba(255,255,255,"+(x%100===0?.28:.1)+")"; g.lineWidth=0.3; g.beginPath(); g.moveTo(x,cy-vh/2); g.lineTo(x,cy+vh/2); g.stroke(); if(x%40===0){ g.fillStyle="#9f9"; g.fillText(x,x+1,cy-vh/2+5); g.fillText(x,x+1,cy+vh/2-2); } }
  for(let y=Math.ceil((cy-vh/2)/20)*20;y<cy+vh/2;y+=20){ g.strokeStyle="rgba(255,255,255,"+(y%100===0?.28:.1)+")"; g.lineWidth=0.3; g.beginPath(); g.moveTo(cx-vw/2,y); g.lineTo(cx+vw/2,y); g.stroke(); if(y%40===0){ g.fillStyle="#9f9"; g.fillText(y,cx-vw/2+1,y-1); g.fillText(y,cx+vw/2-9,y-1); } }
  g.restore(); document.body.innerHTML=""; document.body.style.cssText="margin:0;background:#000;overflow:auto"; document.body.appendChild(cv);
}
function smokeList(maps){ const L=[]; const near=(x,y)=>{ let b=null,bd=1e9; for(const [n,cx,cy] of CALLOUTS){ const d=Math.hypot(cx-x,cy-y); if(d<bd){bd=d;b=n;} } return b+(bd>40?"+"+Math.round(bd):""); };
  for(const mid of maps){ const rows=smokeRows(mid); let ok=0, okF=0;
    for(const o of rows){ if(o.now.seal&&o.now.sc>0) ok++; if(o.fin.seal&&o.fin.sc>0) okF++; const b=o.best, mv=b&&(b.x!==o.x||b.y!==o.y), fx=o.nx!==o.x||o.ny!==o.y;
      L.push(`${mid} #${o.i} ${o.side} ${o.n} (${Math.round(o.x)},${Math.round(o.y)}) ${near(o.x,o.y)} r${o.r}${o.rt?" R":""} t${[...new Set(o.ts)].slice(0,3).join("/")} [${o.plans.slice(0,3).join(",")}${o.plans.length>3?"+"+(o.plans.length-3):""}] | 今:${o.now.seal?"ふさぐ":o.now.wall?"壁の中":"すき間"} ${o.now.sc}点(${o.now.bl.join(" ")}) open${o.now.open}%${fx?` | 直した後(${o.nx},${o.ny}) ${near(o.nx,o.ny)}: ${o.fin.seal?"ふさぐ":"すき間"} ${o.fin.sc}点(${o.fin.bl.join(" ")})`:mv?` | 案(${b.x},${b.y}) ${near(b.x,b.y)} ${b.d}px ${b.sc}点(${b.bl.join(" ")})`:""}`); }
    { const CH=siteChokes(); for(const st in CH) L.push(`  入口 ${st}: `+CH[st].map(c=>`(${c.x},${c.y}) ${near(c.x,c.y)} [${c.kinds.join("/")}: ${c.nm}] サイトまで${c.d}px`).join(" | ")); }
    L.push(`== ${mid}: 今 ${ok}/${rows.length}、直した後 ${okF}/${rows.length} が道をふさぐ`); }
  return L.join("\n"); }
{ const q=new URLSearchParams(location.search); if(q.has("smk")) setTimeout(()=>{ try{ smokeSheet(q.get("smk")); }catch(e){ const pre=document.createElement("pre"); pre.id="out"; pre.textContent="ERR "+e+"\n"+e.stack; document.body.appendChild(pre); } },400);
  if(q.has("smklist")) setTimeout(()=>{ const pre=document.createElement("pre"); pre.id="out"; pre.textContent=smokeList(q.get("smklist")==="all"?["haven",...Object.keys(MAPS).filter(k=>k!=="haven")]:q.get("smklist").split(",")); document.body.appendChild(pre); },300); }
{ const q=new URLSearchParams(location.search); if(q.has("mask")) setTimeout(()=>{ const [m,x0,y0,x1,y1,st]=q.get("mask").split(","); useMap(m); const s=+st||4, L=[]; let h="     "; for(let x=+x0;x<=+x1;x+=s) h+=(x%40===0?String(x).padStart(3," ")[0]:" "); L.push(h); h="     "; for(let x=+x0;x<=+x1;x+=s) h+=(x%40===0?String(x).padStart(3," ")[1]:" "); L.push(h); h="     "; for(let x=+x0;x<=+x1;x+=s) h+=(x%40===0?String(x).padStart(3," ")[2]:" "); L.push(h);
  for(let y=+y0;y<=+y1;y+=s){ let row=String(y).padStart(4," ")+" "; for(let x=+x0;x<=+x1;x+=s) row+=!canSeeXY(x,y)?"#":(isWalk(x,y)?".":"o"); L.push(row); }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=L.join("\n"); document.body.appendChild(pre); },300); }
{ const q=new URLSearchParams(location.search); if(q.has("seal")) setTimeout(()=>{ const [m,x,y,r0]=q.get("seal").split(","); useMap(m); const X=+x,Y=+y,R0=+r0||24, S0=smokeSeal(X,Y,R0), L=[JSON.stringify({parts:S0.parts,open:S0.open}), JSON.stringify(smokeScore(X,Y,R0,q.get("team")||"atk"))];
  for(let yy=Y-R0-44;yy<=Y+R0+44;yy+=4){ let row=String(yy).padStart(4," ")+" "; for(let xx=X-R0-44;xx<=X+R0+44;xx+=4){ const c=S0.comp(xx,yy); row+=Math.hypot(xx-X,yy-Y)<=R0?(canSeeXY(xx,yy)?"*":"x"):c<0?"#":String.fromCharCode(97+c%26); } L.push(row); }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=L.join("\n"); document.body.appendChild(pre); },300); }
{ const q=new URLSearchParams(location.search); if(q.has("sealb")) setTimeout(()=>{ const [m,...ps]=q.get("sealb").split(";"); useMap(m); const L=[]; const near=(x,y)=>{ let b=null,bd=1e9; for(const [n,cx,cy] of CALLOUTS){ const d=Math.hypot(cx-x,cy-y); if(d<bd){bd=d;b=n;} } return b+(bd>40?"+"+Math.round(bd):""); };
  for(const p of ps){ const [x,y,r0,tm]=p.split(","), R0=+r0||24, T=tm||"atk", s0=smokeScore(+x,+y,R0,T); let alt=null; if(!s0.seal){ let bd=1e9; for(let dy=-14;dy<=14;dy+=2) for(let dx=-14;dx<=14;dx+=2){ const d=Math.hypot(dx,dy); if(d>=bd||!canSeeXY(+x+dx,+y+dy)) continue; const c=smokeScore(+x+dx,+y+dy,R0,T); if(c.seal){ bd=d; alt={x:+x+dx,y:+y+dy,sc:c.sc,bl:c.bl.join(" "),open:c.open}; } } }
    L.push(`(${x},${y}) r${R0} ${T} ${near(+x,+y)}: ${s0.wall?"壁の中":s0.seal?"ふさぐ":"すき間"} ${s0.sc}点(${s0.bl.join(" ")}) open${s0.open}% parts${s0.parts}${alt?` | 近くでふさぐ位置 (${alt.x},${alt.y}) ${alt.sc}点(${alt.bl}) open${alt.open}%`:""}`); }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=L.join("\n"); document.body.appendChild(pre); },300); }
// 検査用：地図データに書いてあるスモーク座標を全部調べる（使われずに落ちる3つ目なども含む）（?smkall=1）
{ const q=new URLSearchParams(location.search); if(q.has("smkall")) setTimeout(()=>{ const L=[]; for(const mid of Object.keys(MAPS)){ if(mid==="haven") continue; useMap(mid); const m=MAPS[mid], seen={};
    const near=(x,y)=>{ let b=null,bd=1e9; for(const [n,cx,cy] of CALLOUTS){ const d=Math.hypot(cx-x,cy-y); if(d<bd){bd=d;b=n;} } return b+(bd>40?"+"+Math.round(bd):""); };
    const chk=(x,y,nm,team,where)=>{ const k=team+x+","+y; if(seen[k]) return; seen[k]=1; const s0=smokeScore(x,y,24,team); if(s0.seal&&!s0.wall&&s0.open>=50&&!q.get("v")) return; L.push(`${mid} ${team} (${x},${y}) 「${nm}」 ${near(x,y)} ${where}: ${s0.wall?"壁の中":s0.seal?"ふさぐ":"すき間"} ${s0.sc}点 open${s0.open}%`); };
    const walk=(o,team,where)=>{ if(Array.isArray(o)){ if(o.length>=3&&typeof o[0]==="number"&&typeof o[1]==="number"&&typeof o[2]==="string"){ chk(o[0],o[1],o[2],team,where); return; } o.forEach(v=>walk(v,team,where)); } else if(o&&typeof o==="object"){ for(const k in o){ if(k==="callouts"||k==="lanes"||k==="links"||k==="src") continue; if(k==="smoke"&&Array.isArray(o[k])){ chk(o[k][0],o[k][1],"中央",team,where+".mid"); continue; } if(k==="u"&&Array.isArray(o[k])){ for(const u of o[k]) if(u&&u.type==="smoke") chk(u.x,u.y,"u",team,where+".u"); continue; } walk(o[k],k==="defSmokes"||k==="defPlans"||k==="layout"?"def":team,where+"."+k); } } };
    walk({smokes:m.smokes,atkPlans:m.atkPlans},"atk",""); walk({defSmokes:m.defSmokes,defPlans:m.defPlans},"def",""); }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=L.join("\n")||"all ok"; document.body.appendChild(pre); },300); }
// 検査用：ある場所から「敵が来る入口」の候補を出す（?look=map;x,y,team;…）
{ const q=new URLSearchParams(location.search); if(q.has("look")) setTimeout(()=>{ const [m,...ps]=q.get("look").split(";"); useMap(m); const out=[];
  for(const s of ps){ const [x,y,team]=s.split(","), P={x:+x,y:+y}, es=team==="def"?"atk":"def", ef=sideField(es), come=visPoint(P,descendPts(ef,P,240));
    let C=null; try{ C=typeof lookCands==="function"?lookCands(P,team||"atk",q.has("pl")):null; }catch(e){ out.push("ERR "+e.message+" "+(e.stack||"").slice(0,300)); }
    out.push(`${x},${y} ${team} f0=${Math.round(fieldAt(ef,P))} come=${come?Math.round(come.x)+","+Math.round(come.y)+" ang"+Math.round(Math.atan2(come.y-P.y,come.x-P.x)*180/Math.PI):"-"}`+(C?"\n  cands "+C.map(c=>`${Math.round(c.x)},${Math.round(c.y)} ang${Math.round(c.ang*180/Math.PI)} L${Math.round(c.L)} gain${Math.round(c.gain)} ${c.k||""}`).join(" | "):"")); }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=out.join("\n"); document.body.appendChild(pre); },300); }
// 検査用：ある時刻の全員の向きと、その理由（?gzd=map|ap|dp|seed&at=10,15）
{ const q=new URLSearchParams(location.search); if(q.has("gzd")) setTimeout(()=>{ const [m,a,d,sd]=q.get("gzd").split("|"); useMap(m); const ap=ATTACK_PLANS.find(p=>p.id===a), dp=DEF_PLANS.find(p=>p.id===d);
  const rr=buildRound(ap,dp,lineupFor(),30); rr.seed=+sd||1; S.rounds=[rr]; S.ri=0; S._gzd=1; S.ver++; const c=combat(); S._gzd=0; const L=[];
  for(const at of (q.get("at")||"10").split(",")){ const st=Math.round((+at-c.t0f)/0.25); L.push("t="+at); for(const p of rr.players){ const g=c.gd&&c.gd[p.id]&&c.gd[p.id][st]; if(g) L.push("  "+(p.agent||p.name||"")+" "+g); } }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=L.join("\n"); document.body.appendChild(pre); },300); }

// 検査用 ?thr=all|map：作戦で決まっている「投げる・撃つ」スキルが、使う位置から落ちる位置まで壁を抜けずに届くか（まっすぐ／跳ね返り／届かない）
{ const q=new URLSearchParams(location.search); if(q.has("thr")) setTimeout(()=>{ const out={}, ms=q.get("thr")==="all"?MAP_ORDER:[q.get("thr")];
  for(const m of ms){ useMap(m); const o=out[m]={n:0,los:0,bounce:0,none:0,byN:{},ex:[]}; const seen=new Set();
    for(const ap of ATTACK_PLANS) for(const dp of DEF_PLANS){ const rr=buildRound(ap,dp,lineupFor(),30);
      for(const u of rr.utils){ if(!isThrow(u)||u.cx==null||u._void) continue; const key=u.n+"|"+u.team+"|"+u.cx+","+u.cy+">"+u.x+","+u.y; if(seen.has(key)) continue; seen.add(key);
        o.n++; const a={x:u.cx,y:u.cy}, b={x:u.x,y:u.y}; const tp=u._fp||throwPath(a,b,(skillSpec(u).rng||6)*PX_M);
        const k=wallLos(a,b)?"los":tp?"bounce":"none"; o[k]++; const B=o.byN[u.n]||(o.byN[u.n]=[0,0,0]); B[k==="los"?0:k==="bounce"?1:2]++;
        if(k==="none"&&o.ex.length<40) o.ex.push(`${u.n} ${u.team} ${(u.team==="atk"?ap.id:dp.id)} t${u.t} (${u.cx},${u.cy})>(${u.x},${u.y})${u.rt?" rt":""}${u.bs?" bs":""}${u.pp?" pp":""}`); } } }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(out); document.body.appendChild(pre); },400); }

// 検査用 ?mta=マップ|all[&mtseed=数][&mtn=試合数]：1試合を最後まで自動で回し、ラウンドごとの作戦・買い方・結果・検査フラグを出す（match.js の mtAuto）
{ const q=new URLSearchParams(location.search); if(q.has("mta")) setTimeout(()=>{ const out={}, ms=q.get("mta")==="all"?MAP_ORDER:[q.get("mta")]; let err=null;
  for(const m of ms){ try{ out[m]=mtAuto(m,+(q.get("mtseed")||1),+(q.get("mtn")||1)); }catch(e){ err=m+": "+e+"\n"+e.stack; break; } }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=err?"ERR "+err:JSON.stringify(out); document.body.appendChild(pre); },400); }
// 検査用 ?match=マップ[&mr=進めるラウンド数][&mcard=1][&at=秒]：1試合通しを画面で始め、mr ラウンド分を先に済ませた状態にする（mcard=1 でラウンド間のカードを出したまま止める）
{ const q=new URLSearchParams(location.search); if(q.has("match")) setTimeout(()=>{ try{ matchStart(q.get("match")); const M=S.match; if(q.get("mtseed")) { M.rs=+q.get("mtseed")|0; S.rounds=S.rounds.filter(r=>!r.mt); const r0=mtBuild(M); S.rounds.push(r0); S.ri=S.rounds.length-1; }
    for(let i=0;i<+(q.get("mr")||0)&&!M.over;i++){ const r=R(); mtSettle(M,r,combat()); if(M.over) break; const nx=mtBuild(M); S.rounds.push(nx); S.ri=S.rounds.length-1; S.ver++; }
    afterRoundChange(); S.playing=false; if(q.has("at")) S.t=+q.get("at");
    if (q.has("mcard")){ const r=R(); S.t=totalDur(); draw(); matchOnEnd(); clearTimeout(mtHide.h); } else draw();
  }catch(e){ const pre=document.createElement("pre"); pre.id="out"; pre.textContent="ERR "+e+"\n"+e.stack; document.body.appendChild(pre); } },400); }

// 検査用 ?orbs=all|map：ウルトオーブの位置（地名・入口からの距離・歩ける場所か）
{ const q=new URLSearchParams(location.search); if(q.has("orbs")) setTimeout(()=>{ const out={}, ms=q.get("orbs")==="all"?MAP_ORDER:[q.get("orbs")];
  for(const m of ms){ useMap(m); const near=(x,y)=>{ let b=null,bd=1e9; for(const [n,cx,cy] of CALLOUTS){ const d=Math.hypot(cx-x,cy-y); if(d<bd){bd=d;b=n;} } return b+(bd>30?"+"+Math.round(bd):""); };
    out[m]=orbSpots().map(o=>`${o.site} ${o.n} (${o.x},${o.y}) walk${isWalk(o.x,o.y)?1:0} 近く:${near(o.x,o.y)} サイトまで${Math.round(polyLen(pathBetween(o,SITE_POS[o.site])))}px 攻めスポーンから${Math.round(polyLen(pathBetween({x:SPAWN_ATK[0][0],y:SPAWN_ATK[0][1]},o)))}px 守りスポーンから${Math.round(polyLen(pathBetween({x:SPAWN_DEF[0][0],y:SPAWN_DEF[0][1]},o)))}px`); }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(out,null,1); document.body.appendChild(pre); },400); }

// 検査用 ?rtksm=all|map[&seeds=数]：設置後に守りが使ったスモーク（AIの判断）がどこに出たかを集計する
// 「CT側」＝ボムより守りスポーンに近い（自分たちが入ってくる側）、「メイン側」＝ボムより攻めスポーンに近い（攻めが入ってきた入口）
function rtkSmokeStats(ms,seeds){ const out={};
  for(const m of ms){ useMap(m); const o=out[m]={rounds:0,plants:0,commits:0,withSm:0,n:0,noSpot:0,spots:{},other:{},bad:[],ex:[]};
    const nameAt=q=>{ let b=null,bd=1e9; for(const c of CALLOUTS||[]){ const d=Math.hypot(c[1]-q.x,c[2]-q.y); if(d<bd){bd=d;b=c[0];} } return b+(bd>40?"?":""); };
    for(const ap of ATTACK_PLANS) for(const dp of DEF_PLANS){ const rr=buildRound(ap,dp,lineupFor(),30); S.rounds=[rr]; S.ri=0;
      for(let sd=1;sd<=seeds;sd++){ rr.seed=sd; S.ver++; const c=combat(); o.rounds++; const pl=c.plant; if(!pl) continue; o.plants++; if(!(c.rtk&&c.rtk.commit!=null)) continue; o.commits++;
        const site=Object.keys(SITE_POS).sort((a,b)=>Math.hypot(SITE_POS[a].x-pl.x,SITE_POS[a].y-pl.y)-Math.hypot(SITE_POS[b].x-pl.x,SITE_POS[b].y-pl.y))[0];
        const sm=c.rtkSm||[]; if(sm.length) o.withSm++; if(c.rtkSp&&c.rtkSp[1]===0) o.noSpot++;
        for(const u of sm){ o.n++; const k=site+":"+u.nm; o.spots[k]=(o.spots[k]||0)+1; }
        // 表の場所以外に、設置後の守りが置いた煙（ここは0のはず。旧方式 ?nortk=1 と比べる時に使う）
        for(const u of rr.utils){ if(u.team!=="def"||!u.dyn||u._void||u.x2!=null||!AT[u.type]?.blocks||u.t<pl.t) continue; if(sm.some(q=>Math.hypot(q.x-u.x,q.y-u.y)<3)) continue;
          const k=site+":"+nameAt(u); o.other[k]=(o.other[k]||0)+1; if(o.ex.length<6) o.ex.push(`${m}|${ap.id}|${dp.id}|${sd} t${u.t} ${u.n} (${u.x},${u.y}) by ${u.owner} from(${u.cx},${u.cy}) ${nameAt(u)} spike(${pl.x},${pl.y}) rtkSm=${JSON.stringify(sm)} commit=${c.rtk.commit}`); }
        // 置いた煙が守り自身の通り道（突入した時の位置からボムまで）をふさいでいないか・ボムを覆っていないか
        for(const u of sm){ if(Math.hypot(u.x-pl.x,u.y-pl.y)<40) o.bad.push(`${m}|${ap.id}|${dp.id}|${sd} ボムの上 ${u.nm}`); } } } }
  return out; }
{ const q=new URLSearchParams(location.search); if(q.has("rtksm")) setTimeout(()=>{ let out; try{ out=rtkSmokeStats(q.get("rtksm")==="all"?MAP_ORDER:[q.get("rtksm")],+(q.get("seeds")||1)); }catch(e){ out={err:String(e)+"\n"+e.stack}; }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(out); document.body.appendChild(pre); },400); }
// 検査用 ?rtklist=all|map：リテイク用スモークの表（RETAKE_SMOKE）を地名・ふさぎ具合つきで出す
{ const q=new URLSearchParams(location.search); if(q.has("rtklist")) setTimeout(()=>{ const out={}; try{ for(const m of (q.get("rtklist")==="all"?MAP_ORDER:[q.get("rtklist")])){ useMap(m); const o=out[m]={};
    const nameAt=p=>{ let b=null,bd=1e9; for(const c of CALLOUTS||[]){ const d=Math.hypot(c[1]-p.x,c[2]-p.y); if(d<bd){bd=d;b=c[0];} } return b+"("+Math.round(bd)+")"; };
    for(const s of Object.keys(SITE_POS)){ o[s]={site:[SITE_POS[s].x,SITE_POS[s].y],stage:(RETAKE_STAGE[s]||[]).map(p=>[p.x,p.y,nameAt(p)]),smoke:(retakeSpots()[s]||[]).map(p=>{ const sc=smokeScore(p.x,p.y,24,"def"), w=isWalk(p.x,p.y), q=w?null:snapWalk(p.x,p.y); return [p.x,p.y,p.nm,sc.seal?"ふさぐ":"すき間",sc.wall?"壁":"",Math.round(Math.hypot(p.x-SITE_POS[s].x,p.y-SITE_POS[s].y)),p.own?"自分の道":"",w?"":"歩けない→"+(q?Math.round(q.x)+","+Math.round(q.y):"?"),sc.bl.join(" ")]; }),
      lanes:(MAPS[m].lanes?MAPS[m].lanes[s]:[]).map(l=>l[0]), defSm:(MAPS[m].defSmokes&&MAPS[m].defSmokes[s]||[]).map(d=>d.join(","))}; } } }catch(e){ out.err=String(e)+"\n"+e.stack; }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(out); document.body.appendChild(pre); },400); }
// 検査用 ?rtkcand=all|map：リテイク用スモークの候補（各レーンで、サイトから58px以上離れた一番サイト寄りのふさげる所）と、出典つきの守りスモーク位置
{ const q=new URLSearchParams(location.search); if(q.has("rtkcand")) setTimeout(()=>{ const out={}; try{ for(const m of (q.get("rtkcand")==="all"?MAP_ORDER:[q.get("rtkcand")])){ useMap(m); const o=out[m]={}; const M=MAPS[m];
    const nameAt=p=>{ let b=null,bd=1e9; for(const c of CALLOUTS||[]){ const d=Math.hypot(c[1]-p.x,c[2]-p.y); if(d<bd){bd=d;b=c[0];} } return b+"("+Math.round(bd)+")"; };
    const sc=p=>{ const s=smokeScore(p.x,p.y,24,"def"); return (s.seal?"ふさぐ":s.wall?"壁":"すき間")+" "+s.bl.join(" "); };
    for(const s of Object.keys(SITE_POS)){ const S0=SITE_POS[s]; const L=[];
      for(const ln of (M.lanes?M.lanes[s]:[])||[]){ const v=snapWalk(ln[1],ln[2]); for(const md of [58,80]){ const c=entranceChoke(v,S0,md,280,24); L.push([ln[0],"min"+md,c?[c.x,c.y,c.d,nameAt(c),sc(c)]:null]); } }
      for(const d of (M.defSmokes&&M.defSmokes[s])||[]){ L.push(["defSmoke "+d[2],"",[d[0],d[1],Math.round(polyLen(pathBetween({x:d[0],y:d[1]},S0))),nameAt({x:d[0],y:d[1]}),sc({x:d[0],y:d[1]})]]); }
      for(const d of delaySpots().filter(e=>e.site===s)) L.push(["delay","",[d.x,d.y,Math.round(polyLen(pathBetween(d,S0))),nameAt(d),sc(d)]]);
      o[s]=L; } } }catch(e){ out.err=String(e)+"\n"+e.stack; }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(out); document.body.appendChild(pre); },400); }
// 検査用 ?rtkscr=all|map：台本（マクロモード・手動ラウンド）のリテイク用スモーク rt:1 が、表の場所（守りの道にかからない所）だけに出ているか
{ const q=new URLSearchParams(location.search); if(q.has("rtkscr")) setTimeout(()=>{ const out={}; try{ for(const m of (q.get("rtkscr")==="all"?MAP_ORDER:[q.get("rtkscr")])){ useMap(m); const o=out[m]={n:0,ok:0,bad:[],spots:{},none:0,rounds:0}; const R=retakeSpots();
    const nameAt=p=>{ let b=null,bd=1e9; for(const c of CALLOUTS||[]){ const d=Math.hypot(c[1]-p.x,c[2]-p.y); if(d<bd){bd=d;b=c[0];} } return b; };
    for(const ap of ATTACK_PLANS) for(const dp of DEF_PLANS){ const rr=buildRound(ap,dp,lineupFor(),30,null,{raw:1}); o.rounds++; const sm=rr.utils.filter(u=>u.rt&&u.team==="def"&&AT[u.type]?.blocks&&u.x2==null); if(!sm.length) o.none++;
      for(const u of sm){ o.n++; const x=u._px??u.x, y=u._py??u.y; let hit=null; for(const s in R) for(const sp of R[s]) if(!sp.own&&Math.hypot(sp.x-x,sp.y-y)<=10) hit=s+":"+sp.nm; if(hit){ o.ok++; o.spots[hit]=(o.spots[hit]||0)+1; } else if(o.bad.length<8) o.bad.push(`${ap.id}|${dp.id} ${u.n} (${x},${y}) ${nameAt({x,y})}`); } } } }catch(e){ out.err=String(e)+"\n"+e.stack; }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(out); document.body.appendChild(pre); },400); }
// 検査用 ?plc=all|map[&ag=killjoy,cypher,…][&atk=1]：置き物（トラップ・ワイヤー・カメラ・タレット・起点など）がどこに置かれるかを、センチネルを入れ替えて全作戦で一覧にする
// 各行: 作戦 | キャラ | スキル | 時刻 | 担当 | 座標 | 近い地名 | 攻めから見てサイトより手前(−)か奥(＋)か | 一番近い入口と距離 | 判定
function placeAudit(maps,ags,atkToo){
  const out={}, PL=new Set(["trap","slowtrap","trapline","cam","turret","anchor","teleport"]);
  const nameAt=p=>{ let b=null,bd=1e9; for(const c of CALLOUTS||[]){ const d=Math.hypot(c[1]-p.x,c[2]-p.y); if(d<bd){bd=d;b=c[0];} } return b+(bd>30?"+"+Math.round(bd):""); };
  for(const m of maps){ useMap(m); const o=out[m]={rows:[],bad:[]};
    const E={x:SPAWN_ATK.reduce((a,q)=>a+q[0],0)/SPAWN_ATK.length,y:SPAWN_ATK.reduce((a,q)=>a+q[1],0)/SPAWN_ATK.length};
    const dA=q=>{ const w=isWalk(q.x,q.y)?q:(snapWalk(q.x,q.y)||q); return polyLen(pathBetween(E,w)); };
    const siteD={}; for(const s of Object.keys(SITE_POS)) siteD[s]=dA(SITE_POS[s]);
    const ents=trapEntrances(), seen=new Set();
    for(const ag of ags){ const lu={atk:DEFAULT_LINEUP.atk.slice(),def:["raze","fade","astra",ag,"omen"]};
      if(atkToo) lu.atk=["jett","sova","breach","omen",ag];
      const aps=atkToo?ATTACK_PLANS:[ATTACK_PLANS[0]];
      for(const ap of aps) for(const dp of (atkToo?[DEF_PLANS[0]]:DEF_PLANS)){ let r; try{ r=buildRound(ap,dp,lu,30); }catch(e){ o.bad.push("ERR "+ap.id+"|"+dp.id+"|"+ag+" "+e.message); continue; }
        for(const u of r.utils){ const p=r.players.find(x=>x.id===u.owner); if(!p||p.ag!==ag||u.rt) continue; if(p.team!==(atkToo?"atk":"def")) continue;
          const isObj=PL.has(u.type)||/レイザーヴァイン|シアー|アークローズ|バリアメッシュ|バリアオーブ|インターセプター|ナノスウォーム/.test(u.n); if(!isObj) continue;
          const q=u.x2!=null&&u.type!=="wall"?{x:(u.x+u.x2)/2,y:(u.y+u.y2)/2}:{x:u.x,y:u.y};
          const site=SITE_POS[p.area]?p.area:(atkToo?ap.site:null), S0=site?SITE_POS[site]:null;
          let ne=null,nd=1e9; for(const e of ents){ const d=Math.hypot(e.x-q.x,e.y-q.y); if(d<nd){nd=d;ne=e;} }
          const rel=S0?Math.round(dA(q)-siteD[site]):null, dS=S0?Math.round(Math.hypot(q.x-S0.x,q.y-S0.y)):null;
          const post=p.keys[1]||p.keys[0], dP=Math.round(Math.hypot(q.x-post.x,q.y-post.y));
          let cls="";
          if(!isWalk(q.x,q.y)&&u.type!=="trapline"&&!(u.top&&boxAt(q.x,q.y))) cls+="壁の中 ";
          { const ee=u.ent&&ents.find(e=>e.n===u.ent); if(!atkToo&&u.t<0&&["trap","slowtrap","trapline"].includes(u.type)&&(ee?ee.kind==="ct":(S0&&rel>35))) cls+="CT側 "; }
          if(!atkToo&&S0&&u.t<0&&dP>200) cls+="持ち場から遠い ";
          const key=[atkToo?ap.id:dp.id,ag,u.n,Math.round(u.t),p.area||"",Math.round(q.x)+","+Math.round(q.y)].join("|");
          if(seen.has(key)) continue; seen.add(key);
          const row=key+"|"+nameAt(q)+"|rel"+rel+"|site"+dS+"|"+(ne?ne.n+"("+ne.kind+")"+Math.round(nd):"-")+(u.ent?"|ent:"+u.ent:"")+(u.bs?"|基本":"")+(u.top?"|箱の上":"")+(u.dir!=null?"|dir"+Math.round(u.dir*57.3):"")+(u._void?"|無効":"")+(cls?"|"+cls.trim():"");
          o.rows.push(row); if(cls) o.bad.push(row); }
        if(!atkToo){ const p=r.players.find(x=>x.ag===ag&&x.team==="def"), a=p&&agentDef(ag); if(p&&a) for(const ab of a.ab){ if(ab.type!=="turret"&&ab.type!=="cam"&&ab.type!=="trap"&&ab.type!=="slowtrap"&&ab.type!=="trapline") continue; if(!r.utils.some(u=>u.owner===p.id&&u.n===ab.n&&u.t<0)){ const k="なし|"+dp.id+"|"+ag+"|"+ab.n+"|"+(p.area||""); if(!seen.has(k)){ seen.add(k); o.bad.push(k+"|準備時間に置いていない"); } } } } } }
    o.ents=ents.map(e=>{ const rel=Math.round(dA(e)-siteD[e.site]); return e.site+" "+e.n+"("+e.kind+") "+Math.round(e.x)+","+Math.round(e.y)+" rel"+rel; });
  }
  return out;
}
{ const q=new URLSearchParams(location.search); if(q.has("plc")) setTimeout(()=>{ let out; try{ out=placeAudit(q.get("plc")==="all"?MAP_ORDER:[q.get("plc")],(q.get("ag")||"killjoy,cypher,chamber,deadlock,vyse,veto,sage").split(","),q.has("atk")); }catch(e){ out={err:e.message,stack:String(e.stack).slice(0,600)}; }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(out,null,1); document.body.appendChild(pre); },400); }
// 検査用 ?plcv=map&site=A[&ag=killjoy,cypher,…][&z=3&w=1000&h=1000][&atk=1]：サイトを拡大して、入口・箱・置き物の場所を描く
function placeSheet(mapId){
  useMap(mapId); const Q=new URLSearchParams(location.search), Z=+(Q.get("z")||3), site=Q.get("site"), S0=SITE_POS[site]||{x:MAP.w/2,y:MAP.h/2};
  const cx=+(Q.get("cx")||S0.x), cy=+(Q.get("cy")||S0.y), W=+(Q.get("w")||1000), H=+(Q.get("h")||1000), atkToo=Q.has("atk");
  const cv=document.createElement("canvas"); cv.width=W; cv.height=H; cv.id="usheet"; const g=cv.getContext("2d"); g.fillStyle="#000"; g.fillRect(0,0,W,H);
  g.save(); g.translate(W/2,H/2); g.scale(Z,Z); g.translate(-cx,-cy); drawMapImage(g,false); const vw=W/Z, vh=H/Z;
  for(let y=Math.max(0,cy-vh/2);y<Math.min(MAP.h,cy+vh/2);y+=CELL) for(let x=Math.max(0,cx-vw/2);x<Math.min(MAP.w,cx+vw/2);x+=CELL){ const gx=Math.floor(x/CELL)*CELL, gy=Math.floor(y/CELL)*CELL; if(!canSeeXY(gx+1,gy+1)){ g.fillStyle="rgba(0,0,0,.6)"; g.fillRect(gx,gy,CELL,CELL); } }
  for(const b of (OBST[MAP.id]||[])){ g.strokeStyle="#ff9d2e"; g.lineWidth=0.5; g.strokeRect(b[0],b[1],b[2]-b[0]+1,b[3]-b[1]+1); }
  for(const e of trapEntrances()){ const col=e.kind==="main"?"#ff5a5f":e.kind==="ct"?"#3cdcd2":"#ffe14a"; g.strokeStyle=col; g.lineWidth=1.2; g.beginPath(); g.moveTo(e.ax,e.ay); g.lineTo(e.bx,e.by); g.stroke(); g.fillStyle=col; g.font="700 5px system-ui"; g.textAlign="center"; g.fillText(e.site+":"+e.n+"("+e.kind+")",e.x,e.y-3); }
  for(const [nm,x,y] of CALLOUTS){ g.fillStyle="rgba(255,255,255,.55)"; g.font="600 4.5px system-ui"; g.textAlign="center"; g.fillText(nm,x,y-3); }
  for(const s in SITE_POS){ g.fillStyle="#ff3b3b"; g.fillRect(SITE_POS[s].x-2,SITE_POS[s].y-2,4,4); }
  const ags=(Q.get("ag")||"killjoy,cypher,chamber,deadlock").split(","), COL={killjoy:"#ffe14a",cypher:"#ffffff",chamber:"#8fd0ff",deadlock:"#ff8ad8",vyse:"#b08cff",veto:"#7dff9a",sage:"#5fe0d0"}, SH={killjoy:"KJ",cypher:"Cy",chamber:"Ch",deadlock:"DL",vyse:"Vy",veto:"Vt",sage:"Sg"};
  const seen=new Set(), LB=[];
  for(const ag of ags){ const lu={atk:atkToo?["jett","sova","breach","omen",ag]:DEFAULT_LINEUP.atk.slice(),def:["raze","fade","astra",ag,"omen"]};
    for(const ap of (atkToo?ATTACK_PLANS:[ATTACK_PLANS[0]])) for(const dp of (atkToo?[DEF_PLANS[0]]:DEF_PLANS)){ let r; try{ r=buildRound(ap,dp,lu,30); }catch(e){ continue; }
      for(const u of r.utils){ const p=r.players.find(x=>x.id===u.owner); if(!p||p.ag!==ag||u.rt||p.team!==(atkToo?"atk":"def")) continue;
        if(!["trap","slowtrap","trapline","cam","turret","anchor","teleport"].includes(u.type)&&!/レイザーヴァイン|シアー|アークローズ|バリアメッシュ|バリアオーブ|インターセプター/.test(u.n)) continue;
        const k=ag+u.n+Math.round(u.x)+","+Math.round(u.y)+(u.x2!=null?","+Math.round(u.x2)+","+Math.round(u.y2):""); if(seen.has(k)) continue; seen.add(k);
        const col=COL[ag]||"#fff"; g.strokeStyle=col; g.fillStyle=col; g.lineWidth=1;
        let lx=u.x, ly=u.y;
        if(u.x2!=null){ g.lineWidth=1.6; g.beginPath(); g.moveTo(u.x,u.y); g.lineTo(u.x2,u.y2); g.stroke(); lx=(u.x+u.x2)/2; ly=(u.y+u.y2)/2; }
        else { g.beginPath(); g.arc(u.x,u.y,2.6,0,7); g.fill(); if(u.dir!=null){ g.globalAlpha=0.16; g.beginPath(); g.moveTo(u.x,u.y); g.arc(u.x,u.y,u.r||70,u.dir-Math.PI/2,u.dir+Math.PI/2); g.closePath(); g.fill(); g.globalAlpha=1; g.lineWidth=1.2; g.beginPath(); g.moveTo(u.x,u.y); g.lineTo(u.x+Math.cos(u.dir)*10,u.y+Math.sin(u.dir)*10); g.stroke(); }
          else if(u.type==="cam"){ g.globalAlpha=0.5; g.lineWidth=0.4; g.beginPath(); g.arc(u.x,u.y,u.r||70,0,7); g.stroke(); g.globalAlpha=1; } }
        const txt=(SH[ag]||ag)+":"+(u.n||u.type).slice(0,5)+(u.t>=0?"@"+Math.round(u.t):"")+(u.bs?"*":"")+(u.top?"^":"")+" "+Math.round(lx)+","+Math.round(ly);
        g.font="700 4.5px system-ui"; g.textAlign="left"; let ty=ly+2; while(LB.some(b=>Math.abs(b[0]-lx)<40&&Math.abs(b[1]-ty)<5)) ty+=5.2; LB.push([lx,ty]); g.fillStyle="rgba(0,0,0,.6)"; g.fillRect(lx+4,ty-4.2,g.measureText(txt).width+2,5.4); g.fillStyle=col; g.fillText(txt,lx+5,ty); } } }
  for(const k in DEF_POST){ const q=DEF_POST[k]; g.strokeStyle="#3ec7c2"; g.lineWidth=0.6; g.strokeRect(q.x-3,q.y-3,6,6); g.fillStyle="#3ec7c2"; g.font="600 4px system-ui"; g.textAlign="center"; g.fillText(k,q.x,q.y+8); }
  g.font="500 4px system-ui"; g.textAlign="left"; for(let x=Math.ceil((cx-vw/2)/20)*20;x<cx+vw/2;x+=20){ g.strokeStyle="rgba(255,255,255,"+(x%100===0?.25:.08)+")"; g.lineWidth=0.3; g.beginPath(); g.moveTo(x,cy-vh/2); g.lineTo(x,cy+vh/2); g.stroke(); if(x%40===0){ g.fillStyle="#9f9"; g.fillText(x,x+1,cy-vh/2+5); } }
  for(let y=Math.ceil((cy-vh/2)/20)*20;y<cy+vh/2;y+=20){ g.strokeStyle="rgba(255,255,255,"+(y%100===0?.25:.08)+")"; g.lineWidth=0.3; g.beginPath(); g.moveTo(cx-vw/2,y); g.lineTo(cx+vw/2,y); g.stroke(); if(y%40===0){ g.fillStyle="#9f9"; g.fillText(y,cx-vw/2+1,y-1); } }
  g.restore(); document.body.innerHTML=""; document.body.style.cssText="margin:0;background:#000;overflow:auto"; document.body.appendChild(cv);
}
{ const q=new URLSearchParams(location.search); if(q.has("plcv")) setTimeout(()=>{ try{ placeSheet(q.get("plcv")); }catch(e){ const pre=document.createElement("pre"); pre.id="out"; pre.textContent="ERR "+e+"\n"+e.stack; document.body.appendChild(pre); } },400); }
// 検査用 ?kit=all|map：サイトごとのタレット・カメラの場所と、候補の箱
{ const q=new URLSearchParams(location.search); if(q.has("kit")) setTimeout(()=>{ const out={}; try{ for(const m of (q.get("kit")==="all"?MAP_ORDER:[q.get("kit")])){ useMap(m); const o=out[m]={};
    const nameAt=p=>{ let b=null,bd=1e9; for(const c of CALLOUTS||[]){ const d=Math.hypot(c[1]-p.x,c[2]-p.y); if(d<bd){bd=d;b=c[0];} } return b+(bd>30?"+"+Math.round(bd):""); };
    for(const s of Object.keys(SITE_POS)){ const S0=SITE_POS[s], E=atkEnts(s), tu=turretSpot(s), cam=camSpot(s);
      o[s]={ents:E.map(e=>e.n+" "+Math.round(e.x)+","+Math.round(e.y)),turret:tu&&[tu.x,tu.y,tu.top?"箱の上":"床",Math.round(tu.dir*57.3)+"度",nameAt(tu),"サイト中心から"+Math.round(Math.hypot(tu.x-S0.x,tu.y-S0.y)),"見える入口:"+E.filter(e=>Math.hypot(e.x-tu.x,e.y-tu.y)<=AT.turret.r&&objSees({...tu,type:"turret"},{x:e.x+e.dx*6,y:e.y+e.dy*6})).map(e=>e.n).join("/")].join(" "),
        cam:cam&&[cam.x,cam.y,nameAt(cam),"見える入口:"+E.filter(e=>Math.hypot(e.x-cam.x,e.y-cam.y)<=AT.cam.r&&wallLos(cam,{x:e.x,y:e.y})).map(e=>e.n).join("/")].join(" "),
        boxes:(OBST[m]||[]).map(b=>{ const c={x:(b[0]+b[2]+1)/2,y:(b[1]+b[3]+1)/2}, d=Math.hypot(c.x-S0.x,c.y-S0.y); if(d>75) return null; const w=snapWalk(c.x,c.y), u={x:c.x,y:c.y,top:1}; return b.join(",")+" d"+Math.round(d)+" 立つ所まで"+(w?Math.round(Math.hypot(w.x-c.x,w.y-c.y)):"-")+" 見える:"+E.filter(e=>Math.hypot(e.x-c.x,e.y-c.y)<=AT.turret.r&&topLos(u,{x:e.x+e.dx*6,y:e.y+e.dy*6})).map(e=>e.n).join("/"); }).filter(Boolean)}; } }
  }catch(e){ out.err=e.message+" "+String(e.stack).slice(0,400); }
  const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(out,null,1); document.body.appendChild(pre); },400); }
// ?plist=all|map ：全作戦の id・サイト・短い名前・正式な名前（カットインの名前の点検用）
if (new URLSearchParams(location.search).get("plist")) setTimeout(()=>{
  const which=new URLSearchParams(location.search).get("plist"), out={};
  for (const m of (which==="all"?MAP_ORDER:[which])){ useMap(m);
    out[m]={atk:ATTACK_PLANS.map(p=>[p.id,p.site||"",p.fake?("fake:"+(p.fake.site||p.fake)):"",(typeof shortName==="function"?shortName(p,"atk"):""),p.name].join(" | ")),
            def:DEF_PLANS.map(p=>[p.id,"","",(typeof shortName==="function"?shortName(p,"def"):""),p.name].join(" | "))}; }
  document.body.innerHTML="<pre id=out></pre>"; document.getElementById("out").textContent=JSON.stringify(out,null,1);
},400);
// ?postlos=all|map ：守りの持ち場（t=0 と t=12）から、担当サイトの攻めの入口が1つも見えない選手を出す（箱を足した後の点検用）
if (new URLSearchParams(location.search).get("postlos")) setTimeout(()=>{
  const which=new URLSearchParams(location.search).get("postlos"), out={};
  for (const m of (which==="all"?MAP_ORDER:[which])){ useMap(m); const rows=[], bad=[];
    for (const dp of DEF_PLANS){ const r=buildRound(ATTACK_PLANS[0],dp,lineupFor(),30);
      for (const p of r.players.filter(x=>x.team==="def"&&SITE_POS[x.area])){ const E=trapEntrances().filter(e=>e.site===p.area&&e.kind!=="ct");
        for (const t of [0,12]){ const q=posRaw(p,t,r), see=E.filter(e=>wallLos(q,{x:e.x+e.dx*6,y:e.y+e.dy*6})||wallLos(q,{x:e.x-e.dx*10,y:e.y-e.dy*10})).map(e=>e.n);
          const row=[dp.id,p.id,p.ag,p.area,"t"+t,Math.round(q.x)+","+Math.round(q.y),"見える:"+(see.join("/")||"なし")].join("|"); rows.push(row); if(!see.length) bad.push(row); } } }
    out[m]={n:rows.length,bad,rows:which==="all"?undefined:rows}; }
  document.body.innerHTML="<pre id=out></pre>"; document.getElementById("out").textContent=JSON.stringify(out,null,1);
},400);

// ?zchk=all|map：攻めが準備中に止まる場所（zoneEdge）が、バリアの線の近くかを確かめる。行き先は各レーンの経由点・中央
{ const q=new URLSearchParams(location.search); if(q.has("zchk")) setTimeout(()=>{ const out={}; const ids=q.get("zchk")==="all"?MAP_ORDER:[q.get("zchk")];
  for(const id of ids){ useMap(id); const m=MAPS[id]; if(m.custom||!m.barriers){ out[id]="no barriers"; continue; } const sp={x:m.atkSpawn[0],y:m.atkSpawn[1]}, rows=[];
    const dSeg=(p,b)=>{ const vx=b[2]-b[0], vy=b[3]-b[1], L=vx*vx+vy*vy||1, t=Math.max(0,Math.min(1,((p.x-b[0])*vx+(p.y-b[1])*vy)/L)); return Math.hypot(p.x-(b[0]+vx*t),p.y-(b[1]+vy*t)); };
    const tg=[]; for(const s in m.lanes) for(const l of m.lanes[s]) tg.push([s+":"+l[0],{x:l[1],y:l[2]}]); if(m.mid) tg.push(["mid",{x:m.mid[0],y:m.mid[1]}]); for(const s in m.sites) tg.push(["site"+s,{x:m.sites[s][0],y:m.sites[s][1]}]);
    for(const [n,t] of tg){ const e=zoneEdge(sp,t); if(!e){ rows.push(n+" none"); continue; } const d=Math.min(...m.barriers.map(b=>dSeg(e,b))); rows.push(`${n} stop${Math.round(e.x)},${Math.round(e.y)} bar${Math.round(d)}${inAtkZone(t.x,t.y)?" (行き先がバリアの内側)":d>16?" FAR":""}`); }
    out[id]=rows; }
  document.body.innerHTML="<pre id=out>"+JSON.stringify(out,null,1)+"</pre>"; },300); }
