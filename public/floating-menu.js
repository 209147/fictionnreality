// Popovers never participate in form layout. Prefer the space below the
// anchor, and scroll the menu itself rather than moving the form.
let active=null, sequence=0;
export function planFloatingMenu(rect, viewport, {minWidth=0,maxHeight=260,gap=5,margin=8}={}){
 const {left=0,top=0,width,height}=viewport;
 const right=left+width,bottom=top+height;
 const menuWidth=Math.max(0,Math.min(Math.max(rect.width,minWidth),width-2*margin));
 const x=Math.max(left+margin,Math.min(rect.left,right-margin-menuWidth));
 const below=Math.max(0,bottom-margin-rect.bottom-gap),above=Math.max(0,rect.top-top-margin-gap);
 const upward=below<Math.min(112,maxHeight)&&above>below;
 return {left:x,width:menuWidth,maxHeight:Math.max(0,Math.min(maxHeight,upward?above:below)),upward,edge:upward?rect.top-gap:rect.bottom+gap};
}
export function closeFloatingMenu(){return active?.close()||false;}
export function createFloatingMenu({panel,anchor,trigger,maxHeight=260,minWidth=0,signal}){
 const doc=panel.ownerDocument,win=doc.defaultView;
 let listeners=null,observer=null,topLayer=typeof panel.showPopover==="function",open=false;
 panel.classList.add("floating-menu");panel.hidden=true;
 if(topLayer)panel.setAttribute("popover","manual");
 function place(){
  if(!open)return;
  if(!anchor.isConnected||!panel.isConnected){close();return;}
  const r=anchor.getBoundingClientRect(),v=win.visualViewport;
  const viewport={left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||doc.documentElement.clientWidth,height:v?.height||doc.documentElement.clientHeight};
  const body=anchor.closest(".editor-body"),clip=body?.getBoundingClientRect();
  if(!r.width||!r.height||r.bottom<=viewport.top||r.top>=viewport.top+viewport.height||(clip&&(r.bottom<=clip.top||r.top>=clip.bottom))){close();return;}
  const p=planFloatingMenu(r,viewport,{minWidth,maxHeight});
  panel.style.left=p.left+"px";panel.style.width=p.width+"px";panel.style.maxHeight=p.maxHeight+"px";
  panel.style.top=(p.upward?p.edge-panel.getBoundingClientRect().height:p.edge)+"px";
 }
 function close(restoreFocus=false){
  if(!open)return false;
  open=false;if(active===api)active=null;
  listeners?.abort();observer?.disconnect();observer=null;
  if(topLayer){try{panel.hidePopover();}catch{}}
  panel.hidden=true;trigger.setAttribute("aria-expanded","false");trigger.removeAttribute("aria-activedescendant");
  if(restoreFocus&&trigger.isConnected)trigger.focus({preventScroll:true});
  return true;
 }
 function show(){
  if(open||signal?.aborted)return false;
  closeFloatingMenu();open=true;active=api;panel.hidden=false;
  // Manual popovers enter the browser top layer, including inside modal dialogs.
  if(topLayer){try{panel.showPopover();}catch{topLayer=false;panel.removeAttribute("popover");}}
  trigger.setAttribute("aria-expanded","true");place();
  if(!open)return false;
  listeners=new AbortController();const opts={signal:listeners.signal};
  doc.addEventListener("pointerdown",e=>{if(!panel.contains(e.target)&&!anchor.contains(e.target)&&!trigger.contains(e.target))close();},{...opts,capture:true});
  doc.addEventListener("keydown",e=>{if(e.key==="Escape"&&!e.isComposing){e.preventDefault();e.stopImmediatePropagation();close(true);}},{...opts,capture:true});
  doc.addEventListener("scroll",e=>{if(!panel.contains(e.target))place();},{...opts,capture:true,passive:true});
  win.addEventListener("resize",place,opts);win.visualViewport?.addEventListener("resize",place,opts);win.visualViewport?.addEventListener("scroll",place,opts);
  anchor.closest("dialog")?.addEventListener("close",()=>close(),opts);
  if(win.ResizeObserver){observer=new win.ResizeObserver(place);observer.observe(anchor);}
  return true;
 }
 const api={open:show,close,place,get isOpen(){return open;}};
 signal?.addEventListener("abort",()=>close(),{once:true});
 return api;
}

export function enhanceSelect(select,{signal}={}){
 const doc=select.ownerDocument,wrap=doc.createElement("div"),trigger=doc.createElement("button"),label=doc.createElement("span"),panel=doc.createElement("div");
 wrap.className="archive-select"+(select.className?" "+select.className:"");
 trigger.type="button";trigger.className="archive-select-trigger";trigger.setAttribute("role","combobox");trigger.setAttribute("aria-haspopup","listbox");trigger.setAttribute("aria-expanded","false");
 trigger.setAttribute("aria-label",select.getAttribute("aria-label")||select.name);
 label.className="archive-select-value";trigger.append(label);
 panel.className="archive-select-menu";panel.id="archive-select-options-"+(++sequence);panel.setAttribute("role","listbox");panel.setAttribute("aria-label",trigger.getAttribute("aria-label"));
 trigger.setAttribute("aria-controls",panel.id);select.after(wrap);wrap.append(select,trigger,panel);select.hidden=true;select.tabIndex=-1;select.setAttribute("aria-hidden","true");
 const popup=createFloatingMenu({panel,anchor:trigger,trigger,maxHeight:256,signal});
 let index=-1,buttons=[];
 function sync(){
  label.textContent=select.selectedOptions[0]?.textContent||"";
  trigger.disabled=select.disabled;
 }
 function highlight(next){
  if(!buttons.length)return;
  let i=Math.max(0,Math.min(next,buttons.length-1));
  if(buttons[i].disabled)return;
  index=i;buttons.forEach((b,j)=>b.classList.toggle("is-active",j===i));
  const b=buttons[i];trigger.setAttribute("aria-activedescendant",b.id);
  const r=b.getBoundingClientRect(),p=panel.getBoundingClientRect();
  if(r.top<p.top+4)panel.scrollTop+=r.top-p.top-4;
  else if(r.bottom>p.bottom-4)panel.scrollTop+=r.bottom-p.bottom+4;
 }
 function choose(i){
  if(!buttons[i]||buttons[i].disabled)return;
  popup.close();trigger.focus({preventScroll:true});
  if(select.selectedIndex===i)return;
  select.selectedIndex=i;sync();
  select.dispatchEvent(new Event("input",{bubbles:true}));
  select.dispatchEvent(new Event("change",{bubbles:true}));
 }
 function show(){
  sync();if(select.disabled)return;
  buttons=Array.from(select.options,(option,i)=>{
   const b=doc.createElement("button");b.type="button";b.className="archive-select-option";b.id=panel.id+"-"+i;b.tabIndex=-1;b.setAttribute("role","option");b.setAttribute("aria-selected",String(option.selected));b.disabled=option.disabled;b.textContent=option.textContent;
   b.addEventListener("pointermove",()=>highlight(i));b.addEventListener("mousedown",e=>e.preventDefault());b.addEventListener("click",()=>choose(i));return b;
  });
  panel.replaceChildren(...buttons);panel.scrollTop=0;
  if(popup.open())highlight(Math.max(0,select.selectedIndex));
 }
 trigger.addEventListener("click",()=>popup.isOpen?popup.close():show());
 trigger.addEventListener("keydown",e=>{
  if(e.key==="Tab"){popup.close();return;}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"||e.key==="Home"||e.key==="End"){
   e.preventDefault();if(!popup.isOpen){show();return;}
   let next=e.key==="Home"?0:e.key==="End"?buttons.length-1:index+(e.key==="ArrowDown"?1:-1);
   const step=e.key==="ArrowUp"||e.key==="End"?-1:1;
   while(buttons[next]?.disabled)next+=step;
   highlight(next);return;
  }
  if((e.key==="Enter"||e.key===" ")&&popup.isOpen){e.preventDefault();choose(index);}
 });
 select.addEventListener("change",sync);select.addEventListener("input",sync);
 select.addEventListener("invalid",e=>{e.preventDefault();trigger.focus({preventScroll:true});});
 sync();return wrap;
}
