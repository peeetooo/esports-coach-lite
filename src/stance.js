// ===== 撃ち合いの姿勢：強気（前に出て撃ち合う）／慎重（死なないよう無理に撃ち合わない）=====
// 作戦から決まる分（planStance）と、試合中の判断で変わる分（p._stD：セーブ・下がる・リテイク突入・エントリー・解除止め）がある。
// 撃ち合いへの影響（brain.js）：強気が絡むと撃ち合いが早く始まる、慎重は遠くの撃ち合いを避け、見合っても撃ち合いが始まりにくい。
const AGG_DEF=/押し上げ|早押さえ|Push|戦って渡さない|遅らせる|切る（開始時/;
function planStance(r){
  const out={}; const add=(p,t0,t1,s)=>{ if(t1>t0) (out[p.id]=out[p.id]||[]).push({t0,t1,s}); };
  const ap=r.plan&&planById(r.plan.atk), dp=r.plan&&planById(r.plan.def); if(!ap||!dp) return out;
  const P=ap.plant.t, E=ap.exec, END=999, A=r.players.filter(p=>p.team==="atk"), D=r.players.filter(p=>p.team==="def");
  const rush=E<=12||/速攻|ラッシュ|5人/.test(ap.name);
  const sp=SITE_POS[ap.site]||ap.plant, dAt=(p,t)=>{ const q=posRaw(p,t,r); return Math.hypot(q.x-sp.x,q.y-sp.y); };
  const ds=A.map(p=>dAt(p,E+2)), sorted=[...ds].sort((a,b)=>a-b);
  A.forEach((p,i)=>{
    const lurk=p.lurk?true:!rush&&ds[i]>220&&sorted[2]<170&&ds[i]===sorted[sorted.length-1];
    if (lurk) add(p,5,E+10,"cau");                          // 潜伏：見つからずに情報と裏取り
    else if (rush) add(p,E-3,P,"agg");                       // 速攻：全員で前に出る
    else if (p.role==="デュエリスト") add(p,E-2,P,"agg");     // エントリー
    add(p,P+1,END,"cau");                                    // 設置後は時間を使う（解除を止める時だけ前へ）
  });
  const aggPlan=AGG_DEF.test(dp.name+(dp.desc||"")), cnt={};
  D.forEach(p=>{ if(p.area) cnt[p.area]=(cnt[p.area]||0)+1; });
  D.forEach(p=>{
    const early=p.keys.filter(k=>!k.rot&&k.t>-5&&k.t<35);
    if (aggPlan&&early.length) add(p,early[0].t-2,early[early.length-1].t+5,"agg"); // 押し上げ・早押さえ
    else if (p.area&&SITE_POS[p.area]&&cnt[p.area]===1) add(p,-30,P,"cau"); // 1人で守るサイト：情報を取って生き残る
  });
  return out;
}
function stanceAt(p,t,r){
  const dyn=p._stD; if(dyn) for(let i=dyn.length-1;i>=0;i--){ const w=dyn[i]; if(t>=w.t0&&t<w.t1) return w.s; }
  const pl=(r._stP||(hidS(r,"_stP",planStance(r)),r._stP))[p.id]; if(!pl) return null;
  for(let i=pl.length-1;i>=0;i--){ const w=pl[i]; if(t>=w.t0&&t<w.t1) return w.s; }
  return null;
}
function stanceSet(p,t0,t1,s){ if(!p._stD) hidS(p,"_stD",[]); p._stD.push({t0,t1,s}); }

// ===== 印の意味：初めて見えた時に一言だけ出す =====
const SEEN_KEY="valo-sim-pro-seen2";
const BADGE_HELP={agg:"前に出て撃ち合う",cau:"死なないよう無理に撃ち合わない",ult:"ウルトで撃ち合いが強い",buffed:"スキルで撃ち合いが強い",flashed:"フラッシュで目が見えない",stunned:"スタンで照準がぶれる",
  slowed:"足が遅い",suppressed:"スキルが使えない",burning:"燃える範囲にいる",revealed:"位置が敵にばれている",healing:"回復中",nearsight:"視界が狭い"};
const HINT={q:[],shown:null,seen:LS(SEEN_KEY)||{},focus:null};
// 初めての印：その選手の所へ寄って、しばらくゆっくり再生しながら一言出す
function noteBadges(kinds,pid){
  if (!S.playing||TOUR.on||TOUR.pending||document.querySelector("#intro.open,#tour.open")) return;
  if (performance.now()<CUT.until) return; /* 作戦名のカットインが出ている間は重ねない（消えた後の次のフレームで出る） */
  for (const k of kinds){ if(HINT.seen[k]||!BADGE_HELP[k]||HINT.q.some(e=>e.k===k)||HINT.shown===k) continue; HINT.q.push({k,pid}); }
  if (!HINT.shown&&HINT.q.length) showHint(HINT.q.shift());
}
function hintFocus(){ const f=HINT.focus; if(!f||performance.now()>f.until) return null;
  const p=R().players.find(x=>x.id===f.pid); if(!p) return null; const q=posAt(p,S.t); return {x:q.x,y:q.y,span:170}; }
function showHint(e){
  const k=e.k; HINT.shown=k; HINT.seen[k]=1; LS(SEEN_KEY,HINT.seen); HINT.focus={pid:e.pid,until:performance.now()+2600};
  const el=$("hint"), b=BADGE[k]; el.innerHTML=`<span class="hb" style="color:${b[1]}">${esc(b[0])}</span>${esc(BADGE_HELP[k])}`; el.classList.add("on");
  clearTimeout(showHint.h); showHint.h=setTimeout(()=>{ el.classList.remove("on"); HINT.shown=null; HINT.focus=null; cam.snap=false; setTimeout(()=>{ if(!HINT.shown&&HINT.q.length) showHint(HINT.q.shift()); },250); },2600); // 待っている間に別の所で先に出されて列が空になっていることがある（空のまま出そうとしてエラーになっていた）
}
// 説明（はじめのスライド・画面の使い方・印の一言）を初めての状態に戻す
$("btnResetHelp").onclick=()=>{ try{ ["valo-sim-pro-intro","valo-sim-pro-tour",SEEN_KEY].forEach(k=>localStorage.removeItem(k)); }catch(e){}
  HINT.seen={}; HINT.q=[]; document.querySelectorAll(".pop.open").forEach(p=>p.classList.remove("open")); toast("説明を初めての状態に戻しました"); setTimeout(()=>openIntro(-1),300); };
// 画面の使い方が始まる時は、出ている印の説明を引っ込める（まだ見ていない扱いに戻す）
function hideHint(){ if(HINT.shown){ delete HINT.seen[HINT.shown]; LS(SEEN_KEY,HINT.seen); } clearTimeout(showHint.h); $("hint").classList.remove("on"); HINT.shown=null; HINT.focus=null; HINT.q=[]; }
