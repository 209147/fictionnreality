import {test} from "node:test";
import assert from "node:assert/strict";
import {movePhotoRecord,swapPhotoRecord,photoSortScrollSpeed} from "../public/photo-sort.js";
import {createCardCarousel,installCardCarousel} from "../public/card-carousel.js";
import {wrapPhotoIndex,swipePhotoStep,photoEdge,createWheelPager,pointInContainedPhoto,bindPhotoWheel,installThumbnailDrag,installPhotoNavigation} from "../public/photo-viewer.js";

test("click exchange and drag insert preserve whole photo records and their cover frames",()=>{
 const a={id:"a",caption:"A",frameX:20},b={id:"b",caption:"B",frameZoom:140},c={id:"c",caption:"C"};
 const records=[a,b,c];
 assert.equal(swapPhotoRecord(records,0,2),true);
 assert.deepEqual(records,[c,b,a]);assert.equal(records[0],c);
 assert.equal(movePhotoRecord(records,2,0),true);
 assert.deepEqual(records,[a,c,b]);
 assert.equal(records[2].frameZoom,140);
 assert.equal(movePhotoRecord(records,1,1),false);
 assert.equal(swapPhotoRecord(records,4,0),false);
 assert.equal(swapPhotoRecord(records,0,0),false);
});
test("drag sorting scrolls near editor edges and nowhere in the middle",()=>{
 assert.ok(photoSortScrollSpeed(102,100,500)<0);
 assert.ok(photoSortScrollSpeed(498,100,500)>0);
 assert.equal(photoSortScrollSpeed(300,100,500),0);
});
test("Two Cities hover carousel advances after one second, then every two seconds and returns to cover",()=>{
 let seq=0;const timers=new Map(),shown=[];
 const carousel=createCardCarousel({count:3,display:i=>shown.push(i),schedule:(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;},cancel:id=>timers.delete(id)});
 carousel.start();assert.equal(timers.size,1);assert.equal(timers.get(1).ms,1000);
 timers.get(1).fn();assert.deepEqual(shown,[1]);assert.equal(timers.get(2).ms,2000);
 timers.get(2).fn();timers.get(2).fn();assert.deepEqual(shown,[1,2,0]);
 timers.get(2).fn();carousel.stop();assert.deepEqual(shown,[1,2,0,1,0]);assert.equal(timers.size,0);
});
test("photo viewer wraps, supports swipes and edges, and throttles wheel events",()=>{
 assert.equal(wrapPhotoIndex(0,-1,3),2);assert.equal(wrapPhotoIndex(2,1,3),0);
 assert.equal(swipePhotoStep(-60,8),1);assert.equal(swipePhotoStep(80,10),-1);assert.equal(swipePhotoStep(20,90),0);
 assert.equal(photoEdge(14,0,200),"prev");assert.equal(photoEdge(190,0,200),"next");assert.equal(photoEdge(100,0,200),"");
 const steps=[];const wheel=createWheelPager(s=>steps.push(s));let prevented=0;
 const event=(delta,timeStamp)=>({deltaY:delta,deltaX:0,timeStamp,preventDefault(){prevented++;}});
 wheel.handle(event(2,0));wheel.handle(event(2,40));wheel.handle(event(-2,230));
 assert.deepEqual(steps,[1,-1]);assert.equal(prevented,3);
});

test("wheel paging is attached to the photo and ignores letterbox margins or single-photo albums",()=>{
 const handlers={},image={naturalWidth:1600,naturalHeight:900,hidden:false,getBoundingClientRect:()=>({left:10,top:20,width:400,height:400}),addEventListener:(k,fn)=>handlers[k]=fn};
 assert.equal(pointInContainedPhoto(image,200,30),false);
 assert.equal(pointInContainedPhoto(image,200,200),true);
 assert.equal(pointInContainedPhoto(image,5,200),false);
 let count=2,steps=[],prevented=0;
 bindPhotoWheel(image,createWheelPager(n=>steps.push(n)),()=>count>1);
 const event=(clientY,timeStamp)=>({clientX:200,clientY,timeStamp,deltaY:1,deltaX:0,preventDefault(){prevented++;}});
 handlers.wheel(event(30,0));handlers.wheel(event(200,300));count=1;handlers.wheel(event(200,600));
 assert.deepEqual(steps,[1]);assert.equal(prevented,1);
});

test("dragging the preview strip scrolls without selecting a photo; clicking still selects",()=>{
 const events={},classes=new Set();
 const strip={scrollWidth:1200,clientWidth:700,scrollLeft:0,addEventListener:(k,fn)=>events[k]=fn,
  setPointerCapture:()=>{},hasPointerCapture:()=>false,classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}};
 installThumbnailDrag(strip);
 const event={pointerType:"mouse",pointerId:1,button:0,buttons:1,clientX:620,detail:1,preventDefault(){},stopImmediatePropagation(){this.blocked=true;}};
 events.pointerdown(event);events.pointermove({...event,clientX:618});events.pointerup(event);events.click(event);
 assert.equal(event.blocked,undefined);assert.equal(strip.scrollLeft,0);
 events.pointerdown(event);events.pointermove({...event,clientX:120});
 assert.equal(strip.scrollLeft,500);assert.equal(classes.has("is-dragging"),true);
 events.pointerup(event);events.click(event);assert.equal(event.blocked,true);assert.equal(classes.size,0);
 const next={...event,blocked:false};events.pointerdown(next);events.pointerup(next);events.click(next);
 assert.equal(next.blocked,false);
});
test("in-page scene controls reveal only the approached arrow and support swipes",()=>{
 const element=()=>({events:{},dataset:{},addEventListener(k,f){this.events[k]=f;}});
 const stage=element(),image=element(),prev=element(),next=element(),steps=[];
 stage.closest=()=>null;stage.querySelectorAll=()=>[prev,next];image.parentElement=stage;
 image.getBoundingClientRect=()=>({left:0,width:800,top:0,bottom:500});
 const nav=installPhotoNavigation(image,d=>steps.push(d),{autoHint:false});
 nav.setCount(2);const move=x=>stage.events.pointermove({pointerType:"mouse",clientX:x,clientY:100,target:image});
 move(12);assert.equal(stage.dataset.arrows,"prev");move(400);assert.equal(stage.dataset.arrows,"");
 move(778);assert.equal(stage.dataset.arrows,"next");next.events.click();stage.events.pointerleave({pointerType:"mouse"});
 assert.equal(stage.dataset.arrows,"");
 const touch={pointerType:"touch",pointerId:1,isPrimary:true,target:image,clientX:220,clientY:50};
 stage.events.pointerdown(touch);stage.events.pointerup({...touch,clientX:390});
 assert.deepEqual(steps,[1,-1]);nav.setCount(1);assert.equal(prev.hidden,true);assert.equal(next.hidden,true);
});

function exclusiveFixture(){
 const evt=()=>({events:{},addEventListener(k,f){this.events[k]=f},classList:new Set(),isConnected:true});
 const node=()=>{const n=evt();n.classList.remove=n.classList.delete.bind(n.classList);n.getBoundingClientRect=()=>({});return n};
 const base=node();base.hidden=false;
 const card=node(),portrait=node(),children=[base],created=[];
 card.closest=()=>null;portrait.querySelector=()=>base;portrait.append=n=>children.push(n);
 const doc={hidden:false,querySelector:()=>null,createElement(){const n=node();n.setAttribute=()=>{};n.remove=()=>{const i=children.indexOf(n);if(i>=0)children.splice(i,1)};created.push(n);return n;}};
 let timer=0,timeout=0;const timers=new Map(),timeouts=new Map(),win={
  setInterval(fn){timers.set(++timer,fn);return timer},clearInterval(id){timers.delete(id)},
  setTimeout(fn,ms){assert.equal(ms,320);timeouts.set(++timeout,fn);return timeout},clearTimeout(id){timeouts.delete(id)},
  matchMedia:q=>({matches:q.includes("any-hover")})
 };
 const finishFade=()=>{const [id,fn]=timeouts.entries().next().value;timeouts.delete(id);fn()};
 installCardCarousel(card,portrait,[{url:"a"},{url:"b"},{url:"c"}],{exclusive:true,prepareImage:()=>{},win,doc});
 card.events.pointerenter({pointerType:"mouse"});
 return {base,card,children,created,timers,timeouts,finishFade};
}
test("exclusive transparent carousel fades out before bringing in the next photo",async()=>{
 const {base,children,created,timers,finishFade}=exclusiveFixture();
 created[0].events.load();timers.get(1)();await Promise.resolve();
 assert.equal(base.hidden,false);assert.equal(base.classList.has("carousel-fading-out"),true);assert.deepEqual(children,[base]);
 finishFade();assert.equal(base.hidden,true);assert.deepEqual(children,[base,created[0]]);
 created[1].events.load();timers.get(2)();await Promise.resolve();
 assert.equal(created[0].classList.has("carousel-fading-out"),true);assert.deepEqual(children,[base,created[0]]);
 finishFade();assert.equal(base.hidden,true);assert.deepEqual(children,[base,created[1]]);
 timers.get(2)();assert.equal(created[1].classList.has("carousel-fading-out"),true);assert.deepEqual(children,[base,created[1]]);
 finishFade();assert.equal(base.hidden,false);assert.deepEqual(children,[base]);
});
test("leaving a card during a pending fade cancels the slide and restores its base",async()=>{
 const {base,card,children,created,timers,timeouts}=exclusiveFixture();
 created[0].events.load();timers.get(1)();await Promise.resolve();
 assert.equal(timeouts.size,1);card.events.mouseleave();
 assert.equal(timeouts.size,0);assert.equal(base.hidden,false);assert.equal(base.classList.has("carousel-fading-out"),false);assert.deepEqual(children,[base]);
});
