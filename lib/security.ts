import {env,waitUntil} from 'cloudflare:workers';
import {deliverPush} from './push';
import {getChatGPTUser} from '../app/chatgpt-auth';
export const OWNER_EMAIL='logincj@daum.net';
export const PHONE='01050422052';
export const now=()=>new Date().toISOString();
export const kstDay=(s=now())=>new Date(new Date(s).getTime()+9*3600000).toISOString().slice(0,10);
export const db=()=>{if(!env.DB)throw new AppError('저장 공간을 연결하고 있습니다.',503);return env.DB};
export class AppError extends Error{status:number;retryAfter?:number;constructor(message:string,status=400){super(message);this.status=status}}
export function fail(message:string,status=400):never{throw new AppError(message,status)}
export const json=(value:any,status=200,headers:any={})=>Response.json(value,{status,headers:{'Cache-Control':'no-store',...headers}});
export async function handled(fn:()=>Promise<Response>){try{return await fn()}catch(e){if(e instanceof AppError)return json({error:e.message,...(e.retryAfter?{retryAfter:e.retryAfter}:{})},e.status,e.retryAfter?{'Retry-After':String(e.retryAfter)}:{});return json({error:'요청을 완료하지 못했습니다. 입력 내용은 유지됩니다. 다시 시도해주세요.'},500)}}
export function origin(req:Request){if(req.headers.get('origin')!==new URL(req.url).origin)fail('요청 출처를 확인해주세요.',403)}
export async function body(req:Request,max=600000){const raw=await req.text();if(raw.length>max)fail('입력 내용이 너무 깁니다.',413);try{const x=JSON.parse(raw);if(!x||typeof x!=='object'||Array.isArray(x))fail('입력 형식을 확인해주세요.');return x}catch{fail('입력 형식을 확인해주세요.')}}
export const safe=(v:any,max=4000)=>{if(typeof v!=='string'||v.trim().length>max)fail('입력 항목과 길이를 확인해주세요.');return v.trim()};
export const phone=(v:any)=>{const p=safe(v||'',40).replace(/\D/g,'');if(p&&!/^01[016789]\d{7,8}$/.test(p))fail('휴대폰 번호를 확인해주세요.');return p};
export const arr=(v:any):string[]=>{try{const a=JSON.parse(v||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string'):[]}catch{return []}};
export const obj=(v:any)=>{try{return JSON.parse(v||'{}')}catch{return {}}};
export async function hash(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(n=>n.toString(16).padStart(2,'0')).join('')}
export const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32))).map(n=>n.toString(16).padStart(2,'0')).join('');
export async function passwordHash(password:string,salt:string){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:100000,hash:'SHA-256'},key,256);return Array.from(new Uint8Array(bits)).map(n=>n.toString(16).padStart(2,'0')).join('')}
export function same(a:string,b:string){if(a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0}
export async function limited(key:string,max=8,seconds=900){const at=Date.now(),r=await db().prepare('SELECT hits,expires FROM security_limits WHERE key=?').bind(key).first<any>();if(r&&r.expires>at&&r.hits>=max)fail('시도 횟수가 많습니다. 잠시 후 다시 시도해주세요.',429);await db().prepare('INSERT INTO security_limits(key,hits,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN expires<? THEN 1 ELSE hits+1 END,expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END').bind(key,at+seconds*1000,at,at).run()}
export async function actor(req:Request){const token=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('cj_session='))?.slice(11);if(token){const m=await db().prepare('SELECT m.*,s.expires_at AS session_expires_at FROM member_sessions s JOIN members m ON m.id=s.member_id WHERE s.token_hash=? AND s.expires_at>?').bind(await hash(token),now()).first<any>();if(m&&m.status==='active'||m&&m.status==='pending')return m}
 const u=await getChatGPTUser();if(u?.email?.toLowerCase()===OWNER_EMAIL){const m=await db().prepare('SELECT * FROM members WHERE id=?').bind(u.userId).first<any>();if(m?.status==='active')return m;return {id:u.userId,name:u.displayName||'영어원장',email:u.email,role:'owner',requested_role:'owner',status:'active',student_ids:'[]',must_change:0,bootstrap:true}}
 return null;
}
export async function active(req:Request){const a=await actor(req);if(!a)fail('로그인 후 이용해주세요.',401);if(a.status!=='active')fail('원장 승인 후 이용할 수 있습니다.',403);if(a.must_change)fail('임시 비밀번호를 먼저 변경해주세요.',403);return a}
export const owner=(a:any)=>{if(a?.role!=='owner')fail('원장만 이용할 수 있습니다.',403);return a};
export function memberView(m:any,self=false){return {id:m.id,username:m.username||'',name:m.name,role:m.role,requestedRole:m.requested_role,status:m.status,studentIds:arr(m.student_ids),info:obj(m.info),phone:['student','parent'].includes(m.role)||self?m.phone||'':undefined,mustChange:!!m.must_change,bootstrap:!!m.bootstrap}}
export async function session(req:Request,m:any){const token=random();await db().prepare('INSERT INTO member_sessions(token_hash,member_id,expires_at) VALUES(?,?,?)').bind(await hash(token),m.id,new Date(Date.now()+7*86400000).toISOString()).run();return `cj_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${new URL(req.url).protocol==='https:'?'; Secure':''}`}
export async function audit(a:any,action:string,subject:string){await db().prepare('INSERT INTO ops_audit(id,actor,action,subject,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),a?.id||'guest',action,subject,now()).run()}
export async function notify(recipient:string,title:string,path:string,key?:string){const id=key?await hash(recipient+key):crypto.randomUUID();await db().prepare('INSERT INTO app_notifications(id,recipient,title,path,created_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,path=excluded.path,read_at=NULL,created_at=excluded.created_at').bind(id,recipient,title,path,now()).run();waitUntil(deliverPush(recipient,id,path).catch(()=>{}))}
export async function notifyOwners(title:string,path:string,key?:string){const rows=await db().prepare("SELECT id FROM members WHERE role='owner' AND status='active'").all<any>();if(!rows.results.length)await notify('__owner_inbox',title,path,key);for(const m of rows.results)await notify(m.id,title,path,key)}

// Limits belong to a credential version, so an owner reset releases old locks on every device.
export async function loginLimitKey(username:string,salt:string,req:Request){return 'login-v2:'+await hash(username+'|'+salt+'|'+(req.headers.get('cf-connecting-ip')||'unknown'))}
export async function checkLoginLimit(key:string){const r=await db().prepare('SELECT hits,expires FROM security_limits WHERE key=?').bind(key).first<any>();if(r&&r.expires>Date.now()&&r.hits>=6){const seconds=Math.max(1,Math.ceil((r.expires-Date.now())/1000));const error=new AppError('로그인 실패가 반복되어 '+Math.ceil(seconds/60)+'분 후 다시 시도할 수 있습니다. 원장이 임시 비밀번호를 새로 발급하면 바로 로그인할 수 있습니다.',429);error.retryAfter=seconds;throw error}}
export async function renewSession(req:Request,m:any){
 if(!m?.session_expires_at||new Date(m.session_expires_at).getTime()-Date.now()>6*86400000)return {};
 const token=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('cj_session='))?.slice(11);if(!token)return {};
 const changed=await db().prepare('UPDATE member_sessions SET expires_at=? WHERE token_hash=? AND member_id=? AND expires_at>?').bind(new Date(Date.now()+7*86400000).toISOString(),await hash(token),m.id,now()).run();
 return changed.meta.changes?{'Set-Cookie':`cj_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${new URL(req.url).protocol==='https:'?'; Secure':''}`} : {};
}
