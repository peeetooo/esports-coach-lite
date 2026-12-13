// ===== スキルの出し方（仕様どおりに：使う人の位置から・届く範囲で・届くまでの時間をかけて）=====
// 1m ≒ 5.6px（ブリムストーンのスモーク半径4.15m＝23px などから合わせた縮尺）
const PX_M=5.6;
// k: self=自分の位置 / place=足元〜すぐ近くに置く / throw=投げる・撃つ（射程rng m、速さspd m/秒）/ remote=遠くに置ける（射程rng m）
//    line=使う人から伸びる（長さlen m）/ free=どこにでも置ける / wire=サイファーのワイヤー
// del=使ってから効果が出るまでの秒、dead: off=持ち主が倒れたら止まる / plus2=倒れて2秒後に消える / after=倒れた後も使える（秒）
// once=1回発動したら消える、arm=置いてから作動するまでの秒、leash=持ち主がこれ以上離れると止まる（m）
// 出典: Valorant Wiki（各エージェント・アビリティのページ）、公式パッチノート。射程・速さが載っていないものは推定（est:1）
const SKILL={
 "グラビティウェル":{k:"free",del:1.25},"ノヴァパルス":{k:"free",del:1},"ネビュラ":{k:"free",del:1},"コズミックディバイド":{k:"free",del:1},
 "アフターショック":{k:"remote",rng:12,del:1.5,est:1},"フラッシュポイント":{k:"remote",rng:20,del:0.5,est:1},"フォールトライン":{k:"line",len:50,del:1.3,est:1},"ローリングサンダー":{k:"line",len:55,del:0.6,est:1},
 "スティムビーコン":{k:"throw",rng:6,spd:15},"インセンディアリー":{k:"throw",rng:35,spd:20,est:1},"スカイスモーク":{k:"remote",rng:50,del:2},"オービタルストライク":{k:"free",del:2},
 "トレードマーク":{k:"place",rng:8,arm:2,once:1,dead:"off",est:1},"ヘッドハンター":{k:"self"},"ランデヴー":{k:"place",rng:8,est:1},"ツール・ド・フォース":{k:"self",del:2.3},
 "ピック・ミー・アップ":{k:"self",del:0.7,needKill:1},"メドル":{k:"throw",rng:25,spd:18,del:1.3,est:1},"ルース":{k:"remote",rng:60,del:1,dead:"after",after:10,est:1},"ノット・デッド・イェット":{k:"self"},
 "トラップワイヤー":{k:"wire",rng:5,len:15,del:0.7,dead:"off"},"サイバーケージ":{k:"throw",rng:12,spd:15,est:1},"スパイカメラ":{k:"place",rng:12,dead:"off",est:1},"ニューラルセフト":{k:"theft",rng:18,del:2},
 "グラヴネット":{k:"throw",rng:30,spd:18,del:0.4,est:1},"ソニックセンサー":{k:"place",rng:6,once:1,est:1},"バリアメッシュ":{k:"throw",rng:8,spd:10,del:0.5,est:1},"アナイアレーション":{k:"line",len:40,del:1.1,est:1},
 "プラウラー":{k:"drone"},"シーズ":{k:"throw",rng:30,spd:20,est:1},"ホーント":{k:"throw",rng:30,spd:20,est:1},"ナイトフォール":{k:"line",len:45,del:0.8,est:1},
 "モッシュピット":{k:"throw",rng:25,spd:18,del:0.5,est:1},"ウィングマン":{k:"drone"},"ディジー":{k:"throw",rng:30,spd:25,del:0.35,est:1},"スラッシュ":{k:"throw",rng:35,spd:8,del:0.6,est:1},
 "ストームサージ":{k:"throw",rng:25,spd:18,del:0.8,est:1},"コーヴ":{k:"throw",rng:30,spd:20,del:0.8,est:1},"ハイタイド":{k:"line",len:60},"レコニング":{k:"line",len:40,del:1,est:1},
 "コンティンジェンシー":{k:"line",len:25,est:1},"アンダーカット":{k:"line",len:40,est:1},"ダブルタップ":{k:"self",del:1},"キルコントラクト":{k:"self",del:2.9},
 "クラウドバースト":{k:"throw",rng:20,spd:15,est:1},"アップドラフト":{k:"self"},"テイルウィンド":{k:"self"},"ブレードストーム":{k:"self"},
 "FRAG/ment":{k:"throw",rng:25,spd:18,del:0.5,est:1},"FLASH/drive":{k:"throw",rng:15,spd:15,del:0.6,est:1},"ZERO/point":{k:"throw",rng:35,spd:25,del:1,est:1},"NULL/cmd":{k:"self"},
 "ナノスウォーム":{k:"throw",rng:15,spd:15,dead:"off",est:1},"アラームボット":{k:"place",rng:6,once:1,leash:40,dead:"off",est:1},"タレット":{k:"place",rng:6,leash:40,dead:"off",est:1},"ロックダウン":{k:"place",rng:4,del:13,est:1},
 "ファストレーン":{k:"line",len:35,est:1},"リレーボルト":{k:"throw",rng:20,spd:20,del:1,est:1},"ハイギア":{k:"self"},"オーバードライブ":{k:"self"},
 "シュラウドステップ":{k:"self"},"パラノイア":{k:"line",len:40,est:1},"ダークカヴァー":{k:"remote",rng:80,spd:64,del:1},"フロム・ザ・シャドウズ":{k:"self"},
 "ブレイズ":{k:"line",len:20,est:1},"カーブボール":{k:"throw",rng:6,spd:15,del:0.35,est:1},"ホットハンズ":{k:"throw",rng:20,spd:15,est:1},"ランイットバック":{k:"self"},
 "ブームボット":{k:"drone"},"ブラストパック":{k:"self"},"ペイントシェル":{k:"throw",rng:25,spd:18,del:0.5,est:1},"ショーストッパー":{k:"throw",rng:60,spd:40,del:1.4,est:1},
 "リア":{k:"throw",rng:8,spd:15,est:1},"デヴァウアー":{k:"self",needKill:1},"ディスミス":{k:"self",needKill:1},"エンプレス":{k:"self"},
 "バリアオーブ":{k:"place",rng:10},"スローオーブ":{k:"throw",rng:25,spd:18,est:1},"ヒーリングオーブ":{k:"self"},"リザレクション":{k:"place",rng:5,est:1},
 "リグロウス":{k:"self"},"トレイルブレイザー":{k:"drone"},"ガイディングライト":{k:"throw",rng:40,spd:12,del:0.5,est:1},"シーカー":{k:"self"},
 "オウルドローン":{k:"drone"},"ショックダーツ":{k:"throw",rng:50,spd:35,est:1},"リコンボルト":{k:"throw",rng:60,spd:35,est:1},"ハンターズフューリー":{k:"line",len:90,del:0.5,est:1},
 "ステルスドローン":{k:"drone"},"スペシャルデリバリー":{k:"throw",rng:30,spd:20,del:0.9,est:1},"ガイデッドサルヴォ":{k:"free",del:2.5},"アルマゲドン":{k:"free",del:3.1},
 "クロスカット":{k:"place",rng:6,est:1},"チョークホールド":{k:"throw",rng:20,spd:18,once:1,est:1},"インターセプター":{k:"place",rng:8,est:1},"エヴォリューション":{k:"self"},
 "スネークバイト":{k:"throw",rng:25,spd:18,del:0.8,est:1},"ポイズンクラウド":{k:"throw",rng:25,spd:18,dead:"plus2",est:1},"トキシックスクリーン":{k:"line",len:60,dead:"plus2",est:1},"ヴァイパーズピット":{k:"self"},
 "レイザーヴァイン":{k:"throw",rng:20,spd:18,del:0.3,est:1},"シアー":{k:"place",rng:6,del:0.8,once:1,est:1},"アークローズ":{k:"place",rng:6,del:0.5,est:1},"スチールガーデン":{k:"self",del:3.4},
 "サチュレート":{k:"throw",rng:25,spd:18,est:1},"ライトスピード":{k:"self"},"リフラクト":{k:"self"},"コンヴァージェントパス":{k:"line",len:40,del:1,est:1},
 "フェイクアウト":{k:"place",rng:2},"ブラインドサイド":{k:"throw",rng:20,spd:20,del:0.6,est:1},"ゲートクラッシュ":{k:"place",rng:6,est:1},"ディメンショナルドリフト":{k:"self"},
};
const SKILL_TYPE={smoke:{k:"remote",rng:50,del:1},flash:{k:"throw",rng:20,spd:20,del:0.5},nearsight:{k:"throw",rng:20,spd:20},molly:{k:"throw",rng:25,spd:18},stun:{k:"throw",rng:25,spd:18},
  slow:{k:"throw",rng:25,spd:18},suppress:{k:"throw",rng:20,spd:18},recon:{k:"throw",rng:40,spd:30},wall:{k:"line",len:30},trap:{k:"place",rng:6},cam:{k:"place",rng:10},turret:{k:"place",rng:6},
  slowtrap:{k:"place",rng:6},anchor:{k:"place",rng:6},decoy:{k:"place",rng:2},teleport:{k:"place",rng:6},heal:{k:"self"},revive:{k:"place",rng:5},move:{k:"self"},buff:{k:"self"},trapline:{k:"wire",rng:5,len:15}};
function skillSpec(u){ const sp={...(SKILL_TYPE[u.type]||{k:"self"}),...(SKILL[u.n]||{})}; if(u.pre){ sp.k="remote"; sp.rng=40; sp.del=0.3; delete sp.spd; } /* 先に置いてあった物を離れた所から作動させる */ return sp; }
const skillLeash=u=>{ const s=SKILL[u.n]; return s&&s.leash?s.leash*PX_M:0; };
function hidS(o,k,v){ Object.defineProperty(o,k,{value:v,writable:true,enumerable:false,configurable:true}); }
const _d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const skDelay=(sp,d)=>(sp.del||0)+(sp.spd?d/(sp.spd*PX_M):0);
// サイファーのワイヤー：その場所を通る一番短い「壁から壁」の線（最大15m）
function wireSpan(P,maxLen){
  let best=null;
  for (let a=0;a<180;a+=6){ const r=a*Math.PI/180, dx=Math.cos(r), dy=Math.sin(r); const ray=s=>{ let k=0; for(;k<=maxLen;k+=1){ if(!isWalk(P.x+dx*s*k,P.y+dy*s*k)) return k; } return Infinity; };
    const L1=ray(1), L2=ray(-1), L=L1+L2; if (L<=maxLen&&L>=14&&(!best||L<best.L)) best={L,x:P.x-dx*L2,y:P.y-dy*L2,x2:P.x+dx*L1,y2:P.y+dy*L1}; }
  return best;
}
// ワイヤーは「敵が来る道」を横切る一番狭い所に張る：敵の出撃地点から作戦の場所までの道を調べ、その道に直交する壁から壁の線を探す
function rayLen(P,dx,dy,max){ for(let k=0;k<=max;k++) if(!isWalk(P.x+dx*k,P.y+dy*k)) return k; return Infinity; }
function chokeWire(T,maxLen,team){
  const sp=team==="def"?SPAWN_ATK:SPAWN_DEF, E={x:sp.reduce((a,q)=>a+q[0],0)/sp.length,y:sp.reduce((a,q)=>a+q[1],0)/sp.length};
  const Tw=isWalk(T.x,T.y)?T:(snapWalk(T.x,T.y)||T), poly=pathBetween(E,Tw); if(!poly||poly.length<2) return null;
  const pts=[]; for(let i=1;i<poly.length;i++){ const a=poly[i-1], b=poly[i], L=Math.hypot(b.x-a.x,b.y-a.y); for(let d=0;d<L;d+=3) pts.push({x:a.x+(b.x-a.x)*d/L,y:a.y+(b.y-a.y)*d/L,dx:(b.x-a.x)/L,dy:(b.y-a.y)/L}); }
  const own=team==="def"?SPAWN_DEF:SPAWN_ATK, O={x:own.reduce((a,q)=>a+q[0],0)/own.length,y:own.reduce((a,q)=>a+q[1],0)/own.length};
  let best=null;
  for (const c of pts){ const dT=Math.hypot(c.x-Tw.x,c.y-Tw.y); if(dT>75||!isWalk(c.x,c.y)||Math.hypot(c.x-O.x,c.y-O.y)<140) continue; // 自分のスポーンのすぐ前には張らない
    for (const off of [-0.4,-0.2,0,0.2,0.4]){ const a=Math.atan2(c.dy,c.dx)+Math.PI/2+off, dx=Math.cos(a), dy=Math.sin(a);
      const L1=rayLen(c,dx,dy,maxLen), L2=rayLen(c,-dx,-dy,maxLen), L=L1+L2; if(!(L>=14&&L<=maxLen)) continue; if(isWalk(c.x+dx*(L1+3),c.y+dy*(L1+3))||isWalk(c.x-dx*(L2+3),c.y-dy*(L2+3))) continue; // 細い出っ張りではなく壁に付ける
      const sc=L+0.45*dT+Math.abs(off)*6; if(!best||sc<best.sc) best={sc,L,x:c.x-dx*L2,y:c.y-dy*L2,x2:c.x+dx*L1,y2:c.y+dy*L1}; } }
  return best;
}
// ===== センチネルの置き物（アラームボット・トラップワイヤー・トレードマーク等）はサイトの入口に =====
// 各サイトへの入り方（メイン・リンク）。攻めのスポーンからその地名を通ってサイトへ行く道で、サイトの手前の一番狭い所を「入口」とする。
// 自動だとサイトの中の箱の脇などを選んでしまう所は、地図画像で確かめた入口の線 [x1,y1,x2,y2] を直接書いた
// 種類: main＝攻めが入ってくるメインの入口 / link＝攻めが中央を取った時に入ってくる別の入口 / ct＝守り側（CT側）につながる通路。
// 守りの置き物は main か link に置く（ct には置かない：本人指摘「CT側にアラームボットを置いていた」）。攻めの設置後の見張りは link か ct（守りが戻ってくる道）
const TRAP_APPROACH={
  haven:{A:[["Aロング","main"],["A下水道","main"],["Aリンク","ct"]],B:[["中央（B手前）","main",[331,321,351,321]]],C:[["Cロング","main"],["ガレージ連絡口","main"],["Cリンク","ct"]]},
  split:{A:[["Aメイン","main",[552,312,573,312]],["Aラフター","link"]],B:[["Bガレージ","main",[69,296,100,296]],["Bタワー","link",[153,269,179,251]]]},
  bind:{A:[["Aショート","main"],["A浴場","main"]],B:[["Bロング","main",[144,286,184,286]],["Bウィンドウ","main"]]},
  ascent:{A:[["Aメイン","main"],["Aツリー","link"]],B:[["Bメイン","main"],["中央マーケット","link"]]},
  breeze:{A:[["Aショップ","main",[589,394,614,394]],["Aホール","main"],["Aスイッチ","ct"]],B:[["Bメイン","main"],["Bトンネル","link"]]},
  fracture:{A:[["Aメイン","main"],["Aドロップ","main"]],B:[["Bメイン","main"],["Bアーケード","main"]]},
  pearl:{A:[["Aメイン","main",[546,328,574,328]],["Aリンク","link"]],B:[["Bメイン","main",[60,342,116,342]],["Bリンク","link"]]},
  lotus:{A:[["A扉","main"],["Aメイン","main",[550,294,550,322]]],B:[["Bメイン","main"]],C:[["Cメイン","main"],["C扉","main"],["Cリンク","ct"]]},
  sunset:{A:[["Aメイン","main"],["Aエルボー","main"],["Aリンク","link"]],B:[["Bメイン","main",[44,420,80,420]],["Bマーケット","link",[150,363,150,389]]]},
  abyss:{A:[["Aメイン","main"],["A換気通路","link"],["Aリンク","ct"]],B:[["Bメイン","main"],["Bリンク","ct"]]}};
// ===== ウルトオーブ =====
// 公式Wiki「Orbs」：ほとんどのマップは2つで、A・B各サイトのすぐ外の通路にある（ヘイヴンとロータスは B の代わりに C の外、フラクチャーは4つ）。2秒しゃがんで取るとウルトポイント+1。
// 細かい位置は載っていないので、サイト手前の通路（メイン）の地名の位置に置いている＝推定
const ORB_AT={haven:[["A","Aロング"],["C","Cロング"]],split:[["A","Aメイン"],["B","Bガレージ"]],bind:[["A","A浴場"],["B","Bロング"]],ascent:[["A","Aメイン"],["B","Bメイン"]],breeze:[["A","Aショップ"],["B","Bメイン"]],
  fracture:[["A","Aメイン"],["A","Aドロップ"],["B","Bメイン"],["B","Bアーケード"]],pearl:[["A","Aメイン"],["B","Bメイン"]],lotus:[["A","Aメイン"],["C","Cメイン"]],sunset:[["A","Aメイン"],["B","Bメイン"]],abyss:[["A","Aメイン"],["B","Bメイン"]]};
const ORB_SRC=[{l:"VALORANT公式Wiki：Orbs（数・取り方・+1ポイント）",u:"https://wiki.playvalorant.com/en-us/Orbs"}];
const ORB_T=2, ORB_ON=!/(^|,)(orb|all)(,|$)/.test(new URLSearchParams(location.search).get("noorb")||""); // 検査用 ?noorb=orb で切って比べる
// ===== 復活（セージのリザレクション／クローヴのノット・デッド・イェット）=====
// 出典あり（VALORANT公式Wiki）：リザレクション＝7ポイント・届く距離12m・詠唱2秒・起き上がり1.3秒（その間は無敵）・体力満タン（アーマーは戻らない）。
// ノット・デッド・イェット＝8ポイント・起き上がり1.5秒・起きた後2秒まで無敵（撃てない）・その後0.8秒は撃てないが撃たれる・体力満タン・10秒以内にキルかアシストが無いと倒れる。
// 推定：クローヴが発動するまでの0.5秒、セージに起こされた後に動けるまでの0.75秒、詠唱中にセージが倒されたら中止、セージが起こしに行く距離
const REV_SRC=[{l:"VALORANT公式Wiki：Resurrection",u:"https://wiki.playvalorant.com/en-us/Resurrection"},{l:"VALORANT公式Wiki：Not Dead Yet",u:"https://wiki.playvalorant.com/en-us/Not_Dead_Yet"}];
const RES_CAST=2, RES_RISE=1.25, RES_WEAK=0.75, RES_RNG=12*PX_M, RES_GO=200, NDY_T=2, NDY_IMM=2, NDY_WEAK=0.75, NDY_NEED=10, NDY_N="ノット・デッド・イェット";
const REV_ON=!/(^|,)(rev|all)(,|$)/.test(new URLSearchParams(location.search).get("noorb")||""); // 検査用 ?noorb=rev
// 倒れている時間帯（復活した人は res.revs に {id,d,t}）。画面と検査で使う
function revSpan(c,id,t){ const L=c&&c.revs; if(!L||!L.length) return null; for(const v of L) if(v.id===id&&t>=v.d&&t<v.t) return v; return null; }
// ===== ワープ（オーメンのフロム・ザ・シャドウズ／ヨルのゲートクラッシュ・ディメンショナルドリフト）=====
// 出典あり（VALORANT公式Wiki）：フロム・ザ・シャドウズ＝7ポイント・構え1.5秒＋現れるまで2.5秒・マップのどこへでも・着地の音は22.5m・影を撃たれると元の場所へ戻る。
// ゲートクラッシュ＝2回・テレポートに1.2秒・着地の音は42.5m。ディメンショナルドリフト＝8ポイント・10秒・姿が見えず弾も当たらない・武器は使えない・戻るのに0.8秒。
// 組み立て：使いどころ（オーメン＝遠いサイトへ寄る時、ヨルのドリフト＝入る直前にサイトの奥へ、ゲートクラッシュ＝入口の先へ送って飛ぶ）
const WARP_SRC=[{l:"VALORANT公式Wiki：From the Shadows",u:"https://wiki.playvalorant.com/en-us/From_the_Shadows"},{l:"VALORANT公式Wiki：Gatecrash",u:"https://wiki.playvalorant.com/en-us/Gatecrash"},{l:"VALORANT公式Wiki：Dimensional Drift",u:"https://wiki.playvalorant.com/en-us/Dimensional_Drift"}];
const OMEN_W=1.5, OMEN_A=2.5, OMEN_SND=22.5*PX_M, WARP_MIN=330, DRIFT_T=10, DRIFT_CAST=0.5, DRIFT_EXIT=0.75, GATE_FLY=8*PX_M, GATE_TP=1.25, GATE_SND=42.5*PX_M;
const WARP_ON=!/(^|,)(warp|all)(,|$)/.test(new URLSearchParams(location.search).get("noorb")||""); // 検査用 ?noorb=warp
function immSpan(c,id,t){ const L=c&&c.imm; if(!L||!L.length) return null; for(const v of L) if(v.id===id&&t>=v.t0&&t<v.t1) return v; return null; }
const ULT_NOTE="ウルトオーブ・蘇生（セージ）・復活（クローヴ）・ワープ（オーメン、ヨル）：数・秒数・距離は公式Wikiの数字。オーブの細かい位置と、いつ使うかは組み立てです。";
const _orbMemo={};
function orbSpots(){ const key=MAP.id; if(_orbMemo[key]) return _orbMemo[key]; const out=[], ents=trapEntrances(), sp=SPAWN_ATK, E={x:sp.reduce((a,q)=>a+q[0],0)/sp.length,y:sp.reduce((a,q)=>a+q[1],0)/sp.length};
  for (const [site,nm] of ORB_AT[key]||[]){ const c=(CALLOUTS||[]).find(x=>x[0]===nm), e=ents.find(x=>x.site===site&&x.n===nm); let q=null;
    if (e){ // 入口（一番狭い所）から攻め側へ60px出た通路の中。地名の位置がそれより外にあればそちらを使う
      const poly=pathBetween({x:e.x,y:e.y},E), a=poly&&poly.length>1?pointAtDist(poly,60):null; if(a&&isWalk(a.x,a.y)) q=a;
      if (c&&isWalk(c[1],c[2])&&S0d(c,e)>=40&&S0d(c,e)<=150) q={x:c[1],y:c[2]}; }
    if (!q&&c) q=isWalk(c[1],c[2])?{x:c[1],y:c[2]}:snapWalk(c[1],c[2]);
    if (q) out.push({x:Math.round(q.x),y:Math.round(q.y),site,n:nm}); }
  return _orbMemo[key]=out; }
function S0d(c,e){ return Math.hypot(c[1]-e.x,c[2]-e.y); }
const TRAP_SRC={
  haven:[{l:"Sportskeeda: Haven Killjoy setups（Cガレージの入口・Bの入口）",u:"https://sportskeeda.com/valorant/valorant-haven-guide-best-killjoy-setups"}],
  split:[{l:"TheGlobalGaming: Cypher setups on Split（Aメイン入口・Bメイン入口・ヘブン）",u:"https://theglobalgaming.com/valorant/best-cypher-setups-split"}],
  bind:[{l:"Dot Esports: Killjoy Bind setups（Aショート・フッカー下）",u:"https://dotesports.com/valorant/news/best-killjoy-bind-setups-in-valorant"}],
  ascent:[{l:"TheGlobalGaming: Cypher setups on Ascent（Aメイン・Aリンク・Bメイン・マーケット）",u:"https://theglobalgaming.com/valorant/best-cypher-setups-ascent"}],
  breeze:[{l:"TheGlobalGaming: Cypher setups on Breeze（Aメイン・Aホール・Bメイン・Bトンネル）",u:"https://theglobalgaming.com/valorant/best-cypher-setups-breeze"}],
  fracture:[{l:"TheGlobalGaming: Cypher setups on Fracture（Aメイン・Aドロップ・Bメイン・Bアーケード）",u:"https://theglobalgaming.com/valorant/best-cypher-setups-fracture"}],
  pearl:[{l:"ESTNN: Cypher Pearl setups（各サイトの入口）",u:"https://estnn.com/valorant-guide-2023-best-cypher-pearl-setups"}],
  lotus:[{l:"Sports Illustrated: Killjoy setups on Lotus（Bメイン入口・Aツリー部屋・Cベンド）",u:"https://www.si.com/esports/valorant/top-3-killjoy-setups-on-lotus"}],
  abyss:[{l:"Sportskeeda: Cypher Abyss guide（各サイト2か所）",u:"https://sportskeeda.com/valorant/valorant-complete-cypher-abyss-guide"}],
  sunset:[]};
const _entMemo={};
function trapEntrances(){
  const key=MAP.id; if(_entMemo[key]) return _entMemo[key];
  const tab=TRAP_APPROACH[MAP.id]||{}, out=[];
  const sp=SPAWN_ATK, E={x:sp.reduce((a,q)=>a+q[0],0)/sp.length,y:sp.reduce((a,q)=>a+q[1],0)/sp.length};
  for (const site of Object.keys(SITE_POS)){
    const S0=SITE_POS[site];
    for (const [nm,kind,fix] of (tab[site]||[])){
      if (fix){ const [ax,ay,bx,by]=fix, mx=(ax+bx)/2, my=(ay+by)/2, v={x:S0.x-mx,y:S0.y-my}, L0=Math.hypot(v.x,v.y)||1, Lf=Math.hypot(bx-ax,by-ay)||1, ux=(bx-ax)/Lf, uy=(by-ay)/Lf;
        // 書いた線の向きで、真ん中から両側の壁まで伸ばす（ワイヤーが壁に付くように）
        const M={x:mx,y:my}, L1=rayLen(M,ux,uy,90), L2=rayLen(M,-ux,-uy,90);
        out.push({site,n:nm,kind,fix:1,L:L1+L2,x:mx,y:my,dx:v.x/L0,dy:v.y/L0,ax:mx-ux*L2,ay:my-uy*L2,bx:mx+ux*L1,by:my+uy*L1}); continue; }
      const c=(CALLOUTS||[]).find(x=>x[0]===nm); if(!c) continue;
      const C={x:c[1],y:c[2]}, poly=pathBetween(E,C).concat(pathBetween(C,S0).slice(1));
      // サイト側から道を逆にたどり、30〜170pxの範囲で一番狭い所（道に直交する壁から壁の長さ）を探す
      const pts=[]; let acc=0;
      for(let i=poly.length-1;i>0;i--){ const a=poly[i], b=poly[i-1], L=Math.hypot(b.x-a.x,b.y-a.y); if(!L) continue;
        for(let d=0;d<L;d+=3){ const q={x:a.x+(b.x-a.x)*d/L,y:a.y+(b.y-a.y)*d/L,dx:(a.x-b.x)/L,dy:(a.y-b.y)/L,D:acc+d}; pts.push(q); } acc+=L; if(acc>200) break; }
      const cands=[];
      for (const q of pts){ if(q.D<30||q.D>170||!isWalk(q.x,q.y)) continue;
        for (const off of [-0.3,0,0.3]){ const a=Math.atan2(q.dy,q.dx)+Math.PI/2+off, dx=Math.cos(a), dy=Math.sin(a);
          const L1=rayLen(q,dx,dy,90), L2=rayLen(q,-dx,-dy,90), L=L1+L2; if(!(L>=10&&L<=90)) continue;
          cands.push({sc:L+0.12*q.D+Math.abs(off)*5,L,x:q.x,y:q.y,dx:q.dx,dy:q.dy,ax:q.x-dx*L2,ay:q.y-dy*L2,bx:q.x+dx*L1,by:q.y+dy*L1}); } }
      cands.sort((a,b)=>a.sc-b.sc);
      // 別の入り方と同じ所（道が合流した後）は選ばない：その入り方だけが通る所で一番狭い所
      const best=cands.find(c=>Math.hypot(c.x-S0.x,c.y-S0.y)>=45&&!out.some(e=>e.site===site&&Math.hypot(e.x-c.x,e.y-c.y)<40)); // サイトの真ん中（箱の脇）は入口ではない
      if (best) out.push({site,n:nm,kind,...best});
    }
  }
  return (_entMemo[key]=out);
}
// 置き物の位置：入口の守り側（サイト側）に少し入った、壁際
function entSpot(e,inside){ const m={x:(e.ax+e.bx)/2,y:(e.ay+e.by)/2}; const side={x:e.ax-m.x,y:e.ay-m.y}, Ls=Math.hypot(side.x,side.y)||1;
  const k=Math.max(0,Ls-7)/Ls, q={x:m.x+side.x*k+e.dx*inside,y:m.y+side.y*k+e.dy*inside}; return isWalk(q.x,q.y)?q:(snapWalk(q.x,q.y)||m); }
// 作戦や基本行動で置いたセンチネルの置き物を、担当サイトの一番近い入口へ寄せる（同じ人の2つ目は別の入口へ）
function placeSentinelTraps(r,ap){
  const ents=trapEntrances(); if(!ents.length) return;
  const P=ap&&ap.plant?ap.plant.t:Infinity, used={};
  // 準備時間に同じ置き物を2回置かない（アラームボット・トレードマークは1つ。ワイヤーは2本まで）
  // 作戦に書いた順で先のものを残す（1つ目がいちばん大事な入口）。基本行動で足した物は後ろにあるので、作戦の物が優先される
  { const cnt={}, rm=[]; r.utils.forEach((u,i)=>{ if(u.user||u.team!=="def"||u.t>=0||!["trap","slowtrap","trapline"].includes(u.type)) return; const k=u.owner+"|"+u.n; cnt[k]=(cnt[k]||0)+1; if(cnt[k]>(MAX_OBJ[u.n]||1)) rm.push(i); }); for(let j=rm.length-1;j>=0;j--) r.utils.splice(rm[j],1); }
  for (const u of r.utils){
    if (u.user||!["trap","trapline","slowtrap"].includes(u.type)) continue;
    const p=r.players.find(x=>x.id===u.owner); if(!p) continue;
    const pt=u.x2!=null?{x:(u.x+u.x2)/2,y:(u.y+u.y2)/2}:{x:u.x,y:u.y};
    let cand;
    if (p.team==="def"){ if(u.t>=P) continue; const site=SITE_POS[p.area]?p.area:null; if(!site&&!u.bs) continue; /* 中央・ガレージ担当が作戦で決めた置き物（中央のドア等）はそのまま */
      cand=ents.filter(e=>(!site||e.site===site)&&e.kind!=="ct"); // 攻めが入ってくる入口だけ（CT側の通路には置かない）。中央などサイト以外の担当は、近い入口ならどこでも
      if (u.keep) continue; } // 作戦がわざわざ決めた場所（記事にある「Aリンクやガレージに情報用のトラップ」など、keep つき）はそのまま
    else { if(u.t<P-1||!ap) continue; cand=ents.filter(e=>e.site===ap.site&&e.kind!=="main"); if(!cand.length) cand=ents.filter(e=>e.site===ap.site); } // 攻めの設置後：ローテが来るリンク側・CT側
    if (!cand.length) continue;
    const U=used[p.id]||(used[p.id]=new Set());
    // アラームボット等は本人がそばに置くので、守りは持ち場に近い入口を優先（ワイヤーは作戦で決めた入口に近い方）
    // 作戦で決めた物は、作戦の場所にいちばん近い入口へ。基本行動で足した物（bs）は、表の順（1つ目がそのサイトのメイン）で、持ち場から行ける入口へ
    const post0=p.keys[1]||p.keys[0]||pt, gen=p.team==="def"&&(u.bs||u.fbk), ref=gen?post0:pt;
    const dR=e=>Math.hypot(e.x-ref.x,e.y-ref.y), dP=e=>Math.hypot(e.x-post0.x,e.y-post0.y), cand0=cand, ok=e=>dP(e)<230;
    // 守り：メインの入口を先に。基本行動の物は表の順。チェンバーのトレードマークは、自分が銃で見ていないほうの入口（表の2つ目）へ
    //（Sportskeeda のアセント：Aはツリーの奥、中央はピザに置いて、自分が見ていない道を見張る）
    const second=p.team==="def"&&SITE_POS[p.area]&&u.type==="slowtrap"&&/トレードマーク/.test(u.n||"")&&cand.filter(ok).length>1;
    const first=second?cand.filter(ok)[0]:null;
    cand=cand.slice().sort((a,b)=>(U.has(a.n)-U.has(b.n))||(second?((a===first)-(b===first)||(ok(b)-ok(a))||cand0.indexOf(a)-cand0.indexOf(b)):0)||(p.team==="def"?((a.kind!=="main")-(b.kind!=="main")):0)||((gen&&SITE_POS[p.area])?((ok(b)-ok(a))||cand0.indexOf(a)-cand0.indexOf(b)):dR(a)-dR(b)));
    let e=cand[0];
    if (p.team!=="def"){ const R=(skillSpec(u).rng||6)*PX_M+4, can=en=>{ const q=entSpot(en,-14); for(let tt=u.t-4;tt<=u.t+16;tt+=1){ const o=posRaw(p,tt,r); if(Math.hypot(o.x-q.x,o.y-q.y)<=R) return true; } return false; };
      e=cand.find(can); if(!e) continue; } // 設置後に本人が行ける入口だけ（行けないなら作戦どおりボムの近く）
    U.add(e.n);
    if (u.type==="trapline"){ const m={x:(e.ax+e.bx)/2,y:(e.ay+e.by)/2}; u.x=Math.round(m.x); u.y=Math.round(m.y); delete u.x2; delete u.y2; u.x2=u.x; u.y2=u.y; }
    else { const q=entSpot(e,p.team==="def"?14:-14); u.x=Math.round(q.x); u.y=Math.round(q.y); }
    u.ent=e.n;
  }
}
// ===== タレット・カメラの置き場所 =====
// タレット：サイトの真ん中あたりの箱の上から、攻めが入ってくる入口のほうへ向ける（本人指示「サイトの真ん中のオブジェクトの上とか」。
//   PlayerAssist のヘイヴン：A「箱の上、下水道向き」B「サイト内の右の箱の上」、Dignitas のアセント：「樽の上は上だけ出るので壊されにくい」「入口を斜めから見る」）
// カメラ：サイトの中の壁ぎわで入口が見える所（tracker.gg サイファー基礎：「壊そうとすると体を出さないといけない所に置く」）
// 細かい座標は地図の箱（OBST）と入口から選んだ組み立て。自動で合わない所だけ KIT_FIX に地図で確かめた座標を書く
const KIT_SRC=[{l:"PlayerAssist：キルジョイのヘイヴン守りセットアップ",u:"https://playerassist.com/valorant-killjoy-setups-haven-defending/"},{l:"Sportskeeda：ヘイヴンのキルジョイ（ガレージ沿いにアラームボットとタレット）",u:"https://sportskeeda.com/valorant/valorant-haven-guide-best-killjoy-setups"},{l:"Dignitas：キルジョイのアセント解説（タレットは箱の上・斜めから）",u:"https://dignitas.gg/articles/the-ultimate-killjoy-ascent-guide-for-valorant"},{l:"Mobalytics：キルジョイ（アラームボットは入口の横の壁ぎわ）",u:"https://mobalytics.gg/valorant/agent/killjoy/guide"},{l:"tracker.gg：サイファーの基礎（カメラとワイヤーの考え方）",u:"https://tracker.gg/valorant/guides/an-in-depth-guide-to-cyphers-basics-by-creetval-9706deea"},{l:"Sportskeeda：デッドロックのソニックセンサー（入口・撃ち合いになる所）",u:"https://sportskeeda.com/valorant/valorant-deadlock-guide-how-use-sonic-sensor-effectively"},{l:"Sportskeeda：チェンバーのアセント（トレードマークは別の入口へ）",u:"https://www.sportskeeda.com/valorant/how-play-chamber-valorant-s-ascent"}];
const KIT_NOTE="タレットとカメラ：タレットはサイト中央の箱の上から攻めの入口向き、カメラは入口が見えるサイトの壁ぎわ。アラームボットなどはCT側の連絡口ではなく、メイン側の入口を入ってすぐ横（攻略記事の考え方）。細かい位置は組み立て。";
const KIT_FIX={turret:{},cam:{}}; // マップ→サイト→[x,y]
const _kitMemo={};
function boxAt(x,y){ const ob=(typeof OBST!=="undefined"&&OBST[MAP.id])||[]; for(const b of ob) if(x>=b[0]-1&&x<=b[2]+2&&y>=b[1]-1&&y<=b[3]+2) return b; return null; }
// 箱の上の物から見えるか：相手の方向の箱の縁から先を見通せるかで決める（乗っている箱には遮られないが、ほかの壁や箱には遮られる）
function topLos(u,pos){ const b=boxAt(u.x,u.y); if(!b) return wallLos(u,pos);
  const dx=pos.x-u.x, dy=pos.y-u.y; if(Math.hypot(dx,dy)<1) return true;
  const x0=b[0]-3, y0=b[1]-3, x1=b[2]+4, y1=b[3]+4; let k=Infinity;
  if(dx>0) k=Math.min(k,(x1-u.x)/dx); else if(dx<0) k=Math.min(k,(x0-u.x)/dx);
  if(dy>0) k=Math.min(k,(y1-u.y)/dy); else if(dy<0) k=Math.min(k,(y0-u.y)/dy);
  if(k>=1) return true; // 相手が箱のすぐ横
  return wallLos({x:u.x+dx*k,y:u.y+dy*k},pos); }
// カメラ・タレットから見えるか。タレットは向いている側の半分（180度）だけ（公式Wiki：タレットは180度の範囲の敵を撃つ）
function objSees(u,pos){
  if (u.dir!=null){ let d=Math.abs(Math.atan2(pos.y-u.y,pos.x-u.x)-u.dir); if(d>Math.PI) d=2*Math.PI-d; if(d>Math.PI/2+0.05) return false; }
  return u.top?topLos(u,pos):wallLos(u,pos); }
// そのサイトで、攻めが入ってくる入口（メイン。無ければ中央からの入口）
function atkEnts(site){ const L=trapEntrances().filter(e=>e.site===site&&e.kind!=="ct"), M=L.filter(e=>e.kind==="main"); return M.length?M:L; }
function turretSpot(site){
  const key=MAP.id+"|tu|"+site; if(key in _kitMemo) return _kitMemo[key];
  const S0=SITE_POS[site], E=atkEnts(site); if(!S0||!E.length) return (_kitMemo[key]=null);
  const aim={x:E.reduce((a,e)=>a+e.x,0)/E.length,y:E.reduce((a,e)=>a+e.y,0)/E.length};
  const mk=(x,y)=>({x:Math.round(x),y:Math.round(y),top:boxAt(Math.round(x),Math.round(y))?1:0,dir:Math.round(Math.atan2(aim.y-y,aim.x-x)*100)/100});
  const fix=(KIT_FIX.turret[MAP.id]||{})[site]; if(fix) return (_kitMemo[key]=mk(fix[0],fix[1]));
  const ob=(typeof OBST!=="undefined"&&OBST[MAP.id])||[], R0=AT.turret.r; let best=null;
  for (const b of ob){ const c={x:(b[0]+b[2]+1)/2,y:(b[1]+b[3]+1)/2}, d=Math.hypot(c.x-S0.x,c.y-S0.y); if(d>75) continue;
    const w=snapWalk(c.x,c.y); if(!w||Math.hypot(w.x-c.x,w.y-c.y)>32) continue; // そばに立って置ける箱だけ
    const u={x:c.x,y:c.y,top:1}, seen=E.filter(e=>Math.hypot(e.x-c.x,e.y-c.y)<=R0&&topLos(u,{x:e.x+e.dx*6,y:e.y+e.dy*6})).length;
    const sc=d-seen*60; if(!best||sc<best.sc) best={sc,c}; }
  if (best) return (_kitMemo[key]=mk(best.c.x,best.c.y));
  // 箱が無いサイト：サイトの真ん中に近くて入口が見える所
  let alt=null; for(let dx=-40;dx<=40;dx+=8) for(let dy=-40;dy<=40;dy+=8){ const q={x:S0.x+dx,y:S0.y+dy}; if(!isWalk(q.x,q.y)) continue; const seen=E.filter(e=>Math.hypot(e.x-q.x,e.y-q.y)<=R0&&wallLos(q,{x:e.x+e.dx*6,y:e.y+e.dy*6})).length, sc=Math.hypot(dx,dy)-seen*60; if(!alt||sc<alt.sc) alt={sc,q}; }
  return (_kitMemo[key]=alt?mk(alt.q.x,alt.q.y):null);
}
function camSpot(site){
  const key=MAP.id+"|cam|"+site; if(key in _kitMemo) return _kitMemo[key];
  const S0=SITE_POS[site], E=atkEnts(site); if(!S0||!E.length) return (_kitMemo[key]=null);
  const fix=(KIT_FIX.cam[MAP.id]||{})[site]; if(fix) return (_kitMemo[key]={x:fix[0],y:fix[1]});
  const R0=AT.cam.r-6; let best=null;
  const wallNear=q=>{ for(let a=0;a<8;a++){ const dx=Math.cos(a*Math.PI/4), dy=Math.sin(a*Math.PI/4); if(!isWalk(q.x+dx*7,q.y+dy*7)) return true; } return false; };
  for(let dx=-90;dx<=90;dx+=4) for(let dy=-90;dy<=90;dy+=4){ const q={x:S0.x+dx,y:S0.y+dy}; if(Math.hypot(dx,dy)>90||!isWalk(q.x,q.y)||!wallNear(q)) continue;
    let seen=0, dm=1e9; for(const e of E){ const d=Math.hypot(e.x-q.x,e.y-q.y); if(d>R0||d<30) continue; if((q.x-e.x)*e.dx+(q.y-e.y)*e.dy<8) continue; /* 入口よりサイト側 */ if(!wallLos(q,{x:e.x,y:e.y})) continue; seen++; dm=Math.min(dm,d); }
    if(!seen) continue; const sc=seen*100+dm-Math.max(0,Math.hypot(dx,dy)-60)*2; if(!best||sc>best.sc) best={sc,q}; }
  return (_kitMemo[key]=best?{x:Math.round(best.q.x),y:Math.round(best.q.y)}:null);
}
// 守りのセンチネルが準備時間に置く物をそろえる：キルジョイのタレット、サイファーのカメラ（作戦に無くても必ず置く。サイト担当なら上の場所へ）
function sentinelKit(r){
  const buy=r.buy||30;
  for (const p of r.players){ if(p.team!=="def") continue; const ag=agentDef(p.ag); if(!ag) continue;
    const site=SITE_POS[p.area]?p.area:null, post=p.keys[1]||p.keys[0];
    for (const ab of ag.ab){ if(ab.type!=="turret"&&ab.type!=="cam") continue;
      const mine=r.utils.filter(u=>u.owner===p.id&&u.n===ab.n&&u.t<0&&!u.user);
      const spot=site?(ab.type==="turret"?turretSpot(site):camSpot(site)):null;
      if (mine.length){ // 作戦で決めた物：サイト担当なら決まった場所へ寄せる（keep つきは作戦の場所のまま）
        for(const u of mine){ if(spot&&!u.keep){ u.x=spot.x; u.y=spot.y; if(spot.top) u.top=1; if(spot.dir!=null) u.dir=spot.dir; u.kit=1; } }
        continue; }
      let ta=null; for(let t=-buy;t<=-2;t+=0.5){ const q=posRaw(p,t,r); if(Math.hypot(q.x-post.x,q.y-post.y)<=20){ ta=t; break; } } if(ta==null) continue;
      let q=spot;
      if (!q){ // サイト以外（中央・ガレージなど）の担当：持ち場のそばで、攻めが来る道が見える所
        const sp=SPAWN_ATK, E={x:sp.reduce((a,v)=>a+v[0],0)/sp.length,y:sp.reduce((a,v)=>a+v[1],0)/sp.length}, poly=pathBetween(post,E), a=pointAtDist(poly,Math.min(14,polyLen(poly)*0.5));
        if(!a||!isWalk(a.x,a.y)) continue; q={x:Math.round(a.x),y:Math.round(a.y)}; }
      const n0=r.utils.length; addUtil(r,p,{t:ta+2.5,type:ab.type,x:q.x,y:q.y}); if(r.utils.length===n0) continue;
      const u=r.utils[r.utils.length-1]; u.kit=1; if(q.top) u.top=1; if(q.dir!=null) u.dir=q.dir; }
  }
  // 準備時間は、感知トラップ（入口）を先に置き、タレット・カメラは後（時間が足りない時に入口のトラップを優先する）
  { const late=u=>u.team==="def"&&u.t<0&&!u.user&&(u.type==="turret"||u.type==="cam"); const L=r.utils.filter(late); if(L.length){ const rest=r.utils.filter(u=>!late(u)); r.utils.length=0; r.utils.push(...rest,...L); } }
  // タレットの向き：決まっていなければ、敵が来る道のほうへ
  for (const u of r.utils){ if(u.type!=="turret"||u.dir!=null||u.user) continue; const p=r.players.find(x=>x.id===u.owner); if(!p) continue;
    const sp=p.team==="def"?SPAWN_ATK:SPAWN_DEF, E={x:sp.reduce((a,v)=>a+v[0],0)/sp.length,y:sp.reduce((a,v)=>a+v[1],0)/sp.length}, w=isWalk(u.x,u.y)?u:(snapWalk(u.x,u.y)||u), poly=pathBetween(w,E), a=pointAtDist(poly,Math.min(60,polyLen(poly)*0.8));
    if(a) u.dir=Math.round(Math.atan2(a.y-u.y,a.x-u.x)*100)/100; }
}
// 準備時間に持ち場から置き場所まで行って戻る（置き物を遠くに置くとき）。キーを足して、置く時刻を返す
function buyDetour(p,r,T){
  // キーは「その時刻にその場所へ向けて出発」。持ち場に着いて止まった時刻から、置き場所へ行き、置いて、持ち場へ戻る
  const spd=r.speed||30, t0=-(r.buy||30);
  const still=t=>{ const a=posRaw(p,t,r), b=posRaw(p,t+1.5,r); return Math.hypot(a.x-b.x,a.y-b.y)<0.3; };
  const W=isWalk(T.x,T.y)?T:snapWalk(T.x,T.y); if(!W) return null;
  // 止まっている時刻を順に試す（1つ目の置き物を置きに行って戻った後でも、時間が残っていれば2つ目を置きに行ける）
  for(let t=t0+0.5;t<=-4;t+=0.5){ if(!still(t)) continue; const tS=Math.ceil(t*4)/4;
    const S0=posRaw(p,tS,r), L=polyLen(pathBetween(S0,W))/spd, tW=tS+L, tR=Math.ceil((tW+1.2)*4)/4, tB=tR+L;
    if (tW>-1||tB>4.5) return null; // 置くのは準備時間のうちに。持ち場へ戻るのは開始直後まで（攻めが着くのは早くても数秒後）
    if (p.keys.some(k=>k.t>=tS&&k.t<=tB+0.5)) continue;
    p.keys.push({t:tS,x:Math.round(W.x),y:Math.round(W.y)},{t:tR,x:Math.round(S0.x),y:Math.round(S0.y)});
    p.keys.sort((a,b)=>a.t-b.t); S.ver++;
    return Math.round((tW+0.3)*4)/4; }
  return null;
}
// サイファー等：ワイヤーは2本持っているので、準備時間に1本しか張っていなければ別の入口にもう1本張る
function secondWire(r){
  for (const p of r.players){
    if (p.team!=="def") continue; const a=agentDef(p.ag), ab=a&&a.ab.find(b=>b.type==="trapline"||(b.type==="trap"&&(MAX_OBJ[b.n]||1)>1)); if(!ab) continue;
    const wire=ab.type==="trapline";
    const ws=r.utils.filter(u=>u.owner===p.id&&u.n===ab.n&&u.t<0&&!u._void&&(!wire||u.x2!=null));
    if (ws.length!==1) continue;
    const w=ws[0], M=wire?{x:(w.x+w.x2)/2,y:(w.y+w.y2)/2}:{x:w.x,y:w.y}, post=posRaw(p,-2,r), sp=skillSpec({n:ab.n,type:ab.type});
    // 担当サイトの別の入口へ。攻めが来るメインの入口を先に、リンク側は後。張りに行けない入口は飛ばして次を試す。どこにも行けなければ2本目は張らない（あり得ない場所に張らない）
    const site=SITE_POS[p.area]?p.area:null, ents=trapEntrances().filter(e=>e.kind!=="ct"&&(!site||e.site===site)&&e.n!==w.ent&&Math.hypot(e.x-M.x,e.y-M.y)>=40&&Math.hypot(e.x-post.x,e.y-post.y)<230).sort((a,b)=>((a.kind==="link")-(b.kind==="link"))||(Math.hypot(a.x-post.x,a.y-post.y)-Math.hypot(b.x-post.x,b.y-post.y)));
    for (const e of ents){ const n0=r.utils.length, nd=(r._drop||[]).length, q=wire?{x:(e.ax+e.bx)/2,y:(e.ay+e.by)/2}:entSpot(e,14);
      addUtil(r,p,{t:w.t+1.5,type:ab.type,x:Math.round(q.x),y:Math.round(q.y)}); if(r.utils.length===n0) break; r.utils[r.utils.length-1].ent=e.n;
      deliverPlan(r);
      if (r.utils.some(u=>u.owner===p.id&&u.n===ab.n&&u.ent===e.n&&u.ct!=null)) break;
      if (r._drop&&r._drop.length>nd&&e!==ents[ents.length-1]) r._drop.length=nd; } // 次の入口を試すので、落とした記録は残さない
  }
  deliverPlan(r);
}
// ドローン系：速さ(m/秒)と寿命(秒)。寿命＝出してから消えるまで（移動時間を含む）。v は推定のものあり（公式Wikiに速さの記載なし、プラウラーのみ10m/秒の記載）
const DRONE_SPEC={"ブームボット":{v:7,life:5,est:1},"プラウラー":{v:10,life:2.5},"オウルドローン":{v:8,life:7,est:1},"トレイルブレイザー":{v:9,life:6,est:1},"ウィングマン":{v:6,life:5,est:1},"ステルスドローン":{v:8,life:6,est:1}};
function droneSpd(u){ const s=DRONE_SPEC[u.n]; return s?s.v*PX_M:70; }
function droneMax(u){ const s=DRONE_SPEC[u.n]; return s?s.v*s.life*PX_M*0.9:Infinity; }
// 届かない所へは行かせない：寿命の間に進める距離で止める。止まった後の効果時間は寿命の残り
// ドローンの道のり（テレポーター・ジップラインは通らない。通る道しかなければ届かない扱い）
function droneLen(a,b){ const poly=pathBetween(a,b); return poly.some(q=>q.lk)?Infinity:polyLen(poly); }
function capDrone(u){ const s=DRONE_SPEC[u.n]; if(!s||!(u.mv&&u.sx!=null)) return;
  let poly=pathBetween({x:u.sx,y:u.sy},{x:u.x,y:u.y}); { const i=poly.findIndex(q=>q.lk); if(i>0){ poly=poly.slice(0,i); const e=poly[poly.length-1]; u.x=Math.round(e.x); u.y=Math.round(e.y); } }
  const L=polyLen(poly), M=droneMax(u);
  if (L>M){ const q=pointAtDist(poly,M*0.96); u.x=Math.round(q.x); u.y=Math.round(q.y); }
  const travel=Math.min(L,M)/droneSpd(u); u.dur=Math.max(0.6,Math.min(u.dur||s.life,s.life-travel)); }
// 作戦のスキル：使う時刻(ct)・使う位置(cx,cy)・効果が出る時刻(t)を仕様に合わせる
function deliverPlan(r){
  const keep=[], auto0=r.auto;
  // リテイク用のスキル(rt)は、台本のローテ(rot)で動いた後の位置から使う。自動判定の設定のままだとローテ前の位置で計算されて、届かず変な場所に寄ってしまう
  for (const pass of [0,1]){ r.auto=pass?false:auto0; try{
  for (const u of r.utils){
    if (!!u.rt!==!!pass) continue;
    if (u.mv&&u.ct==null&&u.owner){ const pp=r.players.find(q=>q.id===u.owner);
      if (pp&&DRONE_SPEC[u.n]){ const M=droneMax(u), far=tt=>{ const q=posRaw(pp,tt,r); return droneLen(q,{x:u.x,y:u.y}); };
        const f0=far(u.t); let found=f0<=M;
        if (!found){ const t0=-(r.buy||30); for(let s2=0.5;s2<=20;s2+=0.5){ let hit=null; for(const tt of [u.t+s2,u.t-s2]){ if(tt<Math.max(t0,0)&&u.t>=0) continue; if(tt<t0||(pp.death!=null&&tt>=pp.death)) continue; if(far(tt)<=M){ hit=tt; break; } } if(hit!=null){ u.t=hit; const q=posRaw(pp,hit,r); u.sx=Math.round(q.x); u.sy=Math.round(q.y); found=true; break; } } }
        if (!found&&!u.user&&f0>M*1.5){ (r._drop||hidS(r,"_drop",[])||r._drop).push(u.n+"|"+u.owner+"|"+(u.rt?"rt":u.bs?"bs":"plan")+"|t"+u.t+"|遠い"); continue; } // 半分ちょっとしか進めないドローンは出さない（途中の変な所で止まる）
        capDrone(u); }
      u.ct=u.t; u.cx=u.sx; u.cy=u.sy; }
    if (u.x2==null&&!u.user&&!isWalk(u.x,u.y)&&!(u.top&&boxAt(u.x,u.y))){ const q=snapWalk(u.x,u.y); if(q){ u.x=Math.round(q.x); u.y=Math.round(q.y); } } // 壁の中に置かない（箱の上に置くタレットは別）
    if (u.ct!=null||!u.owner||u.mv||u.user){ keep.push(u); continue; }
    const p=r.players.find(q=>q.id===u.owner); if(!p){ keep.push(u); continue; }
    const sp=skillSpec(u), P=t=>posRaw(p,t,r), death=p.death??Infinity, t0=-(r.buy||30);
    const NR=t=>{ for(let k=0;k<80&&P(t).hide;k++) t+=0.25; return t; }; // テレポーター・ジップラインの途中ではスキルを使えない（Wiki）
    const line=u.x2!=null; let T=line&&sp.k==="wire"?{x:(u.x+u.x2)/2,y:(u.y+u.y2)/2}:line&&sp.k!=="free"?{x:u.x2,y:u.y2}:{x:u.x,y:u.y};
    let ct=u.t-(sp.del||0);
    if (sp.k==="free"){ u.ct=NR(Math.max(t0,ct)); u.t=u.ct+(sp.del||0); keep.push(u); continue; }
    if (sp.k==="self"||sp.k==="drone"||sp.k==="theft"){ ct=NR(Math.max(t0,ct)); const q=P(ct); if(sp.k==="self"&&!line&&u.type!=="move"&&u.type!=="teleport"){ u.x=Math.round(q.x); u.y=Math.round(q.y); }
      u.ct=ct; u.cx=Math.round(q.x); u.cy=Math.round(q.y); u.t=ct+(sp.del||0); if(ct<death) keep.push(u); continue; }
    if (sp.k==="line"){ const pre=u.setAt!=null; ct=NR(Math.max(t0,pre?u.setAt:ct)); const q=P(ct), dx=T.x-q.x, dy=T.y-q.y, L=Math.hypot(dx,dy)||1, Lm=Math.min(L,sp.len*PX_M);
      u.x=Math.round(q.x); u.y=Math.round(q.y); u.x2=Math.round(q.x+dx/L*Lm); u.y2=Math.round(q.y+dy/L*Lm); u.ct=ct; u.cx=u.x; u.cy=u.y; u.t=pre?Math.max(u.t,ct+(sp.del||0)):ct+(sp.del||0); /* setAt＝準備中に置いておき、あとで出す（ヴァイパーの壁） */ if(u.ofs){ u.x+=u.ofs[0]; u.y+=u.ofs[1]; u.x2+=u.ofs[0]; u.y2+=u.ofs[1]; } /* ofs＝使う人の真上ではなく横にずらして出す（ネオンの壁） */ if(ct<death) keep.push(u); continue; }
    // place / throw / remote / wire：届く範囲(R)に入る時刻を探す（作戦の時刻の前後20秒）。入らなければ届く所まで寄せる
    let W=null;
    if (sp.k==="wire"){ const e=u.ent&&trapEntrances().find(e=>e.n===u.ent); // 入口が決まっていれば、その入口の壁から壁へ
      W=e&&e.L<=sp.len*PX_M?{x:e.ax,y:e.ay,x2:e.bx,y2:e.by,L:e.L}:chokeWire(T,sp.len*PX_M,p.team); if (!W) continue; T.x=(W.x+W.x2)/2; T.y=(W.y+W.y2)/2; }
    const R=(sp.rng||6)*PX_M+(sp.k==="wire"?20:4);
    const est=d=>skDelay(sp,d);
    ct=u.t-est(_d(P(u.t),T)); ct=Math.max(t0,ct);
    let ok=_d(P(ct),T)<=R;
    if (!ok){ for(let s=0.5;s<=20&&!ok;s+=0.5){ for(const tt of [ct+s,ct-s]){ if(tt<t0||tt>=death) continue; if(_d(P(tt),T)<=R){ ct=tt; ok=true; break; } } } }
    if (!ok&&(sp.k==="wire"||sp.k==="place"||(sp.k==="throw"&&(u.type==="trap"||u.type==="slowtrap")))&&u.t<0){ const d=buyDetour(p,r,T); if(d!=null){ ct=d; ok=true; } } // 準備時間なら置きに行って戻る（投げて置く罠も、届かない持ち場からなら近くまで行く）
    ct=NR(ct); let tgt=T;
    if (!ok){ const q=P(ct), L=_d(q,T)||1, k=Math.max(0,(R-6)/L); tgt={x:q.x+(T.x-q.x)*k,y:q.y+(T.y-q.y)*k}; if(!isWalk(tgt.x,tgt.y)) tgt=snapWalk(tgt.x,tgt.y)||q; }
    if (!ok&&u.type==="recon"&&sp.k!=="wire"&&_d(tgt,T)>12){ // 索敵は、狙った場所へ向かう道の上で届く一番先へ（まっすぐ手前に落とすと壁際など変な場所になる）
      const q=P(ct), pts=samplePoly(pathBetween(q,T),6); let best=null; for(const c of pts){ if(_d(q,c)<=R-6&&isWalk(c.x,c.y)) best=c; } if(best&&_d(q,best)>30){ tgt=best; ok=true; u.short=Math.round(_d(best,T)); } }
    if (!ok){ u.clamp=Math.round(_d(tgt,T)); if(u.clamp>12){ (r._drop||hidS(r,"_drop",[])||r._drop).push(u.n+"|"+u.owner+"|"+(u.rt?"rt":u.bs?"bs":"plan")+"|t"+u.t+"|"+u.clamp+"px"); continue; } } // 届かない：少しのずれなら手前に寄せる。大きくずれるなら、変な場所に出すより使わない
    let q=P(ct), fp=null;
    // 投げ物・矢は壁を抜けない：まっすぐか跳ね返りで届く通り道が要る。無ければ近い時刻（前後6秒）で届く時を探し、索敵は道の上で届く一番先へ。それも無理なら使わない
    if (WALL_ON&&sp.k==="throw"&&!line){ fp=throwPath(q,tgt,R);
      if (!fp){ for(let s2=0.5;s2<=6&&!fp;s2+=0.5) for(const tt of [ct-s2,ct+s2]){ if(tt<t0||tt>=death) continue; const q2=P(tt); if(q2.hide||_d(q2,tgt)>R) continue; const f2=throwPath(q2,tgt,R); if(f2){ fp=f2; ct=tt; q=q2; break; } } }
      if (!fp){ const c=throwReach(q,tgt,R), lim=u.type==="recon"?130:16; if(c&&_d(c,tgt)<=lim&&_d(q,c)>24){ if(_d(c,tgt)>12) u.short=Math.round(_d(c,tgt)); tgt={x:c.x,y:c.y}; fp=c.fp; } }
      if (!fp&&u.t<0&&(u.type==="trap"||u.type==="slowtrap")){ const d=buyDetour(p,r,T); if(d!=null){ ct=NR(d); q=P(ct); tgt=T; fp=throwPath(q,tgt,R)||[{x:q.x,y:q.y},{x:tgt.x,y:tgt.y}]; } } // 準備時間の罠：持ち場から壁越しになるなら、置き場所まで行って置く
      if (!fp){ (r._drop||hidS(r,"_drop",[])||r._drop).push(u.n+"|"+u.owner+"|"+(u.rt?"rt":u.bs?"bs":"plan")+"|t"+u.t+"|壁越し"); continue; }
      hidS(u,"_fp",fp); }
    if (sp.k==="wire"){
      if (!ok) continue; // 張る場所に行けないなら使わない
      Object.assign(u,{x:Math.round(W.x),y:Math.round(W.y),x2:Math.round(W.x2),y2:Math.round(W.y2)}); }
    else if (line){ const dx=u.x2-u.x, dy=u.y2-u.y; u.x=Math.round(tgt.x-dx/2); u.y=Math.round(tgt.y-dy/2); u.x2=Math.round(tgt.x+dx/2); u.y2=Math.round(tgt.y+dy/2); }
    else { u.x=Math.round(tgt.x); u.y=Math.round(tgt.y); }
    u.ct=ct; u.cx=Math.round(q.x); u.cy=Math.round(q.y); u.t=Math.round((ct+est(fp?polyLen(fp):_d(q,tgt)))*4)/4;
    if (ct<death) keep.push(u);
  }
  } finally { r.auto=auto0; } }
  r.utils=keep;
}
// AIがその場で使うスキル：今いる位置から、届く範囲で、届くまでの時間をかけて
// ===== 投げ物・矢の通り道 =====
// 投げる・撃つスキル（k:"throw"）は壁を抜けない。まっすぐ見通せるか、壁に1〜2回当てて曲げる道（歩く道の角を経由、3区間まで）があればその折れ線を返す。無ければ null。
// 壁を抜けるのが仕様のスキル（ブリーチ、オーメンのパラノイアなど）は remote / line で別扱い
function throwPath(a,b,R){
  if (wallLos(a,b)) return [{x:a.x,y:a.y},{x:b.x,y:b.y}];
  const poly=pathBetween(a,b); if(!poly||poly.length<2||poly.some(q=>q.lk)) return null;
  const P=[a,...poly.slice(1,-1),b], pts=[{x:a.x,y:a.y}]; let i=0;
  while(i<P.length-1){ let j=P.length-1; while(j>i+1&&!wallLos(P[i],P[j])) j--; if(j===i+1&&!wallLos(P[i],P[j])) return null; pts.push({x:P[j].x,y:P[j].y}); i=j; if(pts.length>4) return null; }
  // 跳ね返る点を角の先の壁まで伸ばす（角の手前の空中で曲がって見えないように）。伸ばした先から次の点が見通せる時だけ
  for(let k=1;k<pts.length-1;k++){ const p0=pts[k-1], w=pts[k], n=pts[k+1], dx=w.x-p0.x, dy=w.y-p0.y, L=Math.hypot(dx,dy)||1; let c=null;
    for(let e=3;e<=70;e+=3){ const q={x:Math.round(w.x+dx/L*e),y:Math.round(w.y+dy/L*e)}; if(!canSeeXY(q.x,q.y)) break; if(wallLos(p0,q)&&wallLos(q,n)) c=q; else if(c) break; }
    if (c) pts[k]=c; }
  if (R&&polyLen(pts)>R*1.15+6) return null;
  return pts; }
const isThrow=u=>u.x2==null&&skillSpec(u).k==="throw";
// 狙った場所まで壁を抜けずに届かない時、そこへ向かう道の上で届く一番先（通り道つき）
function throwReach(q,T,R){ const pts=samplePoly(pathBetween(q,T),8); let best=null; for(const c of pts){ if(_d(q,c)>R-4||!isWalk(c.x,c.y)) continue; const fp=throwPath(q,c,R); if(fp) best={x:c.x,y:c.y,fp}; } return best; }
const WALL_ON=!/(^|,)(wall|all)(,|$)/.test(new URLSearchParams(location.search).get("nothrow")||""); // 検査用 ?nothrow=wall で壁の判定を切って比べる
function deliverNow(r,u,p,tNow,strict){
  if (u.x2==null&&!isWalk(u.x,u.y)){ const q0=snapWalk(u.x,u.y); if(q0){ u.x=Math.round(q0.x); u.y=Math.round(q0.y); } }
  const sp=skillSpec(u), q=posRaw(p,tNow,r); u.ct=tNow; u.cx=Math.round(q.x); u.cy=Math.round(q.y);
  if (u.x2!=null&&sp.k==="line"){ // 線のスキルは使う瞬間に立っている場所から、狙った先へ（長さの上限まで）
    const dx=u.x2-q.x, dy=u.y2-q.y, L=Math.hypot(dx,dy)||1, Lm=Math.min(L,(sp.len||30)*PX_M); if(strict&&L>(sp.len||30)*PX_M*1.5) return null;
    u.x=Math.round(q.x); u.y=Math.round(q.y); u.x2=Math.round(q.x+dx/L*Lm); u.y2=Math.round(q.y+dy/L*Lm); u.t=tNow+(sp.del||0); return u; }
  if (sp.k==="self"||sp.k==="drone"){ u.t=tNow+(sp.del||0); if(u.mv){ u.sx=u.cx; u.sy=u.cy; if(strict&&DRONE_SPEC[u.n]&&droneLen({x:u.sx,y:u.sy},{x:u.x,y:u.y})>droneMax(u)*1.05) return null; /* 届かないドローンは出さない（途中の変な所で止まるため） */ capDrone(u); } return u; }
  if (sp.k!=="free"){ const R=(sp.rng||6)*PX_M, L=Math.hypot(u.x-q.x,u.y-q.y); if(strict&&L>R*1.08+4) return null; /* 届かない所へは投げない（手前の変な場所に落とさない） */ if(L>R){ const k=R/L; let c={x:q.x+(u.x-q.x)*k,y:q.y+(u.y-q.y)*k}; if(!isWalk(c.x,c.y)){ let ok=null; for(let f=0.95;f>0.05&&!ok;f-=0.07){ const c2={x:q.x+(u.x-q.x)*k*f,y:q.y+(u.y-q.y)*k*f}; if(isWalk(c2.x,c2.y)) ok=c2; } c=ok||q; } u.x=Math.round(c.x); u.y=Math.round(c.y); } }
  let fl=Math.hypot(u.x-q.x,u.y-q.y);
  if (WALL_ON&&sp.k==="throw"&&u.x2==null){ // 壁を抜けない：通り道が無ければ投げない（決め打ちでない時は道の上で届く一番先へ）
    const R=(sp.rng||6)*PX_M; let fp=throwPath(q,u,R);
    if (!fp){ if(strict) return null; const c=throwReach(q,u,R); if(!c) return null; u.x=Math.round(c.x); u.y=Math.round(c.y); fp=c.fp; }
    hidS(u,"_fp",fp); fl=polyLen(fp); }
  u.t=Math.round((tNow+skDelay(sp,fl))*4)/4; return u;
}
// 試合中：使う瞬間に本人がそこにいるか・生きているかを確かめる。倒れたら止まる物・1回きりの物もここで扱う
// 試合中に書き換えた作戦スキルの位置（立ち位置がずれた時の向け直し等）は、次の判定の前に元へ戻す。戻さないと同じシードでも結果が変わる。本人が編集した値はそのまま新しい元の値にする
const U_KEYS=["x","y","x2","y2","cx","cy","t","ct","dur","sx","sy"];
function uSig(u){ return U_KEYS.map(k=>u[k]).join(","); }
function skillsMark(r){ for(const u of r.utils) hidS(u,"_m",uSig(u)); }
function skillsReset(r){ for(const u of r.utils){
    { const cur=uSig(u); if(u._o&&u._m===cur&&u._o.s!==cur){ for(const k of U_KEYS){ if(u._o.v[k]===undefined) delete u[k]; else u[k]=u._o.v[k]; } } const v={}; for(const k of U_KEYS) v[k]=u[k]; hidS(u,"_o",{s:uSig(u),v}); }
    hidS(u,"_void",false); hidS(u,"_end",null); hidS(u,"_trig",null); hidS(u,"_dz",false); } }
function skillsStep(r,t,dt,pos,deadAt,deathOf2,res){
  for (const u of r.utils){
    if (u._void) continue;
    const sp=skillSpec(u), o=u.owner;
    // 使う瞬間
    if (u.ct!=null&&u.ct>t-dt&&u.ct<=t&&o){
      const dead=deadAt(o,u.ct), p=r.players.find(x=>x.id===o);
      if (dead){ const dd=deathOf2(o); if(!(sp.dead==="after"&&dd!=null&&u.ct-dd<=(sp.after||0))){ u._void=true; hidS(u,'_vr','死亡'); continue; } }
      else if (p&&u.cx!=null){ const q=posRaw(p,u.ct,r), moved=Math.hypot(q.x-u.cx,q.y-u.cy);
        if (q.hide&&u.type!=="move"&&u.type!=="teleport"){ u._void=true; hidS(u,'_vr','移動装置の途中'); continue; }
        if (sp.k==="theft"){ const body=(res.kills||[]).some(k=>{ const v=r.players.find(x=>x.id===k.victim); return v&&v.team!==p.team&&k.t<=u.ct&&_d(posRaw(v,k.t,r),q)<=sp.rng*PX_M; }); if(!body){ u._void=true; hidS(u,'_vr','死体なし'); continue; } }
        if (sp.needKill){ const ok=(res.kills||[]).some(k=>k.killer===o&&u.ct-k.t>=0&&u.ct-k.t<=3); if(!ok){ u._void=true; hidS(u,'_vr','キルなし'); continue; } }
        if (moved<=12&&["place","throw","remote"].includes(sp.k)){ const at=u.x2!=null?{x:(u.x+u.x2)/2,y:(u.y+u.y2)/2}:u; if(_d(q,at)>(sp.rng||6)*PX_M+6){ u._void=true; hidS(u,'_vr','届かない'); continue; } } // 少しのずれでも射程を越えるなら使えない
        if (moved>12){
          if (sp.k==="self"){ if(u.type!=="move"&&u.type!=="teleport"){ u.x=Math.round(q.x); u.y=Math.round(q.y); } }
          else if (sp.k==="line"){ // 立ち位置が変わっていたら、同じ向きに撃つのではなく、狙っていた場所へ向け直す。長さが大きく足りないなら使わない
            const O=u.ofs||[0,0], dx=u.x2-O[0]-q.x, dy=u.y2-O[1]-q.y, L=Math.hypot(dx,dy)||1, Lmax=(sp.len||30)*PX_M; if(L>Lmax*1.5||L<12){ u._void=true; hidS(u,'_vr','届かない'); continue; }
            const Lm=Math.min(L,Lmax); u.x=Math.round(q.x)+O[0]; u.y=Math.round(q.y)+O[1]; u.x2=Math.round(q.x+dx/L*Lm)+O[0]; u.y2=Math.round(q.y+dy/L*Lm)+O[1]; u.cx=Math.round(q.x); u.cy=Math.round(q.y); }
          else if (sp.k!=="free"&&sp.k!=="drone"){ const R=(sp.rng||6)*PX_M+(sp.k==="wire"?20:6), at=u.x2!=null&&sp.k!=="wire"?{x:(u.x+u.x2)/2,y:(u.y+u.y2)/2}:sp.k==="wire"?{x:(u.x+u.x2)/2,y:(u.y+u.y2)/2}:u;
            if (_d(q,at)>R){ u._void=true; hidS(u,'_vr','届かない'); continue; } }
          u.cx=Math.round(q.x); u.cy=Math.round(q.y); }
        // 投げ物・矢：使う瞬間の立ち位置から壁を抜けずに届くかを確かめ直す（通り道も描き直す）
        const f0=u._fp; if (WALL_ON&&sp.k==="throw"&&u.x2==null&&(moved>3||!f0||Math.hypot(f0[0].x-q.x,f0[0].y-q.y)>3||Math.hypot(f0[f0.length-1].x-u.x,f0[f0.length-1].y-u.y)>3)){ const fp=throwPath(q,u,(sp.rng||6)*PX_M+6); if(!fp){ u._void=true; hidS(u,'_vr','壁越し'); continue; } hidS(u,"_fp",fp); u.cx=Math.round(q.x); u.cy=Math.round(q.y); } }
      if (u.ab==="X"&&res._ult&&!res._ult(u)){ u._void=true; hidS(u,'_vr','ウルト未所持'); continue; } // 作戦で決めたウルトも、ポイントが溜まっていなければ使えない
    }
    // 持ち主が倒れたら止まる
    if (!u._dz&&o&&(sp.dead==="off"||sp.dead==="plus2")&&deadAt(o,t)&&t>=uStart(u)){ hidS(u,"_dz",true); const dd=deathOf2(o)??t; u._end=Math.min(u._end??Infinity,Math.max(uStart(u),dd+(sp.dead==="plus2"?2:0))); }
    // 1回きりのトラップ：作動したら効果のあと消える
    if (sp.once&&u._trig==null&&utilActive(u,t)&&t>=uStart(u)+(sp.arm||0)){ const R0=u.r||AT[u.type]?.r||20;
      for(const p of r.players){ if(p.team===u.team||!pos[p.id]) continue; if(_d(pos[p.id],u)<=R0){ u._trig=t; u._end=Math.min(u._end??Infinity,t+Math.min(4,AT[u.type]?.dur||3)); break; } } }
  }
}
const utilEnd=u=>Math.min(uStart(u)+u.dur,u._end??Infinity);

// ===== スモークが通路をふさいでいるかの判定 =====
// 煙の円を取り除いた時、まわりの見通せる場所がいくつに分かれるか（2つ以上＝通路をふさいでいる）。comp(x,y) でその点がどのかたまりにいるかを返す
function smokeSeal(x,y,r0){
  const W=r0+44, x0=Math.floor((x-W)/CELL), y0=Math.floor((y-W)/CELL), n=Math.ceil(2*W/CELL)+1, lab=new Int16Array(n*n).fill(-1); let open=0, tot=0; const comps=[];
  // 地図の絵から作った「見通せる所」には壁の細いすき間が残ることがあるので、歩ける所（壁際を4px削ったもの）で調べ、その分だけ煙の半径を3px小さく見る
  const re=r0-3, inD=(i,j)=>{ const cx=(x0+i)*CELL+CELL/2-x, cy=(y0+j)*CELL+CELL/2-y; return cx*cx+cy*cy<=re*re; }, see=(i,j)=>isWalk((x0+i)*CELL+CELL/2,(y0+j)*CELL+CELL/2);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){ { const cx=(x0+i)*CELL+CELL/2, cy=(y0+j)*CELL+CELL/2; if((cx-x)*(cx-x)+(cy-y)*(cy-y)<=r0*r0){ tot++; if(canSeeXY(cx,cy)) open++; } } if(inD(i,j)) continue; if(lab[j*n+i]>=0||!see(i,j)) continue; const id=comps.length, q=[i,j]; lab[j*n+i]=id; let cnt=0, touch=0, edge=0;
    while(q.length){ const b=q.pop(), a=q.pop(); cnt++; if(a===0||b===0||a===n-1||b===n-1) edge=1;
      for(let k=0;k<4;k++){ const u=a+(k===0?1:k===1?-1:0), v=b+(k===2?1:k===3?-1:0); if(u<0||v<0||u>=n||v>=n) continue; if(inD(u,v)){ if(see(u,v)) touch++; continue; } if(lab[v*n+u]>=0||!see(u,v)) continue; lab[v*n+u]=id; q.push(u,v); } }
    comps.push({cnt,touch,edge}); }
  const parts=comps.filter(c=>c.touch>=2&&c.edge&&c.cnt>=30).length;
  return {parts,open:tot?open/tot:0,comp:(px,py)=>{ const i=Math.floor(px/CELL)-x0, j=Math.floor(py/CELL)-y0; return i<0||j<0||i>=n||j>=n?-2:lab[j*n+i]; }};
}
// 両チームがよく通る道：守りスポーン→各サイト、攻めスポーン→各サイト、サイト間のローテ
const _routeMemo={};
function smokeRoutes(){ const k=MAP.id+"|"+GW; if(_routeMemo[k]) return _routeMemo[k];
  const cen=sp=>({x:sp.reduce((s,q)=>s+q[0],0)/sp.length,y:sp.reduce((s,q)=>s+q[1],0)/sp.length}), A=cen(SPAWN_ATK), D=cen(SPAWN_DEF), sites=Object.keys(SITE_POS), out=[];
  const add=(fam,a,b,nm)=>{ const pth=pathBetween(a,b), pts=[{x:pth[0].x,y:pth[0].y},...samplePoly(pth,3)]; if(pts.length>4) out.push({fam,nm,pts}); };
  for(const s of sites){ add("def",D,SITE_POS[s],"守→"+s); add("atk",A,SITE_POS[s],"攻→"+s); }
  for(let i=0;i<sites.length;i++) for(let j=i+1;j<sites.length;j++) add("rot",SITE_POS[sites[i]],SITE_POS[sites[j]],sites[i]+"↔"+sites[j]);
  return _routeMemo[k]=out; }
// その位置の煙が、どの道をふさぐか。点数＝ふさいだ道の重み（攻めの煙は守りの道とローテを、守りの煙は攻めの道を重く見る）
function smokeScore(x,y,r0,team){
  if(!canSeeXY(x,y)) return {seal:false,wall:true,sc:0,bl:[],open:0};
  const S0=smokeSeal(x,y,r0), bl=[]; let sc=0;
  if (S0.parts>=2) for(const R of smokeRoutes()){ const P=R.pts; let i=0; while(i<P.length&&Math.hypot(P[i].x-x,P[i].y-y)>r0-3) i++; if(i===0||i>=P.length) continue; let j=i; while(j<P.length&&Math.hypot(P[j].x-x,P[j].y-y)<=r0-3) j++; if(j>=P.length) continue;
      const ca=S0.comp(P[i-1].x,P[i-1].y), cb=S0.comp(P[j].x,P[j].y); if(ca>=0&&cb>=0&&ca!==cb){ bl.push(R.nm); sc+=team==="atk"?(R.fam==="atk"?1:2):(R.fam==="atk"?2:1); } }
  return {seal:S0.parts>=2,sc,bl,open:Math.round(S0.open*100),parts:S0.parts};
}
// 作戦の場所の近く（56pxまで）で、一番多くの道をふさげる位置を探す。今の位置で十分ならそのまま
function smokeBest(x,y,r0,team){
  const now=smokeScore(x,y,r0,team); let best={x,y,d:0,sc:now.sc,bl:now.bl,v:now.seal?now.sc:-1};
  for(let dy=-56;dy<=56;dy+=4) for(let dx=-56;dx<=56;dx+=4){ const d=Math.hypot(dx,dy); if(d>56||d===0||!canSeeXY(x+dx,y+dy)) continue; const c=smokeScore(x+dx,y+dy,r0,team); if(!c.seal||c.open<50) continue; const v=c.sc-d/40; if(v>best.v+0.01){ best={x:x+dx,y:y+dy,d:Math.round(d),sc:c.sc,bl:c.bl,v}; } }
  return best; }

// from→to の道の上で、煙1つでふさげる一番 to 寄りの場所（＝入口）。to から minD〜maxD の範囲で探す。無ければ null
function entranceChoke(from,to,minD,maxD,r0){
  minD=minD??34; maxD=maxD??240; r0=r0??23;
  const pts=samplePoly(pathBetween(from,to),4); if(pts.length<8) return null; let acc=0;
  const blocks=(c)=>{ const S0=smokeSeal(c.x,c.y,r0); if(S0.parts<2) return null; let i=0; while(i<pts.length&&Math.hypot(pts[i].x-c.x,pts[i].y-c.y)>r0-3) i++; if(i===0||i>=pts.length) return null; let j=i; while(j<pts.length&&Math.hypot(pts[j].x-c.x,pts[j].y-c.y)<=r0-3) j++; if(j>=pts.length) return null;
    const ca=S0.comp(pts[i-1].x,pts[i-1].y), cb=S0.comp(pts[j].x,pts[j].y); return ca>=0&&cb>=0&&ca!==cb?S0:null; };
  for(let i=pts.length-1;i>0;i--){ acc+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y); if(acc<minD) continue; if(acc>maxD) break; const q=pts[i];
    const w=wireSpan(q,70), m=w?{x:Math.round((w.x+w.x2)/2),y:Math.round((w.y+w.y2)/2)}:null;
    if (m&&canSeeXY(m.x,m.y)&&blocks(m)) return {x:m.x,y:m.y,d:Math.round(acc)};
    if (blocks(q)) return {x:Math.round(q.x),y:Math.round(q.y),d:Math.round(acc)}; }
  return null; }
// サイトごとの入口：守りが来る道（守りスポーン・ほかのサイトから）と、攻めが来る道（攻めスポーン・各レーンから）
const _chokeMemo={};
function siteChokes(){ const k=MAP.id+"|"+GW; if(_chokeMemo[k]) return _chokeMemo[k];
  const cen=sp=>({x:sp.reduce((s,q)=>s+q[0],0)/sp.length,y:sp.reduce((s,q)=>s+q[1],0)/sp.length}), A=cen(SPAWN_ATK), D=cen(SPAWN_DEF), out={};
  for(const s of Object.keys(SITE_POS)){ const L=[], add=(kind,from,nm)=>{ const c=entranceChoke(from,SITE_POS[s]); if(!c) return; const o=L.find(e=>Math.hypot(e.x-c.x,e.y-c.y)<26); if(o){ if(!o.kinds.includes(kind)) o.kinds.push(kind); o.nm+="・"+nm; } else L.push({x:c.x,y:c.y,d:c.d,kinds:[kind],nm}); };
    add("def",D,"守りスポーン"); for(const s2 of Object.keys(SITE_POS)) if(s2!==s) add("def",SITE_POS[s2],s2+"から"); add("atk",A,"攻めスポーン");
    const m=typeof MAPS!=="undefined"&&MAPS[MAP.id]; if(m&&m.lanes&&m.lanes[s]) for(const ln of m.lanes[s]) add("atk",snapWalk(ln[1],ln[2]),ln[0]); if(m&&m.mid) add("mid",snapWalk(m.mid[0],m.mid[1]),"中央");
    out[s]=L; }
  return _chokeMemo[k]=out; }

// ===== リテイクのスモーク（本人「基本メインとかにやるのにCTにたいてた」12-12）=====
// 考え方（出典 RETAKE_SRC）：設置後の攻めがサイトの外から撃ってくる線＝攻めが入ってきた入口（メインなど）を、入口にぴったり重ねてふさぐ。
// 自分たちが入っていく道（CT側）と、サイトの真ん中には置かない。場所は RETAKE_SPOT（maps.js、地図で1つずつ確かめた座標）。無いサイトは攻めの各レーンの入口から自動で作る
const RETAKE_SRC=[
  {l:"Boosteria リテイクの基本（サイトとメイン/ロング/ヘブンの十字砲火をスモークで切る）",u:"https://boosteria.org/guides/valorant-retake-guide-site-retake-strategies-basics"},
  {l:"Mobalytics コントローラー解説（リテイクでも入口にぴったり置く・味方の道はふさがない）",u:"https://mobalytics.gg/blog/valorant/controller-guide-tips-tricks-responsibilities/"},
  {l:"metammo Ascentのスモーク（CTやマーケットからBメインをふさぐ。サイトの真ん中に置かず1つの角度を切る）",u:"https://metammo.com/guides/best-controller-smokes-and-positions-on-ascent-for-winning-solo-queue-rounds"}];
const RETAKE_NOTE="リテイクのスモーク：攻めが入ってきた入口（メインなど）をふさぎます。この考え方は出典あり、細かい位置は地図で確かめた組み立てです。";
function retakeNote(){ let nm=""; try{ const R=retakeSpots(); nm=Object.keys(R).filter(s=>R[s].length).map(s=>s+"＝"+R[s].map(o=>o.nm).join("・")).join("、"); }catch(e){} return RETAKE_NOTE+(nm?"（"+nm+"）":""); }
const RTK_ON=!/(^|[?&])nortk=1/.test(location.search); // 検査用 ?nortk=1 で前の決め方（見えた敵の真上）に戻す
const _rtkMemo={};
function retakeSpots(){ const k=MAP.id+"|"+GW; if(_rtkMemo[k]) return _rtkMemo[k];
  const out={}, m=typeof MAPS!=="undefined"&&MAPS[MAP.id], cen=sp=>({x:sp.reduce((s,q)=>s+q[0],0)/sp.length,y:sp.reduce((s,q)=>s+q[1],0)/sp.length}), D=cen(SPAWN_DEF);
  const fix=typeof RETAKE_SPOT!=="undefined"&&RETAKE_SPOT[MAP.id]||{};
  for(const s of Object.keys(SITE_POS)){ const S0=SITE_POS[s]; let L=[];
    if (fix[s]) L=fix[s].map(([x,y,nm])=>({x,y,nm,fix:1}));
    else if (m&&m.lanes&&m.lanes[s]) for(const ln of m.lanes[s]){ const c=entranceChoke(snapWalk(ln[1],ln[2]),S0,58,280,24); if(!c||L.some(o=>Math.hypot(o.x-c.x,o.y-c.y)<30)) continue; L.push({x:c.x,y:c.y,nm:ln[0]}); }
    // 守りが入っていく道（守りスポーン・ほかのサイト・集合場所から）をふさぐ場所は使わない
    const own=[D,...Object.keys(SITE_POS).filter(x=>x!==s).map(x=>SITE_POS[x]),...((typeof RETAKE_STAGE!=="undefined"&&RETAKE_STAGE[s])||[]),...((typeof RETAKE_SPLIT!=="undefined"&&RETAKE_SPLIT[MAP.id]&&RETAKE_SPLIT[MAP.id][s])||[])].map(f=>samplePoly(pathBetween(f,S0),4));
    for(const o of L){ o.own=own.some(P=>P.some(q=>Math.hypot(q.x-o.x,q.y-o.y)<=22)); o.d=Math.round(Math.hypot(o.x-S0.x,o.y-S0.y)); }
    out[s]=L; }
  return _rtkMemo[k]=out; }

// 守りが「遅らせるスモーク」を置く入口（攻めが寄ってきたら足を止める）。ヘイヴンはプロの試合動画（FL）の位置、ほかのマップは攻めが入ってくる入口の一番狭い所
const DELAY_SMOKE_VIDEO={haven:[[596,360,"A"],[536,339,"A"],[428,348,"A"],[337,344,"B"],[103,385,"C"]]};
const _delayMemo={};
function delaySpots(){ const k=MAP.id+"|"+GW; if(_delayMemo[k]) return _delayMemo[k]; let out=[];
  if (DELAY_SMOKE_VIDEO[MAP.id]) out=DELAY_SMOKE_VIDEO[MAP.id].map(([x,y,s])=>({x,y,site:s}));
  else { const C=siteChokes(); for(const s of Object.keys(C)) for(const e of C[s]) if(e.kinds.includes("atk")&&!out.some(o=>Math.hypot(o.x-e.x,o.y-e.y)<30)) out.push({x:e.x,y:e.y,site:s}); }
  return _delayMemo[k]=out; }
