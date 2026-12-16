// ===== コーチゲーム本体：育成・大会の進行・試合の観戦と指示 =====
// 試合はシミュレーター（brain.js / match.js）をそのまま使い、選手の能力値だけをここから渡す。
const GKEY="coach-game-save-v1";
const AGK=["blitz","echo","haze","volt","lock"];
const ROLE_JA={blitz:"デュエリスト",echo:"イニシエーター",haze:"スモーク",volt:"イニシエーター",lock:"センチネル"};
// キャラの絵（4ロール）と選手の顔写真。絵は art/ の画像を tools/crop_art.py で切り出したもの
const SPR={f1:"__FACES1__",f2:"__FACES2__",ch:"__CHARS__"};
// キャラは8人（ロールごとに2人）。ROLE_OF＝ロールの番号（0デュエリスト 1イニシエーター 2センチネル 3スモーク）、MY_CH / OP_CH＝自分と相手が使うキャラの番号
const CHAR_OF={blitz:0,echo:1,volt:1,lock:2,haze:3}, ROLE_COL=["#e11b36","#279b4d","#7a3ad6","#2a62c8"];
// 実際のゲームと同じく、両チームで同じキャラが出てもよい。同じロールが2人いる時（イニシエーター）は2人で別のキャラを使う
const MY_CH={blitz:0,echo:1,volt:5,lock:2,haze:3};
function pickChars(r01){ const o={}; for(const ag of ["blitz","lock","haze"]) o[ag]=CHAR_OF[ag]+(r01(ag)<0.5?0:4); const f=r01("ini")<0.5; o.echo=f?1:5; o.volt=f?5:1; return o; }
const CH_IMG=new Image();
const faceTok=(f,ring,cls="")=>`<span class="gface ${f.s===1?"gf1":"gf2"} ${cls}" style="background-position:${(f.i%8)/7*100}% ${Math.floor(f.i/8)/3*100}%;border-color:${ring}"></span>`;
const charTok=(ch,cls="",extra="")=>`<span class="gchar ${cls}" style="background-position:${ch/7*100}% 0;${extra}"></span>`;
const ROLE_S={blitz:"デ",echo:"イ",volt:"イ",lock:"セ",haze:"ス"};
const roleDot=ag=>`<i class="grd" style="background:${ROLE_COL[CHAR_OF[ag]]}">${ROLE_S[ag]}</i>`;
const roleChip=ag=>`<span class="grole" style="background:${ROLE_COL[CHAR_OF[ag]]}">${ROLE_JA[ag]}</span>`;
// 試合のキルログに出す顔（キャラの絵）
function gFace(p,dead){ return p.face?faceTok(p.face,TEAMC[p.team],"face"+(dead?" dead":"")):""; }
const FACE_IMG={1:new Image(),2:new Image()};
function sliceChars(){ for(const k of [1,2]){ FACE_IMG[k].onload=()=>{ try{ draw(); }catch(e){} }; FACE_IMG[k].src=k===1?SPR.f1:SPR.f2; } }
const STATS=[["aim","エイム"],["sense","立ち回り"],["skill","スキル"],["mental","メンタル"]];
const MY_COLORS=["#4aa8ff","#6fc3ff","#8fb7ff","#5ad1e6","#7c9cff"], OP_COLORS=["#ff5a5f","#ff8a5b","#ffb35a","#ff6fa8","#e86cff"];
const MY_TEAMC="#3aa0ff", OP_TEAMC="#ff4d55", CALL_COL="#ffd24a";
const NAME_POOL=["レン","ソラ","カイ","ユウ","ハル","リク","ナギ","トワ","シン","アオ","ジン","ミオ","ケイ","ルイ","セナ","タク","ヒロ","ノア","イブキ","カナタ","シオン","ユキ","アキ","ライ","ゼン","コウ","テツ","ナオ","マコト","ジュン","ハヤト","リオ","スバル","ミナト","ツバサ","ダイ","ショウ","レイ","キョウ","タイガ"];
const OPP_NAMES=["Zed","Kai","Rex","Fox","Neo","Ace","Jin","Leo","Max","Sky","Ion","Ray","Vex","Oz","Dio","Hex"];
const STAGES=[
  {name:"ジャパンカップ",sub:"国内大会",ko:false,opp:[{n:"渋谷ネオンズ",p:38},{n:"大阪サンダーリリー",p:41},{n:"札幌フロスト",p:45}]},
  {name:"アジア選手権",sub:"アジア大会",ko:false,opp:[{n:"ソウル・ヴォルテックス",p:49},{n:"上海ドラゴンフライ",p:53},{n:"バンコク・サイアムスター",p:56}]},
  {name:"ワールドファイナル",sub:"世界大会",ko:true,opp:[{n:"ベルリン・アイゼン",p:59},{n:"サンパウロ・フェニクス",p:61},{n:"LAスターダスト",p:64}]}
];
const KO_ROUND=["準々決勝","準決勝","決勝"];
const QP=new URLSearchParams(location.search);
// 能力値が撃ち合いに効く強さ。grow＝自チームの能力の伸び（1で元のまま。上がった量にかけ、端数は確率で切り上げ）、abP＝段階に届いた時に普通能力を覚える確率、spWake＝SSに届いた時に特殊能力に目覚める確率（?gk= で検査用に変えられる）
const GK=Object.assign({aimE:0.0257,formVar:0.12,condLo:0.6,condFull:80,grow:0.35,abP:0.25,spWake:0.2},Object.fromEntries((QP.get("gk")||"").split(",").filter(Boolean).map(x=>{const [k,v]=x.split(":"); return [k,+v];})));

let G=null;   // セーブされる進行状況
let GM=null;  // 進行中の試合（セーブしない）
let TIRED=0; // 体調50未満で練習すると伸びが半分、25未満だとほとんど伸びない
let PRAC=1; // 練習の伸びの倍率（デバイス、ブートキャンプ、赤字。money.js の pracK）
const growAmt=v=>{ const x=v*GK.grow*(TIRED===2?0.2:TIRED?0.5:1)*PRAC, f=Math.floor(x+1e-9); return f+(Math.random()<x-f-1e-9?1:0); };
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pick=a=>a[Math.floor(Math.random()*a.length)];
let REEL=false; // ストーリーだけを見るモード（セーブしない）
const gsave=()=>{ if(!REEL) LS(GKEY,G); };
// 総合力：試合の強さに効く重みで4つの能力をまとめた値（エイム4・立ち回り2.5・スキル2・メンタル1.5）
const rating=p=>0.4*p.aim+0.25*p.sense+0.2*p.skill+0.15*p.mental;
// 能力は数字ではなく SS〜F の段階で見せる（10刻みで1段階、その中を −・無印・＋ の3つに分ける）
const GRL=["F","E","D","C","B","A","S","SS"], GRC=["#7d8596","#8fa3c8","#5fc7a1","#a8d45a","#f0d24a","#ff9d3c","#ff5d6c","#ff6bd6"];
const grIdx=v=>clamp(Math.floor((v-15)/10),0,7);
const grade=v=>{ const i=grIdx(v), r=v<15?1:((Math.floor(v)-15)%10+10)%10; return GRL[i]+(v<15?"":r<=2?"-":r>=7?"+":""); };
const grHtml=(v,cls="")=>`<b class="gr ${cls}" style="color:${GRC[grIdx(v)]}">${grade(v)}</b>`;
const stLine=p=>`<span class="gst">${STATS.map(([k,ja])=>`<div>${ja}${grHtml(p[k])}</div>`).join("")}</span>`;
const avgOf=ps=>Math.round(ps.reduce((s,p)=>s+rating(p),0)/ps.length);

// ---- はじめの選手獲得：ロールごとに候補3人から1人を選ぶ ----
// タイプで能力の偏りが変わる。総合力はどれも近くなるようにしてあり、どこを伸ばしたチームにするかの選択になる
const PTYPES=[{n:"エイム型",d:"撃ち合いに強い。判断と精神面は粗い",m:{aim:10,sense:-3,mental:-3}},
  {n:"頭脳派",d:"読みが鋭くIGL向き。撃ち合いは控えめ",m:{sense:12,aim:-3}},
  {n:"スキル職人",d:"スキルの使い方がうまい",m:{skill:14,aim:-3}},
  {n:"鉄のメンタル",d:"不利な場面でも崩れない",m:{mental:16,aim:-2}},
  {n:"バランス型",d:"穴がなく安定している",m:{aim:2,sense:2,skill:2,mental:2}}];
// 性格：選手同士の相性とコールの口調が変わる。相性の良し悪しでチームの雰囲気の落ち着く先が決まる
const PERS={hot:{n:"熱血",d:"声が大きく、勢いでチームを引っぱる"},cool:{n:"冷静",d:"口数は少ないが、いつも落ち着いている"},joker:{n:"お調子者",d:"場を明るくする。まじめな話は苦手"},serious:{n:"真面目",d:"練習熱心で礼儀正しい"},free:{n:"マイペース",d:"周りに流されず、自分のリズムで動く"}};
const CHEM_GOOD=[["hot","joker"],["cool","serious"],["free","joker"],["hot","serious"],["cool","free"]], CHEM_BAD=[["hot","cool"],["serious","joker"],["free","serious"]];
const chemOf=(a,b)=>{ if(!a.per||!b.per) return 0; const h=L=>L.some(([x,y])=>(x===a.per&&y===b.per)||(x===b.per&&y===a.per)); return h(CHEM_GOOD)?1:h(CHEM_BAD)?-1:0; };
function chemPairs(ps){ const g=[],b=[]; for(let i=0;i<ps.length;i++) for(let j=i+1;j<ps.length;j++){ const c=chemOf(ps[i],ps[j]); if(c>0) g.push([i,j]); else if(c<0) b.push([i,j]); } return {g,b,v:g.length-b.length}; }
const moodBase=()=>clamp(50+5*chemPairs(G.players).v,20,80);
const moodOf=()=>G.mood==null?(G.mood=moodBase()):G.mood;
const addMood=v=>{ G.mood=clamp(moodOf()+v,0,100); };
const MOOD_JA=m=>m>=75?"最高":m>=60?"良い":m>=40?"普通":m>=25?"ぎくしゃく":"最悪";
function newGame(teamName){
  const names=NAME_POOL.slice().sort(()=>Math.random()-0.5), usedF=new Set(); let ni=0;
  const faceFor=ag=>{ let i; do{ i=CHAR_OF[ag]*8+rnd(0,7); }while(usedF.has(i)); usedF.add(i); return {s:2,i}; };
  const bonus={blitz:{aim:8},echo:{sense:8},haze:{skill:8},volt:{aim:4,skill:4},lock:{mental:8}};
  const chs=pickChars(()=>Math.random());
  const cands=AGK.map(ag=>PTYPES.slice().sort(()=>Math.random()-0.5).slice(0,3).map(ty=>{ const p={ag,name:names[ni++],face:faceFor(ag),ch:chs[ag],c:2,per:pick(Object.keys(PERS))}; for(const [k] of STATS) p[k]=33+rnd(-3,3)+(bonus[ag][k]||0)+(ty.m[k]||0); return p; }));
  G={v:1,team:teamName||"マイチーム",players:[],draft:cands,cond:80,stage:0,mi:0,rec:[],pl:2,retry:0,year:1,bench:[],phase:"draft",hist:[],money:MONEY0,fame:FAME0};
  gsave();
}
// ===== ストーリー =====
// 1つの場面＝数ページ。ページは {h:見出し, b:本文, img:"story/〇〇.jpg の〇〇", who:話し手の選手, mail/talk:枠つき, big:大きい数字, btn:ボタンの文字}
// 画像は story/<img>.jpg を置けば出る（無ければ文字だけ）。見た場面は G.story に記録して、二度は出さない
const seenStory=k=>!!(G.story&&G.story[k]);
function storyPages(P,skipTxt,fin,key){
  let i=0; const done=()=>{ if(key){ (G.story=G.story||{})[key]=1; gsave(); } fin(); };
  const show=()=>{ const x=P[i], wh=x.who?`<span class="gwho">${faceTok(x.who.face,x.who.col||ROLE_COL[CHAR_OF[x.who.ag]]||MY_TEAMC,"m")}<b>${esc(x.who.name)}</b></span>`:"";
    screen(`${x.img?`<img class="gstimg" src="story/${x.img}.jpg" alt="" onerror="this.remove()">`:""}<div class="gpro${x.mail||x.talk||x.who?" mail":""}" id="gPro"><div class="in">${wh||(x.h?`<h2>${x.h}</h2>`:"")}${x.big?`<div class="big">${x.big}</div>`:""}<p>${x.b}</p></div></div>
      <button class="gbtn ${x.btn?"pri":""}" id="gNext">${x.btn||"次へ"}</button><button class="gbtn sm" id="gSkipP" style="background:none;border:none;color:var(--muted)">${skipTxt||"飛ばす"}</button>`);
    $("gNext").onclick=()=>{ i++; if(i>=P.length) done(); else show(); }; $("gSkipP").onclick=done; };
  show();
}
// 登場人物：チームの選手（IGL、性格で選ぶ）と、3年前の決勝であなたを倒したライバル（LAスターダストのデュエリスト）
const stIgl=()=>G.players[iglIdx()];
const stPer=(...ks)=>{ for(const k of ks){ const p=G.players.find(q=>q&&q.per===k); if(p) return p; } return G.players.find(Boolean); };
const stRival=()=>{ const p=oppTeam(2,2).players[0]; return {name:p.name,face:p.face,col:OP_TEAMC}; };
const PREZ="代表";
function prologue(){ G.phase="prologue"; gsave(); storyPages(PRO_P(),"プロローグを飛ばす",teamIntro); }
function PRO_P(){
  const tm=esc(G.team); return [
    {img:"pro_final",h:"ワールドファイナル 決勝",b:"相手はLAスターダスト。<br>最終マップ、スコアは 12 - 12。<br>次の1ラウンドを取ったほうが、世界一。"},
    {h:"最終ラウンド",b:"味方は全員倒れ、残っているのはあなた1人。<br>相手は2人。ボムはもう設置されている。"},
    {img:"pro_clutch",h:"",b:"1人目を倒した。<br>振り向いて、2人目に照準を合わせる。<br><br>あと1発が、届かなかった。",big:"12 - 13"},
    {h:"",b:"世界一まで、あと1ラウンドだった。<br><br>その日を最後に、あなたは選手を引退した。"},
    {img:"pro_phone",h:"3年後",b:"1通のメッセージが届いた。"},
    {h:`${tm} 代表より`,b:`「はじめまして。${tm} というチームを運営している者です。<br><br>うちは国内大会でも勝てない、無名のチームです。それでも選手たちは、本気で世界を目指しています。<br><br>あの決勝を戦ったあなたに、コーチをお願いできないでしょうか。」`,mail:1,btn:"引き受ける"},
    {h:"",b:`あの舞台に、忘れ物がある。<br><br>今度はコーチとして、${tm} と世界一を取りにいく。`,btn:"チームに合流する"}];
}
// ---- 導入：チームに合流し、代表から事情を聞いてトライアウト（選手獲得）へ ----
function teamIntro(){ G.phase="intro"; gsave(); storyPages(INTRO_P(),"トライアウトへ進む",()=>{ G.phase="draft"; gsave(); draftScreen(); }); }
function INTRO_P(){
  const tm=esc(G.team); return [
    {img:"intro_room",h:"チームハウス",b:`${tm} の練習部屋。<br>モニターと机が5つ並んでいるのに、<br>座っているのは代表1人だけだった。`},
    {img:"intro_prez",h:PREZ,b:"「来てくれて、本当にありがとうございます。<br><br>……正直に言います。先月、選手が全員ほかのチームに移ってしまいました。」",talk:1},
    {h:PREZ,b:"「残ったのは、この部屋と少しの資金だけです。<br><br>でも、トライアウトの募集に、世界を目指したいという選手たちが来てくれました。」",talk:1},
    {h:PREZ,b:"「ロールごとに候補が3人ずついます。<br>誰を取るかは、コーチの目で決めてください。<br><br>5人そろったら、国内大会に向けて練習開始です。」",talk:1,btn:"トライアウトを始める"}];
}
// 場面の本体。呼ぶ側は storyThen(key, 続き) で、まだ見ていない時だけ流す
const STORY={
  team:()=>{ const g=stIgl(), j=stPer("joker","hot","free"); return [
    {img:"team_five",h:"顔合わせ",b:"トライアウトが終わり、練習部屋の机が5つ、ようやく埋まった。<br><br>まだ名前を呼び間違えるくらいの、できたてのチームだ。"},
    {who:g,b:`「IGLを任されました、${esc(g.name)}です。<br>……正直、まだ世界なんて想像もできません。でも、やれるだけやります。」`},
    ...(j!==g?[{who:j,b:"「コーチって、あの決勝に出てた人っすよね？ 動画、100回は見ました！ ……あ、最後のとこは、その、すみません。」"}]:[]),
    {h:PREZ,talk:1,b:"「まずは国内大会、ジャパンカップです。3戦して2勝すれば突破。<br><br>……よろしくお願いします、コーチ。」",btn:"練習を始める"}]; },
  debut:()=>{ const n=stPer("serious","cool","free"), h=stPer("hot","joker"); return [
    {img:"jp_venue",h:"ジャパンカップ 会場",b:"客席はまばら。配信の同時視聴も、数えるほどしかない。<br><br>それでも、5人の手は少し震えていた。"},
    {who:n,b:"「……手が冷たい。練習と同じようにやれば、いいんですよね。」"},
    {who:h,b:"「コーチ、何か一言ください！ 気合いが入るやつ！」"},
    {h:"",b:"あなたは、3年前の自分に言いたかった言葉を口にした。<br><br>「勝ち負けより先に、自分のプレイを信じろ」",btn:"試合へ"}]; },
  firstwin:()=>{ const j=stPer("joker","hot","free"), g=stIgl(); return [
    {img:"first_win",h:"初勝利",b:"試合が終わった瞬間、練習部屋に戻るまで待てずに、5人は廊下で叫んでいた。"},
    {who:j,b:"「勝った！ 勝ったよな今！？ 夢じゃないよな！？」"},
    {who:g,b:"「……1勝で騒ぎすぎ。でも、まあ、今日くらいはいいか。」"}]; },
  firstloss:()=>{ const s=stPer("serious","hot","cool"); return [
    {img:"first_loss",h:"初めての敗北",b:"帰りの電車で、誰も口を開かなかった。"},
    {who:s,b:"「俺が、あそこで撃ち負けなければ……。すみません、コーチ。」"},
    {h:"",b:"「負けた試合ほど、見返す価値がある。明日、一緒に見よう」<br><br>あなたは、3年前に誰かに言ってほしかった言葉を選んだ。"}]; },
  asia:()=>{ const r=stRival(); return [
    {h:PREZ,talk:1,b:"「やった……本当に、国内を勝ち抜いた！<br><br>コーチ、次はアジアです。うちがアジアの舞台に立つなんて、去年は誰も信じなかったでしょうね。」"},
    {img:"sns_night",h:"その夜",b:"チームのSNSのフォロワーが、一晩で3倍になった。<br><br>コメント欄に、見覚えのある名前があった。"},
    {img:"rival",who:r,b:`「懐かしい名前を見つけた。コーチになったんだって？<br><br>世界で待ってる。今度は、最後まで撃ち合おう。」<br><small style="color:var(--muted)">LAスターダスト</small>`},
    {h:"",b:`3年前、最後の1発を当てたのは、${esc(r.name)}だった。`,btn:"アジアへ"}]; },
  asiadebut:()=>{ const c=stPer("cool","serious","free"), g=stIgl(); return [
    {img:"asia_venue",h:"アジア選手権 会場",b:"大きなスクリーン、満員の客席、知らない言葉の歓声。<br><br>国内とは、空気の重さがまるで違う。"},
    {who:c,b:"「相手の練習、少し見ました。……撃ち合いの速さが、国内とは別物です。」"},
    {who:g,b:"「なら、撃ち合う前に勝つ。作戦で上回ろう。コーチ、頼みます。」",btn:"試合へ"}]; },
  world:()=>{ const g=stIgl(); return [
    {img:"world_arena",h:"ワールドファイナル 前夜",b:"3年ぶりに、あの会場に戻ってきた。<br><br>ステージの照明も、客席の熱も、何も変わっていない。"},
    {who:g,b:"「コーチ。ここで……負けたんですよね。」"},
    {h:"",b:"「ああ。だから今度は、勝ちに来た」<br><br>ここからは、1つ負けたら終わりだ。",btn:"世界へ"}]; },
  final:()=>{ const r=stRival(), g=stIgl(); return [
    {img:"final_hall",h:"決勝 vs LAスターダスト",b:`控室へ向かう廊下で、${esc(r.name)}とすれ違った。`},
    {who:r,b:"「12 - 13。俺はまだ覚えてる。<br>あんたの最後の1発が、外れた音も。」"},
    {h:"",b:"「今日、撃つのは俺じゃない」<br><br>あなたは、後ろに立つ5人を振り返った。"},
    {who:g,b:"「行こう。コーチの忘れ物、取りに行くぞ。」",btn:"決勝へ"}]; },
  champ:()=>{ const r=stRival(); return [
    {img:"champ",h:"",b:"最後のラウンドが終わった瞬間、会場が揺れた。<br><br>5人がステージの上で、泣きながら抱き合っている。"},
    {who:r,b:"「……いいチームだな。<br>次は、選手のあんたとも撃ち合いたかったよ。」"},
    {h:PREZ,talk:1,b:"「コーチ、ありがとうございました。<br>あの日、メッセージを送って、本当によかった。」"},
    {h:"",b:"3年前に置いてきた忘れ物を、ようやく取りに来られた。",btn:"結果を見る"}]; },
  lose:()=>{ const h=stPer("hot","serious","cool"); return [
    {img:"locker",h:"控室",b:"誰も口を開かない。<br>キーボードを片付ける音だけが響いていた。"},
    {who:h,b:"「……悔しい。次は、絶対に負けない。」"},
    {h:PREZ,talk:1,b:"「来年も、お願いできますか、コーチ。」",btn:"もちろん"}]; },
  year2:()=>{ const g=stIgl(); return [
    {img:"intro_room",h:"2年目",b:"練習部屋に、新しい机が運び込まれた。<br>壁には、去年の大会のポスターが貼ってある。"},
    {who:g,b:"「去年の自分たちとは違う。今年こそ、世界一を取りましょう。」"}]; }
};
// ストーリーだけを順に見る（?story、または story.html）。仮のチームで流し、セーブは触らない
const REEL_LIST=[["prologue","プロローグ",PRO_P],["intro","チームハウス",INTRO_P],["team","顔合わせ"],["debut","ジャパンカップ初戦"],["firstwin","初勝利"],["firstloss","初めての敗北"],["asia","国内突破の夜"],["asiadebut","アジア初戦"],["world","世界大会の前夜"],["final","決勝の前"],["champ","優勝"],["lose","敗退"],["year2","2年目"]];
function storyReel(){ REEL=true; if(!G||!G.players||G.players.filter(Boolean).length<5){ newGame("トウキョウ・ライジング"); G.players=G.draft.map(c=>pick(c)); delete G.draft; } G.igl=null;
  const play=i=>{ if(i>=REEL_LIST.length) return storyReel(); const [k,,f]=REEL_LIST[i]; const P=(f||STORY[k])().map(x=>Object.assign({},x,{btn:null})); storyPages(P,"この場面を飛ばす",()=>play(i+1)); };
  const menu=()=>screen(`<h2 class="gcenter">ストーリー</h2><button class="gbtn pri" id="rAll">最初から全部見る</button>${REEL_LIST.map(([k,n],i)=>`<button class="gbtn sm" data-r="${i}">${n}</button>`).join("")}<p class="glog gcenter">チーム名と選手は仮のものです。</p>`,false);
  menu(); $("rAll").onclick=()=>play(0); document.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{ const i=+b.dataset.r, [k,,f]=REEL_LIST[i]; storyPages((f||STORY[k])().map(x=>Object.assign({},x,{btn:null})),"一覧へ戻る",storyReel); }); }
function storyThen(key,next){ if(!G||seenStory(key)||AUTO||!STORY[key]) return next(); storyPages(STORY[key](),"飛ばす",next,key); }
// ---- 画面の使い方の案内：対象を光らせて、下に説明を出す。初回だけ自動で出る ----
function tutorial(key,steps,done){
  let i=0, hl=null, e=$("gtut"); if(!e){ e=document.createElement("div"); e.id="gtut"; document.body.appendChild(e); }
  const end=()=>{ if(hl) hl.classList.remove("gtut-hl"); e.classList.remove("on"); (G.tut=G.tut||{})[key]=1; gsave(); if(done) done(); };
  const show=()=>{ if(hl) hl.classList.remove("gtut-hl"); const x=steps[i]; hl=x.sel?document.querySelector(x.sel):null;
    if(hl){ hl.classList.add("gtut-hl"); try{ hl.scrollIntoView({block:"center"}); }catch(_){} }
    e.innerHTML=jpWrap(`<div class="box"><small>使い方 ${i+1} / ${steps.length}</small><b>${x.t}</b><p>${x.d}</p><div class="grow2"><button class="gbtn sm" id="tSkip">閉じる</button><button class="gbtn sm pri" id="tNext">${i===steps.length-1?"はじめる":"次へ"}</button></div></div>`);
    e.classList.add("on"); e.classList.toggle("top",!!x.top); $("tSkip").onclick=end; $("tNext").onclick=()=>{ i++; if(i>=steps.length) end(); else show(); }; };
  show();
}
const TUT_HUB=[{t:"ここは育成の画面です",d:"試合と試合の間に、カードで選手を鍛えます。順番に見ていきましょう。"},
  {sel:".gtop",t:"チームと総合力",d:"右のアルファベットがチームの総合力です。F から SS まであり、A+ のように ＋ と − が付きます。丸は今の大会の勝ち負けです。"},
  {sel:".gbars",t:"体調と雰囲気",d:"体調は練習で減り、休養で戻ります。80を下回ると試合で動きが鈍り、50未満だと練習の伸びが半分、25未満ではケガをすることもあります。雰囲気は勝敗や出来事で変わり、良いと試合で粘り強くなります。"},
  {sel:".gbd",t:"試合までの道のり",d:"右端の「試」に着くと試合です。↑は成長、♪はリフレッシュ、！はトラブル、？は出来事、★は特訓（特殊能力を覚える）のマスです。"},
  {sel:".ghand",t:"カードを1枚選ぶ",d:"選んだ練習をして、大きい数字の分だけ進みます。数字が大きいほど効果（↑の数）も大きく、小さいほど試合までの回数が増えます。下の色は止まるマスです。"},
  {sel:".gtiles",t:"選手",d:"5人の能力の段階です。★はIGL。選手をタップすると、詳しい能力、性格、特殊能力が見られ、IGLも変えられます。"}];
const TUT_MATCH=[{t:"ここは試合の画面です",d:"試合は自動で進みます。コーチは見守り、要所で指示を出します。"},
  {sel:"#ghud",t:"スコア",d:"13ラウンド先取です。12ラウンドで攻めと守りが入れ替わります。"},
  {sel:"#main",t:"マップ",d:"青い輪が自分の選手、赤い輪が相手です。顔の右上の印はロール、★はIGLです。下の端に選手のコールが出て、黄色はIGLの作戦コールです。"},
  {sel:"#galive",t:"選手の一覧",d:"倒された選手は薄くなります。"},
  {sel:"#gTOi",top:1,t:"タイムアウト",d:"1試合に2回、ピンチ（3連敗、相手があと1本）とチャンス（自分があと1本、3連取）で自動で入ります。そこで攻め方や守り方を指示できます。買い物は選手が自動で決めます。ハーフタイムにも同じ指示ができます。"},
  {sel:"#gSpd",top:1,t:"速さと見るラウンド",d:"速さは1倍、2倍、4倍で切り替えられます。ふだんは山場のラウンドだけ再生します。「全ラウンド見る」で全部、「結果まで飛ばす」で結果だけになります。"}];
function draftScreen(){
  const n=G.players.length;
  if (n>=5||!G.draft){ delete G.draft; G.igl=null; iglIdx(); return storyThen("team",()=>hub(null,`5人がそろいました。IGLは立ち回りがいちばん高い <b>${esc(G.players[G.igl].name)}</b> に任せています。選手をタップすると変更できます。`)); }
  G.phase="draft"; gsave(); const ag=AGK[n], same=AGK.slice(0,n).filter(a=>ROLE_JA[a]===ROLE_JA[ag]).length;
  screen(`<div class="gtop"><b>トライアウト</b><span>${n+1} / 5人目</span></div>
    <div class="gcard"><p>${roleChip(ag)}　${ROLE_JA[ag]}${same?"（2人目）":""}を1人選んでください。</p>
      <p class="glog" style="margin-top:4px">実力は近いので、能力の形と性格で選びます。契約は2年です。</p>
      ${n?`<div class="glineup" style="margin-top:8px">${G.players.map(p=>faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]],"s")).join("")}</div>`:""}</div>
    ${G.draft[n].map((p,i)=>{ const ty=PTYPES.find(t=>t.n===p.type); return `<button class="gbtn gcand" data-i="${i}"><span class="who">${faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]])}<span><b>${esc(p.name)}</b><em style="color:#9fd0ff">${PERS[p.per].n}</em><small>${PERS[p.per].d}</small></span><u>${grHtml(rating(p))}</u></span>
      ${stLine(p)}</button>`; }).join("")}
    <div style="flex:1"></div><button class="gbtn sm" id="gTitle" style="background:none;border:none;color:var(--muted)">タイトルへ戻る</button>`);
  $("gTitle").onclick=titleScreen;
  document.querySelectorAll(".gcand").forEach(b=>b.onclick=()=>{ const p=G.draft[n][+b.dataset.i]; G.players.push(p); gsave(); draftScreen(); });
}
function oppTeam(stage,mi){ const o0=STAGES[stage].opp[mi], o={n:o0.n,p:Math.min(92,o0.p+2*((G&&G.year||1)-1))}, // 年が進むと相手も少しずつ強くなる
   chs=pickChars(k=>h01(o.n+"ch"+k));
  return {name:o.n,p:o.p,igl:(hashStr(o.n+"igl")>>>4)%5,players:AGK.map((ag,i)=>{ const h=k=>Math.round((h01(o.n+ag+k)-0.5)*10); return {ag,ch:chs[ag],name:OPP_NAMES[(hashStr(o.n)+i*3)%OPP_NAMES.length],face:{s:1,i:(hashStr(o.n)+i*7)%32},aim:o.p+h("a"),sense:o.p+h("s"),skill:o.p+h("k"),mental:o.p+h("m")}; })}; }

// ---- 能力値 → シミュレーターの「選手の癖」 ----
function gameTrait(p,r,b,f){
  if (!GM||!r.mt) return null;
  const T=p.team==="atk"?r.mt.atk:(r.mt.atk==="X"?"Y":"X"), O=T==="X"?"Y":"X", st=GM.st[T][p.ag]; if(!st) return null;
  const oppSkill=Object.values(GM.st[O]).reduce((s,x)=>s+x.skill,0)/5;
  const L=k=>abLv(st,k), n=r.mt.n, atk=p.team==="atk";
  const cond=T===GM.me?GM.cond+GM.my.players.reduce((a,x)=>a+[0,3,8][abLv(x,"mood")],0):75, cm=GK.condLo+(1-GK.condLo)*Math.min(1,cond/GK.condFull);
  const abK=(1+0.025*clamp(st.form||0,-2,2))*(atk?[1,1.025,1.07][L("entry")]:[1,1.025,1.07][L("anchor")])*(n>=10?[1,1.025,1.07][L("late")]:1)*(n===1||n===13?[1,1.05,1.12][L("pistol")]:1); // 調子と特殊能力
  const moodK=T===GM.me?((GM.mood??50)-50)/50:0, mEff=clamp(st.mental+10*moodK,1,99); // 雰囲気：良いとメンタルが底上げされ、撃ち合いも少し良くなる
  let form=1-GK.formVar*(1-mEff/100)*h01(f+"form");
  if (T===GM.me&&GM.boostN===r.mt.n) form*=1.04; // タイムアウト明けの1ラウンドは集中している
  if (L("calm")===2) form=Math.max(form,1); else if (L("calm")===1&&form<1) form+=(1-form)*0.5;
  return { aim:Math.exp(GK.aimE*(rating(st)-50))*cm*abK*(1+0.03*moodK), form,
           rx:clamp(0.85-0.006*st.sense-[0,0.06,0.15][L("react")],0.15,0.85), eager:st.sense<45&&h01(b+"eager")<0.4, hes:[1,0.5,0][L("cover")]*h01(f+"hes")*clamp(1-st.sense/120,0.2,1),
           dk:clamp(0.8+0.004*oppSkill,0.7,1.3)*[1,0.9,0.75][L("trick")], men:L("clutch")===2?1:L("clutch")===1?(1+mEff/100)/2:mEff/100 };
}

// ---- 作戦の指示をシミュレーターの作戦選びに反映 ----
const catA=p=>/_rush_/.test(p.id)?"rush":/_fake_/.test(p.id)?"fake":"exec";
const catD=p=>{ const m=p.id.match(/_d_stack_(\w+)$/); return m?m[1]:"std"; };
const _mtPick=mtPick;
mtPick=function(M,aT,dT,eA,eD){
  let pk=_mtPick(M,aT,dT,eA,eD); if(!GM||M!==GM.M) return pk; const o=GM.orders;
  // IGLの立ち回りが高いほど、相手の傾向を読んだ作戦を選びやすい（読みが無い時に、もう一度だけ考え直す）
  [[aT,0,"ap"],[dT,1,"dp"]].forEach(([T,i,key])=>{ const st=GM.st[T][GM.igl[T]]; if(!st||pk.read[i]||!M.hist.length) return;
    if (mtRng(M)<clamp((st.sense-30)/100,0,0.5)){ const q=_mtPick(M,aT,dT,eA,eD); if(q.read[i]){ pk[key]=q[key]; pk.read[i]=q.read[i]; } } });
  const force=(want,cat,list,key,ri)=>{ if(cat(pk[key])===want) { pk.read[ri]=pk.read[ri]||"コーチの指示"; return; }
    for(let i=0;i<8;i++){ const q=_mtPick(M,aT,dT,eA,eD); if(cat(q[key])===want){ pk[key]=q[key]; pk.read[ri]="コーチの指示"; return; } }
    const c=list.filter(p=>cat(p)===want); if(c.length){ pk[key]=c[Math.floor(mtRng(M)*c.length)]; pk.read[ri]="コーチの指示"; } };
  if (aT===GM.me&&o.atk) force(o.atk,catA,ATTACK_PLANS,"ap",0);
  if (dT===GM.me&&o.def) force(o.def,catD,DEF_PLANS,"dp",1);
  return pk;
};
const _mtBuild=mtBuild;
mtBuild=function(M){ const r=_mtBuild(M); if(GM&&M===GM.M) decorate(r); return r; };
function decorate(r){
  const meSide=r.mt.atk===GM.me?"atk":"def";
  for(const p of r.players){ const mine=p.team===meSide, i=AGK.indexOf(p.ag), src=(mine?GM.my:GM.op).players[i]; p.name=src.name; p.face=src.face; p.color=(mine?MY_COLORS:OP_COLORS)[i]; p.mine=mine; p.igl=p.ag===GM.igl[mine?GM.me:GM.O]; }
  TEAMC[meSide]=MY_TEAMC; TEAMC[meSide==="atk"?"def":"atk"]=OP_TEAMC;
  document.documentElement.style.setProperty("--atk",TEAMC.atk); document.documentElement.style.setProperty("--def",TEAMC.def);
  if (GM.calmN===r.mt.n){ r.mt.mood={atk:0,def:0}; r.mt.run={atk:0,def:0}; } // タイムアウトで流れを切る
  r.meSide=meSide;
}

// ---- シミュレーターの画面まわりで、ゲームでは使わないものを止める ----
openIntro=function(){}; persist=function(){}; noteBadges=function(){};
const _start=start; start=function(){ _start(); gameBoot(); };

// ===== 画面 =====
const GCSS=`
#game{position:fixed;inset:0;z-index:60;background:radial-gradient(120% 80% at 50% 0%,#18223a 0%,#0d0f13 60%);overflow:auto;-webkit-overflow-scrolling:touch;display:none}
body.gscreen #game{display:block}
.gtitle-hero{position:relative;margin:-16px -14px 0;flex:1 0 auto;min-height:250px}.gtitle-bg{position:absolute;inset:0;background-size:cover;background-position:50% 35%;animation:gtfade 1.2s ease-out both;-webkit-mask-image:linear-gradient(#000 62%,transparent);mask-image:linear-gradient(#000 62%,transparent)}
.gtitle-bg::after{content:"";position:absolute;inset:0;background:radial-gradient(70% 45% at 50% 30%,rgba(140,210,255,.22),transparent 70%),linear-gradient(180deg,rgba(7,9,13,.35),rgba(7,9,13,0) 30%,rgba(7,9,13,.55) 75%,rgba(7,9,13,.9))}
.gtitle-txt{position:absolute;left:0;right:0;bottom:8%;z-index:1;text-align:center}
.gtitle-sub{font-size:10px;letter-spacing:.42em;color:#9fc8ff;font-weight:700;opacity:.9;animation:gtup .9s .5s ease-out both}
#game .gtitle-h{font-size:clamp(42px,13vw,68px);font-weight:900;letter-spacing:.04em;line-height:1;margin:6px 0 8px;color:#fff;text-shadow:0 0 18px rgba(140,210,255,.55),0 4px 24px rgba(0,0,0,.8);font-family:"Arial Black","Helvetica Neue",Arial,sans-serif;animation:gtin 1s .3s cubic-bezier(.2,1.2,.3,1) both;background:linear-gradient(100deg,#fff 40%,#cfe9ff 48%,#fff 56%) 200% 0/300% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
#game .gtitle-h{animation:gtin 1s .3s cubic-bezier(.2,1.2,.3,1) both,gtshine 4s 1.6s ease-in-out infinite}
.gtitle-h i{font-style:normal;-webkit-text-fill-color:var(--acc);color:var(--acc);text-shadow:0 0 16px rgba(245,193,75,.8)}
.gtitle-jp{font-size:13px;font-weight:700;letter-spacing:.3em;color:#e6edf7;text-shadow:0 2px 10px #000;animation:gtup .9s .8s ease-out both}
.gtitle-p{color:var(--muted);font-size:12px;line-height:1.6;margin:0;text-align:center}
@keyframes gtfade{from{opacity:0;transform:scale(1.06)}to{opacity:1;transform:none}}@keyframes gtin{from{opacity:0;letter-spacing:.4em;filter:blur(6px)}to{opacity:1;letter-spacing:.04em;filter:none}}@keyframes gtup{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@keyframes gtshine{0%,60%{background-position:200% 0}100%{background-position:-100% 0}}
#gbgv,#gbgsh{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;transition:opacity .6s}#gbgv{object-fit:cover;background:#0d0f13}#gbgsh{background:linear-gradient(180deg,rgba(9,11,16,.3),rgba(9,11,16,.12) 45%,rgba(9,11,16,.45))}#game #gwrap{position:relative;z-index:1}
body.ghubbg #gbgv,body.ghubbg #gbgsh{opacity:1}body.ghubbg #game .gcard,body.ghubbg #game .gtile{background:rgba(22,26,35,.55);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
#game .wrap{max-width:480px;margin:0 auto;padding:16px 14px calc(28px + env(safe-area-inset-bottom));min-height:100%;display:flex;flex-direction:column;gap:12px}
#game h1{font-size:28px;line-height:1.25;margin:0;font-weight:800;letter-spacing:.02em}
#game h2{font-size:13px;margin:0;color:var(--muted);font-weight:700;letter-spacing:.06em;text-transform:none}
#game p{margin:0;line-height:1.6;font-size:14px}
.gcard{background:#161a23;border:1px solid var(--line);border-radius:14px;padding:12px 14px}
.gbtn{white-space:normal;display:block;width:100%;padding:14px 16px;border-radius:12px;border:1px solid var(--line);background:#1d2330;color:var(--text);font-size:16px;font-weight:700;text-align:center;cursor:pointer;touch-action:manipulation}
.gbtn.pri{background:var(--acc);color:#16130a;border-color:transparent}
.gbtn.sm{padding:10px 12px;font-size:14px}
.gbtn:disabled{opacity:.4}
.gbtn small{display:block;font-weight:500;font-size:12px;opacity:.8;margin-top:3px;line-height:1.4}
.gbtn.gwait{pointer-events:none;opacity:.45;transition:opacity .25s}
.grow2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gtop{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.gtop b{font-size:18px}.gtop span{color:var(--muted);font-size:12px}
.gdots{display:flex;gap:5px;margin-left:auto}.gdots i{width:14px;height:14px;border-radius:50%;border:2px solid var(--line);display:block}.gdots i.w{background:#4ade80;border-color:#4ade80}.gdots i.l{background:#ff5a5f;border-color:#ff5a5f}.gdots i.now{border-color:var(--acc)}
.gvs{display:flex;align-items:center;gap:10px}.gvs>div{flex:1;min-width:0}.gvs .n{font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gvs .pw{font-size:26px;font-weight:800;font-variant-numeric:tabular-nums}.gvs .r{text-align:right}.gvs u{text-decoration:none;color:var(--faint);font-weight:800}
.gvs .me .pw{color:${MY_TEAMC}}.gvs .op .pw{color:${OP_TEAMC}}
.gbar{height:8px;border-radius:999px;background:#0b0d11;overflow:hidden}.gbar i{display:block;height:100%;border-radius:999px;background:var(--acc)}
.gcond{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:700}.gcond .gbar{flex:1}.gcond .lo i{background:#ff5a5f}.gcond .mid i{background:#f5c14b}.gcond .hi i{background:#4ade80}
.gpl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;align-items:center;padding:9px 0;border-top:1px solid var(--line)}.gpl:first-of-type{border-top:none;padding-top:2px}
.gpl .who{display:flex;align-items:center;gap:8px;width:150px}.gpl .tok{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:13px;color:#0b0d11;flex:none}
.gpl .nm{font-weight:800;font-size:14px;margin-bottom:3px}
.gface{display:inline-block;width:46px;height:46px;border-radius:50%;border:2.5px solid #333;background-size:800% 400%;background-color:#e8eaee;flex:none}
.gf1{background-image:url(${SPR.f1})}.gf2{background-image:url(${SPR.f2})}
.gface.s{width:30px;height:30px;border-width:2px}.gface.m{width:38px;height:38px}
.gchar{display:inline-block;width:16px;height:16px;border-radius:50%;background-image:url(${SPR.ch});background-size:800% 100%;flex:none}
.gchar.face{background-size:800% 100%!important;background-image:url(${SPR.ch})!important}
.grole{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;color:#fff;white-space:nowrap}
.glineup{display:flex;gap:3px;margin-top:8px;min-width:0}.gvs .glineup .gface{flex:0 1 30px;width:auto;height:auto;aspect-ratio:1;min-width:0}.glineup.r{justify-content:flex-end}
.gst{display:grid;grid-template-columns:1fr 1fr;gap:3px 12px}.gst div{display:flex;justify-content:space-between;align-items:baseline;gap:4px;font-size:11px;color:var(--muted);white-space:nowrap}.gst b{color:var(--text);font-size:13px;text-align:right;font-variant-numeric:tabular-nums}.gst .gbar{height:5px}
.gst b small{font-size:9px;margin-left:2px}.gst .up{color:#4ade80}.gst .dn{color:#ff7a7f}
.glog{font-size:13px;line-height:1.7;color:var(--muted)}.glog b{color:var(--text)}
#gmodal{position:fixed;inset:0;z-index:80;background:#000a;display:none;align-items:flex-end;justify-content:center}
#gmodal.open{display:flex}
#gmodal>div{width:min(480px,100%);max-height:92dvh;overflow:auto;background:#161a23;border:1px solid var(--line);border-radius:18px 18px 0 0;padding:16px 14px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px}
#gmodal h3{margin:0;font-size:18px}#gmodal p{margin:0;font-size:14px;line-height:1.6;color:var(--text)}#gmodal .muted{color:var(--muted);font-size:12px}
.gseg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px}.gseg button{padding:10px 4px;border-radius:10px;border:1px solid var(--line);background:#1d2330;color:var(--text);font-size:13px;font-weight:700;line-height:1.3}.gseg button.on{background:var(--acc);color:#16130a;border-color:transparent}
.gseg button small{display:block;font-size:10px;font-weight:500;opacity:.8}
.gstar{display:block;font-style:normal;font-size:11px;letter-spacing:-1px;color:#f5c542;margin-top:2px}.gstar u{text-decoration:none;color:#ffffff30}.gseg button.on .gstar{color:#7a4a00}.gseg button.on .gstar u{color:#16130a33}
.gord h4{margin:6px 0 5px;font-size:12px;color:var(--muted);font-weight:700}
.gtend{font-size:12px;line-height:1.7;color:var(--muted)}.gtend b{color:var(--text)}
/* 試合画面：シミュレーターの地図だけを残し、上下にゲームの表示を置く */
body.gmatch #app{display:block!important;width:auto!important;margin:0!important;border:none!important;height:100dvh;background:var(--bg)}
body.gmatch header,body.gmatch aside,body.gmatch footer,body.gmatch #tabbar,body.gmatch #elapsed,body.gmatch #hint,body.gmatch #noteNow,body.gmatch #btnZoomReset,body.gmatch #toast,body.gmatch #intro,body.gmatch #tour,body.gmatch #mcard{display:none!important}
body.gscreen #app{visibility:hidden}
body.gmatch main{position:fixed!important;top:var(--ghud);left:max(0px,calc(50% - 240px))!important;right:auto!important;bottom:auto!important;width:min(100vw,480px);height:min(80vw,384px,calc(100dvh - var(--ghud) - 150px));padding:0!important}
body.gmatch #map{pointer-events:none}
body.gmatch #feed .gface.face{width:24px;height:24px;border-width:2.5px;background-size:800% 400%}body.gmatch #feed .gface.dead{filter:grayscale(.9) brightness(.8)}
body.gmatch #result{top:auto;bottom:10px;font-size:14px}
#ghud{position:fixed;top:0;left:max(0px,calc(50% - 240px));width:min(100vw,480px);height:var(--ghud);z-index:20;background:#11141b;border-bottom:1px solid var(--line);display:none;padding:6px 10px;box-sizing:border-box}
body.gmatch #ghud{display:block}
#ghud .sc{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px}
#ghud .t{font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ghud .t small{display:block;font-size:10px;font-weight:600;opacity:.75}
#ghud .t.me{color:${MY_TEAMC}}#ghud .t.op{color:${OP_TEAMC};text-align:right}
#ghud .n{font-size:26px;font-weight:800;font-variant-numeric:tabular-nums;display:flex;gap:8px;align-items:baseline}#ghud .n u{text-decoration:none;color:var(--faint);font-size:16px}#ghud .n .a{color:${MY_TEAMC}}#ghud .n .b{color:${OP_TEAMC}}
#ghud .inf{display:flex;justify-content:center;gap:10px;font-size:11px;color:var(--muted);font-weight:600;margin-top:1px}
#gbot{position:fixed;left:max(0px,calc(50% - 240px));width:min(100vw,480px);bottom:0;top:calc(var(--ghud) + min(80vw,384px,100dvh - var(--ghud) - 150px));z-index:20;background:#11141b;border-top:1px solid var(--line);display:none;flex-direction:column;box-sizing:border-box;padding:8px 10px calc(8px + env(safe-area-inset-bottom));gap:6px}
body.gmatch #gbot{display:flex}
#gbot .btns{display:grid;grid-template-columns:1fr 1fr;gap:6px;flex:none}
#gbot .btns button{white-space:nowrap;padding:10px 2px;border-radius:10px;border:1px solid var(--line);background:#1d2330;color:var(--text);font-size:12px;font-weight:700;line-height:1.2}
#gbot .btns button.on{background:var(--acc);color:#16130a;border-color:transparent}#gbot .btns button:disabled{opacity:.4}
#gbot .alive{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;flex:none}#gbot .alive>span{display:flex;align-items:center;gap:4px;font-size:11px;font-weight:700;padding:3px 4px;border-radius:999px;background:#1d2330;white-space:nowrap;overflow:hidden}#gbot .alive .gface{width:20px;height:20px;border-width:2px}
#gbot .alive>span.dead{opacity:.3;text-decoration:line-through}
#gtick{flex:1;min-height:0;overflow:auto;font-size:12px;line-height:1.65;color:var(--muted)}
#gtick div{display:flex;gap:6px;white-space:nowrap}#gtick b{color:var(--text);min-width:26px}#gtick .w{color:#4ade80}#gtick .l{color:#ff7a7f}#gtick i{font-style:normal;margin-left:auto;font-variant-numeric:tabular-nums;color:var(--text)}
#gwait{position:absolute;inset:0;display:none;place-items:center;background:#0b0d11cc;z-index:6;font-weight:800;font-size:16px;text-align:center;line-height:1.6}
#gwait.on{display:grid}#gwait small{display:block;color:var(--muted);font-size:12px;font-weight:600}
.gres td,.gres th{padding:5px 6px;font-size:13px;text-align:center}.gres th{color:var(--muted);font-size:11px;font-weight:700}.gres td:first-child,.gres th:first-child{text-align:left}.gres{width:100%;border-collapse:collapse}.gres tr+tr td{border-top:1px solid var(--line)}
.gbig{font-size:54px;font-weight:800;text-align:center;font-variant-numeric:tabular-nums;line-height:1.1}.gbig u{text-decoration:none;color:var(--faint);font-size:32px;margin:0 10px}
.gwin{color:#4ade80}.glose{color:#ff7a7f}
.gcenter{text-align:center}
.grd{display:inline-grid;place-items:center;width:14px;height:14px;border-radius:50%;font-style:normal;font-size:9px;font-weight:800;color:#fff;flex:none;margin-right:2px;vertical-align:middle}
#gbot .alive>span{gap:2px;padding:3px 3px}#gbot .alive .grd{margin:0}.gleg{font-size:10px;color:var(--muted);text-align:center;flex:none;white-space:nowrap;overflow:hidden}
.gcand{text-align:left;display:grid;gap:8px;padding:12px}.gcand .who{display:flex;align-items:center;gap:10px}.gcand .who>span:not(.gface){flex:1;min-width:0}.gcand b{font-size:16px}.gcand em{font-style:normal;font-size:11px;font-weight:800;margin-left:8px;color:var(--acc)}.gcand u{text-decoration:none;font-size:24px;font-weight:800;color:${MY_TEAMC};font-variant-numeric:tabular-nums}.gcand .gst{grid-template-columns:repeat(4,auto);justify-content:space-between;gap:3px 10px}.gcand .gst div{justify-content:flex-start;gap:5px;font-size:12px}.gcand .gst div{font-weight:600}
.gboard{display:grid;grid-template-columns:repeat(11,1fr);gap:3px;margin-top:8px}.gboard i{aspect-ratio:1;border-radius:6px;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:12px;color:#fff}
.gboard i.past{opacity:.18}.gboard i.now{outline:3px solid #fff;outline-offset:2px;transform:scale(1.18);box-shadow:0 0 12px 3px #fff9;z-index:1;animation:gnow 1.1s ease-in-out infinite}@keyframes gnow{50%{box-shadow:0 0 4px 1px #fff5}}
.gptr{display:grid;grid-template-columns:repeat(11,1fr);gap:3px;margin-top:8px;height:28px;align-items:end}.gptr b{justify-self:center;text-align:center;font-size:10px;line-height:1.15;color:#fff;white-space:nowrap}.gptr+.gboard{margin-top:4px}.gboard i.match{color:#111}
.gleg2{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:8px;font-size:10px;color:var(--muted)}.gleg2 span{display:flex;align-items:center;gap:3px}.gleg2 i{width:13px;height:13px;border-radius:3px;display:grid;place-items:center;font-style:normal;font-size:9px;font-weight:800;color:#fff}
.gcardbtn{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;text-align:left;align-items:center;padding:10px 8px}.gcardbtn u{grid-row:span 3;text-decoration:none;font-size:32px;font-weight:800;color:var(--acc);width:30px;text-align:center}
.gcardbtn b{font-size:14px}.gmul{font-style:normal;font-size:10px;font-weight:800;margin-left:5px;padding:1px 5px;border-radius:4px;background:var(--acc);color:#16130a;vertical-align:middle}.gcardbtn small{margin:0}.gcardbtn em{font-style:normal;font-size:10px;font-weight:800;padding:2px 7px;border-radius:999px;color:#fff;justify-self:start}
.gabs{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px;font-size:10px;font-weight:800}.gabs span{padding:1px 7px;border-radius:999px;background:#0b0d11;color:var(--muted)}.gabs .ab{background:#8a4be033;color:#c9a8ff}
#gfx{position:fixed;inset:0;z-index:90;background:#080a0eee;display:none;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:20px}#gfx.on{display:flex}#gfx small{color:var(--faint);font-size:11px}
#gfx.vid{justify-content:center;gap:12px;padding-top:calc(50vh + 6px)}#gfx.vid .fxs{height:72px}#gfx.vid .fxc u{font-size:52px}
.fxv{position:absolute;left:0;right:0;top:0;height:50vh;overflow:hidden;background:#000}.fxv video{width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .35s}.fxv video.on{opacity:1}.fxv:after{content:"";position:absolute;left:0;right:0;bottom:0;height:40%;background:linear-gradient(180deg,transparent,#080a0e)}
.fxc{display:flex;align-items:center;gap:14px;animation:gzoom .45s cubic-bezier(.2,1.4,.4,1)}.fxc u{text-decoration:none;font-size:64px;font-weight:800;color:var(--acc);line-height:1}.fxc b{font-size:26px;font-weight:800}
.fxb{width:min(440px,100%)}.fxb i.hop{animation:ghop .23s ease-out}
.fxs{height:92px;display:flex;flex-direction:column;align-items:center;gap:8px;opacity:0}.fxs.on{opacity:1;animation:gzoom .4s cubic-bezier(.2,1.5,.4,1)}.fxs i{width:54px;height:54px;border-radius:14px;display:grid;place-items:center;font-style:normal;font-size:28px;font-weight:800;color:#fff}.fxs b{font-size:20px}
@keyframes gzoom{from{transform:scale(.4);opacity:0}to{transform:none;opacity:1}}@keyframes ghop{0%{transform:translateY(-14px) scale(1.3)}100%{transform:scale(1.18)}}
#gmodal.open>div{animation:gup .28s cubic-bezier(.2,.9,.3,1)}@keyframes gup{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
.gevh{display:flex;align-items:center;gap:8px;margin:-16px -14px 12px;padding:10px 14px;border-radius:18px 18px 0 0;font-weight:800;font-size:13px;color:#fff;letter-spacing:.08em}.gevh i{font-style:normal;width:24px;height:24px;border-radius:8px;background:#0003;display:grid;place-items:center;animation:gzoom .5s cubic-bezier(.2,1.6,.4,1)}
.gst b.up{animation:gflash 1.2s ease-out}.gst b.up small{display:inline-block;animation:gpop .7s cubic-bezier(.2,1.6,.4,1)}@keyframes gflash{0%{text-shadow:0 0 12px #4ade80;transform:scale(1.25)}100%{text-shadow:none;transform:none}}@keyframes gpop{0%{transform:translateY(8px) scale(.3);opacity:0}100%{transform:none;opacity:1}}
.gst b{display:inline-block}
.gopp{display:grid;grid-template-columns:auto 1fr repeat(4,auto);align-items:center;gap:6px;padding:5px 0;border-top:1px solid var(--line);font-size:11px}.gopp:first-of-type{border-top:none}.gopp .n{font-weight:800;font-size:13px;white-space:nowrap;overflow:hidden;display:flex;align-items:center;gap:3px}.gopp .v{color:var(--muted);white-space:nowrap}.gopp .v b{margin-left:2px;color:var(--text);font-size:13px}.gopp .v.hi b{color:#ff7a7f}.gopp .v.lo b{color:#4ade80}
#gwrap,#gmbody,#gtut{word-break:keep-all;overflow-wrap:anywhere;line-break:strict}.gstimg+.gpro{min-height:0}.gstimg{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px;margin-bottom:4px;animation:gfade 1s ease-out}.gwho{display:flex;align-items:center;gap:8px;margin-bottom:10px}.gwho b{color:var(--acc);font-size:14px}.gpro{flex:1;display:grid;place-items:center;text-align:center;min-height:60vh}.gpro .in{animation:gfade 1s ease-out}.gpro h2{font-size:13px!important;letter-spacing:.2em!important;color:var(--acc)!important;margin-bottom:18px!important}.gpro p{font-size:16px!important;line-height:2!important}
.gpro .big{font-size:64px;font-weight:800;color:#ff7a7f;margin-bottom:18px;font-variant-numeric:tabular-nums;animation:gzoom .6s cubic-bezier(.2,1.4,.4,1)}
.gpro.mail .in{text-align:left;background:#161a23;border:1px solid var(--line);border-radius:14px;padding:18px 16px}.gpro.mail h2{letter-spacing:.04em!important}.gpro.mail p{font-size:14px!important;line-height:1.9!important}
@keyframes gfade{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#gtut{position:fixed;inset:0;z-index:97;display:none;align-items:flex-end;justify-content:center}#gtut.on{display:flex}#gtut.top{align-items:flex-start}#gtut.top .box{border-radius:0 0 16px 16px;padding-top:calc(14px + env(safe-area-inset-top))}
#gtut .box{width:min(480px,100%);box-sizing:border-box;background:#1b2130;border:1px solid var(--acc);border-radius:16px 16px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom));display:grid;gap:8px;animation:gup .25s ease-out}
#gtut small{color:var(--acc);font-size:11px;font-weight:800}#gtut b{font-size:17px}#gtut p{margin:0;font-size:13px;line-height:1.7;color:var(--text)}
.gtut-hl{position:relative;z-index:96!important;outline:3px solid var(--acc)!important;outline-offset:3px;border-radius:8px;box-shadow:0 0 0 9999px #0008,0 0 18px 4px #f5c14b88!important}
#game .wrap.fit{min-height:100dvh;height:100dvh;box-sizing:border-box;padding:8px 10px calc(8px + env(safe-area-inset-bottom));gap:7px}
.gr{font-weight:800;font-variant-numeric:tabular-nums}.gtg{margin-left:6px;font-size:12px!important;color:var(--muted)}.gtg .gr{font-size:17px;margin-left:2px}
.gsub{font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gsub b{color:var(--text)}
.gbars .gcond{font-size:11px;gap:6px}.fit .gcard{padding:8px 10px}.fit .gbd .gptr{margin-top:0;height:24px}
.gmsg{flex:0 0 auto;min-height:3.2em;max-height:5.2em;overflow:auto;font-size:12px!important;line-height:1.5!important}.fit .gtiles{flex:1 1 auto;min-height:0}.fit .gtile{justify-content:center}
.fit .gcardbtn{padding:7px 6px;gap:1px 6px}.fit .gcardbtn u{font-size:28px;width:26px}.fit .gcardbtn b{font-size:13px}.fit .gcardbtn small{font-size:11px;line-height:1.3}
.gtiles{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}
.gtile{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 1px 5px;border-radius:10px;border:1px solid var(--line);background:#161a23;color:var(--text);position:relative;min-width:0}
.gtile .nm{font-size:11px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:clip;max-width:100%;flex:none;line-height:1.3}.gtile .nm i{font-style:normal}.gtile .fm{font-size:9px;font-weight:800;flex:none;line-height:1.3}
.gtile .g4{display:grid;grid-template-columns:1fr;gap:1px;width:100%;margin-top:2px;padding:3px 0 0;border-top:1px solid #262c38}.gtile .g4>span{position:relative;display:flex;justify-content:space-between;align-items:center;white-space:nowrap;padding:0 5px 0 3px}.gtile .g4 i{font-style:normal;font-size:9px;color:#9aa3b5;letter-spacing:-.06em}.gtile .g4 .gr{font-size:13.5px;line-height:1.15}.gtile .g4 em{position:absolute;right:-1px;top:-2px;font-style:normal;font-size:7px;color:#4ade80}.gtile .g4 .dn em{color:#ff7a7f}
.gtile .g4 .up{animation:gflash 1.2s ease-out}.gtile .abn{position:absolute;top:3px;right:4px;font-size:9px;font-weight:800;display:flex;flex-direction:column;align-items:flex-end;line-height:1.1}
.gbars{grid-template-columns:1fr 1fr auto}.gmoneyb{background:#2a2410;border:1px solid #6b5520;color:#ffd36b;border-radius:8px;font-size:11px;font-weight:800;padding:2px 8px;min-height:0;line-height:1.2}.gmoneyb.red{background:#3a1416;border-color:#a33;color:#ff6b6b}.gmoneyb i{display:block;font-style:normal;font-size:9px;color:#ffb14a}
.gmoney td{font-size:13px}.gmoney .gsum td{border-top:1px solid #333a48;font-weight:800}.ginv{display:flex;flex-direction:column;gap:4px}.ginv small{color:var(--muted);font-size:12px}.ginv button{margin-top:4px}.gbtn[disabled]{opacity:.4}
.gdates{display:grid;grid-template-columns:repeat(11,1fr);gap:3px;margin-top:3px}.gdates span{text-align:center;font-size:9px;color:var(--muted);line-height:1.1;white-space:nowrap}.gdates span.m{color:#ffd36b;font-weight:800}
.gslui{background:#0b0f16;border:1px solid #2a3140;border-radius:10px;padding:8px;margin:8px 0;pointer-events:none}.gslui .gbtn{margin:4px 0}.gslui .ginv{margin:4px 0}.gslui .gboard{margin-top:2px}
#gtut.tap{pointer-events:none}#gtut.tap .box{pointer-events:auto}.gtut-hl.gtap{z-index:98!important;animation:gnow 1.1s ease-in-out infinite}
.gfoot{display:flex;justify-content:center;gap:18px}.gfoot button{background:none;border:none;color:var(--muted);font-size:12px;padding:2px 8px;min-height:0;height:auto;line-height:1.3}.fit .gfoot{margin-bottom:-4px}
.gdet{display:grid;gap:6px}.gdet>div{display:grid;grid-template-columns:70px 34px 1fr;align-items:center;gap:8px;font-size:13px}.gdet .gr{font-size:16px}
.gvs .pw .gr{font-size:30px}.gcand u .gr{font-size:24px}.gcand .gst .gr{font-size:14px}
.fit .gopp{padding:3px 0}.gscroll{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:7px;-webkit-overflow-scrolling:touch}.fit .gscroll .gopp{padding:2px 0}.gscroll h2{margin:0 0 2px}.gopp .v .gr{font-size:13px;margin-left:2px}
#gconf{position:fixed;inset:0;z-index:99;pointer-events:none;display:none}
#gfx.rk,#gfx.ab{gap:14px;background:radial-gradient(80% 50% at 50% 40%,#3a2c0acc,#080a0ef2 70%)}#gfx.ab{background:radial-gradient(80% 50% at 50% 40%,#3b1f6acc,#080a0ef2 70%)}#gfx.ab1{background:radial-gradient(80% 50% at 50% 40%,#0f3458cc,#080a0ef2 70%)}#gfx.ab1 .abh{color:#7cc8ff;text-shadow:0 0 18px #3aa0ff}#gfx.ab1 .abf .gface{box-shadow:0 0 26px #3aa0ff}#gfx.ab1 .abn2{text-shadow:0 0 16px #7cc8ff}#gfx.ab2{background:radial-gradient(80% 50% at 50% 40%,#5a3e08dd,#080a0ef2 70%)}#gfx.ab2 .abh{color:#f5c14b;font-size:34px;text-shadow:0 0 22px #ff9d3c}#gfx.ab2 .abf .gface{box-shadow:0 0 36px #f5c14b}#gfx.ab2 .abn2{color:#ffe28a;text-shadow:0 0 20px #f5c14b}
.rkh{font-size:30px;font-weight:800;color:var(--acc);letter-spacing:.06em;animation:gzoom .5s cubic-bezier(.2,1.6,.4,1);text-shadow:0 0 18px #f5c14b88}.rkh.big{font-size:38px;animation:gzoom .5s cubic-bezier(.2,1.6,.4,1),gshake .5s .1s}
.rkl{display:grid;gap:8px;width:min(340px,100%)}.rkr{display:grid;grid-template-columns:auto 1fr auto auto auto;align-items:center;gap:10px;background:#161a23;border:1px solid var(--line);border-radius:12px;padding:8px 12px;opacity:0;animation:gup .35s cubic-bezier(.2,.9,.3,1) forwards}
.rkr.big{border-color:var(--acc);box-shadow:0 0 16px #f5c14b66}.rkr .w{font-weight:800;font-size:14px}.rkr .w small{display:block;color:var(--muted)!important;font-size:11px!important;font-weight:600}.rkr .a{color:var(--muted);font-weight:800;font-size:16px}.rkr .ar{color:var(--faint);font-size:10px}
.rkr b{font-size:26px;font-weight:800;min-width:44px;text-align:right;opacity:0;animation:grk .5s cubic-bezier(.2,1.9,.4,1) forwards}.rkr.big b{font-size:32px;text-shadow:0 0 14px currentColor}.rkm{text-align:center;color:var(--muted);font-size:12px}
@keyframes grk{0%{transform:scale(2.6);opacity:0}100%{transform:none;opacity:1}}@keyframes gshake{0%,100%{transform:none}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
.abh{font-size:30px;font-weight:800;color:#c9a8ff;letter-spacing:.08em;animation:gzoom .5s cubic-bezier(.2,1.6,.4,1);text-shadow:0 0 18px #8a4be0}.abf .gface{width:84px;height:84px;border-width:4px;box-shadow:0 0 26px #8a4be0;animation:gzoom .6s .1s cubic-bezier(.2,1.5,.4,1) backwards}
.abn2{font-size:34px;font-weight:800;color:#fff;animation:grk .6s .35s cubic-bezier(.2,1.8,.4,1) backwards;text-shadow:0 0 16px #c9a8ff}#gfx.ab p{margin:0;font-size:14px;color:var(--text);text-align:center}
#gban{position:absolute;left:0;right:0;top:26%;z-index:7;display:none;flex-direction:column;align-items:center;pointer-events:none}#gban.on{display:flex;animation:gban 2.3s ease-out forwards}
#gban b{font-size:34px;font-weight:800;font-style:italic;color:#fff;letter-spacing:.04em;text-shadow:0 0 14px ${CALL_COL},0 3px 0 #000;background:linear-gradient(90deg,transparent,#000b 20%,#000b 80%,transparent);padding:4px 40px}#gban small{font-size:13px;font-weight:800;color:${CALL_COL};text-shadow:0 2px 0 #000}
@keyframes gban{0%{transform:scale(2.2);opacity:0}9%{transform:scale(1);opacity:1}80%{opacity:1}100%{opacity:0;transform:translateY(-10px)}}
.gbigwin{font-size:54px!important;animation:grk .6s cubic-bezier(.2,1.8,.4,1);text-shadow:0 0 22px #4ade8088}
.gtoi{font-size:11px;color:var(--muted);text-align:center;flex:none}.gtoi b{color:var(--acc);font-size:13px}#gbot .btns{grid-template-columns:1fr 1fr 1fr}
.gbench{display:flex;align-items:center;gap:6px;overflow-x:auto;flex:none}.gbench>span{font-size:10px;font-weight:800;color:var(--muted);flex:none}.gbench button{display:flex;align-items:center;gap:3px;flex:none;padding:2px 8px 2px 2px;border-radius:999px;border:1px solid var(--line);background:#161a23;color:var(--text);font-size:11px;font-weight:700}.gbench .gface{width:24px;height:24px}
.gtile .ct{position:absolute;top:3px;left:4px;font-size:8px;font-weight:800;color:#ff9d3c}
.gcand{flex:none}.gcand.cmp{padding:7px 10px;gap:4px}.gcand.cmp .gface{width:32px;height:32px;border-width:2px}.gcand.cmp b{font-size:15px}.gcand.sel{border-color:var(--acc);background:#2a2412}.gsame{display:block;font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gsame .gr{font-size:12px!important}.gtm{background:#1f2430;border:1px solid var(--line);border-radius:12px}.gcand u{min-width:44px;text-align:right;font-size:14px;font-weight:800;color:var(--acc)}
#gcalls{position:absolute;left:4px;right:4px;bottom:3px;z-index:5;display:flex;flex-direction:column;align-items:flex-start;gap:3px;pointer-events:none}
.gcall{display:flex;align-items:center;gap:6px;max-width:100%;box-sizing:border-box;background:rgba(13,16,22,.82);border-left:4px solid ${MY_TEAMC};border-radius:6px 14px 14px 6px;padding:2px 10px 2px 4px;font-size:12px;font-weight:700;line-height:1.25;color:#eef2f8;animation:gcin .3s cubic-bezier(.2,.9,.3,1.15);transition:opacity .35s}
.gcall .gface{width:22px;height:22px;border-width:2px}.gcall b{color:#bfe0ff;font-size:11px;flex:none}.gcall.out{opacity:0}
.gcall.igl{background:linear-gradient(90deg,rgba(92,68,4,.96),rgba(38,30,8,.94));border-left-color:${CALL_COL};color:#fff0bd;box-shadow:0 0 0 1px ${CALL_COL}88}
.gcall.igl b{color:${CALL_COL}}.gcall em{font-style:normal;font-size:9px;font-weight:800;background:${CALL_COL};color:#1a1403;border-radius:4px;padding:1px 4px;flex:none}
.gigl{display:inline-block;margin-left:6px;font-size:9px;font-weight:800;background:${CALL_COL};color:#1a1403;border-radius:4px;padding:1px 5px;vertical-align:middle}
.gplan{position:absolute;z-index:5;display:flex;align-items:baseline;gap:5px;padding:2px 9px;background:rgba(11,13,18,.86);font-weight:800;color:#fff;pointer-events:none;opacity:0;transition:opacity .3s}.gplan.on{opacity:1}
.gplan i{font-style:normal;font-size:9px;color:var(--muted)}.gplan b{font-size:12px}
#gplanT{top:4px;left:4px;border-left:4px solid var(--atk);border-radius:0 8px 8px 0}#gplanB{bottom:3px;right:4px;border-right:4px solid var(--def);border-radius:8px 0 0 8px;flex-direction:row-reverse}
#gplanT.d{border-left-color:var(--def)}#gplanB.a{border-right-color:var(--atk)}
@keyframes gcin{from{transform:translateX(-105%);opacity:0}to{transform:none;opacity:1}}
/* 世界一の画面 */
#game .wrap.gch{position:relative;padding-top:10px;gap:8px;justify-content:center;text-align:center;overflow:hidden}
.gchbg{position:fixed;inset:0;z-index:-1;background:#07080c center 30%/cover no-repeat;animation:gtfade 1.6s ease-out both}
.gchbg::after{content:"";position:absolute;inset:0;background:radial-gradient(80% 50% at 50% 22%,rgba(245,193,75,.28),transparent 70%),linear-gradient(180deg,rgba(7,8,12,.55),rgba(7,8,12,.78) 45%,rgba(7,8,12,.95))}
.gchray{position:fixed;left:50%;top:21%;width:180vmax;height:180vmax;margin:-90vmax 0 0 -90vmax;z-index:-1;pointer-events:none;opacity:.5;background:repeating-conic-gradient(rgba(255,214,110,.22) 0 6deg,transparent 6deg 18deg);-webkit-mask-image:radial-gradient(circle,#000 0,transparent 38%);mask-image:radial-gradient(circle,#000 0,transparent 38%);animation:gchspin 40s linear infinite}
.gchk{font-size:11px;letter-spacing:.5em;font-weight:800;color:#ffe3a1;text-shadow:0 0 10px rgba(245,193,75,.8);animation:gtup .8s .2s ease-out both}
.gchtro{font-size:58px;line-height:1;filter:drop-shadow(0 0 18px rgba(255,200,80,.9));animation:gchpop .9s .3s cubic-bezier(.2,1.6,.4,1) both,gchbob 3s 1.4s ease-in-out infinite}
#game .gchh{font-size:clamp(56px,17vw,84px);line-height:1;font-weight:900;letter-spacing:.06em;margin:0;background:linear-gradient(100deg,#b7791f 0%,#ffe28a 30%,#fff8dc 42%,#ffd25a 55%,#c98a1d 80%);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 3px 0 #5a3a05) drop-shadow(0 0 22px rgba(245,193,75,.55));animation:gtin 1s .45s cubic-bezier(.2,1.2,.3,1) both,gchshine 3.2s 1.5s ease-in-out infinite}
.gchyr{display:flex;align-items:baseline;justify-content:center;gap:4px;font-weight:900;color:#fff;margin-top:2px;animation:gchstamp .6s 1.1s cubic-bezier(.2,1.5,.4,1) both}
.gchyr small{font-size:16px;color:#ffe3a1;letter-spacing:.1em}.gchyr b{font-size:88px;line-height:.9;font-family:"Arial Black","Helvetica Neue",Arial,sans-serif;color:#fff;text-shadow:0 0 24px rgba(255,210,100,.9),0 4px 0 #b7791f;font-variant-numeric:tabular-nums}.gchyr span{font-size:26px}
.gchsub{font-size:13px;color:#e6edf7;font-weight:700;letter-spacing:.08em;animation:gtup .7s 1.4s ease-out both}
.gchttl{display:inline-block;margin:2px auto 0;padding:5px 16px;border-radius:999px;border:1.5px solid #f5c14b;background:linear-gradient(180deg,rgba(245,193,75,.25),rgba(245,193,75,.08));color:#ffe8a8;font-weight:800;font-size:14px;letter-spacing:.06em;box-shadow:0 0 16px rgba(245,193,75,.35);animation:gchpop .6s 1.6s cubic-bezier(.2,1.6,.4,1) both}
.gchtm{font-size:20px;font-weight:900;color:#fff;letter-spacing:.04em;text-shadow:0 2px 12px #000;animation:gtup .7s 1.8s ease-out both}
.gchfaces{display:flex;justify-content:center;gap:6px;animation:gtup .7s 1.9s ease-out both}.gchfaces>div{display:flex;flex-direction:column;align-items:center;gap:2px;width:58px;font-size:11px;font-weight:800;color:#e8eaf0;white-space:nowrap;overflow:hidden}
.gchfaces .gface{width:46px;height:46px;border-color:#f5c14b;box-shadow:0 0 12px rgba(245,193,75,.6)}
.gchst{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid rgba(245,193,75,.45);border-radius:12px;background:rgba(10,12,18,.6);animation:gtup .7s 2s ease-out both}
.gchst>div{padding:7px 2px}.gchst>div+div{border-left:1px solid rgba(245,193,75,.25)}.gchst i{display:block;font-style:normal;font-size:10px;color:#c9b27a;letter-spacing:.1em}.gchst b{font-size:17px;color:#fff;font-variant-numeric:tabular-nums}
.gchbest{font-size:12px;font-weight:800;color:#c9b27a}.gchbest.new{color:#ff7ad9;text-shadow:0 0 10px rgba(255,107,214,.7);animation:gchpop .6s 2.3s cubic-bezier(.2,1.6,.4,1) both}
.gchdate{font-size:10px;color:#8b92a3;letter-spacing:.2em}
@keyframes gchspin{to{transform:rotate(360deg)}}@keyframes gchpop{from{opacity:0;transform:scale(.3)}to{opacity:1;transform:none}}@keyframes gchbob{50%{transform:translateY(-5px)}}
@keyframes gchshine{0%,100%{background-position:100% 0}50%{background-position:0 0}}@keyframes gchstamp{from{opacity:0;transform:scale(2.4)}to{opacity:1;transform:none}}
#game input[type=text]{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid var(--line);background:#0b0d11;color:var(--text);font-size:16px}
`;
function gameDom(){
  const st=document.createElement("style"); st.textContent=GCSS; document.head.appendChild(st);
  document.documentElement.style.setProperty("--ghud","64px");
  const add=(id,html="")=>{ const e=document.createElement("div"); e.id=id; e.innerHTML=html; document.body.appendChild(e); return e; };
  add("game",`<video id="gbgv" muted playsinline webkit-playsinline preload="auto" aria-hidden="true"></video><div id="gbgsh"></div><div class="wrap" id="gwrap"></div>`); add("gmodal",`<div id="gmbody"></div>`);
  add("ghud"); add("gbot",`<div class="alive" id="galive"></div><div class="gleg">${[["blitz","デュエリスト"],["echo","イニシエーター"],["lock","センチネル"],["haze","スモーク"]].map(([a,n])=>roleDot(a)+n).join("　")}　<b style="color:${CALL_COL}">★</b>IGL</div><div id="gtick"></div><div class="gtoi" id="gTOi"></div><div class="btns"><button id="gAll">全ラウンド見る</button><button id="gSpd"></button><button id="gSkip">結果まで飛ばす</button></div>`);
  const w=document.createElement("div"); w.id="gwait"; $("main").appendChild(w);
  $("gAll").onclick=()=>{ GM.all=!GM.all; hudBtns(); };
  $("gSpd").onclick=()=>{ GM.speed=GM.speed===1?2:GM.speed===2?4:1; S.speed=GM.speed*ROUND_K; if(G){ G.spd=GM.speed; gsave(); } hudBtns(); };
  $("gSkip").onclick=()=>{ if(!GM||GM.M.over) return; GM.skip=true; hudBtns(); cutHide(); planTags(false); if(S.playing){ S.playing=false; finishRound(); } };
  const gc=document.createElement("div"); gc.id="gcalls"; $("main").appendChild(gc);
  for(const id of ["gplanT","gplanB"]){ const e=document.createElement("div"); e.id=id; e.className="gplan"; $("main").appendChild(e); }
  setInterval(hudTick,120);
}
// 育成画面の背景動画（暗くぼかした練習風景。ミュート・自動再生・インライン）。今いるマスの種類に合う動画を流し、終わったら同じ種類の次の動画へ
const BG_BY={start:["practice","coach"],none:["practice","screen"],plus:["practice","screen"],cond:["lounge"],minus:["trouble"],event:["event"],sp:["coach"],match:["match"],fund:["event"],scout:["coach"]};
const BG_BAD=new Set(); let bgKey="", bgI=0;
function hubBg(on,key){ const v=$("gbgv"); if(!v) return;
  if(!on){ document.body.classList.remove("ghubbg"); v.pause(); return; }
  const list=(BG_BY[key]||BG_BY.none).filter(n=>!BG_BAD.has(n)); if(!list.length){ document.body.classList.remove("ghubbg"); return; }
  document.body.classList.add("ghubbg");
  if(!v.dataset.init){ v.dataset.init=1; v.muted=true;
    v.onended=()=>{ const l=(BG_BY[bgKey]||BG_BY.none).filter(n=>!BG_BAD.has(n)); if(l.length>1){ bgI=(bgI+1)%l.length; v.src=`bg/${l[bgI]}.mp4`; } else v.currentTime=0; v.play().catch(()=>{}); };
    v.onerror=()=>{ const n=(v.getAttribute("src")||"").replace(/^bg\/|\.mp4$/g,""); BG_BAD.add(n); bgKey=""; if(document.body.classList.contains("ghubbg")) hubBg(true,v.dataset.key); }; }
  if(key!==bgKey||!v.getAttribute("src")){ bgKey=key; v.dataset.key=key; bgI=Math.floor(Math.random()*list.length); v.src=`bg/${list[bgI]}.mp4`; }
  v.play().catch(()=>{}); }
const show=cls=>{ document.body.classList.remove("gscreen","gmatch"); document.body.classList.add(cls); };
// 日本語の改行：文節の切れ目（句読点のあと、助詞のあと、ひらがな→漢字/カタカナの変わり目）にだけ <wbr> を入れ、CSSの keep-all で単語の途中では折り返さない
const JP_H=/[ぁ-ゖ]/, JP_W=/[一-龯々〆ァ-ヺA-Za-z0-9０-９Ａ-Ｚａ-ｚ「『（【]/, JP_P=/[、。！？!?」』）】…]/, JP_NOB=/[、。！？!?」』）】…ーっゃゅょぁぃぅぇぉッャュョァィゥェォ]/, JP_PART=/[がのをにへとでもはや]/;
function jpSeg(t){ let o=""; for(let i=0;i<t.length;i++){ const a=t[i], b=t[i+1]; o+=a; if(b==null||JP_NOB.test(b)) continue;
    let br=false;
    if (JP_P.test(a)) br=!JP_P.test(b);
    else if (JP_H.test(a)&&JP_W.test(b)){ // ひらがなの後ろ。漢字1字+ひらがな1字（落ち・勝ち）は送りがななので切らない。助詞なら切る
      const p=t[i-1]; br=!(p&&/[一-龯々]/.test(p)&&!JP_PART.test(a)) && !(a==="お"||a==="ご"); }
    else if (b==="「"||b==="『") br=true;
    if (br) o+="<wbr>"; } return o; }
const jpWrap=html=>html.replace(/(<[^>]*>)|([^<]+)/g,(m,tag,txt)=>tag?tag:jpSeg(txt));
function screen(html,fit){ html=jpWrap(html); show("gscreen"); hubBg(false); $("gwrap").classList.remove("gch"); $("gwrap").classList.toggle("fit",!!fit); $("gwrap").innerHTML=html; $("game").scrollTop=0; }
function modal(html){ html=jpWrap(html); $("gmbody").innerHTML=html; $("gmodal").classList.add("open"); }
function closeModal(){ $("gmodal").classList.remove("open"); }
// 開いた直後の誤タップ防止：しばらくボタンを押せなくする（薄く表示し、時間が来たら押せるようになる）
function tapGuard(ms=900){ const bs=[...document.querySelectorAll("#gmbody button")]; if(AUTO||!bs.length) return; bs.forEach(b=>b.classList.add("gwait")); setTimeout(()=>bs.forEach(b=>b.classList.remove("gwait")),ms); }

// 地図の上の選手：キャラの絵の下に選手名を出す
const _drawFace=drawFace;
drawFace=function(p,x,y,rr,gray){
  const fi=p.face&&FACE_IMG[p.face.s];
  if (fi&&fi.complete&&fi.naturalWidth){ ctx.save(); ctx.beginPath(); ctx.arc(x,y,rr,0,7); ctx.clip(); if(gray) ctx.filter="grayscale(1)"; ctx.drawImage(fi,(p.face.i%8)*96,Math.floor(p.face.i/8)*96,96,96,x-rr,y-rr,rr*2,rr*2); ctx.restore();
    if(!gray){ ctx.save(); ctx.lineWidth=Math.max(2,rr*.2); ctx.strokeStyle=p.mine?MY_TEAMC:OP_TEAMC; ctx.beginPath(); ctx.arc(x,y,rr,0,7); ctx.stroke(); ctx.restore(); } } // 敵味方がひと目で分かるよう、太い色の輪で囲む
  else _drawFace(p,x,y,rr,gray);
  if (!GM||!p.name||gray) return;
  if (ROLE_S[p.ag]){ const br=Math.max(4.5,rr*.48), bx=x+rr*.78, by=y-rr*.78; ctx.save(); ctx.beginPath(); ctx.arc(bx,by,br,0,7); ctx.fillStyle=ROLE_COL[CHAR_OF[p.ag]]; ctx.fill(); ctx.lineWidth=1; ctx.strokeStyle="#fff"; ctx.stroke();
    ctx.font=`800 ${Math.round(br*1.25)}px system-ui,sans-serif`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillStyle="#fff"; ctx.fillText(ROLE_S[p.ag],bx,by+br*.08); ctx.restore(); } // 右上にロールの印
  ctx.save(); ctx.font=`700 ${Math.max(7,Math.round(rr*.62))}px system-ui,sans-serif`; ctx.textAlign="center"; ctx.textBaseline="top"; ctx.lineWidth=2.5; ctx.strokeStyle="rgba(0,0,0,.8)"; ctx.fillStyle=p.mine?"#bfe0ff":"#ffc9cc";
  const nm=(p.igl&&p.mine?"★":"")+p.name; if(p.igl&&p.mine) ctx.fillStyle=CALL_COL; ctx.strokeText(nm,x,y+rr+2); ctx.fillText(nm,x,y+rr+2); ctx.restore(); };
// 試合のテンポ：1ラウンドの時計を1分にする（12-15 本人「試合時間一ラウンド1分にしてテンポを早くして」）。
// シミュの中は100秒のまま（作戦の動きがその時間で組んであるので）、再生を100/60倍にして、時計も同じ割合で縮めて出す。速さ×1で最長1分
const ROUND_K=100/60;
function gameBoot(){
  CLOCK_K=ROUND_K; ACT_MIN=340; ACT_MAXZ=1.9; ACT_SLOW=0.6; S.size=13;
  gameDom(); sliceChars(); G=LS(GKEY);
  if (QP.has("gdbg")) window.__dbg=code=>eval(code); // 検査用
  if (QP.has("gsim")) return gsim();
  if (QP.has("story")||window.STORY_ONLY){ REEL=true; G=null; return storyReel(); }
  if (QP.has("gtrain")){ AUTO=true; const N=+QP.get("gtrain")||20, sum=Array(9).fill(0), cs=Array(9).fill(0), turns=Array(9).fill(0), smart=QP.has("smart"); let abs=0, sps=0;
    for(let g=0;g<N;g++){ newGame("t"); G.players=G.draft.map(c=>pick(c)); delete G.draft; G.igl=null;
      for(let m=0;m<9;m++){ G.stage=Math.floor(m/3); G.mi=m%3; newBoard(); while(G.pos<BOARD_N-1){ let hi=rnd(0,3); if(smart) hi=G.hand.map((c,i)=>[c.n+(G.cond<70&&c.k==="rest"?-3:0)+(G.cond<60&&c.k==="scrim"?3:0),i]).sort((a,b)=>a[0]-b[0])[0][1]; doCard(hi,rnd(0,4)); turns[m]++; }
        cs[m]+=G.cond; sum[m]+=avgOf(G.players)*(GK.condLo+(1-GK.condLo)*Math.min(1,G.cond/70)>=1?1:1); const d=[]; G.players.forEach((p,i)=>{ addStat(d,i,pick(STATS)[0],1); if(Math.random()<0.5) addStat(d,i,pick(STATS)[0],1); }); G.cond=clamp(G.cond-14,0,100);
        if (m%3===2&&m<8) G.players.forEach((p,i)=>{ for(const [k] of STATS) addStat(d,i,k,3); }), G.cond=clamp(G.cond+25,0,100); }
      abs+=G.players.reduce((a,p)=>a+(p.ab||[]).length,0); sps=(sps||0)+G.players.reduce((a,p)=>a+(p.sp||[]).length,0); }
    const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify({rating:sum.map(x=>Math.round(x/N*10)/10),turns:turns.map(x=>Math.round(x/N*10)/10),abil:abs/N,sp:sps/N,cond:cs.map(x=>Math.round(x/N))}); document.body.appendChild(pre); return; }
  titleScreen();
}
const TITLE_IMG="__TITLEIMG__";
function titleScreen(){
  LASTGR=null;
  const cont=G&&G.phase!=="over"&&G.phase!=="clear";
  screen(`<div class="gtitle-hero"><div class="gtitle-bg" style="background-image:url(${TITLE_IMG})"></div><div class="gtitle-txt"><div class="gtitle-sub">ESPORTS TEAM COACHING SIM</div><h1 class="gtitle-h">THE<i>.</i>COACH</h1><div class="gtitle-jp">弱小チームを、世界一へ。</div></div></div>
    ${cont?`<button class="gbtn pri" id="gCont">つづきから<small>${esc(G.team)}・${STAGES[G.stage].name}</small></button>`:""}
    <div class="gcard"><h2>チーム名</h2><input type="text" id="gName" maxlength="12" value="${esc(cont?"":(G&&G.team)||"")}" placeholder="例：トウキョウ・ライジング" style="margin-top:6px"></div>
    <button class="gbtn ${cont?"":"pri"}" id="gNew">はじめから</button>`);
  if (cont) $("gCont").onclick=()=>G.phase==="prologue"?prologue():G.phase==="intro"?teamIntro():G.phase==="draft"?draftScreen():G.phase==="off"?offseason():hub();
  $("gNew").onclick=()=>{ const go=()=>{ newGame(($("gName").value||"").trim()); closeModal(); prologue(); };
    if (cont) { modal(`<h3>はじめから遊びますか？</h3><p>今の進行状況は消えます。</p><div class="grow2"><button class="gbtn" id="mNo">やめる</button><button class="gbtn pri" id="mYes">はじめから</button></div>`); const nm=($("gName").value||"").trim(); $("mNo").onclick=closeModal; $("mYes").onclick=()=>{ newGame(nm); closeModal(); prologue(); }; }
    else go(); };
}

// ---- 拠点（育成）----
const condCls=c=>c<50?"lo":c<80?"mid":"hi";
// ---- 育成ボード：手札のカードを1枚選ぶと、その練習をして数字の分だけマスを進む。止まったマスで何かが起きる。右端まで行くと試合 ----
const BOARD_N=11;
const SQ={none:{n:"何もなし",c:"#3a4254",i:""},plus:{n:"成長",c:"#2a7de1",i:"↑"},cond:{n:"リフレッシュ",c:"#27a35a",i:"♪"},minus:{n:"トラブル",c:"#d43b46",i:"！"},event:{n:"出来事",c:"#d9a520",i:"？"},sp:{n:"特訓",c:"#8a4be0",i:"★"},match:{n:"試合",c:"#f2f2f2",i:"試"},fund:{n:"資金調達",c:"#c9852b",i:"¥"},scout:{n:"スカウト",c:"#1fb5a5",i:"探"}};
const SQ_W=[["none",3],["plus",5],["cond",2],["minus",4],["event",4],["sp",2]];
const CARDS={shoot:{n:"射撃練習",d:"全員のエイム+1",s:"aim",v:1,c:-5},tactic:{n:"戦術研究",d:"全員の立ち回り+2",s:"sense",v:2,c:-4},skill:{n:"スキル合わせ",d:"全員のスキル+2",s:"skill",v:2,c:-5},mental:{n:"メンタルトレ",d:"全員のメンタル+2、体調+2",s:"mental",v:2,c:2},
  scrim:{n:"練習試合",d:"全員の全能力+1、かなり疲れる",c:-16},solo:{n:"個人特訓",d:"1人を選んで得意を+4、調子も上がる",c:-4},rest:{n:"休養",d:"体調+21、不調の選手が戻る",c:18},
  stream:{n:"配信",job:1,c:-3},ad:{n:"広告撮影",job:1,c:-4},show:{n:"イベント出演",job:1,c:-6}}; // job＝案件カード（練習の代わりにお金と人気。money.js）
// 数字が大きいカードほど練習が濃い（進むマスが多い分、1回の効果が大きい）。端数は確率で切り上げ
const CARD_M=[0,1,1.3,1.6,2];
// 実際に進めるマス数（試合マスで止まるので、数字が残りマスより大きくても効果は進んだ分だけ）
const stepsOf=c=>Math.max(1,Math.min(c.n,BOARD_N-1-G.pos));
const amtTxt=(v,n)=>{ const x=v*CARD_M[n], f=Math.floor(x+1e-9); return x-f>0.01?`${f}〜${f+1}`:`${f}`; };
const amtRoll=(v,n)=>{ const x=v*CARD_M[n], f=Math.floor(x+1e-9); return f+(Math.random()<x-f-1e-9?1:0); };
// 体調の増減：練習は数字が大きいほど濃いので、そのぶん疲れる
const condCost=c=>{ const C=CARDS[c.k]; if(C.job) return C.c; return c.k==="rest"?Math.round(21*CARD_M[c.n]*(G.house?1.2:1)):C.c<0?Math.round(C.c*CARD_M[c.n]*(G.camp?MK.campCond:1)):C.c; }; // ハウスがあると休養の回復が増え、ブートキャンプ中は疲れやすい
const downTxt=v=>v>=0?"":`<br>体調 ${v>-6?"↓":v>-12?"↓↓":"↓↓↓"}`;
const cardDesc=c=>{ const n=c.n, k=c.k, dn=downTxt(condCost(c)); return CARDS[k].job?jobDesc(c):k==="shoot"?`全員のエイム ${upTxt(1,n)}${dn}`:k==="tactic"?`全員の立ち回り ${upTxt(2,n)}${dn}`:k==="skill"?`全員のスキル ${upTxt(2,n)}${dn}`:k==="mental"?`全員のメンタル ${upTxt(2,n)}`:k==="scrim"?`全能力 ${upTxt(1,n)}${dn}`:k==="solo"?`1人の得意 ${upTxt(4,n)}${dn}`:`体調 +${condCost(c)}`; };
const CARD_W=[["shoot",3],["tactic",3],["skill",3],["mental",2],["scrim",2],["solo",2],["rest",4]], JOB_W=[["stream",1],["ad",1],["show",1]]; // 案件カードは赤字の時に出やすい
const TYPE_STAT={"エイム型":"aim","頭脳派":"sense","スキル職人":"skill","鉄のメンタル":"mental"};
const FORM_JA=["絶不調","不調","普通","好調","絶好調"], FORM_COL=["#8b6bff","#5aa2ff","#8a93a6","#ffb14a","#ff5d6c"];
// 特殊能力：特訓マスで覚える。1人3つまで。効き目は gameTrait で試合に反映する
const ABIL={ // n/d＝普通能力（取りやすい）、sn/sd＝特殊能力（その上位版。取りにくい）
  clutch:{n:"粘り強さ",d:"人数不利でも少し崩れにくい",sn:"クラッチの鬼",sd:"人数不利でもまったく崩れない"},
  entry:{n:"切り込み",d:"攻めのとき撃ち合いに少し強い",sn:"切り込み隊長",sd:"攻めのとき撃ち合いにとても強い"},
  anchor:{n:"守備職人",d:"守りのとき撃ち合いに少し強い",sn:"守護神",sd:"守りのとき撃ち合いにとても強い"},
  calm:{n:"安定感",d:"出来の波が小さい",sn:"鉄の心",sd:"出来の波がまったくない"},
  react:{n:"好反応",d:"敵を見てからの動き出しが少し速い",sn:"神反応",sd:"敵を見てからの動き出しがとても速い"},
  brain:{n:"作戦家",d:"IGLを任せると読みが少し増える",sn:"司令塔",sd:"IGLを任せると読みと切り返しが大きく増える"},
  cover:{n:"カバー意識",d:"撃ち合いに入るためらいが減る",sn:"カバーの達人",sd:"ためらわずに撃ち合いに入れる"},
  trick:{n:"スキル慣れ",d:"相手のスキルに少し邪魔されにくい",sn:"スキル巧者",sd:"相手のスキルにほとんど邪魔されない"},
  late:{n:"後半型",d:"10ラウンド目以降に少し強い",sn:"終盤の鬼",sd:"10ラウンド目以降にとても強い"},
  pistol:{n:"ピストル得意",d:"ピストルラウンドに強い",sn:"ピストル名人",sd:"ピストルラウンドにとても強い"},
  mood:{n:"盛り上げ役",d:"チームの体調が少し落ちにくい",sn:"ムードメーカー",sd:"チームの体調が落ちにくい"}};
const abLv=(p,k)=>(p.sp||[]).includes(k)?2:(p.ab||[]).includes(k)?1:0;
const abNm=(k,lv)=>lv===2?ABIL[k].sn:ABIL[k].n, abDs=(k,lv)=>lv===2?ABIL[k].sd:ABIL[k].d;
const AB_COL=["","#7cc8ff","#f5c14b"], AB_MARK=["","◆","✦"];
const abCount=p=>(p.ab||[]).length+(p.sp||[]).length;
let AUTO=false; // 検査用：選択肢を自動で選び、画面を描かない
const wpick=w=>{ let x=Math.random()*w.reduce((a,e)=>a+e[1],0); for(const e of w){ x-=e[1]; if(x<=0) return e[0]; } return w[0][0]; };
const drawCard=()=>({k:wpick(CARD_W.concat(JOB_W.map(([k,w])=>[k,w*(G&&G.money<0?3:1)*(AUTO||(G&&G.tut&&G.tut.money)?1:0)]))),n:rnd(1,4)}); // 案件カードはお金の説明のあとから
function newBoard(atEnd){ G.board=Array.from({length:BOARD_N},(_,i)=>i===BOARD_N-1?"match":wpick(SQ_W)); if(!G.board.includes("sp")&&Math.random()<0.5) G.board[rnd(2,BOARD_N-2)]="sp"; if(G.money!=null) moneyBoard();
  G.pos=atEnd?BOARD_N-1:-1; G.midPaid=!!atEnd; G.hand=(G.hand&&G.hand.length===4)?G.hand:[0,1,2,3].map(drawCard); }
const formOf=p=>clamp(p.form||0,-2,2);
const addForm=(i,v)=>{ const p=G.players[i]; p.form=clamp(formOf(p)+v,-2,2); };
const addCond=v=>{ G.cond=clamp(G.cond+v,0,100); };
// ===== 気持ちよさの演出：音、紙吹雪、ランクアップ、特殊能力の習得、試合中の見出し =====
let AC=null;
function sfx(k){ if(AUTO||(G&&G.mute)) return; try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); if(AC.state==="suspended") AC.resume(); const t=AC.currentTime;
  const tone=(f,st,d,type="triangle",v=0.12)=>{ const o=AC.createOscillator(), g=AC.createGain(); o.type=type; o.frequency.setValueAtTime(f,t+st); g.gain.setValueAtTime(0.0001,t+st); g.gain.linearRampToValueAtTime(v,t+st+0.012); g.gain.exponentialRampToValueAtTime(0.0008,t+st+d); o.connect(g); g.connect(AC.destination); o.start(t+st); o.stop(t+st+d+0.03); };
  if(k==="hop") tone(520,0,.06,"sine",.06); else if(k==="tap") tone(700,0,.05,"sine",.05);
  else if(k==="up"){ tone(880,0,.12); tone(1320,.07,.2); }
  else if(k==="big"){ [523,659,784,1047,1319].forEach((f,i)=>tone(f,i*.08,.3)); tone(1568,.42,.5,"triangle",.1); }
  else if(k==="win"){ [523,523,659,784,1047].forEach((f,i)=>tone(f,i*.13,.35,"square",.06)); [659,784,1047,1319].forEach(f=>tone(f,.7,.9,"triangle",.07)); }
  else if(k==="bad"){ tone(233,0,.28,"sawtooth",.05); tone(185,.14,.36,"sawtooth",.05); }
  else if(k==="ban"){ tone(392,0,.1,"square",.06); tone(587,.07,.1,"square",.06); tone(784,.14,.35,"square",.06); }
  if (navigator.vibrate&&(k==="big"||k==="win"||k==="ban")) navigator.vibrate(k==="win"?[40,40,80]:30); }catch(e){} }
function confetti(n=70,cols=["#f5c14b","#ff5d6c","#3aa0ff","#4ade80","#c9a8ff","#fff"]){ if(AUTO) return;
  let c=$("gconf"); if(!c){ c=document.createElement("canvas"); c.id="gconf"; document.body.appendChild(c); }
  const W=c.width=innerWidth, H=c.height=innerHeight, x=c.getContext("2d"), P=Array.from({length:n},()=>({x:W/2+(Math.random()-.5)*W*.5,y:H*.42,vx:(Math.random()-.5)*11,vy:-Math.random()*13-4,r:Math.random()*5+3,c:cols[Math.floor(Math.random()*cols.length)],a:Math.random()*7,va:(Math.random()-.5)*.5}));
  const t0=performance.now(); c.style.display="block"; cancelAnimationFrame(confetti.h);
  const step=()=>{ const el=performance.now()-t0; x.clearRect(0,0,W,H); for(const p of P){ p.vy+=.38; p.vx*=.985; p.x+=p.vx; p.y+=p.vy; p.a+=p.va; x.save(); x.translate(p.x,p.y); x.rotate(p.a); x.globalAlpha=Math.max(0,1-el/2300); x.fillStyle=p.c; x.fillRect(-p.r,-p.r*.5,p.r*2,p.r); x.restore(); }
    if(el<2300) confetti.h=requestAnimationFrame(step); else c.style.display="none"; }; step(); }
// 段階が上がった能力を見つける：前に見せた時の段階を覚えておき、育成画面に戻るたびに比べる
let LASTGR=null;
const grSnap=()=>({team:grade(avgOf(G.players)),p:G.players.map(p=>Object.fromEntries(STATS.map(([k])=>[k,grade(p[k])])))});
function rankUps(){ const now=grSnap(), old=LASTGR; LASTGR=now; if(!old||old.p.length!==now.p.length) return [];
  const rk=g=>GRL.indexOf(g.replace(/[+-]/,""))*3+(g.endsWith("+")?2:g.endsWith("-")?0:1), ups=[];
  if (rk(now.team)>rk(old.team)) ups.push({team:1,a:old.team,b:now.team,big:1,v:avgOf(G.players)});
  G.players.forEach((p,i)=>STATS.forEach(([k,ja])=>{ const a=old.p[i][k], b=now.p[i][k]; if(rk(b)>rk(a)) ups.push({i,ja,a,b,big:a[0]!==b[0]||b.startsWith("SS")&&!a.startsWith("SS"),v:p[k]}); }));
  return ups.sort((x,y)=>(y.team||0)-(x.team||0)||y.big-x.big); }
function rankFx(ups,done){
  let e=$("gfx"); if(!e){ e=document.createElement("div"); e.id="gfx"; document.body.appendChild(e); }
  const big=ups.some(u=>u.big), show=ups.slice(0,6), timers=[]; let fin=false;
  const end=()=>{ if(fin) return; fin=true; timers.forEach(clearTimeout); e.classList.remove("on","rk"); e.onclick=null; if(done) done(); };
  e.innerHTML=`<div class="rkh ${big?"big":""}">${big?"ランクアップ！！":"ランクアップ！"}</div><div class="rkl">${show.map((u,n)=>`<div class="rkr ${u.big?"big":""}" style="animation-delay:${.25+n*.22}s">${u.team?`<span class="w">チーム総合</span>`:`${faceTok(G.players[u.i].face,ROLE_COL[CHAR_OF[G.players[u.i].ag]],"s")}<span class="w">${nm(u.i)}<small>${u.ja}</small></span>`}<span class="a">${u.a}</span><span class="ar">▶</span><b style="color:${GRC[grIdx(u.v)]};animation-delay:${.45+n*.22}s">${u.b}</b></div>`).join("")}${ups.length>show.length?`<div class="rkm">ほか ${ups.length-show.length} 件</div>`:""}</div><small>タップで閉じる</small>`;
  e.classList.add("on","rk"); e.onclick=end;
  show.forEach((u,n)=>timers.push(setTimeout(()=>sfx(u.big?"big":"up"),300+n*220)));
  if (big) timers.push(setTimeout(()=>confetti(90),350));
  timers.push(setTimeout(end,1900+show.length*260+(big?700:0)));
}
function abilFx(i,k,done,sub,lv=1){
  let e=$("gfx"); if(!e){ e=document.createElement("div"); e.id="gfx"; document.body.appendChild(e); }
  let fin=false; const end=()=>{ if(fin) return; fin=true; clearTimeout(h); e.classList.remove("on","ab"); e.onclick=null; done(); };
  e.innerHTML=`<div class="abh">${lv===2?"特殊能力 GET！！":"能力 GET！"}</div>${sub?`<div style="font-size:14px;font-weight:800;color:#fff;text-align:center">${sub}</div>`:""}<div class="abf">${faceTok(G.players[i].face,AB_COL[lv])}</div><div class="abn2">${AB_MARK[lv]} ${abNm(k,lv)}</div><p>${nm(i)}：${abDs(k,lv)}</p><small>タップで閉じる</small>`;
  e.classList.remove("ab1","ab2"); e.classList.add("on","ab","ab"+lv); e.onclick=null; setTimeout(()=>{ if(!fin) e.onclick=end; },800); sfx(lv===2?"big":"up"); if(lv===2) confetti(160,["#f5c14b","#ffe28a","#fff","#ff9d3c"]); else confetti(50,["#7cc8ff","#3aa0ff","#fff"]); const h=setTimeout(end,lv===2?3200:2200);
}
function banner(txt,sub){ let e=$("gban"); if(!e){ e=document.createElement("div"); e.id="gban"; $("main").appendChild(e); }
  e.innerHTML=`<b>${txt}</b>${sub?`<small>${sub}</small>`:""}`; e.classList.remove("on"); void e.offsetWidth; e.classList.add("on"); sfx("ban"); clearTimeout(banner.h); banner.h=setTimeout(()=>e.classList.remove("on"),2300); }
function playerRows(ps,delta){
  return `<div class="gtiles">${ps.map((p,i)=>`<button class="gtile" data-pi="${i}">${faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]],"m")}<span class="nm">${ps===G.players&&i===iglIdx()?`<i style="color:${CALL_COL}">★</i>`:""}${esc(p.name)}</span>
    <span class="fm" style="color:${FORM_COL[formOf(p)+2]}">${FORM_JA[formOf(p)+2]}</span>
    <span class="g4">${STATS.map(([k,ja])=>{ const d=delta&&delta[i]&&delta[i][k]; return `<span class="${d>0?"up":d<0?"dn":""}"><i>${ja==="立ち回り"?"立回り":ja}</i>${grHtml(p[k])}${d>0?"<em>▲</em>":d<0?"<em>▼</em>":""}</span>`; }).join("")}</span>
    ${abCount(p)?`<span class="abn">${(p.sp||[]).length?`<b style="color:${AB_COL[2]}">✦${p.sp.length}</b>`:""}${(p.ab||[]).length?`<b style="color:${AB_COL[1]}">◆${p.ab.length}</b>`:""}</span>`:""}${(p.c??2)<=1?`<span class="ct">最終年</span>`:""}</button>`).join("")}</div>`;
}
// 選手をタップした時の詳しい画面：能力の段階と次の段階までの進み具合、性格、特殊能力、IGLの変更
function playerDetail(i,back){
  const p=G.players[i], ty=PTYPES.find(t=>t.n===p.type);
  modal(`<div style="display:flex;align-items:center;gap:12px">${faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]])}<div><h3>${esc(p.name)}${i===iglIdx()?`<span class="gigl">IGL</span>`:""}</h3>${roleChip(p.ag)} <span style="font-size:12px;font-weight:800;color:${FORM_COL[formOf(p)+2]}">${FORM_JA[formOf(p)+2]}</span></div></div>
    <div class="gdet">${STATS.map(([k,ja])=>`<div><span>${ja}</span>${grHtml(p[k])}<span class="gbar"><i style="width:${Math.max(4,(((p[k]-15)%10+10)%10)*10+5)}%;background:${GRC[grIdx(p[k])]}"></i></span></div>`).join("")}</div>
    <p class="muted">バーは次の段階までの進み具合です。エイムは撃ち合い、立ち回りは判断の速さ、スキルは相手の妨害、メンタルは不利な場面に効きます。</p>
    ${p.per?`<p><b>${PERS[p.per].n}</b>　${PERS[p.per].d}</p>`:""}
    ${(p.sp||[]).map(k=>`<p><b style="color:${AB_COL[2]}">✦ ${abNm(k,2)}</b>　${abDs(k,2)}</p>`).join("")}${(p.ab||[]).map(k=>`<p><b style="color:${AB_COL[1]}">◆ ${abNm(k,1)}</b>　${abDs(k,1)}</p>`).join("")}<p class="muted">${abCount(p)?"":"能力はまだありません。"}◆普通能力は、能力が C・B・A・S に届いた時に覚えることがあります。✦特殊能力は普通能力の上位版で、特訓のマスの挑戦か、能力が SS に届いた時にまれに目覚めます（1人4つまで、特殊能力は2つまで）。</p>
    <p class="muted">給料：月${yen(salOf(p))}　契約：残り ${p.c??2} 年${(p.c??2)<=1?"（今年で切れます。年の終わりに更新するか決めます）":""}</p>
    ${i===iglIdx()?`<p class="muted">この選手がIGLです。試合中に作戦を決めて声をかけます。</p>`:`<button class="gbtn sm" id="mIgl">IGLにする<small>立ち回りが高いほど、読みと切り返しが増えます</small></button>`}
    <button class="gbtn sm pri" id="mNo">閉じる</button>`);
  $("mNo").onclick=closeModal; if($("mIgl")) $("mIgl").onclick=()=>{ G.igl=i; gsave(); closeModal(); back(); };
}
function benchDetail(j,back){
  const p=G.bench[j], same=G.players.map((q,i)=>[q,i]).filter(([q])=>ROLE_JA[q.ag]===ROLE_JA[p.ag]);
  modal(`<div style="display:flex;align-items:center;gap:12px">${faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]])}<div><h3>${esc(p.name)}<span class="gigl" style="background:#3a4254;color:#fff">ベンチ</span></h3>${roleChip(p.ag)}</div></div>
    <div class="gdet">${STATS.map(([k,ja])=>`<div><span>${ja}</span>${grHtml(p[k])}<span class="gbar"><i style="width:${Math.max(4,(((p[k]-15)%10+10)%10)*10+5)}%;background:${GRC[grIdx(p[k])]}"></i></span></div>`).join("")}</div>
    ${p.per?`<p><b>${PERS[p.per].n}</b>　${PERS[p.per].d}</p>`:""}<p class="muted">契約：残り ${p.c??2} 年。ベンチの選手は試合に出ませんが、全員でやる練習では一緒に伸びます。</p>
    ${same.map(([q,i])=>`<button class="gbtn sm" data-sw="${i}">${esc(q.name)} と交代して試合に出す<small>総合 ${grade(rating(q))} → ${grade(rating(p))}</small></button>`).join("")}
    <button class="gbtn sm pri" id="mNo">閉じる</button>`);
  $("mNo").onclick=closeModal; document.querySelectorAll("#gmbody [data-sw]").forEach(b=>b.onclick=()=>{ const i=+b.dataset.sw, q=G.players[i]; p.ag=q.ag; G.players[i]=p; G.bench[j]=q; if(G.igl===i) G.igl=null; LASTGR=null; gsave(); closeModal(); back(); });
}
// ---- 年の終わり：契約の更新（毎年2人まで）→ スカウト（4人から2人まで）→ 空いた枠を埋めて次の年へ ----
const roster=()=>G.players.filter(Boolean).concat(G.bench||[]);
function genPlayer(ag,base,usedN,usedF){ const bonus={blitz:{aim:8},echo:{sense:8},haze:{skill:8},volt:{aim:4,skill:4},lock:{mental:8}}, ty=pick(PTYPES);
  const nmFree=NAME_POOL.filter(n=>!usedN.has(n)), name=nmFree.length?pick(nmFree):pick(NAME_POOL)+rnd(2,9); usedN.add(name);
  let fi=null; for(let t=0;t<30;t++){ const x=CHAR_OF[ag]*8+rnd(0,7); if(!usedF.has(x)||t>20){ fi=x; break; } } usedF.add(fi);
  const p={ag,name,face:{s:2,i:fi},ch:MY_CH[ag],c:2,per:pick(Object.keys(PERS)),form:0,ab:[]}; for(const [k] of STATS) p[k]=clamp(Math.round(base+rnd(-3,3)+(bonus[ag][k]||0)+(ty.m[k]||0)-3),5,95); return p; }
function seasonEnd(){ // 敗退した時に1回だけ：契約を1年進める。赤字なら選手が1人離れる
  for(const p of roster()) p.c=(p.c??2)-1; G.off={step:"renew",keep:[]}; G.phase="off"; gsave(); }
// 今いるメンバーの能力（年の終わりの契約更新とトライアウトで、候補と見比べるため）
const sameRoleTxt=p=>{ const m=roster().filter(q=>ROLE_JA[q.ag]===ROLE_JA[p.ag]); return `<small class="gsame">今の${ROLE_JA[p.ag]}：${m.length?m.map(q=>`${esc(q.name)} ${grHtml(rating(q))}`).join("、"):"いない"}</small>`; };
function teamView(back){ const O=G.off||{}, row=(p,tag)=>`<div class="gcand cmp gtm"><span class="who">${faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]],"m")}<span><b>${esc(p.name)}</b><em style="color:#9fd0ff">${ROLE_JA[p.ag]}${tag}</em>${(p.sp||[]).length?`<em style="color:${AB_COL[2]}">✦${p.sp.length}</em>`:""}${(p.ab||[]).length?`<em style="color:${AB_COL[1]}">◆${p.ab.length}</em>`:""}</span><u>${grHtml(rating(p))}</u></span>${stLine(p)}</div>`,
    cTag=p=>p.c<=0?((O.keep||[]).includes(p.name)?"・更新する":"・契約切れ"):`・契約あと${p.c}年`;
  modal(`<h3>今のメンバー</h3><p class="muted">チーム総合 ${grHtml(avgOf(G.players.filter(Boolean)))}　右の大きな文字は各選手の総合です。</p>
    ${G.players.filter(Boolean).map(p=>row(p,cTag(p))).join("")}${(G.bench||[]).map(p=>row(p,"・ベンチ"+cTag(p))).join("")}
    <button class="gbtn sm pri" id="mNo">閉じる</button>`);
  $("mNo").onclick=closeModal; }
function offseason(){ G.bench=G.bench||[]; moneyInit();
  const O=G.off||(G.off={step:"renew",keep:[]}), yr=G.year||1;
  if (O.gone==null){ O.gone=G.money!=null?(yearEndMoney()||""):""; gsave(); } // 年末に赤字なら、給料の高い選手が1人離れる
  const exp=roster().filter(p=>p.c<=0), goneTxt=O.gone?`<div class="gcard glog" style="border-color:#ff6b6b">${O.gone}</div>`:"";
  if (O.step==="renew"){
    if (!exp.length){ O.step="scout"; gsave(); return offseason(); }
    const draw=()=>{ screen(`<div class="gtop"><b>契約の更新</b><span>${yr}年目の終わり</span></div>
      ${goneTxt}<div class="gcard"><p>2年契約が切れた選手が ${exp.length} 人います。更新できるのは<b>2人まで</b>です。残す選手を選んでください。選ばなかった選手はチームを離れます。更新すると給料は今の実力に合わせた額になります。</p><p class="glog">所持金 ${yenHtml(G.money??0)}</p></div>
      ${exp.map((p,n)=>`<button class="gbtn gcand cmp ${O.keep.includes(p.name)?"sel":""}" data-i="${n}"><span class="who">${faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]],"m")}<span><b>${esc(p.name)}</b><em style="color:#9fd0ff">${ROLE_JA[p.ag]}${G.bench.includes(p)?"・ベンチ":""}</em>${(p.sp||[]).length?`<em style="color:${AB_COL[2]}">✦${p.sp.length}</em>`:""}${(p.ab||[]).length?`<em style="color:${AB_COL[1]}">◆${p.ab.length}</em>`:""}</span><u>${O.keep.includes(p.name)?"残す":grHtml(rating(p))}</u></span>${stLine(p)}${G.money!=null?`<small class="gsame">給料 月${yen(salOf(p))} → 更新後 月${yen(wantOf(p))}</small>`:""}</button>`).join("")}
      <div style="flex:1"></div><button class="gbtn sm" id="gTeam">今のメンバーの能力を見る</button><button class="gbtn pri" id="gNext">これで決める（${O.keep.length} / 2人 更新）</button>`,true); $("gTeam").onclick=()=>teamView();
      document.querySelectorAll(".gcand").forEach(b=>b.onclick=()=>{ const nm0=exp[+b.dataset.i].name, k=O.keep.indexOf(nm0); if(k>=0) O.keep.splice(k,1); else if(O.keep.length<2) O.keep.push(nm0); gsave(); draw(); });
      $("gNext").onclick=()=>{ const left=[]; for(const p of exp){ if(O.keep.includes(p.name)){ p.c=2; p.sal=wantOf(p); } else left.push(p.name); }
        G.players=G.players.map(p=>p&&p.c<=0?null:p); G.bench=G.bench.filter(p=>p.c>0); O.left=left; O.step="scout"; gsave(); offseason(); }; };
    return draw(); }
  if (O.step==="scout"){
    if (!O.cands){ const usedN=new Set(roster().map(p=>p.name)), usedF=new Set(roster().map(p=>p.face.i)), holes=AGK.filter((a,i)=>!G.players[i]), base=avgOf(roster().length?roster():[{aim:40,sense:40,skill:40,mental:40}]);
      const ags=holes.slice(0,4); while(ags.length<4) ags.push(pick(AGK)); O.cands=ags.map((ag,n)=>{ const star=n===3||Math.random()<0.15; const p=genPlayer(ag,base+(star?6:rnd(-5,1)),usedN,usedF); p.star=star; return p; }); O.cands=scoutJoiners(usedN).concat(O.cands); O.pick=[]; gsave(); } // スカウトで来てくれると決まった選手は先頭に
    const room=8-roster().length, max=Math.min(2,room);
    const draw=()=>{ screen(`<div class="gtop"><b>トライアウト</b><span>${yr+1}年目に向けて</span></div>
      ${!O.left?goneTxt:""}<div class="gcard"><p>${O.left&&O.left.length?`${O.left.map(esc).join("、")} が離れました。`:""}<b>${max}人まで</b>獲得できます（2年契約）。同じロールがいればベンチへ（8人まで）。獲得する時に給料を提示します。</p><p class="glog">所持金 ${yenHtml(G.money)}・今の給料の合計 月${yen(salTotal())}</p></div>
      ${O.cands.map((p,n)=>`<button class="gbtn gcand cmp ${O.pick.includes(n)?"sel":""}" data-i="${n}"><span class="who">${faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]],"m")}<span><b>${esc(p.name)}</b><em style="color:#9fd0ff">${ROLE_JA[p.ag]}・${PERS[p.per].n}</em>${p.scouted?`<em style="color:#1fb5a5">★スカウト</em>`:""}${p.legend?`<em style="color:#ffd36b">レジェンド</em>`:""}${p.star?`<em>逸材</em>`:""}</span><u>${O.pick.includes(n)?"獲得":grHtml(rating(p))}</u></span>${stLine(p)}${sameRoleTxt(p)}<small class="gsame">${p.no?`<b style="color:#ff8a8a">断られた</b>`:p.ok?`給料 月${yen(p.sal)}（${p.scouted?"スカウトで提示した額":"合意済み"}）`:`希望の給料 月${yen(wantOf(p))}くらい`}</small></button>`).join("")}
      <div style="flex:1"></div><div style="display:flex;gap:8px"><button class="gbtn sm" id="gTeam" style="flex:0 0 38%">今のメンバー<small>能力を見る</small></button><button class="gbtn pri" id="gNext" style="flex:1">${O.pick.length?`${O.pick.length}人を獲得して次の年へ`:"誰も獲得せず次の年へ"}</button></div>`,true);
      $("gTeam").onclick=()=>teamView(); document.querySelectorAll(".gcand").forEach(b=>b.onclick=()=>{ const n=+b.dataset.i, k=O.pick.indexOf(n); if(k>=0){ O.pick.splice(k,1); gsave(); return draw(); } const p=O.cands[n]; if(O.pick.length>=max||p.no) return;
        if(p.ok){ O.pick.push(n); gsave(); return draw(); }
        tryoutOffer(p,res=>{ if(res===null) return; if(res){ p.ok=1; O.pick.push(n); sfx("up"); } else { p.no=1; delete p.sal; sfx("bad"); } gsave(); draw(); }); });
      $("gNext").onclick=()=>{ const notes=[];
        for(const n of O.pick){ const p=O.cands[n]; delete p.star; delete p.ok; delete p.scouted; let slot=AGK.findIndex((a,i)=>!G.players[i]&&a===p.ag); if(slot<0) slot=AGK.findIndex((a,i)=>!G.players[i]&&ROLE_JA[a]===ROLE_JA[p.ag]);
          if(slot>=0){ p.ag=AGK[slot]; G.players[slot]=p; notes.push(`${esc(p.name)} が加入しました。`); } else { G.bench.push(p); notes.push(`${esc(p.name)} が加入しました（ベンチ）。`); } }
        AGK.forEach((ag,i)=>{ if(G.players[i]) return; const c=G.bench.filter(q=>ROLE_JA[q.ag]===ROLE_JA[ag]).sort((a,b)=>rating(b)-rating(a))[0]; // 空いた枠：同じロールのベンチを上げる。いなければ新人が入る
          if(c){ G.bench.splice(G.bench.indexOf(c),1); c.ag=ag; G.players[i]=c; notes.push(`${esc(c.name)} がベンチから試合に出ます。`); }
          else { const usedN=new Set(roster().map(p=>p.name)), usedF=new Set(roster().map(p=>p.face.i)), r=genPlayer(ag,avgOf(roster())-9,usedN,usedF); G.players[i]=r; notes.push(`${ROLE_JA[ag]}が足りないため、新人の ${esc(r.name)} が入りました。`); } });
        G.year=yr+1; G.stage=0; G.mi=0; G.rec=[]; G.cond=80; G.mood=Math.round((moodOf()+moodBase())/2); G.board=null; G.igl=null; G.pendAb=[]; delete G.off; LASTGR=null; G.phase="hub"; if(G.year===2) G.sq="year2"; gsave();
        hub(null,`<b>${G.year}年目</b>が始まりました。もう一度、国内大会から世界を目指します。相手も去年より少し強くなっています。<br>${notes.join("<br>")}`); }; };
    return draw(); }
}
const bindTiles=back=>document.querySelectorAll(".gtile").forEach(b=>b.onclick=()=>playerDetail(+b.dataset.pi,back));
const upTxt=(v,n)=>{ const x=v*CARD_M[n]; return x<1.5?"↑":x<3?"↑↑":x<5?"↑↑↑":"↑↑↑↑"; };
function hub(delta,msg){
  G.phase="hub"; moneyInit(); if(!G.board) newBoard();
  if (!G.midPaid&&G.pos>=midIdx()){ G.midPaid=true; gsave(); return monthEnd(()=>hub(delta,msg),true,!(G.tut&&G.tut.money)); } // 試合の間の月末（お金の説明の前は画面を出さない）
  gsave(); if(AUTO) return;
  if (G.sq){ const k=G.sq; return storyThen(k,()=>{ G.sq=null; gsave(); hub(delta,msg); }); } // 試合のあとなどに予約したストーリーを先に流す
  const st=STAGES[G.stage], op=oppTeam(G.stage,G.mi), end=G.pos>=BOARD_N-1;
  const dots=[0,1,2].map(i=>`<i class="${G.rec[i]==="w"?"w":G.rec[i]==="l"?"l":i===G.mi?"now":""}"></i>`).join("");
  const land=n=>G.board[Math.min(BOARD_N-1,G.pos+n)];
  screen(`<div class="gtop"><b>${esc(G.team)}</b><span class="gtg">${G.year||1}年目 ${mdTxt(dateOfPos())}　総合 ${grHtml(avgOf(G.players))}</span><span class="gdots">${dots}</span></div>
    <div class="gsub">${st.name} ${st.ko?KO_ROUND[G.mi]+"（負けたら敗退）":`第${G.mi+1}戦（3戦中2勝で突破）`}　次の相手：<b>${esc(op.name)}</b></div>
    <div class="grow2 gbars"><div class="gcond ${condCls(G.cond)}">体調<span class="gbar"><i style="width:${G.cond}%"></i></span><span>${G.cond}</span></div>
      <div class="gcond ${condCls(moodOf()+10)}">雰囲気<span class="gbar"><i style="width:${moodOf()}%"></i></span><span>${MOOD_JA(moodOf())}</span></div><button class="gmoneyb ${isRed()?"red":""}" id="gInv">${yen(G.money)}${G.camp?"<i>合宿中</i>":""}</button></div>
    <div class="gcard gbd"><div class="gptr">${G.pos<0?`<b style="grid-column:1/5;justify-self:start">▶ ここからスタート</b>`:`<b style="grid-column:${G.pos+1}">今ここ<br>▼</b>`}</div>
      <div class="gboard">${G.board.map((t,i)=>`<i class="${i<G.pos?"past":i===G.pos?"now":""} ${t}" style="background:${SQ[t].c}">${SQ[t].i}</i>`).join("")}</div>${datesRow()}</div>
    <div class="gcard glog gmsg">${msg||(end?"試合の日です。準備はいいですか？":"カードを1枚選んでください。選んだ練習をして、数字の分だけ進みます。")}</div>
    ${end?`<button class="gbtn pri" id="gGo">試合へ<small>${esc(op.name)} 戦</small></button>`:`<div class="grow2 ghand">${G.hand.map((c,i)=>{ const t=land(c.n); return `<button class="gbtn sm gcardbtn" data-card="${i}"><u>${c.n}</u><b>${CARDS[c.k].n}</b><small>${cardDesc({...c,n:stepsOf(c)})}</small><em style="background:${SQ[t].c};${t==="match"?"color:#111":""}">→ ${SQ[t].n}</em></button>`; }).join("")}</div>`}
    ${playerRows(G.players,delta)}
    ${(G.bench||[]).length?`<div class="gbench"><span>ベンチ</span>${G.bench.map((p,j)=>`<button data-bj="${j}">${faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]],"s")}${roleDot(p.ag)}${esc(p.name)}</button>`).join("")}</div>`:""}
    <div class="gfoot"><button id="gInv2">投資</button><button id="gSnd">音：${G.mute?"OFF":"ON"}</button><button id="gHelp">使い方</button><button id="gTitle">タイトルへ</button></div>`,true); hubBg(true,G.pos<0?"start":G.board[G.pos]);
  $("gSnd").onclick=()=>{ G.mute=!G.mute; gsave(); $("gSnd").textContent="音："+(G.mute?"OFF":"ON"); sfx("up"); };
  $("gInv").onclick=$("gInv2").onclick=()=>investView(()=>hub(delta,msg));
  $("gTitle").onclick=titleScreen; $("gHelp").onclick=()=>tutorial("hub",TUT_HUB); bindTiles(()=>hub(delta,msg)); document.querySelectorAll("[data-bj]").forEach(b=>b.onclick=()=>benchDetail(+b.dataset.bj,()=>hub(delta,msg)));
  const ups=rankUps(), tut=()=>{ const T=G.tut||{}; // 説明は、そのことが初めて起きた時に出す
    if (!T.hub&&!end) return tutorial("hub",TUT_HUB);
    if (!T.money&&G.hist.length) return moneyTap(()=>hub(delta,msg)); // 1試合目のあと：右上のお金を押してもらって資金の説明
    const ji=end?-1:G.hand.findIndex(c=>CARDS[c.k].job); if (!T.job&&ji>=0) tutorial("job",[{sel:`[data-card="${ji}"]`,t:"案件カードが来ました",d:"配信・広告撮影・イベント出演のカードです。練習はできませんが、お金と人気が入ります。練習か、お金か。チームの財布と相談して選びましょう。"}]); };
  const abs=()=>abChain(any=>{ if(any) hub(delta,msg); else tut(); });
  if (ups.length) rankFx(ups,abs); else abs();
  if (end) $("gGo").onclick=preMatch; else document.querySelectorAll("[data-card]").forEach(b=>b.onclick=()=>playCard(+b.dataset.card));
}
// 能力が C・B・A・S・SS に届いた時に確率 GK.abP で、その能力に合った普通能力を1つ覚える（1人4つまで）
const AB_POOL={aim:["entry","anchor","pistol"],sense:["react","brain"],skill:["cover","trick"],mental:["clutch","calm","late","mood"]}, AB_TH=[45,55,65,75], SP_TH=85, AB_MAX=4, SP_MAX=2;
const AB_STAT=Object.fromEntries(Object.entries(AB_POOL).flatMap(([s0,ks])=>ks.map(k=>[k,s0])));
function grantAb(i,k){ const p=G.players[i]; if(!p) return null; p.ab=p.ab||[]; if(abCount(p)>=AB_MAX) return null; const pool=AB_POOL[k].filter(a=>!abLv(p,a)); if(!pool.length) return null; const a=pick(pool); p.ab.push(a); return a; }
function upAb(i,a){ const p=G.players[i]; if(!p||abLv(p,a)!==1||(p.sp||[]).length>=SP_MAX) return false; p.ab=p.ab.filter(x=>x!==a); (p.sp=p.sp||[]).push(a); return true; }
function wakeAb(i,k){ const p=G.players[i]; if(!p) return null; const c=AB_POOL[k].filter(a=>abLv(p,a)===1); if(!c.length) return null; const a=pick(c); return upAb(i,a)?a:null; }
function addStat(delta,i,k,v){ const p=G.players[i], o=p[k]; if(v>0) v=growAmt(v); p[k]=clamp(o+v,1,99); delta[i]=delta[i]||{}; delta[i][k]=(delta[i][k]||0)+(p[k]-o);
  for(const th of AB_TH) if(o<th&&p[k]>=th&&Math.random()<GK.abP){ if(AUTO) grantAb(i,k); else (G.pendAb=G.pendAb||[]).push({i,k,th}); }
  if(o<SP_TH&&p[k]>=SP_TH&&Math.random()<GK.spWake){ if(AUTO) wakeAb(i,k); else (G.pendAb=G.pendAb||[]).push({i,k,th:SP_TH,sp:1}); } }
function abChain(done,any){ const q=G.pendAb&&G.pendAb.shift(); if(!q) return done(any); let a=q.sp?wakeAb(q.i,q.k):null, lv=2; if(!a){ a=grantAb(q.i,q.k); lv=1; } gsave(); if(!a) return abChain(done,any);
  abilFx(q.i,a,()=>abChain(done,true),`${STATS.find(x=>x[0]===q.k)[1]}が ${GRL[grIdx(q.th)]} に届いた！`+(lv===2?"<br>眠っていた力が目覚めた！":""),lv); }
function playCard(hi){
  const c=G.hand[hi]; if(!c) return;
  if (c.k==="solo"&&!AUTO){ modal(`<h3>個人特訓</h3><p>誰を鍛えますか？ その選手の得意な能力が大きく伸び、調子も上がります。</p>${G.players.map((p,i)=>{ const k=soloStat(p); return `<button class="gbtn sm" data-i="${i}" style="display:flex;align-items:center;gap:10px;text-align:left">${faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]],"m")}<span>${esc(p.name)}　${ROLE_JA[p.ag]}<small>${STATS.find(x=>x[0]===k)[1]} ${grade(p[k])}　${FORM_JA[formOf(p)+2]}</small></span></button>`; }).join("")}<button class="gbtn sm" id="mNo" style="background:none;border:none;color:var(--muted)">やめる</button>`);
    $("mNo").onclick=closeModal; document.querySelectorAll("#gmbody [data-i]").forEach(b=>b.onclick=()=>{ closeModal(); doCard(hi,+b.dataset.i); }); return; }
  doCard(hi,rnd(0,4));
}
const soloStat=p=>STATS.map(x=>x[0]).sort((a,b)=>p[b]-p[a])[0];
function doCard(hi,idx){
  const c0=G.hand[hi], c={...c0,n:stepsOf(c0)}, C=CARDS[c.k], d=[], from=G.pos; let msg="";
  TIRED=c.k!=="rest"&&!C.job?(G.cond<25?2:G.cond<50?1:0):0; const hurt=TIRED===2&&Math.random()<0.35; PRAC=pracK();
  if (C.job) msg=doJob(c);
  else if (C.s){ G.players.forEach((p,i)=>addStat(d,i,C.s,amtRoll(C.v,c.n))); for(const q of G.bench||[]) q[C.s]=clamp(q[C.s]+growAmt(amtRoll(C.v,c.n)),1,99); msg=`${C.n}をしました。`; }
  else if (c.k==="scrim"){ G.players.forEach((p,i)=>{ for(const [k] of STATS) addStat(d,i,k,amtRoll(1,c.n)); }); for(const q of G.bench||[]) for(const [k] of STATS) q[k]=clamp(q[k]+growAmt(1),1,99); msg="練習試合で実戦経験を積みました。全員かなり疲れています。"; }
  else if (c.k==="solo"){ addStat(d,idx,soloStat(G.players[idx]),amtRoll(4,c.n)); addForm(idx,1); msg=`<b>${nm(idx)}</b> が個人特訓に打ち込みました。`; }
  else { G.players.forEach((p,i)=>{ if(formOf(p)<0) addForm(i,1); }); addMood(3); msg="しっかり休んでリフレッシュしました。"; }
  if (TIRED===2) msg+="<br>ヘトヘトで練習になりません。ほとんど伸びませんでした。"; else if (TIRED) msg+="<br>疲れがたまっていて身が入らず、伸びは半分でした。";
  if (hurt){ const j=rnd(0,4), [k,ja]=pick(STATS); addStat(d,j,k,-3); addForm(j,-2); addMood(-4); msg+=`<br><b style="color:#ff6b6b">無理がたたって</b> <b>${nm(j)}</b> が体を痛めました。${ja}が下がり、絶不調です。`; } if (isRed()&&!C.job&&c.k!=="rest") msg+="<br>赤字で練習環境が苦しく、伸びは3分の1でした。"; TIRED=0; PRAC=1;
  addMood(Math.sign(moodBase()-moodOf())*2); // 雰囲気は相性で決まる値へ少しずつ戻る
  addCond(condCost(c));
  if (G.cond<50) G.players.forEach((p,i)=>{ if(Math.random()<(G.cond<30?0.5:0.3)) addForm(i,-1); }); if (G.cond<30) addMood(-3); // 疲れがたまると調子を崩しやすい
  G.hand[hi]=drawCard(); G.pos=Math.min(BOARD_N-1,G.pos+c.n);
  const t=G.board[G.pos], i=rnd(0,4);
  if (t==="plus"){ const [k,ja]=pick(STATS); G.players.forEach((p,j)=>addStat(d,j,k,1)); addForm(i,1); msg+=`<br><b style="color:${SQ.plus.c}">成長のマス</b>：手ごたえのある1日でした。全員の${ja}が上がり、<b>${nm(i)}</b> は調子を上げました。`; }
  else if (t==="cond"){ addCond(G.house?16:12); addMood(5); msg+=`<br><b style="color:${SQ.cond.c}">リフレッシュのマス</b>：オフを楽しんで、体調が回復しました。`; }
  else if (t==="minus"){ if(Math.random()<0.5){ addCond(-12); addMood(-3); msg+=`<br><b style="color:${SQ.minus.c}">トラブルのマス</b>：夜更かしする選手が続出。体調が下がりました。`; } else { addForm(i,-1); addStat(d,i,"mental",-1); msg+=`<br><b style="color:${SQ.minus.c}">トラブルのマス</b>：<b>${nm(i)}</b> が調子を崩しました。`; } }
  else if (t==="match") msg+="<br>いよいよ試合の日です。";
  gsave();
  const go0=()=>{ if (t==="event") return gameEvent(d,msg); if (t==="fund") return fundSquare(d,msg); if (t==="scout") return scoutSquare(d,msg); if (t==="sp") return spSquare(d,msg); hub(d,msg); };
  if (AUTO) return go0();
  const go=()=>sqHelp(t,go0);
  cardFx(c0,from,G.pos,t,go,c.n);
}
// 初めて止まった種類のマスは、どんなマスかを1回だけ説明する (G.sqSeen に記録)
const SQ_HELP={plus:"チームの能力が少し伸びるマスです。全員のどれか1つの能力が上がり、1人の調子も上がります。",
  cond:"オフでひと息つくマスです。チームの体調が回復し、雰囲気も良くなります。体調が低いと練習の伸びが落ちるので、ありがたいマスです。",
  minus:"困ったことが起きるマスです。体調が下がったり、誰かが調子を崩したりします。",
  event:"何が起きるか分からないマスです。良いことも悪いこともあり、コーチとしてどう対応するか選ぶ場面もあります。",
  sp:"コーチがつきっきりで教えるマスです。候補から1つ選んで、選手に能力を覚えさせます。◆普通能力は半分くらい、✦特殊能力（普通能力の上位版）はめったに成功しませんが、失敗するほど次は成功しやすくなります。",
  fund:"赤字の時に増えるマスです。選手みんなで配信や広告の仕事をして、お金を集めます。",
  scout:"ほかのチームのエースに声をかけられるマスです。給料を提示しておくと、年末のトライアウトに来てくれることがあります。",
  match:"大会の試合の日です。ここで試合が始まります。それまでの練習で選手をどれだけ仕上げられたかが勝負です。"};
function sqHelp(t,done){
  if (!SQ_HELP[t]||(G.sqSeen=G.sqSeen||{})[t]) return done();
  G.sqSeen[t]=1; gsave();
  modal(`<div class="gevh" style="background:${SQ[t].c};${t==="match"?"color:#111":""}"><i>${SQ[t].i}</i>はじめてのマス</div><h3>${SQ[t].n}のマス</h3><p>${SQ_HELP[t]}</p><button class="gbtn pri" id="mOk">わかった</button>`); tapGuard();
  $("mOk").onclick=()=>{ closeModal(); done(); };
}
// カードを使った時の演出：カード名 → コマがマスを進む → 止まったマスを大きく見せる。タップで飛ばせる
// 選んだカードに合う動画（cv/<名前>.mp4、ぼかしなし）。カードの演出中、画面の上半分で流す。1枚に複数あればランダム。読めない動画は使わない
const CARD_VID={shoot:["screen"],tactic:["lounge"],skill:["practice"],mental:["event"],scrim:["practice","coach"],solo:["coach"],rest:["lounge","event"],stream:["screen"],ad:["event"],show:["match"]};
const CV_BAD=new Set(), CV_MIN=7500; // 動画が流れている時は演出を最低この長さ見せる（タップで飛ばせるのは同じ）
function cardFx(c,from,to,t,done,eff){
  eff=eff||c.n;
  let e=$("gfx"); if(!e){ e=document.createElement("div"); e.id="gfx"; document.body.appendChild(e); }
  const timers=[], T=(f,ms)=>timers.push(setTimeout(f,ms)); let fin=false, vOk=false; const t0=Date.now();
  const vl=(CARD_VID[c.k]||[]).filter(n=>!CV_BAD.has(n)), vn=vl.length?pick(vl):null;
  const end=()=>{ if(fin) return; fin=true; timers.forEach(clearTimeout); e.classList.remove("on","vid"); e.onclick=null; const v=$("gfxv"); if(v){ v.pause(); v.removeAttribute("src"); v.load(); } done(); };
  e.innerHTML=`${vn?`<div class="fxv"><video id="gfxv" muted playsinline webkit-playsinline autoplay loop preload="auto" aria-hidden="true" src="cv/${vn}.mp4"></video></div>`:""}<div class="fxc"><u>${c.n}</u><b>${CARDS[c.k].n}</b>${eff<c.n?`<i class="gmul">${eff}マスで試合の日 → 効果 ×${CARD_M[eff]}</i>`:c.n>1?`<i class="gmul">効果 ×${CARD_M[c.n]}</i>`:""}</div>
    <div class="gboard fxb">${G.board.map((x,i)=>`<i class="${i<=from?"past":""} ${x}" data-q="${i}" style="background:${SQ[x].c}">${SQ[x].i}</i>`).join("")}</div>${datesRow()}
    <div class="fxs" id="gfxs"></div><small>タップで飛ばす</small>`;
  e.classList.add("on"); e.classList.toggle("vid",!!vn); e.onclick=end; sfx("tap");
  const v=$("gfxv"); if(v){ v.muted=true; v.onplaying=()=>{ vOk=true; v.classList.add("on"); }; v.onerror=()=>{ CV_BAD.add(vn); e.classList.remove("vid"); v.parentNode.remove(); }; v.play().catch(()=>{}); }
  const sq=i=>e.querySelector(`[data-q="${i}"]`); let at=from;
  const hop=()=>{ if(at>=0&&sq(at)){ sq(at).classList.remove("now"); sq(at).classList.add("past"); } at++; const q=sq(at); if(q){ q.classList.add("now","hop"); sfx("hop"); }
    if (at<to) T(hop,230); else T(()=>{ const b=$("gfxs"); b.innerHTML=`<i style="background:${SQ[t].c};${t==="match"?"color:#111":""}">${SQ[t].i||"・"}</i><b style="color:${t==="match"||t==="none"?"#fff":SQ[t].c}">${t==="none"?"何も起きなかった":t==="match"?"試合の日！":SQ[t].n+"のマス"}</b>`; b.classList.add("on"); sfx(t==="minus"?"bad":t==="none"?"tap":t==="sp"||t==="match"?"big":"up"); const w=t==="none"?650:1000; T(end,vOk?Math.max(w,CV_MIN-(Date.now()-t0)):w); },330); };
  T(hop,650);
}
function spSquare(d,msg){
  // 特訓：普通能力を1つ覚える（成功は半分）か、持っている普通能力を特殊能力にする挑戦（成功しにくい。失敗するたびに次は成功しやすくなる）
  const opts=[], ch=[];
  G.players.forEach((p,i)=>{ if((p.sp||[]).length>=SP_MAX) return; for(const k of p.ab||[]) ch.push({i,k,t:"s"}); });
  if (ch.length) opts.push(pick(ch));
  for(let n=0;n<60&&opts.length<3;n++){ const i=rnd(0,4), p=G.players[i], k=pick(Object.keys(ABIL)); if(abCount(p)>=AB_MAX||abLv(p,k)||opts.some(o=>o.i===i||o.k===k)) continue; opts.push({i,k,t:"n"}); }
  const rate=o=>{ const p=G.players[o.i]; return Math.min(0.25,0.05+0.04*((p.spx||{})[o.k]||0)+(p[AB_STAT[o.k]]>=65?0.05:0)); };
  const head=`<b style="color:${SQ.sp.c}">特訓のマス</b>：`;
  const take=o=>{ const p=G.players[o.i]; let lv=1, txt;
    if (o.t==="s"){
      if (Math.random()<rate(o)){ upAb(o.i,o.k); lv=2; txt=`<b>${nm(o.i)}</b> の「${ABIL[o.k].n}」が特殊能力「${ABIL[o.k].sn}」に目覚めました！`; }
      else { (p.spx=p.spx||{})[o.k]=(p.spx[o.k]||0)+1; addStat(d,o.i,AB_STAT[o.k],2); gsave(); sfx("bad");
        return hub(d,msg+`<br>${head}残念…… <b>${nm(o.i)}</b> には「${ABIL[o.k].sn}」はまだ早かった……`); } }
    else if (Math.random()<0.5){ addStat(d,o.i,AB_STAT[o.k],1); gsave(); sfx("bad"); // 普通能力も半分は失敗する
      return hub(d,msg+`<br>${head}残念…… <b>${nm(o.i)}</b> には「${ABIL[o.k].n}」はまだ早かった……`); }
    else { (p.ab=p.ab||[]).push(o.k); txt=`<b>${nm(o.i)}</b> が「${ABIL[o.k].n}」を身につけました。`; }
    gsave(); const go=()=>hub(d,msg+`<br>${head}${txt}`); if(AUTO) go(); else abilFx(o.i,o.k,go,null,lv); };
  if (!opts.length) return hub(d,msg);
  if (AUTO) return take(opts[0]);
  modal(`<div class="gevh" style="background:${SQ.sp.c}"><i>★</i>特訓</div><h3>特訓のマス</h3><p>コーチがつきっきりで教えます。どれにしますか？</p>${opts.map((o,n)=>{ const p=G.players[o.i], sp=o.t==="s";
    return `<button class="gbtn sm" data-sp="${n}" style="display:flex;align-items:center;gap:10px;text-align:left;${sp?`border-color:${AB_COL[2]};background:#2a2410`:""}">${faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]],"m")}<span>${sp?`<b style="color:${AB_COL[2]}">✦ 特殊能力に挑戦</b><br>${nm(o.i)} の「${ABIL[o.k].n}」を「${ABIL[o.k].sn}」に<small>${ABIL[o.k].sd}</small>`:`<b style="color:${AB_COL[1]}">◆ 普通能力</b><br>${nm(o.i)} に「${ABIL[o.k].n}」<small>${ABIL[o.k].d}</small>`}</span></button>`; }).join("")}`); tapGuard();
  document.querySelectorAll("#gmbody [data-sp]").forEach(b=>b.onclick=()=>{ closeModal(); take(opts[+b.dataset.sp]); });
}
// ---- 練習のあとのイベント ----
const EVENTS=[
  {t:"ランク戦で絶好調",f:(d,i)=>{ addStat(d,i,"aim",3); return `<b>${nm(i)}</b> がランク戦で連勝。エイムに自信をつけました。`; }},
  {t:"深夜まで動画研究",f:(d,i)=>{ addStat(d,i,"sense",4); G.cond=clamp(G.cond-5,0,100); return `<b>${nm(i)}</b> が強豪チームの試合を朝まで研究。立ち回りが良くなりましたが、少し寝不足です。`; }},
  {t:"決起集会",f:d=>{ addMood(10); G.players.forEach((p,i)=>addStat(d,i,"mental",1)); G.cond=clamp(G.cond+10,0,100); return "みんなで焼肉に行きました。チームの雰囲気が良くなりました。"; }},
  {t:"新しい連携を発見",f:d=>{ G.players.forEach((p,i)=>addStat(d,i,"skill",2)); return "練習中にスキルの新しい合わせ方が見つかりました。"; }},
  {t:"寝不足",f:d=>{ G.cond=clamp(G.cond-10,0,100); return "夜更かしする選手が続出。コンディションが下がりました。"; }},
  {t:"ファンからの差し入れ",f:(d,i)=>{ addStat(d,i,"mental",3); G.cond=clamp(G.cond+5,0,100); return `<b>${nm(i)}</b> 宛てに応援の手紙と差し入れが届きました。`; }},
  {t:"合同練習の誘い",f:d=>{ G.players.forEach((p,i)=>{ addStat(d,i,"aim",1); addStat(d,i,"sense",1); }); return "ライバルチームと合同練習をしました。良い刺激になりました。"; }},
  {t:"チーム内でケンカ",q:i=>`<b>${nm(i)}</b> と <b>${nm((i+1)%5)}</b> が作戦をめぐって口論になりました。`,c:[
    ["全員で話し合う",(d,i)=>{ addMood(8); G.players.forEach((p,j)=>addStat(d,j,"mental",2)); G.cond=clamp(G.cond-6,0,100); return "時間をかけて話し合い、チームの結束が強まりました。少し疲れました。"; }],
    ["そっとしておく",(d,i)=>{ addMood(-12); addStat(d,i,"mental",-3); addStat(d,(i+1)%5,"mental",-3); return "わだかまりが残り、2人のメンタルが下がりました。"; }]]},
  {t:"スランプ",q:i=>`<b>${nm(i)}</b> が「最近弾が当たらない」と悩んでいます。`,c:[
    ["話を聞いて励ます",(d,i)=>{ addStat(d,i,"mental",4); return `<b>${nm(i)}</b> は気持ちを切り替えられたようです。`; }],
    ["特訓に付き合う",(d,i)=>{ addStat(d,i,"aim",4); G.cond=clamp(G.cond-8,0,100); return `深夜まで特訓。<b>${nm(i)}</b> は感覚を取り戻しましたが、疲れが残りました。`; }]]},
  {t:"機材トラブル",q:i=>"練習場のPCが不調です。",c:[
    ["練習を切り上げて直す",(d,i)=>{ G.cond=clamp(G.cond+6,0,100); return "修理の間、選手は休めました。"; }],
    ["だましだまし続ける",(d,i)=>{ G.players.forEach((p,j)=>addStat(d,j,"skill",1)); G.cond=clamp(G.cond-6,0,100); return "集中しづらい環境でしたが、練習はやり切りました。"; }]]}
];
const nm=i=>esc(G.players[i].name);
const EVH=`<div class="gevh" style="background:${SQ.event.c}"><i>？</i>出来事</div>`;
function gameEvent(d,msg){
  if (G.money!=null&&!G.offer&&Math.random()<0.3) return sponsorEvent(d,msg); // ときどきスポンサーの話
  const ev=pick(EVENTS), i=rnd(0,4);
  if (AUTO){ if(ev.c) pick(ev.c)[1](d,i); else ev.f(d,i); return hub(d,msg); }
  if (!ev.c){ const tx=ev.f(d,i); gsave(); modal(`${EVH}<h3>${ev.t}</h3><p>${tx}</p><button class="gbtn pri" id="mOk">OK</button>`); $("mOk").onclick=()=>{ closeModal(); hub(d,msg); }; return; }
  modal(`${EVH}<h3>${ev.t}</h3><p>${ev.q(i)}</p>${ev.c.map((c,k)=>`<button class="gbtn sm" data-c="${k}">${c[0]}</button>`).join("")}`); tapGuard();
  document.querySelectorAll("#gmbody [data-c]").forEach(b=>b.onclick=()=>{ const tx=ev.c[+b.dataset.c][1](d,i); gsave(); modal(`${EVH}<h3>${ev.t}</h3><p>${tx}</p><button class="gbtn pri" id="mOk">OK</button>`); $("mOk").onclick=()=>{ closeModal(); hub(d,msg); }; });
}

// ---- 試合 ----
function preMatch(){
  const sk=G.stage===0&&G.mi===0?"debut":G.stage===1&&G.mi===0?"asiadebut":G.stage===2&&G.mi===2?"final":null;
  if (sk&&!seenStory(sk)) return storyThen(sk,preMatch);
  const st=STAGES[G.stage], op=oppTeam(G.stage,G.mi), myAvg=Object.fromEntries(STATS.map(([k])=>[k,G.players.reduce((s,p)=>s+p[k],0)/5]));
  const a=k=>op.players.reduce((s,p)=>s+p[k],0)/5, bj=STATS.slice().sort((x,y)=>(a(y[0])-myAvg[y[0]])-(a(x[0])-myAvg[x[0]]))[0][1], wj=STATS.slice().sort((x,y)=>(a(x[0])-myAvg[x[0]])-(a(y[0])-myAvg[y[0]]))[0][1];
  const row=(p,col,igl)=>`<div class="gopp">${faceTok(p.face,col,"s")}<span class="n">${roleDot(p.ag)}${esc(p.name)}${igl?`<i style="color:${CALL_COL};font-style:normal">★</i>`:""}</span>${STATS.map(([k,ja])=>`<span class="v">${ja[0]}${grHtml(p[k])}</span>`).join("")}</div>`;
  screen(`<h2 class="gcenter">${st.name} ${st.ko?KO_ROUND[G.mi]:`第${G.mi+1}戦`}</h2>
    <div class="gscroll"><div class="gcard"><div class="gvs"><div class="me"><div class="n">${esc(G.team)}</div><div class="pw">${grHtml(avgOf(G.players))}</div></div><u>VS</u><div class="op r"><div class="n">${esc(op.name)}</div><div class="pw">${grHtml(op.p)}</div></div></div></div>
    <div class="gcard"><h2 style="color:${MY_TEAMC}">${esc(G.team)}</h2>${G.players.map((p,i)=>row(p,MY_TEAMC,i===iglIdx())).join("")}</div>
    <div class="gcard"><h2 style="color:${OP_TEAMC}">${esc(op.name)}</h2>${op.players.map((p,i)=>row(p,OP_TEAMC,i===op.igl)).join("")}</div>
    <p class="glog gcenter">相手は${bj}が強みです。${wj}はこちらに分があります。</p></div>
    <button class="gbtn pri" id="gStart">試合を始める</button>`,true);
  $("gStart").onclick=startMatch;
}
function mkGM(my,op,cond,side){
  const stOf=ps=>Object.fromEntries(ps.map(p=>[p.ag,p]));
  const me=side||(Math.random()<0.5?"X":"Y"), O=me==="X"?"Y":"X";
  return {me,O,my,op,cond,st:{[me]:stOf(my.players),[O]:stOf(op.players)},igl:{[me]:AGK[my.igl??1],[O]:AGK[op.igl??1]},orders:{atk:null,def:null},to:2,pendTO:false,ask:null,all:false,skip:false,speed:G&&G.spd||1,kd:{},log:[],boostN:0,calmN:0,M:null,r:null};
}
function startMatch(){
  const op=oppTeam(G.stage,G.mi);
  GM=mkGM({name:G.team,players:G.players,igl:iglIdx()},op,G.cond); GM.mood=moodOf();
  useMap("arcade"); S.mode="sim"; S.view="all"; S.opt.paths=false; S.playing=false;
  GM.M=S.match=mtNew("arcade",{atk:AGK.slice(),def:AGK.slice()});
  G.phase="match"; gsave();
  show("gmatch"); $("gtick").innerHTML=""; $("galive").innerHTML=""; hudBtns(); nextRound();
  if (!(G.tut&&G.tut.match)){ S.playing=false; draw(); tutorial("match",TUT_MATCH,()=>{ if(GM&&GM.r&&!GM.r.mt.done){ S.playing=true; last=performance.now(); } }); } // 初回は1ラウンド目を止めて、画面の見かたを案内する
}
const myScore=()=>GM.M.sc[GM.me], opScore=()=>GM.M.sc[GM.O];
function shouldWatch(n){ const M=GM.M; if(GM.skip) return false; return GM.all||GM.forceWatch||n===1||n===12||n===13||n>24||M.sc.X>=12||M.sc.Y>=12; }
function nextRound(){
  const M=GM.M; if(M.over) return endMatch();
  if (GM.ask&&!GM.skip){ const why=GM.ask; GM.ask=null; return orders(why); }
  GM.ask=null;
  const r=mtBuild(M); GM.r=r; S.rounds=[r]; S.ri=0; S.ver++; S.sel=null; S.selUtil=-1;
  if(!GM.sized){ GM.sized=true; resize(); }
  const watch=shouldWatch(r.mt.n); GM.forceWatch=false; hud(); GM.calls=null; $("gcalls").innerHTML=""; cutHide(); planTags(watch); r.startT=-4; /* 見るラウンドは頭で攻めと守りの作戦名をカットイン（cutin.js の cutTick）。飛ばすラウンドは出さない */
  if (watch){ $("gwait").classList.remove("on"); S.t=-4; S.speed=GM.speed*ROUND_K; S.playing=true; last=performance.now(); draw(); }
  else { S.playing=false; $("gwait").innerHTML=`R${r.mt.n} 進行中…<small>山場以外は結果だけ表示します</small>`; $("gwait").classList.add("on"); setTimeout(()=>{ if(GM&&GM.r===r) finishRound(); },40); }
}
matchOnEnd=function(){ if(GM&&GM.r&&GM.r===R()&&!GM.r.mt.done) finishRound(true); };
function finishRound(watched){
  const M=GM.M, r=GM.r; if(!r||r.mt.done) return; const c=combat(); mtSettle(M,r,c);
  for(const k of c.kills){ const kl=k.killer&&r.players.find(p=>p.id===k.killer), v=r.players.find(p=>p.id===k.victim);
    if(kl){ const key=(kl.mine?"m":"o")+kl.ag; (GM.kd[key]=GM.kd[key]||{k:0,d:0}).k++; } if(v){ const key=(v.mine?"m":"o")+v.ag; (GM.kd[key]=GM.kd[key]||{k:0,d:0}).d++; } }
  const won=(r.mt.res.win===r.meSide);
  GM.log.push({n:r.mt.n,side:r.meSide,won,why:r.mt.res.why,sc:[myScore(),opScore()],eco:r.eco[r.meSide],plan:(r.meSide==="atk"?ATTACK_PLANS.find(p=>p.id===r.plan.atk):DEF_PLANS.find(p=>p.id===r.plan.def))});
  if (!won&&GM.orders[r.meSide]) GM.orders[r.meSide]=null; // コーチの指示はラウンドを落としたら終わり（次からは選手におまかせ）
  tick(); hud(); if(watched) endCall(r,won);
  if (!M.over){ if(M.n===12) GM.ask="half";
    else if (GM.to>0&&!GM.skip){ // タイムアウトは自動：ピンチ（3連敗・相手があと1本）とチャンス（自分があと1本・3連取で追い上げ）で、1試合2回まで
      const L=GM.log, l3=L.slice(-3), my=myScore(), op=opScore(), F=GM.toF=GM.toF||{}; let info=null;
      if (op===12&&my<12&&!F.opmp){ F.opmp=1; info={kind:"pinch",txt:"相手があと1ラウンドで勝ちです。ここを止めます。"}; }
      else if (L.length>=3&&l3.every(l=>!l.won)&&!F.lose){ F.lose=1; info={kind:"pinch",txt:"3ラウンド続けて落としています。流れを切ります。"}; }
      else if (my===12&&op<12&&!F.mymp){ F.mymp=1; info={kind:"chance",txt:"あと1ラウンドで勝ちです。決めにいきます。"}; }
      else if (L.length>=3&&l3.every(l=>l.won)&&my<=op+1&&!F.win){ F.win=1; info={kind:"chance",txt:"3ラウンド続けて取りました。この流れで一気にいきます。"}; }
      if (info){ GM.to--; GM.toInfo=info; GM.ask="to"; } } }
  setTimeout(()=>{ if(GM&&GM.M===M) nextRound(); },watched?1500:(GM.skip?10:260));
}
function tick(){
  const el=$("gtick"); el.innerHTML=GM.log.slice().reverse().map(l=>`<div><b>R${l.n}</b><span>${l.side==="atk"?"攻め":"守り"}</span><span class="${l.won?"w":"l"}">${l.won?"○ 取った":"● 落とした"}</span><span>${esc(l.why)}</span><i>${l.sc[0]}-${l.sc[1]}</i></div>`).join("");
}
function hud(){
  const M=GM.M, r=GM.r, side=r?r.meSide:(mtSide(M.n+1)===GM.me?"atk":"def");
  $("ghud").innerHTML=`<div class="sc"><div class="t me">${esc(GM.my.name)}<small>${side==="atk"?"攻め":"守り"}・${BUY_JA[r?r.eco[side]:"pistol"]}</small></div><div class="n"><span class="a">${myScore()}</span><u>-</u><span class="b">${opScore()}</span></div><div class="t op">${esc(GM.op.name)}<small>${side==="atk"?"守り":"攻め"}・${BUY_JA[r?r.eco[side==="atk"?"def":"atk"]:"pistol"]}</small></div></div>
    <div class="inf"><span>R${r?r.mt.n:1}</span><span id="gclock"></span><span>${GM.orders.atk||GM.orders.def?"指示あり":"作戦は選手におまかせ"}</span></div>`;
  hudBtns();
}
function hudBtns(){ if(!GM) return;
  $("gTOi").innerHTML=`タイムアウト 残り <b>${GM.to}</b>　ピンチとチャンスで自動で入ります`;
  $("gAll").classList.toggle("on",GM.all); $("gSpd").textContent=`速さ ×${GM.speed}`; $("gSkip").disabled=GM.skip; $("gSkip").textContent=GM.skip?"飛ばしています…":"結果まで飛ばす"; }
function hudTick(){
  if (!GM||!GM.r||!document.body.classList.contains("gmatch")) return; const r=GM.r, ck=$("gclock");
  if (S.rounds[0]!==r) return;
  callTick(); planTick();
  if (ck) ck.textContent=S.playing?(S.t<0?"準備中":fmtE(Math.max(0,100-S.t))):"";
  if (!S.playing&&!r.mt.done) return;
  const c=S._cr; if(!c||!c.deaths) return;
  const al=p=>c.deaths[p.id]==null||c.deaths[p.id]>S.t, row=mine=>r.players.filter(p=>!!p.mine===mine).map(p=>`<span class="${al(p)?"":"dead"}" style="color:${mine?"#bfe0ff":"#ffc9cc"}">${faceTok(p.face,mine?MY_TEAMC:OP_TEAMC)}${roleDot(p.ag)}${mine&&p.igl?`<b style="color:${CALL_COL};flex:none;font-size:10px">★</b>`:""}${esc(p.name)}</span>`).join("");
  const h=row(true)+row(false); if(h!==hudTick.h){ hudTick.h=h; $("galive").innerHTML=h; }
}
// ---- 作戦の指示（ハーフタイム・タイムアウト）----
function tendency(){
  const M=GM.M, H=M.hist, oa=H.filter(h=>h.atk===GM.O), od=H.filter(h=>h.atk===GM.me);
  const cnt=(a,f)=>{ const o={}; for(const x of a){ const k=f(x); o[k]=(o[k]||0)+1; } return Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${v}回`).join("、"); };
  const dn=h=>{ const p=DEF_PLANS.find(p=>p.id===h.dp); const c=p?catD(p):"std"; return c==="std"?"均等":`${c}を厚く`; };
  const an=h=>{ const p=ATTACK_PLANS.find(p=>p.id===h.ap); const c=p?catA(p):"exec"; return (c==="rush"?"速攻":c==="fake"?"フェイント":"じっくり")+`（${h.site}）`; };
  return `<div class="gtend">${oa.length?`相手の攻め：<b>${cnt(oa,h=>h.site+"サイト")}</b>${oa.length?`（直近 ${an(oa[oa.length-1])}）`:""}<br>`:""}${od.length?`相手の守り：<b>${cnt(od,dn)}</b>（直近 ${dn(od[od.length-1])}）<br>`:""}
    自分の攻めの成功：<b>${od.filter(h=>h.win===GM.me).length}/${od.length}</b>　守りの成功：<b>${oa.filter(h=>h.win===GM.me).length}/${oa.length}</b></div>`;
}
// ---- 作戦ごとの勝ちやすさ（星1〜5）----
// 攻め5種×守り3種の相性と、能力差・お金の状態の効き方は、作戦をランダムにした自動試合約5千ラウンドから当てはめた値（ロジット）
const OD_CELL={arcade_exec_A:[-0.09,-0.1,0.03],arcade_exec_B:[-0.06,-0.33,0.15],arcade_rush_A:[0.44,-0.42,0.26],arcade_rush_B:[0.57,0.43,0.29],arcade_fake_B:[-0.53,0.86,-0.58]};
const OD_ECO={"eco/force":-0.66,"eco/full":-1.77,"force/eco":0.63,"force/full":-0.46,"full/eco":1.35,"full/force":0.58,"pistol/pistol":-0.23,"force/force":0.74};
function orderOdds(key,v){
  const M=GM.M, n=M.n+1, aT=mtSide(n), dT=aT==="X"?"Y":"X", avg=ps=>ps.reduce((a,p)=>a+rating(p),0)/ps.length;
  const diff=(avg(GM.my.players)-avg(GM.op.players))*(aT===GM.me?1:-1), eA=mtBuyType(M,aT,n), eD=mtBuyType(M,dT,n), base=0.0471*diff+(OD_ECO[eA+"/"+eD]||0);
  const keep={M:GM.M,o:GM.orders}, C=JSON.parse(JSON.stringify(M)); GM.orders={...keep.o,[key]:v}; GM.M=C; let sum=0; const K=40;
  try{ for(let i=0;i<K;i++){ C.rs=(i*2654435761+M.n*97+7)|0; const pk=mtPick(C,aT,dT,eA,eD), c=OD_CELL[pk.ap.id], di=DEF_PLANS.indexOf(pk.dp); sum+=1/(1+Math.exp(-(base+(c&&di>=0?c[di]:0)))); } }
  finally{ GM.M=keep.M; GM.orders=keep.o; }
  const pa=sum/K, p=aT===GM.me?pa:1-pa; return {p,star:clamp(Math.round(3+(p-0.5)/0.05),1,5)};
}
function orders(why){
  const M=GM.M, o={...GM.orders}, nextSide=mtSide(M.n+1)===GM.me?"atk":"def";
  const stars=k=>`<i class="gstar">${"★".repeat(k)}<u>${"★".repeat(5-k)}</u></i>`, odds={};
  const seg=(key,opts)=>`<div class="gseg" data-k="${key}">${opts.map(([v,l,s])=>{ const od=odds[key+(v??"")]??=orderOdds(key,v??null); return `<button data-v="${v??""}" class="${(o[key]??"")===(v??"")?"on":""}">${l}${s?`<small>${s}</small>`:""}${stars(od.star)}</button>`; }).join("")}</div>`;
  const ti=why==="half"?null:(GM.toInfo||{kind:"pinch",txt:""}); if(ti) sfx("ban");
  const render=()=>{ modal(`${ti?`<div class="gevh" style="background:${ti.kind==="pinch"?"#d43b46":"#d9a520"}"><i>${ti.kind==="pinch"?"！":"★"}</i>${ti.kind==="pinch"?"ピンチ":"チャンス"}</div>`:""}<h3>${why==="half"?"ハーフタイム":"タイムアウト"}　${myScore()} - ${opScore()}</h3>
    <p class="muted">${why==="half"?"攻守が入れ替わります。":`<b style="color:var(--text)">${ti.txt}</b>次のラウンドは選手が集中します。`}ここからは<b style="color:var(--text)">${nextSide==="atk"?"攻め":"守り"}</b>なので、${nextSide==="atk"?"攻め方":"守り方"}を決めます。指示はラウンドを落とすまで続き、落としたら選手におまかせに戻ります。★は次のラウンドの取りやすさの目安です。</p>
    ${tendency()}
    <div class="gord">${nextSide==="atk"?`<h4>攻め方</h4>${seg("atk",[[null,"おまかせ"],["rush","速攻","一気に入る"],["exec","じっくり","散ってから入る"],["fake","フェイント","逆を見せる"]])}`
    :`<h4>守り方</h4>${seg("def",[[null,"おまかせ"],["std","均等","2人・1人・2人"],["A","Aを厚く","Aに3人"],["B","Bを厚く","Bに3人"]])}`}</div>
    <button class="gbtn pri" id="mGo">この作戦でいく</button>`);
    document.querySelectorAll("#gmbody .gseg button").forEach(b=>b.onclick=()=>{ o[b.parentNode.dataset.k]=b.dataset.v||null; render(); });
    $("mGo").onclick=()=>{ GM.orders=o; closeModal(); GM.forceWatch=true; if(why==="to"){ GM.calmN=M.n+1; GM.boostN=M.n+1; } nextRound(); }; };
  render();
}
function endMatch(){
  const M=GM.M, win=M.over.win===GM.me, sc=[myScore(),opScore()];
  $("gwait").classList.remove("on"); S.playing=false;
  const rows=(ps,pre)=>ps.map(p=>{ const kd=GM.kd[pre+p.ag]||{k:0,d:0}; return {p,kd}; });
  const mine=rows(G.players,"m"), mvp=mine.slice().sort((a,b)=>(b.kd.k-b.kd.d)-(a.kd.k-a.kd.d))[0];
  // 試合の経験：全員どれか1つ成長、勝てばもう1つ。試合の疲れでコンディションが下がる
  const d=[]; G.players.forEach((p,i)=>{ addStat(d,i,pick(STATS)[0],1); if(win) addStat(d,i,pick(STATS)[0],1); }); addStat(d,G.players.indexOf(mvp.p),"mental",1);
  G.cond=clamp(G.cond-(G.house?10:14),0,100); addMood(win?8:-8);
  G.players.forEach((p,i)=>{ const x=Math.random(), f=formOf(p); addForm(i,x<0.3?(f>-1?-1:0):x<0.6?(f<1?1:0):0); }); addForm(G.players.indexOf(mvp.p),1); // 試合のあとは調子が動く。活躍した選手は上向く
  const st=STAGES[G.stage]; G.rec[G.mi]=win?"w":"l"; G.hist.push({s:G.stage,m:G.mi,win,sc,y:G.year||1});
  const W=G.rec.filter(x=>x==="w").length, L=G.rec.filter(x=>x==="l").length;
  let next, note="";
  if (st.ko){ next=win?(G.mi===2?"champ":"adv"):"out"; }
  else { next=L>=2?"out":G.mi===2?"clear":"adv"; }
  G.sq=next==="clear"?(G.stage===0?"asia":"world"):next==="adv"?(win?"firstwin":"firstloss"):null; if(G.sq&&seenStory(G.sq)) G.sq=null;
  G.phase="result"; G.pend={next,d}; gsave();
  screen(`<h2 class="gcenter">${st.name} ${st.ko?KO_ROUND[G.mi]:`第${G.mi+1}戦`}</h2>
    <h1 class="gcenter ${win?"gwin gbigwin":"glose"}">${win?"勝利":"敗北"}</h1>
    <div class="gbig"><span style="color:${MY_TEAMC}">${sc[0]}</span><u>-</u><span style="color:${OP_TEAMC}">${sc[1]}</span></div>
    <p class="gcenter glog">${esc(G.team)}　vs　${esc(GM.op.name)}</p>
    <div class="gcard"><table class="gres"><tr><th>選手</th><th>キル</th><th>デス</th><th></th></tr>${mine.map(x=>`<tr><td><span style="display:flex;align-items:center;gap:8px">${faceTok(x.p.face,ROLE_COL[CHAR_OF[x.p.ag]],"s")}<span>${esc(x.p.name)}<br>${roleChip(x.p.ag)}</span></span></td><td>${x.kd.k}</td><td>${x.kd.d}</td><td>${x===mvp?"★":""}</td></tr>`).join("")}</table></div>
    <div class="gcard glog">試合の経験で選手が少し成長しました。${win?"":"負けから学ぶこともあります。"}</div>
    <div style="flex:1"></div>
    ${next==="out"&&G.retry>0?`<button class="gbtn pri" id="gRetry">もう一度挑む<small>再戦は1プレイに1回だけ使えます</small></button><button class="gbtn" id="gNext">結果を受け入れる</button>`:`<button class="gbtn pri" id="gNext">次へ</button>`}`);
  if (win){ sfx("win"); confetti(120); } else sfx("bad");
  const fin=()=>{ GM=null; monthEnd(afterMatch); }; // 試合のあとに月末の収支
  $("gNext").onclick=fin;
  if ($("gRetry")) $("gRetry").onclick=()=>{ G.retry--; G.rec.length=G.mi; G.pend=null; newBoard(true); GM=null; hub(d,"コーチの抗議が認められ、再戦が決まりました。もう一度だけ挑めます。"); };
}
function afterMatch(){
  const {next,d}=G.pend||{next:"adv",d:[]}; G.pend=null; const st=STAGES[G.stage];
  if (next==="adv"){ G.mi++; newBoard(); return hub(d); }
  if (next==="clear"){ sfx("win"); confetti(120); const W=G.rec.filter(x=>x==="w").length, b=W===3?4:3;
    G.players.forEach((p,i)=>{ for(const [k] of STATS) addStat(d,i,k,b); }); G.cond=clamp(G.cond+25,0,100);
    G.stage++; G.mi=0; G.rec=[]; newBoard(); gsave();
    screen(`<div style="flex:1"></div><h2 class="gcenter">${st.sub}</h2><h1 class="gcenter gwin">${st.name} 突破！</h1>
      <p class="gcenter">${W}勝${3-W}敗で勝ち抜きました。${W===3?"全勝のボーナスで、":""}大舞台を経験して全員が成長しました。</p>
      <div class="gcard">${playerRows(G.players,d)}</div>
      <p class="gcenter glog">次は ${STAGES[G.stage].sub}「${STAGES[G.stage].name}」です。${STAGES[G.stage].ko?"ここからは負けたら終わりです。":""}</p>
      <div style="flex:1"></div><button class="gbtn pri" id="gNext">次の大会へ</button>`);
    $("gNext").onclick=()=>hub(); return; }
  if (next==="champ"){ G.phase="clear"; gsave(); return storyThen("champ",champScreen); }
  seasonEnd();
  screen(`<div style="flex:1"></div><h2 class="gcenter">${G.year||1}年目　${st.name}</h2><h1 class="gcenter glose">敗退</h1>
    <p class="gcenter">${esc(G.team)} の今年の挑戦は、${st.sub}${st.ko?"の"+KO_ROUND[G.mi]:""}で終わりました。<br>でも、チームは続きます。来年こそ世界一へ。</p>
    ${playerRows(G.players)}
    <div class="gcard glog">今年の戦績：${G.hist.filter(h=>(h.y||1)===(G.year||1)&&h.win).length}勝 ${G.hist.filter(h=>(h.y||1)===(G.year||1)&&!h.win).length}敗</div>
    <div style="flex:1"></div><button class="gbtn pri" id="gNext">契約とトライアウトへ</button>`,true);
  $("gNext").onclick=()=>storyThen("lose",offseason);
}

// ---- 世界一の画面：何年目で取ったかを大きく出して、友達に見せたくなる1枚にする ----
const BEST_KEY="coach-game-best-v1", GAME_URL="https://peeetooo.github.io/the-coach/";
// 何年目で世界一になったかで変わる称号（1年目ほど珍しい）
function champTitle(y){ return y<=1?"伝説のコーチ":y===2?"神速の名将":y===3?"天才コーチ":y===4?"世界の名将":y<=6?"不屈の名コーチ":"執念の名コーチ"; }
function champScreen(){
  const y=G.year||1, ttl=champTitle(y), fin=G.hist[G.hist.length-1]||{sc:[13,0]}, sc=fin.sc||[13,0];
  const yw=G.hist.filter(h=>(h.y||1)===y&&h.win).length, yl=G.hist.filter(h=>(h.y||1)===y&&!h.win).length;
  const aw=G.hist.filter(h=>h.win).length, al=G.hist.filter(h=>!h.win).length;
  const now=new Date(), date=`${now.getFullYear()}.${now.getMonth()+1}.${now.getDate()}`;
  // 自己ベスト（この端末で一番早く世界一になった年）。はじめからやり直しても残る
  if (!G.champ){ const b=LS(BEST_KEY); G.champ={y,date,isNew:!b||y<b.y,prev:b&&b.y}; if(G.champ.isNew&&!REEL) LS(BEST_KEY,{y,team:G.team,date}); gsave(); }
  const C=G.champ, best=C.isNew?(C.prev?`自己ベスト更新！（${C.prev}年目 → ${y}年目）`:"自己ベスト記録！"):`自己ベスト：${C.prev}年目`;
  sfx("win"); confetti(160); [900,1800,3000,4500].forEach(t=>setTimeout(()=>confetti(140),t));
  screen(`<div class="gchbg" style="background-image:url(story/champ.jpg)"></div><div class="gchray"></div>
    <div class="gchk">WORLD CHAMPION</div>
    <div class="gchtro">🏆</div>
    <h1 class="gchh">世界一</h1>
    <div class="gchyr"><small>就任</small><b id="gchY">${y}</b><span>年目</span></div>
    <div class="gchsub">で、世界の頂点に立った</div>
    <div><span class="gchttl">称号「${ttl}」</span></div>
    <div class="gchtm">${esc(G.team)}</div>
    <div class="gchfaces">${G.players.map(p=>`<div>${faceTok(p.face,"#f5c14b")}<span>${esc(p.name)}</span></div>`).join("")}</div>
    <div class="gchst"><div><i>決勝</i><b>${sc[0]}-${sc[1]}</b></div><div><i>${y}年目</i><b>${yw}勝${yl}敗</b></div><div><i>通算</i><b>${aw}勝${al}敗</b></div></div>
    <div class="gchbest${C.isNew?" new":""}">${best}</div>
    <div class="gchdate">THE.COACH ・ ${C.date}</div>
    <div class="grow2" style="margin-top:4px"><button class="gbtn" id="gShare">自慢する</button><button class="gbtn pri" id="gNext">タイトルへ</button></div>`,true);
  $("gwrap").classList.add("gch");
  const txt=`THE.COACH で ${G.team} を就任${y}年目で世界一に導いた！🏆\n称号「${ttl}」 決勝 ${sc[0]}-${sc[1]} vs ${STAGES[2].opp[2].n}\nあなたは何年目で世界一になれる？ #THECOACH`;
  $("gShare").onclick=async()=>{ const b=$("gShare");
    try{ if(navigator.share){ await navigator.share({text:txt,url:GAME_URL}); return; } }catch(e){ if(e&&e.name==="AbortError") return; }
    try{ await navigator.clipboard.writeText(txt+"\n"+GAME_URL); b.textContent="コピーしました"; }catch(e){ b.textContent="コピーできませんでした"; } };
  $("gNext").onclick=titleScreen;
}


// ===== IGL（試合中の司令塔）と、選手のコール =====
// IGLは選手5人のうち1人。ラウンドの頭に作戦（マクロ）を決めて伝え、途中の切り返しも判断する。立ち回りが高いほど読みと切り返しが増える
function iglIdx(){ if(G.igl==null||!G.players[G.igl]){ G.igl=G.players.reduce((b,p,i)=>p.sense>G.players[b].sense?i:b,0); } return G.igl; }
function pickIgl(delta,msg){
  modal(`<h3>IGLを選ぶ</h3><p class="muted">IGL（インゲームリーダー）は、ラウンドの最初に作戦を決めて、途中の切り返しも判断します。立ち回りが高い選手ほど、相手を読んだ作戦や切り返しが増えます。IGLが倒されると、そのラウンドは切り返しが出にくくなります。</p>
    ${G.players.map((p,i)=>`<button class="gbtn sm" data-i="${i}" style="display:flex;align-items:center;gap:10px;text-align:left${i===iglIdx()?";border-color:"+CALL_COL:""}">${faceTok(p.face,ROLE_COL[CHAR_OF[p.ag]],"m")}<span>${esc(p.name)}　${ROLE_JA[p.ag]}${i===iglIdx()?`<span class="gigl">IGL</span>`:""}<small>立ち回り ${p.sense}</small></span></button>`).join("")}
    <button class="gbtn sm" id="mNo" style="background:none;border:none;color:var(--muted)">閉じる</button>`);
  $("mNo").onclick=closeModal; document.querySelectorAll("#gmbody [data-i]").forEach(b=>b.onclick=()=>{ G.igl=+b.dataset.i; gsave(); closeModal(); hub(delta,msg); });
}
// 攻めの読み・切り返しの出やすさ（brain.js から呼ばれる）。IGLの立ち回り50で等倍、IGLが倒れていると半分
function gameIglK(r,res,t){ if(!GM||!r.mt) return 1; const T=r.mt.atk, st=GM.st[T][GM.igl[T]], p=r.players.find(x=>x.team==="atk"&&x.ag===GM.igl[T]); if(!st||!p) return 1;
  const dead=res.deaths[p.id]!=null&&res.deaths[p.id]<=t; return clamp(0.5+st.sense/100,0.7,1.4)*[1,1.1,1.3][abLv(st,"brain")]*(dead?0.5:1); }
function locName(q){ let b=null,bd=1e9; if(!q) return ""; for(const c of CALLOUTS||[]){ if(/スポーン/.test(c[0])) continue; const d=Math.hypot(c[1]-q.x,c[2]-q.y); if(d<bd){ bd=d; b=c[0]; } } return b||""; }
const TONE={hot:{k:["っしゃあ！","よし！"],d:["くそっ、やられた！","悪い、落ちた！"],ok:["任せろ！","いくぞ！"],e:["ナイス！！","最高だ！"]},cool:{k:["","…よし。"],d:["すまない、落ちた。","やられた。"],ok:["了解。","問題ない。"],e:["いいね。","悪くない。"]},
  joker:{k:["いただき！","へへ、"],d:["うわ、やられた！","あちゃー、落ちた！"],ok:["おっけー！","まかせて〜"],e:["ナイス〜！","うますぎ！"]},serious:{k:["報告、","よし、"],d:["すみません、やられました。","申し訳ない、落ちました。"],ok:["了解です。","了解、合わせます。"],e:["ナイスです！","この調子でいきましょう"]},
  free:{k:["お、","あ、"],d:["あー、ごめん。","ん、やられた。"],ok:["はーい","うん、いくよ"],e:["ないす〜","いいかんじ"]}};
const SAY_JA={"解除":"解除する、カバーして","先に入る":"先に入る！","フェイク解除":"解除の音だけ出す","裏へ回る":"裏へ回る","寄る":"そっちへ寄る"};
// 1ラウンド分のコールを時刻つきで作る。出すのは自分のチームの声だけ（相手の声は聞こえない）。macro=true がIGLの作戦コール
function buildCalls(r){
  const c=combat(), me=r.meSide, mine=r.players.filter(p=>p.mine), opp=r.players.filter(p=>!p.mine), byId=Object.fromEntries(r.players.map(p=>[p.id,p]));
  const dAt=p=>c.deaths[p.id]??1e9, alive=(p,t)=>dAt(p)>t, st=p=>GM.st[GM.me][p.ag]||{sense:0};
  const h=k=>h01(r.mt.id+"|"+r.mt.n+"|"+k), pk=(k,a)=>a[Math.floor(h(k)*a.length)];
  const igl=mine.find(p=>p.igl)||mine[0], out=[];
  const add=(t,p,s,macro)=>{ if(p&&s) out.push({t,p,s,macro:!!macro,sub:macro&&p!==igl}); };
  const macro=(t,s)=>{ const p=alive(igl,t)?igl:mine.filter(x=>alive(x,t)).sort((a,b)=>st(b).sense-st(a).sense)[0]; add(t,p,s,true); }; // IGLが倒れていたら、残った中でいちばん立ち回りの高い選手が代わりに決める
  // ラウンドの頭：IGLがマクロを決める
  const ap=ATTACK_PLANS.find(p=>p.id===r.plan.atk), dp=DEF_PLANS.find(p=>p.id===r.plan.def), why=(r.mt.read||[])[me==="atk"?0:1];
  let m="";
  if (me==="atk"&&ap){ const s=ap.site, k=catA(ap);
    m=k==="rush"?pk("m",[`${s}ラッシュ。止まらず一気に入るぞ`,`${s}に速攻。全員ついてきて`]):k==="fake"?pk("m",[`${ap.fake&&ap.fake.site||"逆"}を見せてから${s}へ行く`,`まず${ap.fake&&ap.fake.site||"逆"}で音を出す。本命は${s}`]):pk("m",[`${s}をじっくり攻める。合図で入るぞ`,`まず情報を取る。${s}に合わせて入ろう`]); }
  else if (dp){ const k=catD(dp); m=k==="std"?pk("m",["2-1-2で守る。無理せず情報を取ろう","均等に守る。見えたらすぐ報告して"]):pk("m",[`${k}に3人で守る。逆は時間を稼いで`,`${k}を厚くする。逆は1人で粘って`]); }
  const pre=why==="コーチの指示"?"コーチの指示だ。":r.eco[me]==="eco"?"今回はエコ、お金を貯める。":why&&!m.includes(why.slice(0,4))?why+"。":"";
  if (m){ macro(-3.4,pre+m); const o=mine.filter(p=>p!==igl); const rp=pk("re",o), tn=TONE[st(rp).per]; add(-1.6,rp,pk("re2",tn?tn.ok:["了解","OK、いこう","任せて","了解、合わせる"])); }
  // 撃ち合い
  const kills=c.kills.slice().sort((a,b)=>a.t-b.t); let first=true, clutchN=0; const kc={}; const cnt={cat:"",t:-99};
  for(const k of kills){ const v=byId[k.victim], w=k.killer&&byId[k.killer]; if(!v) continue;
    if (w&&w.mine&&!v.mine){ const left=opp.filter(p=>alive(p,k.t+0.01)).length, loc=locName(k._l);
      const n=kc[w.id]=(kc[w.id]||0)+1;
      const tk=TONE[st(w).per]; if(n>=3) out.push({t:k.t+0.25,ban:n===3?"トリプルキル！":n===4?"クアドラキル！！":"エース！！！",sub:w.name});
      if (left===0&&mine.filter(p=>alive(p,k.t+0.01)).length===1&&clutchN>=2) out.push({t:k.t+0.5,ban:"クラッチ！！",sub:`${w.name} が 1対${clutchN} を制した`});
      add(k.t+0.3,w,(tk&&n===1?pk("tk"+k.t,tk.k):"")+(first?"ファーストキル！":n===2?"2人目！":n>=3?`${n}人目、止まらない！`:"")+(loc?(n>1?loc:pk("k"+k.t,[`${loc}で1人倒した`,`${loc}、1人落とした`])):"1人倒した")+(left>0?`。あと${left}人`:"。全員倒した！")); }
    else if (v.mine&&w&&!w.mine){ const loc=locName(k._w), left=mine.filter(p=>alive(p,k.t+0.01)), el=opp.filter(p=>alive(p,k.t+0.01)).length;
      { const td=TONE[st(v).per], pre=td?pk("td"+k.t,td.d):"ごめん、やられた。"; add(k.t+0.3,v,loc?pk("d"+k.t,[`${pre}${loc}に1人`,`${loc}に敵！カバーお願い`]):pre); }
      if (left.length===1&&el>=2){ clutchN=el; add(k.t+1.6,left[0],`1対${el}…やるしかない`); } }
    first=false;
    // 人数が変わったら、IGLがその状況に合った方針を出す（同じ状況では繰り返さない。続けて出すのは5秒あけてから）
    { const t=k.t+0.01, mN=mine.filter(p=>alive(p,t)).length, eN=opp.filter(p=>alive(p,t)).length, d=mN-eN, pl=!!(c.plant&&c.plant.t<=k.t), sc=`${mN}対${eN}`;
      const cat=!mN||!eN||mN===1?"":eN===1?"last":d>=2?"adv":d<=-2?"dis":d===1?"up":d===-1?"down":"even";
      if (cat&&cat!==cnt.cat&&(k.t-cnt.t>=5||cat==="last"||cat==="dis"||cat==="adv")){ cnt.cat=cat; cnt.t=k.t; let m2="";
        if (cat==="last") m2=`あと1人。${mN}人で囲め、1人で行くな`;
        else if (cat==="even") m2=`${sc}、五分だ。次の1人が大事、2人で撃ち合おう`;
        else if (me==="atk"&&!pl) m2={adv:`${sc}、人数有利。焦らず、まとまって入るぞ`,dis:`${sc}、不利だ。固まって1か所に賭ける`,up:`${sc}、1人有利。落ち着いて進めよう`,down:`${sc}、1人不利。カバーを近くして取り返す`}[cat];
        else if (me==="atk") m2={adv:`${sc}、守るだけでいい。顔を出すな`,dis:`${sc}、時間を使え。解除の音まで待つ`,up:`${sc}、有利だ。射線を2つ作って待とう`,down:`${sc}、時間は味方だ。無理に撃ち合うな`}[cat];
        else if (!pl) m2={adv:`${sc}、有利だ。前に出ず、待って撃とう`,dis:`${sc}、不利だ。サイトは捨てて固まる、リテイクで勝負`,up:`${sc}、1人有利。持ち場を守って情報を出して`,down:`${sc}、1人不利。寄りを早く、1人で撃ち合うな`}[cat];
        else m2={adv:`${sc}、人数で押す。同時に入って解除だ`,dis:`${sc}、厳しい。合わせて一気に行くしかない`,up:`${sc}、有利だ。スキルを合わせて入ろう`,down:`${sc}、時間がない。1人が解除、残りはカバー`}[cat];
        macro(k.t+1.1,m2); out[out.length-1].cnt=1; } }
  }
  // ボム
  if (c.plant){ const s=Object.keys(SITE_POS).sort((a,b)=>Math.hypot(SITE_POS[a].x-c.plant.x,SITE_POS[a].y-c.plant.y)-Math.hypot(SITE_POS[b].x-c.plant.x,SITE_POS[b].y-c.plant.y))[0], t=c.plant.t;
    if (me==="atk"){ const sy=(c.says||[]).find(x=>x.s==="ボム設置"); add(t+0.2,sy&&byId[sy.id]||mine.find(p=>alive(p,t)),`${s}に設置した！`); const mN=mine.filter(p=>alive(p,t)).length, eN=opp.filter(p=>alive(p,t)).length;
      macro(t+1.8,mN>eN?`設置した。${mN}対${eN}、引いて射線を組んで待つ`:mN<eN?`設置した。${mN}対${eN}、隠れて時間を使え`:"設置後は引いて守る。解除の音を聞こう"); }
    else add(t+0.2,pk("pl",mine.filter(p=>alive(p,t))),`${s}に設置された！`); }
  // 選手のひとこと（シミュレーターの中の声）。行き先の変更はIGLのコールとして下でまとめて出す
  const seen={};
  for(const s of c.says||[]){ const p=byId[s.id]; if(!p||!p.mine||s.s==="ボム設置") continue; if(seen[s.s]!=null&&s.t-seen[s.s]<6) continue; seen[s.s]=s.t;
    if (s.s==="リテイク"){ const mN=mine.filter(p=>alive(p,s.t)).length, eN=opp.filter(p=>alive(p,s.t)).length; macro(s.t,mN>eN?`リテイクいくぞ。${mN}対${eN}、数で押し切る`:mN<eN?`リテイクいくぞ。${mN}対${eN}、スキルを全部使って合わせる`:"リテイクいくぞ。合わせて入る"); }
    else if (s.s==="セーブ") macro(s.t,"このラウンドは捨てる。武器を持ち帰れ");
    else if (s.s==="下がる") macro(s.t,"いったん引いて組み直す");
    else if (SAY_JA[s.s]) add(s.t,p,SAY_JA[s.s]); }
  // IGLの切り返し（攻めの時）
  if (me==="atk"){
    if (c.read) macro(c.read.t,`${c.read.from}に${c.read.n}人いる。${c.read.site}へ変更！`);
    if (c.swap) macro(c.swap.t,`${c.swap.from}は固い。${c.swap.site}へ切り返すぞ！`);
    if (c.pick) macro(c.pick.t+0.8,c.pick.fast?"人数有利だ。今すぐ入る！":`${c.pick.site}が手薄になった。${c.pick.site}へ切り替え！`);
    if (c.group) macro(c.group.t,c.group.site!==c.group.from?`人数不利だ。固まって${c.group.site}へ行く`:`人数不利だ。固まって入るぞ`);
    if (c.react) macro(c.react.t,`${c.react.site}へ行く！`); }
  out.sort((a,b)=>a.t-b.t);
  // IGLのコールが続いて画面をふさがないように：人数のコールは、ほかのIGLコールの前後4秒以内なら出さない。人数のコール同士も6秒あける
  let lastCnt=-99; return out.filter(c=>{ if(!c.cnt||c.ban) return true; if(c.t-lastCnt<6||out.some(o=>o!==c&&!o.ban&&o.macro&&!o.cnt&&Math.abs(o.t-c.t)<4)) return /^あと1人/.test(c.s)&&(lastCnt=c.t,true); lastCnt=c.t; return true; });
}
function showCall(c){
  const box=$("gcalls"), e=document.createElement("div"); e.className="gcall"+(c.macro?" igl":"");
  e.innerHTML=`${faceTok(c.p.face,c.macro?CALL_COL:MY_TEAMC)}<b>${esc(c.p.name)}</b>${c.macro?`<em>${c.sub?"IGL代理":"IGL"}</em>`:""}<span>${esc(c.s)}</span>`;
  if (c.macro) [...box.querySelectorAll(".igl")].forEach(x=>x.remove()); // IGLのコールは同時に1つだけ（新しいものに入れ替える）
  box.appendChild(e);
  while(box.children.length>2){ const old=[...box.children].find(x=>!x.classList.contains("igl"))||box.firstChild; if(old===e) box.firstChild.remove(); else old.remove(); } // 一度に出すのは2つまで。IGLのコールを優先して残す
  const life=(c.macro?3800:2600)/Math.sqrt(GM&&GM.speed||1); /* 再生を速めても吹き出しは読める長さで */ setTimeout(()=>{ e.classList.add("out"); setTimeout(()=>e.remove(),380); },life);
}
// カットインのあと、ラウンド中は作戦名を左上と右下に小さく残す（12-14 航平）。上下はカットインと同じ並び（上の段→左上、下の段→右下）
function planTags(on){
  const rows=on?cutRows():[], T=$("gplanT"), B=$("gplanB"); if(!T) return;
  [[T,rows[0]],[B,rows[1]]].forEach(([e,x])=>{ e.classList.remove("on"); if(!x){ e.innerHTML=""; return; } e.className="gplan "+(x.side==="atk"?"a":"d"); e.innerHTML=`<i>${x.side==="atk"?"攻め":"守り"}</i><b>${esc(x.name)}</b>`; });
  $("gcalls").style.right="4px";
}
function planTick(){ const T=$("gplanT"), B=$("gplanB"); if(!T||!T.innerHTML) return;
  const show=S.playing&&!GM.skip&&!$("cutin")?.classList.contains("on")&&!(GM.r&&GM.r.mt.done);
  if (show!==T.classList.contains("on")){ T.classList.toggle("on",show); B.classList.toggle("on",show); $("gcalls").style.right=show?(B.offsetWidth+10)+"px":"4px"; } }
function callTick(){
  const r=GM.r; if(!S.playing||r.mt.done) return;
  if (!GM.calls||GM.calls.r!==r){ try{ GM.calls={r,list:buildCalls(r),i:0}; }catch(e){ console.error(e); GM.calls={r,list:[],i:0}; } }
  const C=GM.calls; while(C.i<C.list.length&&C.list[C.i].t<=S.t){ const x=C.list[C.i++]; if(x.ban) banner(x.ban,x.sub); else showCall(x); }
}
function endCall(r,won){
  const mine=r.players.filter(p=>p.mine), igl=mine.find(p=>p.igl)||mine[0], h=k=>h01(r.mt.id+"|"+r.mt.n+"|"+k), o=mine.filter(p=>p!==igl);
  if (won){ const p=o[Math.floor(h("e")*o.length)], tn=TONE[(GM.st[GM.me][p.ag]||{}).per], L=tn?tn.e:["ナイス！","ナイスラウンド！","いいね、この調子","完璧"]; showCall({p,s:L[Math.floor(h("e2")*L.length)]}); }
  else showCall({p:igl,macro:true,s:["切り替えよう。次は取る","今のは仕方ない。次に集中","大丈夫、落ち着いていこう"][Math.floor(h("e2")*3)]});
}

// ---- 検査用 ?gsim=自分の総合力,相手の総合力,試合数[,シード]：画面なしで試合を回して勝率を出す ----
function gsim(){
  const [a,b,n,sd]=QP.get("gsim").split(",").map(Number), flat=(v,nm)=>({name:nm,players:AGK.map(ag=>({ag,name:ag,ch:MY_CH[ag],aim:v,sense:v,skill:v,mental:v}))});
  const out={w:0,n:n||4,sc:[],rounds:[0,0]}; useMap("arcade");
  for(let g=0;g<out.n;g++){ GM=mkGM(flat(a,"me"),flat(b,"op"),+(QP.get("cond")||80),g%2?"Y":"X");
    const M=GM.M=S.match=mtNew("arcade",{atk:AGK.slice(),def:AGK.slice()},(sd||1)+g*7919);
    while(!M.over&&M.n<40){ const r=mtBuild(M); S.rounds=[r]; S.ri=0; S.ver++; if(QP.has("gcalls")&&g===0) (out.calls=out.calls||[]).push(`R${r.mt.n} ${r.meSide}`,...buildCalls(r).map(c=>c.ban?`${c.t.toFixed(1)} 【${c.ban}】${c.sub}`:`${c.t.toFixed(1)} ${c.macro?(c.sub?"[IGL代理]":"[IGL]"):""}${c.p.name}: ${c.s}`)); mtSettle(M,r,combat()); }
    if (M.over.win===GM.me) out.w++; out.sc.push(M.sc[GM.me]+"-"+M.sc[GM.O]); out.rounds[0]+=M.sc[GM.me]; out.rounds[1]+=M.sc[GM.O]; }
  GM=null; const pre=document.createElement("pre"); pre.id="out"; pre.textContent=JSON.stringify(out); document.body.appendChild(pre);
}
