import {fail,UUID} from "./auth.js";
const MAX_GIF_BYTES=102400,MAX_GIF_B64=Math.ceil(MAX_GIF_BYTES/3)*4,MAX_IMAGE_B64=1450000;
export function validatePhoto(photo,{allowOriginal=false}={}){
  if(!photo||typeof photo!=="object")fail(400,"圖片資料格式不正確。");
  if(photo.id){
    if(typeof photo.id!=="string"||!UUID.test(photo.id))fail(400,"圖片識別碼不正確。");
    return {id:photo.id};
  }
  const gif=photo.mime==="image/gif";
  if(!(allowOriginal?["image/jpeg","image/png","image/webp","image/gif"]:["image/webp","image/gif"]).includes(photo.mime)||typeof photo.data!=="string"||photo.data.length<(gif?16:24)||photo.data.length>(gif?MAX_GIF_B64:MAX_IMAGE_B64)||photo.data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(photo.data))fail(400,allowOriginal?"圖片須為容量限制內的 JPG、PNG、WebP 或 100KB 以內的 GIF。":"圖片必須為 WebP 或 100KB 以內的 GIF。");
  try{
    const header=atob(photo.data.slice(0,24));
    if(gif){if(!["GIF87a","GIF89a"].includes(header.slice(0,6)))throw new Error();const n=photo.data.length/4*3-(photo.data.endsWith("==")?2:photo.data.endsWith("=")?1:0);if(n>MAX_GIF_BYTES)throw new Error();}
    else if(photo.mime==="image/jpeg"){if(!header.startsWith("\xff\xd8\xff"))throw new Error();}
    else if(photo.mime==="image/png"){if(!header.startsWith("\x89PNG\r\n\x1a\n"))throw new Error();}
    else if(header.slice(0,4)!=="RIFF"||header.slice(8,12)!=="WEBP")throw new Error();
  }catch{fail(400,"圖片格式不正確。");}
  return {id:crypto.randomUUID(),mime:photo.mime,data:photo.data};
}
