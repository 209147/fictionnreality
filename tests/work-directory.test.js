import test from "node:test";
import assert from "node:assert/strict";
import {groupCGWorks,findCGWorks,cgCategories,filterCGCategory,cgGalleryEntries,workImageCount} from "../public/cg-works.js";
import {scrollButtonVisibility,initScrollButtons} from "../public/page-scroll.js";

test("work covers are independent, with a first available CG fallback and a group for unassigned CGs",()=>{
 const works=[{id:"a",title:"甲",cover:{id:"cover"}},{id:"b",title:"乙"},{id:"c",title:"空白作品"}];
 const records=[{id:"1",kind:"cg",workId:"a",photos:[{id:"1p"}]},{id:"2",kind:"cg",workId:"b",photos:[]},
 {id:"3",kind:"cg",workId:"b",photos:[{id:"3p"}]},{id:"4",kind:"cg",workId:"b",photos:[{id:"4p"}]},
 {id:"5",kind:"cg",workId:"",photos:[]},{id:"6",kind:"cg",workId:"missing",photos:[{id:"6p"}]},
 {id:"7",kind:"scenes",workId:"a",photos:[]}];
 const groups=groupCGWorks(works,records);
 assert.deepEqual(groups.map(g=>[g.title,g.cover?.id,g.entries.map(e=>e.id)]),[
 ["甲","cover",["1"]],["乙","3p",["2","3","4"]],["空白作品",undefined,[]],["未分類","6p",["5","6"]]]);
 assert.deepEqual(groups.map(workImageCount),[1,2,0,1]);
 assert.equal(workImageCount({cover:{id:'cover'},entries:[{photos:[{id:'a'},{id:'b'}]},{photos:[]}]}),2);
 assert.equal(works[1].cover,undefined);
 assert.deepEqual(findCGWorks(groups,[records[2]],"內容"),[groups[1]]);
 assert.deepEqual(findCGWorks(groups,[],"空白作品"),[groups[2]]);
 assert.deepEqual(findCGWorks(groups,[],"未分類"),[groups[3]]);
 assert.deepEqual(findCGWorks(groups,[],""),groups);
});
test("scroll controls adapt to short pages, both ends, overscroll and layout changes",()=>{
 assert.deepEqual(scrollButtonVisibility(0,700,700),{up:false,down:false});
 assert.deepEqual(scrollButtonVisibility(-20,1200,700),{up:false,down:true});
 assert.deepEqual(scrollButtonVisibility(80,1200,700),{up:true,down:true});
 assert.deepEqual(scrollButtonVisibility(511,1200,700),{up:true,down:false});
 const button=()=>({classList:{toggle(){}},setAttribute(){}}),up=button(),down=button();
 const doc={scrollingElement:{scrollHeight:2000}},win={scrollY:0,innerHeight:800,events:{},addEventListener(k,fn){this.events[k]=fn},matchMedia(){return {matches:false}},scrollTo(o){this.scrollY=o.top;this.events.scroll()}};
 initScrollButtons(up,down,win,doc);
 assert.deepEqual([up.tabIndex,down.tabIndex],[-1,0]);
 down.onclick();assert.equal(win.scrollY,1200);assert.deepEqual([up.tabIndex,down.tabIndex],[0,-1]);
 up.onclick();assert.equal(win.scrollY,0);
 doc.scrollingElement.scrollHeight=780;win.events.resize();assert.deepEqual([up.tabIndex,down.tabIndex],[-1,-1]);
});
test("empty space after content cannot trigger or sustain a scroll button",()=>{
 const up={classList:{toggle(){}},setAttribute(){}},down={classList:{toggle(){}},setAttribute(){}};
 let contentEnd=650;
 const win={scrollY:0,innerHeight:720,events:{},addEventListener(k,fn){this.events[k]=fn}};
 const doc={scrollingElement:{scrollHeight:805},getElementById:()=>({getBoundingClientRect:()=>({bottom:contentEnd-win.scrollY})})};
 initScrollButtons(up,down,win,doc);
 assert.deepEqual([up.tabIndex,down.tabIndex],[-1,-1]);
 contentEnd=1060;doc.scrollingElement.scrollHeight=1160;win.events.resize();
 assert.deepEqual([up.tabIndex,down.tabIndex],[-1,0]);
 win.scrollY=230;win.events.scroll();assert.deepEqual([up.tabIndex,down.tabIndex],[0,0]);
 win.scrollY=340;win.events.scroll();assert.deepEqual([up.tabIndex,down.tabIndex],[0,-1]);
 win.scrollY=0;win.innerHeight=1080;win.events.resize();assert.deepEqual([up.tabIndex,down.tabIndex],[-1,-1]);
});

test("CG categories and previews follow the selected work and category",()=>{
 const r=(id,subtitle,photos=[])=>({id,kind:"cg",fields:{subtitle},photos});
 const entries=[r("a","劇情CG",[{id:"pa"}]),r("b","人物CG",[{id:"pb"}]),r("c","劇情CG",[{id:"pc"},{id:"pc2"}]),r("d","")];
 assert.deepEqual(cgCategories(entries),[null,"劇情ＣＧ","人物ＣＧ",""]);
 assert.deepEqual(filterCGCategory(entries,"劇情CG").map(r=>r.id),["a","c"]);
 assert.equal(filterCGCategory(entries,null),entries);
 assert.deepEqual(cgGalleryEntries(entries,"劇情CG").map(e=>[e.record.id,e.photo.id,e.photoIndex]),[["a","pa",0],["c","pc",0],["c","pc2",1]]);
 assert.deepEqual(cgGalleryEntries(entries,"").map(e=>[e.record.id,e.photo]),[["d",null]]);
 assert.deepEqual(cgCategories([]),[null]);
});
test("both CG widths resolve to the same category and work search result",()=>{
 const entries=["劇情CG","劇情ＣＧ"].map((subtitle,i)=>({id:i,kind:"cg",fields:{subtitle},photos:[]}));
 assert.deepEqual(cgCategories(entries),[null,"劇情ＣＧ"]);
 for(const name of ["劇情CG","劇情ＣＧ"])assert.deepEqual(filterCGCategory(entries,name),entries);
 const groups=[{title:"第一幕CG",entries:[]},{title:"第二幕ＣＧ",entries:[]}];
 for(const q of ["ＣＧ","CG","cg"])assert.deepEqual(findCGWorks(groups,[],q),groups);
});
