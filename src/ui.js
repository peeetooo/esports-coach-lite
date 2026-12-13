// ===== 画面の整理：ポップオーバー・編集パネル・ヘルプ =====
{
  const pops=[...document.querySelectorAll("[data-pop]")];
  const closeAll=except=>pops.forEach(b=>{ if(b!==except){ b.classList.remove("open"); $(b.dataset.pop).classList.remove("open"); } });
  pops.forEach(b=>b.onclick=e=>{ e.stopPropagation(); const p=$(b.dataset.pop), open=!p.classList.contains("open"); closeAll(b); p.classList.toggle("open",open); b.classList.toggle("open",open); });
  document.querySelectorAll(".pop").forEach(p=>p.addEventListener("click",e=>e.stopPropagation()));
  document.addEventListener("click",()=>closeAll());
  document.addEventListener("keydown",e=>{ if(e.key==="Escape") closeAll(); });
  // メニュー内のボタンは押したら閉じる（削除の確認と名前入力は除く）
  ["btnNewRound","btnDupRound","btnAgents","btnExport","btnImport","btnMemo","btnHelp","btnIntro","btnPlanDetail","btnTour"].forEach(id=>$(id).addEventListener("click",()=>closeAll()));
  const setEdit=on=>{ document.body.classList.toggle("edit",on); $("btnEdit").classList.toggle("open",on); resize(); };
  $("btnEdit").onclick=()=>setEdit(!document.body.classList.contains("edit"));
  $("btnEditClose").onclick=()=>setEdit(false);
  $("btnMemo").onclick=()=>openDlg($("tplMemo").innerHTML);
  $("btnHelp").onclick=()=>openDlg($("tplHelp").innerHTML);
  const q=new URLSearchParams(location.search); if (q.has("edit")) setEdit(true); if (q.get("pop")) setTimeout(()=>$(q.get("pop")).classList.add("open"),50);
}
// ===== スマホ：下のタブ・シート・ピンチズーム =====
{
  const B=document.body, mob=()=>matchMedia(MOBQ).matches;
  const setSheet=w=>{ B.classList.toggle("sheet-l",w==="l"); B.classList.toggle("sheet-r",w==="r"); $("tabL").classList.toggle("open",w==="l"); $("tabR").classList.toggle("open",w==="r"); };
  const closePops=()=>document.querySelectorAll(".pop.open").forEach(p=>p.classList.remove("open"));
  $("tabL").onclick=e=>{ e.stopPropagation(); closePops(); setSheet(B.classList.contains("sheet-l")?null:"l"); };
  $("tabR").onclick=e=>{ e.stopPropagation(); closePops(); const on=!B.classList.contains("sheet-r"); setSheet(on?"r":null); if(S.mode!=="macro"){ B.classList.toggle("edit",on); } };
  const popTab=(id,btn)=>e=>{ e.stopPropagation(); setSheet(null); const p=$(id), open=!p.classList.contains("open"); closePops(); p.classList.toggle("open",open); btn.classList.toggle("open",open); };
  $("tabV").onclick=popTab("popView",$("tabV")); $("tabM").onclick=popTab("popMenu",$("tabM"));
  document.addEventListener("click",()=>{ $("tabV").classList.remove("open"); $("tabM").classList.remove("open"); });
  document.querySelectorAll(".sheet-x").forEach(b=>b.onclick=()=>setSheet(null));
  $("btnEditClose").addEventListener("click",()=>setSheet(null));
  $("modeSim").addEventListener("click",()=>setSheet(null)); $("modeMacro").addEventListener("click",()=>setSheet(null));
  if (mob()){ S.size=Math.max(S.size,22); $("optSize").value=S.size; }
  const q=new URLSearchParams(location.search); if(q.get("sheet")) setTimeout(()=>setSheet(q.get("sheet")),60);

  // ピンチで拡大・2本指で移動。マクロモードとズーム中の空き地は1本指でも移動
  const pts=new Map(); let pinch=null, pan=null;
  const zoomed=()=>{ B.classList.toggle("zoomed",UZ.k>1.01||Math.abs(UZ.x)+Math.abs(UZ.y)>2); };
  const reset=()=>{ UZ.k=1; UZ.x=0; UZ.y=0; zoomed(); draw(); };
  $("btnZoomReset").onclick=reset;
  const rel=e=>{ const b=cv.getBoundingClientRect(); return {x:e.clientX-b.left,y:e.clientY-b.top}; };
  const startPinch=()=>{ const [a,b]=[...pts.values()]; const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    pinch={d0:Math.hypot(a.x-b.x,a.y-b.y)||1,k0:UZ.k,base:{x:cam.w/2+(mid.x-cam.w/2-UZ.x)/UZ.k,y:cam.h/2+(mid.y-cam.h/2-UZ.y)/UZ.k}}; };
  let lastTap=0;
  cv.addEventListener("pointerdown",e=>{
    pts.set(e.pointerId,rel(e));
    if (pts.size===2){ S.drag=null; S.draft=null; pan=null; startPinch(); e.stopImmediatePropagation(); return; }
    if (pts.size>2){ e.stopImmediatePropagation(); return; }
    const now=performance.now(); if(e.pointerType==="touch"&&now-lastTap<300&&UZ.k>1.01){ reset(); lastTap=0; e.stopImmediatePropagation(); return; } lastTap=now;
    const free=S.mode==="macro"||(S.tool==="move"&&UZ.k>1.01&&!hitPlayer(mouse(e)));
    pan=free?{s:rel(e),x0:UZ.x,y0:UZ.y,on:false}:null;
    if (S.mode==="macro") e.stopImmediatePropagation(); // マクロは指を離したときに選手を選ぶ（パンと区別）
  },{capture:true});
  cv.addEventListener("pointermove",e=>{
    if(!pts.has(e.pointerId)) return; pts.set(e.pointerId,rel(e));
    if (pinch&&pts.size>=2){ e.stopImmediatePropagation(); const [a,b]=[...pts.values()], mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      UZ.k=Math.max(1,Math.min(5,pinch.k0*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d0));
      UZ.x=mid.x-cam.w/2-(pinch.base.x-cam.w/2)*UZ.k; UZ.y=mid.y-cam.h/2-(pinch.base.y-cam.h/2)*UZ.k;
      if(UZ.k===1){UZ.x=0;UZ.y=0;} zoomed(); draw(); return; }
    if (pan){ const p=rel(e), dx=p.x-pan.s.x, dy=p.y-pan.s.y; if(!pan.on&&Math.hypot(dx,dy)>6) pan.on=true;
      if(pan.on&&UZ.k>1.01){ UZ.x=pan.x0+dx; UZ.y=pan.y0+dy; zoomed(); draw(); e.stopImmediatePropagation(); } }
  },{capture:true});
  const up=e=>{ pts.delete(e.pointerId); if(pinch){ if(pts.size<2) pinch=null; e.stopImmediatePropagation(); return; }
    if (S.mode==="macro"&&pan&&!pan.on&&e.type==="pointerup"){ const p=hitPlayer(mouse(e)); S.sel=p&&S.sel!==p.id?p.id:null; cam.snap=true; renderMacro(); draw(); }
    pan=null; };
  cv.addEventListener("pointerup",up,{capture:true}); cv.addEventListener("pointercancel",up,{capture:true});
  // PCではホイールで拡大縮小
  cv.addEventListener("wheel",e=>{ e.preventDefault(); const p=rel(e), base={x:cam.w/2+(p.x-cam.w/2-UZ.x)/UZ.k,y:cam.h/2+(p.y-cam.h/2-UZ.y)/UZ.k};
    UZ.k=Math.max(1,Math.min(5,UZ.k*Math.exp(-e.deltaY*0.0015))); UZ.x=p.x-cam.w/2-(base.x-cam.w/2)*UZ.k; UZ.y=p.y-cam.h/2-(base.y-cam.h/2)*UZ.k; if(UZ.k===1){UZ.x=0;UZ.y=0;} zoomed(); draw(); },{passive:false});
  $("mapSel").addEventListener("change",reset);
  window.addEventListener("resize",()=>{ if(!mob()) setSheet(null); });
  if(q.get("uz")){ UZ.k=+q.get("uz"); UZ.x=+(q.get("uzx")||0); UZ.y=+(q.get("uzy")||0); zoomed(); }
}
