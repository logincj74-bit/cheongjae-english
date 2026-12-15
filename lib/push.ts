import {env} from 'cloudflare:workers';
import webpush from 'web-push';
export async function pushKeys(){const k='private:push-vapid';let row=await env.DB!.prepare('SELECT value FROM app_settings WHERE key=?').bind(k).first<any>();if(!row){const value=JSON.stringify(webpush.generateVAPIDKeys());await env.DB!.prepare('INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING').bind(k,value).run();row=await env.DB!.prepare('SELECT value FROM app_settings WHERE key=?').bind(k).first<any>()}return JSON.parse(row.value)}
export function validEndpoint(endpoint:string){try{const u=new URL(endpoint);return u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')&&['fcm.googleapis.com','updates.push.services.mozilla.com','push.apple.com','notify.windows.com'].some(host=>u.hostname===host||u.hostname.endsWith('.'+host))}catch{return false}}
export async function subscriptions(recipient:string){const rs=await env.DB!.prepare("SELECT key,value FROM app_settings WHERE key LIKE 'push:%'").all<any>();return rs.results.flatMap(row=>{try{const value=JSON.parse(row.value);return value.memberId===recipient?[{...value,key:row.key}]:[]}catch{return []}})}
export async function deliverPush(recipient:string,id:string,path:string,onlyKey?:string){
 const subs=(await subscriptions(recipient)).filter(s=>!onlyKey||s.key===onlyKey),result={subscribed:subs.length,accepted:0,failed:0,expired:0};
 if(!subs.length)return result;
 const active=await env.DB!.prepare("SELECT id FROM members WHERE id=? AND status='active'").bind(recipient).first();if(!active)return result;
 const keys=await pushKeys();
 await Promise.all(subs.map(async sub=>{
  if(sub.lastStatus===404||sub.lastStatus===410){result.expired++;return}
  let status:number|string='encryption-error';
  try{
   if(!validEndpoint(sub.endpoint))throw Error('invalid-endpoint');
   const request=webpush.generateRequestDetails({endpoint:sub.endpoint,keys:sub.keys},JSON.stringify({title:'청재 새 알림',body:'새 소식이 도착했습니다. 로그인 후 알림함을 확인해주세요.',id,path}),{TTL:86400,urgency:'high',vapidDetails:{subject:'mailto:logincj@daum.net',publicKey:keys.publicKey,privateKey:keys.privateKey}});
   status='network-error';
   const send=()=>fetch(request.endpoint,{method:'POST',headers:request.headers,body:new Uint8Array(request.body).buffer as ArrayBuffer,signal:AbortSignal.timeout(7000)});
   let response=await send();
   // Retry a transient provider failure once; never retry rejected credentials or expired endpoints.
   if(response.status>=500){await response.body?.cancel();response=await send()}
   status=response.status;await response.body?.cancel();
   if(response.ok)result.accepted++;
   else if(status===404||status===410)result.expired++;
   else result.failed++;
  }catch{result.failed++}
  // Record a minimal result, without storing provider response bodies or sending endpoints to logs.
  const row=await env.DB!.prepare('SELECT value FROM app_settings WHERE key=?').bind(sub.key).first<any>();
  if(row){try{const saved=JSON.parse(row.value);if(saved.memberId===recipient&&saved.endpoint===sub.endpoint){saved.lastAttempt=new Date().toISOString();saved.lastStatus=status;await env.DB!.prepare('UPDATE app_settings SET value=? WHERE key=? AND value=?').bind(JSON.stringify(saved),sub.key,row.value).run()}}catch{}}
  if(status!==201&&status!==200&&status!==202)console.warn('push_delivery_failed',JSON.stringify({status}));
 }));return result;
}
