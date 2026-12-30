import {parseInline,compareNames} from "./format.js";
import {prepareCharacterPhoto} from "./character-photo.js";
import {wrapPhotoIndex,createWheelPager,swipePhotoStep} from "./photo-viewer.js";
import {movePhotoRecord} from "./photo-sort.js";

const CATEGORIES={
  home:{label:"首頁",glyph:"⌂"},
  works:{label:"作品管理",glyph:"▤",desc:"收錄系列中的每一部獨立作品。",fields:[["subtitle","英文／副標題"],["genre","作品題材"],["status","創作狀態"],["summary","作品簡介",1],["description","故事背景",1],["notes","補充設定",1]]},
  characters:{label:"人物名錄",glyph:"♙",desc:"人物資料、原著命運與覺醒後的自身意志。",fields:[["alias","別名"],["age","年齡"],["role","身分／職位"],["originalRole","原著定位"],["awakening","覺醒狀態"],["trigger","覺醒契機",1],["appearance","外貌",1],["personality","性格",1],["description","人物介紹",1],["originalFate","原著命運",1],["desire","自身意志",1],["actualFate","命運走向",1],["relations","人物關係",1],["notes","補充設定",1]]},
  world:{label:"世界設定",glyph:"◉",desc:"獨立作品的世界觀、文化與運行規則。",fields:[["subtitle","副標題"],["summary","設定摘要",1],["description","世界背景",1],["rules","世界規則",1],["notes","其他設定",1]]},
  script:{label:"原著劇本",glyph:"▱",desc:"記錄原著故事中被預先安排的情節與命運。",fields:[["time","劇情階段"],["summary","劇情摘要",1],["original","原著劇情",1],["originalFate","既定結局",1],["notes","補充設定",1]]},
  timeline:{label:"命運軌跡",glyph:"⌘",desc:"對照原著劇情與實際發展的重要轉折。",fields:[["time","發生時序"],["location","發生地點"],["summary","事件摘要",1],["original","原著發展",1],["actual","實際發展",1],["notes","影響及補充",1]]},
  scenes:{label:"場景收錄",glyph:"◇",desc:"各作品的場景背景及地點設定。",fields:[["location","地點"],["subtitle","場景分類"],["summary","場景簡介",1],["description","詳細介紹",1],["notes","補充設定",1]]},
  cg:{label:"CG 大賞",glyph:"▧",desc:"依作品收錄重要的劇情畫面與人物互動。",fields:[["subtitle","CG 分類"],["summary","作品說明",1],["description","劇情背景",1],["notes","補充說明",1]]}
};
const PAGE_SIZE=18;
const $=s=>document.querySelector(s);
let records=[],authorized=false,configured=false,loaded=false,loadError="",kind="home",selectedWork="",query="",sort="custom",page=1,detailId="",navStack=[],editing=null,editPhotos=[],editLinks=new Set(),busy=false,dirty=false,viewerPhotos=[],viewerIndex=0,viewerTitle="",touchStart=null;
const content=$("#content");
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const button=(text,cls,fn)=>{const b=make("button",cls,text);b.type="button";b.onclick=fn;return b;};
function notify(message,error=false){const n=$("#notice");n.replaceChildren();if(message)n.append(make("div","notice"+(error?" error":""),message));}
function workName(id){return records.find(r=>r.id===id&&r.kind==="works")?.title||"未分類";}
function titleFor(r){return CATEGORIES[r.kind]?.label||r.kind;}
function currentWork(){return records.find(r=>r.id===selectedWork&&r.kind==="works");}
async function api(path,method="GET",data){
  const headers={};
  if(method!=="GET"){headers["X-Archive-Client"]="1";if(data!==undefined)headers["Content-Type"]="application/json";}
  const res=await fetch(path,{method,headers,credentials:"same-origin",body:data===undefined?undefined:JSON.stringify(data)});
  let out;try{out=await res.json()}catch{throw Error("伺服器回應異常。");}
  if(!res.ok)throw Error(out.error||"操作失敗。");
  return out;
}
async function refresh(){
  const result=await api("/api/records");
  records=result.records;loaded=true;loadError="";
  if(selectedWork&&!currentWork())selectedWork="";
  syncControls();
}
function syncControls(){
  const sel=$("#work-filter");sel.replaceChildren(new Option("全系列",""));
  for(const w of records.filter(r=>r.kind==="works"))sel.append(new Option(w.title,w.id));
  sel.value=selectedWork;
  $("#manage").textContent=authorized?"登出管理":"管理圖鑑";
  $("#session-note").textContent=authorized?"編輯模式":"唯讀瀏覽";
  $("#manage-works").hidden=!authorized;
  $("#search").value=query;
}
function updateHash(){const params=new URLSearchParams();if(kind!=="home")params.set("tab",kind);if(selectedWork)params.set("work",selectedWork);if(detailId)params.set("id",detailId);if(authorized||location.hash==="#edit")params.set("edit","1");history.replaceState(null,"","#"+(params.toString()||"home"));}
function parseHash(){const h=location.hash.slice(1);const p=new URLSearchParams(h);kind=CATEGORIES[p.get("tab")]?p.get("tab"):"home";selectedWork=p.get("work")||"";detailId=p.get("id")||"";if(detailId){const r=records.find(x=>x.id===detailId);if(r)kind=r.kind;else detailId="";}if(!currentWork())selectedWork="";}
function state(){return {kind,selectedWork,query,sort,page,detailId,scroll:window.scrollY};}
// Only deliberate page navigation animates; typing, editing and data refreshes stay stable.
let pageTurn=null,activeTransition=null,transitionSerial=0;
const flipClasses=["flip-scene","flip-content","flip-forward","flip-backward"];
function transitionPage(update,direction=1,whole=false){
 const serial=++transitionSerial,root=document.documentElement;
 if(activeTransition){activeTransition.skipTransition();activeTransition=null;}
 if(pageTurn){pageTurn.cancel();pageTurn=null;}
 root.classList.remove(...flipClasses);
 if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){update();return;}
 const side=direction<0?-1:1,origin=side===1?"left center":"right center";
 if(typeof document.startViewTransition==="function"){
  root.classList.add(whole?"flip-scene":"flip-content",side===1?"flip-forward":"flip-backward");
  const transition=document.startViewTransition(()=>{if(serial===transitionSerial)update();});
  activeTransition=transition;
  transition.finished.catch(()=>{}).finally(()=>{if(activeTransition===transition){activeTransition=null;root.classList.remove(...flipClasses);}});
  // A skipped transition may reject ready in browsers after a rapid second click.
  transition.ready.catch(()=>{});
  return;
 }
 update();
 const target=whole?$(".archive-shell"):content;
 if(!target.animate)return;
 pageTurn=target.animate([
  {opacity:.35,transformOrigin:origin,transform:"perspective(1500px) rotateY("+side*36+"deg) translateX("+side*18+"px)"},
  {opacity:1,transformOrigin:origin,transform:"perspective(1500px) rotateY(0deg) translateX(0px)"}
 ],{duration:520,easing:"cubic-bezier(.18,.73,.23,1)"});
}
function goToPage(n){if(n===page)return;const direction=n>page?1:-1;transitionPage(()=>{page=n;render();window.scrollTo({top:0,behavior:"instant"});},direction);}
function restore(s){const whole=$(".archive-shell").classList.contains("is-welcome")||(s.kind==="home"&&!s.detailId&&!s.query.trim());transitionPage(()=>{({kind,selectedWork,query,sort,page,detailId}=s);syncControls();render();updateHash();window.scrollTo({top:s.scroll,behavior:"instant"});},-1,whole);}
function navigate(k,work=selectedWork){const direction=Object.keys(CATEGORIES).indexOf(k)<Object.keys(CATEGORIES).indexOf(kind)?-1:1,whole=$(".archive-shell").classList.contains("is-welcome")||k==="home";transitionPage(()=>{kind=k;selectedWork=work;detailId="";query="";page=1;sort="custom";navStack=[];syncControls();render();updateHash();window.scrollTo({top:0,behavior:"instant"});},direction,whole);}
function openRecord(id){const r=records.find(x=>x.id===id);if(!r){notify("此資料已不存在。",true);return;}transitionPage(()=>{navStack.push(state());kind=r.kind;detailId=r.id;render();updateHash();window.scrollTo({top:0,behavior:"instant"});},1);}
function back(){const s=navStack.pop();if(s)restore(s);else navigate(kind,selectedWork);}
function nav(){const n=$("#nav"),left=n.scrollLeft,top=n.scrollTop;n.replaceChildren();
  $(".archive-shell").classList.toggle("is-welcome",kind==="home"&&!detailId&&!query.trim());
  for(const [k,v] of Object.entries(CATEGORIES).filter(([k])=>k!=="works")){
    const b=button("","nav-link"+(kind===k?" active":""),()=>navigate(k,k==="home"?"":selectedWork));
    b.append(make("span","nav-glyph",v.glyph),make("span","",v.label));if(kind===k)b.setAttribute("aria-current","page");n.append(b);
  }
  // Keep a selected category in sight, even in a short sidebar or a narrow touch viewport.
  n.scrollLeft=left;n.scrollTop=top;
  const active=n.querySelector(".active");
  if(active&&n.clientWidth&&n.clientHeight){const a=active.getBoundingClientRect(),b=n.getBoundingClientRect();if(a.right>b.right)n.scrollLeft+=a.right-b.right;else if(a.left<b.left)n.scrollLeft+=a.left-b.left;if(a.bottom>b.bottom)n.scrollTop+=a.bottom-b.bottom;else if(a.top<b.top)n.scrollTop+=a.top-b.top;}
  $("#crumb").textContent=[currentWork()?.title,detailId?CATEGORIES[kind].label+" / "+(records.find(r=>r.id===detailId)?.title||""):CATEGORIES[kind].label].filter(Boolean).join("　/　");
}
function inline(target,text){for(const n of parseInline(text)){
  if(n.type==="text"){target.append(document.createTextNode(n.text));continue;}
  const tag=({strong:"strong",em:"em",u:"u",s:"s",code:"code","strong-em":"strong"})[n.type]||"span",e=make(tag);
  let node=e;if(n.type==="strong-em"){node=make("em");e.append(node);}renderTokens(node,n.children);target.append(e);
}}
function renderTokens(target,nodes){for(const n of nodes||[]){if(n.type==="text"){target.append(document.createTextNode(n.text));continue;}const e=make(({strong:"strong",em:"em",u:"u",s:"s",code:"code","strong-em":"strong"})[n.type]||"span");let dest=e;if(n.type==="strong-em"){dest=make("em");e.append(dest);}renderTokens(dest,n.children);target.append(e);}}
function md(target,value){target.replaceChildren();for(const line of String(value||"").split(/\r?\n/)){
  const match=line.match(/^(#{1,3}|-#|>|-) +/);
  const type=match?.[1],txt=match?line.slice(match[0].length):line;
  const e=make(({ "#":"h3","##":"h4","###":"h5",">":"blockquote" })[type]||"div",type==="-"?"list-line":type==="-#"?"subtext":"");
  if(txt)inline(e,txt);else e.append(make("br"));target.append(e);
}}
function cover(photo,glyph){const d=make("div","cover");
 if(photo){const img=make("img");img.src=photo.url;img.alt=photo.caption||"";img.loading="lazy";img.style.setProperty("--x",(photo.frameX??50)+"%");img.style.setProperty("--y",(photo.frameY??50)+"%");img.style.setProperty("--zoom",(photo.frameZoom??100)/100);d.append(img);}
 else d.append(make("span","cover-placeholder",glyph));return d;
}
function filtered(k){const q=query.trim().toLocaleLowerCase();let out=records.filter(r=>(k==="home"?r.kind!=="works":r.kind===k)&&(!selectedWork||(r.kind==="works"?r.id===selectedWork:r.workId===selectedWork))&&(!q||[r.title,workName(r.workId),...Object.values(r.fields),...r.photos.map(p=>p.caption)].some(x=>String(x||"").toLocaleLowerCase().includes(q))));
 if(sort==="name")out.sort((a,b)=>compareNames(a.title,b.title));else if(sort==="recent")out.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));return out;
}
function empty(title,desc,onAdd){const e=make("div","empty");e.append(make("h2","",title),make("p","",desc));if(onAdd)e.append(button("新增資料","primary",onAdd));return e;}
function home(){
 const welcome=make("section","welcome-entry");
 const hero=make("section","welcome-hero"),body=make("div","welcome-hero-content");
 body.append(make("div","welcome-eyebrow","Between Fiction & Reality"),make("h1","","虛實之間"),make("p","","故事可以由作者開始，\n但結局未必由作者決定。"));
 hero.append(body);welcome.append(hero);
 const grid=make("nav","welcome-grid");grid.setAttribute("aria-label","圖鑑分類");
 for(const [k,v] of Object.entries(CATEGORIES).filter(([k])=>k!=="home"&&k!=="works")){
   const b=button("","welcome-category",()=>navigate(k,""));
   const icon=make("span","welcome-icon welcome-icon-"+k,v.glyph);icon.setAttribute("aria-hidden","true");
   b.append(icon,make("span","welcome-category-label",v.label));grid.append(b);
 }
 welcome.append(grid);content.append(welcome);
}
function recordGrid(list,allowSort=false){const grid=make("div","records");
 for(const r of list){const card=make("article","record-card"),b=button("","record-open",()=>openRecord(r.id));
 b.append(cover(r.photos[0],CATEGORIES[r.kind].glyph));const body=make("div","record-body");
 body.append(make("div","category",r.kind==="works"?(r.fields.genre||"系列作品"):workName(r.workId)),make("h2","",r.title));
 if(r.fields.subtitle||r.fields.role||r.fields.time)body.append(make("small","",r.fields.subtitle||r.fields.role||r.fields.time));
 const summary=r.fields.summary||r.fields.description||r.fields.original||r.fields.originalFate;if(summary)body.append(make("p","",summary.replace(/^[#> -]+/gm,"")));
 if(r.photos.length)body.append(make("small","",r.photos.length+" 張圖片"));b.append(body);card.append(b);
 if(allowSort){const tools=make("div","sort-tools");for(const [label,delta] of [["↑",-1],["↓",1]]){const move=button(label,"",()=>moveRecord(r,delta));move.setAttribute("aria-label",delta===-1?"向前移動":"向後移動");tools.append(move);}card.append(tools);}
 grid.append(card);
 }return grid;
}
async function moveRecord(r,delta){if(busy)return;const items=records.filter(x=>x.kind===r.kind),i=items.findIndex(x=>x.id===r.id);if(!movePhotoRecord(items,i,i+delta))return;busy=true;try{await api("/api/order","POST",{kind:r.kind,ids:items.map(x=>x.id)});await refresh();render();}catch(e){notify(e.message,true)}finally{busy=false}}
function directory(){
 const searchAll=kind==="home",label=searchAll?"搜尋結果":CATEGORIES[kind].label,header=make("div","page-header"),text=make("div");
 text.append(make("h1","",label),make("p","",searchAll?"全圖鑑關鍵字搜尋":CATEGORIES[kind].desc));header.append(text);
 const actions=make("div","page-actions");const select=make("select");select.setAttribute("aria-label","排序方式");for(const [v,l] of [["custom","自訂排序"],["name","名稱排序"],["recent","最近更新"]])select.append(new Option(l,v));select.value=sort;select.onchange=()=>{sort=select.value;page=1;render()};actions.append(select);
 if(authorized&&!searchAll)actions.append(button("＋ 新增"+(kind==="works"?"作品":"資料"),"primary",()=>editor(kind)));header.append(actions);content.append(header);
 const results=filtered(kind);if(!results.length){const noWorks=kind!=="works"&&records.every(r=>r.kind!=="works");content.append(empty(query?"找不到符合的資料":noWorks?"尚未建立作品":"尚未收錄資料",query?"試試其他關鍵字或切換作品。":noWorks?"先建立一部作品，即可開始收錄。":"這個分類目前沒有資料。",authorized&&!query?()=>editor(noWorks?"works":kind):null));return;}
 const pages=Math.ceil(results.length/PAGE_SIZE);page=Math.min(page,pages);content.append(recordGrid(results.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE),authorized&&sort==="custom"&&!selectedWork&&!query&&!searchAll));
 if(pages>1){const pager=make("div","pagination");pager.append(button("‹","",()=>{if(page>1)goToPage(page-1)}));for(let i=1;i<=pages;i++){if(i===1||i===pages||Math.abs(i-page)<=2)pager.append(button(String(i),page===i?"active":"",()=>{goToPage(i)}));}pager.append(button("›","",()=>{if(page<pages)goToPage(page+1)}));content.append(pager);}
}
function detail(r){const head=make("div","page-header"),actions=make("div","page-actions");head.append(button("‹ 返回","subtle",back));
 if(authorized)actions.append(button("編輯"+(r.kind==="works"?"作品":"資料"),"primary",()=>editor(r.kind,r)));
 head.append(actions);content.append(head);
 const wrap=make("article","detail"),hero=make("div","detail-hero"+(!r.photos.length?" single":"")),meta=make("div");
 meta.append(make("div","category",r.kind==="works"?"系列作品":workName(r.workId)+" · "+titleFor(r)),make("h1","",r.title));
 const table=make("dl","detail-meta");for(const [key,label,long] of CATEGORIES[r.kind].fields){if(!long&&r.fields[key]){const d=make("div");d.append(make("dt","",label),make("dd","",r.fields[key]));table.append(d);}}if(table.children.length)meta.append(table);hero.append(meta);
 if(r.photos.length){const b=button("","detail-photo",()=>viewer(r,0));b.append(cover(r.photos[0],CATEGORIES[r.kind].glyph));hero.append(b);}
 wrap.append(hero);
 if(r.kind==="works"){const section=make("section","detail-section");section.append(make("h2","","探索此作品"));const links=make("div","relation-links");for(const k of Object.keys(CATEGORIES).filter(k=>!["home","works"].includes(k))){const count=records.filter(x=>x.kind===k&&x.workId===r.id).length;links.append(button(CATEGORIES[k].label+" · "+count,"",()=>navigate(k,r.id)));}section.append(links);wrap.append(section);}
 for(const [key,label,long] of CATEGORIES[r.kind].fields){if(long&&r.fields[key]){const section=make("section","detail-section"),div=make("div","markdown");md(div,r.fields[key]);section.append(make("h2","",label),div);wrap.append(section);}}
 const related=records.filter(x=>r.links.includes(x.id)||x.links.includes(r.id));
 if(related.length){const sec=make("section","detail-section"),list=make("div","relation-links");sec.append(make("h2","","關聯資料"));for(const x of related)list.append(button(x.title+" · "+titleFor(x),"",()=>openRecord(x.id)));sec.append(list);wrap.append(sec);}
 if(r.photos.length){const sec=make("section","detail-section"),gallery=make("div","detail-images");sec.append(make("h2","",r.kind==="cg"?"CG 瀏覽":"照片收錄"));r.photos.forEach((p,i)=>{const b=button("","detail-photo",()=>viewer(r,i)),img=make("img");img.src=p.url;img.alt=p.caption||r.title;img.loading="lazy";b.append(img);if(p.caption)b.append(make("span","",p.caption));gallery.append(b);});sec.append(gallery);wrap.append(sec);}
 content.append(wrap);
}
function render(){if(pageTurn)pageTurn.cancel();nav();content.replaceChildren();
 if(!loaded){content.append(loadError?empty("圖鑑暫時無法載入",loadError,()=>location.reload()):make("div","loading","正在載入圖鑑…"));return;}
 if(detailId){const r=records.find(x=>x.id===detailId);if(r){detail(r);return;}detailId="";}
 if(kind==="home"&&!query.trim())home();else directory();
}

function field(label,name,value,long=false){const wrap=make("label","field"+(long?" full":""));wrap.append(make("span","",label));const input=make(long?"textarea":"input");input.name=name;input.value=value||"";input.maxLength=long?24000:160;wrap.append(input);
 if(long){const preview=make("div","preview markdown");md(preview,input.value);input.addEventListener("input",()=>md(preview,input.value));wrap.append(preview);}
 return wrap;
}
function editor(k,r=null){
 if(!authorized)return;
 if(k!=="works"&&!records.some(x=>x.kind==="works")){notify("請先建立一部系列作品。");return editor("works");}
 editing={kind:k,id:r?.id||null,updatedAt:r?.updatedAt};editPhotos=(r?.photos||[]).map(x=>({...x}));editLinks=new Set(r?.links||[]);dirty=false;
 $("#editor-title").textContent=(r?"編輯":"新增")+CATEGORIES[k].label;
 const fields=$("#fields");fields.replaceChildren();const title=field(k==="characters"?"姓名":"名稱","title",r?.title);title.querySelector("input").required=true;fields.append(title);
 if(k!=="works"){const lab=make("label","field");lab.append(make("span","","所屬作品"));const select=make("select");select.name="workId";select.required=true;select.append(new Option("請選擇作品",""));for(const w of records.filter(x=>x.kind==="works"))select.append(new Option(w.title,w.id));select.value=r?.workId||selectedWork||"";lab.append(select);fields.append(lab);}
 const grid=make("div","field-grid");for(const [key,l,long] of CATEGORIES[k].fields)grid.append(field(l,key,r?.fields[key],!!long));fields.append(grid);
 $("#relation-search").value="";renderRelations();renderPhotos();$("#delete-button").hidden=!r;$("#editor-error").textContent="";$("#editor-dialog").showModal();
}
function renderRelations(){const list=$("#relations-list");list.replaceChildren();const q=$("#relation-search").value.trim().toLowerCase();const possible=records.filter(r=>r.id!==editing?.id&&(!q||[r.title,titleFor(r),workName(r.workId)].join(" ").toLowerCase().includes(q)));
 if(!possible.length)list.append(make("span","muted","沒有符合的資料。"));
 for(const r of possible){const lab=make("label","relation-option"),input=make("input");input.type="checkbox";input.checked=editLinks.has(r.id);input.onchange=()=>{dirty=true;if(input.checked)editLinks.add(r.id);else editLinks.delete(r.id);};lab.append(input,make("span","",r.title+" · "+titleFor(r)));list.append(lab);}
}
function renderPhotos(){const target=$("#photo-list");target.replaceChildren();editPhotos.forEach((p,i)=>{
 const tile=make("div","photo-edit"),preview=cover(p,""),controls=make("div","photo-control");tile.append(preview,controls);
 const caption=make("input");caption.placeholder="照片說明";caption.maxLength=300;caption.value=p.caption||"";caption.oninput=()=>{p.caption=caption.value;dirty=true;};controls.append(caption);
 for(const [key,label,min,max,def,css] of [["frameX","水平",0,100,50,"--x"],["frameY","垂直",0,100,50,"--y"],["frameZoom","縮放",100,300,100,"--zoom"]]){
 const lab=make("label","",label),slider=make("input");slider.type="range";slider.min=min;slider.max=max;slider.value=p[key]??def;slider.setAttribute("aria-label",label);slider.oninput=()=>{p[key]=Number(slider.value);preview.querySelector("img").style.setProperty(css,key==="frameZoom"?p[key]/100:p[key]+"%");dirty=true;};lab.append(slider);controls.append(lab);}
 const tools=make("div","tools");if(i>0)tools.append(button("設為封面","",()=>{movePhotoRecord(editPhotos,i,0);dirty=true;renderPhotos()}),button("↑ 上移","",()=>{movePhotoRecord(editPhotos,i,i-1);dirty=true;renderPhotos()}));if(i<editPhotos.length-1)tools.append(button("↓ 下移","",()=>{movePhotoRecord(editPhotos,i,i+1);dirty=true;renderPhotos()}));tools.append(button("移除","",()=>{editPhotos.splice(i,1);dirty=true;renderPhotos()}));controls.append(tools);target.append(tile);
 tile.draggable=true;tile.addEventListener("dragstart",e=>e.dataTransfer.setData("text/plain",String(i)));tile.addEventListener("dragover",e=>e.preventDefault());tile.addEventListener("drop",e=>{e.preventDefault();const from=Number(e.dataTransfer.getData("text/plain"));if(movePhotoRecord(editPhotos,from,i)){dirty=true;renderPhotos();}});
 });}
function setBusy(value){busy=value;$("#save-button").disabled=value;$("#delete-button").disabled=value;$("#photo-input").disabled=value;$("#save-button").textContent=value?"處理中…":"儲存";}
$("#relation-search").oninput=renderRelations;
$("#editor-form").addEventListener("input",()=>dirty=true);
$("#photo-input").onchange=async e=>{if(busy)return;const input=e.target,files=[...input.files];input.value="";
 if(!files.length)return;if(editPhotos.length+files.length>20){$("#editor-error").textContent="每筆最多 20 張圖片。";return;}
 setBusy(true);$("#editor-error").textContent="";
 try{for(const f of files){let photo;if(f.type==="image/gif"){if(f.size>102400)throw Error("GIF 不可超過 100KB。");const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]);r.onerror=rej;r.readAsDataURL(f)});photo={mime:f.type,data};}else photo=await prepareCharacterPhoto(f);
  const p=await api("/api/photos","POST",photo);editPhotos.push(p);dirty=true;renderPhotos();
 }}catch(err){$("#editor-error").textContent=err.message||"圖片上傳失敗。";}finally{setBusy(false);}
};
$("#editor-form").onsubmit=async e=>{e.preventDefault();if(busy)return;const fd=new FormData(e.target),fields={};for(const [key] of CATEGORIES[editing.kind].fields)fields[key]=String(fd.get(key)||"");
 setBusy(true);$("#editor-error").textContent="";
 try{const result=await api("/api/records"+(editing.id?"/"+editing.id:""),editing.id?"PUT":"POST",{kind:editing.kind,workId:fd.get("workId")||"",title:fd.get("title"),fields,links:[...editLinks],photos:editPhotos.map(({id,caption,frameX,frameY,frameZoom})=>({id,caption,frameX,frameY,frameZoom})),updatedAt:editing.updatedAt});
 dirty=false;$("#editor-dialog").close();await refresh();if(detailId)detailId=result.id;else if(!query&&kind!==editing.kind){kind=editing.kind;page=1;detailId="";}render();updateHash();notify("資料已儲存。");}
 catch(err){$("#editor-error").textContent=err.message;}finally{setBusy(false);}
};
$("#delete-button").onclick=async()=>{if(busy||!editing.id||!confirm("確定刪除這筆資料及其圖片？此動作無法復原。"))return;setBusy(true);try{await api("/api/records/"+editing.id,"DELETE");dirty=false;$("#editor-dialog").close();await refresh();if(detailId===editing.id){detailId="";navStack=[];}render();updateHash();notify("資料已刪除。");}catch(e){$("#editor-error").textContent=e.message;}finally{setBusy(false)}};
function closeDialog(d){if(d.id==="editor-dialog"){if(busy)return;if(dirty&&!confirm("尚未儲存變更，確定離開？"))return;dirty=false;}d.close();}
for(const b of document.querySelectorAll("[data-close]"))b.onclick=()=>closeDialog(b.closest("dialog"));
$("#editor-dialog").addEventListener("cancel",e=>{e.preventDefault();closeDialog(e.target);});

function viewer(r,i){viewerPhotos=r.photos;viewerIndex=i;viewerTitle=r.title;wheel.reset();$("#viewer").showModal();showPhoto();}
function showPhoto(){const p=viewerPhotos[viewerIndex];if(!p)return;$("#viewer-image").src=p.url;$("#viewer-image").alt=p.caption||viewerTitle;$("#viewer-count").textContent=(viewerIndex+1)+" / "+viewerPhotos.length;$("#viewer-caption").textContent=p.caption||viewerTitle;$("#prev-photo").hidden=$("#next-photo").hidden=viewerPhotos.length<2;$("#download-photo").textContent=p.mime==="image/gif"?"下載 GIF":"下載 PNG";}
function step(delta){viewerIndex=wrapPhotoIndex(viewerIndex,delta,viewerPhotos.length);showPhoto();}
const wheel=createWheelPager(step);$("#viewer").addEventListener("wheel",e=>wheel.handle(e),{passive:false});
$("#prev-photo").onclick=()=>step(-1);$("#next-photo").onclick=()=>step(1);
$("#viewer").addEventListener("keydown",e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();step(e.key==="ArrowLeft"?-1:1);}});
$("#viewer-image").addEventListener("touchstart",e=>{const t=e.changedTouches[0];touchStart={x:t.clientX,y:t.clientY};},{passive:true});
$("#viewer-image").addEventListener("touchend",e=>{if(!touchStart)return;const t=e.changedTouches[0],s=swipePhotoStep(t.clientX-touchStart.x,t.clientY-touchStart.y);if(s)step(s);touchStart=null;},{passive:true});
$("#download-photo").onclick=async()=>{const p=viewerPhotos[viewerIndex];try{let blob,ext;if(p.mime==="image/gif"){blob=await (await fetch(p.url)).blob();ext="gif";}else{const img=$("#viewer-image");await img.decode();const canvas=document.createElement("canvas");canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas.getContext("2d").drawImage(img,0,0);blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));ext="png";canvas.width=0;canvas.height=0;}if(!blob)throw Error();const url=URL.createObjectURL(blob),a=make("a");a.href=url;a.download=(p.caption||viewerTitle||"圖鑑圖片").replace(/[\\/:*?"<>|]/g,"_")+"."+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}catch{alert("圖片下載失敗，請稍後再試。");}};
function loginDialog(){if(!configured)$("#login-note").textContent="尚未設定編輯密碼及工作階段密鑰，請先完成 Cloudflare Secrets 設定。";else $("#login-note").textContent="請輸入編輯密碼。";$("#login-error").textContent="";$("#login-form").reset();$("#login-dialog").showModal();}
$("#manage").onclick=async()=>{if(!authorized){loginDialog();return;}try{await api("/api/logout","POST");authorized=false;syncControls();render();updateHash();notify("已登出管理。");}catch(e){notify(e.message,true)}};
$("#login-form").onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector("[type=submit]");b.disabled=true;try{await api("/api/login","POST",{password:new FormData(e.target).get("password")});authorized=true;$("#login-dialog").close();syncControls();render();updateHash();notify("已登入管理模式。");}catch(err){$("#login-error").textContent=err.message;}finally{b.disabled=false;}};
$("#manage-works").onclick=()=>navigate("works","");
$("#work-filter").onchange=e=>{navigate(kind,e.target.value);};
$("#search").oninput=e=>{query=e.target.value;detailId="";page=1;render();};
$(".brand").onclick=e=>{e.preventDefault();navigate("home","");};
window.addEventListener("hashchange",()=>{const wasWelcome=$(".archive-shell").classList.contains("is-welcome"),p=new URLSearchParams(location.hash.slice(1)),willWelcome=!p.has("id")&&(!p.has("tab")||p.get("tab")==="home");transitionPage(()=>{parseHash();navStack=[];syncControls();render();window.scrollTo({top:0,behavior:"instant"});},willWelcome?-1:1,wasWelcome||willWelcome);});
window.addEventListener("scroll",()=>$("#top-button").hidden=window.scrollY<400,{passive:true});
$("#top-button").onclick=()=>window.scrollTo({top:0,behavior:"smooth"});
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue="";}});
async function init(){
 // Reload (F5, Ctrl+R, or the browser refresh button) always opens the entrance.
 // Fresh visits to shared links still open their intended records and the login session is preserved.
 const navigation=performance.getEntriesByType?.("navigation")?.[0];
 const reloaded=navigation?navigation.type==="reload":performance.navigation?.type===1;
 if(reloaded){history.scrollRestoration="manual";history.replaceState(history.state,"","#home");}
 const editRequested=location.hash==="#edit"||new URLSearchParams(location.hash.slice(1)).get("edit")==="1";
 try{const [session]=await Promise.all([api("/api/session"),refresh()]);configured=session.configured;authorized=session.authorized;parseHash();syncControls();render();if(reloaded)window.scrollTo({top:0,behavior:"instant"});if(editRequested&&!authorized)loginDialog();}
 catch(e){loadError=e.message;render();notify(loadError,true);}
}
nav();init();
