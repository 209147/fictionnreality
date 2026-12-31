// Both operations move complete records, including captions, crop and photo IDs.
function valid(records,from,to){return Number.isInteger(from)&&Number.isInteger(to)&&from>=0&&to>=0&&from<records.length&&to<records.length&&from!==to;}
export function movePhotoRecord(records,from,to){
 if(!valid(records,from,to))return false;
 records.splice(to,0,records.splice(from,1)[0]);return true;
}
export function swapPhotoRecord(records,from,to){
 if(!valid(records,from,to))return false;
 [records[from],records[to]]=[records[to],records[from]];return true;
}
export function photoSortScrollSpeed(y,top,bottom){
 const edge=Math.min(64,(bottom-top)/3);
 if(edge<=0)return 0;
 if(y<top+edge)return -Math.ceil(16*Math.min(1,(top+edge-y)/edge));
 if(y>bottom-edge)return Math.ceil(16*Math.min(1,(y-bottom+edge)/edge));
 return 0;
}
function scrollHost(tile){
 for(let el=tile.parentElement;el;el=el.parentElement){
  if(/auto|scroll/.test(el.ownerDocument.defaultView.getComputedStyle(el).overflowY)&&el.scrollHeight>el.clientHeight+1)return el;
 }
 return null;
}
const interactive="button,input,textarea,select,a,[contenteditable=true]";
const cardControllers=new WeakMap();
// Click two cards to exchange them; drag a card's non-input frame to insert
// at the target position. Photo pixels themselves remain crop controls.
export function mountPhotoCardSort(list,records,onSort,{canSort=()=>true}={}){
 cardControllers.get(list)?.abort();
 const controller=new AbortController(),opts={signal:controller.signal};
 cardControllers.set(list,controller);
 const doc=list.ownerDocument,win=doc.defaultView,tiles=Array.from(list.children);
 let selected=-1,drag=null,suppressClick=false;
 const indexOf=tile=>tiles.indexOf(tile);
 const tileAt=(x,y)=>{
  const tile=doc.elementFromPoint(x,y)?.closest("[data-photo-sort-index]");
  return tile?.parentElement===list?tile:null;
 };
 const enabled=()=>records.length>1&&canSort();
 function select(index){
  selected=index;
  tiles.forEach((tile,i)=>{
   tile.classList.toggle("photo-sort-selected",i===selected);
   tile.setAttribute("aria-label","第 "+(i+1)+" 張照片"+(i===selected?"，已選取":"")+"；點選兩張交換順序");
  });
 }
 function commit(from,to,swap){
  if(!enabled()||!(swap?swapPhotoRecord:movePhotoRecord)(records,from,to))return false;
  select(-1);onSort();return true;
 }
 function choose(index){
  if(!enabled())return;
  if(selected===index){select(-1);return;}
  if(selected<0){select(index);return;}
  commit(selected,index,true);
 }
 function highlight(target){
  if(!drag||drag.target===target)return;
  drag.target?.classList.remove("photo-sort-target");
  drag.target=target;
  if(target!==drag.tile)target?.classList.add("photo-sort-target");
 }
 function pulse(){
  if(!drag?.active)return;
  if(!drag.tile.isConnected||!enabled()){finish(false);return;}
  const host=drag.host;
  if(host){
   const rect=host.getBoundingClientRect(),speed=photoSortScrollSpeed(drag.y,Math.max(0,rect.top),Math.min(win.innerHeight,rect.bottom));
   if(speed){host.scrollTop+=speed;highlight(tileAt(drag.x,drag.y));}
  }
  drag.frame=win.requestAnimationFrame(pulse);
 }
 function begin(e){
  const handle=e.target.closest("[data-photo-sort-handle]");
  if(e.button!==0||!e.isPrimary||!enabled()||drag||(!handle&&(e.target.closest(interactive)||e.target.closest(".photo-frame-edit"))))return;
  const tile=e.target.closest("[data-photo-sort-index]");
  if(!tile||tile.parentElement!==list)return;
  e.preventDefault();tile.focus({preventScroll:true});
  drag={tile,id:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,target:null,active:false,frame:0,host:scrollHost(tile)};
  tile.setPointerCapture?.(e.pointerId);
 }
 function move(e){
  if(!drag||e.pointerId!==drag.id)return;
  if(!enabled()){finish(false);return;}
  drag.x=e.clientX;drag.y=e.clientY;
  if(!drag.active&&Math.hypot(drag.x-drag.startX,drag.y-drag.startY)<6)return;
  e.preventDefault();
  if(!drag.active){
   drag.active=true;select(-1);drag.tile.classList.add("photo-sort-dragging");drag.frame=win.requestAnimationFrame(pulse);
  }
  highlight(tileAt(drag.x,drag.y));
 }
 function finish(drop,e){
  if(!drag||(e&&e.pointerId!==drag.id))return;
  const state=drag;drag=null;
  const target=drop&&state.active&&e?tileAt(e.clientX,e.clientY):null;
  if(state.frame)win.cancelAnimationFrame(state.frame);
  state.target?.classList.remove("photo-sort-target");state.tile.classList.remove("photo-sort-dragging");
  if(state.tile.hasPointerCapture?.(state.id))state.tile.releasePointerCapture(state.id);
  if(state.active){
   suppressClick=true;
   if(target)commit(indexOf(state.tile),indexOf(target),false);
  }
 }
 controller.signal.addEventListener("abort",()=>finish(false),{once:true});
 tiles.forEach((tile,i)=>{tile.dataset.photoSortIndex=String(i);tile.tabIndex=0;tile.setAttribute("role","group");});
 select(-1);
 list.addEventListener("pointerdown",()=>{suppressClick=false;}, {...opts,capture:true});
 list.addEventListener("pointerdown",begin,opts);
 list.addEventListener("pointermove",move,opts);
 list.addEventListener("pointerup",e=>finish(true,e),opts);
 list.addEventListener("pointercancel",e=>finish(false,e),opts);
 list.addEventListener("lostpointercapture",e=>finish(false,e),opts);
 list.addEventListener("click",e=>{
  if(suppressClick){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();return;}
  if(e.target.closest(interactive)&&!e.target.closest("[data-photo-sort-handle]"))return;
  if(e.target.closest(".photo-frame-edit[data-crop-gesture]"))return;
  const tile=e.target.closest("[data-photo-sort-index]");
  if(tile?.parentElement===list)choose(indexOf(tile));
 }, {...opts,capture:true});
 list.addEventListener("keydown",e=>{
  if(e.target.parentElement!==list||!["Enter"," "].includes(e.key))return;
  e.preventDefault();choose(indexOf(e.target));
 },opts);
 list.closest("dialog")?.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&(drag||selected>=0)){e.preventDefault();e.stopImmediatePropagation();finish(false);select(-1);}
 },{...opts,capture:true});
 return {cancel:()=>controller.abort()};
}
