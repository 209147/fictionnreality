import {fail} from "./auth.js";
import {validatePhoto} from "./photos.js";

const MAX_BYTES=30_000_000;
const TYPES=new Set(["image/jpeg","image/png","image/webp","image/gif"]);
export const R2_MARKER="r2:";
export function objectKey(id){return "photos/"+id;}
export function originalBucket(env){if(!env.IMAGES)fail(503,"圖片儲存空間 IMAGES 尚未綁定。");return env.IMAGES;}
function validSignature(bytes,mime){
 const ascii=(start,end)=>String.fromCharCode(...bytes.subarray(start,end));
 return mime==="image/jpeg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:
 mime==="image/png"?bytes[0]===137&&ascii(1,8)==="PNG\r\n\x1a\n":
 mime==="image/gif"?["GIF87a","GIF89a"].includes(ascii(0,6)):
 mime==="image/webp"?ascii(0,4)==="RIFF"&&ascii(8,12)==="WEBP":false;
}
export async function readOriginal(req){
 const mime=(req.headers.get("Content-Type")||"").split(";")[0].trim().toLowerCase();
 if(!TYPES.has(mime))fail(415,"僅支援 JPG、PNG、WebP 或 GIF 圖片。");
 if(Number(req.headers.get("Content-Length")||0)>MAX_BYTES)fail(413,"原圖請小於 30 MB。");
 const reader=req.body?.getReader();if(!reader)fail(400,"沒有圖片資料。");
 const chunks=[];let size=0;
 while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();fail(413,"原圖請小於 30 MB。");}chunks.push(value);}
 if(size<12)fail(400,"圖片格式不正確。");
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 if(!validSignature(bytes,mime))fail(400,"圖片格式不正確。");
 return {id:crypto.randomUUID(),mime,bytes};
}
export function readLegacyUpload(body){
 const p=validatePhoto(body,{allowOriginal:true});if(!p.data)fail(400,"請選擇新的圖片。");
 return {id:p.id,mime:p.mime,bytes:Uint8Array.from(atob(p.data),c=>c.charCodeAt(0))};
}
export async function storeOriginal(env,p){
 await originalBucket(env).put(objectKey(p.id),p.bytes,{httpMetadata:{contentType:p.mime}});
 return R2_MARKER;
}
// Only delete an object after its database row has actually been removed.
export async function cleanupPhotos(env,rows){
 if(!env.IMAGES)return;
 for(const p of rows){
  if(p.payload!==R2_MARKER)continue;
  try{if(!await env.DB.prepare("SELECT id FROM fiction_photos WHERE id=?").bind(p.id).first())await env.IMAGES.delete(objectKey(p.id));}
  catch(e){console.warn("R2 cleanup failed",p.id,e?.message);}
 }
}
