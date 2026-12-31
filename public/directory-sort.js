// Replace only the slots occupied by the visible items, preserving hidden items.
export function reorderVisible(all,visible,from,to,swap=false){
 const next=[...visible],a=next.indexOf(from),b=next.indexOf(to);
 if(a<0||b<0||a===b)return [...all];
 if(swap)[next[a],next[b]]=[next[b],next[a]];
 else next.splice(b,0,...next.splice(a,1));
 const scope=new Set(visible);let i=0;
 return all.map(id=>scope.has(id)?next[i++]:id);
}
// Draft order is isolated from committed records until the caller confirms it.
export function createDirectoryDraft(all){
 const original=[...all];let ids=[...all];
 return {
  get ids(){return [...ids];},
  get originalIds(){return [...original];},
  get changed(){return ids.some((id,i)=>id!==original[i]);},
  move(visible,from,to,swap=false){ids=reorderVisible(ids,visible,from,to,swap);},
  ordered(items){
   const rank=new Map(ids.map((id,i)=>[id,i]));
   return [...items].sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));
  }
 };
}
export function reorderCardElements(grid,byId,items){
 items.forEach((item,i)=>{const card=byId.get(item.id);if(card&&grid.children[i]!==card)grid.insertBefore(card,grid.children[i]||null);});
}
// The directory retains its original cards; only their actions change in sort mode.
export function mountDirectorySort(grid,items,onChange,{isBusy=()=>false}={}){
 let selected=null,dragged=null;
 const cards=[...grid.children],ids=items.map(item=>item.id),byId=new Map(ids.map((id,i)=>[id,cards[i]]));
 let current=[...items];
 function change(from,to,swap){
  const next=onChange(from,to,swap,current);if(!next)return;
  current=next;reorderCardElements(grid,byId,next);
 }
 grid.classList.add("directory-sorting");
 function select(id){
  selected=id;
  cards.forEach((card,i)=>{
   const active=id!==null&&ids[i]===id;
   card.classList.toggle("directory-sort-selected",active);
   card.querySelector(".record-open")?.setAttribute("aria-pressed",String(active));
  });
 }
 function clearDrag(){dragged=null;cards.forEach(card=>card.classList.remove("directory-sort-dragging","directory-sort-target"));}
 cards.forEach((card,i)=>{
  const id=ids[i],control=card.querySelector(".record-open");
  if(!id){card.classList.add("directory-sort-fixed");if(control){control.disabled=true;control.title="未分類固定在最後";}return;}
  card.draggable=true;
  if(control){control.setAttribute("aria-pressed","false");control.title="點選兩張卡片交換位置";}
  card.addEventListener("click",e=>{
   e.preventDefault();e.stopImmediatePropagation();
   if(isBusy()||dragged!==null)return;
   if(selected===null||selected===id)select(selected===id?null:id);
   else{const from=selected;select(null);change(from,id,true);}
  },true);
  card.addEventListener("dragstart",e=>{
   if(isBusy()){e.preventDefault();return;}
   select(null);dragged=id;card.classList.add("directory-sort-dragging");
   e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",id);
  });
  card.addEventListener("dragover",e=>{
   if(dragged===null||dragged===id||isBusy())return;
   e.preventDefault();e.dataTransfer.dropEffect="move";
   cards.forEach(c=>c.classList.toggle("directory-sort-target",c===card));
  });
  card.addEventListener("dragleave",e=>{if(!card.contains(e.relatedTarget))card.classList.remove("directory-sort-target");});
  card.addEventListener("drop",e=>{
   if(dragged===null)return;
   e.preventDefault();e.stopPropagation();
   const from=dragged;clearDrag();
   if(from!==id&&!isBusy())change(from,id,false);
  });
  card.addEventListener("dragend",clearDrag);
 });
}
