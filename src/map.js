const MOBQ="(max-width:760px),(orientation:landscape) and (max-height:520px)";
// ===== マップ（アップロードされたミニマップ画像をそのまま使用。座標は画像のピクセル） =====
const MAP={w:700,h:560,id:"arcade"};
let MAP_IMG=new Image(); const SHEET=new Image();
const SHEET_URL="__SHEET__";
const CELL=2; let GW=Math.ceil(MAP.w/CELL), GH=Math.ceil(MAP.h/CELL);
let walk=new Uint8Array(GW*GH), seeMask=new Uint8Array(GW*GH);
const WALK_CACHE={};
function buildWalk(){
  GW=Math.ceil(MAP.w/CELL); GH=Math.ceil(MAP.h/CELL);
  if (WALK_CACHE[MAP.id]){ walk=WALK_CACHE[MAP.id].walk; seeMask=WALK_CACHE[MAP.id].see; return; }
  walk=new Uint8Array(GW*GH); seeMask=new Uint8Array(GW*GH);
  const c=document.createElement("canvas"); c.width=MAP.w; c.height=MAP.h;
  const x=c.getContext("2d"); x.drawImage(MAP_IMG,0,0);
  const d=x.getImageData(0,0,MAP.w,MAP.h).data;
  for(let gy=0;gy<GH;gy++) for(let gx=0;gx<GW;gx++){
    let ok=1;
    for(let yy=0;yy<CELL&&ok;yy++) for(let xx=0;xx<CELL;xx++){
      const px=Math.min(MAP.w-1,gx*CELL+xx), py=Math.min(MAP.h-1,gy*CELL+yy), i=(py*MAP.w+px)*4;
      if(Math.max(d[i],d[i+1],d[i+2])<=45){ok=0;break;}
    }
    walk[gy*GW+gx]=ok;
  }
  // 箱・柱などの遮蔽物は、通れず見通せない
  // 細い壁（地図では細い線で描かれていて、黒い面として読み取れない壁）と、最初は閉まっている扉も同じ扱い
  const ob=((typeof OBST!=="undefined"&&OBST[MAP.id])||[]).concat((typeof THINWALL!=="undefined"&&THINWALL[MAP.id])||[]);
  for(const [x0,y0,x1,y1] of ob){
    for(let gy=Math.max(0,Math.floor(y0/CELL));gy<=Math.min(GH-1,Math.floor(y1/CELL));gy++)
      for(let gx=Math.max(0,Math.floor(x0/CELL));gx<=Math.min(GW-1,Math.floor(x1/CELL));gx++) walk[gy*GW+gx]=0;
  }
  seeMask.set(walk);
  // 窓：歩いては通れないが、見通せる（下の箱や窓枠の分も見通せる扱いにする）
  for(const [x0,y0,x1,y1] of ((typeof WINDOWS!=="undefined"&&WINDOWS[MAP.id])||[])){
    for(let gy=Math.max(0,Math.floor(y0/CELL));gy<=Math.min(GH-1,Math.floor(y1/CELL));gy++)
      for(let gx=Math.max(0,Math.floor(x0/CELL));gx<=Math.min(GW-1,Math.floor(x1/CELL));gx++){ walk[gy*GW+gx]=0; seeMask[gy*GW+gx]=1; }
  }
  // 壁から少し離れて歩くよう、壁際を2マス削る
  for(let pass=0;pass<2;pass++){
    const src=walk.slice();
    for(let gy=0;gy<GH;gy++) for(let gx=0;gx<GW;gx++){
      if(!src[gy*GW+gx]) continue;
      if(gx===0||gy===0||gx===GW-1||gy===GH-1||!src[gy*GW+gx-1]||!src[gy*GW+gx+1]||!src[(gy-1)*GW+gx]||!src[(gy+1)*GW+gx]) walk[gy*GW+gx]=0;
    }
  }
  // 壁の上に乗った文字などの小さな「島」を除き、一番大きな通路のつながりだけを残す
  const comp=new Int32Array(GW*GH).fill(-1); let bestId=-1,bestN=0,id=0;
  for(let s0=0;s0<GW*GH;s0++){
    if(!walk[s0]||comp[s0]>=0) continue;
    const q=[s0]; comp[s0]=id;
    for(let k=0;k<q.length;k++){
      const c0=q[k], cx=c0%GW, cy=(c0/GW)|0;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=cx+dx, ny=cy+dy; if(nx<0||ny<0||nx>=GW||ny>=GH) continue;
        const n=ny*GW+nx; if(walk[n]&&comp[n]<0){comp[n]=id;q.push(n);}
      }
    }
    if(q.length>bestN){bestN=q.length;bestId=id;} id++;
  }
  for(let i=0;i<GW*GH;i++) walk[i]=comp[i]===bestId?1:0;
  // 最初は閉まっている扉：通れず見通せない。つながりを調べた後に置く（扉にはさまれた通路が「島」として消えないように）。通り抜けは扉のリンクで行う
  for(const dr of ((typeof MAPS!=="undefined"&&MAPS[MAP.id]&&MAPS[MAP.id].doors)||[])){
    const [x0,y0,x1,y1]=dr.w, gx0=Math.floor(x0/CELL), gy0=Math.floor(y0/CELL), gx1=Math.floor(x1/CELL), gy1=Math.floor(y1/CELL);
    for(let gy=Math.max(0,gy0-2);gy<=Math.min(GH-1,gy1+2);gy++) for(let gx=Math.max(0,gx0-2);gx<=Math.min(GW-1,gx1+2);gx++){
      walk[gy*GW+gx]=0;
      if(gy>=gy0&&gy<=gy1&&gx>=gx0&&gx<=gx1) seeMask[gy*GW+gx]=0;
    }
  }
  WALK_CACHE[MAP.id]={walk,see:seeMask};
}
const isWalk=(x,y)=>{const gx=Math.floor(x/CELL),gy=Math.floor(y/CELL);return gx>=0&&gy>=0&&gx<GW&&gy<GH&&walk[gy*GW+gx]===1;};
function snapWalk(x,y){
  if (isWalk(x,y)) return {x,y};
  // まず近くを探し、なければ全体から探す
  const gx0=Math.floor(x/CELL), gy0=Math.floor(y/CELL);
  for (let rr=1; rr<=12; rr++){ let best=null,bd=1e9;
    for (let gy=gy0-rr; gy<=gy0+rr; gy++) for (let gx=gx0-rr; gx<=gx0+rr; gx++){
      if (Math.max(Math.abs(gx-gx0),Math.abs(gy-gy0))!==rr||gx<0||gy<0||gx>=GW||gy>=GH||!walk[gy*GW+gx]) continue;
      const cx=gx*CELL+CELL/2, cy=gy*CELL+CELL/2, d=(cx-x)**2+(cy-y)**2; if(d<bd){bd=d;best={x:cx,y:cy};} }
    if (best) return best; }
  let best={x,y},bd=1e9;
  for (let gy=0; gy<GH; gy++) for (let gx=0; gx<GW; gx++) if (walk[gy*GW+gx]){
    const cx=gx*CELL+CELL/2, cy=gy*CELL+CELL/2, d=(cx-x)**2+(cy-y)**2;
    if (d<bd){bd=d;best={x:cx,y:cy};}
  }
  return best;
}
function los(a,b){
  const d=Math.hypot(b.x-a.x,b.y-a.y), n=Math.ceil(d/0.75);
  for (let i=1;i<n;i++){const t=i/n; if(!isWalk(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)) return false;}
  return true;
}
// ===== マップの移動装置（バインドのテレポーター、フラクチャーのジップライン、ロータスなどの扉）=====
// 一方通行のつながり。k:"tp"=入ると出口へ一瞬で移る（音が全員に聞こえる）、k:"zip"=まっすぐ走る速さで運ばれる（途中は見えない・撃てない）
// k:"door"=最初は閉まっている扉（壁と同じで通れず見通せない）。扉の前で開くのを待ってから通り抜ける。両側から使える（2本の一方通行として登録）
const DOOR_PASS=18; // 扉を通り抜ける区間の長さ（px相当。約0.6秒）
let LINKS=[], ROUTES=[];
function setLinks(m){
  ROUTES=(m&&m.routes||[]).map(r=>({from:r.from,to:r.to,v:snapWalk(r.via[0],r.via[1])}));
  const cellC=q=>{ const s=snapWalk(q[0],q[1]), gx=Math.floor(s.x/CELL), gy=Math.floor(s.y/CELL); return {ci:gy*GW+gx,x:gx*CELL+CELL/2,y:gy*CELL+CELL/2}; };
  const dl=[]; for (const d of (m&&m.doors||[])){ const c=Math.round((d.wait||4)*30)+DOOR_PASS; dl.push({k:"door",n:d.n,a:d.a,b:d.b,c,w:d.w,dk:d.k,ws:d.wait||4},{k:"door",n:d.n,a:d.b,b:d.a,c,w:d.w,dk:d.k,ws:d.wait||4}); }
  LINKS=(m&&m.links||[]).concat(dl).map((l,i)=>{ const A=cellC(l.a), Bq=cellC(l.b);
    return {i,k:l.k,n:l.n,a:{x:A.x,y:A.y},b:{x:Bq.x,y:Bq.y},ca:A.ci,cb:Bq.ci,w:l.w,dk:l.dk,ws:l.ws,c:l.k==="tp"?(l.c||18):l.k==="door"?l.c:Math.hypot(Bq.x-A.x,Bq.y-A.y)}; });
}
const segLen=(p,q)=>q.lk?q.lk.c:Math.hypot(q.x-p.x,q.y-p.y);
function astar(a,b){
  if (los(a,b)) return [a,b];
  const cellOf=p=>{const q=snapWalk(p.x,p.y);return Math.floor(q.y/CELL)*GW+Math.floor(q.x/CELL);};
  const s=cellOf(a), g=cellOf(b);
  // 作業用の配列は使い回す（世代番号で初期化を省く）
  const N=GW*GH; if(!astar.buf||astar.buf.n!==N) astar.buf={n:N,gs:new Float64Array(N),from:new Int32Array(N),stamp:new Int32Array(N),cl:new Int32Array(N),gen:0};
  const BF=astar.buf; BF.gen++; const gen=BF.gen;
  const G=i=>BF.stamp[i]===gen?BF.gs[i]:Infinity, F=i=>BF.stamp[i]===gen?BF.from[i]:-1, setG=(i,v,f)=>{BF.stamp[i]=gen;BF.gs[i]=v;BF.from[i]=f;};
  const gx=g%GW, gy=(g/GW)|0, oct=(i,j)=>{const dx=Math.abs(i%GW-j%GW),dy=Math.abs(((i/GW)|0)-((j/GW)|0));return Math.max(dx,dy)+0.414*Math.min(dx,dy);};
  const LK=LINKS, lkH=LK.map(l=>l.c/CELL+oct(l.cb,g));
  const h=LK.length?(i=>{let v=oct(i,g);for(let k=0;k<LK.length;k++){const w=oct(i,LK[k].ca)+lkH[k];if(w<v)v=w;}return v;}):(i=>oct(i,g));
  const heap=[]; const push=(i,f)=>{heap.push([f,i]);let k=heap.length-1;while(k>0){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p;}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){const l=2*k+1,r=l+1;let m=k;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m;}}return top;};
  setG(s,0,-1); push(s,h(s));
  const dirs=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
  while(heap.length){
    const [,c]=pop(); if(BF.cl[c]===gen) continue; BF.cl[c]=gen; if(c===g) break;
    const cx=c%GW, cy=(c/GW)|0;
    for (const l of LK) if (l.ca===c&&BF.cl[l.cb]!==gen){ const ng=G(c)+l.c/CELL; if(ng<G(l.cb)){setG(l.cb,ng,c);push(l.cb,ng+h(l.cb));} }
    for (const [dx,dy,w] of dirs){
      const nx=cx+dx, ny=cy+dy; if(nx<0||ny<0||nx>=GW||ny>=GH) continue;
      const n=ny*GW+nx; if(!walk[n]||BF.cl[n]===gen) continue;
      if (dx&&dy&&(!walk[cy*GW+nx]||!walk[ny*GW+cx])) continue;
      const ng=G(c)+w; if(ng<G(n)){setG(n,ng,c);push(n,ng+h(n));}
    }
  }
  if (F(g)===-1 && g!==s) return [a,b];
  const cells=[]; for(let c=g;c!==-1;c=F(c)){ const q={x:(c%GW)*CELL+CELL/2,y:((c/GW)|0)*CELL+CELL/2}, pc=F(c);
    if (pc>=0&&LK.length){ const l=LK.find(l=>l.ca===pc&&l.cb===c); if(l) q.lk=l; } cells.push(q); }
  cells.reverse(); cells.unshift(a); cells.push(b);
  // 移動装置の前後で分けて、それぞれ直線でつなげる所を省く
  const out=[cells[0]]; let i=0;
  while(i<cells.length-1){ let lim=cells.length-1; for(let k=i+1;k<cells.length;k++) if(cells[k].lk){ lim=k; break; }
    if (lim===i+1&&cells[lim].lk){ out.push(cells[lim]); i=lim; continue; }
    const end=cells[lim].lk?lim-1:lim; let j=end; while(j>i+1 && !los(cells[i],cells[j])) j--; out.push(cells[j]); i=j; }
  return out;
}
const pathCache=new Map();
function pathBetween(a,b){
  if (!S.opt.snap) return [a,b];
  // 箱や壁の中の点は、一番近い通れる所へ寄せる
  if (!canSeeXY(a.x,a.y)) a=snapWalk(a.x,a.y); if (!canSeeXY(b.x,b.y)) b=snapWalk(b.x,b.y);
  // 道順は丸めた座標だけで決めて覚えておく（最初に聞いた人の端数が残ると、同じ条件でも結果が変わってしまう）。返す時に両端だけ本当の座標に戻すので、位置が1px未満ずれることもない
  let ra={x:Math.round(a.x),y:Math.round(a.y)}, rb={x:Math.round(b.x),y:Math.round(b.y)}; if (!canSeeXY(ra.x,ra.y)) ra=a; if (!canSeeXY(rb.x,rb.y)) rb=b;
  const k=`${ra.x},${ra.y}|${rb.x},${rb.y}`;
  if (!pathCache.has(k)){ if(pathCache.size>20000) pathCache.clear();
    // 決まった道順（例：フラクチャーの攻めスポーンから上側へはジップラインでブリッジに渡る。サイトを通り抜けない）
    const inR=(q,R)=>q.x>=R[0]&&q.y>=R[1]&&q.x<=R[2]&&q.y<=R[3], rt=ROUTES.find(r=>inR(ra,r.from)&&inR(rb,r.to));
    pathCache.set(k, rt?astar(ra,rt.v).concat(astar(rt.v,rb).slice(1)):astar(ra,rb)); }
  const P=pathCache.get(k);
  if ((ra===a||(ra.x===a.x&&ra.y===a.y))&&(rb===b||(rb.x===b.x&&rb.y===b.y))||P.length<2) return P;
  const out=P.slice(); out[0]={...P[0],x:a.x,y:a.y}; out[out.length-1]={...P[P.length-1],x:b.x,y:b.y}; return out;
}
const polyLen=poly=>{let L=0;for(let i=1;i<poly.length;i++)L+=segLen(poly[i-1],poly[i]);return L;};
function pointAtDist(poly,dist){
  for(let i=1;i<poly.length;i++){
    const lk=poly[i].lk, d=segLen(poly[i-1],poly[i]);
    if(dist<=d){const t=d?dist/d:0;
      if (lk){ if(t>=1) return {x:poly[i].x,y:poly[i].y}; if(lk.k==="tp") return {x:poly[i-1].x,y:poly[i-1].y,hide:1,lk};
        if (lk.k==="door"){ const w=d-DOOR_PASS; if(dist<w) return {x:poly[i-1].x,y:poly[i-1].y,lk,wait:1}; /* 扉の前で開くのを待つ（見える・撃たれる） */ const u=(dist-w)/DOOR_PASS; return {x:poly[i-1].x+(poly[i].x-poly[i-1].x)*u,y:poly[i-1].y+(poly[i].y-poly[i-1].y)*u,hide:1,lk}; } return {x:poly[i-1].x+(poly[i].x-poly[i-1].x)*t,y:poly[i-1].y+(poly[i].y-poly[i-1].y)*t,hide:1,lk}; }
      return {x:poly[i-1].x+(poly[i].x-poly[i-1].x)*t,y:poly[i-1].y+(poly[i].y-poly[i-1].y)*t};}
    dist-=d;
  }
  return poly[poly.length-1];
}
function truncPoly(poly,dist){
  const out=[poly[0]];
  for(let i=1;i<poly.length;i++){
    const d=segLen(poly[i-1],poly[i]);
    if(dist<=d){const q=pointAtDist([poly[i-1],poly[i]],dist); if(poly[i].lk&&poly[i].lk.k==="zip") q.lk=poly[i].lk; out.push(q);return out;}
    out.push(poly[i]); dist-=d;
  }
  return out;
}


// 視線（壁で遮られるか）。見通し判定は削る前のマスクで行う
const canSeeXY=(x,y)=>{const gx=Math.floor(x/CELL),gy=Math.floor(y/CELL);return gx>=0&&gy>=0&&gx<GW&&gy<GH&&seeMask[gy*GW+gx]===1;};
function wallLos(a,b){
  const d=Math.hypot(b.x-a.x,b.y-a.y), n=Math.ceil(d/1.5);
  for (let i=1;i<n;i++){const t=i/n; if(!canSeeXY(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)) return false;}
  return true;
}
function segCircle(a,b,c,r){const dx=b.x-a.x,dy=b.y-a.y,L=dx*dx+dy*dy||1;let k=((c.x-a.x)*dx+(c.y-a.y)*dy)/L;k=Math.max(0,Math.min(1,k));return Math.hypot(a.x+dx*k-c.x,a.y+dy*k-c.y)<r;}
function segSeg(p1,p2,p3,p4){const d=(p2.x-p1.x)*(p4.y-p3.y)-(p2.y-p1.y)*(p4.x-p3.x); if(!d) return false; const u=((p3.x-p1.x)*(p4.y-p3.y)-(p3.y-p1.y)*(p4.x-p3.x))/d, v=((p3.x-p1.x)*(p2.y-p1.y)-(p3.y-p1.y)*(p2.x-p1.x))/d; return u>=0&&u<=1&&v>=0&&v<=1;}
function distSeg(q,u){const dx=u.x2-u.x,dy=u.y2-u.y,L=dx*dx+dy*dy||1;let k=((q.x-u.x)*dx+(q.y-u.y)*dy)/L;k=Math.max(0,Math.min(1,k));return Math.hypot(q.x-(u.x+dx*k),q.y-(u.y+dy*k));}
