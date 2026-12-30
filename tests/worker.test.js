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
 const env={DB:mockDB(),EDIT_PASSWORD:"independent-password",SESSION_SECRET:"0123456789abcdef0123456789abcdef",ASSETS:{fetch:async()=>new Response("ok")}};
 let cookie="";
 async function req(path,method="GET",data,auth=true,origin="https://fiction.example"){
  const headers=new Headers();if(method!=="GET"){headers.set("Origin",origin);headers.set("X-Archive-Client","1");if(data!==undefined)headers.set("Content-Type","application/json");}if(auth&&cookie)headers.set("Cookie",cookie);
  const resp=await worker.fetch(new Request("https://fiction.example"+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)}),env);
  const set=resp.headers.get("Set-Cookie");if(set)cookie=set.split(";")[0];return resp;
 }
 return {req,env};
}
const payload=(kind,title,workId="",photos=[],extra={})=>({kind,title,workId,fields:{summary:"測試"},links:[],photos,...extra});
test("empty database, authentication, separate work, CRUD, photos, links, ordering, cross origin",async()=>{
 const {req}=setup();
 assert.deepEqual(await (await req("/api/records")).json(),{records:[]});
 assert.equal((await req("/api/records","POST",payload("works","作品甲"),false)).status,401);
 assert.equal((await req("/api/login","POST",{password:"wrong"})).status,401);
 assert.equal((await req("/api/login","POST",{password:"independent-password"})).status,200);
 assert.equal((await req("/api/records","POST",payload("works","作品甲"),true,"https://other.example")).status,403);
 const a=await req("/api/records","POST",payload("works","作品甲"));assert.equal(a.status,201);const w=(await a.json()).id;
 const b=await req("/api/records","POST",payload("works","作品乙"));const w2=(await b.json()).id;
 assert.equal((await req("/api/records","POST",payload("characters","未選作品"))).status,400);
 const img="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNOEAAAAASUVORK5CYII=";
 const uploaded=await req("/api/photos","POST",{mime:"image/png",data:img});assert.equal(uploaded.status,201);const p=await uploaded.json();
 assert.equal((await req(p.url,"GET",undefined,false)).status,404);
 const c=await req("/api/records","POST",payload("characters","人物甲",w,[p],{links:[w2]}));assert.equal(c.status,201);const cid=(await c.json()).id;
 let all=(await (await req("/api/records","GET",undefined,false)).json()).records;
 assert.equal(all.length,3);const ch=all.find(x=>x.id===cid);assert.equal(ch.photos[0].id,p.id);assert.equal(ch.workId,w);assert.deepEqual(ch.links,[w2]);
 assert.equal((await req(p.url,"GET",undefined,false)).headers.get("Content-Type"),"image/png");
 assert.equal((await req("/api/records/"+w,"DELETE")).status,409);
 assert.equal((await req("/api/records/"+cid,"PUT",payload("characters","人物改名",w2,[p],{updatedAt:"wrong"}))).status,409);
 assert.equal((await req("/api/records/"+cid,"PUT",payload("characters","人物改名",w2,[{...p,caption:"說明",frameZoom:150}],{updatedAt:ch.updatedAt}))).status,200);
 assert.equal((await req("/api/order","POST",{kind:"works",ids:[w2,w]})).status,200);
 all=(await (await req("/api/records")).json()).records;assert.equal(all.filter(x=>x.kind==="works")[0].id,w2);assert.equal(all.find(x=>x.id===cid).photos[0].frameZoom,150);
 assert.equal((await req("/api/records/"+w,"DELETE")).status,200);
 assert.equal((await req("/api/records/"+cid,"DELETE")).status,200);assert.equal((await req(p.url)).status,404);
 assert.equal((await req("/api/logout","POST")).status,200);
 assert.equal((await req("/api/records/"+w2,"DELETE")).status,401);
});
test("invalid file type, missing secrets, static security headers",async()=>{
 const {req,env}=setup();assert.equal((await req("/api/login","POST",{password:"independent-password"})).status,200);
 assert.equal((await req("/api/photos","POST",{mime:"image/png",data:"aaaaaaaaaaaaaaaaaaaaaaaa"})).status,400);
 env.SESSION_SECRET="";assert.equal((await req("/api/login","POST",{password:"independent-password"})).status,503);
 assert.equal((await req("/")).headers.get("X-Robots-Tag"),"noindex, nofollow, noarchive");
});
