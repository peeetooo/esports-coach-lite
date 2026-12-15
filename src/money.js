// ===== 資金：1試合＝1か月。試合のあとに月末の収支を出す =====
// 単位は万円。支出は選手の給料（＋ゲーミングハウスの家賃、ブートキャンプ代）。収入はスポンサー料（人気で増える）、賞金、案件
// 赤字（所持金がマイナス）の間は練習の伸びが半分になり、ボードに資金調達のマスが増える。年末までマイナスだと給料の高い選手が1人離れる
const MONEY0=300, FAME0=10;
const MK={sponsor0:80, sponsorFame:2, prize:[30,70,150], clear:[100,250], champ:1000, rent:80, houseInit:50, camp:200, devCost:[100,250,500], devK:0.1, campK:1.8, campCond:1.3, redK:0.5};
// 選手が欲しがる給料（月、万円）：総合40で20万円、10上がるごとに約2倍
const wantOf=p=>Math.max(15,Math.round(20*Math.pow(1.06,rating(p)-40)/5)*5);
const salOf=p=>p.sal??(p.sal=wantOf(p));
const yen=v=>`${v<0?"−":""}${Math.abs(Math.round(v)).toLocaleString()}万円`;
const yenHtml=v=>`<b style="color:${v<0?"#ff6b6b":"#ffd36b"}">${yen(v)}</b>`;
const fameOf=()=>G.fame??(G.fame=FAME0);
const addFame=v=>{ G.fame=clamp(fameOf()+v,0,100); };
const FAME_JA=f=>f>=80?"世界的":f>=60?"大人気":f>=40?"人気":f>=20?"注目株":"無名";
const sponsorAmt=()=>MK.sponsor0+Math.round(MK.sponsorFame*fameOf());
const monthOf=()=>G.stage*3+G.mi+1;
const isRed=()=>(G.money??0)<0;
// 古いセーブにも資金を足す
function moneyInit(){ if(G.money==null) G.money=MONEY0; fameOf(); G.dev=G.dev||0; G.mEarn=G.mEarn||0; roster().forEach(salOf); }
// 練習の効果にかける倍率：デバイス、ブートキャンプ、赤字
const pracK=()=>(1+MK.devK*(G.dev||0))*(G.camp?MK.campK:1)*(isRed()?MK.redK:1);
const salTotal=()=>roster().reduce((s,p)=>s+salOf(p),0);

// ---- 案件カード：練習の代わりにお金と人気を稼ぐ ----
const JOBS={stream:{n:"配信",c:-3}, ad:{n:"広告撮影",c:-4}, show:{n:"イベント出演",c:-6}};
const jobMoney=(k,n)=>{ const m=CARD_M[n]; return k==="stream"?Math.round(15*m+fameOf()/4):k==="ad"?Math.round(45*m):Math.round(10*m); };
const jobFame=(k,n)=>k==="stream"?Math.round(1*CARD_M[n]):k==="show"?Math.round(4*CARD_M[n]):0;
const jobDesc=c=>`${yenHtml(jobMoney(c.k,c.n))}${jobFame(c.k,c.n)?`<br>人気 ${"↑".repeat(Math.min(3,Math.ceil(jobFame(c.k,c.n)/3)))}`:""}${c.k==="show"?"<br>雰囲気↑":""}<br>練習なし`;
function doJob(c){ const v=jobMoney(c.k,c.n); G.money+=v; G.mEarn=(G.mEarn||0)+v; addFame(jobFame(c.k,c.n)); if(c.k==="show") addMood(3);
  return c.k==="stream"?`みんなで配信をして ${yen(v)} を稼ぎました。`:c.k==="ad"?`スポンサーの広告撮影で ${yen(v)} を稼ぎました。`:`イベントに出演して ${yen(v)}。ファンが増えました。`; }

// ---- ボード：資金調達マスとスカウトマス ----
function moneyBoard(){
  if (isRed()) G.board=G.board.map((t,i)=>i<BOARD_N-1&&["none","plus","sp","cond"].includes(t)&&Math.random()<0.6?"fund":t);
  if (Math.random()<0.35){ const c=G.board.map((t,i)=>i>0&&i<BOARD_N-1&&t!=="fund"?i:-1).filter(i=>i>=0); if(c.length) G.board[pick(c)]="scout"; }
}
function fundSquare(d,msg){
  const kind=pick([["配信",40],["広告撮影",60],["イベント出演",35]]), v=kind[1]+Math.round(fameOf()/2)+rnd(-5,10);
  G.money+=v; G.mEarn=(G.mEarn||0)+v; addFame(1); addCond(-4);
  hub(d,msg+`<br><b style="color:${SQ.fund.c}">資金調達のマス</b>：選手みんなで${kind[0]}をして ${yen(v)} を集めました。${isRed()?"まだ赤字です。":"赤字を抜けました！"}`);
}

// ---- 月末の収支 ----
function monthEnd(done){
  const P=G.pend||{}, win=G.hist.length&&G.hist[G.hist.length-1].win, st=G.stage;
  const inc=[["スポンサー料",sponsorAmt()]];
  if (win) inc.push(["賞金（勝利）",MK.prize[st]]);
  if (P.next==="clear") inc.push([`${STAGES[st].name} 突破ボーナス`,MK.clear[st]]);
  if (P.next==="champ") inc.push(["世界一の賞金",MK.champ]);
  const off=G.offer; if (off&&off.st===st&&(P.next==="clear"||P.next==="champ")){ inc.push([`${off.co} の成功報酬`,off.amt]); G.offer=null; }
  if (off&&P.next==="out"){ G.offer=null; }
  if (G.mEarn) inc.push(["案件・資金調達",G.mEarn]);
  const out=[["選手の給料",salTotal()]];
  if (G.house) out.push(["ゲーミングハウス家賃",MK.rent]);
  if (G.camp) out.push(["ブートキャンプ",MK.camp]);
  const sum=L=>L.reduce((s,x)=>s+x[1],0), was=G.money, net=sum(inc)-G.mEarn-sum(out); // 案件のお金はもう入っているので残高の計算では足さない
  G.money=was+net; G.mEarn=0; G.camp=false;
  win?addFame(P.next==="champ"?15:P.next==="clear"?6:2):addFame(-1);
  gsave(); if (AUTO) return done();
  const rows=(L,sg)=>L.map(([k,v])=>`<tr><td>${k}</td><td style="text-align:right;color:${sg>0?"#7be3a0":"#ff8a8a"}">${sg>0?"+":"−"}${yen(v)}</td></tr>`).join("");
  const bal=sum(inc)-sum(out);
  screen(`<div class="gtop"><b>${monthOf()}月の収支</b><span>${G.year||1}年目</span></div>
    <div class="gcard"><table class="gres gmoney">${rows(inc,1)}${rows(out,-1)}
      <tr class="gsum"><td>今月の収支</td><td style="text-align:right">${bal>=0?"+":""}${yenHtml(bal)}</td></tr>
      <tr class="gsum"><td>所持金</td><td style="text-align:right">${yenHtml(G.money)}</td></tr></table></div>
    <div class="gcard glog">${G.money<0?`<b style="color:#ff6b6b">赤字です。</b>プラスに戻るまで練習の伸びが半分になり、資金調達のマスが増えます。年末までに戻せないと、給料が払えず選手が1人チームを離れます。`
      :bal<0?"今月は赤字でしたが、まだ貯金があります。案件カードで稼ぐのも手です。":"今月は黒字です。余ったお金は「投資」でデバイスやゲーミングハウスに使えます。"}<br>チームの人気：<b>${FAME_JA(fameOf())}</b>（来月のスポンサー料 ${yen(sponsorAmt())}）</div>
    <div style="flex:1"></div><button class="gbtn pri" id="gNext">次へ</button>`);
  if (G.money<0) sfx("bad"); else if (bal>0) sfx("up");
  $("gNext").onclick=done;
}
// 年末（敗退時）に赤字なら、給料のいちばん高い選手が離れる。借金はスポンサーに頭を下げて整理する
function yearEndMoney(){
  if (!isRed()) return null;
  const all=roster(); if (all.length<=1) return null;
  const p=all.slice().sort((a,b)=>salOf(b)-salOf(a))[0];
  const i=G.players.indexOf(p); if(i>=0) G.players[i]=null; else G.bench.splice(G.bench.indexOf(p),1);
  const h=G.house; G.money=0; G.house=false; gsave();
  return `給料が払えず、<b>${esc(p.name)}</b>（月${yen(salOf(p))}）がチームを離れました。借金はスポンサーに頭を下げて整理しました${h?"。ゲーミングハウスも引き払いました":""}。`;
}

// ---- 投資：デバイス、ゲーミングハウス、ブートキャンプ ----
function investView(back){
  const dl=G.dev||0, pc=MK.devCost[dl], atStart=G.pos<0;
  const row=(id,title,desc,btn,ok)=>`<div class="gcard ginv"><b>${title}</b><small>${desc}</small><button class="gbtn sm ${ok?"pri":""}" id="${id}" ${ok?"":"disabled"}>${btn}</button></div>`;
  modal(`<h3>投資</h3><p class="muted">所持金 ${yenHtml(G.money)}　毎月の給料 ${yen(salTotal())}${G.house?`＋家賃 ${yen(MK.rent)}`:""}</p>
    ${row("iDev",`デバイス強化 Lv${dl}${dl<3?` → ${dl+1}`:"（最大）"}`,`練習の伸びが +${MK.devK*100}% ずつ上がります（今 +${dl*MK.devK*100}%）。1回払い。`,dl<3?`${yen(pc)} で強化`:"最大です",dl<3&&G.money>=pc)}
    ${G.house?row("iHouse","ゲーミングハウス（契約中）",`家賃 月${yen(MK.rent)}。体調の戻りが良く、雰囲気も上がります。ブートキャンプができます。`,"解約する",true)
      :row("iHouse","ゲーミングハウス",`家賃 月${yen(MK.rent)}（初期費用 ${yen(MK.houseInit)}）。休養とリフレッシュの回復が増え、試合の疲れも軽くなります。ブートキャンプの条件です。`,`${yen(MK.houseInit)} で借りる`,G.money>=MK.houseInit+MK.rent)}
    ${G.camp?row("iCamp","ブートキャンプ（今月実施中）","この月の練習の伸びが大きくなっています。そのぶん疲れやすいです。","実施中",false)
      :row("iCamp","ブートキャンプ",`1か月、選手がハウスに泊まり込みます。練習の伸びが約${MK.campK}倍、特訓のマスも増えますが、疲れやすくなります。月末に ${yen(MK.camp)}。${G.house?"":"<br>※ゲーミングハウスが必要です。"}${atStart?"":"<br>※月のはじめ（スタート地点）でだけ申し込めます。"}`,`今月やる（${yen(MK.camp)}）`,G.house&&atStart&&G.money>=MK.camp)}
    <button class="gbtn sm" id="mNo">閉じる</button>`);
  $("mNo").onclick=()=>{ closeModal(); back(); };
  $("iDev").onclick=()=>{ if(dl>=3||G.money<pc) return; G.money-=pc; G.dev=dl+1; sfx("big"); gsave(); investView(back); };
  $("iHouse").onclick=()=>{ if(G.house){ G.house=false; G.camp=false; } else { if(G.money<MK.houseInit+MK.rent) return; G.money-=MK.houseInit; G.house=true; addMood(6); sfx("big"); } gsave(); investView(back); };
  $("iCamp").onclick=()=>{ if(!G.house||!atStart||G.camp) return; G.camp=true; for(let n=0;n<2;n++){ const c=G.board.map((t,i)=>i>0&&i<BOARD_N-1&&(t==="none"||t==="minus")?i:-1).filter(i=>i>=0); if(c.length) G.board[pick(c)]="sp"; } sfx("big"); confetti(50); gsave(); investView(back); };
}

// ---- スポンサーの話（出来事マス）：条件つきの成功報酬か、少なめの前金か ----
const SPONSORS=["ネオフィジー","カゼキリ電機","ミナモ食品","ヒカリ通信","ソラマチ飲料","クロガネ工業","ユメノ製菓","アマツ自動車"];
function sponsorEvent(d,msg){
  const st=G.stage, big=[300,600,1200][st], pre=Math.round(big/4/10)*10, co=pick(SPONSORS), goal=st===2?"ワールドファイナルで優勝":`${STAGES[st].name}を突破`;
  const take=k=>{ let tx; if(k===0){ G.offer={st,amt:big,co}; tx=`${co} と成功報酬つきで契約しました。${goal}すれば ${yen(big)} が入ります。`; } else { G.money+=pre; G.mEarn=(G.mEarn||0)+pre; tx=`${co} から前金 ${yen(pre)} を受け取りました。`; } addFame(2); gsave(); return tx; };
  if (AUTO){ take(Math.random()<0.5?0:1); return hub(d,msg); }
  modal(`${EVH}<h3>スポンサーの話</h3><p><b>${co}</b> から契約の話が来ました。どちらにしますか？</p>
    <button class="gbtn sm" data-c="0">成功報酬　${yen(big)}<small>${goal}したら入る。ダメなら0</small></button>
    <button class="gbtn sm" data-c="1">前金　${yen(pre)}<small>今すぐ確実にもらえる</small></button>`); tapGuard();
  document.querySelectorAll("#gmbody [data-c]").forEach(b=>b.onclick=()=>{ const tx=take(+b.dataset.c); modal(`${EVH}<h3>スポンサーの話</h3><p>${tx}</p><button class="gbtn pri" id="mOk">OK</button>`); $("mOk").onclick=()=>{ closeModal(); hub(d,msg); }; });
}

// ---- スカウト：相手チームのエースに給料を提示しておくと、年末のトライアウトに来てくれることがある ----
// 実在の人の名前は、本人の許可をもらったものだけをここに入れる（{name, ag:ロールの役, p:総合の目安}）。空なら出てこない
const LEGENDS=["メイ","エース","クルズ","シュガゼロ","アカメ","アブソル","ラズ","デップ","ネス","ショータ","テンズ"].map((name,i)=>({name,p:68+(i*7)%7}));
const OFFER_K=[0.8,1,1.3], OFFER_P=[0.2,0.4,0.65], TRY_P=[0.45,0.75,0.95];
const offerAmts=p=>OFFER_K.map(k=>Math.max(10,Math.round(wantOf(p)*k/5)*5));
const scoutProb=(s,k)=>clamp(OFFER_P[k]+(s.tries>1?0.15:0)+fameOf()/400,0.05,0.95);
const feelTxt=x=>x>=0.7?`<b style="color:#7be3a0">好感触</b>`:x>=0.4?`<b style="color:#ffd36b">迷っている</b>`:`<b style="color:#ff8a8a">厳しそう</b>`;
function scoutTeams(){ // 今の大会と次の大会のチームから3つ
  const pool=[]; for(let s=Math.max(0,G.stage-1);s<=Math.min(2,G.stage+1);s++) for(let m=0;m<3;m++) pool.push([s,m]);
  return pool.sort(()=>Math.random()-0.5).slice(0,3).map(([s,m])=>{ const t=oppTeam(s,m), ace=t.players.slice().sort((a,b)=>rating(b)-rating(a))[0];
    const key=`${G.year||1}:${t.name}`; const p={ag:ace.ag,name:ace.name,face:ace.face,ch:MY_CH[ace.ag],c:2,per:pick(Object.keys(PERS)),form:0,ab:[],aim:ace.aim,sense:ace.sense,skill:ace.skill,mental:ace.mental};
    let k2=key; if (LEGENDS.length&&Math.random()<0.1){ const L=pick(LEGENDS); p.name=L.name; p.ag=L.ag||p.ag; for(const [k] of STATS) p[k]=clamp(Math.max(L.p,t.p+6)+rnd(-3,3),5,95); p.legend=1; k2=`${G.year||1}:L:${L.name}`; }
    return {key:k2,team:t.name,tp:t.p,p}; });
}
function scoutSquare(d,msg){
  G.scout=G.scout||[]; const head=`<b style="color:${SQ.scout.c}">スカウトのマス</b>：`;
  if (AUTO) return hub(d,msg);
  const teams=scoutTeams();
  const list=()=>modal(`<div class="gevh" style="background:${SQ.scout.c}"><i>${SQ.scout.i}</i>スカウト</div><h3>どのエースに声をかけますか？</h3><p class="muted">1人に1回アピールできます。提示した給料が高いほど、年末のトライアウトに来てくれやすくなります。同じ選手には2回まで。</p>
    ${teams.map((t,n)=>{ const s=G.scout.find(x=>x.key===t.key), done=s&&s.tries>=2;
      return `<button class="gbtn sm gcand cmp" data-t="${n}" ${done?"disabled":""}><span class="who">${faceTok(t.p.face,ROLE_COL[CHAR_OF[t.p.ag]],"m")}<span><b>${esc(t.p.name)}</b>${t.p.legend?`<em style="color:#ffd36b">レジェンド</em>`:""}<em style="color:#9fd0ff">${ROLE_JA[t.p.ag]}</em><small>${esc(t.team)}（チーム総合 ${grade(t.tp)}）${s?`<br>交渉 ${s.tries}/2回　前回 月${yen(s.offer)}・${feelTxt(s.prob)}`:""}</small></span><u>${grHtml(rating(t.p))}</u></span>${stLine(t.p)}${sameRoleTxt(t.p)}</button>`; }).join("")}
    <button class="gbtn sm" id="mNo" style="background:none;border:none;color:var(--muted)">今回は見送る</button>`);
  const offer=t=>{ const s0=G.scout.find(x=>x.key===t.key), am=offerAmts(t.p);
    modal(`<div class="gevh" style="background:${SQ.scout.c}"><i>${SQ.scout.i}</i>スカウト</div><h3>${esc(t.p.name)} に給料を提示</h3><p>希望は月 ${yen(wantOf(t.p))} くらいのようです。来てくれたら、提示した給料を2年間払います。今の給料の合計は月 ${yen(salTotal())}。</p>
      ${am.map((v,k)=>`<button class="gbtn sm" data-k="${k}" ${s0&&v<=s0.offer?"disabled":""}>月 ${yen(v)}<small>${["控えめ","希望どおり","思い切って多め"][k]}${s0&&v<=s0.offer?"（前回以下は出せない）":""}</small></button>`).join("")}
      <button class="gbtn sm" id="mBack" style="background:none;border:none;color:var(--muted)">戻る</button>`); tapGuard();
    $("mBack").onclick=list;
    document.querySelectorAll("#gmbody [data-k]").forEach(b=>b.onclick=()=>{ const k=+b.dataset.k; let s=s0; if(!s){ s={key:t.key,team:t.team,p:t.p,tries:0}; G.scout.push(s); }
      s.tries++; s.offer=am[k]; s.prob=scoutProb(s,k); gsave(); closeModal(); sfx("tap");
      hub(d,msg+`<br>${head}<b>${esc(t.p.name)}</b>（${esc(t.team)}）に月 ${yen(s.offer)} を提示しました。反応は ${feelTxt(s.prob)}。来てくれるかは年末のトライアウトで分かります。`); }); };
  list(); $("mNo").onclick=()=>{ closeModal(); hub(d,msg+`<br>${head}今回は見送りました。`); };
  document.querySelectorAll("#gmbody [data-t]").forEach(b=>b.onclick=()=>offer(teams[+b.dataset.t]));
}
// トライアウトの候補にスカウトした選手を足す（来てくれると決まった選手だけ、★スカウトの印つき）
function scoutJoiners(usedN){ const out=[]; for(const s of G.scout||[]){ if(Math.random()<s.prob&&!usedN.has(s.p.name)){ const p=JSON.parse(JSON.stringify(s.p)); p.sal=s.offer; p.scouted=1; p.ok=1; out.push(p); usedN.add(p.name); } } G.scout=[]; return out; }
// トライアウトでふつうの候補を取る時：給料を3択で提示して、来てくれるかが決まる
function tryoutOffer(p,done){
  const am=offerAmts(p);
  if (AUTO){ p.sal=am[1]; return done(Math.random()<TRY_P[1]); }
  modal(`<h3>${esc(p.name)} に給料を提示</h3><p>希望は月 ${yen(wantOf(p))} くらいです。高いほど来てくれやすくなります。決めた給料は2年間払います。<br>所持金 ${yenHtml(G.money)}・今の給料の合計 月${yen(salTotal())}</p>
    ${am.map((v,k)=>`<button class="gbtn sm" data-k="${k}">月 ${yen(v)}<small>${["控えめ（来てくれるかは五分五分）","希望どおり（たぶん来てくれる）","多め（ほぼ確実）"][k]}</small></button>`).join("")}
    <button class="gbtn sm" id="mNo" style="background:none;border:none;color:var(--muted)">やめる</button>`); tapGuard();
  $("mNo").onclick=()=>{ closeModal(); done(null); };
  document.querySelectorAll("#gmbody [data-k]").forEach(b=>b.onclick=()=>{ const k=+b.dataset.k; closeModal(); p.sal=am[k]; done(Math.random()<clamp(TRY_P[k]+fameOf()/1000,0,0.99)); });
}
