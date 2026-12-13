// ===== 守り視点：地図を180度回す（ディフェンス側スポーンが手前）=====
// 選手の顔・スキル名などの文字も、回した地図の上で正しい向きに描く。
const flipView=()=>S.mode==="macro"?S.mSide==="def":S.view==="def";
// 回した画像は地名だけ元の向きに直して作ってある（MAPF_SRC）。回した座標系の中で逆向きに描くので、画面上は正しい向き。
const MAPF_SRC={};
const MAPF_IMGS={};
for (const k in MAPF_SRC){ const im=new Image(); MAPF_IMGS[k]=im; im.onload=()=>{ try{ if(typeof draw==="function"&&S.rounds&&S.rounds.length) draw(); }catch(e){} }; im.src=MAPF_SRC[k]; }
function drawMapImage(g,flip,id=MAP.id){
  const P=CanvasRenderingContext2D.prototype;
  const fi=flip&&MAPF_IMGS[id];
  if (fi&&fi.complete&&fi.naturalWidth){ g.save(); g.translate(MAP.w,MAP.h); g.rotate(Math.PI); P.drawImage.call(g,fi,0,0,MAP.w,MAP.h); g.restore(); return; }
  const img=MAP_IMGS[id]||MAP_IMG; if (!img||!img.complete) return;
  P.drawImage.call(g,img,0,0,MAP.w,MAP.h);
}
// 回した画面の上で、文字と画像（顔など）だけを元の向きに戻して描く
function uprightCtx(g){
  const P=CanvasRenderingContext2D.prototype;
  const txt=name=>function(s,x,y,mw){ if(!this._fl) return P[name].call(this,s,x,y,mw);
    this.save(); this.translate(x,y); this.rotate(Math.PI);
    const b=this.textBaseline, al=this.textAlign;
    this.textBaseline=b==="top"?"bottom":b==="bottom"?"top":b==="hanging"?"alphabetic":b==="alphabetic"?"hanging":b;
    this.textAlign=al==="left"||al==="start"?"right":al==="right"||al==="end"?"left":al;
    P[name].call(this,s,0,0,mw); this.restore(); };
  g.fillText=txt("fillText"); g.strokeText=txt("strokeText");
  g.drawImage=function(...a){ if(!this._fl||(a.length!==5&&a.length!==9)) return P.drawImage.apply(this,a);
    const [dx,dy,dw,dh]=a.length===9?a.slice(5):a.slice(1), cx=dx+dw/2, cy=dy+dh/2;
    this.save(); this.translate(cx,cy); this.rotate(Math.PI); this.translate(-cx,-cy); P.drawImage.apply(this,a); this.restore(); };
}
const flipPt=p=>({x:MAP.w-p.x,y:MAP.h-p.y});
