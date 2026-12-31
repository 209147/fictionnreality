// Wrap around the ends without changing the stored photo order.
export function wrapPhotoIndex(index,step,count){
  return count>0?((index+step)%count+count)%count:0;
}

// A short cooldown prevents one trackpad/wheel gesture from racing through photos.
export function createWheelPager(onStep,interval=220){
  let last=-Infinity;
  return {
    reset(){last=-Infinity;},
    handle(event){
      if(event.ctrlKey||event.metaKey)return;
      const delta=Math.abs(event.deltaY)>=Math.abs(event.deltaX)?event.deltaY:event.deltaX;
      if(!delta)return;
      event.preventDefault();
      if(event.timeStamp-last<interval)return;
      last=event.timeStamp;
      onStep(delta>0?1:-1);
    }
  };
}

// Only the painted photo receives wheel paging. Empty letterbox margins,
// thumbnail strips, captions and dialog chrome keep normal scrolling.
export function pointInContainedPhoto(image,x,y){
  const {left,top,width,height}=image.getBoundingClientRect();
  if(image.hidden||!image.naturalWidth||!image.naturalHeight||width<=0||height<=0)return false;
  const scale=Math.min(width/image.naturalWidth,height/image.naturalHeight);
  const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
  const l=left+(width-w)/2,t=top+(height-h)/2;
  return x>=l&&x<=l+w&&y>=t&&y<=t+h;
}
export function bindPhotoWheel(image,pager,enabled=()=>true){
  image.addEventListener("wheel",event=>{
    if(enabled()&&pointInContainedPhoto(image,event.clientX,event.clientY))pager.handle(event);
  },{passive:false});
}

// A contained photo should fill the stage vertically, even in a tall window.
// The stage follows the image's own aspect ratio as soon as its dimensions are known.
export function fitPhotoStage(image){
  const stage=image.parentElement;
  const update=()=>{
    if(image.naturalWidth&&image.naturalHeight){
      stage.style.setProperty("--photo-height-ratio",String(image.naturalHeight/image.naturalWidth));
    }else stage.style.removeProperty("--photo-height-ratio");
  };
  image.addEventListener("load",update);
  image.addEventListener("error",()=>stage.style.removeProperty("--photo-height-ratio"));
  if(image.complete)update();
}

// Only create a download link on activation. The browser handles the server's
// attachment filename without exposing a URL when the button is hovered.
export function downloadPhoto(url,doc=document){
  if(!url)return;
  const link=doc.createElement("a");
  link.href=url;link.download="";link.click();
}

export function swipePhotoStep(dx,dy){
  return Math.abs(dx)>=36&&Math.abs(dx)>Math.abs(dy)*1.25?(dx<0?1:-1):0;
}

export function photoEdge(x,left,width){
  if(width<=0||x<left||x>left+width)return "";
  const fraction=(x-left)/width;
  return fraction<=.2?"prev":fraction>=.8?"next":"";
}

// Teach the touch controls once per page, not on every album or photo.
let touchHintShown=false;
export function installPhotoNavigation(image,step,{keyboardTarget,autoHint=true}={}){
  const stage=image.parentElement,dialog=stage.closest("dialog");
  const [prev,next]=stage.querySelectorAll(".photo-nav");
  let enabled=false,gesture=null,timer=null;
  fitPhotoStage(image);

  function show(side=""){
    clearTimeout(timer);
    stage.dataset.arrows=side;
    if(side==="both")timer=setTimeout(()=>show(),3000);
  }
  function reset(){
    gesture=null;enabled=false;show();
  }
  function setCount(count){
    prev.hidden=next.hidden=count<2;
    if(count<2){reset();return;}
    if(enabled)return;
    enabled=true;
    if(autoHint&&!touchHintShown&&matchMedia("(hover: none) and (pointer: coarse)").matches){
      touchHintShown=true;
      show("both");
    }
  }

  stage.addEventListener("pointermove",event=>{
    if(!enabled||event.pointerType!=="mouse")return;
    const rect=image.getBoundingClientRect();
    const side=event.target===prev?"prev":event.target===next?"next":
      event.clientY>=rect.top&&event.clientY<=rect.bottom?photoEdge(event.clientX,rect.left,rect.width):"";
    if(stage.dataset.arrows!==side)show(side);
  });
  stage.addEventListener("pointerleave",event=>{
    if(event.pointerType==="mouse")show();
  });
  stage.addEventListener("pointerdown",event=>{
    if(!enabled||event.pointerType==="mouse")return;
    if(!event.isPrimary){gesture=null;return;}
    if(event.target===image)gesture={id:event.pointerId,x:event.clientX,y:event.clientY};
    else if(event.target===prev||event.target===next)show("both");
  });
  stage.addEventListener("pointercancel",()=>{gesture=null;});
  stage.addEventListener("pointerup",event=>{
    if(!gesture||gesture.id!==event.pointerId)return;
    const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
    gesture=null;
    const direction=swipePhotoStep(dx,dy);
    if(direction){show();step(direction);}
    else if(Math.hypot(dx,dy)<=12)show(stage.dataset.arrows==="both"?"":"both");
  });
  for(const [button,direction] of [[prev,-1],[next,1]]){
    button.addEventListener("click",()=>{
      if(!enabled)return;
      if(stage.dataset.arrows==="both")show("both");
      step(direction);
    });
  }
  const keys=keyboardTarget||dialog||stage;
  keys.addEventListener("keydown",event=>{
    if(!enabled||!["ArrowLeft","ArrowRight"].includes(event.key))return;
    event.preventDefault();
    step(event.key==="ArrowLeft"?-1:1);
    if(event.target.closest(".viewer-thumbnails"))keys.querySelector('.viewer-thumbnail[aria-pressed="true"]')?.focus({preventScroll:true});
  });
  dialog?.addEventListener("close",()=>{if(!dialog.open)reset();});
  return {setCount,reset};
}

// Touch uses the browser's native horizontal scrolling. Capture the mouse only
// once the drag threshold is crossed, so a normal click still selects a photo.
export function installThumbnailDrag(strip){
  let drag=null,suppressClick=false;
  strip.addEventListener("pointerdown",e=>{
    suppressClick=false;
    if(e.pointerType!=="mouse"||e.button!==0||strip.scrollWidth<=strip.clientWidth)return;
    drag={id:e.pointerId,x:e.clientX,left:strip.scrollLeft,active:false};
  });
  strip.addEventListener("pointermove",e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!e.buttons){end(e);return;}
    const dx=e.clientX-drag.x;
    if(!drag.active){
      if(Math.abs(dx)<5)return;
      drag.active=true;suppressClick=true;
      strip.setPointerCapture(e.pointerId);strip.classList.add("is-dragging");
    }
    e.preventDefault();strip.scrollLeft=drag.left-dx;
  });
  function end(e){
    if(!drag||e.pointerId!==drag.id)return;
    drag=null;strip.classList.remove("is-dragging");
    if(strip.hasPointerCapture(e.pointerId))strip.releasePointerCapture(e.pointerId);
  }
  strip.addEventListener("pointerup",end);
  strip.addEventListener("pointercancel",end);
  strip.addEventListener("lostpointercapture",end);
  strip.addEventListener("pointerleave",e=>{if(!drag?.active)end(e);});
  strip.addEventListener("click",e=>{
    if(!suppressClick||e.detail===0)return;
    suppressClick=false;e.preventDefault();e.stopImmediatePropagation();
  },true);
}
