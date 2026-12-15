import seeds from '../../../data/mbti-library.json';
import {active,owner,db,handled,json,origin,body,fail,safe,obj,now,audit} from '../../../lib/security';
export const dynamic='force-dynamic';
const allowed = (a:any, doc:any) => a.role==='owner' || doc.code!=='groups' && (!doc.code.startsWith('parent_') || a.role==='parent');
async function read(code:string) {
  const seed=seeds.find(doc=>doc.code===code);
  if(!seed)fail('자료를 확인해주세요.',404);
  const row=await db().prepare('SELECT value FROM app_settings WHERE key=?').bind('mbti-library:'+code).first<any>();
  return {row,doc:row?obj(row.value):{code,collection:seed.collection,content:seed.content,revision:0,archived_at:seed.archivedAt,purged_at:seed.purgedAt}};
}
export function GET(req:Request){return handled(async()=>{
  const a=owner(await active(req)),collection=new URL(req.url).searchParams.get('collection')||'type';
  const docs=[];
  for(const seed of seeds.filter(doc=>doc.collection===collection)) {
    if(!allowed(a,seed))continue;
    const {doc}=await read(seed.code);
    if(a.role!=='owner'&&(doc.archived_at||doc.purged_at))continue;
    if(a.role!=='owner'&&doc.collection==='type'&&doc.content)doc.content={...doc.content,sections:doc.content.sections.filter((section:any)=>section.id!==12&&!section.archived_at&&!section.purged_at)};
    docs.push(doc);
  }
  return json(docs);
})}
export function POST(req:Request){return handled(async()=>{
  origin(req);const a=owner(await active(req)),b=await body(req,150000),code=safe(b.target_code,40),{row,doc}=await read(code);
  if(b.expected_revision!==doc.revision)fail('다른 화면에서 수정되었습니다. 다시 불러와 주세요.',409);
  if(doc.purged_at)fail('영구삭제된 자료입니다.',409);
  const next=structuredClone(doc),part=b.section_id?next.content?.sections.find((section:any)=>section.id===b.section_id):null;
  if(b.section_id&&!part)fail('항목을 확인해주세요.');
  if(b.action==='save') {
    if(!part||part.archived_at||part.purged_at||doc.archived_at)fail('수정할 항목을 확인해주세요.');
    next.content.title=safe(b.document_title,200);next.content.frontmatter=safe(b.document_frontmatter||'',10000);
    part.title=safe(b.section_title,200);part.body=safe(b.section_body,60000);
    if(!part.title||!part.body)fail('제목과 본문을 입력해주세요.');
  } else {
    if(!['archive','restore','purge'].includes(b.action)||!b.confirm)fail('관리 작업을 확인해주세요.');
    const target=part||next;
    if(b.action==='archive')target.archived_at=now();
    if(b.action==='restore') {if(target.purged_at)fail('영구삭제된 항목은 복원할 수 없습니다.');target.archived_at=null;}
    if(b.action==='purge') {if(!target.archived_at)fail('휴지통 항목만 영구삭제할 수 있습니다.');target.purged_at=now();if(part){part.body='';part.title='삭제된 항목';}else next.content=null;}
  }
  next.revision++;next.updated_at=now();const value=JSON.stringify(next),key='mbti-library:'+code;
  const result=row?await db().prepare('UPDATE app_settings SET value=? WHERE key=? AND value=?').bind(value,key,row.value).run():await db().prepare('INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING').bind(key,value).run();
  if(!result.meta.changes)fail('다른 화면에서 변경되었습니다.',409);
  await audit(a,'mbti-library-'+b.action,code);return json(next);
})}
