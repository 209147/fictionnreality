import {test} from "node:test";
import assert from "node:assert/strict";
import {planFloatingMenu} from "../public/floating-menu.js";

const viewport={left:0,top:0,width:900,height:700};
test("floating menus stay below the input and limit their own height",()=>{
 const rect={left:40,width:380,top:490,bottom:535};
 const p=planFloatingMenu(rect,viewport);
 assert.deepEqual(p,{left:40,width:380,maxHeight:152,upward:false,edge:540});
});
test("floating menus open above only when the space below is too small",()=>{
 const rect={left:40,width:380,top:590,bottom:635};
 assert.deepEqual(planFloatingMenu(rect,viewport),{left:40,width:380,maxHeight:260,upward:true,edge:585});
});
test("floating menus stay inside a narrow or offset visual viewport",()=>{
 const p=planFloatingMenu({left:285,width:370,top:100,bottom:147},{left:40,top:50,width:320,height:400});
 assert.equal(p.left,48);assert.equal(p.width,304);assert.equal(p.maxHeight,260);
 assert.equal(p.edge,152);
});
