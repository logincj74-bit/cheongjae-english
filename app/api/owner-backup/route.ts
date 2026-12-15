import {env} from 'cloudflare:workers';
import {db,active,owner,handled,json,fail,same} from '../../../lib/security';
export const dynamic='force-dynamic';
// Owner-only, read-only full backup for moving the app to another host.
// ?action=db    → every table: CREATE statement, row count, all rows (values are never shortened)
// ?action=files → full R2 object list (key, size, type), following the cursor to the end
// ?action=file&key=... → one R2 object's original bytes
// ?action=token → (owner session) a migration token valid 2 hours, so the new host can pull db/files server to server.
//   Nothing is written: the token is an HMAC of its expiry keyed by the owner's current password hash,
//   so changing the owner password cancels every token at once. It is accepted only in the X-Migration-Token header, never in the URL.
// Login sessions and rate-limit rows are left out: they are temporary and must not move.
const TTL=2*3600*1000;
async function sign(m:any,expires:number){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(String(m.password_hash)),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const mac=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`cheongjae-migrate:${m.id}:${expires}`));return Array.from(new Uint8Array(mac)).map(n=>n.toString(16).padStart(2,'0')).join('')}
const tokenOwner=()=>db().prepare("SELECT id,password_hash FROM members WHERE role='owner' AND status='active' AND password_hash IS NOT NULL ORDER BY created_at LIMIT 1").first<any>();
async function tokenOk(t:string){const m=/^(\d{13})\.([0-9a-f]{64})$/.exec(t);if(!m)return false;const expires=Number(m[1]),at=Date.now();if(!(expires>at&&expires-at<=TTL+60000))return false;
 const o=await tokenOwner();return !!o&&same(m[2],await sign(o,expires))}
const SKIP=new Set(['member_sessions','security_limits','_cf_KV','_cf_METADATA']);
export function GET(req:Request){return handled(async()=>{
 const url=new URL(req.url),action=url.searchParams.get('action')||'db',tok=req.headers.get('x-migration-token')||'';
 const byToken=!!tok&&action!=='token'&&await tokenOk(tok);
 if(!byToken){const a=await active(req);owner(a)}
 if(action==='token'){const o=await tokenOwner();if(!o)fail('원장 비밀번호가 설정되어 있어야 이전 토큰을 만들 수 있습니다.',409);const expires=Date.now()+TTL;
  return json({token:`${expires}.${await sign(o,expires)}`,expiresAt:new Date(expires).toISOString(),note:'새 사이트의 /api/migrate 화면에 붙여 넣으세요. 2시간 뒤 만료되고, 원장 비밀번호를 바꾸면 즉시 무효가 됩니다. DB에는 아무것도 저장하지 않습니다.'})}
 if(action==='db'){
  const tables=(await db().prepare("SELECT name,sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all<any>()).results;
  const out:any={exportedAt:new Date().toISOString(),skipped:[...SKIP],tables:{}};
  for(const t of tables){
   if(SKIP.has(t.name))continue;
   const rows:any[]=[];let offset=0;
   for(;;){const page=(await db().prepare(`SELECT * FROM "${t.name.replace(/"/g,'""')}" LIMIT 500 OFFSET ?`).bind(offset).all<any>()).results;rows.push(...page);if(page.length<500)break;offset+=500}
   out.tables[t.name]={sql:t.sql,count:rows.length,rows};
  }
  return json(out,200,{'Content-Disposition':`attachment; filename="cheongjae-backup-db-${out.exportedAt.slice(0,10)}.json"`});
 }
 if(!env.BUCKET)fail('파일 저장 공간이 연결되어 있지 않습니다.',503);
 if(action==='files'){
  const objects:any[]=[];let cursor:string|undefined;
  do{const page=await (env.BUCKET as R2Bucket).list({cursor,limit:1000,include:['httpMetadata']});for(const o of page.objects)objects.push({key:o.key,size:o.size,contentType:o.httpMetadata?.contentType||null,uploaded:o.uploaded});cursor=page.truncated?page.cursor:undefined}while(cursor);
  return json({exportedAt:new Date().toISOString(),count:objects.length,totalBytes:objects.reduce((s,o)=>s+o.size,0),objects});
 }
 if(action==='file'){
  const key=url.searchParams.get('key')||'';if(!key)fail('파일 key가 필요합니다.');
  const o=await (env.BUCKET as R2Bucket).get(key);if(!o)fail('파일을 찾을 수 없습니다.',404);
  return new Response(o.body,{headers:{'Content-Type':o.httpMetadata?.contentType||'application/octet-stream','Content-Disposition':`attachment; filename="${encodeURIComponent(key.split('/').pop()||'file')}"`,'Cache-Control':'no-store'}});
 }
 fail('지원하지 않는 요청입니다.');
})}
