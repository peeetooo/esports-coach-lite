// ===== 開発用：スキル配置ツール（tool.html だけに入る。ゲーム本体の index.html には入らない） =====
// ===== スキル配置ツール：攻め（サイトごと）と守り（作戦ごと）のスキルの場所を地図で決める。変更はすぐ保存され、次の試合から使う =====
const UKEY="ecl_util_v1";
const UT={smoke:{n:"スモーク",c:"#c9b8f0",r:23,i:"煙"},recon:{n:"索敵",c:"#ff6a6a",r:55,i:"索"},flash:{n:"フラッシュ",c:"#fff5a0",r:32,i:"閃"},stun:{n:"スタン",c:"#ffd23c",r:22,i:"揺"},molly:{n:"範囲ダメージ",c:"#ff7a30",r:17,i:"炎"},trap:{n:"センサー",c:"#ffffff",r:9,i:"罠"},cam:{n:"カメラ",c:"#7cc8ff",r:9,i:"目"}};
const UTABS=[["atk","A","攻め A"],["atk","B","攻め B"],["def","std","守り 標準"],["def","A","守り A厚め"],["def","B","守り B厚め"]];
const USLOTS={atk:[["smoke1","smoke","スモーク1","入る2秒前にスモーク役が投げる"],["smoke2","smoke","スモーク2","入る1.5秒前にスモーク役が投げる"],["smoke3","smoke","スモーク3","入る1秒前にスモーク役が投げる"],["recon","recon","索敵","入る3秒前にイニシエーターが使う"],["flash","flash","フラッシュ","入る瞬間にイニシエーターが投げる"],["stun","stun","スタン","入る直前に投げる"],["molly","molly","範囲ダメージ","ボムを設置した後、解除を止めるために使う"],["trap","trap","センサー","序盤に裏からの敵を見張る（速攻の時は置かない）"]],
  def:[["smoke","smoke","スモーク","開始9秒にスモーク役が入口をふさぐ"],["trap","trap","センサー","開始前にセンチネルが置く"],["cam","cam","カメラ","開始前にセンチネルが置く"],["recon","recon","索敵","開始10秒にイニシエーターが使う"]]};
const AREA_JA={A:"A側",B:"B側",M:"ミッド"};
let UTS={tab:0,slot:null};
const UBASE=JSON.parse(JSON.stringify(MAPS.arcade.util||{atk:{},def:{}})); // ゲームに組み込み済みの配置
const utilLoad=()=>{ try{ return JSON.parse(localStorage.getItem(UKEY)||"null")||JSON.parse(JSON.stringify(UBASE)); }catch(e){ return JSON.parse(JSON.stringify(UBASE)); } };
function applyUtil(U){ const m=MAPS.arcade; m.util=U||utilLoad(); m._udef=null; delete m._plans; useMap("arcade"); }
function utilSave(U){ try{ localStorage.setItem(UKEY,JSON.stringify(U)); }catch(e){} applyUtil(U); }
function utilTool(){
  if (MAP.id!=="arcade") useMap("arcade");
  const m=MAPS.arcade, U=utilLoad(), [side,key,tabN]=UTABS[UTS.tab], slots=USLOTS[side], D=(m._udef=m._udef||utilDef(m)), ar=side==="def"?D.area[key]||{}:{};
  if (!slots.some(x=>x[0]===UTS.slot)) UTS.slot=slots[0][0];
  const cur=k=>{ const u=((U[side]||{})[key]||{})[k]; return u===0?{st:"off"}:u?{st:"user",x:u[0],y:u[1]}:D[side][key][k]?{st:"auto",x:D[side][key][k][0],y:D[side][key][k][1]}:{st:"off"}; };
  const lab=([k,ty,n])=>side==="def"&&ar[k]?`${n}（${AREA_JA[ar[k]]||ar[k]}）`:n;
  const mk=slots.map(sl=>{ const [k,ty]=sl, c=cur(k); if(c.st==="off") return ""; const T=UT[ty], dia=Math.max(T.r*2,18);
    return `<span class="umk ${c.st} ${k===UTS.slot?"sel":""}" data-umk="${k}" style="left:${c.x/7}%;top:${c.y/5.6}%;width:${dia/7}%;--c:${T.c}"><i>${T.i}${/\d$/.test(k)?k.slice(-1):""}</i></span>`; }).join("");
  const sel=slots.find(x=>x[0]===UTS.slot), sc=cur(UTS.slot);
  screen(`<div class="gtop"><b>スキル配置ツール</b><span>${esc(m.name)}</span></div>
    <div class="utabs">${UTABS.map((t,i)=>`<button data-ut="${i}" class="${i===UTS.tab?"on":""}">${t[2]}</button>`).join("")}</div>
    <div class="umap" id="umap"><img src="${m.img}" alt="" draggable="false">${mk}</div>
    <div class="uchips">${slots.map(sl=>{ const [k,ty]=sl, c=cur(k); return `<button data-us="${k}" class="${k===UTS.slot?"on":""} ${c.st}"><i style="background:${UT[ty].c}">${UT[ty].i}</i><b>${lab(sl)}</b><small>${c.st==="user"?"指定":c.st==="auto"?"自動":"使わない"}</small></button>`; }).join("")}</div>
    <div class="uhelp"><b>${lab(sel)}</b>：${sel[3]}。${sc.st==="off"?"今は使いません。":sc.st==="auto"?"今は自動の場所（点線）。":"指定した場所（実線）を使います。"}地図をタップするとそこに置きます。</div>
    <div class="ubtns"><button id="uAuto">自動に戻す</button><button id="uOff">使わない</button><button id="uDemo" class="pri">1ラウンド見る</button><button id="uExp">書き出す</button></div>
    <div class="gfoot"><button id="uReset">全部自動に戻す</button><button id="uBase">ゲームの今の配置に戻す</button></div>`,true);
  const set=v=>{ ((U[side]=U[side]||{})[key]=U[side][key]||{}); if(v===undefined) delete U[side][key][UTS.slot]; else U[side][key][UTS.slot]=v; utilSave(U); utilTool(); };
  document.querySelectorAll("[data-ut]").forEach(b=>b.onclick=()=>{ UTS.tab=+b.dataset.ut; UTS.slot=null; utilTool(); });
  document.querySelectorAll("[data-us]").forEach(b=>b.onclick=()=>{ UTS.slot=b.dataset.us; utilTool(); });
  document.querySelectorAll("[data-umk]").forEach(b=>b.onclick=e=>{ e.stopPropagation(); UTS.slot=b.dataset.umk; utilTool(); });
  $("umap").onclick=e=>{ const R=$("umap").getBoundingClientRect(), x=(e.clientX-R.left)/R.width*700, y=(e.clientY-R.top)/R.height*560, q=snapWalk(x,y); set([Math.round(q.x),Math.round(q.y)]); };
  $("uAuto").onclick=()=>set(undefined); $("uOff").onclick=()=>set(0);
  $("uDemo").onclick=utilDemo; $("uBase").onclick=()=>{ try{ localStorage.removeItem(UKEY); }catch(e){} applyUtil(); utilTool(); };
  $("uReset").onclick=()=>{ modal(`<h3>全部自動に戻しますか？</h3><p>指定した場所はすべて消えます。</p><div class="grow2"><button class="gbtn" id="mNo">やめる</button><button class="gbtn pri" id="mYes">戻す</button></div>`); $("mNo").onclick=closeModal; $("mYes").onclick=()=>{ closeModal(); utilSave({atk:{},def:{}}); utilTool(); }; };
  $("uExp").onclick=()=>{ const txt=JSON.stringify(U); modal(`<h3>配置を書き出す</h3><p>下の文字を全部コピーして、Claudeとのチャットに貼ってください。ゲームの試合に組み込みます。</p><textarea id="uTxt" readonly style="width:100%;height:120px;font-size:11px;background:#0b0d11;color:var(--text);border:1px solid var(--line);border-radius:8px;padding:6px">${esc(txt)}</textarea><div class="grow2"><button class="gbtn" id="mNo">閉じる</button><button class="gbtn pri" id="uCopy">コピー</button></div>`);
    $("mNo").onclick=closeModal; $("uCopy").onclick=()=>{ const t=$("uTxt"); t.select(); let ok=false; try{ ok=document.execCommand("copy"); }catch(e){} if(navigator.clipboard) navigator.clipboard.writeText(txt).then(()=>{ $("uCopy").textContent="コピーしました"; }).catch(()=>{}); if(ok) $("uCopy").textContent="コピーしました"; }; };
}
// 配置を確かめる：お金がそろった3ラウンド目を1回だけ、その作戦で見る
function utilDemo(){
  const [side,key]=UTABS[UTS.tab]; applyUtil(); useMap("arcade");
  const team=(nm0,base)=>{ const usedN=new Set(), usedF=new Set(); return {name:nm0,players:AGK.map(ag=>genPlayer(ag,base,usedN,usedF)),igl:1}; };
  const mine=G&&G.players&&G.players.length===5&&G.players.every(Boolean);
  const my=mine?{name:G.team,players:G.players,igl:iglIdx()}:team("自チーム",55), op=team("練習相手",mine?Math.round(avgOf(G.players)):55);
  op.players.forEach(p=>{ p.face={s:1,i:p.face.i%32}; });
  const M=mtNew("arcade",{atk:AGK.slice(),def:AGK.slice()}); M.n=2; for(const T of ["X","Y"]) for(const k in M.cr[T]) M.cr[T][k]=9000;
  const atkT=mtSide(3), me=side==="atk"?atkT:(atkT==="X"?"Y":"X");
  GM=mkGM(my,op,80,me); GM.M=S.match=M; GM.mood=50; GM.all=true; GM.demo={side,key};
  S.mode="sim"; S.view="all"; S.opt.paths=false; S.playing=false;
  show("gmatch"); $("gtick").innerHTML=""; $("galive").innerHTML=""; hudBtns(); nextRound();
}
function demoEnd(){
  const r=GM.r, won=r&&r.mt.res.win===r.meSide, side=GM.demo.side; S.playing=false;
  modal(`<h3>${side==="atk"?(won?"攻め成功":"攻め失敗"):(won?"守り成功":"守り失敗")}</h3><p>${esc(r?r.mt.res.why:"")}</p><p class="muted">同じ配置でも、相手の動きや撃ち合いで毎回結果は変わります。</p><div class="grow2"><button class="gbtn" id="mBack">ツールに戻る</button><button class="gbtn pri" id="mAgain">もう一度見る</button></div>`);
  $("mBack").onclick=()=>{ closeModal(); GM=null; utilTool(); }; $("mAgain").onclick=()=>{ closeModal(); GM=null; utilDemo(); };
}
// 試し見：作戦を固定し、1ラウンドで止める
{ const _mp=mtPick; mtPick=function(M,aT,dT,eA,eD){ const pk=_mp(M,aT,dT,eA,eD); if(GM&&GM.demo&&M===GM.M){ const D0=GM.demo;
    if(D0.side==="atk"&&aT===GM.me) pk.ap=ATTACK_PLANS.find(p=>p.id===`arcade_exec_${D0.key}`)||pk.ap; if(D0.side==="def"&&dT===GM.me) pk.dp=DEF_PLANS.find(p=>catD(p)===D0.key)||pk.dp; } return pk; }; }
{ const _nr=nextRound; nextRound=function(){ if(GM&&GM.demo&&GM.demo.done) return demoEnd(); return _nr(); }; }
{ const _fr=finishRound; finishRound=function(w){ const D0=GM&&GM.demo; _fr(w); if(D0) D0.done=1; }; }
// 起動したらツールを開く
{ const _gb=gameBoot; gameBoot=function(){ _gb(); applyUtil(); utilTool(); }; }
{ const st=document.createElement("style"); st.textContent=`.utabs{display:flex;gap:4px;overflow-x:auto}.utabs button{flex:1 0 auto;padding:6px 8px;border-radius:999px;border:1px solid var(--line);background:#161a23;color:var(--muted);font-size:12px;font-weight:800}.utabs button.on{background:var(--acc);color:#111;border-color:var(--acc)}
.umap{position:relative;width:100%;aspect-ratio:700/560;border-radius:10px;overflow:hidden;background:#0b0d11;touch-action:manipulation;flex:none}.umap img{width:100%;height:100%;display:block;pointer-events:none;user-select:none}
.umk{pointer-events:none;position:absolute;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;border:2px solid var(--c);background:color-mix(in srgb,var(--c) 28%,transparent);display:flex;align-items:center;justify-content:center;min-width:16px}
.umk.auto{border-style:dashed;opacity:.7;background:color-mix(in srgb,var(--c) 12%,transparent)}.umk.sel{box-shadow:0 0 0 2px #fff,0 0 12px var(--c);z-index:2;opacity:1}
.umk i{pointer-events:auto;padding:3px;font-style:normal;font-size:10px;font-weight:800;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000;white-space:nowrap}
.uchips{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;flex:none}.uchips button{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;column-gap:4px;align-items:center;text-align:left;padding:4px 4px;border-radius:9px;border:1px solid var(--line);background:#161a23;color:var(--text);min-width:0}
.uchips button.on{border-color:var(--acc);background:#2a2412}.uchips i{grid-row:1/3;font-style:normal;width:20px;height:20px;border-radius:50%;color:#111;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center}
.uchips b{font-size:10px;white-space:nowrap;overflow:hidden;max-width:100%}.uchips small{font-size:9px;color:var(--muted)}.uchips .user small{color:#4ade80}.uchips .off{opacity:.55}
.uhelp{font-size:11.5px;line-height:1.5;color:var(--muted);flex:none}.uhelp b{color:var(--text)}.ubtns{display:grid;grid-template-columns:1fr 1fr 1.3fr 1fr;gap:4px;flex:none}.ubtns button{padding:9px 2px;border-radius:9px;border:1px solid var(--line);background:#1d2330;color:var(--text);font-size:12px;font-weight:800}.ubtns button.pri{background:var(--acc);color:#111;border-color:var(--acc)}.fit .umap{flex:0 1 auto;min-height:0;width:auto;max-width:100%;align-self:center}`; document.head.appendChild(st); }
