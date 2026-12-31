import test from "node:test";
import assert from "node:assert/strict";
import {reorderVisible} from "../public/directory-sort.js";
test("drag moves a visible card; hidden CG and persona entries keep their slots",()=>{
 assert.deepEqual(reorderVisible(["a","h","b","c"],["a","b","c"],"a","c"),["b","h","c","a"]);
 assert.deepEqual(reorderVisible(["a","h","b","c"],["a","b","c"],"c","a"),["c","h","a","b"]);
});
test("two taps swap only selected cards; invalid/fixed items do nothing",()=>{
 assert.deepEqual(reorderVisible(["a","h","b","c"],["a","b","c"],"a","c",true),["c","h","b","a"]);
 assert.deepEqual(reorderVisible(["a","b"],["a","b"],"a",""),["a","b"]);
});
