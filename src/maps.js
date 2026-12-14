// ===== マップ一覧（オリジナルのマップ。座標は画像のピクセル。画像は tools/make_map.py で作る） =====
// 動き（ルートと時間）はサイトへの道順から自動で組み立てる。
const SRC={};
const RETAKE_SPOT={
 arcade:{A:[[575,180,"Aメイン"],[520,290,"Aロング"]],B:[[165,170,"Bバック"],[255,225,"Bロング"]]},
};
const OBST={arcade:[[556,235,575,272],[629,260,644,295],[565,285,578,305],[88,209,109,228],[163,220,175,248],[141,193,160,220],[89,245,106,261],[380,279,397,320],[363,240,380,267],[118,277,132,306],[420,463,456,491]]};
const THINWALL={};
const WINDOWS={};
const MAPS={
 // 画像は航平さん提供（art/source/map_user.png を 700x560 に縮めたもの）。攻めスポーンが上、守りスポーンが下
 arcade:{name:"ミナト・アーケード",defSmokeT:9,posts:{B1:[112,250],B2:[150,285],B3:[90,225]},img:"__MAPIMG_arcade__",w:700,h:560,atkSpawn:[378,60],atkZone:[295,18,465,102],barriers:[[298,102,332,102],[465,76,465,100]],defSpawn:[356,470],
  lineup:{atk:["blitz","echo","haze","volt","lock"],def:["blitz","echo","haze","volt","lock"]},
  sites:{A:[600,258],B:[129,234]},mid:[347,285],midName:"ミッド",midDef:[382,332],
  lanes:{A:[["Aメイン",517,128],["Aロング",530,288]],B:[["Bバック",160,170],["Bロング",265,222]]},
  smokes:{A:[[536,328,"Aショートの階段"],[594,332,"Aサイト下"]],B:[[140,298,"Bメイン"],[214,322,"Bメイン通路"]]},
  defSmokes:{A:[[580,172,"Aメイン"]],B:[[212,165,"Bバック入口"]],M:[[322,195,"ミッド上"]]},
  // スキルの場所：航平さんがスキル配置ツール（tool.html）で決めたもの（2026-12-14）。書いていない項目は自動の場所
  util:{"atk":{"A":{"smoke1":[542,333],"trap":[521,132]},"B":{"smoke1":[174,373],"smoke2":[199,345],"trap":[235,177]}},"def":{"std":{"recon":[233,183]},"B":{"recon":[221,162]}}},
  callouts:[["アタック側スポーン",378,60],["ディフェンス側スポーン",356,475],["Aメイン",517,128],["Aメイン奥",578,170],["Aサイト",600,258],["Aロング",530,288],["Aショート",525,375],["Aショートの階段",536,330],
    ["ミッド",347,285],["ミッド上",318,200],["ミッド下",400,365],["Bロング",265,222],["Bバック",160,170],["Bサイト",129,234],["Bメイン",145,336],["Bメイン通路",240,332],["B奥",75,285],["守り側の通路",235,400]]},
};
const LINEUPS={};
const MAP_ORDER=["arcade"];
const MAP_IMGS={};

// ヘイヴンの手作りデータを保存（切り替えで戻すため）
const HAVEN={ATK_ZONE:[262,528,393,640],SITE_POS,RETAKE_STAGE,RETAKE_INTO,RETAKE_SMOKE,DEF_POST,ATTACK_PLANS,DEF_PLANS,
  SP:[[300,560],[325,580],[350,560],[375,580],[340,605]],DSP:[0,1,2,3,4].map(i=>[380+i*15,118])};
let SPAWN_ATK=HAVEN.SP, SPAWN_DEF=HAVEN.DSP, MAPD=MAPS.arcade;

const PT=(a)=>snapWalk(a[0],a[1]);
const tt=(a,b)=>polyLen(pathBetween(a,b))/30;
function spread(c,offs){ return offs.map(([dx,dy])=>{const q=snapWalk(c[0]+dx,c[1]+dy); return [Math.round(q.x),Math.round(q.y)];}); }
function laneInfo(m,site,lane){
  const s=PT(m.sites[site]), v=snapWalk(lane[1],lane[2]), poly=pathBetween(v,s), L=polyLen(poly);
  const at=d=>{const q=pointAtDist(poly,Math.max(0,Math.min(L,d))); return {x:Math.round(q.x),y:Math.round(q.y)};};
  return {name:lane[0],via:{x:Math.round(v.x),y:Math.round(v.y)},stage:at(L-80),entry:at(L-30),hold:at(L-45),site:s};
}
const K3=p=>[p.x,p.y];
const off=(p,dx,dy)=>{const q=snapWalk(p.x+dx,p.y+dy); return {x:Math.round(q.x),y:Math.round(q.y)};};

// ===== スキルの場所（自動の場所と、スキル配置ツールで決めた場所） =====
// m.util = {atk:{A:{smoke1:[x,y],...},B:{...}}, def:{std:{...},A:{...},B:{...}}}。[x,y]＝指定、0＝使わない、無し＝自動
function defLayouts(m){ const sites=Object.keys(m.sites), two=sites.length===2, hasMid=!!m.midDef, o={};
  o.std=two?(hasMid?[["sentinel","A","A1"],["duelist","A","A2"],["controller","M","M1"],["initiator","B","B1"],["flex","B","B2"]]:[["sentinel","A","A1"],["duelist","A","A2"],["controller","B","B1"],["initiator","B","B2"],["flex","M","M1"]])
    :[["sentinel","A","A1"],["duelist","A","A2"],["controller","B","B1"],["initiator","C","C1"],["flex","C","C2"]];
  for (const S0 of sites){ const others=sites.filter(x=>x!==S0);
    o[S0]=two?[["sentinel",S0,S0+"1"],["duelist",S0,S0+"2"],["initiator",S0,S0+"3"],["controller",others[0],others[0]+"1"],["flex",others[0],others[0]+"2"]]
      :[["sentinel",S0,S0+"1"],["duelist",S0,S0+"2"],["initiator",S0,S0+"3"],["controller",others[0],others[0]+"1"],["flex",others[1],others[1]+"1"]]; }
  return o; }
function utilDef(m){ const sites=Object.keys(m.sites), o={atk:{},def:{},area:{}}, XY=v=>v?[Math.round(v.x??v[0]),Math.round(v.y??v[1])]:null;
  for (const S0 of sites){ const L0=laneInfo(m,S0,m.lanes[S0][0]), others=sites.filter(x=>x!==S0), O=laneInfo(m,others[0],m.lanes[others[0]][0]), site=PT(m.sites[S0]), sm=(m._smk0||m.smokes)[S0]||[];
    o.atk[S0]={smoke1:XY(sm[0]),smoke2:XY(sm[1]),smoke3:XY(sm[2]),recon:XY(site),flash:XY(L0.entry),stun:XY(site),molly:XY(site),trap:XY(O.via)}; }
  const dsm=m._dsmk0||m.defSmokes;
  for (const [key,lay] of Object.entries(defLayouts(m))){ const d={}, ar={}; for (const [role,area] of lay){
      if (role==="sentinel"&&area!=="M"){ d.trap=XY(laneInfo(m,area,m.lanes[area][0]).entry); const L1=m.lanes[area][1]; d.cam=L1?XY(laneInfo(m,area,L1).entry):null; ar.trap=ar.cam=area; }
      if (role==="controller"){ const s0=(dsm[area==="M"&&dsm.M?"M":area]||dsm[sites[0]]||[])[0]; d.smoke=XY(s0); ar.smoke=area; }
      if (role==="initiator"&&area!=="M"){ d.recon=XY(laneInfo(m,area,m.lanes[area][0]).via); ar.recon=area; } }
    o.def[key]=d; o.area[key]=ar; }
  return o; }
// 自動の場所に、ツールで決めた場所を重ねる。null＝使わない
function utilOf(m,side,key){ const D=(m._udef=m._udef||utilDef(m))[side][key]||{}, U=((m.util||{})[side]||{})[key]||{}, o={};
  for (const k of new Set([...Object.keys(D),...Object.keys(U)])){ const v=U[k]!==undefined?U[k]:D[k]; o[k]=v?{x:v[0],y:v[1]}:null; }
  return o; }
function syncSmokes(m){ if(!m.util) return; m._smk0=m._smk0||JSON.parse(JSON.stringify(m.smokes)); m._udef=null;
  const nm=v=>{ let b="指定の場所",bd=1e9; for(const c of m.callouts||[]){ if(/スポーン/.test(c[0])) continue; const d=Math.hypot(c[1]-v.x,c[2]-v.y); if(d<bd){bd=d;b=c[0];} } return b; };
  for (const S0 of Object.keys(m.sites)){ const q=utilOf(m,"atk",S0); m.smokes[S0]=[q.smoke1,q.smoke2,q.smoke3].filter(Boolean).map(v=>[v.x,v.y,nm(v)]); } }
function genAttack(m,id){
  const sites=Object.keys(m.sites), plans=[], spawn=PT(m.atkSpawn);
  const midP=m.mid?PT(m.mid):null;
  const smokeTxt=S0=>m.smokes[S0].map(s=>s[2]).join("・");
  const srcs=(m.src||[]).map(k=>SRC[k]);
  const mk=(S0,kind,fakeSite)=>{
    const L=m.lanes[S0].map(l=>laneInfo(m,S0,l)), L0=L[0], L1=L[1]||L[0];
    const others=sites.filter(x=>x!==S0), O=laneInfo(m,others[0],m.lanes[others[0]][0]);
    const site=PT(m.sites[S0]), UA=utilOf(m,"atk",S0), uPush=(sl,ty,t,q)=>{ if(q) sl.u.push({t,type:ty,x:Math.round(q.x),y:Math.round(q.y)}); };
    const slots=[{role:"duelist",k:[],u:[]},{role:"initiator",k:[],u:[]},{role:"controller",k:[],u:[]},{role:"flex",k:[],u:[]},{role:"sentinel",k:[],u:[]}];
    const [du,ini,con,fx,se]=slots;
    let E, notes=[];
    const stageOf={du:L0.stage,ini:off(L0.stage,20,16),con:off(L0.stage,-22,18),fx:L1.stage};
    if (kind==="rush"){
      const arr=Math.max(tt(spawn,stageOf.du),tt(spawn,stageOf.fx),tt(spawn,stageOf.con));
      E=Math.max(8,Math.ceil(arr+1.5));
      du.k.push([0,...K3(stageOf.du)]); ini.k.push([0,...K3(stageOf.ini)]); con.k.push([0,...K3(stageOf.con)]); fx.k.push([0,...K3(stageOf.fx)]);
      const sp=midP||L0.via; se.k.push([0,...K3(off(L0.via,16,22))]);
      notes.push([0,`全員で${L0.name}${L1!==L0?`と${L1.name}`:""}へ。止まらずに走る`]);
    } else {
      // デフォルト：散って情報を取る→寄せる→エグゼ
      const dPos={du:L0.via,ini:midP||L1.via,con:off(L0.via,-12,14),fx:L1!==L0?L1.via:(midP||O.via),se:O.via};
      if (kind==="fake"){ dPos.ini=O.via; dPos.fx=off(O.via,10,-8); }
      const C={}; let last=0;
      for (const k of ["du","ini","con","fx"]){ C[k]=Math.max(kind==="fake"?24:22,Math.ceil(tt(spawn,dPos[k])+5)); last=Math.max(last,C[k]+tt(dPos[k],stageOf[k])); }
      E=Math.max(34,Math.ceil(last+2));
      du.k.push([0,...K3(dPos.du)],[C.du,...K3(stageOf.du)]); ini.k.push([0,...K3(dPos.ini)],[C.ini,...K3(stageOf.ini)]);
      con.k.push([0,...K3(dPos.con)],[C.con,...K3(stageOf.con)]); fx.k.push([0,...K3(dPos.fx)],[C.fx,...K3(stageOf.fx)]);
      se.k.push([0,...K3(dPos.se)]);
      uPush(se,"trap",Math.ceil(tt(spawn,dPos.se))+1,UA.trap);
      if (kind==="fake"){
        ini.u.push({t:16,type:"recon",x:O.site.x,y:O.site.y}); fx.u.push({t:17,type:"molly",x:O.entry.x,y:O.entry.y});
        notes.push([0,`デフォルト。2人は${others[0]}（${O.name}）で音を出す`],[16,`${others[0]}にスキルを使ってフェイク`],[22,`${S0}に寄せる`]);
      } else notes.push([0,`デフォルト：${L0.name}${L1!==L0?`・${L1.name}`:""}${midP?`・${m.midName}`:""}に散って情報を取る`],[Math.min(...Object.values(C)),`${S0}に寄せる（集合）`]);
      se.k.push([E+4,...K3(midP?off(midP,0,0):off(L0.via,0,0))]);
    }
    // エグゼ
    [UA.smoke1,UA.smoke2,UA.smoke3].filter(Boolean).forEach((q,i)=>uPush(con,"smoke",E-2+i*0.5,q));
    uPush(ini,"recon",E-3,UA.recon); uPush(ini,"flash",E,UA.flash);
    uPush(fx,"stun",E-0.5,UA.stun);
    du.k.push([E,...K3(L0.entry)],[E+2,...K3(off(site,14,-14))]);
    ini.k.push([E+1.5,...K3(L0.entry)],[E+4,...K3(off(site,-22,14))]);
    fx.k.push([E,...K3(L1.entry)],[E+3,...K3(off(site,20,22))]);
    con.k.push([E+3,...K3(L0.entry)]);
    if (kind==="rush") se.k.push([E+4,...K3(L0.stage)]);
    const P=Math.round(E+2+tt(L0.entry,site)+3);
    // 設置後
    du.k.push([P+2,...K3(off(site,-14,-12))]); ini.k.push([P+2,...K3(L0.hold)]); fx.k.push([P+2,...K3(L1.hold)]); con.k.push([P+3,...K3(L0.stage)]);
    uPush(ini,"molly",P+22,UA.molly);
    notes.push([E-2,`スモーク：${smokeTxt(S0)}`],[E,"フラッシュに合わせて同時に入る"],[P,`設置。${L0.name}${L1!==L0?`・${L1.name}`:""}側に散って守る`]);
    const name=kind==="rush"?`${S0}ラッシュ（${L0.name}${L1!==L0?`＋${L1.name}`:""}）`:kind==="fake"?`${others[0]}フェイク → ${S0}エグゼ`:`デフォルト → ${S0}エグゼキュート`;
    const desc=kind==="rush"?`開始から${S0}へ一気に寄せて、スモーク・フラッシュに合わせて入る速攻。`:kind==="fake"?`2人が${others[0]}で音とスキルを使って守りを動かしてから、${S0}に5人で入る。`:`序盤は${L0.name}${L1!==L0?`・${L1.name}`:""}に散って情報を取り、${E}秒ごろ${S0}にまとめて入る。`;
    return {id:`${id}_${kind}_${S0}`,basis:"スモークのみ出典",src:srcs,basisNote:`スモーク位置（${smokeTxt(S0)}）は攻略記事の「${S0}を攻める時の定番」。人の動き・時間・フラッシュなどの位置は、サイトへの道順から組み立てたもの。${m.note||""}`,
      name,desc,site:S0,exec:E,plant:{t:P,x:site.x,y:site.y},fake:kind==="fake"?{site:others[0],t:16}:undefined,agentU:mapAgentU(m,"atk",S0,E),slots,notes};
  };
  for (const S0 of sites) plans.push(mk(S0,"exec"));
  for (const S0 of sites) plans.push(mk(S0,"rush"));
  plans.push(mk(sites[sites.length-1],"fake"));
  return plans.filter(Boolean);
}
function genDefense(m,id){
  const sites=Object.keys(m.sites), posts={}, srcs=(m.src||[]).map(k=>SRC[k]);
  for (const S0 of sites){ const L=m.lanes[S0].map(l=>laneInfo(m,S0,l)); const site=PT(m.sites[S0]);
    posts[S0+"1"]=L[0].hold; posts[S0+"2"]=L[1]?L[1].hold:off(site,-12,-14); posts[S0+"3"]=off(site,10,-16); }
  if (m.posts) for(const [k,v] of Object.entries(m.posts)) posts[k]=off({x:v[0],y:v[1]},0,0); // マップごとに手で決めた定位置（遮蔽の裏）
  const mid=m.midDef?PT(m.midDef):PT(m.defSpawn); posts.M1={x:Math.round(mid.x),y:Math.round(mid.y)};
  const mkSlots=(layout,key)=>{ // layout: [[role,area,post]]。key＝作戦（std/A/B）。スキルの場所は utilOf（ツールで決めた場所か自動）
    const UD=utilOf(m,"def",key), at=(q,o)=>q?[{...o,x:Math.round(q.x),y:Math.round(q.y)}]:[];
    return layout.map(([role,area,post])=>{ const u=[];
      if (role==="sentinel"&&area!=="M"){ u.push(...at(UD.trap,{t:-20,type:"trap",any:1}),...at(UD.cam,{t:-18,type:"cam",any:1})); } // any＝持っていないキャラは感知トラップで代用
      if (role==="controller") u.push(...at(UD.smoke,{t:m.defSmokeT??2,type:"smoke"}));
      if (role==="initiator"&&area!=="M") u.push(...at(UD.recon,{t:10,type:"recon"}));
      return {role,area,post,u}; }); };
  const LAY=defLayouts(m);
  const plans=[];
  const two=sites.length===2, hasMid=!!m.midDef;
  const std=LAY.std;
  const stdName=two?(hasMid?"標準 2-1-2（A2・中央1・B2）":"標準 2-1-2（A2・B2・ローテ役1）"):"標準 2-1-2（A2・B1・C2）";
  const note="守りのスモーク位置は攻略記事の守りの定番。人数配分と立ち位置は一般的な形から組み立てたもの。";
  plans.push({id:`${id}_d_std`,basis:"スモークのみ出典",src:srcs,basisNote:note,name:stdName,desc:"各サイトの入口を見る基本の配置。中央（またはローテ役）は攻めが寄った方へ動く。",posts,agentU:mapAgentU(m,"def"),slots:mkSlots(std,"std")});
  for (const S0 of sites){
    const others=sites.filter(x=>x!==S0);
    const lay=LAY[S0];
    plans.push({id:`${id}_d_stack_${S0}`,basis:"組み立て",src:srcs,basisNote:"読み（スタック）の形として組み立てたもの。"+note,name:`${S0}厚め（3人で${S0}）`,desc:`${S0}に来ると読んで3人で守り、他は少人数で情報を取る。`,posts,agentU:mapAgentU(m,"def"),slots:mkSlots(lay,S0)});
  }
  return plans;
}

function useMap(id){
  if (!MAPS[id]) id="arcade";
  const m=MAPS[id]; MAPD=m;
  MAP.w=m.w; MAP.h=m.h; MAP.id=id; MAP_IMG=MAP_IMGS[id];
  pathCache.clear(); buildWalk(); setLinks(m.custom&&!m.links&&!m.doors?null:m);
  if (m.custom){
    ATK_ZONE=HAVEN.ATK_ZONE; ATK_ZONES=null; SITE_POS=HAVEN.SITE_POS; RETAKE_STAGE=HAVEN.RETAKE_STAGE; RETAKE_INTO=HAVEN.RETAKE_INTO; RETAKE_SMOKE=HAVEN.RETAKE_SMOKE;
    DEF_POST=HAVEN.DEF_POST; ATTACK_PLANS=HAVEN.ATTACK_PLANS; DEF_PLANS=HAVEN.DEF_PLANS; CALLOUTS=HAVEN_CALLOUTS; SPAWN_ATK=HAVEN.SP; SPAWN_DEF=HAVEN.DSP;
    SCEN_ATK=HAVEN_SCEN; return;
  }
  ATK_ZONE=m.atkZone; ATK_ZONES=m.atkZones||null; CALLOUTS=m.callouts;
  SPAWN_ATK=spread(m.atkSpawn,[[-56,-8],[-28,10],[0,-8],[28,10],[56,-8]]);
  SPAWN_DEF=spread(m.defSpawn,[[-28,0],[0,12],[28,0],[56,12],[84,0]]);
  SITE_POS={}; RETAKE_STAGE={}; RETAKE_INTO={}; RETAKE_SMOKE={};
  const dsp=PT(m.defSpawn), sites=Object.keys(m.sites);
  for (const S0 of sites){
    const s=PT(m.sites[S0]); SITE_POS[S0]={x:Math.round(s.x),y:Math.round(s.y)};
    const st=[]; for (const from of [dsp,...sites.filter(x=>x!==S0).map(x=>PT(m.sites[x]))]){ const poly=pathBetween(from,s), L=polyLen(poly); const q=pointAtDist(poly,Math.max(0,L-95)); st.push({x:Math.round(q.x),y:Math.round(q.y)}); }
    RETAKE_STAGE[S0]=st;
    RETAKE_INTO[S0]=[[0,0],[-18,-12],[18,12],[-12,18],[12,-18]].map(([dx,dy])=>off(s,dx,dy));
    RETAKE_SMOKE[S0]=(RETAKE_SPOT[id]&&RETAKE_SPOT[id][S0]||[]).map(([x,y])=>({x,y})); // リテイクのスモーク：攻めが入ってきた入口（メインなど）。自動で選ぶとサイトの中や守りの道に出たので、地図で確かめた表を使う
  }
  if (!m._plans){ syncSmokes(m);
    const gA=genAttack(m,id), gD=genDefense(m,id);
    const A=m.atkPlans?m.atkPlans.map(sp=>planFromSpec(m,id,sp)):[], D=m.defPlans?m.defPlans.map(sp=>defFromSpec(m,id,sp)):[];
    // 作り込んだプランを先に。自動のプランは「組み立て」として後ろに残す
    const keepA=gA.filter(p=>/_exec_/.test(p.id)).map(p=>({...p,name:p.name+"（自動）"}));
    m._plans={atk:A.length?[...A,...keepA]:gA,def:[...D,...gD.map(p=>D.length?{...p,name:p.name+"（自動）"}:p)]};
    if (D.length){ const ps=D[0].posts; for(const p of m._plans.def) if(p!==D[0]) Object.assign(p.posts,ps); }
  }
  ATTACK_PLANS=m._plans.atk; DEF_PLANS=m._plans.def; DEF_POST=Object.assign({},...DEF_PLANS.map(p=>p.posts));
  SCEN_ATK={}; for (const S0 of sites){ const own=ATTACK_PLANS.find(p=>p.site===S0&&!/_(exec|rush|fake)_/.test(p.id)); SCEN_ATK[S0]=own?own.id:`${id}_exec_${S0}`; }
}

// ===== マップごとに作り込んだプラン（spec）からラウンドの動きを組み立てる =====
// spec: {id,name,desc,site,src,basisNote,rush,exec,collapse,go:{du,ini,con,fx,se},dflt:{...},smokes,fake:{site,t},mid:{t,smoke:[x,y],flash:[x,y]},notes:[[t,text]]}
// 位置名: "L0","L1"(攻めるサイトの通り道), "O0","O1"(反対サイト), "mid", または [x,y]
// マップの定型スキル（m.agentU）を作戦に付ける。site が攻めるサイトと同じなら突入の2秒前に出す
function mapAgentU(m,side,S0,E){ const A=m.agentU&&m.agentU[side]; if(!A) return undefined; const o={};
  for(const ag in A) o[ag]=A[ag].map(u=>{ const v={...u}; if(side==="atk"&&u.site){ if(u.site===S0||u.site==="*") v.t=Math.max(1,E-2); delete v.site; } return v; }); return o; }
function planFromSpec(m,id,sp){
  const S0=sp.site, sites=Object.keys(m.sites), others=sites.filter(x=>x!==S0), spawn=PT(m.atkSpawn), site=PT(m.sites[S0]);
  const L=m.lanes[S0].map(l=>laneInfo(m,S0,l)), Ol=m.lanes[sp.fake?sp.fake.site:others[0]].map(l=>laneInfo(m,sp.fake?sp.fake.site:others[0],l));
  const midP=m.mid?PT(m.mid):null;
  const st0=s=>(m.wide&&zoneEdge(spawn,s))||spawn; // 準備中にバリアの手前まで出ているマップは、そこからの時間で数える
  const R_={L0:L[0],L1:L[1]||L[0],L2:L[2]||L[1]||L[0],O0:Ol[0],O1:Ol[1]||Ol[0]};
  if (sp.xl) for(const k in sp.xl) R_[k]=laneInfo(m,S0,sp.xl[k]); // この作戦だけの入口（例：サンセットのAリンク）
  const res=(n,kind)=>{ if(Array.isArray(n)){const q=snapWalk(n[0],n[1]); return {x:Math.round(q.x),y:Math.round(q.y)};}
    if(n==="mid"||n==="lurk:mid") return midP?{x:Math.round(midP.x),y:Math.round(midP.y)}:R_.L1.via;
    const l=R_[n.replace(/^lurk:/,"")]||R_.L0; return l[kind]||l.via; };
  const roles=[["du","duelist"],["ini","initiator"],["con","controller"],["fx","flex"],["se","sentinel"]];
  const go=Object.assign({du:"L0",ini:"L0",con:"L0",fx:"L1",se:"L1"},sp.go||{});
  const dflt=Object.assign({du:"L0",ini:midP?"mid":"L1",con:"L0",fx:"L1",se:"O0"},sp.dflt||{});
  const slots={}; roles.forEach(([k,role])=>slots[k]={role,k:[],u:[]});
  const laneOrder={}; let E;
  const stOf=k=>{ const g=go[k]; if(g.startsWith("lurk:")) return null; const base=res(g,"stage"); const n=(laneOrder[g]=(laneOrder[g]||0)+1)-1; return off(base,[0,8,-10,12,-6][n],[0,8,12,-8,14][n]); };
  const stage={}; for(const [k] of roles) stage[k]=stOf(k);
  if (sp.rush){
    let arr=0; for(const [k] of roles){ const s=stage[k]||res(go[k],"via"); slots[k].k.push([0,s.x,s.y]); if(stage[k]) arr=Math.max(arr,tt(st0(s),s)); }
    E=Math.max(sp.exec||8,Math.ceil(arr+1.5));
  } else {
    const C={}; let last=0;
    for(const [k] of roles){ const d=res(dflt[k],"via"); const dd=off(d,k==="con"?-12:k==="ini"&&dflt.ini===dflt.du?10:0,k==="con"?14:0); slots[k].k.push([0,dd.x,dd.y]); slots[k]._d=dd;
      if(stage[k]){ C[k]=Math.max(sp.collapse||22,Math.ceil(tt(st0(dd),dd)+4)); let from=dd;
        // via＝回る時に通る場所（例：アビスの下の通路）。そこへ着いてから入口へ向かう
        if(sp.via&&sp.via.p[k]){ const w=res(sp.via.p[k]); slots[k].k.push([sp.via.t,w.x,w.y]); C[k]=Math.max(C[k],Math.ceil(sp.via.t+tt(dd,w)+0.5)); from=w; }
        last=Math.max(last,C[k]+tt(from,stage[k])); } }
    E=Math.max(sp.exec||34,Math.ceil(last+2));
    for(const [k] of roles) if(stage[k]&&(Math.abs(stage[k].x-slots[k]._d.x)+Math.abs(stage[k].y-slots[k]._d.y)>6)) slots[k].k.push([C[k],stage[k].x,stage[k].y]);
    if (sp.mid&&midP){ const mt=sp.mid.t||8; if(sp.mid.smoke) slots.con.u.push({t:mt,type:"smoke",x:sp.mid.smoke[0],y:sp.mid.smoke[1]}); if(sp.mid.flash) slots.ini.u.push({t:mt+0.5,type:"flash",x:sp.mid.flash[0],y:sp.mid.flash[1]}); }
    const sd=slots.se._d; slots.se.u.push({t:Math.ceil(tt(st0(sd),sd))+1,type:"trap",x:sd.x,y:sd.y});
  }
  if (sp.fake){ const O=R_.O0, ft=sp.fake.t||16; slots.ini.u.push({t:ft,type:"recon",x:O.site.x,y:O.site.y}); slots.fx.u.push({t:ft+1,type:"molly",x:O.entry.x,y:O.entry.y});
    if (sp.fake.smoke) slots.con.u.push({t:ft+0.5,type:"smoke",x:sp.fake.smoke[0],y:sp.fake.smoke[1]}); // 見せるスモーク（動画 R6）
    if (sp.fake.wall) slots.du.u.push({t:ft+3,type:"wall",x:O.stage.x,y:O.stage.y}); } // 入口に壁だけ見せる（動画 R16）
  // エグゼ
  const smk=(sp.smokes||m.smokes[S0]).slice(0,3);
  smk.forEach((s,i)=>slots.con.u.push({t:E-2+i*0.5,type:"smoke",x:s[0],y:s[1]}));
  const ent=k=>res(go[k],"entry");
  slots.ini.u.push(sp.drone?{t:E-5,type:"drone",x:site.x,y:site.y}:{t:E-3,type:"recon",x:site.x,y:site.y}); slots.ini.u.push({t:E,type:"flash",x:ent("du").x,y:ent("du").y});
  slots.fx.u.push({t:E-0.5,type:"stun",x:site.x,y:site.y});
  // 速攻：入口でデュエリストが壁を出してから入る（動画 スプリット R5・R11・R18・R23 のネオン）。スモークの無い側の視線を切る。壁を持たないキャラは何もしない
  if (sp.rush||sp.duWall){ const a=stage.du||ent("du"), dx=site.x-a.x, dy=site.y-a.y, Ld=Math.hypot(dx,dy)||1, nx=-dy/Ld, ny=dx/Ld;
    const c=smk.reduce((o,q)=>({x:o.x+q[0]/smk.length,y:o.y+q[1]/smk.length}),{x:0,y:0}), sg=smk.length&&((c.x-a.x)*nx+(c.y-a.y)*ny)>0?-1:1;
    slots.du.u.push({t:E-0.25,type:"wall",x:Math.round(site.x+dx/Ld*36),y:Math.round(site.y+dy/Ld*36),ofs:[Math.round(nx*sg*11),Math.round(ny*sg*11)]}); }
  const into={du:[0,E,6,-6],fx:[0,E+0.5,10,10],ini:[1.5,E+4,-10,8],con:[3,E+6,-4,14],se:[4,E+7,14,-10]};
  for (const [k] of roles){ const g=go[k];
    if (g==="lurk:mid") continue; // 中央の下に残って、守りの寄りと裏を見張る（動画 スプリット R14〜R16）
    if (g.startsWith("lurk:")){ const lane=R_[g.slice(5)]; slots[k].k.push([E+2,lane.stage.x,lane.stage.y]); continue; }
    const [d0,,dx,dy]=into[k], e=ent(k); slots[k].k.push([E+d0,e.x,e.y]); if(k==="du"||k==="fx"||k==="ini"){ const q=off(site,dx,dy); slots[k].k.push([E+d0+2.5,q.x,q.y]); } }
  // 作戦ごとの追加（情報を取るスキルや、途中の動き）
  if (sp.u) for(const k in sp.u) for(const u of sp.u[k]) slots[k].u.push({...u});
  if (sp.keys) for(const k in sp.keys) for(const q of sp.keys[k]){ const w=snapWalk(q[1],q[2]); slots[k].k.push([q[0],Math.round(w.x),Math.round(w.y)]); }
  const P=Math.round(E+3+tt(ent("du"),site)+3);
  // 設置後：通り道の内側に散る
  const hold=n=>R_[n]?R_[n].hold:L[0].hold;
  const pp={du:off(site,-14,-12),ini:hold("L0"),fx:hold("L1"),con:L[0].stage,se:go.se==="lurk:mid"?res("mid"):go.se.startsWith("lurk:")?R_.L1.stage:hold(go.se==="L0"?"L0":"L1")};
  for (const [k] of roles){ const lastK=slots[k].k[slots[k].k.length-1]; const t=Math.max(P+2+(k==="con"?1:0),(lastK?lastK[0]:0)+1); slots[k].k.push([t,pp[k].x,pp[k].y]); }
  slots.ini.u.push({t:P+22,type:"molly",x:site.x,y:site.y});
  const smokeTxt=smk.map(s=>s[2]).join("・");
  const notes=[...(sp.notes||[])];
  notes.push([E-2,`スモーク：${smokeTxt}`],[E,"フラッシュに合わせて同時に入る"],[P,"設置。入ってきた通り道の内側に散って守る"]);
  for (const [k] of roles) slots[k].k.sort((a,b)=>a[0]-b[0]);
  return {id:`${id}_${sp.id}`,basis:sp.basis||"出典あり",src:sp.src.map(s=>typeof s==="string"?SRC[s]:s),basisNote:sp.basisNote+"（時間とフラッシュ等の細かい位置は組み立て）",
    name:sp.name,desc:sp.desc,site:S0,exec:E,plant:{t:P,x:site.x,y:site.y},react:sp.react,fake:sp.fake?{site:sp.fake.site,t:sp.fake.t||16}:undefined,agentU:mapAgentU(m,"atk",S0,sp.react?sp.react.t1+2:E),
    slots:roles.map(([k])=>({role:slots[k].role,k:slots[k].k,u:slots[k].u,...(go[k].startsWith("lurk:")?{lurk:go[k].slice(5)}:{})})),notes:notes.sort((a,b)=>a[0]-b[0])};
}
// 守りのspec: {id,name,desc,src,basisNote,layout:[[role,area,postName,{u:[...],early:[[t,x,y]]}]]}。postName は m.defPosts のキー
function defFromSpec(m,id,sp){
  const posts={}; for(const [k,v] of Object.entries(m.defPosts)){ const q=snapWalk(v[0],v[1]); posts[k]={x:Math.round(q.x),y:Math.round(q.y)}; }
  return {id:`${id}_${sp.id}`,basis:sp.basis||"出典あり",src:sp.src.map(s=>typeof s==="string"?SRC[s]:s),basisNote:sp.basisNote,name:sp.name,desc:sp.desc,posts,agentU:mapAgentU(m,"def"),
    slots:sp.layout.map(([role,area,post,o])=>({role,area,post,early:(o&&o.early)||undefined,u:((o&&o.u)||[]).map(u=>({...u}))}))};
}
