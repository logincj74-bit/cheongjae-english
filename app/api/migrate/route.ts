import {env} from 'cloudflare:workers';
import {active,owner,origin,body,handled,json,fail} from '../../../lib/security';
export const dynamic='force-dynamic';
// Owner-only, one-time move from the old ChatGPT Sites app to this host.
// The old app's owner makes a 2-hour token at /api/owner-backup?action=token; this route pulls with it, server to server,
// sending it only in the X-Migration-Token header.
// step "db"    → saves the old app's full DB backup JSON into R2 migration/ (Claude loads it into D1 afterwards)
// step "files" → copies uploaded files that are not here yet, a few per call, until none remain. Nothing here is deleted.
const SOURCE=String((env as any).MIGRATE_SOURCE||'https://cheongjae-english-academy.logincj.chatgpt.site');
const MAX_FILES=8,MAX_BYTES=60*1024*1024;
const page=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>청재영어 자료 옮기기</title>
<style>body{font-family:system-ui,sans-serif;max-width:560px;margin:24px auto;padding:0 16px;line-height:1.6}input,button{font-size:16px;padding:10px;width:100%;box-sizing:border-box;margin:6px 0}button{background:#1f4f8f;color:#fff;border:0;border-radius:8px}pre{background:#f4f4f4;padding:10px;white-space:pre-wrap;font-size:14px}</style>
<h1>청재영어 자료 옮기기</h1><p>옛 사이트의 DB와 사진·영상을 이 사이트로 복사합니다. 옛 사이트 자료는 지우지 않습니다.</p>
<label>옛 사이트 이전 토큰<input id="t" autocomplete="off" placeholder="옛 사이트 화면의 글을 모두 붙여 넣기"></label><button id="go">옮기기 시작</button><pre id="log">대기 중</pre>
<script>
const log=m=>{document.getElementById('log').textContent+='\\n'+m};
async function step(token,name){const r=await fetch('/api/migrate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,step:name})});const j=await r.json().catch(()=>({error:'응답을 읽지 못했습니다.'}));if(!r.ok)throw new Error(j.error||j.message||('오류 '+r.status));return j}
document.getElementById('go').onclick=async e=>{const m=document.getElementById('t').value.match(/[0-9]{13}[.][0-9a-f]{64}/);if(!m)return alert('토큰을 찾지 못했습니다. 옛 사이트 화면의 글을 모두 복사해 붙여 주세요.');const token=m[0];e.target.disabled=true;document.getElementById('log').textContent='시작';
try{const d=await step(token,'db');log('DB 백업 저장: '+d.key+' (표 '+d.tables+'개, '+d.rows+'행)');
for(;;){const f=await step(token,'files');log('파일 '+f.done+' / '+f.total+' (이번에 '+f.copied+'개)');if(f.remaining===0)break}
log('\\n끝났습니다. Claude에게 "옮기기 끝났어"라고 알려 주세요.')}catch(err){log('멈춤: '+err.message+'\\n다시 누르면 이어서 진행합니다.')}e.target.disabled=false};
</script></html>`;
export function GET(req:Request){return handled(async()=>{const a=await active(req);owner(a);return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})})}
async function pull(path:string,token:string){const r=await fetch(`${SOURCE}/api/owner-backup?${path}`,{headers:{'User-Agent':'cheongjae-migrate','X-Migration-Token':token}});if(!r.ok)fail(`옛 사이트 응답 ${r.status}: 토큰이 맞는지, 만료되지 않았는지 확인해 주세요.`,502);return r}
export function POST(req:Request){return handled(async()=>{origin(req);const a=await active(req);owner(a);
 if(!env.BUCKET)fail('파일 저장 공간이 연결되어 있지 않습니다.',503);const bucket=env.BUCKET as R2Bucket;
 const b:any=await body(req,2000),token=String(b.token||'');if(!/^\d{13}\.[0-9a-f]{64}$/.test(token))fail('토큰 형식을 확인해 주세요.');
 if(b.step==='db'){const text=await (await pull('action=db',token)).text();let d:any;try{d=JSON.parse(text)}catch{fail('옛 사이트 DB 백업을 읽지 못했습니다.',502)}
  if(!d?.tables||!d.exportedAt)fail('옛 사이트 DB 백업 형식이 다릅니다.',502);const key=`migration/db-${String(d.exportedAt).replace(/[^0-9TZ-]/g,'')}.json`;
  await bucket.put(key,text,{httpMetadata:{contentType:'application/json'}});const ts=Object.values(d.tables) as any[];
  return json({key,tables:ts.length,rows:ts.reduce((s,t)=>s+(t.rows?.length||0),0)})}
 if(b.step==='files'){const list:any=await (await pull('action=files',token)).json();const remote=(list.objects||[]).filter((o:any)=>typeof o.key==='string'&&!o.key.startsWith('static/')&&!o.key.startsWith('migration/'));
  const here=new Map<string,number>();let cursor:string|undefined;do{const p=await bucket.list({cursor,limit:1000});for(const o of p.objects)here.set(o.key,o.size);cursor=p.truncated?p.cursor:undefined}while(cursor);
  const todo=remote.filter((o:any)=>here.get(o.key)!==o.size);let copied=0,bytes=0;
  for(const o of todo){if(copied>=MAX_FILES||(copied>0&&bytes+o.size>MAX_BYTES))break;const r=await pull(`action=file&key=${encodeURIComponent(o.key)}`,token);const buf=await r.arrayBuffer();if(buf.byteLength!==o.size)fail(`파일 크기가 다릅니다: ${o.key}`,502);
   await bucket.put(o.key,buf,{httpMetadata:{contentType:o.contentType||r.headers.get('content-type')||'application/octet-stream'}});copied++;bytes+=o.size}
  const remaining=todo.length-copied;return json({total:remote.length,done:remote.length-remaining,copied,remaining})}
 fail('지원하지 않는 단계입니다.')})}
