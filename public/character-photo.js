// Upload the File itself: no canvas, Base64 conversion, resizing or recompression.
const IMAGE_TYPES=["image/jpeg","image/png","image/webp","image/gif"];
const MAX_ORIGINAL_BYTES=30_000_000;
export async function prepareCharacterPhoto(file){
  if(!IMAGE_TYPES.includes(file.type))throw Error("僅支援 JPG、PNG、WebP、GIF。");
  if(!file.size)throw Error("圖片檔案為空。");
  if(file.size>MAX_ORIGINAL_BYTES)throw Error("原圖請小於 30 MB。");
  return file;
}
export function photoExtension(mime){
  return {"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif"}[mime]||"";
}
