import {env} from 'cloudflare:workers';
import {db,active,owner,handled,json,fail,obj,hash,same,random} from '../../../lib/security';
export const dynamic='force-dynamic';
// Owner-only, read-only full backup for moving the app to another host.
// ?action=db    → every table: CREATE statement, row count, all rows (values are never shortened)
// ?action=files → full R2 object list (key, size, type), following the cursor to the end
// ?action=file&key=... → one R2 object's original bytes
// ?action=token → (owner session) a one-time migration token valid 6 hours, so the new host can pull db/files server to server
// ?action=token-revoke → (owner session) cancel the token
// Login sessions and rate-limit rows are left out: they are temporary and must not move.
const TOKEN_KEY='migration_token';
async function tokenOk(t:string){if(!/^[0-9a-f]{64}$/.test(t))return false;const r=await db().prepare('SELECT value FROM app_settings WHERE key=?').bind(TOKEN_KEY).first<any>();if(!r)return false;const v=obj(r.value);return typeof v.hash==='string'&&Number(v.expires)>Date.now()&&same(v.hash,await hash(t))}
const SKIP=new Set(['member_sessions','security_limits','_cf_KV','_cf_METADATA']);
export function GET(req:Request){return handled(async()=>{
 const url=new URL(req.url),action=url.searchParams.get('action')||'db',tok=url.searchParams.get('token')||'';
 const byToken=!!tok&&action!=='token'&&action!=='token-revoke'&&await tokenOk(tok);
 if(!byToken){const a=await active(req);owner(a)}
 if(action==='token'){const t=random(),expires=Date.now()+6*3600*1000;await db().prepare('INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(TOKEN_KEY,JSON.stringify({hash:await hash(t),expires})).run();return json({token:t,expiresAt:new Date(expires).toISOString(),note:'새 사이트의 /api/migrate 화면에 붙여 넣으세요. 6시간 뒤 자동으로 만료됩니다.'})}
 if(action==='token-revoke'){await db().prepare('DELETE FROM app_settings WHERE key=?').bind(TOKEN_KEY).run();return json({revoked:true})}
 if(action==='db'){
  const tables=(await db().prepare("SELECT name,sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all<any>()).results;
  const out:any={exportedAt:new Date().toISOString(),skipped:[...SKIP],tables:{}};
  for(const t of tables){
   if(SKIP.has(t.name))continue;
   const rows:any[]=[];let offset=0;
   for(;;){const page=(await db().prepare(`SELECT * FROM "${t.name.replace(/"/g,'""')}" LIMIT 500 OFFSET ?`).bind(offset).all<any>()).results;rows.push(...page);if(page.length<500)break;offset+=500}
   const kept=t.name==='app_settings'?rows.filter(r=>r.key!==TOKEN_KEY):rows;
   out.tables[t.name]={sql:t.sql,count:kept.length,rows:kept};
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
