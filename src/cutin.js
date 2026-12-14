// ===== 作戦の短い名前と、ラウンド開始のカットイン =====
// 本人指定（12-12）：ラウンドが始まる時に攻めと守りの作戦名をそれぞれ出す。名前は「デフォルト」「AフェイクB」のように短く
// 短い名前は作戦カードの題・上のボタン・カットインで共通。正式な長い名前は作戦の詳細パネルに出す
const SHORT={
  a_exec_cfake:"CフェイクA", a_brush:"Bラッシュ", a_csplit:"Cスプリット", a_asplit:"Aスプリット", a_afake_c:"AフェイクC", a_crush_drone:"Cラッシュ",
  a_arush:"Aラッシュ", a_cgz_along4:"Aロング4人", a_cgz_crush_ult:"Cラッシュ＋ウルト", a_cgz_ashow_c:"Aを見せてC", a_cgz_midwait:"ミッド待ち",
  d_std:"デフォルト", d_garage:"中央プッシュ", d_along:"Aプッシュ", d_bempty:"A・C厚め", d_clong:"Cロングプッシュ", d_fl_b3:"B厚め", d_fl_midop:"ミッドオペ", d_cgz_any:"バランス",
  split_a_mid_asplit:"中央からA", split_a_b_split:"Bスプリット", split_a_a_main:"Aエグゼ", split_a_b_rush:"Bラッシュ", split_a_bshow_a:"BフェイクA", split_d_esp:"デフォルト", split_d_b3:"B3人",
  bind_a_a_bath:"Aスプリット", bind_a_b_window:"Bスプリット", bind_a_fake_b:"AフェイクB", bind_a_a_fast2:"A同時ラッシュ", bind_a_b_fast2:"B同時ラッシュ", bind_a_read:"待って決める", bind_d_en:"デフォルト", bind_d_push_b:"Bロングプッシュ",
  ascent_a_mid_bsplit:"中央からB", ascent_a_a_exec:"Aエグゼ", ascent_a_b_main:"Bラッシュ", ascent_d_en:"デフォルト",
  breeze_a_a_split:"Aスプリット", breeze_a_b_split:"Bスプリット", breeze_a_b_exec:"Bエグゼ", breeze_d_en:"デフォルト",
  fracture_a_a_main:"Aエグゼ", fracture_a_b_split:"Bスプリット", fracture_a_b_main:"Bラッシュ", fracture_a_a_zip:"Aジップ挟み", fracture_d_sk:"デフォルト",
  pearl_a_a_split:"Aスプリット", pearl_a_a_main:"Aエグゼ", pearl_a_b_split:"Bスプリット", pearl_d_oe:"デフォルト",
  lotus_a_a_lobby:"Aエグゼ", lotus_a_b_exec:"Bエグゼ", lotus_a_c_exec:"Cエグゼ", lotus_a_ashow_b:"AフェイクB", lotus_a_cshow_a:"CフェイクA", lotus_a_a_rush:"Aラッシュ", lotus_d_oe:"デフォルト",
  sunset_a_mid_bsplit:"中央からB", sunset_a_a_exec:"Aエグゼ", sunset_a_b_fast:"Bラッシュ", sunset_a_ashow_b:"AフェイクB", sunset_a_a_wait3:"A3方向", sunset_d_en:"デフォルト", sunset_d_mid2:"中央2人",
  abyss_a_a_split:"Aスプリット", abyss_a_b_split:"Bスプリット", abyss_a_a_main:"Aラッシュ", abyss_a_ashow_b:"AフェイクB", abyss_a_read:"待って決める", abyss_a_a_slow5:"遅いA", abyss_d_sk:"デフォルト", abyss_d_b3:"B3人", abyss_d_alink:"Aリンク置き"
};
function shortName(p){ if(!p) return ""; if(p.short) return p.short; if(SHORT[p.id]) return SHORT[p.id]; let m;
  if ((m=/_exec_([A-C])$/.exec(p.id))) return "デフォルト"+m[1];
  if ((m=/_rush_([A-C])$/.exec(p.id))) return m[1]+"ラッシュ";
  if ((m=/_fake_([A-C])$/.exec(p.id))) return (p.fake&&p.fake.site?p.fake.site+"フェイク":"フェイク")+m[1];
  if (/_d_std$/.test(p.id)) return "2-1-2";
  if ((m=/_d_stack_([A-C])$/.exec(p.id))) return m[1]+"厚め";
  return String(p.name||"").replace(/（自動）/g,"").split(/[（(]/)[0].trim(); }
// ラウンドの名前が自動のまま（作戦名 × 作戦名）なら、短い名前で返す。本人が付けた名前はそのまま
function planLabel(r){ if(!r||!r.plan) return ""; const a=ATTACK_PLANS.find(p=>p.id===r.plan.atk), d=DEF_PLANS.find(p=>p.id===r.plan.def);
  if (!a||!d||(r.name&&r.name!==`${a.name} × ${d.name}`)) return ""; return `${shortName(a)} × ${shortName(d)}`; }

/* CUT（出したかどうかの状態）は app.js の先頭側で定義。印の一言（stance.js の noteBadges）はカットインが出ている間は待つ */
function cutRows(){
  if (S.mode==="macro"){ const r=S.mrd, side=S.mSide, p=r&&(side==="atk"?r._ap:r._dp); return p?[{side,name:shortName(p)}]:[]; }
  const r=R(); if(!r||!r.plan) return []; const a=ATTACK_PLANS.find(p=>p.id===r.plan.atk), d=DEF_PLANS.find(p=>p.id===r.plan.def); if(!a||!d) return [];
  const rows=[{side:"atk",name:shortName(a),rand:r.rand==="atk"},{side:"def",name:shortName(d),rand:r.rand==="def"}];
  /* 上下は地図の選手の位置に合わせる（12-13 本人「攻めと守り上下逆にして選手の位置に合わせよう」）：画面の上にいるチームを上の段に。ふつうは守りが上・攻めが下、守り視点（180度回転）では逆 */
  const ay=SPAWN_ATK.reduce((s,q)=>s+q[1],0)/SPAWN_ATK.length, dy=SPAWN_DEF.reduce((s,q)=>s+q[1],0)/SPAWN_DEF.length, atkLow=(ay>dy)!==flipView();
  return atkLow?rows.reverse():rows; }
const CUT_MS=3600; /* 出している時間。12-13 本人「もう少し長くてもいい」→ 2.1秒から3.6秒へ */
function cutShow(keep){ const rows=cutRows(); if(!rows.length) return;
  let e=$("cutin"); if(!e){ e=document.createElement("div"); e.id="cutin"; (document.querySelector("main")||document.body).appendChild(e); }
  e.innerHTML=rows.map(x=>`<div class="cu ${x.side==="atk"?"a":"d"}"><i>${x.side==="atk"?"攻め":"守り"}</i><b>${esc(x.name)}</b>${x.rand?"<s>ランダム</s>":""}</div>`).join("");
  e.classList.remove("on"); void e.offsetWidth; e.classList.add("on"); clearTimeout(CUT.h); CUT.until=performance.now()+(keep?0:CUT_MS+300); if(!keep) CUT.h=setTimeout(()=>e.classList.remove("on"),CUT_MS); }
function cutHide(){ const e=$("cutin"); if(e){ e.classList.remove("on"); clearTimeout(CUT.h); } CUT.until=0; }
// 毎フレーム呼ぶ（loop）。再生がラウンドの頭から始まった時に1回だけ出す。案内（ツアー）やはじめの画面が出ている間は待つ
function cutTick(){
  if (!S.playing){ CUT.was=false; return; }
  if (TOUR.on||TOUR.pending||$("intro").classList.contains("open")){ CUT.was=false; return; }
  const started=!CUT.was; CUT.was=true;
  const r=S.mode==="macro"?null:R(), st=(r&&r.startT!=null)?r.startT:(r&&r.mt&&r.mt.n>1)?Math.max(T0(),-6):T0(); /* r.startT：ゲーム（game.js）は準備を飛ばして途中の時刻から再生するので、そこを頭とみなす */
  const key=[S.mode,MAP.id,S.ri,S.mode==="macro"?S.mSide+"|"+S.mPlan[S.mSide]+"|"+S.mScen:(r&&r.plan?r.plan.atk+"|"+r.plan.def+"|"+(r.mt?r.mt.n:""):"")].join("|");
  if (S.t>st+1){ CUT.key=key; if(CUT.until&&S.t>st+16) cutHide(); /* 出ている間に先へ飛ばしたら消す（結果のカードに重なっていた） */ return; }
  if (!started&&key===CUT.key) return;
  CUT.key=key; cutShow(); }
{ const q=new URLSearchParams(location.search); if(q.has("cut")) setTimeout(()=>cutShow(true),200); }
