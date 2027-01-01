import {createOriginalImageLoader,neighboringOriginals} from "./original-image.js?v=1";
import {uploadInOrder} from "./upload-progress.js?v=1";
import {createDirectoryDraft,mountDirectorySort} from "./directory-sort.js?v=performance-3";
import {groupCGWorks,findCGWorks,cgLabel,searchKey,cgCategory,cgCategories,filterCGCategory,cgGalleryEntries,workImageCount} from "./cg-works.js?v=cg-56";
import {initScrollButtons} from "./page-scroll.js?v=work-50";
import {enhanceSelect,closeFloatingMenu} from "./floating-menu.js?v=floating-30";
import {parseInline} from "./format.js";
import {cgTextParts,renderCGSymbolText,mountCGSymbolPickers} from "./cg-symbols.js?v=type-32";
import {createMarkdownEditor} from "./markdown-editor.js?v=type-54";
import {mountEditorTextTabs,mountReadingSections} from "./editor-tabs.js?v=reader-43";
import {characterMultiField,formatCharacterField,characterHeadingParts} from "./character-fields.js?v=profile-heading-40";
import {mountPhotoFrame} from "./photo-frame.js?v=gallery-41";
import {prepareCharacterPhoto,photoExtension} from "./character-photo.js?v=r2-original-57";
import {wrapPhotoIndex,createWheelPager,bindPhotoWheel,installPhotoNavigation,installThumbnailDrag} from "./photo-viewer.js?v=portrait-44";
import {installCardCarousel} from "./card-carousel.js?v=photo-cards-108";
import {mountPhotoCardSort} from "./photo-sort.js?v=photo-cards-96";

const CATEGORIES={
  home:{label:"首頁",glyph:"⌂"},
  characters:{label:"人物名錄",glyph:"person-outline",fields:[["age","年齡"],["persona","人素"],["residence","居住"],["alias","別名"],["role","身分"],["appearance","外貌",1],["personality","性格",1],["description","經歷",1],["relations","關係",1]]},
  world:{label:"世界設定",glyph:"◉",fields:[["subtitle","副標題"],["summary","設定摘要",1],["description","世界背景",1],["rules","世界規則",1],["notes","其他設定",1]]},
  script:{label:"原著劇本",glyph:"▱",fields:[["summary","劇情摘要",1],["original","原著劇情",1],["originalFate","既定結局",1],["notes","補充設定",1]]},
  timeline:{label:"命運軌跡",glyph:"⌘",fields:[["time","發生時序"],["location","發生地點"],["summary","事件摘要",1],["original","原著發展",1],["actual","實際發展",1],["notes","影響及補充",1]]},
  scenes:{label:"場景收錄",glyph:"◇",fields:[["summary","簡介",1]]},
  cg:{label:"ＣＧ大賞",glyph:"▧",fields:[["subtitle","ＣＧ 分類"],["summary","說明",1]]}
};
const PAGE_SIZE=18;
const TEXT_KINDS=new Set(["world","script","timeline"]);
const PHOTO_KINDS=new Set(["characters","scenes","cg"]);
const $=s=>document.querySelector(s);
let symbolController=null;
let cgWorks=[],workDialogBusy=false,activeWork=null,activeCGCategory=null,activePersona=false;
const CG_CATEGORIES=["劇情ＣＧ","人物ＣＧ","互動ＣＧ","特別ＣＧ"];
let records=[],authorized=false,configured=false,loaded=false,loadError="",kind="home",query="",page=1,detailId="",navStack=[],editing=null,editPhotos=[],editPersonaPhotos=[],editLinks=new Set(),busy=false,dirty=false,viewerPhotos=[],viewerIndex=0,viewerTitle="";
const content=$("#content");
let sortScope=null,sortSaving=false,sortDraft=null,sortKind=null;
const directoryScope=()=>JSON.stringify([kind,activeWork,activeCGCategory,activePersona,query,detailId]);
function exitDirectorySort(){sortScope=null;sortDraft=null;sortKind=null;}
function cancelDirectorySort(){
 if(sortSaving)return;
 exitDirectorySort();render();
 content.querySelector(".directory-sort-button")?.focus({preventScroll:true});
}
function sortButton(){
 const active=sortScope===directoryScope(),b=button(active?"✓":"⇅","primary directory-sort-button",()=>{
  if(sortSaving)return;
  if(active){saveDirectoryOrder();return;}
  sortScope=directoryScope();render();
  content.querySelector(".directory-sort-button")?.focus({preventScroll:true});
 });
 b.title=active?"儲存排序":"調整排序";b.setAttribute("aria-label",b.title);b.setAttribute("aria-pressed",String(active));b.disabled=sortSaving;return b;
}
function moveDirectoryDraft(results,from,to,swap){
 if(sortSaving||!sortDraft||sortScope!==directoryScope())return null;
 sortDraft.move(results.map(r=>r.id).filter(Boolean),from,to,swap);
 return sortDraft.ordered(results);
}
async function saveDirectoryOrder(){
 if(sortSaving||!authorized||sortScope!==directoryScope())return;
 if(!sortDraft?.changed){cancelDirectorySort();return;}
 const draft=sortDraft,orderKind=sortKind,ids=draft.ids;
 sortSaving=true;
 content.querySelector(".directory-sorting")?.setAttribute("aria-busy","true");
 content.querySelector(".directory-sort-button")?.setAttribute("disabled","");
 content.querySelector(".directory-sort-cancel")?.setAttribute("disabled","");
 try{
  await api("/api/order","POST",{kind:orderKind,ids,expectedIds:draft.originalIds});
  const rank=new Map(ids.map((id,i)=>[id,i]));
  if(orderKind==="cg-work")cgWorks.sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));
  else{
   const ordered=records.filter(r=>r.kind===orderKind).sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));let i=0;
   records=records.map(r=>r.kind===orderKind?ordered[i++]:r);
  }
  if(sortDraft===draft)exitDirectorySort();
  notify("排序已儲存。");
 }catch(err){notify(err.message,true);}
 finally{sortSaving=false;render();content.querySelector(".directory-sort-button")?.focus({preventScroll:true});}
}
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&sortScope!==null&&!document.querySelector("dialog[open]")){
  e.preventDefault();cancelDirectorySort();
 }
});
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
function glyphSpan(cls,glyph){
 const icon=make("span",cls,glyph==="person-outline"?undefined:glyph);
 if(glyph==="person-outline")icon.append(make("span","person-outline-glyph"));
 icon.setAttribute("aria-hidden","true");return icon;
}
const button=(text,cls,fn)=>{const b=make("button",cls,text);b.type="button";b.onclick=fn;return b;};
let noticeTimer,activeNotice;
function notify(message,error=false){
 clearTimeout(noticeTimer);
 activeNotice?.remove();
 if(!message)return;
 const notice=make("div","notice"+(error?" error":" toast"),message);
 activeNotice=notice;
 if(error){$("#notice").append(notice);return;}
 // A work can be created inside the CG editor, above the normal page layer.
 if($("#editor-dialog").open&&notice.showPopover){
  notice.setAttribute("role","status");
  notice.setAttribute("popover","manual");
  $("#editor-dialog").append(notice);
  notice.showPopover();
 }else $("#notice").append(notice);
 noticeTimer=setTimeout(()=>{notice.remove();activeNotice=null;},2000);
}
function titleFor(r){return CATEGORIES[r.kind]?.label||r.kind;}
function displayTitle(r){return r?.kind==="cg"?cgLabel(r.title):r?.title||"";}
function workTitle(r){return r.kind==="cg"?(cgWorks.find(w=>w.id===r.workId)?.title||""):"";}
function options(select,values,selected){select.replaceChildren();for(const [value,label] of values){const option=make("option","",label);option.value=value;select.append(option);}select.value=selected;}
function workOptions(select,selected){options(select,[["","未分類"],...cgWorks.map(w=>[w.id,cgLabel(w.title)])],selected);}

async function api(path,method="GET",data){
  const headers={};
  if(method!=="GET"){headers["X-Archive-Client"]="1";if(data!==undefined)headers["Content-Type"]="application/json";}
  const res=await fetch(path,{method,headers,credentials:"same-origin",body:data===undefined?undefined:JSON.stringify(data)});
  let out;try{out=await res.json()}catch{throw Error("伺服器回應異常。");}
  if(!res.ok)throw Error(out.error||"操作失敗。");
  return out;
}
async function refresh(){
  const [result,works]=await Promise.all([api("/api/records"),api("/api/cg-works")]);cgWorks=works.works;
  records=result.records.filter(r=>r.kind!=="home"&&Object.hasOwn(CATEGORIES,r.kind));loaded=true;loadError="";
  syncControls();
}
function syncControls(){
  $("#manage").textContent=authorized?"登出管理":"管理圖鑑";
  $("#session-note").textContent=authorized?"編輯模式":"唯讀瀏覽";
  $("#search").value=query;
}
function updateHash(){const params=new URLSearchParams();if(kind!=="home")params.set("tab",kind);if(kind==="characters"&&activePersona)params.set("view","persona");if(activeWork!==null&&kind==="cg"){params.set("work",activeWork);if(activeCGCategory!==null)params.set("category",activeCGCategory);}if(detailId)params.set("id",detailId);if(authorized||location.hash==="#edit")params.set("edit","1");history.replaceState(null,"","#"+(params.toString()||"home"));}
function parseHash(){
 const p=new URLSearchParams(location.hash.slice(1));
 kind=Object.hasOwn(CATEGORIES,p.get("tab"))?p.get("tab"):"home";
 activePersona=kind==="characters"&&p.get("view")==="persona";
 activeWork=kind==="cg"?p.get("work"):null;
 activeCGCategory=activeWork!==null&&p.has("category")?cgLabel(p.get("category")):null;
 detailId=p.get("id")||"";
 if(detailId){
  const r=records.find(x=>x.id===detailId);
  if(r){if(r.kind!=="cg"||r.workId!==activeWork)activeCGCategory=null;kind=r.kind;activeWork=kind==="cg"?r.workId:null;}else detailId="";
 }
}
function state(){return {kind,query,page,detailId,activeWork,activeCGCategory,activePersona,scroll:window.scrollY};}
// Only deliberate page navigation animates; typing, editing and data refreshes stay stable.
let pageTurn=null,activeTransition=null,transitionSerial=0;
const flipClasses=["flip-scene","flip-content","flip-forward","flip-backward"];
function transitionPage(update,direction=1,whole=false){
 exitDirectorySort();
 const serial=++transitionSerial,root=document.documentElement;
 const interrupted=!!activeTransition||pageTurn?.playState==="running";
 if(activeTransition){activeTransition.skipTransition();activeTransition=null;}
 if(pageTurn){pageTurn.cancel();pageTurn=null;}
 root.classList.remove(...flipClasses);
 if(interrupted||window.matchMedia("(prefers-reduced-motion: reduce)").matches){update();return;}
 const side=direction<0?-1:1,origin=side===1?"left center":"right center";
 // Mobile view-transition snapshots can morph between differently sized pages.
 // Use the live outgoing element on touch/narrow screens instead, so its height never interpolates.
 const mobileFlip=window.matchMedia("(max-width:760px), (pointer:coarse)").matches;
 if(typeof document.startViewTransition==="function"&&!mobileFlip){
  root.classList.add(whole?"flip-scene":"flip-content",side===1?"flip-forward":"flip-backward");
  const transition=document.startViewTransition(()=>{if(serial===transitionSerial)update();});
  activeTransition=transition;
  transition.finished.catch(()=>{}).finally(()=>{if(activeTransition===transition){activeTransition=null;root.classList.remove(...flipClasses);}});
  // A skipped transition may reject ready in browsers after a rapid second click.
  transition.ready.catch(()=>{});
  return;
 }
 const target=whole?$(".archive-shell"):content;
 if(!target.animate){update();return;}
 const projection=mobileFlip?"":"perspective(1800px) ";
 const outgoing=target.animate([
  {opacity:1,transformOrigin:origin,transform:projection+"rotateY(0deg)"},
  {opacity:0,transformOrigin:origin,transform:projection+"rotateY("+(-side*90)+"deg)"}
 ],{duration:320,easing:"cubic-bezier(.42,0,.22,1)",fill:"forwards"});
 pageTurn=outgoing;
 outgoing.finished.then(()=>{
  if(serial!==transitionSerial||pageTurn!==outgoing)return;
  outgoing.cancel();pageTurn=null;
  update();
  const next=whole?$(".archive-shell"):content;
  pageTurn=next.animate([{opacity:0},{opacity:1}],{duration:160,easing:"ease-in-out"});
 }).catch(()=>{});
}
function goToPage(n){if(n===page)return;const direction=n>page?1:-1;transitionPage(()=>{page=n;render();window.scrollTo({top:0,behavior:"instant"});},direction);}
function restore(s){const whole=$(".archive-shell").classList.contains("is-welcome")||(s.kind==="home"&&!s.detailId&&!s.query.trim());transitionPage(()=>{({kind,query,page,detailId,activeWork,activeCGCategory,activePersona=false}=s);syncControls();render();updateHash();window.scrollTo({top:s.scroll,behavior:"instant"});},-1,whole);}
function navigate(k){const direction=Object.keys(CATEGORIES).indexOf(k)<Object.keys(CATEGORIES).indexOf(kind)?-1:1,whole=$(".archive-shell").classList.contains("is-welcome")||k==="home";transitionPage(()=>{kind=k;activeWork=null;activeCGCategory=null;activePersona=false;detailId="";query="";page=1;navStack=[];syncControls();render();updateHash();window.scrollTo({top:0,behavior:"instant"});},direction,whole);}
function openRecord(id){const r=records.find(x=>x.id===id);if(!r){notify("此資料已不存在。",true);return;}transitionPage(()=>{navStack.push(state());if(r.kind!=="cg"||kind!=="cg"||activeWork!==r.workId||(activeCGCategory!==null&&cgCategory(r)!==activeCGCategory))activeCGCategory=null;kind=r.kind;activeWork=kind==="cg"?r.workId:null;detailId=r.id;render();updateHash();window.scrollTo({top:0,behavior:"instant"});},1);}
function openWork(workId){
 transitionPage(()=>{navStack.push(state());activeWork=workId;activeCGCategory=null;detailId="";page=1;render();updateHash();window.scrollTo({top:0,behavior:"instant"});},1);
}
function back(){
 const s=navStack.pop();
 if(s)restore(s);
 else if(kind==="cg"&&detailId&&activeWork!==null)restore({...state(),detailId:"",page:1,scroll:0});
 else navigate(kind);
}
const navToggle=$("#nav-toggle"),categoryNav=$("#nav");
function closeCategories(){
 navToggle.setAttribute("aria-expanded","false");
}
navToggle.onclick=()=>{
 const opening=navToggle.getAttribute("aria-expanded")!=="true";
 navToggle.setAttribute("aria-expanded",String(opening));
 if(opening)categoryNav.querySelector(".nav-link")?.focus({preventScroll:true});
};
function dismissCategories(e){
 if(navToggle.getAttribute("aria-expanded")==="true"&&!navToggle.contains(e.target)&&!categoryNav.contains(e.target))closeCategories();
}
document.addEventListener("pointerdown",dismissCategories);
document.addEventListener("focusin",dismissCategories);
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&navToggle.getAttribute("aria-expanded")==="true"){
  closeCategories();navToggle.focus({preventScroll:true});
 }
});
window.matchMedia("(max-width:760px)").addEventListener("change",closeCategories);
function nav(){
  closeCategories();
  const n=categoryNav,top=n.scrollTop;n.replaceChildren();
  const welcome=kind==="home"&&!detailId&&!query.trim();
  $(".archive-shell").classList.toggle("is-welcome",welcome);
  $('meta[name="theme-color"]').content=welcome?"#282838":"#211e2b";
  for(const [k,v] of Object.entries(CATEGORIES).filter(([k])=>k!=="home")){
    const b=button("","nav-link"+(kind===k?" active":""),()=>{closeCategories();navigate(k);});
    b.append(glyphSpan("nav-glyph",v.glyph),make("span",k==="cg"?"cg-label":"",v.label));if(kind===k)b.setAttribute("aria-current","page");n.append(b);
  }
  // Preserve the desktop sidebar position while a category is selected.
  n.scrollTop=top;
  const active=n.querySelector(".active");
  if(active&&n.clientWidth&&n.clientHeight){const a=active.getBoundingClientRect(),b=n.getBoundingClientRect();if(a.bottom>b.bottom)n.scrollTop+=a.bottom-b.bottom;else if(a.top<b.top)n.scrollTop+=a.top-b.top;}

}
function inline(target,text,highlight=false){
 const refs=[];let offset=0;if(highlight)for(const part of cgTextParts(text)){if(part.symbol)refs.push({start:offset,end:offset+part.text.length});offset+=part.text.length;}
 renderTokens(target,parseInline(text,refs));
}
function renderTokens(target,nodes){for(const n of nodes||[]){if(n.type==="text"){target.append(document.createTextNode(n.text));continue;}if(n.type==="mention"){target.append(make("span","cg-text-symbol",n.text));continue;}const e=make(({strong:"strong",em:"em",u:"u",s:"s",code:"code","strong-em":"strong"})[n.type]||"span");let dest=e;if(n.type==="strong-em"){dest=make("em");e.append(dest);}renderTokens(dest,n.children);target.append(e);}}
function md(target,value,highlight=false){target.replaceChildren();for(const line of String(value||"").split(/\r?\n/)){
  const match=line.match(/^(#{1,3}|-#|>|-) +/);
  const type=match?.[1],txt=match?line.slice(match[0].length):line;
  const e=make(({ "#":"h3","##":"h4","###":"h5",">":"blockquote" })[type]||"div",type==="-"?"list-line":type==="-#"?"subtext":"");
  if(txt)inline(e,txt,highlight);else e.append(make("br"));target.append(e);
}}
function recordTitle(tag,r){const title=make(tag,"",displayTitle(r));if(r.kind==="cg")renderCGSymbolText(title,displayTitle(r).trim());return title;}
function paintCGPreviewTitle(target,value){
 const title=String(value??"").trim();target.hidden=false;
 target.setAttribute("aria-hidden",String(!title));
 renderCGSymbolText(target,title);
}
function galleryTitle(r){
 const title=recordTitle("h1",r);
 title.classList.add("gallery-title");
 const name=displayTitle(r).trim();
 if(name){title.title=name;title.tabIndex=0;}
 else title.setAttribute("aria-hidden","true");
 return title;
}
function thumbnailFrame(photo){return photo.galleryFrame??photo;}
function applyPhotoFrame(img,photo){
 const frame=thumbnailFrame(photo);
 img.style.setProperty("--x",(frame.frameX??50)+"%");img.style.setProperty("--y",(frame.frameY??50)+"%");img.style.setProperty("--zoom",(frame.frameZoom??100)/100);
}
function cover(photo,glyph,framed=true){const d=make("div","cover");
 if(photo){const img=make("img");img.src=photo.url;img.alt=photo.caption||"";img.loading="lazy";img.draggable=false;if(framed)applyPhotoFrame(img,photo);d.append(img);}
 else d.append(glyphSpan("cover-placeholder",glyph));return d;
}
function filtered(k){const q=searchKey(query.trim());let out=records.filter(r=>(k==="home"||r.kind===k)&&(!q||[displayTitle(r),titleFor(r),workTitle(r),...CATEGORIES[r.kind].fields.map(([key])=>r.fields[key]),...(PHOTO_KINDS.has(r.kind)?r.photos.map(p=>p.caption):[])].some(x=>searchKey(x).includes(q))));
 return out;
}
function addButton(fn){const b=button("+","primary add-record",fn);b.setAttribute("aria-label","新增資料");return b;}
function empty(title,desc,action,actionLabel="新增資料"){const e=make("div","empty");e.append(make("h2","",title));if(desc)e.append(make("p","",desc));if(action)e.append(actionLabel==="新增資料"?addButton(action):button(actionLabel,"primary",action));return e;}
function home(){
 const welcome=make("section","welcome-entry");
 const hero=make("section","welcome-hero"),body=make("div","welcome-hero-content");
 body.append(make("div","welcome-eyebrow","Beyond the Script"),make("h1","","禁止入戲"),make("p","","故事可以由作者開始，\n但結局未必由作者決定。"));
 hero.append(body);welcome.append(hero);
 const grid=make("nav","welcome-grid");grid.setAttribute("aria-label","圖鑑分類");
 for(const [k,v] of Object.entries(CATEGORIES).filter(([k])=>k!=="home")){
   const b=button("","welcome-category",()=>navigate(k));
   const icon=glyphSpan("welcome-icon welcome-icon-"+k,v.glyph);icon.setAttribute("aria-hidden","true");
   b.append(icon,make("span","welcome-category-label"+(k==="cg"?" cg-label":""),v.label));grid.append(b);
 }
 welcome.append(grid);content.append(welcome);
}
function recordGrid(list){const grid=make("div","records"+(kind==="characters"?" character-records":kind==="scenes"||kind==="cg"?" image-directory-grid":""));
 for(const r of list){const card=make("article","record-card"+(r.kind==="characters"?" character-record":"")),b=button("","record-open",()=>openRecord(r.id));
 if(TEXT_KINDS.has(r.kind)){
  card.classList.add("text-record");b.append(recordTitle("h2",r));card.append(b);grid.append(card);continue;
 }
 const framed=r.kind!=="scenes",portrait=cover(r.photos[0],CATEGORIES[r.kind].glyph,framed);b.append(portrait);
 if(r.kind==="characters")portrait.append(make("span","directory-photo-count",r.photos.length+" 張照片"));
 const cgCard=r.kind==="cg"&&kind==="cg";
 if(cgCard){
  card.classList.add("cg-work-card");
  const body=make("div","record-body");
  if(r.title.trim())body.append(recordTitle("h2",r));
  else b.setAttribute("aria-label","查看 ＣＧ");
  b.append(body);
 }else{
  const body=make("div","record-body");
  if(r.kind==="scenes"){
   body.classList.add("scene-card-info");
   body.append(recordTitle("h2",r),make("small","",r.photos.length+"張圖片"));
  }else if(r.kind==="characters"&&kind==="characters"){
   body.classList.add("character-name-strip");body.append(recordTitle("h2",r));
  }else{
   body.append(make("div","category",titleFor(r)));if(r.kind!=="cg"||r.title.trim())body.append(recordTitle("h2",r));
   if(r.kind==="characters"&&r.fields.role)body.append(make("small","",formatCharacterField("role",r.fields.role)));
   const summary=r.fields.summary||(r.kind!=="cg"&&r.fields.description);if(summary){const p=make("p","");const value=summary.replace(/^[#> -]+/gm,"");if(r.kind==="cg")inline(p,cgLabel(value),true);else p.textContent=value;body.append(p);}
   if(r.photos.length&&r.kind!=="characters")body.append(make("small","",r.photos.length+" 張圖片"));
  }
  b.append(body);
 }
 card.append(b);grid.append(card);
 if(sortScope===null&&r.photos.length>1)installCardCarousel(b,portrait,r.photos,{prepareImage:framed?applyPhotoFrame:()=>{}});
 }return grid;
}
function personaGrid(list){
 const grid=make("div","records character-records persona-records");
 for(const r of list){
  const photos=r.personaPhotos||[],card=make("article","record-card character-record persona-record"),b=button("","record-open",()=>viewer({...r,photos},0,true));
  const image=cover(photos[0],"",false);image.classList.add("persona-cover");image.append(make("span","directory-photo-count",photos.length+" 張照片"));
  const body=make("div","record-body character-name-strip");
  const personaName=String(r.fields.persona||"").trim()||"未設定人素名",characterName=displayTitle(r);
  const name=make("h2","persona-name",personaName),character=make("small","persona-label",characterName);
  name.title=personaName;character.title=characterName;
  body.append(name,character);
  b.setAttribute("aria-label","查看人素 "+personaName+"，人物 "+characterName+"，"+photos.length+" 張圖片");
  b.append(image,body);card.append(b);grid.append(card);
  // GIFs retain their original frame and animation; no portrait crop.
  if(sortScope===null&&photos.length>1)installCardCarousel(b,image,photos,{prepareImage:()=>{},exclusive:true});
 }
 return grid;
}
function workGrid(works){
 const grid=make("div","records cg-work-grid image-directory-grid");
 for(const work of works){
  const card=make("article","record-card cg-work-card"),b=button("","record-open",()=>openWork(work.id));
  const image=cover(work.cover,CATEGORIES.cg.glyph),body=make("div","record-body scene-card-info");
  image.setAttribute("aria-hidden","true");
  body.append(make("h2","",cgLabel(work.title)),make("small","",workImageCount(work)+"張圖片"));b.append(image,body);card.append(b);grid.append(card);
 }
 return grid;
}
async function deleteWork(work,control){
 if(!authorized||workDialogBusy||control.disabled||!work.id)return;
 const message="確定刪除「"+work.title+"」？作品和專用封面將永久移除。\n作品內的 ＣＧ 和圖片會保留，移到「未分類」。";
 if(!confirm(message))return;
 workDialogBusy=true;const controls=$("#cg-work-form").querySelectorAll("button,input");controls.forEach(b=>b.disabled=true);
 try{
  await api("/api/cg-works/"+work.id,"DELETE");
  $("#cg-work-dialog").close();await refresh();navigate("cg");
  notify("已刪除作品。");
 }catch(err){$("#cg-work-error").textContent=err.message;}
 finally{workDialogBusy=false;controls.forEach(b=>b.disabled=false);}
}
function directory(){
 const searchAll=kind==="home",isCG=kind==="cg";
 const groups=isCG?groupCGWorks(cgWorks,records):[];
 const work=groups.find(w=>w.id===activeWork);
 if(isCG&&activeWork!==null&&!work){activeWork=null;activeCGCategory=null;updateHash();}
 const showWorks=isCG&&!work;
 const label=cgLabel(work?.title)||(searchAll?"搜尋結果":CATEGORIES[kind].label);
 const header=make("div","page-header"),text=make("div"),actions=make("div","page-actions");
 if(work)text.append(button("‹ 返回","subtle",back));
 const heading=make("h1",showWorks?"cg-label":work?"cg-work-heading":"",label);
 if(!searchAll&&!work)heading.classList.add("category-page-heading");
 text.append(heading);header.append(text);
 if(authorized&&!searchAll){
  if(showWorks)actions.append(button("新增作品","subtle",()=>openWorkDialog()));
  if(work?.id)actions.append(button("編輯","subtle",()=>openWorkDialog(null,work.id)));
  actions.append(sortButton(),addButton(()=>{exitDirectorySort();render();editor(kind);}));
 }
 header.append(actions);content.append(header);
 if(kind==="characters"){
  text.classList.add("character-directory-heading");header.classList.add("character-directory-header");
  const tabs=make("div","cg-category-tabs persona-tabs");tabs.setAttribute("role","group");tabs.setAttribute("aria-label","人物名錄顯示方式");
  for(const [on,label] of [[false,"人物"],[true,"人素"]]){
   const tab=button(label,"cg-category-tab",()=>{if(activePersona===on)return;activePersona=on;page=1;render();updateHash();window.scrollTo({top:0,behavior:"instant"});});
   tab.setAttribute("aria-pressed",String(activePersona===on));tabs.append(tab);
  }
  text.append(tabs);
 }
 if(work){
  const categories=cgCategories(work.entries);
  if(!categories.includes(activeCGCategory)){activeCGCategory=null;page=1;updateHash();}
  const tabs=make("div","cg-category-tabs");tabs.setAttribute("role","group");tabs.setAttribute("aria-label","ＣＧ 類別");
  for(const category of categories){
   const b=button(category===null?"全部":category||"未設定類別","cg-category-tab",()=>{
    if(activeCGCategory===category)return;activeCGCategory=category;page=1;render();updateHash();window.scrollTo({top:0,behavior:"instant"});
   });b.setAttribute("aria-pressed",String(category===activeCGCategory));tabs.append(b);
  }
  content.append(tabs);
 }
 let results=filtered(kind);
 const showPersona=kind==="characters"&&activePersona;
 if(showPersona)results=results.filter(r=>r.personaPhotos?.length);
 if(showWorks)results=findCGWorks(groups,results,query);
 else if(work){
  const ids=new Set(results.map(r=>r.id));
  results=filterCGCategory(work.entries,activeCGCategory).filter(r=>ids.has(r.id));
 }
 if(!results.length){content.append(empty(query?"找不到符合的資料":showPersona?"尚未收錄人素照片":work?"尚無 ＣＧ":"尚未收錄資料",""));return;}
 const sorting=authorized&&!searchAll&&sortScope===directoryScope();
 if(sorting){
  if(!sortDraft){
   sortKind=showWorks?"cg-work":kind;
   sortDraft=createDirectoryDraft((showWorks?cgWorks:records.filter(r=>r.kind===kind)).map(r=>r.id));
  }
  results=sortDraft.ordered(results);
 }
 const pages=Math.ceil(results.length/PAGE_SIZE);page=Math.min(page,pages);
 const items=sorting?results:results.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
 const grid=showWorks?workGrid(items):showPersona?personaGrid(items):recordGrid(items);
 if(sorting){
  const hint=make("div","directory-sort-hint");
  hint.append(make("span","","拖曳或點選兩張卡片換位，按 ✓ 儲存。"),button("取消","subtle directory-sort-cancel",cancelDirectorySort));
  if(sortSaving)hint.querySelector("button").disabled=true;
  content.append(hint);
  mountDirectorySort(grid,items,(from,to,swap,current)=>moveDirectoryDraft(current,from,to,swap),{isBusy:()=>sortSaving||sortScope!==directoryScope()});
 }
 content.append(grid);
 if(!sorting&&pages>1){const pager=make("div","pagination");pager.append(button("‹","",()=>{if(page>1)goToPage(page-1)}));for(let i=1;i<=pages;i++){if(i===1||i===pages||Math.abs(i-page)<=2)pager.append(button(String(i),page===i?"active":"",()=>{goToPage(i)}));}pager.append(button("›","",()=>{if(page<pages)goToPage(page+1)}));content.append(pager);}
}
function appendCharacterHeading(meta,r){
 const [name,info]=characterHeadingParts(displayTitle(r),r.fields);
 meta.append(make("h1","character-heading",name));
 if(info)meta.append(make("p","character-heading-extra",info));
}
function detail(r){if(r.kind==="cg"){cgDetail(r);return;}const head=make("div","page-header"),actions=make("div","page-actions");head.append(button("‹ 返回","subtle",back));
 if(authorized)actions.append(button("編輯資料","primary",()=>editor(r.kind,r)));
 head.append(actions);content.append(head);
 const scene=r.kind==="scenes",hasCover=r.photos.length&&r.kind==="characters";
 const wrap=make("article","detail"+(r.kind==="characters"?" character-detail":scene?" scene-detail":"")),hero=make("div","detail-hero"+(hasCover?"":" single")),meta=make("div",r.kind==="characters"?"character-hero-meta":"");
 if(scene)meta.append(galleryTitle(r));
 else if(r.title){
  if(r.kind==="characters")appendCharacterHeading(meta,r);
  else meta.append(recordTitle("h1",r));
 }
 if(r.kind==="world"){
  const subtitle=(r.fields.subtitle||"").trim();
  if(subtitle)meta.append(make("p","world-heading-extra",subtitle));
 }
 if(scene){
  const brief=make("div","markdown scene-brief");
  if(r.fields.summary?.trim()){md(brief,r.fields.summary);brief.tabIndex=0;}
  else brief.setAttribute("aria-hidden","true");
  meta.append(brief);
 }
 const table=make("dl","detail-meta"),tabs=[];
 for(const [key,label,long] of CATEGORIES[r.kind].fields){
  if(scene)continue;
  const value=r.fields[key];
  if(long){
   const wrapper=value?.trim()?make("div","markdown"):null;
   if(wrapper)md(wrapper,value);
   tabs.push({name:key,label,wrapper,focusable:true});
   continue;
  }
  if(!value||(r.kind==="characters"&&(key==="age"||key==="alias"))||(r.kind==="world"&&key==="subtitle"))continue;
  const multi=r.kind==="characters"&&key==="role";
  const d=make("div",multi?"character-meta-full":"");
  d.append(make("dt","",label),make("dd","",multi?formatCharacterField(key,value):value));table.append(d);
 }
 if(table.children.length)meta.append(table);
 hero.append(meta);
 if(hasCover){const b=button("","detail-photo",()=>viewer(r,0));b.setAttribute("aria-label",r.title);b.append(cover(r.photos[0],CATEGORIES[r.kind].glyph));hero.append(b);}
 wrap.append(hero);
 if(scene)wrap.append(sceneGallery(r));
 if(r.kind==="characters"&&r.photos.length)wrap.append(detailGallery(r,true));
 if(tabs.length)mountReadingSections(wrap,tabs,titleFor(r)+"內容分頁");
 const related=records.filter(x=>r.links.includes(x.id)||x.links.includes(r.id));
 if(related.length){const sec=make("section","detail-section"),list=make("div","relation-links");sec.append(make("h2","","關聯資料"));for(const x of related)list.append(button([displayTitle(x),titleFor(x)].filter(Boolean).join(" · "),"",()=>openRecord(x.id)));sec.append(list);wrap.append(sec);}
 content.append(wrap);
}
function cgDetail(r){
 const group=groupCGWorks(cgWorks,records).find(w=>w.entries.some(item=>item.id===r.id));
 if(activeCGCategory!==null&&cgCategory(r)!==activeCGCategory)activeCGCategory=null;
 const entries=cgGalleryEntries(group?.entries||[r],activeCGCategory);
 let index=Math.max(0,entries.findIndex(item=>item.record.id===r.id));
 const head=make("div","page-header"),actions=make("div","page-actions");
 head.append(button("‹ 返回","subtle",back));
 if(authorized)actions.append(button("編輯資料","primary",()=>editor("cg",entries[index].record)));
 head.append(actions);content.append(head);
 const wrap=make("article","detail cg-detail"),meta=make("div","cg-detail-meta");
 const gallery=make("section","scene-gallery cg-gallery"),stage=make("div","scene-stage"),image=make("img","scene-image");
 gallery.setAttribute("aria-label","ＣＧ 圖片瀏覽");image.draggable=false;
 const emptyImage=make("div","cg-no-image","尚未收錄圖片"),strip=make("div","viewer-thumbnails"),foot=make("div","scene-photo-foot");
 strip.setAttribute("role","group");strip.setAttribute("aria-label","ＣＧ 預覽");
 const arrow=label=>{const b=button("","photo-nav",null);b.setAttribute("aria-label",label);return b;};
 stage.append(arrow("上一張"),image,emptyImage,arrow("下一張"));
 const originalLoader=createOriginalImageLoader(image);
 const download=button("","subtle",()=>{const {record,photo}=entries[index];if(photo)downloadImage(photo,image,displayTitle(record));});
 const count=make("span","cg-gallery-count"),caption=make("div","markdown scene-caption");count.setAttribute("aria-live","polite");caption.setAttribute("aria-live","polite");
 foot.append(count,download);gallery.append(stage,caption,strip,foot);
 const info=make("div","cg-detail-info");wrap.append(meta,gallery,info);content.append(wrap);
 const step=delta=>select(wrapPhotoIndex(index,delta,entries.length));
 entries.forEach(({record,photo,photoIndex},i)=>{
  const thumb=button("","viewer-thumbnail",()=>select(i));
  const label=displayTitle(record)||"ＣＧ "+(i+1);thumb.title=label;
  thumb.setAttribute("aria-label","查看 "+label+(record.photos.length>1?" 第 "+(photoIndex+1)+" 張":""));
  if(photo){const img=make("img");img.src=photo.url;img.alt="";img.loading="lazy";img.draggable=false;thumb.append(img);}
  else thumb.append(make("span","cg-empty-thumb",CATEGORIES.cg.glyph));
  strip.append(thumb);
 });
 function select(i){
  index=i;const {record,photo}=entries[index];
  detailId=record.id;activeWork=group?.id??record.workId;updateHash();
  meta.replaceChildren();
  meta.append(galleryTitle(record));
  image.hidden=!photo;emptyImage.hidden=!!photo;download.hidden=!photo;
  if(photo){originalLoader.show(photo.url,photo.caption||displayTitle(record)||"ＣＧ",neighboringOriginals(entries.map(e=>e.photo),index));updateDownloadButton(download,photo);}
  else{originalLoader.clear();image.alt="";}
  count.textContent=(index+1)+" / "+entries.length;
  selectThumbnail(strip,index);
  info.replaceChildren();
  md(caption,cgLabel(record.fields.summary||photo?.caption),true);caption.scrollTop=0;caption.tabIndex=caption.scrollHeight>caption.clientHeight?0:-1;
  const related=records.filter(x=>record.links.includes(x.id)||x.links.includes(record.id));
  if(related.length){const section=make("section","detail-section"),list=make("div","relation-links");section.append(make("h2","","關聯資料"));for(const x of related)list.append(button([displayTitle(x),titleFor(x)].filter(Boolean).join(" · "),"",()=>openRecord(x.id)));section.append(list);info.append(section);}
 }
 const nav=installPhotoNavigation(image,step,{keyboardTarget:gallery,autoHint:false});nav.setCount(entries.length);
 if(entries.length>1){const pager=createWheelPager(step);bindPhotoWheel(image,pager);installThumbnailDrag(strip);}
 select(index);
}
function detailGallery(r,compact=false){
 const gallery=make("div",compact?"detail-gallery-strip":"detail-images");
 if(compact){gallery.setAttribute("role","group");gallery.setAttribute("aria-label","照片收錄");}
 r.photos.forEach((p,i)=>{
  const b=button("","detail-photo",()=>viewer(r,i));
  b.setAttribute("aria-label","查看第 "+(i+1)+" 張照片"+(r.kind!=="characters"&&p.caption?"："+p.caption:""));
  if(compact)b.append(cover(p,""));
  else{
   const img=make("img");img.src=p.url;img.alt=p.caption||r.title;img.loading="lazy";b.append(img);
  }
  if(r.kind!=="characters"&&p.caption)b.append(make("span","",p.caption));gallery.append(b);
 });
 return gallery;
}
function sceneGallery(r){
 const gallery=make("section","scene-gallery"),stage=make("div","scene-stage"),image=make("img","scene-image");
 gallery.setAttribute("aria-label","場景圖片");
 const strip=make("div","viewer-thumbnails"),foot=make("div","scene-photo-foot"),caption=make("div","scene-caption");
 caption.setAttribute("aria-live","polite");
 if(!r.photos.length){
  stage.append(make("div","cg-no-image"));gallery.append(stage,caption,strip,foot);
  return gallery;
 }
 let index=0;
 const step=delta=>select(wrapPhotoIndex(index,delta,r.photos.length));
 const arrow=label=>{
  const b=button("","photo-nav",null);b.setAttribute("aria-label",label);return b;
 };
 image.draggable=false;stage.append(arrow("上一張"),image,arrow("下一張"));
 const originalLoader=createOriginalImageLoader(image);
 const download=button("","subtle",()=>downloadImage(r.photos[index],image,displayTitle(r)));
 foot.append(download);gallery.append(stage,caption,strip,foot);
 function select(i){
  index=i;const p=r.photos[index];originalLoader.show(p.url,p.caption||displayTitle(r),neighboringOriginals(r.photos,index));
  caption.textContent=p.caption||"";caption.scrollTop=0;caption.tabIndex=caption.scrollHeight>caption.clientHeight?0:-1;updateDownloadButton(download,p);
  selectThumbnail(strip,index);
 }
 mountThumbnails(strip,r.photos,select);select(0);
 const nav=installPhotoNavigation(image,step,{keyboardTarget:gallery,autoHint:false});
 nav.setCount(r.photos.length);
 if(r.photos.length>1){
  const pager=createWheelPager(step);
  bindPhotoWheel(image,pager);
  installThumbnailDrag(strip);
 }
 return gallery;
}
function render(){if(!authorized||sortScope!==directoryScope())exitDirectorySort();closeFloatingMenu();if(pageTurn)pageTurn.cancel();nav();content.replaceChildren();
 if(!loaded){content.append(loadError?empty("圖鑑暫時無法載入",loadError,()=>location.reload(),"重新整理"):make("div","loading","正在載入圖鑑…"));return;}
 if(detailId){const r=records.find(x=>x.id===detailId);if(r){detail(r);return;}detailId="";}
 if(kind==="home"&&!query.trim())home();else directory();
}

function field(label,name,value,long=false){
 const wrap=make(long?"div":"label","field"+(long?" full":""));
 if(!long)wrap.append(make("span","",label));
 const input=make(long?"textarea":"input");input.name=name;input.value=value||"";input.spellcheck=false;input.maxLength=long?24000:160;wrap.append(input);
 if(long){input.rows=8;input.setAttribute("aria-label",label);createMarkdownEditor(input);}
 return wrap;
}
function sceneBriefField(value,signal){
 const wrap=make("div","field scene-brief-field"),input=make("textarea");
 input.name="summary";input.value=value||"";input.maxLength=24000;input.rows=1;input.setAttribute("aria-label","簡介");
 wrap.append(make("span","","簡介"),input);createMarkdownEditor(input,{signal});return wrap;
}
function cgField(label,name,value,long,controls,signal){
 const wrapper=make("div","field cg-symbol-field"+(long?" full":"")),caption=make("span","",label),input=make(long?"textarea":"input");
 input.id="cg-field-"+name;input.name=name;input.value=value||"";input.maxLength=long?24000:160;input.spellcheck=false;input.setAttribute("aria-label",label);if(long)input.rows=5;
 const box=make("div","cg-symbol-input-wrap"+(long?" multiline":""));box.append(input);wrapper.append(caption,box);
 const editor=createMarkdownEditor(input,{symbols:true,singleLine:!long,signal});
 const toggle=button("♡","cg-symbol-toggle",()=>{}),panel=make("div","cg-symbol-picker");
 panel.id="cg-symbols-"+name;panel.hidden=true;toggle.setAttribute("aria-controls",panel.id);toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","插入"+label+"顏文字");
 box.append(toggle);wrapper.append(panel);controls.push({wrapper,source:input,toggle,panel,editor});return wrapper;
}
function cgWorkField(selected){
 const wrap=make("div","field"),label=make("span","","所屬作品"),row=make("div","cg-work-select-row"),select=make("select");select.name="workId";select.id="cg-work-select";select.setAttribute("aria-label","所屬作品");workOptions(select,selected);
 const add=button("+","subtle cg-work-add",()=>openWorkDialog(select));add.setAttribute("aria-label","新增作品");row.append(select,add);enhanceSelect(select,{signal:symbolController.signal});wrap.append(label,row);return wrap;
}
function cgCategoryField(value){
 value=cgLabel(value);
 const wrap=make("div","field"),select=make("select"),custom=make("input");select.name="subtitle";select.setAttribute("aria-label","ＣＧ 類別");const values=[...new Set([...CG_CATEGORIES,...records.filter(x=>x.kind==="cg").map(cgCategory).filter(Boolean),value].filter(Boolean))];
 options(select,[["","未分類"],...values.map(x=>[x,x]),["__custom__","新增自訂類別"]],value||"");
 custom.name="subtitleCustom";custom.maxLength=160;custom.setAttribute("aria-label","自訂 ＣＧ 類別");custom.hidden=true;
 select.onchange=()=>{custom.hidden=select.value!=="__custom__";custom.required=!custom.hidden;if(!custom.hidden)custom.focus();};wrap.append(make("span","","ＣＧ 類別"),select,custom);enhanceSelect(select,{signal:symbolController.signal});return wrap;
}
let workDialogTarget=null,editingWork=null;
function openWorkDialog(select=null,workId=null){
 if(sortScope!==null){exitDirectorySort();render();}
 if(!authorized)return;
 closeFloatingMenu();workDialogTarget=select;editingWork=cgWorks.find(w=>w.id===workId)||null;
 const form=$("#cg-work-form");form.reset();
 $("#cg-work-error").textContent="";
 $("#cg-work-title").textContent=editingWork?"編輯作品":"新增 ＣＧ 作品";
 form.elements.title.value=editingWork?.title||"";
 form.elements.title.disabled=false;$("#cg-work-image").disabled=false;
 $("#cg-work-delete").hidden=!editingWork;
 $("#cg-work-upload-text").textContent=editingWork?"更換封面":"選擇封面";
 $("#cg-work-preview").hidden=true;$("#cg-work-preview").replaceChildren();
 if(editingWork){
  const image=groupCGWorks(cgWorks,records).find(w=>w.id===workId)?.cover;
  if(image){$("#cg-work-preview").append(cover(image,""));$("#cg-work-preview").hidden=false;}
 }
 $("#cg-work-save").textContent=editingWork?"儲存":"建立作品";
 $("#cg-work-dialog").showModal();
}
$("#cg-work-delete").onclick=()=>{if(editingWork)deleteWork(editingWork,$("#cg-work-delete"));};
// Native cursors remain visible during and immediately after an OS picker.
 // Restore the small raster feather only after the user moves the mouse again.
const cursorRoot=document.documentElement;
let pickerCursorTimer=0,pickerOpen=false;
function restoreFeatherCursor(e){
 if(e.pointerType==="touch")return;
 window.removeEventListener("pointermove",restoreFeatherCursor);
 cursorRoot.classList.remove("picker-native");
}
function beginPickerCursor(){
 if(!window.matchMedia("(any-pointer:fine)").matches)return;
 clearTimeout(pickerCursorTimer);window.removeEventListener("pointermove",restoreFeatherCursor);
 pickerOpen=true;cursorRoot.classList.add("picker-native");
}
function refreshPickerCursor(){
 if(!cursorRoot.classList.contains("picker-native"))return;
 pickerOpen=false;
 clearTimeout(pickerCursorTimer);window.removeEventListener("pointermove",restoreFeatherCursor);
 pickerCursorTimer=setTimeout(()=>window.addEventListener("pointermove",restoreFeatherCursor),200);
}
window.addEventListener("focus",()=>{if(pickerOpen)refreshPickerCursor();});
for(const input of [$("#photo-input"),$("#cg-work-image"),$("#persona-input")]){
 input.addEventListener("click",beginPickerCursor);
 input.addEventListener("change",refreshPickerCursor);
 input.addEventListener("cancel",refreshPickerCursor);
}
$("#cg-work-image").onchange=e=>{
 const file=e.target.files[0];if(!file)return;
 const src=URL.createObjectURL(file),preview=$("#cg-work-preview"),image=cover({url:src},"");
 const img=image.querySelector("img");img.loading="eager";img.onload=img.onerror=()=>URL.revokeObjectURL(src);
 preview.replaceChildren(image);preview.hidden=false;
};
async function uploadOriginal(file,onProgress=()=>{}){
 const original=await prepareCharacterPhoto(file);
 return new Promise((resolve,reject)=>{
  const xhr=new XMLHttpRequest();
  xhr.open("POST","/api/photos");xhr.setRequestHeader("X-Archive-Client","1");xhr.setRequestHeader("Content-Type",original.type);
  xhr.upload.onprogress=e=>onProgress(e.loaded);
  xhr.onload=()=>{try{const out=JSON.parse(xhr.responseText);if(xhr.status<200||xhr.status>=300)throw Error(out.error||"圖片上傳失敗。");onProgress(original.size);resolve(out);}catch(err){reject(err);}};
  xhr.onerror=xhr.onabort=()=>reject(Error("圖片上傳中斷，請再試一次。"));
  xhr.send(original);
 });
}
function updateUploadProgress(id,loaded,total,completed=0,count=1){
 const el=$(id);el.hidden=false;
 const percent=total?Math.min(100,Math.floor(loaded/total*100)):0;
 el.querySelector("progress").value=percent;
 el.querySelector("span").textContent=percent===100&&completed<count?"傳輸完成，正在儲存…":"上傳 "+completed+" / "+count+" 張 · "+percent+"%";
}
function clearUploadProgress(id){$(id).hidden=true;}
async function uploadSelected(files,onBatch){
 updateUploadProgress("#editor-upload-progress",0,files.reduce((n,f)=>n+f.size,0),0,files.length);
 try{
  const failures=await uploadInOrder(files,uploadOriginal,onBatch,(...progress)=>updateUploadProgress("#editor-upload-progress",...progress));
  if(failures.length)throw Error(failures.map(f=>f.name+"："+f.error).join("；"));
 }finally{clearUploadProgress("#editor-upload-progress");}
}
$("#cg-work-form").onsubmit=async e=>{
 e.preventDefault();if(workDialogBusy)return;
 const file=$("#cg-work-image").files[0],title=e.target.elements.title.value;
 workDialogBusy=true;const controls=e.target.querySelectorAll("button, input");controls.forEach(b=>b.disabled=true);
 $("#cg-work-error").textContent="";
 try{
  const cover=file?{id:(await uploadOriginal(file,loaded=>updateUploadProgress("#work-upload-progress",loaded,file.size))).id}:null;
  let created;
  if(editingWork)await api("/api/cg-works/"+editingWork.id,"PUT",{title,...(file?{cover}:{})});
  else created=await api("/api/cg-works","POST",{title,cover});
  cgWorks=(await api("/api/cg-works")).works;
  $("#cg-work-dialog").close();
  if(created&&workDialogTarget?.isConnected){
   workOptions(workDialogTarget,created.id);workDialogTarget.dispatchEvent(new Event("input",{bubbles:true}));
  }else{
   if(created){query="";page=1;syncControls();}render();
  }
  notify(created?"已建立作品。":"作品已儲存。");
 }catch(err){$("#cg-work-error").textContent=err.message||"儲存失敗。";}
 finally{clearUploadProgress("#work-upload-progress");workDialogBusy=false;controls.forEach(b=>b.disabled=false);}
};
function editor(k,r=null){
 if(!authorized)return;
 closeFloatingMenu();
 symbolController?.abort();symbolController=new AbortController();const symbolControls=[];
 editing={kind:k,id:r?.id||null,updatedAt:r?.updatedAt,originalFields:{...(r?.fields||{})}};editPhotos=(r?.photos||[]).map(x=>({...x,galleryFrame:x.galleryFrame?{...x.galleryFrame}:undefined}));editPersonaPhotos=(r?.personaPhotos||[]).map(x=>({...x}));editLinks=new Set(r?.links||[]);dirty=false;
 $("#editor-title").classList.toggle("cg-label",k==="cg");
 $("#editor-title").textContent=(r?"編輯":"新增")+CATEGORIES[k].label;
 const fields=$("#fields");fields.replaceChildren();const title=k==="cg"?cgField("ＣＧ 名稱","title",r?.title,false,symbolControls,symbolController.signal):field(k==="characters"?"姓名":"名稱","title",r?.title);title.querySelector("input").required=k!=="cg";
 const grid=make("div","field-grid"+(k==="scenes"?" scene-field-grid":"")),longFields=[];
 if(k==="cg")grid.append(cgWorkField(r?.workId??activeWork??""));else{
  // One companion field (such as world subtitle) pairs with the title.
  // With two companion fields, leave the title full-width and pair the companions.
  const shortCount=CATEGORIES[k].fields.filter(([, ,long])=>!long).length;
  if(k!=="characters"&&k!=="scenes"&&shortCount!==1)title.classList.add("full");
  grid.append(title);
 }
 for(const [key,label,long] of CATEGORIES[k].fields){
  if(k==="scenes"&&key==="summary"){grid.append(sceneBriefField(r?.fields[key],symbolController.signal));continue;}
  const multi=k==="characters"&&(key==="alias"||key==="role");
  const wrapper=k==="cg"?(long?cgField("圖片說明",key,r?.fields[key],true,symbolControls,symbolController.signal):cgCategoryField(r?.fields[key])):multi?characterMultiField(document,key,label,r?.fields[key]):field(label,key,r?.fields[key],!!long);
  if(long)longFields.push({name:key,label,wrapper});else grid.append(wrapper);
 }
 fields.append(grid);if(k==="cg"){fields.append(title);for(const entry of longFields)fields.append(entry.wrapper);mountCGSymbolPickers($("#editor-form"),symbolControls,records.filter(x=>x.kind==="cg").map(x=>({title:x.title,description:x.fields.summary})),symbolController.signal);}else mountEditorTextTabs(fields,longFields);
 $("#editor-photos").hidden=!PHOTO_KINDS.has(k);
 $("#editor-photos").classList.toggle("cg-single-photo-section",k==="cg");$("#editor-photos-heading").textContent=k==="cg"?"ＣＧ 照片":"圖片";
 $("#photo-input").multiple=k!=="cg";$("#photo-input-label").textContent=k==="cg"?"＋ 選擇照片":"加入圖片";

 if(PHOTO_KINDS.has(k))renderPhotos();
 else{photoSorter?.cancel();photoSorter=null;$("#photo-list").replaceChildren();}
 $("#editor-persona-photos").hidden=k!=="characters";
 if(k==="characters")renderPersonaPhotos();else{personaSorter?.cancel();personaSorter=null;$("#persona-photo-list").replaceChildren();}
 $("#delete-button").hidden=!r;$("#editor-error").textContent="";
 const dialog=$("#editor-dialog"),body=dialog.querySelector(".editor-body");
 // Measure the opening size once, then keep the modal stable while rows/photos grow.
 dialog.style.removeProperty("--editor-open-height");
 dialog.showModal();
 const height=dialog.getBoundingClientRect().height;
 if(height>0)dialog.style.setProperty("--editor-open-height",height+"px");
 body.scrollTop=0;
}
let photoSorter=null,personaSorter=null;
function updateCGFrameTitle(){
 const title=$("#cg-field-title")?.value||"";
 $("#photo-list").querySelectorAll(".cg-preview-title").forEach(label=>paintCGPreviewTitle(label,cgLabel(title)));
}
function renderCGPhotos(target){
 target.classList.remove("compact-photo-grid","portrait-photo-grid");target.classList.add("cg-single-photo-list");
 $("#photo-input-label").textContent=editPhotos.length?"更換照片":"＋ 選擇照片";

 editPhotos.forEach((p,i)=>{
  const section=make("section","cg-frame-editor"),head=make("div","cg-frame-head"),tools=make("div","photo-card-actions"),preview=cover(p,"");
  head.append(make("span","",editPhotos.length>1?"縮圖取景 "+(i+1):"縮圖取景"),tools);
  mountPhotoFrame(preview,p,tools,()=>{dirty=true;});
  const remove=button("×","subtle photo-remove",()=>{if(busy)return;editPhotos.splice(i,1);dirty=true;renderPhotos();});remove.setAttribute("aria-label","移除 ＣＧ 照片");tools.append(remove);
  preview.classList.add("cg-frame-preview");
  section.append(head,preview,make("div","cg-preview-title"));target.append(section);
 });
 updateCGFrameTitle();
}
function renderPhotos(){
 const target=$("#photo-list"),portrait=editing.kind==="characters";
 photoSorter?.cancel();photoSorter=null;target.replaceChildren();
 if(editing.kind==="cg"){renderCGPhotos(target);return;}
 target.classList.remove("cg-single-photo-list");target.classList.add("compact-photo-grid");target.classList.toggle("portrait-photo-grid",portrait);
 editPhotos.forEach((p,i)=>{
  const tile=make("div","photo-edit"+(portrait?" character-photo-edit":" landscape-photo-edit")),preview=cover(p,"",portrait);
  const frame=make("div","photo-preview-stack"),tools=make("div","photo-overlay-actions");
  frame.append(preview,tools);tile.append(frame);
  if(i===0)frame.append(make("span","photo-cover-label","封面"));
  const remove=button("×","subtle photo-remove",()=>{if(busy)return;editPhotos.splice(i,1);dirty=true;renderPhotos();});remove.setAttribute("aria-label","移除第 "+(i+1)+" 張照片");
  tools.append(remove);
  const handle=button("⠿","subtle photo-sort-handle",()=>{});
  handle.dataset.photoSortHandle="";handle.setAttribute("aria-label","拖曳第 "+(i+1)+" 張照片調整順序");handle.title="拖曳排序";handle.disabled=editPhotos.length<2;
  frame.append(handle);
  if(portrait){
   mountPhotoFrame(preview,thumbnailFrame(p),tools,()=>{dirty=true;});
  }else{
   // Scenes have no crop interaction. A matching reset control only resets
   // a non-default frame left over from previous data.
   const reset=button("↻","subtle scene-photo-reset",()=>{if(busy)return;p.frameX=50;p.frameY=50;p.frameZoom=100;delete p.galleryFrame;dirty=true;renderPhotos();});
   reset.setAttribute("aria-label","恢復預設");reset.title="恢復預設";
   reset.disabled=(p.frameX??50)===50&&(p.frameY??50)===50&&(p.frameZoom??100)===100;
   tools.append(reset);
   const controls=make("div","photo-control"),caption=make("input");
   caption.setAttribute("aria-label","第 "+(i+1)+" 張照片說明");caption.className="photo-caption";caption.placeholder="照片說明";caption.maxLength=300;caption.spellcheck=false;caption.value=p.caption||"";caption.oninput=()=>{p.caption=caption.value;dirty=true;};
   controls.append(caption);tile.append(controls);
  }
  target.append(tile);
 });
 photoSorter=mountPhotoCardSort(target,editPhotos,()=>{dirty=true;renderPhotos();},{canSort:()=>!busy});
}
function renderPersonaPhotos(){
 const target=$("#persona-photo-list");personaSorter?.cancel();target.replaceChildren();
 $("#persona-photo-count").textContent=editPersonaPhotos.length+" / 2 張";
 editPersonaPhotos.forEach((p,i)=>{
  const tile=make("div","photo-edit persona-photo-edit"),img=cover(p,"",false);img.classList.add("persona-cover");
  const frame=make("div","persona-upload-frame"),actions=make("div","persona-photo-actions");
  const handle=button("⠿","subtle photo-sort-handle",()=>{});handle.dataset.photoSortHandle="";handle.title="拖曳排序";handle.setAttribute("aria-label","拖曳第 "+(i+1)+" 張人素照片");handle.disabled=editPersonaPhotos.length<2;
  const remove=button("×","subtle photo-remove",()=>{if(busy)return;editPersonaPhotos.splice(i,1);dirty=true;renderPersonaPhotos();});remove.setAttribute("aria-label","移除第 "+(i+1)+" 張人素照片");
  actions.append(handle,remove);frame.append(img,actions);tile.append(frame);target.append(tile);
 });
 personaSorter=mountPhotoCardSort(target,editPersonaPhotos,()=>{dirty=true;renderPersonaPhotos();},{canSort:()=>!busy});
}
$("#persona-input").onchange=async e=>{
 const files=[...e.target.files];e.target.value="";
 if(busy||editing?.kind!=="characters"||!files.length)return;
 if(editPersonaPhotos.length+files.length>2){$("#editor-error").textContent="人素照片最多 2 張。";return;}
 if(files.some(f=>!["image/gif","image/png"].includes(f.type)||f.size>100*1024||!f.size)){$("#editor-error").textContent="請選擇 100 KB 以內的 GIF 或 PNG 人素照片。";return;}
 setBusy(true);$("#editor-error").textContent="";
 try{await uploadSelected(files,batch=>{editPersonaPhotos.push(...batch);dirty=true;renderPersonaPhotos();});}
 catch(err){$("#editor-error").textContent=err.message||"人素照片上傳失敗。";}
 finally{setBusy(false);}
};
function setBusy(value){busy=value;$("#save-button").disabled=value;$("#delete-button").disabled=value;$("#photo-input").disabled=value;$("#persona-input").disabled=value;$("#save-button").textContent=value?"處理中…":"儲存";}
$("#editor-form").addEventListener("input",e=>{dirty=true;if(editing?.kind==="cg"&&e.target.name==="title")updateCGFrameTitle();});
$("#photo-input").onchange=async e=>{if(busy||!editing){e.target.value="";return;}const input=e.target,files=[...input.files];input.value="";
 if(!files.length)return;const single=editing.kind==="cg";
 if(single&&(files.length!==1||editPhotos.length>1)){$("#editor-error").textContent=editPhotos.length>1?"請先將舊 ＣＧ 照片移除至一張，再更換圖片。":"每筆 ＣＧ 限選一張照片。";return;}
 if(!single&&editPhotos.length+files.length>20){$("#editor-error").textContent="每筆最多 20 張圖片。";return;}
 setBusy(true);$("#editor-error").textContent="";
 try{await uploadSelected(files,batch=>{if(single)editPhotos=batch;else editPhotos.push(...batch);dirty=true;renderPhotos();});}catch(err){$("#editor-error").textContent=err.message||"圖片上傳失敗。";}finally{setBusy(false);}
};
$("#editor-form").onsubmit=async e=>{e.preventDefault();if(busy)return;const fd=new FormData(e.target),fields={...editing.originalFields};for(const [key] of CATEGORIES[editing.kind].fields)fields[key]=String(fd.get(key)||"");if(editing.kind==="cg"&&fields.subtitle==="__custom__")fields.subtitle=cgLabel(fd.get("subtitleCustom")).trim();
 if(editing.kind==="cg"&&cgLabel(editing.originalFields.subtitle)===fields.subtitle&&editing.originalFields.subtitle!==undefined)fields.subtitle=editing.originalFields.subtitle;
 setBusy(true);$("#editor-error").textContent="";
 try{const result=await api("/api/records"+(editing.id?"/"+editing.id:""),editing.id?"PUT":"POST",{kind:editing.kind,title:fd.get("title"),...(editing.kind==="cg"?{workId:String(fd.get("workId")||"")} : {}),fields,links:[...editLinks],...(editing.kind==="characters"?{personaPhotos:editPersonaPhotos.map(({id})=>({id}))}:{}),photos:PHOTO_KINDS.has(editing.kind)?editPhotos.map(({id,caption,frameX,frameY,frameZoom,galleryFrame})=>({id,caption,frameX,frameY,frameZoom,galleryFrame})):[],updatedAt:editing.updatedAt});
 dirty=false;$("#editor-dialog").close();await refresh();if(detailId)detailId=result.id;else if(!query&&kind!==editing.kind){kind=editing.kind;page=1;detailId="";activeWork=null;activeCGCategory=null;}
 if(editing.kind==="cg"){
  const selected=String(fd.get("workId")||"");
  if(activeWork!==selected){navStack=[];page=1;query="";activeWork=selected;activeCGCategory=null;syncControls();}
 }
 render();updateHash();notify("資料已儲存。");}
 catch(err){$("#editor-error").textContent=err.message;}finally{setBusy(false);}
};
$("#delete-button").onclick=async()=>{if(busy||!editing.id||!confirm("確定刪除這筆資料及其圖片？此動作無法復原。"))return;setBusy(true);try{await api("/api/records/"+editing.id,"DELETE");dirty=false;$("#editor-dialog").close();await refresh();if(detailId===editing.id){detailId="";navStack=navStack.filter(s=>s.kind==="cg"&&!s.detailId&&s.activeWork===null);}render();updateHash();notify("資料已刪除。");}catch(e){$("#editor-error").textContent=e.message;}finally{setBusy(false)}};
function closeDialog(d){if(d.id==="cg-work-dialog"&&workDialogBusy)return;if(d.id==="editor-dialog"){if(busy)return;if(dirty&&!confirm("尚未儲存變更，確定離開？"))return;dirty=false;}d.close();}
for(const b of document.querySelectorAll("[data-close]"))b.onclick=()=>closeDialog(b.closest("dialog"));
function onBackdrop(dialog,e){
 const r=dialog.getBoundingClientRect();
 return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);
}
for(const dialog of document.querySelectorAll("dialog")){
 let startedOutside=false;
 dialog.addEventListener("pointerdown",e=>{startedOutside=e.isPrimary&&e.button===0&&onBackdrop(dialog,e);});
 dialog.addEventListener("pointercancel",()=>{startedOutside=false;});
 dialog.addEventListener("click",e=>{
  const close=startedOutside&&onBackdrop(dialog,e);
  startedOutside=false;
  if(close&&dialog.open)closeDialog(dialog);
 });
 dialog.addEventListener("close",()=>{startedOutside=false;});
}
$("#editor-dialog").addEventListener("close",()=>{symbolController?.abort();symbolController=null;photoSorter?.cancel();photoSorter=null;personaSorter?.cancel();personaSorter=null;});
$("#editor-dialog").addEventListener("cancel",e=>{e.preventDefault();closeDialog(e.target);});
$("#cg-work-dialog").addEventListener("cancel",e=>{e.preventDefault();closeDialog(e.target);});

function mountThumbnails(strip,photos,select,portrait=false){
 strip.classList.toggle("portrait-thumbnails",portrait);
 strip.replaceChildren();strip.hidden=photos.length<2;
 if(strip.hidden)return;
 photos.forEach((p,i)=>{
  const thumb=button("","viewer-thumbnail",()=>select(i));
  thumb.setAttribute("aria-label","查看第 "+(i+1)+" 張照片");
  const img=make("img");img.src=p.url;img.alt="";img.loading="lazy";img.draggable=false;if(portrait)applyPhotoFrame(img,p);thumb.append(img);strip.append(thumb);
 });
}
function selectThumbnail(strip,index){
 Array.from(strip.children).forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)));
 const active=strip.children[index];if(!active||!strip.clientWidth)return;
 const bounds=strip.getBoundingClientRect(),rect=active.getBoundingClientRect();
 if(rect.left<bounds.left)strip.scrollLeft+=rect.left-bounds.left-3;
 else if(rect.right>bounds.right)strip.scrollLeft+=rect.right-bounds.right+3;
}
const viewerOriginalLoader=createOriginalImageLoader($("#viewer-image"));
function viewer(r,i,persona=false){
 if(!r.photos.length)return;viewerPhotos=r.photos;viewerIndex=i;viewerTitle=displayTitle(r);wheel.reset();photoNav.reset();
 $("#viewer").classList.toggle("character-viewer",r.kind==="characters");$("#viewer").classList.toggle("persona-viewer",persona);
 mountThumbnails($("#viewer-thumbnails"),viewerPhotos,i=>{viewerIndex=i;showPhoto();},r.kind==="characters"&&!persona);showPhoto();$("#viewer").showModal();selectThumbnail($("#viewer-thumbnails"),viewerIndex);
}
function showPhoto(){
 const p=viewerPhotos[viewerIndex];if(!p)return;
 viewerOriginalLoader.show(p.url,p.caption||viewerTitle||"ＣＧ",neighboringOriginals(viewerPhotos,viewerIndex));$("#viewer-count").textContent=(viewerIndex+1)+" / "+viewerPhotos.length;
 const caption=$("#viewer-caption");caption.textContent=$("#viewer").classList.contains("character-viewer")?"":p.caption||"";caption.hidden=!caption.textContent;photoNav.setCount(viewerPhotos.length);
 updateDownloadButton($("#download-photo"),p);selectThumbnail($("#viewer-thumbnails"),viewerIndex);
}
function step(delta){if(viewerPhotos.length<2)return;viewerIndex=wrapPhotoIndex(viewerIndex,delta,viewerPhotos.length);showPhoto();}
const wheel=createWheelPager(step),photoNav=installPhotoNavigation($("#viewer-image"),step);
bindPhotoWheel($("#viewer-image"),wheel,()=>$("#viewer").open&&viewerPhotos.length>1);
$("#viewer").addEventListener("close",()=>{if(!$("#viewer").open){viewerOriginalLoader.clear();$("#viewer-thumbnails").replaceChildren();$("#viewer-thumbnails").hidden=true;}});
$("#download-photo").onclick=()=>downloadImage(viewerPhotos[viewerIndex],$("#viewer-image"),viewerTitle);
function updateDownloadButton(control,p){
 const available=p?.originalAvailable===true;
 control.disabled=!available;
 control.textContent=available?"下載原圖":"原圖未存於 R2";
 control.title=available?"下載 R2 未壓縮原檔":"此舊圖沒有保留 R2 原檔，需重新上傳。";
}
function downloadImage(p,img,title){
 if(!p?.id||p.originalAvailable!==true)return;
 const ext=photoExtension(p.mime),a=make("a");
 a.href="/api/photos/"+encodeURIComponent(p.id)+"/original?"+new URLSearchParams({name:p.caption||title||"圖鑑圖片"});a.download=(p.caption||title||"圖鑑圖片").replace(/[\\/:*?"<>|]/g,"_")+(ext?"."+ext:"");
 a.click();
}
function loginDialog(){if(!configured)$("#login-note").textContent="尚未設定編輯密碼及工作階段密鑰，請先完成 Cloudflare Secrets 設定。";else $("#login-note").textContent="";$("#login-note").hidden=configured;$("#login-error").textContent="";$("#login-form").reset();$("#login-dialog").showModal();}
$("#manage").onclick=async()=>{if(!authorized){loginDialog();return;}try{await api("/api/logout","POST");authorized=false;syncControls();render();updateHash();notify("已登出管理。");}catch(e){notify(e.message,true)}};
$("#login-form").onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector("[type=submit]");b.disabled=true;try{await api("/api/login","POST",{password:new FormData(e.target).get("password")});authorized=true;$("#login-dialog").close();syncControls();render();updateHash();notify("已登入管理模式。");}catch(err){$("#login-error").textContent=err.message;}finally{b.disabled=false;}};
$("#search").oninput=e=>{query=e.target.value;detailId="";page=1;render();updateHash();};
$(".brand").onclick=e=>{e.preventDefault();navigate("home");};
window.addEventListener("hashchange",()=>{const wasWelcome=$(".archive-shell").classList.contains("is-welcome"),p=new URLSearchParams(location.hash.slice(1)),willWelcome=!p.has("id")&&(!p.has("tab")||p.get("tab")==="home");transitionPage(()=>{parseHash();navStack=[];syncControls();render();window.scrollTo({top:0,behavior:"instant"});},willWelcome?-1:1,wasWelcome||willWelcome);});
initScrollButtons($("#top-button"),$("#bottom-button"));
window.addEventListener("beforeunload",e=>{if(dirty||sortDraft?.changed&&!sortSaving){e.preventDefault();e.returnValue="";}});
async function init(){
 // Reload (F5, Ctrl+R, or the browser refresh button) always opens the entrance.
 // Fresh visits to shared links still open their intended records and the login session is preserved.
 const navigation=performance.getEntriesByType?.("navigation")?.[0];
 const reloaded=navigation?navigation.type==="reload":performance.navigation?.type===1;
 if(reloaded){history.scrollRestoration="manual";history.replaceState(history.state,"","#home");}
 const editRequested=location.hash==="#edit"||new URLSearchParams(location.hash.slice(1)).get("edit")==="1";
 try{const [session]=await Promise.all([api("/api/session"),refresh()]);configured=session.configured;authorized=session.authorized;parseHash();syncControls();render();if(reloaded)window.scrollTo({top:0,behavior:"instant"});if(editRequested&&!authorized)loginDialog();}
 catch(e){loadError=e.message;render();notify(loadError,true);}
 finally{document.documentElement.classList.remove("is-booting");}
}
nav();init();
