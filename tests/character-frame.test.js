import test from "node:test";
import assert from "node:assert/strict";
import {splitCharacterField,serializeCharacterField,formatCharacterField,characterHeadingParts} from "../public/character-fields.js";
import {panFrame,zoomFrame} from "../public/photo-frame.js";
test("multiple optional alias and role values use the established delimiters",()=>{
 assert.deepEqual(splitCharacterField("alias","甲⸝ 乙"),["甲","乙"]);assert.equal(serializeCharacterField("alias",["甲","乙",""]),"甲⸝乙");
 assert.equal(formatCharacterField("alias","甲⸝乙"),"甲．乙");
 assert.equal(serializeCharacterField("role",["學生","作者"]), "學生．作者");assert.equal(formatCharacterField("role","學生．作者"),"學生．作者");
});
test("drag updates the crop position on the available overflow axis",()=>{
 const d={width:320,height:196,naturalWidth:1000,naturalHeight:1000},f={frameX:50,frameY:50,frameZoom:100};
 const p=panFrame(f,d,40,20);assert.equal(p.frameX,50);assert.ok(p.frameY<50);
 assert.equal(panFrame(f,d,0,999).frameY,0);assert.equal(panFrame(f,d,0,-999).frameY,100);
});
test("zoom remains anchored and clamps to permitted limits",()=>{
 const d={width:320,height:196,naturalWidth:1600,naturalHeight:980},f={frameX:50,frameY:50,frameZoom:100};
 const z=zoomFrame(f,d,200,{x:160,y:98});assert.equal(z.frameX,50);assert.equal(z.frameY,50);assert.equal(z.frameZoom,200);
 assert.equal(zoomFrame(f,d,999,{x:160,y:98}).frameZoom,300);
 assert.equal(zoomFrame(f,d,10,{x:160,y:98}).frameZoom,100);
});

test("character heading combines age and ordered aliases without empty separators",()=>{
 assert.deepEqual(characterHeadingParts("姓名",{age:"24",alias:"別名1⸝別名2⸝別名3⸝別名4"}),["姓名","24．別名1．別名2．別名3．別名4"]);
 assert.deepEqual(characterHeadingParts("姓名",{age:"",alias:""}),["姓名"]);
 assert.deepEqual(characterHeadingParts("姓名",{age:"25"}),["姓名","25"]);
 assert.deepEqual(characterHeadingParts("姓名",{alias:" A ⸝ B 、 C "}),["姓名","A．B．C"]);
 assert.deepEqual(characterHeadingParts("姓名",{age:" 25 ",alias:"⸝ 阿一 ⸝⸝ 阿二 ⸝"}),["姓名","25．阿一．阿二"]);
 assert.deepEqual(characterHeadingParts("姓名",{age:"  ",alias:"別名"}),["姓名","別名"]);
});
