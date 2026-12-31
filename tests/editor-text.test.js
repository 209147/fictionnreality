import test from "node:test";
import assert from "node:assert/strict";
import {markdownBlock,markdownInlineParts,markdownInlineRaw} from "../public/markdown-editor.js";
import {mountEditorTextTabs,mountReadingSections} from "../public/editor-tabs.js";
test("inline Markdown block rendering preserves prefixes and blank lines",()=>{
 for(const [raw,kind,visible] of [["# 標題","h1","標題"],["## 次標","h2","次標"],["### 小標","h3","小標"],["> 引用","quote","引用"],["-# 小字","subtext","小字"],["- 清單","list","清單"],["#人物","plain","#人物"],["","plain",""]]){
  const b=markdownBlock(raw);assert.equal(b.kind,kind);assert.equal(b.text,visible);assert.equal(b.prefix+b.text,raw);
 }
});
test("inline styles round-trip exact source, even nested and escaped markers",()=>{
 for(const raw of ["**粗體**、*斜體*、~~刪除~~、__底線__","***同時粗斜***","`a<b`","\\*轉義*", "**巢狀 *文字* **","未完成 **粗體","純文字",""]){
  const parts=markdownInlineParts(raw);assert.equal(markdownInlineRaw(parts),raw);
 }
 assert.equal(markdownInlineParts("**粗體**")[0].type,"strong");
 assert.equal(markdownInlineParts("***粗斜***")[0].type,"strong-em");
 assert.equal(markdownInlineParts("__底線__")[0].type,"u");
});
class El {
 constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.attrs={};this.events={};this.hidden=false;this.clientWidth=0}
 get classList(){return {add:name=>{this.className+=" "+name}}}
 append(...items){this.children.push(...items)}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,v){this.events[k]=v}
 focus(){this.ownerDocument.activeElement=this}
}
test("all long text fields remain mounted while switching tabs",()=>{
 const doc={createElement:tag=>new El(tag,doc)},container=doc.createElement("form");
 const entries=["appearance","personality","notes"].map(name=>({name,label:name,wrapper:Object.assign(doc.createElement("div"),{value:"原文"+name})}));
 const result=mountEditorTextTabs(container,entries),[list,...panels]=result.section.children;
 assert.equal(list.children.length,3);assert.equal(panels[0].hidden,false);assert.equal(panels[1].hidden,true);
 entries[0].wrapper.value="更新後文字";
 list.children[1].events.click();
 assert.equal(panels[1].hidden,false);assert.equal(panels[0].hidden,true);
 assert.equal(panels[0].children[0].value,"更新後文字");
 list.children[1].events.keydown({key:"End",preventDefault(){},stopPropagation(){}});
 assert.equal(panels[2].hidden,false);assert.equal(doc.activeElement,list.children[2]);
 result.reset();assert.equal(panels[0].hidden,false);
});
test("reading keeps all tabs, opens the first populated entry and skips blank panels",()=>{
 const doc={createElement:tag=>new El(tag,doc)},container=doc.createElement("article");
 assert.equal(mountReadingSections(container,[]),null);
 const entries=["設定摘要","世界背景","世界規則","其他設定"].map((label,i)=>({name:"field"+i,label,wrapper:i===1?doc.createElement("div"):null,focusable:true}));
 const section=mountReadingSections(container,entries,"世界設定內容分頁"),[list,...panels]=section.children;
 assert.deepEqual(list.children.map(b=>b.textContent),entries.map(e=>e.label));
 assert.deepEqual(list.children.map(b=>b.attrs["aria-selected"]),["false","true","false","false"]);
 assert.deepEqual(panels.filter(p=>!p.hidden),[panels[1]]);
 assert.equal(list.children[0].disabled,true);
 list.children[0].events.click();assert.equal(panels[1].hidden,false);
 entries[3].wrapper=doc.createElement("div");
 const [tabs,...next]=mountReadingSections(container,entries).children;
 const keydown=key=>tabs.children[1].events.keydown({key,preventDefault(){},stopPropagation(){}});
 keydown("ArrowRight");assert.equal(doc.activeElement,tabs.children[3]);assert.equal(next[3].hidden,false);
 keydown("ArrowRight");assert.equal(doc.activeElement,tabs.children[1]);
 keydown("ArrowLeft");assert.equal(doc.activeElement,tabs.children[3]);
 keydown("Home");assert.equal(doc.activeElement,tabs.children[1]);
 const [empty,...blank]=mountReadingSections(container,entries.map(e=>({...e,wrapper:null}))).children;
 assert.ok(empty.children.every(b=>b.disabled&&b.tabIndex===-1));assert.ok(blank.every(p=>p.hidden));
});
test("profile tabs show one text panel and allow keyboard navigation",()=>{
 const doc={createElement:tag=>new El(tag,doc)},container=doc.createElement("article");
 const entries=["外貌","性格","經歷","關係"].map((label,i)=>({name:"section"+i,label,wrapper:doc.createElement("div"),focusable:true}));
 const section=mountReadingSections(container,entries,"人物資料分頁"),[list,...panels]=section.children;
 assert.ok(section.className.includes("detail-tabs"));
 assert.equal(list.attrs["aria-label"],"人物資料分頁");
 assert.equal(panels[0].tabIndex,0);
 assert.equal(list.children.length,4);
 const check=selected=>{
  assert.deepEqual(panels.filter(p=>!p.hidden),[panels[selected]]);
  assert.equal(list.children[selected].attrs["aria-controls"],panels[selected].id);
  assert.equal(list.children[selected].attrs["aria-selected"],"true");
 };
 check(0);
 list.children[0].events.keydown({key:"ArrowLeft",preventDefault(){},stopPropagation(){}});
 check(3);
 list.children[1].events.click();check(1);
 list.children[3].events.click();check(3);
 assert.equal(panels[3].children[0],entries[3].wrapper);
 assert.equal(mountEditorTextTabs(container,[]),null);
});
import {CG_SYMBOL_GROUPS,cgTextParts,cgSymbolClass,cgSymbolInsertion} from "../public/cg-symbols.js";
test("CG symbols include the current Two Cities palette and preserve the complete source",()=>{
 const faces=CG_SYMBOL_GROUPS.find(g=>g.name==="顏文字").symbols;
 for(const face of ["♡(ӦｖӦ｡)","(҂ `з´ )","ଘ(੭ˊᵕˋ)੭","(づ♡ ᵕ ♡)づ","(*´艸`*)"]){
  assert.ok(faces.includes(face),face);
  const text="名字 "+face+" 說明",parts=cgTextParts(text);
  assert.equal(parts.map(x=>x.text).join(""),text);
  assert.ok(parts.some(x=>x.symbol&&x.text===face),face);
  const md=markdownInlineParts("**"+text+"**",0,true);
  assert.equal(markdownInlineRaw(md),"**"+text+"**");
  assert.equal(md[0].type,"strong");
  assert.ok(md[0].children.some(x=>x.type==="symbol"&&x.text===face));
 }
 assert.deepEqual(cgSymbolInsertion("甲乙",1,1,"♡",5),{value:"甲♡乙",caret:2,start:1,end:1});
 assert.equal(cgSymbolInsertion("甲乙",1,1,"♡",2),null);
});
test("faces and decorations keep the same symbol treatment in bold captions",()=>{
 assert.equal(cgSymbolClass({face:true}),"cg-text-symbol");
 assert.equal(cgSymbolClass({face:false}),"cg-text-symbol");
 const face="｡ﾟ(ﾟ´ω`ﾟ)ﾟ｡",text="TEST "+face+" ♡ ✧";
 const parts=cgTextParts(text).filter(p=>p.symbol);
 assert.deepEqual(parts.map(p=>p.text),[face,"♡","✧"]);
 const inline=markdownInlineParts("**"+text+"**",0,true);
 assert.deepEqual(inline[0].children.filter(p=>p.type==="symbol").map(p=>p.text),[face,"♡","✧"]);
 assert.equal(markdownInlineRaw(inline),"**"+text+"**");
 assert.ok(cgTextParts("（ˊωˋ）").some(p=>p.symbol));
});
