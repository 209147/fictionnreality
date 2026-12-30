import {test} from "node:test";
import assert from "node:assert/strict";
import {movePhotoRecord,swapPhotoRecord,photoSortScrollSpeed} from "../public/photo-sort.js";
import {createCardCarousel} from "../public/card-carousel.js";
import {wrapPhotoIndex,swipePhotoStep,photoEdge,createWheelPager} from "../public/photo-viewer.js";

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
