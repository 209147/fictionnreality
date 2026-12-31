import test from "node:test";
import assert from "node:assert/strict";
import {reorderVisible,createDirectoryDraft} from "../public/directory-sort.js";
test("drag moves a visible card; hidden CG and persona entries keep their slots",()=>{
 assert.deepEqual(reorderVisible(["a","h","b","c"],["a","b","c"],"a","c"),["b","h","c","a"]);
 assert.deepEqual(reorderVisible(["a","h","b","c"],["a","b","c"],"c","a"),["c","h","a","b"]);
});
test("two taps swap only selected cards; invalid/fixed items do nothing",()=>{
 assert.deepEqual(reorderVisible(["a","h","b","c"],["a","b","c"],"a","c",true),["c","h","b","a"]);
 assert.deepEqual(reorderVisible(["a","b"],["a","b"],"a",""),["a","b"]);
});

test("draft movement never mutates the committed order, and can be discarded or confirmed",()=>{
 const original=["a","hidden","b","c"],draft=createDirectoryDraft(original);
 draft.move(["a","b","c"],"a","c",true);
 assert.deepEqual(original,["a","hidden","b","c"]);
 assert.deepEqual(draft.ids,["c","hidden","b","a"]);
 assert.equal(draft.changed,true);
 assert.deepEqual(draft.ordered([{id:"a"},{id:"b"},{id:"c"},{id:""}]).map(r=>r.id),["c","b","a",""]);
 draft.move(["c","b","a"],"c","a",true);
 assert.equal(draft.changed,false);
 assert.deepEqual(draft.ids,original);
});

test("reorders existing card nodes without replacing or re-creating images",async()=>{
 const {reorderCardElements}=await import("../public/directory-sort.js");
 const a={name:"a"},b={name:"b"},c={name:"c"};
 const grid={children:[a,b,c],insertBefore(node,before){this.children.splice(this.children.indexOf(node),1);this.children.splice(before?this.children.indexOf(before):this.children.length,0,node);}};
 reorderCardElements(grid,new Map([["a",a],["b",b],["c",c]]),[{id:"c"},{id:"a"},{id:"b"}]);
 assert.deepEqual(grid.children,[c,a,b]);assert.equal(grid.children[1],a);
});
