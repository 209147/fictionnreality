import test from "node:test";
import assert from "node:assert/strict";
import {uploadBatches,uploadInOrder} from "../public/upload-progress.js";
test("bounded concurrency leaves large original images serial",()=>{
 const files=[{size:2e6},{size:3e6},{size:20e6},{size:1e6}];
 assert.deepEqual(uploadBatches(files).map(x=>x.length),[2,1,1]);
});
test("parallel upload preserves selection order and reports partial failures without losing successes",async()=>{
 const files=[{name:"A",size:2},{name:"B",size:3},{name:"C",size:20e6}],completed=[],progress=[];
 const errors=await uploadInOrder(files,async(file,report)=>{
  report(file.size);
  if(file.name==="A")await new Promise(r=>setTimeout(r,5));
  if(file.name==="C")throw Error("network");
  return file.name;
 },batch=>completed.push(...batch),(...p)=>progress.push(p));
 assert.deepEqual(completed,["A","B"]);assert.deepEqual(errors,[{name:"C",error:"network"}]);assert.deepEqual(progress.at(-1),[20e6+5,20e6+5,3,3]);
});
