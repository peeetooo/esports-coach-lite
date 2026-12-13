// ===== スキルの種類 =====
// line: 線で置く  eff: 効果（判定に使う）
const AT={
 smoke:{ja:"スモーク",r:24,dur:15,col:[205,190,230],blocks:1},
 wall:{ja:"壁（視線を遮る）",dur:15,line:1,col:[120,200,255],blocks:1},
 flash:{ja:"フラッシュ",r:32,dur:1.5,col:[255,250,210],eff:"flashed"},
 nearsight:{ja:"視界妨害",r:26,dur:4,col:[150,120,220],eff:"nearsight"},
 molly:{ja:"範囲ダメージ",r:17,dur:7,col:[255,110,40],eff:"burning"},
 stun:{ja:"スタン・脳震盪",r:22,dur:2.5,col:[255,210,60],eff:"stunned"},
 slow:{ja:"スロウ・足止め",r:22,dur:6,col:[110,170,255],eff:"slowed"},
 suppress:{ja:"スキル封じ",r:40,dur:8,col:[180,180,255],eff:"suppressed"},
 recon:{ja:"索敵",r:55,dur:3,col:[255,80,80],eff:"revealed"},
 drone:{ja:"ドローン",r:24,dur:6,col:[255,120,120],eff:"revealed"},
 cam:{ja:"カメラ（監視）",r:70,dur:300,col:[255,255,255],eff:"revealed",needLos:1},
 trap:{ja:"トラップ（感知）",r:26,dur:300,col:[255,255,255],eff:"revealed"},
 trapline:{ja:"ワイヤー（感知）",dur:300,line:1,col:[255,255,255],eff:"revealed",also:"slowed"},
 turret:{ja:"タレット",r:100,dur:300,col:[255,255,255],eff:"revealed",needLos:1}, // 向いている側の半分（180度）だけ見る。その分、届く距離を長くした
 heal:{ja:"回復",r:14,dur:4,col:[90,230,130],eff:"healing",ally:1},
 revive:{ja:"蘇生",r:12,dur:3,col:[90,230,130]},
 move:{ja:"移動・ダッシュ",r:8,dur:2,col:[200,200,200]},
 teleport:{ja:"テレポート",r:8,dur:300,col:[200,200,255]},
 slowtrap:{ja:"スロウトラップ（感知）",r:26,dur:300,col:[110,170,255],eff:"slowed",also:"revealed"},
 anchor:{ja:"テレポートの起点",r:100,dur:300,col:[200,200,255]},
 decoy:{ja:"おとり",r:10,dur:5,col:[255,200,200]},
 buff:{ja:"強化",r:10,dur:8,col:[255,200,120],eff:"buffed",self:1}
};
const TYPE_JA=Object.fromEntries(Object.entries(AT).map(([k,v])=>[k,v.ja]));
const A=(k,n,type,o={})=>{const d=AT[type]; return {k,n,type,r:d.r,dur:d.dur,...(d.line?{shape:"line"}:{}),...o};};
const AGENTS={
 blitz:{n:"ブリッツ",role:"デュエリスト",ab:[A("C","ミニスモーク","smoke",{r:18,dur:2.5}),A("Q","閃光弾","flash",{dur:1.5}),A("E","ダッシュ","move"),A("X","オーバークロック","buff",{dur:12})]},
 echo:{n:"エコー",role:"イニシエーター",ab:[A("C","偵察ドローン","drone",{dur:7}),A("Q","フラッシュビット","flash",{dur:2}),A("E","ソナー","recon",{r:60,dur:3}),A("X","広域スキャン","recon",{r:999,dur:4})]},
 haze:{n:"ヘイズ",role:"コントローラー",ab:[A("C","スロウジェル","slow",{r:24,dur:6}),A("Q","焼夷グレネード","molly",{dur:7}),A("E","スモーク","smoke",{r:23,dur:17}),A("X","ブラックアウト","smoke",{r:60,dur:20})]},
 lock:{n:"ロック","role":"センチネル",ab:[A("C","感知センサー","trap"),A("Q","焼夷地雷","molly",{r:18,dur:5}),A("E","監視カメラ","cam"),A("X","ロックダウン","slow",{r:110,dur:10})]},
 volt:{n:"ボルト",role:"イニシエーター",ab:[A("C","火炎グレネード","molly",{r:20,dur:4}),A("Q","スタンボルト","stun",{r:22,dur:2.5}),A("E","フラッシュ","flash",{dur:2}),A("X","ショックウェーブ","stun",{shape:"line",dur:4})]}
};
// ティア表の顔(0〜27) → エージェント（初期値。見た目からの推定を含む）
const FACE_DEFAULT=[];
const ROLE_KEYS={"デュエリスト":"duelist","イニシエーター":"initiator","コントローラー":"controller","センチネル":"sentinel"};
const ROLE_LIST=["デュエリスト","イニシエーター","コントローラー","センチネル"];
const LS=(k,v)=>{try{if(v===undefined){const x=localStorage.getItem(k);return x?JSON.parse(x):null;} localStorage.setItem(k,JSON.stringify(v));}catch(e){return null;}};
// 顔の対応・自作キャラ・既存キャラの上書き（ブラウザに保存）
const CFG=Object.assign({face:FACE_DEFAULT.slice(),custom:{},ovr:{}},LS("coach-game-cfg")||{});
CFG.face=[]; CFG.custom={}; CFG.ovr={};
const saveCfg=()=>LS("coach-game-cfg",CFG);
function agentDef(key){ if(!key) return null; const base=AGENTS[key]||CFG.custom[key]; if(!base) return null; const o=CFG.ovr[key]; return o?{...base,...o}:base; }
const allAgentKeys=()=>[...Object.keys(AGENTS),...Object.keys(CFG.custom)];
const faceOf=key=>{const a=agentDef(key); if(a&&a.img) return {img:a.img}; const i=CFG.face.indexOf(key); return i>=0?{face:i}:null;};
