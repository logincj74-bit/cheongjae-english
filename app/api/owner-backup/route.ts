import {env} from 'cloudflare:workers';
import {db,active,owner,handled,json,fail} from '../../../lib/security';
export const dynamic='force-dynamic';
// Owner-only, read-only full backup for moving the app to another host.
// ?action=db    → every table: CREATE statement, row count, all rows (values are never shortened)
// ?action=files → full R2 object list (key, size, type), following the cursor to the end
// ?action=file&key=... → one R2 object's original bytes
// Login sessions and rate-limit rows are left out: they are temporary and must not move.
const SKIP=new Set(['member_sessions','security_limits','_cf_KV','_cf_METADATA']);
export function GET(req:Request){return handled(async()=>{
 const a=await active(req);owner(a);
 const url=new URL(req.url),action=url.searchParams.get('action')||'db';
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
