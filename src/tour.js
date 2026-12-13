// ===== 画面の使い方（初めての人向けの案内）=====
// 作戦を選んで始めた直後に1回だけ、画面の各部分を順に光らせて短く説明する。メニューの「画面の使い方」から何度でも見られる。
const TKEY="valo-sim-pro-tour";
const TOUR={on:false,i:0,steps:[],wasPlaying:false};
function tourSteps(mode){
  const mob=matchMedia(MOBQ).matches;
  const el=(m,d)=>()=>$(mob?m:d);
  const zoom=mob?"2本指で広げると拡大できます。":"ホイールで拡大できます。";
  const common=[
    {t:()=>$("btnPlay"),h:"再生 / 一時停止",b:"押すと試合が進みます。"},
    {t:()=>$("tl"),h:"タイムライン",b:"タップした時刻に飛べます。赤い所はボム設置後。"},
  ];
  if (mode==="macro") return [
    {t:()=>$("map"),h:"地図",b:"選んだチーム5人の動きとスキルが流れます。選手をタップするとその人だけ詳しく出ます。"+zoom,pad:-10},
    ...common,
    {t:()=>$("mSideAtk").parentElement,h:"攻め / 守り",b:"見るチームを切り替えます。守りは地図が守り側の向きになります。"},
    {t:()=>$("mPlanBtn"),h:"作戦を選ぶ",b:"作戦の一覧に戻って選び直せます。"},
    {t:()=>$("mScenWrap"),h:"攻めが来るサイト",b:"守りのときは、攻めがどこに来た場合の動きかを選べます。",only:()=>S.mSide==="def"},
    {t:el("tabL","mLeft"),h:"役割",b:"5人それぞれの役割です。"},
    {t:el("tabR","mSteps"),h:"やること",b:"いつ・どこへ・何を使うかが時間順に出ます。"},
    {t:el("tabV","btnView"),h:"表示",b:"ズームやルート表示などの切り替え。"},
    {t:el("tabM","btnMenu"),h:"メニュー",b:"この説明は「画面の使い方」からもう一度見られます。"},
  ];
  return [
    {t:()=>$("map"),h:"地図",b:"10人が作戦どおりに動き、スキルや撃ち合いまで自動で進みます。"+zoom,pad:-10},
    ...common,
    {t:()=>$("phChips"),h:"展開",b:"準備・序盤・中盤・終盤へ一気に飛べます。"},
    {t:()=>$("btnMacro"),h:"作戦を選ぶ",b:"攻めと守りの作戦を選び直せます。"},
    {t:()=>$("modeMacro"),h:"マクロモード",b:"片方のチームの立ち回りだけを、やること付きで見られます。"},
    {t:el("tabL","atkList"),h:"選手",b:"選手を選ぶと、その人のルートとスキルが出ます。"},
    {t:el("tabR","btnEdit"),h:"編集",b:"スキルの位置や時間、メモを変えられます。地図の選手はドラッグで動かせます。"},
    {t:el("tabV","btnView"),h:"表示",b:"攻め / 守りの視点や、表示の切り替え。"},
    {t:el("tabM","btnMenu"),h:"メニュー",b:"ラウンドの管理やキャラ管理。この説明は「画面の使い方」からもう一度見られます。"},
  ];
}
function tourVisible(e){ if(!e) return false; const r=e.getBoundingClientRect(); return r.width>4&&r.height>4&&r.bottom>0&&r.top<innerHeight&&r.left>=-2&&r.right<=innerWidth+2&&getComputedStyle(e).visibility!=="hidden"; }
function startTour(){
  cutHide();
  const mode=S.mode==="macro"?"macro":"sim";
  document.querySelectorAll(".pop.open").forEach(p=>p.classList.remove("open"));
  TOUR.steps=tourSteps(mode).filter(s=>(!s.only||s.only())&&s.t&&tourVisible(s.t()));
  if (!TOUR.steps.length) return;
  hideHint(); TOUR.on=true; TOUR.i=0; TOUR.mode=mode; TOUR.wasPlaying=S.playing; S.playing=false;
  $("tour").classList.add("open"); showTour();
}
function endTour(){
  TOUR.on=false; $("tour").classList.remove("open");
  const d=LS(TKEY)||{}; d[TOUR.mode]=1; LS(TKEY,d);
  if (TOUR.wasPlaying){ S.playing=true; last=performance.now(); }
}
function showTour(){
  const st=TOUR.steps[TOUR.i], e=st.t(); if(!e) return tourNext();
  const r=e.getBoundingClientRect(), pad=st.pad??4, W=innerWidth, H=innerHeight;
  const x=Math.max(2,r.left-pad), y=Math.max(2,r.top-pad), w=Math.min(W-4,r.right+pad)-x, h=Math.min(H-4,r.bottom+pad)-y;
  const sp=$("tourSpot"); Object.assign(sp.style,{left:x+"px",top:y+"px",width:w+"px",height:h+"px"});
  const n=TOUR.steps.length, last=TOUR.i===n-1;
  $("tourBub").innerHTML=`<div class="tbh"><b>${esc(st.h)}</b><span>${TOUR.i+1} / ${n}</span></div><p>${esc(st.b)}</p>
    <div class="tbb">${last?"":`<button class="ghost" id="tourSkip">とばす</button>`}<span class="grow"></span>${TOUR.i?`<button class="ghost" id="tourPrev">戻る</button>`:""}<button class="primary" id="tourNext">${last?"はじめる":"次へ"}</button></div>`;
  // 吹き出しは対象の下、入らなければ上、大きい対象（地図）は中に置く
  const bub=$("tourBub"), bw=Math.min(320,W-24); bub.style.width=bw+"px";
  const bh=bub.offsetHeight, below=y+h+10, above=y-10-bh;
  let by=below+bh<=H-8?below:above>=8?above:Math.max(8,Math.min(H-bh-8,y+h-bh-16));
  let bx=Math.max(12,Math.min(W-bw-12,r.left+r.width/2-bw/2));
  Object.assign(bub.style,{left:bx+"px",top:by+"px"});
  const sk=$("tourSkip"); if(sk) sk.onclick=endTour;
  const pv=$("tourPrev"); if(pv) pv.onclick=()=>{ TOUR.i--; showTour(); };
  $("tourNext").onclick=tourNext;
}
function tourNext(){ if(TOUR.i>=TOUR.steps.length-1) return endTour(); TOUR.i++; showTour(); }
addEventListener("resize",()=>{ if(TOUR.on) showTour(); });
addEventListener("keydown",e=>{ if(!TOUR.on) return; if(e.key==="Escape") endTour(); else if(e.key==="Enter"||e.key==="ArrowRight"){ e.preventDefault(); tourNext(); } },true);
$("tour").addEventListener("click",e=>{ if(e.target.id==="tour"||e.target.id==="tourSpot") e.stopPropagation(); });
$("btnTour").onclick=()=>setTimeout(startTour,60);
// 作戦を選んで始めたら、そのモードで初めてのときだけ案内する
{ const orig=startFromIntro;
  startFromIntro=function(){ orig(); const d=LS(TKEY)||{}, m=S.mode==="macro"?"macro":"sim"; if(!d[m]){ TOUR.pending=true; setTimeout(()=>{ TOUR.pending=false; if(!$("intro").classList.contains("open")) startTour(); },350); } }; }
{ const orig=startMatchFromIntro; // 1試合通しで始めた時も同じ
  startMatchFromIntro=function(){ orig(); const d=LS(TKEY)||{}; if(!d.sim){ TOUR.pending=true; setTimeout(()=>{ TOUR.pending=false; if(!$("intro").classList.contains("open")) startTour(); },350); } }; }
$("introNext").onclick=introNext;
{ const q=new URLSearchParams(location.search); if(q.has("tour")) setTimeout(()=>{ startTour(); for(let i=0;i<+q.get("tour");i++) tourNext(); },300); }
