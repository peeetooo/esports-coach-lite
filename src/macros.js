// ===== マクロ（定石）テンプレート：Haven =====
// 攻め・守りのプランを選ぶと、今のラウンドの選手（キャラ）に割り当てて動きとスキルを自動で組み立てる。
// 座標はミニマップ画像のピクセル。k:[時刻,x,y]（その時刻にそこへ走り出す）、u:{t,type,x,y,(x2,y2)}
let SITE_POS={A:{x:590,y:262},B:{x:350,y:262},C:{x:110,y:255}};
// リテイクの集合地点（サイトごと）と、突入先
let RETAKE_STAGE={A:[{x:452,y:260},{x:565,y:185},{x:452,y:268}],B:[{x:348,y:198},{x:440,y:262},{x:255,y:232}],C:[{x:245,y:232},{x:178,y:185},{x:250,y:240}]};
// リテイクで2方向に分かれる時の集合場所（動画 R5：Cはガレージ側の入口に2人、奥側から2人）。無いサイトは RETAKE_STAGE の離れた2か所を使う
const RETAKE_SPLIT={haven:{C:[{x:238,y:284},{x:236,y:200}]}};
let RETAKE_INTO={A:[{x:585,y:258},{x:560,y:238},{x:600,y:290},{x:545,y:275},{x:592,y:212}],B:[{x:350,y:262},{x:330,y:240},{x:372,y:285},{x:340,y:300},{x:360,y:230}],C:[{x:110,y:250},{x:130,y:285},{x:90,y:230},{x:140,y:240},{x:100,y:300}]};
// リテイク時のスモーク：攻めが入ってきた入口を切る（場所の表は maps.js の RETAKE_SPOT。ここは起動直後だけ使う写し）。AはNRGの試合分析（AロングとAショートにスモーク）。B・Cは組み立て
// 守りが自分で入っていく側（Bの左右のドア、Cのガレージ連絡口）には置かない
let RETAKE_SMOKE={A:[{x:596,y:360},{x:536,y:339}],B:[{x:337,y:344}],C:[{x:104,y:372}]};
let DEF_POST={A1:{x:585,y:255},A2:{x:605,y:340},AT:{x:592,y:205},B:{x:332,y:240},B2:{x:372,y:285},M:{x:335,y:335},G:{x:262,y:340},C:{x:110,y:250},C2:{x:150,y:300},W:{x:300,y:300}};

let ATTACK_PLANS=[
 {id:"a_exec_cfake",basis:"組み立て",src:[{l:"Metabot マップコントロール解説",u:"https://metabot.gg/en/valorant/guides/valorant-map-control-defaults-executes"},{l:"ExitLag Haven解説",u:"https://www.exitlag.com/blog/haven-valorant/"}],basisNote:"「デフォルト→フェイク→エグゼ」の流れと、Aはロングとショートから入るという解説をもとに組み合わせたもの。この形そのものの出典はない",name:"デフォルト → Cフェイク → Aエグゼキュート",site:"A",exec:40,plant:{t:58,x:590,y:262},fake:{site:"C",t:14},
  desc:"0〜15秒でスペースを取り、Cで音を出して守りを動かしてからAに5人目まで合わせて入る王道。",
  slots:[
   {role:"duelist",k:[[0,445,425],[44,545,392],[50,600,330],[53,590,272]],u:[]},
   {role:"initiator",k:[[0,420,515],[10,430,440],[30,430,425],[45,560,392],[53,580,300]],u:[{t:10,type:"recon",x:585,y:262},{t:48,type:"flash",x:560,y:300},{t:80,type:"molly",x:590,y:262}]},
   {role:"flex",k:[[0,305,488],[14,345,395],[40,425,330],[50,500,300],[56,540,262]],u:[{t:47,type:"stun",x:455,y:318,x2:560,y2:270}]},
   {role:"controller",k:[[0,420,430],[46,560,392],[54,590,262],[62,605,335]],u:[{t:42,type:"smoke",x:533,y:238},{t:43,type:"smoke",x:588,y:222}]},
   {role:"sentinel",k:[[0,150,480],[14,135,470],[48,115,400],[62,240,230],[74,360,232]],u:[{t:13,type:"trap",x:150,y:470}]}
  ],
  notes:[[0,"0〜15秒：中央・Cロング・Aロビーのスペースを取る"],[10,"リコンでAの人数を確認"],[14,"Cロングで音を出してフェイク"],[40,"40秒前後でAにコミット"],[42,"スモーク→フラッシュ→エントリー→トレードを5〜15秒で"],[58,"設置。ロング・ショート・サイトに散ってクロスを組む"],[62,"Cの1人はCリンクから回り込んでロテを狩る"]]},
 {id:"a_brush",basis:"出典あり",src:[{l:"ExitLag Haven解説",u:"https://www.exitlag.com/blog/haven-valorant/"},{l:"Mobalytics Haven上級解説",u:"https://mobalytics.gg/blog/valorant/valorant-haven-map-guide-advanced-analysis-by-activ/"}],basisNote:"「Bは中央から最速。両リンクにスモークを焚いて素早く設置し、リテイクに備える」という解説そのまま",name:"Bラッシュ（中央から速攻）",site:"B",exec:9,plant:{t:22,x:350,y:262},
  desc:"中央の最短ルートからBへ一気に入る。Bは中央から最速だが守りにくいので、設置後は両リンクを押さえる。",
  slots:[
   {role:"duelist",k:[[0,305,500],[6,345,395],[12,318,318],[15,350,262],[24,372,225]],u:[{t:13,type:"smoke",x:344,y:226}]},
   {role:"initiator",k:[[0,290,505],[6,345,410],[14,330,320],[22,325,300]],u:[{t:11,type:"flash",x:350,y:270},{t:12,type:"recon",x:350,y:245},{t:34,type:"molly",x:350,y:262}]},
   {role:"controller",k:[[0,320,505],[7,360,400],[16,350,262],[28,345,395]],u:[{t:9,type:"smoke",x:292,y:250},{t:9.5,type:"smoke",x:408,y:266}]},
   {role:"sentinel",k:[[0,260,470],[10,262,380],[18,262,340]],u:[{t:18,type:"trap",x:250,y:300}]},
   {role:"flex",k:[[0,400,495],[8,400,400],[17,330,300],[24,395,262]],u:[{t:13,type:"stun",x:320,y:300,x2:350,y2:230}]}
  ],
  notes:[[0,"全員で中央へ。止まらずに走る"],[9,"Bの左右のドア（Cリンク側・Aリンク側）にスモークを焚いてローテを切る"],[11,"フラッシュ→エントリー"],[22,"設置。Aリンク・Cリンク・コートヤードに散る"],[30,"守りは両リンクから同時にリテイクしてくる"]]},
 {id:"a_csplit",basis:"出典あり",src:[{l:"ExitLag Haven解説",u:"https://www.exitlag.com/blog/haven-valorant/"},{l:"Mobalytics Haven上級解説",u:"https://mobalytics.gg/blog/valorant/valorant-haven-map-guide-advanced-analysis-by-activ/"}],basisNote:"「CはCロング・ガレージ・両方から。ガレージを取るとCが崩しやすい」「Cロング1人＋Cショート（ガレージ側）2人以上、オーメンのスモーク2つとリコン」という解説",name:"Cスプリット（Cロング＋ガレージ）",site:"C",exec:40,plant:{t:52,x:110,y:255},
  desc:"Cロング3人とガレージ2人で挟む。ガレージを取るとガレージ窓とドアに圧がかかり、Cが崩しやすくなる。",
  slots:[
   {role:"duelist",k:[[0,150,480],[20,112,430],[40,115,360],[46,110,295],[50,110,250]],u:[]},
   {role:"initiator",k:[[0,160,500],[20,118,440],[41,118,370],[48,125,300],[56,150,330]],u:[{t:40,type:"recon",x:110,y:250},{t:42,type:"flash",x:110,y:300},{t:62,type:"molly",x:110,y:255}]},
   {role:"controller",k:[[0,255,425],[18,262,355],[42,245,300],[52,230,285]],u:[{t:38,type:"smoke",x:178,y:214},{t:39,type:"smoke",x:205,y:315}]},
   {role:"sentinel",k:[[0,305,488],[25,345,400],[40,318,330],[55,290,245]],u:[{t:40,type:"trap",x:330,y:330}]},
   {role:"flex",k:[[0,262,370],[41,232,290],[48,150,265],[58,262,340]],u:[{t:44,type:"stun",x:110,y:300}]}
  ],
  notes:[[0,"Cロングとガレージに分かれてスペースを取る"],[18,"ガレージを確保。窓とドアに圧をかける"],[38,"Cリンクの入口とガレージ連絡口にスモーク、ロングとガレージから同時に入る"],[52,"設置。Cロングは読まれやすいので、ロング・サイト・ガレージに散らす"],[55,"中央の1人はCリンク側から来るロテを止める"]]},
 {id:"a_asplit",basis:"出典あり",src:[{l:"ExitLag Haven解説",u:"https://www.exitlag.com/blog/haven-valorant/"},{l:"How NRG plays Haven（試合分析）",u:"https://medium.com/@notmattamu/how-nrg-esports-plays-haven-3e7120822eb5"},{l:"Mobalytics Haven上級解説",u:"https://mobalytics.gg/blog/valorant/valorant-haven-map-guide-advanced-analysis-by-activ/"}],basisNote:"「Aはロングとショートから挟む方が止めにくい」解説と、NRGの「下水道（ショート）の潜伏でAを作り、50秒前後までに設置」という試合分析",name:"Aスプリット（ロング＋ショート、下水道の潜伏から）",site:"A",exec:36,plant:{t:48,x:590,y:262},
  desc:"下水道（ショート）に1人潜伏させてAの情報と空きを作り、ロングとショートから同時に挟む。50秒前後までに設置する。",
  slots:[
   {role:"duelist",k:[[0,445,425],[20,500,392],[36,560,392],[42,600,330],[46,590,270]],u:[]},
   {role:"initiator",k:[[0,420,515],[18,445,430],[34,430,330],[42,500,300],[48,560,260]],u:[{t:19,type:"recon",x:585,y:262},{t:38,type:"flash",x:580,y:300},{t:62,type:"molly",x:590,y:262}]},
   {role:"controller",k:[[0,305,488],[16,345,395],[26,420,430],[36,445,425],[44,560,392],[50,605,335]],u:[{t:36.5,type:"smoke",x:588,y:222},{t:37,type:"smoke",x:533,y:238}]},
   {role:"sentinel",k:[[0,150,480],[30,135,470],[50,240,232]],u:[{t:30,type:"trap",x:140,y:478}]},
   {role:"flex",k:[[0,262,360],[10,345,400],[22,425,330],[38,480,315],[46,530,280]],u:[{t:40,type:"stun",x:455,y:318,x2:560,y2:270}]}
  ],
  notes:[[0,"各チョークに散ってデフォルト"],[10,"1人が下水道（ショート）へ潜伏"],[15,"Aの人数をリコンで確認"],[36,"ロングとショートから同時にA"],[48,"設置（50秒前後まで）。ロング・ショート・サイトでクロス"],[50,"Cの1人がCリンクでロテを狩る"]]},
 {id:"a_afake_c",basis:"出典あり",src:[{l:"Switchblade Haven解説",u:"https://www.switchbladegaming.com/valorant/haven-map-guide/"}],basisNote:"「Aをフェイクして C へ（2人が別サイトで圧をかけ、3人がコミットするスプリット）」という解説。全体のローテが遅いHavenで今も通る形とされている",name:"Aフェイク → Cスプリット",site:"C",exec:36,plant:{t:50,x:110,y:255},fake:{site:"A",t:20},
  desc:"2人がAロビーでスキルを使って音を出し、守りをAへ寄せる。残り3人はCロングとガレージからCを取り、フェイク組は中央から合流する。",
  slots:[
   {role:"duelist",k:[[0,150,480],[30,135,470],[36,115,380],[42,110,300],[46,110,252]],u:[]},
   {role:"initiator",k:[[0,445,425],[16,500,392],[26,430,430],[40,345,400],[52,290,245]],u:[{t:18,type:"recon",x:585,y:262},{t:21,type:"flash",x:560,y:392}]},
   {role:"controller",k:[[0,262,370],[34,245,300],[46,230,285]],u:[{t:34,type:"smoke",x:178,y:214},{t:34.5,type:"smoke",x:205,y:315}]},
   {role:"sentinel",k:[[0,160,500],[34,118,380],[48,150,330]],u:[{t:30,type:"trap",x:150,y:470}]},
   {role:"flex",k:[[0,440,440],[18,520,392],[24,345,400],[38,262,340],[50,245,300]],u:[{t:21,type:"molly",x:600,y:345},{t:40,type:"stun",x:110,y:300}]}
  ],
  notes:[[0,"3人はC側、2人はAロビーへ"],[18,"A組がリコンとフラッシュで音を出す（フェイクは本物に見せる）"],[24,"A組は中央から回ってCへ"],[34,"Cリンクの入口とガレージ連絡口にスモーク、ロングとガレージから同時に入る"],[50,"設置。Cロングの1人は解除を止める役"]]},
 {id:"a_crush_drone",basis:"出典あり",src:[{l:"How NRG plays Haven（試合分析）",u:"https://medium.com/@notmattamu/how-nrg-esports-plays-haven-3e7120822eb5"}],basisNote:"NRGの試合（第19ラウンド）：ソーヴァのドローンを先頭にデュエリストがCロングから入り、KAY/Oのナイフとフラッシュで支援、1人は中央に潜伏",name:"Cラッシュ（ドローン先行・NRG型）",site:"C",exec:12,plant:{t:26,x:110,y:255},
  desc:"ドローンでCロングを確認しながらデュエリストが先頭で入り、スキル封じとフラッシュで支援する速攻。1人は中央に残ってローテを見る。",
  slots:[
   {role:"duelist",k:[[0,150,480],[12,112,430],[18,110,300],[22,110,252]],u:[]},
   {role:"initiator",k:[[0,160,500],[12,118,445],[20,125,300],[30,150,330]],u:[{t:10,type:"drone",x:118,y:400},{t:17,type:"flash",x:110,y:300}]},
   {role:"flex",k:[[0,140,495],[14,118,450],[22,130,300]],u:[{t:16,type:"suppress",x:110,y:262}]},
   {role:"controller",k:[[0,170,505],[15,120,455],[24,100,320],[34,150,340]],u:[{t:15,type:"smoke",x:178,y:214},{t:15.5,type:"smoke",x:205,y:315}]},
   {role:"sentinel",k:[[0,305,488],[14,345,400],[24,318,330]],u:[{t:14,type:"trap",x:330,y:330}]}
  ],
  notes:[[0,"4人でCロング、1人は中央に潜伏"],[10,"ドローンでCロングとサイトを確認"],[16,"スキル封じとフラッシュでデュエリストが先頭で入る"],[26,"設置。中央の1人はCリンクへのローテを見る"]]},
 {id:"a_arush",basis:"出典あり",src:[{l:"Sportskeeda Haven解説",u:"https://www.sportskeeda.com/valorant/valorant-haven-map-guide-tips-tricks-layout-callouts"},{l:"Mobalytics Haven上級解説",u:"https://mobalytics.gg/blog/valorant/valorant-haven-map-guide-advanced-analysis-by-activ/"}],basisNote:"「5人で1サイトへ走るラッシュ」と「Aロングにケージ＋フォールトラインで2人以上で出る」という解説",name:"Aラッシュ（ロング一点突破）",site:"A",exec:9,plant:{t:24,x:590,y:262},
  desc:"5人でAロングに走り、スモークとフラッシュを重ねて一気に入る。守りが2人以下の読みのときに強い。",
  slots:[
   {role:"duelist",k:[[0,445,425],[10,560,392],[16,600,330],[20,590,270]],u:[]},
   {role:"initiator",k:[[0,430,430],[12,545,392],[18,595,300],[26,575,240]],u:[{t:13,type:"flash",x:600,y:300},{t:12,type:"recon",x:585,y:262}]},
   {role:"controller",k:[[0,440,440],[14,550,392],[22,590,262],[30,605,335]],u:[{t:9.5,type:"smoke",x:588,y:222},{t:10,type:"smoke",x:533,y:238}]},
   {role:"sentinel",k:[[0,420,470],[14,520,392],[22,605,335],[28,480,315]],u:[{t:32,type:"trap",x:458,y:322}]},
   {role:"flex",k:[[0,450,420],[13,560,392],[20,580,240]],u:[{t:13,type:"stun",x:600,y:300}]}
  ],
  notes:[[0,"全員でAロビーへ"],[9,"ロング角・タワー・Aリンクにスモーク"],[11,"フラッシュ→エントリー"],[24,"設置。下水道側とリンク側を見張る"]]},
 {id:"a_cgz_along4",agentU:{viper:[{t:-4,type:"wall",from:[390,532],x:385,y:233}]},basis:"出典あり",vcj:1,src:[{l:"動画「【VCJ全ラウンド解説】元IGLがCGZ vs FL のヘイヴンをガチ解説」（本人提供）"},{l:"VLR.gg CGZ vs FENNEL（VCJ 2026 Split 2、ヘイヴン13-1）",u:"https://www.vlr.gg/681784/crest-gaming-zst-vs-fennel-challengers-2026-japan-split-2-w1"}],basisNote:"動画 R6（CGZ対FENNEL）：開幕にAロングへスモーク、Aショートへリコンを撃ってAを触る。キルジョイでミッドの情報を取り、守りがB3人と読んで、20秒ごろにロング4人でインサイト。2コントローラー（ヴァイパー）でCTとヘヴンを同時にスモークできたのでイレギュラーなラッシュになった（解説）。立ち位置・経由点・スモークとリコンの着弾点は組み立て",name:"Aを触ってロング4人で突入（CGZ型）",site:"A",exec:20,plant:{t:31,x:590,y:262},
  desc:"Aロングにスモーク、Aショートにリコンを撃ってAを触る。守りがBに寄っていると読んだら、待たずにロング4人で入る。ヘヴンとCT（Aリンク）を同時に切る。",
  slots:[
   {role:"duelist",k:[[0,445,428],[10,560,405],[19,598,338],[22,588,275],[34,600,228]],u:[]},
   {role:"initiator",k:[[0,430,440],[8,560,412],[20,600,335],[24,572,268],[34,575,300]],u:[{t:5,type:"recon",x:428,y:330}]},
   {role:"controller",k:[[0,445,428],[11,565,405],[21,590,320],[34,560,250]],u:[{t:5,type:"smoke",x:596,y:360},{t:19,type:"smoke",x:533,y:238}]},
   {role:"flex",k:[[0,445,440],[11,570,400],[21,600,305],[34,605,300]],u:[{t:19,type:"smoke",x:588,y:222}]},
   {role:"sentinel",k:[[0,345,465],[3,348,410],[22,435,430],[30,428,338]],u:[{t:3,type:"trap",x:348,y:395}]}
  ],
  notes:[[0,"Aロングにスモーク、Aショートにリコン。キルジョイはミッドで情報"],[10,"守りがBに3人と読めたらAに決める"],[19,"ヘヴンとCT（Aリンク）に同時にスモーク"],[20,"ロング4人で一気にインサイト"],[31,"設置。キルジョイはAショート側を見る"]]},
 {id:"a_cgz_crush_ult",agentU:{viper:[{t:-4,type:"wall",from:[390,532],x:385,y:233}]},basis:"出典あり",vcj:1,src:[{l:"動画「【VCJ全ラウンド解説】元IGLがCGZ vs FL のヘイヴンをガチ解説」（本人提供）"},{l:"VLR.gg CGZ vs FENNEL（VCJ 2026 Split 2、ヘイヴン13-1）",u:"https://www.vlr.gg/681784/crest-gaming-zst-vs-fennel-challengers-2026-japan-split-2-w1"}],basisNote:"動画 R5（CGZ対FENNEL）：守りが3ラウンド同じ配置なのを読み、ヴァイパーのウルトが溜まったのでCラッシュ。7秒ごろCTにヴァイパーのスモーク、ワンウェイを炊いて2人同時に入り、20秒ごろ設置。設置後は少し遅らせてヴァイパーのウルトで相手のスキルを誘い、ドローンの音を聞いて先にソーヴァのウルトでリテイクを遅らせ、オーメンはパラノイアを残してCT（リテイクの方向）に返した（解説「スキルを使うタイミングがずっと上手い」）。ワンウェイとスキルの着弾点・立ち位置は組み立て",name:"Cラッシュ＋設置後にウルトで遅らせる（CGZ型）",site:"C",exec:7,plant:{t:20,x:110,y:258},
  desc:"Cロビーに5人で集まって速攻。CTにスモーク、ワンウェイを炊いて2人同時に入る。設置後はウルトを順番に使い、パラノイアは入った後のリテイク止めに残す。",
  slots:[
   {role:"duelist",k:[[0,190,520],[5,132,462],[8,115,335],[11,112,262],[24,150,290]],u:[]},
   {role:"flex",k:[[0,170,520],[5,138,472],[9,122,340],[24,118,300]],u:[{t:7,type:"smoke",x:178,y:214},{t:28,type:"smoke",k:"X",x:112,y:262}]},
   {role:"controller",k:[[0,180,528],[6,126,458],[11,112,300],[24,125,415]],u:[{t:7,type:"smoke",x:205,y:315},{t:40,type:"flash",x:250,y:228}]},
   {role:"initiator",k:[[0,200,530],[6,142,472],[13,125,305],[24,130,440]],u:[{t:34,type:"recon",k:"X",x:250,y:228}]},
   {role:"sentinel",k:[[0,300,500],[6,152,482],[14,132,330],[24,175,300]],u:[{t:12,type:"trap",x:130,y:440}]}
  ],
  notes:[[0,"Cロビーに5人"],[7,"CT（Cリンク）にスモーク、ワンウェイを炊いて2人同時に入る"],[20,"設置"],[28,"少し遅らせてヴァイパーのウルト（相手のスキルを誘う）"],[34,"ドローンの音がしたら先にソーヴァのウルト"],[40,"残したパラノイアをCTに返してリテイクを遅らせる"]]},
 {id:"a_cgz_ashow_c",agentU:{viper:[{t:-4,type:"wall",from:[390,532],x:385,y:233}]},basis:"出典あり",vcj:1,src:[{l:"動画「【VCJ全ラウンド解説】元IGLがCGZ vs FL のヘイヴンをガチ解説」（本人提供）"},{l:"VLR.gg CGZ vs FENNEL（VCJ 2026 Split 2、ヘイヴン13-1）",u:"https://www.vlr.gg/681784/crest-gaming-zst-vs-fennel-challengers-2026-japan-split-2-w1"}],basisNote:"動画 R11（CGZ対FENNEL）：Aを触って見せる→ミッドを取り返す→ガレージ前にキルジョイを残し、まだ見せていないCを挟む。23秒ごろヴァイパーがB前でアクションして守りの配置を変えにくくし、44秒ごろCロングで姿を見せ、54秒ごろ2人がガレージから上がって挟む（解説「サイトへの入り方とラークの活かし方が完璧」）。立ち位置・経由点・スキルの着弾点は組み立て",name:"Aを見せてからCロングとガレージで挟む（CGZ型）",site:"C",exec:54,plant:{t:64,x:110,y:258},
  desc:"序盤はAを触って見せ、ミッドを取り返す。キルジョイをガレージ前に残し、B前でもアクションしてから、Cロングとガレージの2方向でCを挟む。",
  slots:[
   {role:"duelist",k:[[0,445,428],[18,345,432],[30,195,520],[40,130,468],[52,116,335],[56,112,262],[66,140,300]],u:[]},
   {role:"initiator",k:[[0,430,440],[16,345,420],[34,150,482],[52,120,340],[66,130,430]],u:[{t:6,type:"recon",x:590,y:262},{t:50,type:"recon",x:110,y:262}]},
   {role:"flex",k:[[0,445,440],[14,345,420],[22,335,338],[30,200,522],[44,132,462],[54,114,340],[66,118,300]],u:[{t:23,type:"molly",x:350,y:290}]},
   {role:"controller",k:[[0,420,470],[14,348,410],[46,268,410],[54,262,345],[58,200,310],[66,150,290]],u:[{t:4,type:"smoke",x:596,y:360},{t:51,type:"smoke",x:178,y:214},{t:52,type:"smoke",x:205,y:315}]},
   {role:"sentinel",k:[[0,345,465],[10,268,405],[54,262,345],[57,205,305],[66,178,300]],u:[{t:12,type:"trap",x:278,y:462}]}
  ],
  notes:[[0,"Aを触って見せる（Aロングにスモーク、Aにリコン）"],[14,"ミッドを取り返す。キルジョイはガレージ前に残る"],[23,"ヴァイパーがB前でアクション（守りの配置を固定させる）"],[44,"Cロングで姿を見せる"],[52,"Cリンクの入口とガレージの窓にスモーク"],[54,"2人がガレージから上がって挟む"]]},
 {id:"a_cgz_midwait",agentU:{viper:[{t:-4,type:"wall",from:[390,532],x:385,y:233}]},basis:"出典あり",vcj:1,react:{t0:20,t1:44,soloMid:"B",none:"C",pref:["B","C","A"],mid:{x:345,y:405,r:55},smk:{A:[[533,238],[588,222]],B:[[292,250],[408,266]],C:[[178,214],[205,315]]}},src:[{l:"動画「【VCJ全ラウンド解説】元IGLがCGZ vs FL のヘイヴンをガチ解説」（本人提供）"},{l:"VLR.gg CGZ vs FENNEL（VCJ 2026 Split 2、ヘイヴン13-1）",u:"https://www.vlr.gg/681784/crest-gaming-zst-vs-fennel-challengers-2026-japan-split-2-w1"}],basisNote:"動画 R4・R7・R10・R12（CGZ対FENNEL）：ミッドを詰めて待ち、相手の動きを見てから行き先を決める（解説「相手のアクションに対して次の行動を起こすだけでラウンドが取れているので、急ぐ必要がない」）。R7=ミッドにソロで来た→他はAかCに寄っている→B、R4=AもCも上がってこない→Bに寄っている→ガレージからC、R10=Cメインにスモークを炊いて情報を与えない。自動判定では20〜44秒の間に、見えた敵の数が一番少ないサイトを選ぶ（この判断のしかたは動画の例から組み立てた）。立ち位置・スキルの着弾点は組み立て",name:"ミッドで詰め待ち → 相手を見て決める（CGZ型）",site:"B",exec:46,plant:{t:56,x:350,y:262},
  desc:"ミッドに3人、Aロビーに1人、ガレージ前に1人で詰めて待つ。ミッドにソロで来たらB、AもCも動かなければC、Aが空いていればA。決めたら一気に寄せる。",
  slots:[
   {role:"duelist",k:[[0,345,465],[8,348,412],[44,335,345],[47,350,268],[60,372,228]],u:[]},
   {role:"initiator",k:[[0,445,428],[44,420,395],[48,330,310],[60,330,330]],u:[{t:14,type:"drone",x:430,y:335},{t:45,type:"recon",x:350,y:250}]},
   {role:"controller",k:[[0,330,470],[8,340,422],[45,345,340],[60,345,395]],u:[{t:4,type:"smoke",x:114,y:368},{t:44,type:"smoke",x:292,y:250},{t:44.5,type:"smoke",x:408,y:266}]},
   {role:"flex",k:[[0,200,520],[10,262,420],[45,322,322],[60,395,262]],u:[{t:-4,type:"wall",x:440,y:508,x2:385,y2:233}]},
   {role:"sentinel",k:[[0,300,470],[6,268,405],[48,262,350],[60,262,330]],u:[{t:6,type:"trap",x:278,y:462}]}
  ],
  notes:[[0,"ミッドに3人、Aロビー1人、ガレージ前1人で詰めて待つ"],[4,"Cロング上にスモーク（情報を与えない）"],[20,"相手の動きを見る：ミッドにソロ→B、AもCも来ない→C、Aが空いている→A"],[44,"決めたら一気に寄せる（ここではB）"]]}
];

let DEF_PLANS=[
 {id:"d_std",basis:"出典あり",src:[{l:"ExitLag Haven解説",u:"https://www.exitlag.com/blog/haven-valorant/"}],basisNote:"「よくある初期配置はA2・BかMid1・ガレージ1・C1」という解説そのまま",name:"標準 2-1-1-1（A2・B1・ガレージ1・C1）",
  desc:"Havenで最も多い基本配置。キルジョイ/サイファー系で1サイトを1人で見て、ガレージの1人が状況に応じて動く。",
  slots:[
   {role:"sentinel",area:"A",post:"A1",u:[{t:-20,type:"trap",x:575,y:300},{t:-18,type:"turret",x:600,y:238}]},
   {role:"duelist",area:"A",post:"A2",u:[]},
   {role:"controller",area:"B",post:"B",u:[]},
   {role:"initiator",area:"G",post:"G",u:[{t:20,type:"recon",x:118,y:440}]},
   {role:"flex",area:"C",post:"C",u:[{t:-18,type:"trapline",x:100,y:333,x2:132,y2:333},{t:-15,type:"cam",x:150,y:300}]}
  ]},
 {id:"d_garage",basis:"出典あり",src:[{l:"Mobalytics Haven上級解説",u:"https://mobalytics.gg/blog/valorant/valorant-haven-map-guide-advanced-analysis-by-activ/"}],basisNote:"「Omen Mid Push」：中央ウィンドウにスモーク、Cショートからフラッシュ、中央とCショートで同時に顔を出す",name:"中央押し上げ（Omen Mid Push型）",
  desc:"開幕に中央ウィンドウへスモークを焚き、ガレージ（Cショート）からフラッシュを出して、中央とガレージから同時に顔を出して情報と1枚を取りにいく。",
  slots:[
   {role:"sentinel",area:"A",post:"A1",u:[{t:-20,type:"trap",x:575,y:300}]},
   {role:"duelist",area:"A",post:"A2",u:[]},
   {role:"controller",area:"B",post:"B",early:[[2,345,400],[12,332,240]],u:[{t:3,type:"smoke",x:333,y:458}]},
   {role:"initiator",area:"G",post:"G",early:[[2,255,430],[12,262,340]],u:[{t:4,type:"flash",x:255,y:450}]},
   {role:"flex",area:"C",post:"C",u:[{t:-18,type:"trap",x:118,y:330}]}
  ]},
 {id:"d_along",basis:"出典あり",src:[{l:"How NRG plays Haven（試合分析）",u:"https://medium.com/@notmattamu/how-nrg-esports-plays-haven-3e7120822eb5"}],basisNote:"NRGの守り：序盤にAへ人数とスキル（リコン・フラッシュ・吸い込み）をかけて押さえ、Bはアストラ1人、ガレージのサイファーがBにワイヤー",name:"A早押さえ（NRG型）",
  desc:"序盤にAへ3人とスキル（リコン・フラッシュ・スタン）を集めてAロビーの攻めを止める。Bは1人、ガレージのセンチネルがBの入口にワイヤーを張る。",
  slots:[
   {role:"duelist",area:"A",post:"A2",early:[[2,525,392],[12,605,340]],u:[]},
   {role:"initiator",area:"A",post:"A1",u:[{t:3,type:"recon",x:445,y:425},{t:4,type:"flash",x:450,y:420}]},
   {role:"flex",area:"A",post:"AT",early:[[2,480,315],[12,592,205]],u:[{t:4,type:"stun",x:440,y:430}]},
   {role:"controller",area:"B",post:"B",u:[]},
   {role:"sentinel",area:"G",post:"G",u:[{t:-18,type:"trapline",x:315,y:318,x2:345,y2:318}]}
  ]},
 {id:"d_bempty",basis:"出典あり",src:[{l:"Switchblade Haven解説",u:"https://www.switchbladegaming.com/valorant/haven-map-guide/"}],basisNote:"「Bはアンカー1人で十分。AとCは2人か、1人＋情報スキル（Aリンクやガレージにトラップ）」という解説。フレックスの位置は記事の「Window」を中央寄りと解釈",name:"B1人・A/C厚め（トラップで情報）",
  desc:"Bはアンカー1人でスキルを使わない。Aリンクとガレージにトラップを置いて情報を取り、フレックスは中央寄りで両サイトへのローテを担う。",
  slots:[
   {role:"sentinel",area:"A",post:"A1",u:[{t:-20,type:"trap",x:450,y:262,keep:1}]},
   {role:"duelist",area:"A",post:"A2",u:[]},
   {role:"controller",area:"B",post:"B",u:[]},
   {role:"initiator",area:"C",post:"C",u:[{t:-18,type:"trap",x:250,y:300,keep:1}]},
   {role:"flex",area:"G",post:"W",u:[]}
  ]},
 {id:"d_clong",basis:"出典あり",src:[{l:"Mobalytics Haven上級解説",u:"https://mobalytics.gg/blog/valorant/valorant-haven-map-guide-advanced-analysis-by-activ/"}],basisNote:"「Omen C Long Push」：Cはアンカー1人＋Cショートのローテ役。Cロングの出口にスモーク、フラッシュに合わせてCロングを押し上げ、2人でトレードする",name:"Cロング押し上げ（Omen C Long Push型）",
  desc:"Cのアンカーとガレージ（Cショート）の1人で、スモークとフラッシュに合わせてCロングを押し上げる。取れたら下がって通常配置へ。",
  slots:[
   {role:"sentinel",area:"A",post:"A1",u:[{t:-20,type:"trap",x:575,y:300}]},
   {role:"duelist",area:"A",post:"A2",u:[]},
   {role:"controller",area:"B",post:"B",u:[{t:2,type:"smoke",x:116,y:442}]},
   {role:"initiator",area:"G",post:"G",early:[[3,150,445],[13,262,340]],u:[{t:3,type:"flash",x:150,y:480}]},
   {role:"flex",area:"C",post:"C",early:[[3,125,430],[13,110,250]],u:[]}
  ]},
 {id:"d_fl_b3",basis:"出典あり",vcj:1,src:[{l:"動画「【VCJ全ラウンド解説】元IGLがCGZ vs FL のヘイヴンをガチ解説」（本人提供）"},{l:"VLR.gg CGZ vs FENNEL（VCJ 2026 Split 2、ヘイヴン13-1）",u:"https://www.vlr.gg/681784/crest-gaming-zst-vs-fennel-challengers-2026-japan-split-2-w1"}],basisNote:"動画 R3・R6・R12（FENNELの「いつものB3人配置」）：Bに3人、Aはソーヴァ1人、Cはサイファー1人。ミッドのドライの撃ち合いを読んでB3人で当てる（R3）。ミッドにはいつもスモーク（R10）、AメインのリコンでAをクリア（R12）。R3のAショートのワイヤーは誰のものか動画で分からないので入れていない。立ち位置とスキルの着弾点は組み立て",name:"B3人・A1人・C1人（FENNEL型）",
  desc:"Bに3人を置いてミッドからの攻めに当てる。Aはソーヴァ1人がリコンで、Cはサイファー1人が罠で情報を取る。読まれるとAへのロング4人などで崩される（R6）。",
  slots:[
   {role:"duelist",area:"B",post:"B",u:[]},
   {role:"flex",area:"B",post:"B2",u:[]},
   {role:"controller",area:"B",post:"W",u:[{t:5,type:"smoke",x:333,y:458}]},
   {role:"initiator",area:"A",post:"A1",u:[{t:12,type:"recon",x:580,y:393}]},
   {role:"sentinel",area:"C",post:"C",u:[{t:-18,type:"trapline",x:100,y:333,x2:132,y2:333},{t:-15,type:"cam",x:150,y:300}]}
  ]},
 {id:"d_fl_midop",basis:"出典あり",vcj:1,src:[{l:"動画「【VCJ全ラウンド解説】元IGLがCGZ vs FL のヘイヴンをガチ解説」（本人提供）"},{l:"VLR.gg CGZ vs FENNEL（VCJ 2026 Split 2、ヘイヴン13-1）",u:"https://www.vlr.gg/681784/crest-gaming-zst-vs-fennel-challengers-2026-japan-split-2-w1"}],basisNote:"動画 R8（この試合でFENNELが取った唯一のラウンド）：相手が毎回Aとミッドをコントロールしてくるので、ミッドにオペレーター、Aにサイファー（ロングの入りへのワイヤーとエントリー対策のワイヤー）、ソーヴァはオーメンのウルトに備えて後ろ寄り。Cラッシュにはスモークを早めに返し、パラノイアで後続を止めた。立ち位置・ワイヤーやスキルの着弾点は組み立て",name:"ミッドにオペ・Aにサイファー（FENNEL型）",
  desc:"Aとミッドを触ってくる相手への対策。ミッドにオペを置き、Aはサイファーのワイヤーで1人で見る。Cは2人で、スモークとパラノイアで速攻を止める。",
  slots:[
   {role:"duelist",area:"B",post:"M",u:[]},
   {role:"sentinel",area:"A",post:"A1",u:[{t:-20,type:"trapline",x:565,y:330,x2:612,y2:330},{t:-16,type:"trapline",x:520,y:270,x2:545,y2:240}]},
   {role:"initiator",area:"B",post:"B",u:[]},
   {role:"controller",area:"C",post:"C",u:[{t:9,type:"smoke",x:126,y:420},{t:13,type:"flash",x:130,y:440}]},
   {role:"flex",area:"C",post:"C2",u:[]}
  ]},
 {id:"d_cgz_any",basis:"出典あり",vcj:1,src:[{l:"動画「【VCJ全ラウンド解説】元IGLがCGZ vs FL のヘイヴンをガチ解説」（本人提供）"},{l:"VLR.gg CGZ vs FENNEL（VCJ 2026 Split 2、ヘイヴン13-1）",u:"https://www.vlr.gg/681784/crest-gaming-zst-vs-fennel-challengers-2026-japan-split-2-w1"}],basisNote:"動画 R13・R14（CGZの守り）：「どこに来ても止められる配置」。ヴァイパーの壁でミッドを切り、Aはリコンでクリア、Cは早めに人数を確認してスネークバイトで一度止める。ガレージを開けて、他の場所に来ても1キルは持っていく。人数有利になったらAのラインを1つ下げて相手の動き待ち（解説「こういう細かい動きが上手い」）。キルジョイはガレージ側から上がってカバー。壁の正確な線・スキルの着弾点・立ち位置は組み立て",name:"どこに来ても止める（CGZ型）",
  desc:"ヴァイパーの壁でミッドを切り、Aはリコン、Cは早めの情報とモロトフで一度止める。人数有利になったら前に出すぎず、ラインを下げて待つ。",
  slots:[
   {role:"controller",area:"B",post:"W",u:[{t:-8,type:"wall",x:300,y:420,x2:420,y2:360}]},
   {role:"initiator",area:"A",post:"A1",u:[{t:4,type:"recon",x:580,y:393}]},
   {role:"duelist",area:"A",post:"A2",u:[]},
   {role:"flex",area:"C",post:"C",u:[{t:8,type:"molly",x:130,y:455}]},
   {role:"sentinel",area:"G",post:"G",u:[{t:-18,type:"turret",x:262,y:380},{t:-15,type:"trap",x:250,y:420}]}
  ]}
];
// 守りのエリアから各サイトへ「近い」か（ソフトロテの判断用）
const AREA_NEAR={A:["A"],B:["B","A","C","G"],C:["C"],G:["G","C","B"]};

// スキル位置の根拠（2026-12-11 調べ直し）。各プランの根拠欄に追記する
const UTIL_SRC=[{l:"Switchblade スモークガイド（Haven定番）",u:"https://www.switchbladegaming.com/valorant/smoke-guide/"},{l:"PlayerAssist Havenスモーク位置",u:"https://playerassist.com/valorant-best-smoke-spots-on-haven/"},{l:"Sportskeeda Havenスモーク位置",u:"https://www.sportskeeda.com/valorant/best-smoke-spots-haven-valorant"}];
const UTIL_NOTE={A:"スモーク：ヘブン（Aタワー）とAリンク＝攻めの定番（3つ目のヘルはスモーク2個のキャラでは省略）。",B:"スモーク：Aリンク・Cリンク・Bバック＝攻めの定番3か所。",C:"スモーク：Cリンク＋ガレージ連絡口（Cロングだけで入る時）／ガレージ組がいる時はCリンク＋サイト奥。「ログス」の正確な位置は地図上で確かめられず、サイト奥は推定。"};
for (const p of ATTACK_PLANS){ if(p.vcj) continue; p.basisNote+=`／スキル位置：${UTIL_NOTE[p.site]}フラッシュ・リコン・トラップの細かい位置は推定。`; p.src=[...p.src,...UTIL_SRC]; }
for (const p of DEF_PLANS){ if(p.vcj) continue; p.basisNote+="／スキル位置：守りのスモークはAロング・Aショート（下水道）を深め、中央ウィンドウ、Cロング深めが定番。リテイク時のAのスモーク（AロングとAショート）はNRGの試合分析。トラップ・カメラの細かい位置は推定。"; p.src=[...p.src,UTIL_SRC[0]]; }

