// ===== 資金：試合は2か月に1回。毎月末に収支を出す（試合の間に1回、試合のあとに1回） =====
// 単位は万円。支出は選手の給料（＋ゲーミングハウスの家賃、ブートキャンプ代）。収入はスポンサー料（人気で増える）、賞金、案件
// 赤字（所持金がマイナス）の間は練習の伸びが3分の1になり、ボードに資金調達のマスが増える。月末に借金の利息、雰囲気と人気も落ちる。年末までマイナスだと給料の高い選手が1人（借金が大きいと2人）離れる
const MONEY0=200, FAME0=10;
const MK={sponsor0:80, sponsorFame:2, prize:[30,70,150], clear:[100,250], champ:1000, rent:80, houseInit:50, camp:150, devCost:[100,250,500], devK:0.1, campK:1.8, campCond:1.3, redK:0.33, interest:0.1, interestMin:10, redMood:-8, redFame:-2, bigDebt:-300};
// 選手が欲しがる給料（月、万円）：総合40で20万円、10上がるごとに約2倍
const wantOf=p=>Math.max(15,Math.round(20*Math.pow(1.06,rating(p)-40)/5)*5);
const salOf=p=>p.sal??(p.sal=wantOf(p));
const yen=v=>`${v<0?"−":""}${Math.abs(Math.round(v)).toLocaleString()}万円`;
const yenHtml=v=>`<b style="color:${v<0?"#ff6b6b":"#ffd36b"}">${yen(v)}</b>`;
const fameOf=()=>G.fame??(G.fame=FAME0);
const addFame=v=>{ G.fame=clamp(fameOf()+v,0,100); };
const FAME_JA=f=>f>=80?"世界的":f>=60?"大人気":f>=40?"人気":f>=20?"注目株":"無名";
const sponsorAmt=()=>MK.sponsor0+Math.round(MK.sponsorFame*fameOf());
// ---- 日付：1シーズンは1月に始まり、2か月ごとに試合（9試合で翌年6月まで）。マスに日付をふる ----
const MATCH_MON=2;
const seasonY=()=>2027+2*((G.year||1)-1); // 1シーズン1年半＋オフ半年で、次のシーズンは2年後の1月から
function boardDates(){ const m=(G.stage*3+G.mi)*MATCH_MON, s=new Date(seasonY(),m,1), e=new Date(seasonY(),m+MATCH_MON,0), days=Math.round((e-s)/864e5);
  return Array.from({length:BOARD_N},(_,i)=>new Date(seasonY(),m,1+Math.round((i+1)/BOARD_N*days))); }
const startDate=()=>new Date(seasonY(),(G.stage*3+G.mi)*MATCH_MON,1);
const dateOfPos=()=>G.pos<0?startDate():boardDates()[Math.min(BOARD_N-1,G.pos)];
const mdTxt=d=>`${d.getMonth()+1}月${d.getDate()}日`;
const monthOf=()=>dateOfPos().getMonth()+1;
// 最初の月が終わるマス（ここを越えたら1か月目の収支）
const midIdx=()=>{ const s=startDate().getMonth(); return boardDates().findIndex(d=>d.getMonth()!==s); };
const datesRow=()=>{ const ds=boardDates(); let pm=-1; return `<div class="gdates">${ds.map((d,i)=>{ const nm=d.getMonth()!==pm; pm=d.getMonth(); return `<span class="${nm?"m":""}">${nm?`${d.getMonth()+1}/`:""}${d.getDate()}</span>`; }).join("")}</div>`; };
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
function monthEnd(done,mid,quiet){ // mid＝試合の間の月末（賞金などはなし）
  const P=mid?{}:(G.pend||{}), win=!mid&&G.hist.length&&G.hist[G.hist.length-1].win, st=G.stage, mon=mid?startDate().getMonth()+1:boardDates()[BOARD_N-1].getMonth()+1;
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
  if (G.money<0) out.push(["借金の利息",Math.max(MK.interestMin,Math.round(-G.money*MK.interest))]);
  const sum=L=>L.reduce((s,x)=>s+x[1],0), was=G.money, net=sum(inc)-G.mEarn-sum(out); // 案件のお金はもう入っているので残高の計算では足さない
  G.money=was+net; G.mEarn=0; if (G.money<0){ addMood(MK.redMood); addFame(MK.redFame); } if(!mid){ G.camp=false;
  win?addFame(P.next==="champ"?15:P.next==="clear"?6:2):addFame(-1); }
  gsave(); if (AUTO||quiet) return done();
  const rows=(L,sg)=>L.map(([k,v])=>`<tr><td>${k}</td><td style="text-align:right;color:${sg>0?"#7be3a0":"#ff8a8a"}">${sg>0?"+":"−"}${yen(v)}</td></tr>`).join("");
  const bal=sum(inc)-sum(out);
  screen(`<div class="gtop"><b>${mon}月の収支</b><span>${G.year||1}年目</span></div>
    <div class="gcard"><table class="gres gmoney">${rows(inc,1)}${rows(out,-1)}
      <tr class="gsum"><td>今月の収支</td><td style="text-align:right">${bal>=0?"+":""}${yenHtml(bal)}</td></tr>
      <tr class="gsum"><td>所持金</td><td style="text-align:right">${yenHtml(G.money)}</td></tr></table></div>
    <div class="gcard glog">${G.money<0?`<b style="color:#ff6b6b">赤字です。</b>プラスに戻るまで練習の伸びが3分の1になり、毎月の利息がかかり、チームの雰囲気と人気も下がり続けます。年末までに戻せないと、給料が払えず選手がチームを離れます（借金が大きいと2人）。`
      :bal<0?"今月は赤字でしたが、まだ貯金があります。案件カードで稼ぐのも手です。":"今月は黒字です。余ったお金は「投資」でデバイスやゲーミングハウスに使えます。"}<br>チームの人気：<b>${FAME_JA(fameOf())}</b>（来月のスポンサー料 ${yen(sponsorAmt())}）</div>
    <div style="flex:1"></div><button class="gbtn pri" id="gNext">${mid?"育成にもどる":"次へ"}</button>`);
  if (G.money<0) sfx("bad"); else if (bal>0) sfx("up");
  $("gNext").onclick=done;
}
// 年末（敗退時）に赤字なら、給料のいちばん高い選手が離れる。借金はスポンサーに頭を下げて整理する
function yearEndMoney(){
  if (!isRed()) return null;
  const all=roster(); if (all.length<=1) return null;
  const n=G.money<=MK.bigDebt&&all.length>2?2:1, gone=all.slice().sort((a,b)=>salOf(b)-salOf(a)).slice(0,n);
  for (const p of gone){ const i=G.players.indexOf(p); if(i>=0) G.players[i]=null; else G.bench.splice(G.bench.indexOf(p),1); }
  const h=G.house; G.money=0; G.house=false; G.dev=Math.max(0,(G.dev||0)-1); addFame(-10); gsave();
  return `給料が払えず、${gone.map(p=>`<b>${esc(p.name)}</b>（月${yen(salOf(p))}）`).join("と")}がチームを離れました。借金はデバイスを売り、スポンサーに頭を下げて整理しました${h?"。ゲーミングハウスも引き払いました":""}。チームの評判も落ちています。`;
}

// ---- 投資：デバイス、ゲーミングハウス、ブートキャンプ ----
function investView(back){
  const dl=G.dev||0, pc=MK.devCost[dl], atStart=G.pos<0;
  const row=(id,title,desc,btn,ok)=>`<div class="gcard ginv"><b>${title}</b><small>${desc}</small><button class="gbtn sm ${ok?"pri":""}" id="${id}" ${ok?"":"disabled"}>${btn}</button></div>`;
  modal(`<h3>投資 <button class="gbtn sm" id="iHelp" style="display:inline-block;width:auto;padding:2px 10px;min-height:0;font-size:12px;margin-left:6px">お金のしくみ</button></h3><p class="muted">所持金 ${yenHtml(G.money)}　毎月の給料 ${yen(salTotal())}${G.house?`＋家賃 ${yen(MK.rent)}`:""}</p>
    ${row("iDev",`デバイス強化 Lv${dl}${dl<3?` → ${dl+1}`:"（最大）"}`,`練習の伸びが +${MK.devK*100}% ずつ上がります（今 +${dl*MK.devK*100}%）。1回払い。`,dl<3?`${yen(pc)} で強化`:"最大です",dl<3&&G.money>=pc)}
    ${G.house?row("iHouse","ゲーミングハウス（契約中）",`家賃 月${yen(MK.rent)}。体調の戻りが良く、雰囲気も上がります。ブートキャンプができます。`,"解約する",true)
      :row("iHouse","ゲーミングハウス",`家賃 月${yen(MK.rent)}（初期費用 ${yen(MK.houseInit)}）。休養とリフレッシュの回復が増え、試合の疲れも軽くなります。ブートキャンプの条件です。`,`${yen(MK.houseInit)} で借りる`,G.money>=MK.houseInit+MK.rent)}
    ${G.camp?row("iCamp","ブートキャンプ（実施中）","次の試合までの練習の伸びが大きくなっています。そのぶん疲れやすいです。","実施中",false)
      :row("iCamp","ブートキャンプ",`次の試合までの2か月、選手がハウスに泊まり込みます。練習の伸びが約${MK.campK}倍、特訓のマスも増えますが、疲れやすくなります。毎月末に ${yen(MK.camp)}。${G.house?"":"<br>※ゲーミングハウスが必要です。"}${atStart?"":"<br>※試合のあと（スタート地点）でだけ申し込めます。"}`,`やる（月${yen(MK.camp)}）`,G.house&&atStart&&G.money>=MK.camp)}
    <button class="gbtn sm" id="mNo">閉じる</button>`);
  $("mNo").onclick=()=>{ closeModal(); back(); }; $("iHelp").onclick=()=>moneyGuide(()=>investView(back));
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

// ---- お金のしくみの説明スライド（実際の画面の部品を見せながら）。最初に1回だけ自動で出る。投資の画面からも見られる ----
function moneyGuide(done,short){
  const sqs=["plus","event","none","scout","cond","plus","minus","event","sp","none","match"], ds=boardDates();
  let pm=-1; const dates=ds.map(d=>{ const nm=d.getMonth()!==pm; pm=d.getMonth(); return `<span class="${nm?"m":""}">${nm?`${d.getMonth()+1}/`:""}${d.getDate()}</span>`; }).join("");
  const board=(list,mark)=>`<div class="gboard">${list.map((t,i)=>`<i class="${t}${mark===i?" now":""}" style="background:${SQ[t].c}">${SQ[t].i}</i>`).join("")}</div><div class="gdates">${dates}</div>`;
  const card=(k,n,desc,land)=>`<div class="gbtn sm gcardbtn"><u>${n}</u><b>${CARDS[k].n}</b><small>${desc}</small><em style="background:${SQ[land].c}">→ ${SQ[land].n}</em></div>`;
  const tr=(k,v)=>`<tr><td>${k}</td><td style="text-align:right;color:${v>0?"#7be3a0":"#ff8a8a"}">${v>0?"+":"−"}${yen(Math.abs(v))}</td></tr>`;
  const P=[
    {t:"チームのお金",d:"ここからはお金のやりくりもコーチの仕事です。所持金は育成画面の右上。最初の軍資金は200万円でした。タップすると「投資」ができます。",
      ui:`<div class="grow2 gbars"><div class="gcond hi">体調<span class="gbar"><i style="width:80%"></i></span><span>80</span></div><div class="gcond hi">雰囲気<span class="gbar"><i style="width:60%"></i></span><span>良い</span></div><span class="gmoneyb">${yen(MONEY0)}</span></div>`},
    {t:"試合は2か月に1回",d:"マスの下の数字が日付です。黄色は月のはじめ。試合までに月が1回変わり、その月末と試合のあとに、毎月の収支が出ます。",
      ui:board(sqs,-1)},
    {t:"毎月の収支",d:"入るのはスポンサー料（チームの人気で増える）、勝った時の賞金、大会突破のボーナス。出ていくのは主に選手の給料です。",
      ui:`<table class="gres gmoney">${tr("スポンサー料",100)}${tr("賞金（勝利）",30)}${tr("選手の給料",-85)}<tr class="gsum"><td>所持金</td><td style="text-align:right">${yenHtml(245)}</td></tr></table>`},
    {t:"案件カードで稼ぐ",d:"手札に配信・広告撮影・イベント出演のカードが来ることがあります。練習はできませんが、お金と人気が入ります。練習か、お金か。毎回の選択です。",
      ui:`<div class="grow2 ghand">${card("ad",3,jobDesc({k:"ad",n:3}),"plus")}${card("shoot",3,`全員のエイム ${upTxt(1,3)}<br>体調 ↓↓`,"event")}</div>`},
    {t:"赤字になると",d:"所持金がマイナスの間は、練習の伸びが3分の1になり、¥の資金調達マスが増えます。月末には借金の利息がかかり、チームの雰囲気と人気も下がります。年末まで赤字のままだと、給料が払えず選手がチームを離れます（借金が大きいと2人）。",
      ui:`<div style="display:flex;justify-content:flex-end;margin-bottom:6px"><span class="gmoneyb red">${yen(-120)}</span></div>${board(["fund","event","fund","minus","fund","plus","fund","event","none","fund","match"],-1)}`},
    {t:"黒字なら投資",d:"デバイスは一度買えばずっと練習が伸びやすく。ゲーミングハウスは家賃がかかるけれど体調が戻りやすく。ハウスがあればブートキャンプで2か月一気に鍛えられます。",
      ui:`<div class="ginv"><b>デバイス強化 Lv0 → 1</b><small>練習の伸び +10%</small></div><div class="ginv"><b>ゲーミングハウス</b><small>家賃 月${yen(MK.rent)}・回復が増える</small></div><div class="ginv"><b>ブートキャンプ</b><small>練習 ×${MK.campK}・月${yen(MK.camp)}</small></div>`},
    {t:"スポンサーの話",d:"出来事のマスで、スポンサーから契約の話が来ることがあります。大会を勝ち抜いたらもらえる大きな成功報酬か、すぐもらえる前金か。チームの力と相談です。",
      ui:`<div class="gbtn sm">成功報酬　${yen(300)}<small>ジャパンカップを突破したら入る。ダメなら0</small></div><div class="gbtn sm">前金　${yen(80)}<small>今すぐ確実にもらえる</small></div>`},
    {t:"給料とスカウト",d:"「探」のマスでは、ほかのチームのエースに給料を提示できます。高いほど年末のトライアウトに来てくれやすく、来てくれた選手には★がつきます。トライアウトでも給料を提示し、決めた額を2年間払います。",
      ui:`<div class="gbtn sm">月 ${yen(40)}<small>控えめ</small></div><div class="gbtn sm">月 ${yen(50)}<small>希望どおり</small></div><div class="gbtn sm">月 ${yen(65)}<small>思い切って多め</small></div><div style="margin-top:4px;font-size:12px">トライアウトの候補：<em style="color:#1fb5a5;font-style:normal;font-weight:800">★スカウト</em></div>`}];
  if (short) [7,6,4,3].forEach(k=>P.splice(k,1)); // 1試合目のあとの説明は基本だけ。案件カード・赤字・スポンサー・スカウトは初めて起きた時に説明する
  let i=0; const show=()=>{ const x=P[i];
    modal(`<div class="gslide"><small class="muted">お金のしくみ ${i+1} / ${P.length}</small><h3>${x.t}</h3><div class="gslui">${x.ui}</div><p>${x.d}</p>
      <div class="grow2"><button class="gbtn sm" id="sPrev">${i?"前へ":"閉じる"}</button><button class="gbtn sm pri" id="sNext">${i===P.length-1?"わかった":"次へ"}</button></div></div>`);
    const fin=()=>{ closeModal(); (G.tut=G.tut||{}).money=1; gsave(); if(done) done(); };
    $("sPrev").onclick=()=>{ if(!i) return fin(); i--; show(); }; $("sNext").onclick=()=>{ if(i===P.length-1) return fin(); i++; show(); }; };
  show();
}

// 右上のお金を押してもらう案内（1試合目のあと）。押すまでほかは触れない
function moneyTap(back){
  const hl=document.querySelector(".gmoneyb"); let e=$("gtut"); if(!e){ e=document.createElement("div"); e.id="gtut"; document.body.appendChild(e); }
  if (!hl) return; hl.classList.add("gtut-hl","gtap");
  e.innerHTML=jpWrap(`<div class="box"><small>はじめての月末</small><b>チームのお金を見てみよう</b><p>試合が終わって、お金の出入りがありました。右上の <b style="color:#ffd36b">${yen(G.money)}</b> を押してください。</p></div>`);
  e.classList.add("on","tap");
  const block=ev=>{ if(e.querySelector(".box").contains(ev.target)) return; ev.preventDefault(); ev.stopPropagation();
    if (!hl.contains(ev.target)) return;
    document.removeEventListener("click",block,true); hl.classList.remove("gtut-hl","gtap"); e.classList.remove("on","tap","top");
    moneyGuide(()=>investView(back),true); };
  document.addEventListener("click",block,true);
}
