import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import worker from "../src/worker.js";
function mockDB(){
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  function prepare(query){
    let vals=[];
    return {bind(...params){vals=params;return this},async run(){return sql.prepare(query).run(...vals)},async first(){return sql.prepare(query).get(...vals)||null},async all(){return {results:sql.prepare(query).all(...vals)}}};
  }
  return {prepare,async batch(queries){sql.exec("BEGIN");try{const results=[];for(const q of queries)results.push(await q.run());sql.exec("COMMIT");return results}catch(e){sql.exec("ROLLBACK");throw e;}}};
}
function setup(){
 const objects=new Map();
 const IMAGES={
   async put(key,bytes,opts){objects.set(key,{bytes:new Uint8Array(bytes),opts});},
   async get(key){const obj=objects.get(key);return obj?{body:obj.bytes,size:obj.bytes.byteLength}:null;},
   async delete(key){objects.delete(key);}
 };
 const env={DB:mockDB(),IMAGES,EDIT_PASSWORD:"independent-password",SESSION_SECRET:"0123456789abcdef0123456789abcdef",ASSETS:{fetch:async()=>new Response("ok")}};
 let cookie="";
 async function req(path,method="GET",data,auth=true,origin="https://fiction.example"){
  const headers=new Headers();if(method!=="GET"){headers.set("Origin",origin);headers.set("X-Archive-Client","1");if(data!==undefined)headers.set("Content-Type",data instanceof Blob?data.type:"application/json");}if(auth&&cookie)headers.set("Cookie",cookie);
  const resp=await worker.fetch(new Request("https://fiction.example"+path,{method,headers,body:data===undefined?undefined:data instanceof Blob?data:JSON.stringify(data)}),env);
  const set=resp.headers.get("Set-Cookie");if(set)cookie=set.split(";")[0];return resp;
 }
 return {req,env,objects};
}
const payload=(kind,title,photos=[],extra={})=>({kind,title,fields:{summary:"測試"},links:[],photos,...extra});
test("direct records without works: authentication, CRUD, photos, links, sorting",async()=>{
 const {req}=setup();
 assert.deepEqual(await (await req("/api/records")).json(),{records:[]});
 assert.equal((await req("/api/records","POST",payload("characters","未登入"),false)).status,401);
 assert.equal((await req("/api/login","POST",{password:"wrong"})).status,401);
 assert.equal((await req("/api/login","POST",{password:"independent-password"})).status,200);
 assert.equal((await req("/api/records","POST",payload("characters","跨站"),true,"https://other.example")).status,403);
 assert.equal((await req("/api/records","POST",payload("works","作品甲"))).status,400);
 const linked=await req("/api/records","POST",payload("world","設定甲"));assert.equal(linked.status,201);const wid=(await linked.json()).id;
 const img="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNOEAAAAASUVORK5CYII=";
 const uploaded=await req("/api/photos","POST",{mime:"image/png",data:img});assert.equal(uploaded.status,201);const p=await uploaded.json();
 assert.equal((await req(p.url,"GET",undefined,false)).status,404);
 const created=await req("/api/records","POST",payload("characters","人物甲",[p],{links:[wid]}));assert.equal(created.status,201);const cid=(await created.json()).id;
 const second=await req("/api/records","POST",payload("characters","人物乙"));assert.equal(second.status,201);const c2=(await second.json()).id;
 let all=(await (await req("/api/records","GET",undefined,false)).json()).records;
 assert.equal(all.length,3);const ch=all.find(x=>x.id===cid);assert.equal(ch.photos[0].id,p.id);assert.equal(ch.workId,"");assert.deepEqual(ch.links,[wid]);
 assert.equal((await req(p.url,"GET",undefined,false)).headers.get("Content-Type"),"image/png");
 assert.equal((await req("/api/records/"+cid,"PUT",payload("characters","人物改名",[p],{updatedAt:"wrong"}))).status,409);
 assert.equal((await req("/api/records/"+cid,"PUT",payload("characters","人物改名",[{...p,caption:"說明",frameZoom:150}],{updatedAt:ch.updatedAt,links:[wid]}))).status,200);
 assert.equal((await req("/api/order","POST",{kind:"characters",ids:[c2,cid]})).status,200);
 all=(await (await req("/api/records")).json()).records;assert.equal(all.filter(x=>x.kind==="characters")[0].id,c2);assert.equal(all.find(x=>x.id===cid).photos[0].frameZoom,150);
 assert.equal((await req("/api/records/"+cid,"DELETE")).status,200);assert.equal((await req(p.url)).status,404);
 assert.equal((await req("/api/logout","POST")).status,200);
 assert.equal((await req("/api/records/"+c2,"DELETE")).status,401);
});
test("all six categories can be created directly; legacy works stay archived without data loss",async()=>{
 const {req,env}=setup();
 assert.equal((await req("/api/login","POST",{password:"independent-password"})).status,200);
 const kinds=["characters","world","script","timeline","scenes","cg"];
 for(const kind of kinds){const response=await req("/api/records","POST",payload(kind,kind));assert.equal(response.status,201,kind);}
 const wid=crypto.randomUUID(),cid=crypto.randomUUID(),now=new Date().toISOString();
 await env.DB.prepare("INSERT INTO fiction_records(id,kind,title,created_at,updated_at) VALUES(?,?,?,?,?)").bind(wid,"works","舊作品",now,now).run();
 await env.DB.prepare("INSERT INTO fiction_records(id,kind,work_id,title,created_at,updated_at) VALUES(?,?,?,?,?,?)").bind(cid,"characters",wid,"舊人物",now,now).run();
 const all=(await (await req("/api/records")).json()).records;assert.equal(all.length,7);assert.ok(!all.some(r=>r.kind==="works"));assert.equal(all.find(r=>r.id===cid).workId,wid);
 assert.equal((await req("/api/records/"+cid,"PUT",payload("characters","舊人物新版",[],{updatedAt:now}))).status,200);
 assert.equal((await env.DB.prepare("SELECT work_id FROM fiction_records WHERE id=?").bind(cid).first()).work_id,wid);
 assert.equal((await env.DB.prepare("SELECT title FROM fiction_records WHERE id=?").bind(wid).first()).title,"舊作品");
 assert.equal((await req("/api/records/"+wid,"DELETE")).status,404);
});
test("invalid file type, missing secrets, static security headers",async()=>{
 const {req,env}=setup();assert.equal((await req("/api/login","POST",{password:"independent-password"})).status,200);
 assert.equal((await req("/api/photos","POST",{mime:"image/png",data:"aaaaaaaaaaaaaaaaaaaaaaaa"})).status,400);
 env.SESSION_SECRET="";assert.equal((await req("/api/login","POST",{password:"independent-password"})).status,503);
 assert.equal((await req("/")).headers.get("X-Robots-Tag"),"noindex, nofollow, noarchive");
});

test("character basic fields and optional multi values save without requiring anything but name",async()=>{
 const {req}=setup();assert.equal((await req("/api/login","POST",{password:"independent-password"})).status,200);
 const minimal=await req("/api/records","POST",{kind:"characters",title:"只有姓名",fields:{},links:[],photos:[]});assert.equal(minimal.status,201);
 const full=await req("/api/records","POST",{kind:"characters",title:"測試人物",fields:{age:"20",persona:"人素",residence:"居住地",alias:"甲⸝乙",role:"學生．作者",appearance:"外貌",personality:"性格",description:"經歷",relations:"關係"},links:[],photos:[]});assert.equal(full.status,201);
 const id=(await full.json()).id,all=(await (await req("/api/records")).json()).records;
 assert.equal(all.find(x=>x.id===id).fields.persona,"人素");assert.equal(all.find(x=>x.id===id).fields.residence,"居住地");
 assert.equal(all.find(x=>x.id===id).fields.alias,"甲⸝乙");assert.equal(all.find(x=>x.id===id).fields.role,"學生．作者");
});

test("character thumbnails keep saved frames through reordering and removal; text-only edits preserve legacy photos",async()=>{
 const {req,env}=setup();
 assert.equal((await req("/api/login","POST",{password:"independent-password"})).status,200);
 const img="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNOEAAAAASUVORK5CYII=";
 const upload=async()=> (await (await req("/api/photos","POST",{mime:"image/png",data:img})).json());
 const frame={frameX:23,frameY:42,frameZoom:145};
 for(const kind of ["world","script","timeline"]){
  const photo=await upload();
  assert.equal((await req("/api/records","POST",payload(kind,"文字",[photo]))).status,400);
  const created=await req("/api/records","POST",payload(kind,"文字"));
  const {id}=await created.json();
  await env.DB.prepare("UPDATE fiction_photos SET record_id=? WHERE id=?").bind(id,photo.id).run();
  const get=async()=> (await (await req("/api/records")).json()).records.find(r=>r.id===id);
  const before=await get();
  assert.equal((await req("/api/records/"+id,"PUT",payload(kind,"新標題",[],{updatedAt:before.updatedAt}))).status,200);
  const after=await get();assert.equal(after.title,"新標題");assert.deepEqual(after.photos,before.photos);
 }
 {
  const kind="characters",p=await upload(),q=await upload();
  const created=await req("/api/records","POST",payload(kind,"測試",[{...p,galleryFrame:frame},q]));
  assert.equal(created.status,201);
  const {id}=await created.json(),path="/api/records/"+id;
  const read=async()=> (await (await req("/api/records")).json()).records.find(r=>r.id===id);
  const r=await read();
  assert.deepEqual(r.photos[0].galleryFrame,frame);assert.equal(r.photos[0].frameZoom,100);
  assert.equal(r.photos[1].galleryFrame,undefined);
  const save=photos=>req(path,"PUT",payload(kind,"測試",photos,{updatedAt:r.updatedAt}));
  assert.equal((await save([{...p,galleryFrame:{frameX:110}},q])).status,400);
  assert.equal((await save([q,p])).status,200);
  const result=await read();assert.deepEqual(result.photos[1].galleryFrame,frame);assert.equal(result.photos[1].id,p.id);
  assert.equal((await req(path,"PUT",payload(kind,"測試",[q],{updatedAt:result.updatedAt}))).status,200);
  assert.equal(await env.DB.prepare("SELECT photo_id FROM fiction_gallery_frames WHERE photo_id=?").bind(p.id).first(),null);
 }
 const scene=await upload();
 assert.equal((await req("/api/records","POST",payload("scenes","場景",[{...scene,galleryFrame:frame}]))).status,400);
 assert.equal((await req("/api/records","POST",payload("scenes","場景",[scene]))).status,201);
});

test("CG works are independent, authenticated, reusable and remain selectable without photos",async()=>{
 const {req,env}=setup();
 assert.deepEqual(await (await req("/api/cg-works")).json(),{works:[]});
 assert.equal((await req("/api/cg-works","POST",{title:"獨立作品"},false)).status,401);
 assert.equal((await req("/api/login","POST",{password:"independent-password"})).status,200);
 const created=await req("/api/cg-works","POST",{title:"  獨立作品  "});assert.equal(created.status,201);
 const work=await created.json();assert.equal(work.title,"獨立作品");
 assert.deepEqual(await (await req("/api/cg-works")).json(),{works:[work]});
 assert.deepEqual(await (await req("/api/records")).json(),{records:[]});
 assert.equal((await req("/api/cg-works","POST",{title:work.title})).status,409);
 const other=await (await req("/api/records","POST",payload("characters","人物"))).json();
 assert.equal((await req("/api/records","POST",payload("cg","無效作品",[],{workId:other.id}))).status,400);
 const cg=await req("/api/records","POST",payload("cg","CG 一",[],{workId:work.id,fields:{subtitle:"人物CG",summary:"♡ 說明"}}));
 assert.equal(cg.status,201);const {id}=await cg.json();
 const r=(await (await req("/api/records")).json()).records.find(x=>x.id===id);assert.equal(r.workId,work.id);assert.equal(r.fields.subtitle,"人物CG");
 const updated=await req("/api/records/"+id,"PUT",payload("cg","CG 一",[],{workId:"",updatedAt:r.updatedAt}));assert.equal(updated.status,200);
 assert.equal((await (await req("/api/records")).json()).records.find(x=>x.id===id).workId,"");
 assert.deepEqual(await (await req("/api/cg-works")).json(),{works:[work]});
 const legacyId=crypto.randomUUID(),oldCG=crypto.randomUUID(),now=new Date().toISOString();
 await env.DB.prepare("INSERT INTO fiction_records(id,kind,title,created_at,updated_at) VALUES(?,?,?,?,?)").bind(legacyId,"works","舊作品",now,now).run();
 await env.DB.prepare("INSERT INTO fiction_records(id,kind,work_id,title,created_at,updated_at) VALUES(?,?,?,?,?,?)").bind(oldCG,"cg",legacyId,"舊CG",now,now).run();
 assert.ok((await (await req("/api/cg-works")).json()).works.some(w=>w.id===legacyId));
 assert.equal((await req("/api/records/"+oldCG,"PUT",payload("cg","舊CG新版",[],{workId:legacyId,updatedAt:now}))).status,200);
});
test("CG names are optional for entries with images; other records still require names",async()=>{
 const {req}=setup();await req("/api/login","POST",{password:"independent-password"});
 assert.equal((await req("/api/records","POST",payload("cg",""))).status,400);
 assert.equal((await req("/api/records","POST",payload("characters",""))).status,400);
 const img="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNOEAAAAASUVORK5CYII=";
 const photo=await (await req("/api/photos","POST",{mime:"image/png",data:img})).json();
 const created=await req("/api/records","POST",payload("cg","",[photo]));assert.equal(created.status,201);
 const {id}=await created.json(),r=(await (await req("/api/records")).json()).records.find(x=>x.id===id);assert.equal(r.title,"");assert.equal(r.photos[0].id,photo.id);
});

test("new CG records accept one image, replacements work, and older multi-image CGs stay intact",async()=>{
 const {req,env}=setup();await req("/api/login","POST",{password:"independent-password"});
 const img="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNOEAAAAASUVORK5CYII=";
 const upload=async()=> (await (await req("/api/photos","POST",{mime:"image/png",data:img})).json());
 const a=await upload(),b=await upload();
 assert.equal((await req("/api/records","POST",payload("cg","新CG",[a,b]))).status,400);
 const created=await req("/api/records","POST",payload("cg","新CG",[a]));assert.equal(created.status,201);
 const {id}=await created.json();let r=(await (await req("/api/records")).json()).records.find(x=>x.id===id);
 assert.equal((await req("/api/records/"+id,"PUT",payload("cg","新增第二張",[a,b],{updatedAt:r.updatedAt}))).status,400);
 assert.equal((await req("/api/records/"+id,"PUT",payload("cg","更換照片",[b],{updatedAt:r.updatedAt}))).status,200);
 r=(await (await req("/api/records")).json()).records.find(x=>x.id===id);assert.deepEqual(r.photos.map(p=>p.id),[b.id]);
 const c=await upload();await env.DB.prepare("UPDATE fiction_photos SET record_id=?,position=1 WHERE id=?").bind(id,c.id).run();
 r=(await (await req("/api/records")).json()).records.find(x=>x.id===id);
 assert.equal(r.photos.length,2);assert.equal((await req("/api/records/"+id,"PUT",payload("cg","舊多張CG保留",r.photos,{updatedAt:r.updatedAt}))).status,200);
 r=(await (await req("/api/records")).json()).records.find(x=>x.id===id);assert.deepEqual(r.photos.map(p=>p.id),[b.id,c.id]);
 const d=await upload();assert.equal((await req("/api/records/"+id,"PUT",payload("cg","不能增加舊多張CG",[...r.photos,d],{updatedAt:r.updatedAt}))).status,400);
});

test("standalone CG covers can be changed and reset without touching CG photos",async()=>{
 const {req}=setup();
 const cover={mime:"image/png",data:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNOEAAAAASUVORK5CYII="};
 await req("/api/login","POST",{password:"independent-password"});
 const works=async()=>(await (await req("/api/cg-works")).json()).works;
 assert.equal((await req("/api/cg-works","POST",{title:"不正確",cover:{id:crypto.randomUUID()}})).status,400);
 assert.deepEqual(await works(),[]);
 const created=await req("/api/cg-works","POST",{title:"作品甲",cover});
 assert.equal(created.status,201);
 const {id}=await created.json(),route="/api/cg-works/"+id+"/cover";
 const first=(await works())[0].cover;
 assert.equal((await req(first.url,"GET",undefined,false)).status,200);
 const image=await (await req("/api/photos","POST",cover)).json();
 const cg=await (await req("/api/records","POST",payload("cg","CG 甲",[image],{workId:id}))).json();
 assert.equal((await req(route,"PUT",{cover},false)).status,401);
 assert.equal((await req(route,"PUT",{cover:{id:image.id}})).status,400);
 assert.equal((await req("/api/cg-works/"+cg.id+"/cover","PUT",{cover})).status,404);
 assert.deepEqual((await works())[0].cover,first);
 assert.equal((await req(route,"PUT",{cover})).status,200);
 const next=(await works())[0].cover;
 assert.notEqual(next.id,first.id);
 assert.equal((await req(first.url)).status,404);
 assert.equal((await req(route,"PUT",{cover:null})).status,200);
 assert.deepEqual(await works(),[{id,title:"作品甲"}]);
 const list=(await (await req("/api/records")).json()).records;
 assert.equal(list.length,1);assert.equal(list[0].photos[0].id,image.id);
 assert.equal((await req(image.url)).status,200);
});
test("deleting a CG work requires an editor, removes the dedicated cover and keeps the original CGs",async()=>{
 const {req}=setup();
 await req("/api/login","POST",{password:"independent-password"});
 const cover={mime:"image/png",data:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNOEAAAAASUVORK5CYII="};
 const {id}=await (await req("/api/cg-works","POST",{title:"作品",cover})).json();
 const other=await (await req("/api/cg-works","POST",{title:"別的作品"})).json();
 const works=async()=>(await (await req("/api/cg-works")).json()).works;
 const coverUrl=(await works()).find(w=>w.id===id).cover.url;
 const photo=await (await req("/api/photos","POST",cover)).json();
 const cg=await (await req("/api/records","POST",payload("cg","",[photo],{workId:id}))).json();
 await req("/api/records","POST",payload("cg","第二張",[],{workId:id}));
 const route="/api/cg-works/"+id;
 assert.equal((await req(route,"DELETE",undefined,false)).status,401);
 assert.equal((await req("/api/cg-works/"+cg.id,"DELETE")).status,404);
 assert.equal((await req(route,"DELETE")).status,200);
 assert.equal((await req(route,"DELETE")).status,404);
 assert.deepEqual(await works(),[other]);
 const list=(await (await req("/api/records")).json()).records;
 assert.equal(list.length,2);assert.ok(list.every(r=>r.workId===""));
 assert.equal(list.find(r=>r.id===cg.id).photos[0].id,photo.id);
 assert.equal((await req(photo.url)).status,200);
 assert.equal((await req(coverUrl)).status,404);
 assert.equal((await req("/api/cg-works/"+other.id,"DELETE")).status,200);
});
test("removing a legacy work from CG leaves other categories linked to it",async()=>{
 const {req,env}=setup();
 await req("/api/login","POST",{password:"independent-password"});
 const id=crypto.randomUUID(),now=new Date().toISOString();
 await env.DB.prepare("INSERT INTO fiction_records(id,kind,title,created_at,updated_at) VALUES(?,?,?,?,?)").bind(id,"works","舊作品",now,now).run();
 for(const kind of ["characters","cg"])await env.DB.prepare("INSERT INTO fiction_records(id,kind,work_id,title,created_at,updated_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),kind,id,kind,now,now).run();
 assert.equal((await req("/api/cg-works/"+id,"DELETE")).status,200);
 assert.deepEqual((await (await req("/api/cg-works")).json()).works,[]);
 const list=(await (await req("/api/records")).json()).records;
 assert.equal(list.find(r=>r.kind==="characters").workId,id);
 assert.equal(list.find(r=>r.kind==="cg").workId,"");
});

test("work editor updates title and cover atomically while preserving linked CGs",async()=>{
 const {req}=setup();
 await req("/api/login","POST",{password:"independent-password"});
 const cover={mime:"image/png",data:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNOEAAAAASUVORK5CYII="};
 const {id}=await (await req("/api/cg-works","POST",{title:"作品甲",cover})).json();
 const image=await (await req("/api/photos","POST",cover)).json();
 const cg=await (await req("/api/records","POST",payload("cg","CG 甲",[image],{workId:id}))).json();
 await req("/api/cg-works","POST",{title:"作品乙"});
 const route="/api/cg-works/"+id,work=async()=> (await (await req("/api/cg-works")).json()).works.find(w=>w.id===id);
 const first=(await work()).cover;
 assert.equal((await req(route,"PUT",{title:"未登入"},false)).status,401);
 assert.equal((await req(route,"PUT",{title:"作品乙"})).status,409);
 assert.equal((await req(route,"PUT",{title:"無效封面",cover:{id:image.id}})).status,400);
 assert.deepEqual(await work(),{id,title:"作品甲",cover:first});
 assert.equal((await req(route,"PUT",{title:"新作品名稱"})).status,200);
 assert.deepEqual(await work(),{id,title:"新作品名稱",cover:first});
 assert.equal((await req(route,"PUT",{title:"更換名稱與封面",cover})).status,200);
 assert.notEqual((await work()).cover.id,first.id);
 assert.equal((await req(route,"PUT",{title:"預設封面",cover:null})).status,200);
 assert.deepEqual(await work(),{id,title:"預設封面"});
 const record=(await (await req("/api/records")).json()).records.find(r=>r.id===cg.id);
 assert.equal(record.workId,id);assert.equal(record.photos[0].id,image.id);
});


test("original raw uploads preserve bytes in R2, including large PNG and animated GIF; attached downloads are public",async()=>{
 const {req,env,objects}=setup();
 const bytes=new Uint8Array(2_000_001);bytes.set([137,80,78,71,13,10,26,10]);bytes.fill(93,8);
 const original=new Blob([bytes],{type:"image/png"});
 assert.equal((await req("/api/photos","POST",original,false)).status,401);
 await req("/api/login","POST",{password:"independent-password"});
 assert.equal((await req("/api/photos","POST",new Blob(["invalid file"],{type:"image/png"}))).status,400);
 const uploaded=await req("/api/photos","POST",original);
 assert.equal(uploaded.status,201);const p=await uploaded.json();
 assert.equal((await env.DB.prepare("SELECT payload FROM fiction_photos WHERE id=?").bind(p.id).first()).payload,"r2:");
 assert.deepEqual(objects.get("photos/"+p.id).bytes,bytes);
 assert.equal((await req(p.url,"GET",undefined,false)).status,404);
 const created=await req("/api/records","POST",payload("characters","原圖",[p]));
 assert.equal(created.status,201);const r=await created.json();
 const image=await req(p.url,"GET",undefined,false);
 assert.equal(image.headers.get("Content-Type"),"image/png");
 assert.deepEqual(new Uint8Array(await image.arrayBuffer()),bytes);
 const listed=(await (await req("/api/records")).json()).records.find(x=>x.id===r.id);
 assert.equal(listed.photos[0].originalAvailable,true);
 const download=await req(p.url+"/original?name="+encodeURIComponent("原圖"),"GET",undefined,false);
 assert.equal(download.status,200);
 assert.equal(download.headers.get("Content-Type"),"image/png");
 assert.match(download.headers.get("Content-Disposition"),/attachment; filename=original.png; filename\*=UTF-8''/);
 assert.deepEqual(new Uint8Array(await download.arrayBuffer()),bytes);
 assert.equal((await req("/api/records/"+r.id,"DELETE")).status,200);
 assert.equal(objects.has("photos/"+p.id),false);
 const gif= new Uint8Array(102401);gif.set(new TextEncoder().encode("GIF89a"));
 const cover=await (await req("/api/photos","POST",new Blob([gif],{type:"image/gif"}))).json();
 const work=await req("/api/cg-works","POST",{title:"GIF cover",cover:{id:cover.id}});
 assert.equal(work.status,201);
 const gifResponse=await req(cover.url,"GET",undefined,false);
 assert.equal(gifResponse.headers.get("Content-Type"),"image/gif");
 assert.deepEqual(new Uint8Array(await gifResponse.arrayBuffer()),gif);
 const gifDownload=await req(cover.url+"/original","GET",undefined,false);
 assert.equal(gifDownload.headers.get("Content-Type"),"image/gif");
 assert.match(gifDownload.headers.get("Content-Disposition"),/filename=original.gif/);
 assert.deepEqual(new Uint8Array(await gifDownload.arrayBuffer()),gif);
 const w=await work.json();assert.equal((await req("/api/cg-works/"+w.id,"DELETE")).status,200);
 assert.equal(objects.has("photos/"+cover.id),false);
});

test("existing D1 image bytes remain readable after switching to R2",async()=>{
 const {req,env}=setup();
 await req("/api/login","POST",{password:"independent-password"});
 const r=await (await req("/api/records","POST",payload("characters","舊資料"))).json();
 const pid=crypto.randomUUID(),data="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNOEAAAAASUVORK5CYII=";
 await env.DB.prepare("INSERT INTO fiction_photos(id,record_id,mime,payload,created_at) VALUES(?,?,?,?,?)").bind(pid,r.id,"image/png",data,new Date().toISOString()).run();
 const resp=await req("/api/photos/"+pid,"GET",undefined,false);
 assert.equal(resp.status,200);
 assert.deepEqual(Buffer.from(await resp.arrayBuffer()),Buffer.from(data,"base64"));
 const listed=(await (await req("/api/records")).json()).records.find(x=>x.id===r.id);
 assert.equal(listed.photos[0].originalAvailable,false);
 assert.equal((await req("/api/photos/"+pid+"/original","GET",undefined,false)).status,404);
});

test("character persona GIF and PNG photos are separate, ordered, preserved by old clients, and removable",async()=>{
 const {req,objects}=setup();
 assert.equal((await req("/api/login","POST",{password:"independent-password"})).status,200);
 const gif=async (length=64)=>{const bytes=new Uint8Array(length);bytes.set(new TextEncoder().encode("GIF89a"));const r=await req("/api/photos","POST",new Blob([bytes],{type:"image/gif"}));assert.equal(r.status,201);return r.json();};
 const a=await gif(),ordinary=await gif(),oversize=await gif(102401);
 const b=await (await req("/api/photos","POST",{mime:"image/png",data:"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNOEAAAAASUVORK5CYII="})).json();
 assert.equal((await req("/api/records","POST",payload("scenes","不能加人素",[],{personaPhotos:[a]}))).status,400);
 assert.equal((await req("/api/records","POST",payload("characters","太大",[],{personaPhotos:[oversize]}))).status,400);
 const jpgBytes=new Uint8Array(64);jpgBytes.set([255,216,255]);const jpg=await (await req("/api/photos","POST",new Blob([jpgBytes],{type:"image/jpeg"}))).json();
 assert.equal((await req("/api/records","POST",payload("characters","非 GIF 或 PNG",[],{personaPhotos:[jpg]}))).status,400);
 assert.equal((await req("/api/records","POST",payload("characters","重複",[a],{personaPhotos:[a]}))).status,400);
 const created=await req("/api/records","POST",payload("characters","人素測試",[ordinary],{personaPhotos:[a,b]}));
 assert.equal(created.status,201);const {id}=await created.json();
 const read=async()=> (await (await req("/api/records","GET",undefined,false)).json()).records.find(r=>r.id===id);
 let r=await read();assert.deepEqual(r.photos.map(p=>p.id),[ordinary.id]);assert.deepEqual(r.personaPhotos.map(p=>p.id),[a.id,b.id]);
 assert.equal((await req(a.url,"GET",undefined,false)).status,200);
 const pngResponse=await req(b.url,"GET",undefined,false);assert.equal(pngResponse.status,200);assert.equal(pngResponse.headers.get("Content-Type"),"image/png");
 let res=await req("/api/records/"+id,"PUT",payload("characters","交換",[ordinary],{personaPhotos:[b,a],updatedAt:r.updatedAt}));assert.equal(res.status,200);
 r=await read();assert.deepEqual(r.personaPhotos.map(p=>p.id),[b.id,a.id]);
 res=await req("/api/records/"+id,"PUT",payload("characters","舊前端",[ordinary],{updatedAt:r.updatedAt}));assert.equal(res.status,200);
 r=await read();assert.deepEqual(r.personaPhotos.map(p=>p.id),[b.id,a.id]);assert(objects.has("photos/"+a.id));
 res=await req("/api/records/"+id,"PUT",payload("characters","刪人素",[ordinary],{personaPhotos:[b],updatedAt:r.updatedAt}));assert.equal(res.status,200);
 r=await read();assert.deepEqual(r.photos.map(p=>p.id),[ordinary.id]);assert.deepEqual(r.personaPhotos.map(p=>p.id),[b.id]);assert(!objects.has("photos/"+a.id));assert(objects.has("photos/"+ordinary.id));
});

test("CG work order is editor-only, validates the complete set and persists independently of CG records",async()=>{
 const {req}=setup();
 await req("/api/login","POST",{password:"independent-password"});
 const a=(await (await req("/api/cg-works","POST",{title:"A"})).json()).id;
 const b=(await (await req("/api/cg-works","POST",{title:"B"})).json()).id;
 const cg=(await (await req("/api/records","POST",payload("cg","CG",[],{workId:a}))).json()).id;
 assert.equal((await req("/api/order","POST",{kind:"cg-work",ids:[b,a]},false)).status,401);
 assert.equal((await req("/api/order","POST",{kind:"cg-work",ids:[b,cg]})).status,409);
 assert.equal((await req("/api/order","POST",{kind:"cg-work",ids:[b,a]})).status,200);
 assert.deepEqual((await (await req("/api/cg-works")).json()).works.map(w=>w.id),[b,a]);
 assert.equal((await (await req("/api/records")).json()).records[0].id,cg);
 const c=(await (await req("/api/cg-works","POST",{title:"0"})).json()).id;
 assert.deepEqual((await (await req("/api/cg-works")).json()).works.map(w=>w.id),[b,a,c]);
});
