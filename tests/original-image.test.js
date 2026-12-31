import test from "node:test";
import assert from "node:assert/strict";
import {createOriginalImageLoader,neighboringOriginals} from "../public/original-image.js";
function fakeImage(){
 const classes=new Set(),jobs=[];
 const status={hidden:true,textContent:"",setAttribute(){}};
 const img={ownerDocument:{createElement:()=>status},classList:{add:v=>classes.add(v),remove:v=>classes.delete(v)},before(){},naturalWidth:1600,src:"",getAttribute(){return this.src||null;},removeAttribute(){this.src="";},decode(){return new Promise((resolve,reject)=>jobs.push({resolve,reject}));}};
 return {img,status,classes,jobs};
}
test("new image is invisible until decoded; stale async completion is ignored",async()=>{
 const {img,status,classes,jobs}=fakeImage();
 const loader=createOriginalImageLoader(img,{ImageCtor:class {},canPreload:()=>false});
 const one=loader.show("/a.png","A"),two=loader.show("/b.png","B");
 assert.ok(classes.has("original-image-pending"));assert.equal(img.src,"/b.png");
 jobs[0].resolve();assert.equal(await one,false);assert.ok(classes.has("original-image-pending"));
 jobs[1].resolve();assert.equal(await two,true);assert.equal(img.src,"/b.png");assert.equal(status.hidden,true);
 const three=loader.show("/c.png","C");loader.clear();jobs[2].resolve();assert.equal(await three,false);assert.equal(img.src,"");
});
test("failed decode removes old picture and allows retry",async()=>{
 const {img,status,jobs}=fakeImage();const loader=createOriginalImageLoader(img,{ImageCtor:class {},canPreload:()=>false});
 const failed=loader.show("/bad.png");jobs[0].reject(Error("bad"));assert.equal(await failed,false);assert.equal(img.src,"");assert.match(status.textContent,/失敗/);
 const retry=loader.show("/bad.png");jobs[1].resolve();assert.equal(await retry,true);
});
test("neighbor warming wraps and skips empty CG photos",()=>{
 assert.deepEqual(neighboringOriginals([{url:"a"},{url:"b"},null],0),["b"]);
 assert.deepEqual(neighboringOriginals([{url:"a"},{url:"b"}],0),["b"]);
});
