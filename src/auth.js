const encoder = new TextEncoder();
const MAX_BODY = 2_000_000;
const COOKIE = "fictionnreality_editor";
const SESSION_SECONDS = 8 * 60 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class HTTPError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
function secureHeaders(extra={}){
  return {"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow, noarchive",...extra};
}
function json(data,status=200,headers={}){
  return new Response(JSON.stringify(data),{status,headers:secureHeaders({"Content-Type":"application/json; charset=utf-8",...headers})});
}
function fail(status,msg){throw new HTTPError(status,msg);}
function base64url(bytes){return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
async function hmac(secret,text){
  const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return base64url(await crypto.subtle.sign("HMAC",key,encoder.encode(text)));
}
async function equals(a,b){
  if(typeof a!=="string"||typeof b!=="string") return false;
  const [ha,hb]=await Promise.all([crypto.subtle.digest("SHA-256",encoder.encode(a)),crypto.subtle.digest("SHA-256",encoder.encode(b))]);
  const x=new Uint8Array(ha),y=new Uint8Array(hb);let mismatch=0;
  for(let i=0;i<x.length;i++)mismatch|=x[i]^y[i];
  return mismatch===0;
}
function configured(env){
  return typeof env.EDIT_PASSWORD==="string" && env.EDIT_PASSWORD.length>=8 && typeof env.SESSION_SECRET==="string" && env.SESSION_SECRET.length>=32;
}
async function validSession(req,env){
  if(!configured(env))return false;
  const token=(req.headers.get("Cookie")||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(COOKIE+"="))?.slice(COOKIE.length+1);
  if(!token)return false;
  const [exp,nonce,sig,...rest]=token.split(".");
  if(rest.length||!/^\d{10,12}$/.test(exp||"")||!UUID.test(nonce||"")||!sig||Number(exp)<=Math.floor(Date.now()/1000))return false;
  return equals(sig,await hmac(env.SESSION_SECRET,"session:"+exp+"."+nonce+":"+await hmac(env.SESSION_SECRET,"password:"+env.EDIT_PASSWORD)));
}
function sessionCookie(req,value,age){
  const secure=new URL(req.url).protocol==="https:"?"; Secure":"";
  return COOKIE+"="+value+"; Path=/; HttpOnly; SameSite=Strict; Max-Age="+age+secure;
}
function checkMutation(req){
  if(req.headers.get("Origin")!==new URL(req.url).origin||req.headers.get("X-Archive-Client")!=="1")fail(403,"不允許跨站操作。");
}
async function parseJson(req){
  if(!req.headers.get("Content-Type")?.startsWith("application/json"))fail(415,"需要 JSON 格式。");
  if(Number(req.headers.get("Content-Length")||0)>MAX_BODY)fail(413,"檔案太大。");
  const reader=req.body?.getReader();if(!reader)fail(400,"沒有資料。");
  let size=0;const chunks=[];while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BODY){await reader.cancel();fail(413,"檔案太大。");}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}
  try{return JSON.parse(new TextDecoder().decode(bytes));}catch{fail(400,"JSON 格式不正確。");}
}
async function login(req,env){
  if(typeof env.EDIT_PASSWORD!=="string" || env.EDIT_PASSWORD.length<8)fail(503,"設定未完成：請確認 EDIT_PASSWORD 已設定，且至少 8 個字元。");
  if(typeof env.SESSION_SECRET!=="string" || env.SESSION_SECRET.length<32)fail(503,"設定未完成：請確認 SESSION_SECRET 已設定，且至少 32 個字元。");
  const body=await parseJson(req);
  if(typeof body?.password!=="string"||body.password.length>512)fail(400,"請輸入密碼。");
  const now=Math.floor(Date.now()/1000), start=Math.floor(now/900)*900;
  const ip=req.headers.get("CF-Connecting-IP")||"local";
  const fingerprint=await hmac(env.SESSION_SECRET,"rate:"+ip);
  const rate=await env.DB.prepare(`INSERT INTO login_attempts(fingerprint,window_start,attempts) VALUES(?,?,1)
    ON CONFLICT(fingerprint) DO UPDATE SET attempts=CASE WHEN window_start=excluded.window_start THEN attempts+1 ELSE 1 END,
    window_start=excluded.window_start RETURNING attempts`).bind(fingerprint,start).first();
  if(rate.attempts>8)fail(429,"嘗試次數過多，請稍後再試。");
  if(!await equals(body.password,env.EDIT_PASSWORD))fail(401,"密碼不正確。");
  await env.DB.prepare("DELETE FROM login_attempts WHERE fingerprint=? OR window_start<?").bind(fingerprint,start-86400).run();
  const exp=now+SESSION_SECONDS, nonce=crypto.randomUUID();
  const sig=await hmac(env.SESSION_SECRET,"session:"+exp+"."+nonce+":"+await hmac(env.SESSION_SECRET,"password:"+env.EDIT_PASSWORD));
  return json({authorized:true},200,{"Set-Cookie":sessionCookie(req,exp+"."+nonce+"."+sig,SESSION_SECONDS)});
}

export {HTTPError,secureHeaders,json,fail,configured,validSession,sessionCookie,checkMutation,parseJson,login,UUID};
