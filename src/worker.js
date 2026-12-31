import {HTTPError,secureHeaders,json,fail,configured,validSession,sessionCookie,checkMutation,parseJson,login,UUID} from "./auth.js";
import {R2_MARKER,objectKey,originalBucket,readOriginal,readLegacyUpload,storeOriginal,cleanupPhotos} from "./original-photos.js";
import {ensureSchema} from "./schema.js";

const LIMIT=20,PERSONA_LIMIT=2,PERSONA_MAX_BYTES=100*1024;
const PHOTO_KINDS=new Set(["characters","scenes","cg"]);
const KINDS=new Set(["characters","world","script","timeline","scenes","cg"]);
const FIELD_NAMES=new Set(["subtitle","genre","status","age","persona","residence","alias","role","appearance","personality","originalRole","awakening","trigger","originalFate","desire","actualFate","summary","description","rules","original","actual","time","location","relations","notes"]);
function text(v,max=24000){
  if(typeof v!=="string"||v.length>max)fail(400,"欄位格式或長度不正確。");
  return v.trim();
}
function id(v){if(typeof v!=="string"||!UUID.test(v))fail(400,"識別碼不正確。");return v;}
function parse(v, fallback){try{return JSON.parse(v)}catch{return fallback}}
function serialize(r){return {id:r.id,kind:r.kind,workId:r.work_id||"",title:r.title,fields:parse(r.fields,{}),links:parse(r.links,[]),position:r.position,updatedAt:r.updated_at,photos:[],...(r.kind==='characters'?{personaPhotos:[]}: {})};}
function photoMeta(p){
  const photo={id:p.id,caption:p.caption,frameX:p.x,frameY:p.y,frameZoom:p.zoom,mime:p.mime,originalAvailable:!!p.in_r2,url:"/api/photos/"+p.id};
  if(p.gx!=null)photo.galleryFrame={frameX:p.gx,frameY:p.gy,frameZoom:p.gz};
  return photo;
}
async function list(db){
  const [records,photos]=await Promise.all([
    db.prepare("SELECT * FROM fiction_records WHERE kind IN ('characters','world','script','timeline','scenes','cg') ORDER BY position,created_at,id").all(),
    db.prepare("SELECT p.id,p.record_id,p.position,p.mime,p.caption,p.x,p.y,p.zoom,p.payload='r2:' AS in_r2,g.x AS gx,g.y AS gy,g.zoom AS gz FROM fiction_photos p LEFT JOIN fiction_gallery_frames g ON p.id=g.photo_id WHERE p.record_id IS NOT NULL AND p.position<>-1 ORDER BY CASE WHEN p.position<=-2 THEN -p.position ELSE p.position END,p.id").all()
  ]);
  const out=records.results.map(serialize), byId=new Map(out.map(r=>[r.id,r]));
  for(const p of photos.results){
    const r=byId.get(p.record_id);
    if(p.position<=-2){if(r?.kind==="characters")r.personaPhotos.push(photoMeta(p));}
    else if(p.position>=0)r?.photos.push(photoMeta(p));
  }
  return json({records:out});
}
// Position -1 is reserved for standalone work covers; -2/-3 are character persona GIFs.
const CG_WORK_FILTER="(w.kind='cg-work' OR (w.kind='works' AND EXISTS(SELECT 1 FROM fiction_records c WHERE c.kind='cg' AND c.work_id=w.id)))";
async function listCGWorks(db){
  const rows=await db.prepare("SELECT w.id,w.title,p.id AS cover_id,p.mime FROM fiction_records w LEFT JOIN fiction_photos p ON p.record_id=w.id AND p.position=-1 WHERE "+CG_WORK_FILTER+" ORDER BY w.position,w.title,w.id").all();
  return json({works:rows.results.map(({id,title,cover_id,mime})=>({id,title,...(cover_id?{cover:{id:cover_id,url:"/api/photos/"+cover_id,mime}}:{})}))});
}
async function workCoverStatement(env,rid,cover,now){
  const db=env.DB;
  if(cover?.id){
    const pid=id(cover.id),p=await db.prepare("SELECT id,record_id FROM fiction_photos WHERE id=?").bind(pid).first();
    if(!p||p.record_id!==null)fail(400,"請選擇新的封面圖片。");
    return db.prepare("UPDATE fiction_photos SET record_id=?,position=-1 WHERE id=? AND record_id IS NULL").bind(rid,pid);
  }
  const photo=readLegacyUpload(cover),payload=await storeOriginal(env,photo);
  // Stage it like a regular upload so failed edits can be retried or collected.
  try{await db.prepare("INSERT INTO fiction_photos(id,mime,payload,created_at) VALUES(?,?,?,?)").bind(photo.id,photo.mime,payload,now).run();}
  catch(e){await cleanupPhotos(env,[{id:photo.id,payload}]);throw e;}
  return db.prepare("UPDATE fiction_photos SET record_id=?,position=-1 WHERE id=? AND record_id IS NULL").bind(rid,photo.id);
}
async function oldPhotos(db,rid,covers=false){
  return (await db.prepare("SELECT id,payload FROM fiction_photos WHERE record_id=? AND payload='r2:'"+(covers?" AND position=-1":"")).bind(rid).all()).results;
}
async function createCGWork(env,body){
  const db=env.DB;
  const title=text(body?.title,160);if(!title)fail(400,"請輸入作品名稱。");
  const existing=await db.prepare("SELECT w.id FROM fiction_records w WHERE w.title=? AND "+CG_WORK_FILTER).bind(title).first();
  if(existing)fail(409,"已有同名作品。");
  const rid=crypto.randomUUID(),now=new Date().toISOString();
  const statements=[db.prepare("INSERT INTO fiction_records(id,kind,title,position,created_at,updated_at) VALUES(?,?,?,COALESCE((SELECT MAX(w.position)+1 FROM fiction_records w WHERE "+CG_WORK_FILTER+"),0),?,?)").bind(rid,"cg-work",title,now,now)];
  if(body.cover!=null)statements.push(await workCoverStatement(env,rid,body.cover,now));
  await db.batch(statements);
  return json({id:rid,title},201);
}
async function updateCGWork(env,rid,body){
  const db=env.DB;
  const work=await db.prepare("SELECT w.id FROM fiction_records w WHERE w.id=? AND "+CG_WORK_FILTER).bind(id(rid)).first();
  if(!work)fail(404,"找不到作品。");
  const title=text(body?.title,160);if(!title)fail(400,"請輸入作品名稱。");
  const duplicate=await db.prepare("SELECT w.id FROM fiction_records w WHERE w.title=? AND w.id<>? AND "+CG_WORK_FILTER).bind(title,rid).first();
  if(duplicate)fail(409,"已有同名作品。");
  const now=new Date().toISOString(),statements=[db.prepare("UPDATE fiction_records SET title=?,updated_at=? WHERE id=?").bind(title,now,rid)];
  const removed=Object.hasOwn(body,"cover")?await oldPhotos(db,rid,true):[];
  if(Object.hasOwn(body,"cover")){
    statements.push(db.prepare("DELETE FROM fiction_photos WHERE record_id=? AND position=-1").bind(rid));
    if(body.cover!==null)statements.push(await workCoverStatement(env,rid,body.cover,now));
  }
  await db.batch(statements);await cleanupPhotos(env,removed);return json({id:rid,title});
}
async function setCGCover(env,rid,body){
  const db=env.DB;
  const work=await db.prepare("SELECT w.id FROM fiction_records w WHERE w.id=? AND "+CG_WORK_FILTER).bind(id(rid)).first();
  if(!work)fail(404,"找不到作品。");
  if(!body||!Object.hasOwn(body,"cover"))fail(400,"封面資料不正確。");
  const now=new Date().toISOString();
  const removed=await oldPhotos(db,rid,true);
  const statements=[db.prepare("DELETE FROM fiction_photos WHERE record_id=? AND position=-1").bind(rid)];
  if(body.cover!==null)statements.push(await workCoverStatement(env,rid,body.cover,now));
  await db.batch(statements);await cleanupPhotos(env,removed);
  return json({success:true});
}
async function deleteCGWork(env,rid){
  const db=env.DB;
  const work=await db.prepare("SELECT w.id,w.kind FROM fiction_records w WHERE w.id=? AND "+CG_WORK_FILTER).bind(id(rid)).first();
  if(!work)fail(404,"找不到作品。");
  // Keep every CG and its photos. A legacy work may also be used by other categories.
  const detach=db.prepare("UPDATE fiction_records SET work_id=NULL,updated_at=? WHERE kind='cg' AND work_id=?").bind(new Date().toISOString(),rid);
  const remove=work.kind==="cg-work"
    ?db.prepare("DELETE FROM fiction_records WHERE id=? AND kind='cg-work'").bind(rid)
    :db.prepare("DELETE FROM fiction_photos WHERE record_id=? AND position=-1").bind(rid);
  const removed=await oldPhotos(db,rid,true);
  await db.batch([detach,remove]);await cleanupPhotos(env,removed);
  return json({success:true});
}
function readFrame(p){
  const frame=(v,min,max,def)=>v===undefined?def:typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max?v:fail(400,"圖片取景無效。");
  return {x:frame(p.frameX,0,100,50),y:frame(p.frameY,0,100,50),zoom:frame(p.frameZoom,100,300,100)};
}
async function save(env,recordId,body){
  const db=env.DB;
  if(!body||typeof body!=="object"||Array.isArray(body))fail(400,"資料格式不正確。");
  const old=recordId?await db.prepare("SELECT * FROM fiction_records WHERE id=?").bind(id(recordId)).first():null;
  if(recordId&&!old)fail(404,"找不到資料。");
  const kind=body.kind;
  if(!KINDS.has(kind)||old&&old.kind!==kind)fail(400,"分類不正確。");
  if(old&&body.updatedAt!==old.updated_at)fail(409,"資料已被更新，請關閉並重新開啟編輯。");
  const title=text(body.title,160);if(!title&&kind!=="cg")fail(400,"請輸入名稱。");
  // No work is required. Keep existing legacy work IDs on edits to avoid destroying data.
  let workId=old?.work_id||null;
  if(kind==="cg"&&Object.hasOwn(body,"workId")){
    workId=body.workId===""?null:id(body.workId);
    if(workId){const work=await db.prepare("SELECT id,kind FROM fiction_records WHERE id=?").bind(workId).first();
      if(!work||!["cg-work","works"].includes(work.kind))fail(400,"找不到所屬作品。");
      if(work.kind==="works"&&workId!==old?.work_id&&!await db.prepare("SELECT id FROM fiction_records WHERE kind='cg' AND work_id=? LIMIT 1").bind(workId).first())fail(400,"找不到所屬作品。");}
  }
  if(!body.fields||typeof body.fields!=="object"||Array.isArray(body.fields))fail(400,"欄位格式不正確。");
  const fields={};
  for(const [k,v] of Object.entries(body.fields)){if(!FIELD_NAMES.has(k))fail(400,"未知欄位。");fields[k]=text(v);}
  if(JSON.stringify(fields).length>160000)fail(400,"文字內容過長。");
  if(!Array.isArray(body.links)||body.links.length>100)fail(400,"關聯格式不正確。");
  const links=[...new Set(body.links.map(id))].filter(x=>x!==recordId);
  if(!Array.isArray(body.photos)||body.photos.length>LIMIT)fail(400,"每筆最多 20 張照片。");
  if(kind==="cg"&&!title&&!body.photos.length)fail(400,"請輸入 ＣＧ 名稱或加入圖片。");
  const seen=new Set(),photos=[];
  for(let i=0;i<body.photos.length;i++){
    const p=body.photos[i],pid=id(p?.id);
    if(seen.has(pid))fail(400,"圖片重複。");seen.add(pid);
    const gallery=p.galleryFrame;
    if(gallery!==undefined&&(kind!=="characters"||!gallery||typeof gallery!=="object"||Array.isArray(gallery)))fail(400,"縮圖取景無效。");
    photos.push({id:pid,caption:text(p.caption||"",300),...readFrame(p),gallery:gallery&&readFrame(gallery),position:i});
  }
  const personaProvided=Object.hasOwn(body,"personaPhotos");
  if(personaProvided){
    if(kind!=="characters"||!Array.isArray(body.personaPhotos)||body.personaPhotos.length>PERSONA_LIMIT)fail(400,"人物最多 2 張人素照片。");
    for(let i=0;i<body.personaPhotos.length;i++){
      const pid=id(body.personaPhotos[i]?.id);
      if(seen.has(pid))fail(400,"圖片重複。");seen.add(pid);
      photos.push({id:pid,caption:"",...readFrame({}),position:-2-i,persona:true});
    }
  }
  if(photos.length){
    const rows=await db.prepare("SELECT id,record_id,position,mime,LENGTH(payload) AS payload_length,payload='r2:' AS in_r2 FROM fiction_photos WHERE id IN ("+photos.map(()=>"?").join(",")+")").bind(...photos.map(p=>p.id)).all();
    if(rows.results.length!==photos.length||rows.results.some(r=>r.record_id!==null&&r.record_id!==recordId))fail(400,"圖片不存在或已被其他資料使用。");
    if(!PHOTO_KINDS.has(kind)&&rows.results.some(r=>!recordId||r.record_id!==recordId))fail(400,"此分類不支援新增圖片。");
    const stored=new Map(rows.results.map(r=>[r.id,r]));
    for(const p of photos){
      const r=stored.get(p.id);
      if(r.record_id!==null&&(p.persona?r.position>-2:r.position<0))fail(400,"人素與一般照片不可混用。");
      if(p.persona){
        if(!["image/gif","image/png"].includes(r.mime))fail(400,"人素照片限定 GIF 或 PNG。");
        let size=Math.ceil(r.payload_length*3/4);
        if(r.in_r2){
          const bucket=originalBucket(env),object=await (typeof bucket.head==="function"?bucket.head(objectKey(p.id)):bucket.get(objectKey(p.id)));
          if(!object)fail(400,"找不到人素圖片檔案。");size=object.size;
        }
        if(size>PERSONA_MAX_BYTES)fail(400,"人素照片須小於 100 KB。");
      }
    }
    // Older multi-photo CG entries are not truncated. They may retain or remove
    // their already-attached images, but a new CG can attach only one photo.
    if(kind==="cg"&&photos.length>1&&(!old||rows.results.some(r=>r.record_id!==recordId)))fail(400,"每筆 ＣＧ 最多一張照片。");
  }
  // Older frontend versions never send personaPhotos; preserve all saved GIFs.
  if(kind==="characters"&&old&&!personaProvided){
    const existing=await db.prepare("SELECT id FROM fiction_photos WHERE record_id=? AND position<=-2").bind(recordId).all();
    for(const p of existing.results)seen.add(p.id);
  }
  const rid=recordId||crypto.randomUUID(),now=new Date().toISOString(),stamp=JSON.stringify(fields),rel=JSON.stringify(links);
  const statements=[old?
    db.prepare("UPDATE fiction_records SET title=?,work_id=?,fields=?,links=?,updated_at=? WHERE id=?").bind(title,workId,stamp,rel,now,rid):
    db.prepare("INSERT INTO fiction_records(id,kind,work_id,title,fields,links,position,created_at,updated_at) VALUES(?,?,?,?,?,?,COALESCE((SELECT MAX(position)+1 FROM fiction_records WHERE kind=?),0),?,?)").bind(rid,kind,workId,title,stamp,rel,kind,now,now)];
  const removed=PHOTO_KINDS.has(kind)?await oldPhotos(db,rid):[];
  // Text-only edits must not remove or overwrite photos from earlier versions.
  if(PHOTO_KINDS.has(kind)){
    const keep=[...seen];
    statements.push(keep.length?db.prepare("DELETE FROM fiction_photos WHERE record_id=? AND id NOT IN ("+keep.map(()=>"?").join(",")+")").bind(rid,...keep):db.prepare("DELETE FROM fiction_photos WHERE record_id=?").bind(rid));
    for(const p of photos){
      statements.push(db.prepare("UPDATE fiction_photos SET record_id=?,caption=?,position=?,x=?,y=?,zoom=? WHERE id=? AND (record_id IS NULL OR record_id=?)").bind(rid,p.caption,p.position,p.x,p.y,p.zoom,p.id,rid));
      if(p.gallery)statements.push(db.prepare("INSERT INTO fiction_gallery_frames(photo_id,x,y,zoom) VALUES(?,?,?,?) ON CONFLICT(photo_id) DO UPDATE SET x=excluded.x,y=excluded.y,zoom=excluded.zoom").bind(p.id,p.gallery.x,p.gallery.y,p.gallery.zoom));
    }
  }
  await db.batch(statements);await cleanupPhotos(env,removed.filter(p=>!seen.has(p.id)));
  return json({id:rid},old?200:201);
}
async function del(env,rid){
  const db=env.DB;
  const record=await db.prepare("SELECT id,kind FROM fiction_records WHERE id=?").bind(id(rid)).first();
  if(!record||!KINDS.has(record.kind))fail(404,"找不到資料。");
  const removed=await oldPhotos(db,rid);
  await db.batch([db.prepare("DELETE FROM fiction_photos WHERE record_id=?").bind(rid),db.prepare("DELETE FROM fiction_records WHERE id=?").bind(rid)]);await cleanupPhotos(env,removed);
  return json({success:true});
}
async function upload(env,req){
  const db=env.DB;
  const p=req.headers.get("Content-Type")?.startsWith("application/json")?readLegacyUpload(await parseJson(req)):await readOriginal(req);
  const payload=await storeOriginal(env,p),now=new Date().toISOString(),cutoff=new Date(Date.now()-86400000).toISOString();
  try{
    const expired=(await db.prepare("SELECT id,payload FROM fiction_photos WHERE record_id IS NULL AND created_at<? AND payload='r2:'").bind(cutoff).all()).results;
    await db.batch([
      db.prepare("DELETE FROM fiction_photos WHERE record_id IS NULL AND created_at<?").bind(cutoff),
      db.prepare("INSERT INTO fiction_photos(id,mime,payload,created_at) VALUES(?,?,?,?)").bind(p.id,p.mime,payload,now)
    ]);
    await cleanupPhotos(env,expired);
  }catch(e){await cleanupPhotos(env,[{id:p.id,payload}]);throw e;}
  return json({id:p.id,url:"/api/photos/"+p.id,mime:p.mime,caption:"",frameX:50,frameY:50,frameZoom:100},201);
}
function originalDisposition(req,mime){
  const ext={"image/png":"png","image/jpeg":"jpg","image/webp":"webp","image/gif":"gif"}[mime]||"bin";
  const title=Array.from((new URL(req.url).searchParams.get("name")||"圖鑑圖片").replace(/[\x00-\x1f\x7f\\/:*?"<>|]/g,"_").trim().replace(/\.(?:png|jpe?g|webp|gif)$/i,"")).slice(0,160).join("")||"圖鑑圖片";
  const filename=encodeURIComponent(title+"."+ext).replace(/['()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
  return "attachment; filename=original."+ext+"; filename*=UTF-8''"+filename;
}
async function getPhoto(req,env,pid,download=false){
  const p=await env.DB.prepare("SELECT mime,payload,record_id FROM fiction_photos WHERE id=?").bind(id(pid)).first();
  if(!p||(!p.record_id&&!await validSession(req,env)))fail(404,"找不到圖片。");
  if(p.payload===R2_MARKER){
    const object=await originalBucket(env).get(objectKey(pid));
    if(!object)fail(404,"找不到圖片檔案。");
    return new Response(object.body,{headers:secureHeaders({"Content-Type":p.mime,"Content-Length":String(object.size),...(download?{"Content-Disposition":originalDisposition(req,p.mime)}:p.record_id?{"Cache-Control":"private, max-age=300, must-revalidate"}:{})})});
  }
  if(download)fail(404,"此圖片沒有 R2 原檔，請重新上傳原圖。");
  // Existing uploads remain readable; older compression cannot be undone.
  const bytes=Uint8Array.from(atob(p.payload),c=>c.charCodeAt(0));
  return new Response(bytes,{headers:secureHeaders({"Content-Type":p.mime,"Content-Length":String(bytes.length),...(p.record_id?{"Cache-Control":"private, max-age=300, must-revalidate"}:{})})});
}
async function reorder(db,body){
  const works=body?.kind==="cg-work";
  if((!works&&!KINDS.has(body?.kind))||!Array.isArray(body.ids)||body.ids.length>5000)fail(400,"排序資料不正確。");
  const ids=body.ids.map(id),requested=new Set(ids);if(requested.size!==ids.length)fail(400,"排序重複。");
  const rows=(await (works?db.prepare("SELECT w.id,w.position FROM fiction_records w WHERE "+CG_WORK_FILTER+" ORDER BY w.position,w.title,w.id"):db.prepare("SELECT id,position FROM fiction_records WHERE kind=? ORDER BY position,created_at,id").bind(body.kind)).all()).results;
  if(ids.length!==rows.length||rows.some(x=>!requested.has(x.id)))fail(409,"資料已更新，請重新整理。");
  if(body.expectedIds!==undefined&&(!Array.isArray(body.expectedIds)||body.expectedIds.length!==rows.length||rows.some((row,i)=>row.id!==body.expectedIds[i])))fail(409,"排序已由其他操作更新，請重新整理。");
  const positions=new Map(rows.map(r=>[r.id,r.position]));
  const changes=ids.flatMap((v,i)=>positions.get(v)===i?[]:[[v,i]]),statements=[];
  // Group changed rows into small CASE updates; at most 91 bind variables per
  // statement, regardless of directory size, and one transactional batch.
  for(let i=0;i<changes.length;i+=30){
    const chunk=changes.slice(i,i+30),params=chunk.flat();
    const sql="UPDATE fiction_records SET position=CASE id "+chunk.map(()=> "WHEN ? THEN ?").join(" ")+" END WHERE id IN ("+chunk.map(()=>"?").join(",")+") AND "+(works?"kind IN ('cg-work','works')":"kind=?");
    statements.push(db.prepare(sql).bind(...params,...chunk.map(([v])=>v),...(works?[]:[body.kind])));
  }
  if(statements.length)await db.batch(statements);
  return json({success:true});
}
async function api(req,env,path){
  if(!env.DB)fail(503,"圖鑑資料庫尚未綁定。");
  await ensureSchema(env.DB);
  const m=req.method;
  if(m==="GET"){
    if(path==="/api/records")return list(env.DB);
    if(path==="/api/cg-works")return listCGWorks(env.DB);
    if(path==="/api/session")return json({configured:configured(env),authorized:await validSession(req,env)});
    const originalRoute=path.match(/^\/api\/photos\/([^/]+)\/original$/);
    if(originalRoute)return getPhoto(req,env,originalRoute[1],true);
    if(path.startsWith("/api/photos/"))return getPhoto(req,env,path.slice(12));
    fail(404,"找不到頁面。");
  }
  checkMutation(req);
  if(m==="POST"&&path==="/api/login")return login(req,env);
  if(m==="POST"&&path==="/api/logout")return json({authorized:false},200,{"Set-Cookie":sessionCookie(req,"",0)});
  if(!await validSession(req,env))fail(401,"請先登入管理。");
  if(m==="POST"&&path==="/api/records")return save(env,null,await parseJson(req));
  if(m==="POST"&&path==="/api/cg-works")return createCGWork(env,await parseJson(req));
  const workRoute=path.match(/^\/api\/cg-works\/([^/]+)$/);
  if(m==="PUT"&&workRoute)return updateCGWork(env,workRoute[1],await parseJson(req));
  if(m==="DELETE"&&workRoute)return deleteCGWork(env,workRoute[1]);
  const coverRoute=path.match(/^\/api\/cg-works\/([^/]+)\/cover$/);
  if(m==="PUT"&&coverRoute)return setCGCover(env,coverRoute[1],await parseJson(req));
  if(m==="POST"&&path==="/api/photos")return upload(env,req);
  if(m==="POST"&&path==="/api/order")return reorder(env.DB,await parseJson(req));
  if(path.startsWith("/api/records/")){
    const rid=path.slice(13);
    if(m==="PUT")return save(env,rid,await parseJson(req));
    if(m==="DELETE")return del(env,rid);
  }
  fail(404,"找不到頁面。");
}
export default {async fetch(req,env){
  try{
    const path=new URL(req.url).pathname;
    if(path.startsWith("/api/"))return await api(req,env,path);
    if(req.method!=="GET"&&req.method!=="HEAD")fail(405,"不支援此操作。");
    const res=await env.ASSETS.fetch(req);
    const headers=new Headers(res.headers);
    for(const [k,v] of Object.entries(secureHeaders()))headers.set(k,v);
    headers.set("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fontsapi.zeoseven.com/96/main/result.css https://fonts.googleapis.com/css2; img-src 'self' data: blob:; connect-src 'self'; font-src 'self' https://fontsapi.zeoseven.com/96/ https://fonts.gstatic.com/s/huninn/; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    return new Response(res.body,{status:res.status,headers});
  }catch(e){
    if(e instanceof HTTPError)return json({error:e.message},e.status);
    console.error("fiction archive request failed",e?.message);
    return json({error:"服務暫時無法使用，請稍後再試。"},500);
  }
}};
