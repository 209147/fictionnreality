import {coverGeometry} from "./format.js";
const pct=(v,fallback=50)=>Number.isFinite(+v)&&v!==null&&v!==undefined?Math.min(100,Math.max(0,+v)):fallback;
const zoom=(v)=>Number.isFinite(+v)?Math.min(300,Math.max(100,+v)):100;
export function panFrame(frame,dimensions,dx,dy){
 const {width,height,naturalWidth,naturalHeight}=dimensions;
 const z=zoom(frame.frameZoom??100),{overX,overY}=coverGeometry(width,height,naturalWidth,naturalHeight,z);
 return {frameX:overX>.01?pct(pct(frame.frameX)-dx*100/overX):pct(frame.frameX),frameY:overY>.01?pct(pct(frame.frameY)-dy*100/overY):pct(frame.frameY),frameZoom:z};
}
export function zoomFrame(frame,dimensions,newZoom,from,to=from){
 const {width,height,naturalWidth,naturalHeight}=dimensions;
 const oldZoom=zoom(frame.frameZoom??100),z=zoom(newZoom);
 const old=coverGeometry(width,height,naturalWidth,naturalHeight,oldZoom),next=coverGeometry(width,height,naturalWidth,naturalHeight,z);
 const axis=(oldOver,newOver,span,pos,start,end)=>newOver>.01?
  pct(((start+pct(pos)*oldOver/100)/(span+oldOver)*(span+newOver)-end)*100/newOver):pct(pos);
 return {frameX:axis(old.overX,next.overX,width,frame.frameX,from.x,to.x),frameY:axis(old.overY,next.overY,height,frame.frameY,from.y,to.y),frameZoom:z};
}
export function mountPhotoFrame(preview,photo,controls,onChange,{zoomButtons=false}={}){
 const img=preview.querySelector("img");if(!img)return;
 img.draggable=false;preview.classList.add("photo-frame-edit");preview.tabIndex=0;
 preview.setAttribute("role","group");preview.setAttribute("aria-label","拖曳取景，滾輪或雙指縮放；也可使用方向鍵與加減鍵");
 const doc=preview.ownerDocument,reset=doc.createElement("button");
 reset.type="button";reset.className="subtle photo-reset";reset.textContent="↻";reset.setAttribute("aria-label","重設取景");
 function dimensions(){return {width:preview.clientWidth,height:preview.clientHeight,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight};}
 function usable(d){return d.width>0&&d.height>0&&d.naturalWidth>0&&d.naturalHeight>0;}
 function current(){return {frameX:pct(photo.frameX),frameY:pct(photo.frameY),frameZoom:zoom(photo.frameZoom??100)};}
 function paint(){
  const f=current();img.style.setProperty("--x",f.frameX+"%");img.style.setProperty("--y",f.frameY+"%");img.style.setProperty("--zoom",f.frameZoom/100);
 }
 function setFrame(next){
  const f=current();
  next={frameX:pct(next.frameX),frameY:pct(next.frameY),frameZoom:zoom(next.frameZoom)};
  if(Math.abs(next.frameX-f.frameX)<.0001&&Math.abs(next.frameY-f.frameY)<.0001&&Math.abs(next.frameZoom-f.frameZoom)<.0001)return;
  Object.assign(photo,next);paint();onChange();
 }
 function zoomBy(factor,point=null){
  const d=dimensions();if(!usable(d))return;
  const f=current(),at=point||{x:d.width/2,y:d.height/2};
  setFrame(zoomFrame(f,d,f.frameZoom*factor,at));
 }
 reset.onclick=()=>setFrame({frameX:50,frameY:50,frameZoom:100});
 if(zoomButtons){
  for(const [text,label,factor] of [["−","縮小",1/1.15],["＋","放大",1.15]]){
   const b=doc.createElement("button");b.type="button";b.className="subtle";b.textContent=text;b.setAttribute("aria-label",label);b.onclick=()=>zoomBy(factor);controls.append(b);
  }
 }
 controls.append(reset);paint();
 const pointers=new Map();let start=null,suppressClick=false;
 // A pure click selects the card; a crop drag or pinch must not trigger a swap.
 preview.addEventListener("click",e=>{if(suppressClick&&e.detail>0){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
 const point=e=>({x:e.clientX,y:e.clientY});
 function suppressed(){suppressClick=true;preview.dataset.cropGesture="true";}
 function snapshot(){
  const pts=[...pointers.values()],r=preview.getBoundingClientRect(),d=dimensions();
  if(!pts.length||!usable(d))return null;
  const p0=pts[0],p1=pts[1],center=p1?{x:(p0.x+p1.x)/2-r.left,y:(p0.y+p1.y)/2-r.top}:{x:p0.x-r.left,y:p0.y-r.top};
  return {frame:current(),d,point:center,distance:p1?Math.hypot(p1.x-p0.x,p1.y-p0.y):0,rect:r};
 }
 preview.addEventListener("pointerdown",e=>{
  if(e.pointerType==="mouse"&&e.button!==0)return;
  if(!usable(dimensions()))return;
  e.preventDefault();e.stopPropagation();
  if(!pointers.size){suppressClick=false;delete preview.dataset.cropGesture;}else{suppressed();}
  pointers.set(e.pointerId,point(e));preview.setPointerCapture?.(e.pointerId);start=snapshot();preview.classList.add("is-dragging");
 });
 preview.addEventListener("pointermove",e=>{
  if(!pointers.has(e.pointerId)||!start)return;
  e.preventDefault();pointers.set(e.pointerId,point(e));const pts=[...pointers.values()],p0=pts[0],p1=pts[1];
  if(p1&&start.distance>0){
   suppressed();
   const at={x:(p0.x+p1.x)/2-start.rect.left,y:(p0.y+p1.y)/2-start.rect.top},distance=Math.hypot(p1.x-p0.x,p1.y-p0.y);
   setFrame(zoomFrame(start.frame,start.d,start.frame.frameZoom*distance/start.distance,start.point,at));
  }else{
   const dx=p0.x-start.rect.left-start.point.x,dy=p0.y-start.rect.top-start.point.y;
   if(Math.hypot(dx,dy)>5)suppressed();
   setFrame(panFrame(start.frame,start.d,dx,dy));
  }
 });
 function stop(e){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(preview.hasPointerCapture?.(e.pointerId))preview.releasePointerCapture(e.pointerId);start=snapshot();if(!pointers.size)preview.classList.remove("is-dragging");}
 preview.addEventListener("pointerup",stop);preview.addEventListener("pointercancel",stop);preview.addEventListener("lostpointercapture",stop);
 preview.addEventListener("wheel",e=>{
  if(!usable(dimensions()))return;e.preventDefault();e.stopPropagation();
  const r=preview.getBoundingClientRect(),delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?preview.clientHeight:1);
  zoomBy(Math.exp(-delta*.002),{x:e.clientX-r.left,y:e.clientY-r.top});
 },{passive:false});
 preview.addEventListener("keydown",e=>{
  if(["+","=","-","_"].includes(e.key)){e.preventDefault();zoomBy(e.key==="+"||e.key==="="?1.12:1/1.12);return;}
  if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
  const d=dimensions();if(!usable(d))return;e.preventDefault();
  setFrame(panFrame(current(),d,e.key==="ArrowLeft"?-12:e.key==="ArrowRight"?12:0,e.key==="ArrowUp"?-12:e.key==="ArrowDown"?12:0));
 });
}
