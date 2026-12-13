// ===== 武器・アーマー・体力・スキルのダメージ =====
// 価格と経済の数字：Turbosmurfs「Valorant Economy Guide」（パッチ13.06で確認と記載）。武器のダメージ：Strafe「Complete VALORANT Guns Guide 2026」。
// 得意距離の係数 eff=[近(〜7m), 中(約17m), 遠(32m〜)] は、ダメージ・連射・拡散から組み立てた推定（ヴァンダル/ファントムの中距離を1とする）。
const WEAPON_SRC=[{t:"Turbosmurfs：VALORANTの経済（価格・報酬）",u:"https://turbosmurfs.gg/article/valorant-economy"},{t:"Strafe：VALORANTの全武器ガイド2026（ダメージ）",u:"https://www.strafe.com/articles/read/mastering-the-arsenal-a-comprehensive-guide-to-valorant-guns/"}];
// 検査用：?nowp=all か eff,hp,chip,dmg,fire で個別に切る
const WPF={eff:1,hp:1,chip:1,dmg:1,fire:1};
{ const v=new URLSearchParams(location.search).get("nowp"); if(v) for(const k of (v==="all"?Object.keys(WPF):v.split(","))) WPF[k]=0; }
const WEAPONS={
  classic:{ja:"ハンドガン",cost:0,cat:"pistol",body:26,eff:[0.55,0.48,0.4]},
  shorty:{ja:"ソードオフ",cost:300,cat:"shotgun",body:36,eff:[0.95,0.3,0.12]},
  frenzy:{ja:"マシンピストル",cost:450,cat:"pistol",body:26,eff:[0.7,0.5,0.35]},
  ghost:{ja:"サイレンサー",cost:500,cat:"pistol",body:30,eff:[0.62,0.6,0.52]},
  bandit:{ja:"リボルバー",cost:600,cat:"pistol",body:36,eff:[0.64,0.62,0.55]},
  sheriff:{ja:"マグナム",cost:800,cat:"pistol",body:55,eff:[0.66,0.68,0.64]},
  stinger:{ja:"軽SMG",cost:1100,cat:"smg",body:27,eff:[0.88,0.6,0.4]},
  spectre:{ja:"SMG",cost:1600,cat:"smg",body:26,eff:[0.92,0.72,0.52]},
  bucky:{ja:"ポンプショット",cost:850,cat:"shotgun",body:34,eff:[1.1,0.6,0.25]},
  judge:{ja:"オートショット",cost:1850,cat:"shotgun",body:34,eff:[1.35,0.7,0.2]},
  bulldog:{ja:"バーストライフル",cost:2050,cat:"rifle",body:35,eff:[0.82,0.84,0.8]},
  guardian:{ja:"セミオートライフル",cost:2250,cat:"rifle",body:65,eff:[0.8,0.9,0.96]},
  phantom:{ja:"アサルトライフルS",cost:2900,cat:"rifle",body:39,eff:[1.04,1.0,0.95]},
  vandal:{ja:"アサルトライフル",cost:2900,cat:"rifle",body:40,eff:[0.98,1.0,1.04]},
  marshal:{ja:"軽スナイパー",cost:950,cat:"sniper",body:101,eff:[0.55,0.85,1.0],still:1.15,move:0.6},
  outlaw:{ja:"ダブルスナイパー",cost:2400,cat:"sniper",body:140,eff:[0.6,1.0,1.2],still:1.15,move:0.55},
  operator:{ja:"重スナイパー",cost:4700,cat:"sniper",body:150,eff:[0.7,1.2,1.5],still:1.15,move:0.5},
  ares:{ja:"軽機関銃",cost:1600,cat:"lmg",body:30,eff:[0.85,0.82,0.72]},
  odin:{ja:"重機関銃",cost:3200,cat:"lmg",body:38,eff:[0.95,0.92,0.82]}
};
const ARMOR={none:{ja:"なし",cost:0,v:0},light:{ja:"ライト",cost:400,v:25},regen:{ja:"リジェネ",cost:650,v:25},heavy:{ja:"ヘビー",cost:1000,v:50}};
const BUY_JA={full:"フルバイ",force:"フォース",eco:"エコ",pistol:"ピストル"};
// その距離での武器の強さ。スナイパーは止まって構えると強く、動きながらだと弱い
function wEff(w,distPx,moving){ if(!WPF.eff) return 1; const W=WEAPONS[w]||WEAPONS.vandal, m=distPx/PX_M, e=W.eff;
  let v=m<=7?e[0]:m<=17?e[0]+(e[1]-e[0])*(m-7)/10:m<=32?e[1]+(e[2]-e[1])*(m-17)/15:e[2];
  if (W.cat==="sniper") v*=moving?W.move:W.still; return v; }
// フルバイのオペレーター：チームに1本まで。守りは持つことが多く（チェンバー・ジェットがいればその選手）、攻めはチェンバー・ジェットがいるときだけ時々。作戦の組み合わせごとに決まる
function teamOp(r,team){ const ps=r.players.filter(q=>q.team===team), pref=ps.find(q=>q.ag==="chamber")||ps.find(q=>q.ag==="jett");
  const key=team+"|"+ps.map(q=>q.ag).join()+"|"+(r.plan?(r.plan.atk||"")+(r.plan.def||""):r.name||""), x=h01(key+"|op");
  if (team==="def"){ if(pref) return x<0.75?pref.id:null; const c=ps.filter(q=>q.role==="デュエリスト"||q.role==="センチネル"); return x<0.45&&c.length?c[Math.floor(h01(key+"|opw")*c.length)].id:null; }
  return pref&&x<0.3?pref.id:null; }
// 購入の種類ごとの装備（1ラウンドだけ見るとき）。同じ選手・同じ種類なら毎回同じ。1試合を通すときは所持クレジットから buyWith が決める
function loadoutOf(p,r){
  if (r.load&&r.load[p.id]) return r.load[p.id];
  const type=(r.eco&&r.eco[p.team])||"full", h=k=>h01(p.id+"|"+p.ag+"|"+type+"|"+k), x=h("w"), def=p.team==="def";
  const pick=list=>{ let a=0; for(const [w,pr] of list){ a+=pr; if(x<a) return w; } return list[list.length-1][0]; };
  if (type==="full") return {w:teamOp(r,p.team)===p.id?"operator":(x<0.55?"vandal":"phantom"),ar:"heavy",ab:99,type};
  if (type==="force") return {w:pick([["spectre",0.35],["bulldog",0.2],["sheriff",0.15],["marshal",0.12],["stinger",0.1],[def?"judge":"ares",0.08]]),ar:h("a")<0.3?"regen":"light",ab:3,type};
  if (type==="eco") return {w:pick([["classic",0.45],["ghost",0.25],["sheriff",0.2],["frenzy",0.05],["shorty",0.05]]),ar:h("a")<0.3?"light":"none",ab:1,type};
  const w=pick([["classic",0.35],["ghost",0.35],["frenzy",0.12],["sheriff",0.1],["bandit",0.08]]); // ピストルラウンド：800クレジットを銃・ライトアーマー・スキルで分ける
  return {w,ar:w==="classic"?"light":"none",ab:w==="sheriff"?0:w==="classic"?2:1,type};
}
// スキルのダメージ。dps=中にいる間の毎秒ダメージ、burst=当たった瞬間の1回。数字は GamerJournalist「VALORANT Agents Ability Damage」と各パッチノート、載っていないものは推定(est)
const ABIL_DMG={
  "インセンディアリー":{dps:60},"オービタルストライク":{dps:120},"ホットハンズ":{dps:60},"ナノスウォーム":{dps:45},"スネークバイト":{dps:25},
  "アフターショック":{dps:90},"モッシュピット":{dps:30,est:1},"FRAG/ment":{dps:40,est:1},"アルマゲドン":{dps:70,est:1},
  "ペイントシェル":{burst:55},"ショックダーツ":{burst:75},"ショーストッパー":{burst:150},"ガイデッドサルヴォ":{burst:65,est:1},"ハンターズフューリー":{burst:80,line:1}
};
const ABIL_SRC=[{t:"GamerJournalist：VALORANT Agents Ability Damage",u:"https://gamerjournalist.com/valorant-agents-ability-damage/"}];
const BUY_NOTE="武器の価格・ダメージは出典の数字。距離ごとの強さ、購入の種類ごとの装備の選び方、撃ち勝った側が受けるダメージは組み立てです。";
// その時刻の体力（自動判定のラウンドだけ）
function hpAt(p,t){ const r=R(); if(!r.auto||S.mode==="macro"||r!==S.rounds[S.ri]) return null; const c=combat(), A=c.hpT&&c.hpT[p.id]; if(!A||!A.length) return null;
  const i=Math.max(0,Math.min(A.length-1,Math.round((t-c.t0f)/0.25))); return A[i]; }
