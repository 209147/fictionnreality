// Keep the existing image element (and its navigation handlers), but never
// reveal an outgoing bitmap while a new original is being decoded.
export function createOriginalImageLoader(image,{ImageCtor=Image,documentRef=image.ownerDocument,canPreload=()=>!globalThis.navigator?.connection?.saveData}={}){
 const status=documentRef.createElement("span");status.className="original-image-status";status.setAttribute("role","status");status.hidden=true;image.before(status);
 const prefetched=new Map();let revision=0,selected="",ready=false;
 function explain(text){status.textContent=text;status.hidden=!text;}
 function preload(url){
  if(!url||prefetched.has(url)||!canPreload())return;
  const next=new ImageCtor();next.decoding="async";next.fetchPriority="low";next.src=url;
  prefetched.set(url,next);
  // Keep only a small moving window rather than every full-resolution image.
  while(prefetched.size>3){const [key,old]=prefetched.entries().next().value;prefetched.delete(key);if(!old.complete)old.removeAttribute?.("src");}
  next.decode?.().catch(()=>{if(prefetched.get(url)===next)prefetched.delete(url);});
 }
 function clear(){revision++;selected="";ready=false;image.classList.add("original-image-pending");image.classList.remove("original-image-ready");image.removeAttribute("src");explain("");}
 async function show(url,alt="",near=[]){
  if(!url){clear();return false;}
  image.alt=alt;
  if(selected===url&&ready)return true;
  const token=++revision;selected=url;ready=false;
  image.classList.remove("original-image-ready");image.classList.add("original-image-pending");explain("載入圖片中…");
  if(image.getAttribute("src")!==url){image.removeAttribute("src");image.src=url;}
  try{
   if(image.decode)await image.decode();
   else if(!image.complete)await new Promise((resolve,reject)=>{image.addEventListener("load",resolve,{once:true});image.addEventListener("error",reject,{once:true});});
   if(token!==revision||selected!==url)return false;
   if(!image.naturalWidth)throw Error("image unavailable");
   ready=true;image.classList.remove("original-image-pending");image.classList.add("original-image-ready");explain("");
   near.forEach(preload);
   return true;
  }catch{
   if(token===revision){image.removeAttribute("src");explain("圖片載入失敗，請再試一次。");image.classList.add("original-image-pending");}
   return false;
  }
 }
 return {show,clear};
}
export function neighboringOriginals(photos,index){
 if(photos.length<2)return [];
 return [...new Set([photos[(index+1)%photos.length]?.url,photos[(index+photos.length-1)%photos.length]?.url].filter(Boolean))];
}
