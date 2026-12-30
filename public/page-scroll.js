export function scrollButtonVisibility(scrollTop,scrollHeight,viewportHeight){
 const distance=Math.max(0,scrollHeight-viewportHeight);
 const y=Math.min(distance,Math.max(0,scrollTop));
 return {up:y>1,down:distance-y>1};
}
export function initScrollButtons(up,down,win=window,doc=document){
 const page=()=>doc.scrollingElement||doc.documentElement;
 function update(){
  const state=scrollButtonVisibility(win.scrollY,page().scrollHeight,win.innerHeight);
  for(const [button,visible] of [[up,state.up],[down,state.down]]){
   if(!visible&&doc.activeElement===button)button.blur();
   button.classList.toggle("is-visible",visible);
   button.setAttribute("aria-hidden",String(!visible));
   button.tabIndex=visible?0:-1;
  }
 }
 function go(bottom){
  const reduced=win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  win.scrollTo({top:bottom?Math.max(0,page().scrollHeight-win.innerHeight):0,behavior:reduced?"instant":"smooth"});
 }
 up.onclick=()=>go(false);down.onclick=()=>go(true);
 win.addEventListener("scroll",update,{passive:true});
 win.addEventListener("resize",update);
 if(win.ResizeObserver)new win.ResizeObserver(update).observe(doc.body);
 update();
}
