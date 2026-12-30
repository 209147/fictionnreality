import test from "node:test";
import assert from "node:assert/strict";
import {markdownBlock,markdownInlineParts,markdownInlineRaw} from "../public/markdown-editor.js";
import {mountEditorTextTabs} from "../public/editor-tabs.js";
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