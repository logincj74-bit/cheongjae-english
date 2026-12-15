import {db,active,owner,handled,json,origin,body,fail,safe,obj,arr,now,kstDay,audit,notify,notifyOwners} from '../../../lib/security';
import {editableStudyDay,familyStudyData,defaultStudyDay,needsExplicitStudyDate} from '../../../lib/growth-policy';
import {checkedInk,checkedWriting,hasInk,writingSize} from '../../../lib/handwriting';
import {cameraSchema,captureView} from '../../../lib/growth-camera';
import {canRead} from '../../../lib/operations-core';
export const dynamic='force-dynamic';
const KIND='daily-study';
function dateValue(value:any){const date=safe(value,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)fail('날짜를 확인해주세요.');return date}
const recordId=(student:string,date:string)=>KIND+':'+student+':'+date;
const getRecord=(id:string)=>db().prepare('SELECT * FROM ops_records WHERE id=? AND kind=?').bind(id,KIND).first<any>();
const view=(r:any,files:any[]=[])=>({id:r.id,version:r.version,createdAt:r.created_at,updatedAt:r.updated_at,data:obj(r.data),files});
async function studentsFor(a:any){
 if(!['owner','student','parent'].includes(a.role))fail('학생·학부모·원장 전용 공간입니다.',403);
 const rows=await db().prepare("SELECT id,name,info FROM members WHERE role='student' AND status='active' ORDER BY name").all<any>();
 return rows.results.filter(s=>a.role==='owner'||a.role==='student'&&s.id===a.id||a.role==='parent'&&arr(a.student_ids).includes(s.id)).map(s=>({id:s.id,name:s.name,school:obj(s.info).school||''}));
}
export function GET(req:Request){return handled(async()=>{
 const a=await active(req),url=new URL(req.url),students=await studentsFor(a),today=kstDay();
 if(url.searchParams.get('action')==='students')return json({students,today,defaultDate:defaultStudyDay(now())});
 await cameraSchema();
 const to=dateValue(url.searchParams.get('to')||today),from=dateValue(url.searchParams.get('from')||new Date(Date.parse(to+'T00:00:00Z')-6*86400000).toISOString().slice(0,10));
 if(from>to||Date.parse(to)-Date.parse(from)>30*86400000)fail('한 번에 최대 31일까지 확인할 수 있습니다.');
 const selected=url.searchParams.get('student');if(selected&&!students.some(s=>s.id===selected))fail('이 학생의 기록을 볼 수 없습니다.',403);
 if(!students.length)return json({students,records:[],today,defaultDate:defaultStudyDay(now())});
 const ids=selected?[selected]:students.map(s=>s.id),filter=` AND json_extract(data,'$.studentId') IN (${ids.map(()=>'?').join(',')})`;
 const rows=await db().prepare("SELECT * FROM ops_records WHERE kind=? AND deleted_at IS NULL AND json_extract(data,'$.date') BETWEEN ? AND ?"+filter+' ORDER BY created_at DESC LIMIT 5000').bind(KIND,from,to,...ids).all<any>();
 const readable=rows.results.filter(r=>ids.includes(obj(r.data).studentId)&&canRead(a,r)),allowed=new Set(readable.map(r=>r.id));
 const files=await db().prepare("SELECT f.id,f.name,f.mime,f.size,f.record_id,c.started_at,c.captured_at,c.received_at FROM ops_files f LEFT JOIN growth_camera_sessions c ON c.file_id=f.id JOIN ops_records r ON r.id=f.record_id WHERE r.kind=? AND r.deleted_at IS NULL AND json_extract(r.data,'$.date') BETWEEN ? AND ? AND json_extract(r.data,'$.studentId') IN ("+ids.map(()=>'?').join(',')+")").bind(KIND,from,to,...ids).all<any>();
 const byRecord=new Map<string,any[]>();for(const f of files.results)if(allowed.has(f.record_id)){const list=byRecord.get(f.record_id)||[];list.push({id:f.id,name:f.name,mime:f.mime,size:f.size,capture:captureView(f)});byRecord.set(f.record_id,list);}
 return json({students,records:readable.map(r=>view({...r,data:JSON.stringify(familyStudyData(obj(r.data),a.role==='owner'))},byRecord.get(r.id)||[])),today,defaultDate:defaultStudyDay(now())});
})}
export function POST(req:Request){return handled(async()=>{
 origin(req);const a=await active(req),b=await body(req,600000);
 if(b.action==='trash-comment'){
  owner(a);const r=await getRecord(safe(b.id,100));if(!r||r.deleted_at)fail('기록을 찾을 수 없습니다.',404);if(!b.confirm)fail('코멘트 휴지통 이동을 확인해주세요.');const d=obj(r.data),id=safe(b.commentId,100),index=(d.comments||[]).findIndex((c:any)=>c.id===id);if(index<0)fail('코멘트를 찾을 수 없습니다.',404);
  const comment=d.comments[index];d.commentTrash=[...(d.commentTrash||[]),{...comment,deletedAt:now(),originalIndex:index}];d.comments=d.comments.filter((c:any)=>c.id!==id);writingSize(d);
  const result=await db().prepare('UPDATE ops_records SET data=?,version=version+1,updated_at=? WHERE id=? AND version=? AND deleted_at IS NULL').bind(JSON.stringify(d),now(),r.id,b.version).run();if(!result.meta.changes)fail('기록이 변경되었습니다. 다시 확인해주세요.',409);await audit(a,'growth-comment-trash',r.id+':'+id);return json({ok:true});
 }
 if(b.action==='move-date'){
  owner(a);if(!b.confirm)fail('학습 날짜 정정을 확인해주세요.');const r=await getRecord(safe(b.id,100));if(!r||r.deleted_at)fail('기록을 찾을 수 없습니다.',404);const d=obj(r.data),date=dateValue(b.date);if(date>kstDay())fail('미래 날짜로 옮길 수 없습니다.');if(date===d.date)return json({ok:true,date});const id=recordId(d.studentId,date);if(await getRecord(id))fail('해당 날짜에 기록이 이미 있습니다. 기존 기록을 확인해주세요. 덮어쓰지 않았습니다.',409);
  const token=crypto.randomUUID(),time=now(),previousDate=d.date;d.date=date;d.title=d.studentName+' · '+date+' 영어 학습기록';d.dateCorrection={from:previousDate,at:time,token};
  const result=await db().batch([
   db().prepare('UPDATE OR IGNORE ops_records SET id=?,data=?,updated_at=?,version=version+1 WHERE id=? AND version=? AND deleted_at IS NULL').bind(id,JSON.stringify(d),time,r.id,b.version),
   db().prepare("UPDATE ops_files SET record_id=? WHERE record_id=? AND EXISTS(SELECT 1 FROM ops_records WHERE id=? AND json_extract(data,'$.dateCorrection.token')=?)").bind(id,r.id,id,token)
  ]);if(!result[0].meta.changes)fail('기록이 변경되었거나 이동할 날짜에 기록이 있습니다. 다시 확인해주세요.',409);await audit(a,'growth-date-correct',id);return json({ok:true,date,id});
 }
 if(b.action==='comment'||b.action==='edit-comment'){
  owner(a);const r=await getRecord(safe(b.id,100));if(!r||r.deleted_at)fail('기록을 찾을 수 없습니다.',404);const d=obj(r.data);if(!d.submittedAt)fail('제출된 기록에 코멘트를 남겨주세요.');
  const editing=b.action==='edit-comment',comments=Array.isArray(d.comments)?d.comments:[],commentId=editing?safe(b.commentId,100):'',index=editing?comments.findIndex((comment:any)=>comment.id===commentId):-1;
  if(editing&&index<0)fail('수정할 코멘트를 찾을 수 없습니다.',404);
  const previous=editing?comments[index]:null,text=safe(b.text||'',3000),handwriting=checkedInk(editing&&b.handwriting===undefined?previous.handwriting:b.handwriting),time=now();
  if(!editing&&b.requestId&&comments.some((c:any)=>c.requestId===safe(b.requestId,100)))return json({record:view(r)});
  if(!text&&!hasInk(handwriting))fail('손글씨 또는 키보드로 코멘트를 입력해주세요.');
  if(!editing&&comments.length>=50)fail('이 기록에는 코멘트를 50개까지 남길 수 있습니다.');
  d.comments=editing?comments.map((comment:any,i:number)=>i===index?{...comment,text,handwriting,updatedAt:time}:comment):[...comments,{id:crypto.randomUUID(),text,handwriting,createdAt:time,requestId:b.requestId?safe(b.requestId,100):undefined,author:'이청 원장'}];
  writingSize(d);
  const result=await db().prepare('UPDATE ops_records SET data=?,updated_at=?,version=version+1 WHERE id=? AND version=? AND deleted_at IS NULL').bind(JSON.stringify(d),now(),r.id,b.version).run();if(!result.meta.changes)fail('학생이 기록을 수정했습니다. 새로고침 후 코멘트를 다시 저장해주세요.',409);
  await audit(a,editing?'growth-comment-edit':'growth-comment',r.id);await notify(d.studentId,editing?'원장님이 영어 학습기록의 코멘트를 수정했습니다.':'원장님이 영어 학습기록에 코멘트를 남겼습니다.','/#growth-plan?student='+encodeURIComponent(d.studentId)+'&date='+d.date,r.id+':comment');
  const parents=await db().prepare("SELECT id,student_ids FROM members WHERE role='parent' AND status='active'").all<any>();for(const p of parents.results)if(arr(p.student_ids).includes(d.studentId))await notify(p.id,editing?'자녀의 영어 학습기록에 원장 코멘트가 수정되었습니다.':'자녀의 영어 학습기록에 원장 코멘트가 도착했습니다.','/#growth-plan?student='+encodeURIComponent(d.studentId)+'&date='+d.date,r.id+':comment');
  return json({record:view({...r,data:JSON.stringify(d),updated_at:now(),version:r.version+1})});
 }
 if(b.action==='delete'){
  owner(a);const r=await getRecord(safe(b.id,100));if(!r||r.deleted_at)fail('기록을 찾을 수 없습니다.',404);if(!b.confirm)fail('휴지통 이동을 확인해주세요.');const result=await db().prepare('UPDATE ops_records SET deleted_at=?,version=version+1 WHERE id=? AND version=? AND deleted_at IS NULL').bind(now(),r.id,b.version).run();if(!result.meta.changes)fail('기록이 변경되었습니다. 새로고침해주세요.',409);await audit(a,'growth-trash',r.id);return json({ok:true});
 }
 if(b.action!=='save')fail('작업을 확인해주세요.');
 if(!['owner','student'].includes(a.role))fail('학부모는 자녀의 기록을 열람할 수 있습니다.',403);
 const studentId=a.role==='student'?a.id:safe(b.studentId,100);if(a.role==='student'&&b.studentId&&b.studentId!==a.id)fail('본인의 기록만 작성할 수 있습니다.',403);
 const student=await db().prepare("SELECT id,name FROM members WHERE id=? AND role='student' AND status='active'").bind(studentId).first<any>();if(!student)fail('승인된 학생을 선택해주세요.');
 const date=dateValue(b.date),today=kstDay();if(date>today)fail('실제 학습기록은 오늘까지 작성할 수 있습니다.');if(a.role!=='owner'&&!editableStudyDay(date,today))fail('학생은 오늘과 어제의 학습기록을 작성·수정할 수 있습니다. 이전 날짜는 원장에게 요청해주세요.',403);
 if(a.role==='student'&&needsExplicitStudyDate(date,now())&&b.studyDateConfirmed!==true)return json({error:'새벽 0~6시는 어제 공부한 날짜로 저장합니다. 앱을 다시 열어 어제 기록에 작성해주세요. 오늘 새벽에 시작한 공부라면 오늘 기록 버튼을 직접 선택해주세요.',code:'STUDY_DATE_CONFIRM',suggestedDate:defaultStudyDay(now())},422);
 const id=recordId(studentId,date),old=await getRecord(id);if(old?.deleted_at)fail('휴지통에 있는 기록입니다. 원장에게 복원을 요청해주세요.',409);
 if(!Number.isInteger(b.version)||b.version!==(old?.version||0))fail('다른 화면에서 기록이 변경되었습니다. 입력 내용을 보관하고 새로고침해주세요.',409);
 const previous=old?obj(old.data):{},minutes=Number(b.minutes);if(!Number.isInteger(minutes)||minutes<0||minutes>600)fail('공부 시간은 0~600분 사이로 입력해주세요.');
 const homework=safe(b.homework||'none',10);if(!['none','done','partial','notyet'].includes(homework))fail('숙제 상태를 확인해주세요.');
 const handwriting=checkedWriting(b.handwriting===undefined?previous.handwriting:b.handwriting);
 const data:any={...previous,handwriting,title:student.name+' · '+date+' 영어 학습기록',studentId,studentName:student.name,date,plan:safe(b.plan||'',300),minutes,content:safe(b.content||'',3000),homework,question:safe(b.question||'',2000),comments:previous.comments||[],submittedAt:previous.submittedAt||null};
 if(b.submit){if((!data.content&&!hasInk(data.handwriting.content))||minutes===0)fail('공부한 내용과 실제 공부 시간을 입력한 뒤 제출해주세요.');data.submittedAt=now();}
 const ids=Array.isArray(b.attachments)?[...new Set<string>(b.attachments)]:[];if(ids.some(x=>typeof x!=='string'||x.length>100))fail('사진 정보를 확인해주세요.');
 await cameraSchema();
 const attached=[];for(const fileId of ids){const file=await db().prepare('SELECT * FROM ops_files WHERE id=?').bind(fileId).first<any>();if(!file||!['image/jpeg','image/png','image/webp'].includes(file.mime)||file.record_id&&file.record_id!==id||file.owner_id!==a.id&&file.record_id!==id)fail('첨부 사진 권한을 확인해주세요.',403);const capture=await db().prepare('SELECT * FROM growth_camera_sessions WHERE file_id=? AND received_at IS NOT NULL').bind(file.id).first<any>();if(a.role==='student'&&(!capture||capture.owner_id!==a.id||capture.study_date!==date&&file.record_id!==id))fail('앱 카메라에서 오늘 직접 촬영한 사진만 사용할 수 있습니다.',403);attached.push({id:file.id,name:file.name,mime:file.mime,size:file.size,capture:captureView(capture)});}
 if(a.role==='student'&&b.submit&&attached.length<3)fail('공부한 흔적을 카메라로 최소 3장 촬영한 뒤 제출해주세요. 3장보다 더 올려도 됩니다.');
 if(a.role==='student'&&previous.submittedAt&&!b.submit){const count=await db().prepare('SELECT COUNT(*) AS n FROM ops_files WHERE record_id=?').bind(id).first<any>();if(attached.length<Math.min(3,Number(count?.n||0)))fail('제출한 기록의 사진은 최소 3장을 유지해주세요. 기존 기록은 저장된 사진 수를 유지해주세요.');}
 writingSize(data);
 const time=now();if(b.studyDateConfirmed===true&&a.role==='student')data.studyDateSelection={date,confirmedAt:time};const result=old?await db().prepare('UPDATE ops_records SET data=?,updated_at=?,version=version+1 WHERE id=? AND version=? AND deleted_at IS NULL').bind(JSON.stringify(data),time,id,b.version).run():await db().prepare("INSERT INTO ops_records(id,kind,author_id,audience,targets,data,created_at,updated_at) VALUES(?,?,?,'private','[]',?,?,?) ON CONFLICT(id) DO NOTHING").bind(id,KIND,studentId,JSON.stringify(data),time,time).run();
 if(!result.meta.changes)fail('다른 화면에서 기록이 변경되었습니다. 새로고침해주세요.',409);
 const oldFiles=await db().prepare('SELECT id FROM ops_files WHERE record_id=?').bind(id).all<any>();for(const file of oldFiles.results)if(!ids.includes(file.id))await db().prepare('UPDATE ops_files SET record_id=NULL WHERE id=?').bind(file.id).run();for(const fileId of ids)await db().prepare('UPDATE ops_files SET record_id=? WHERE id=?').bind(id,fileId).run();
 if(b.submit){await notifyOwners(student.name+' 학생이 영어 학습기록을 제출했습니다.','/#growth-plan?student='+encodeURIComponent(studentId)+'&date='+date,id+':submitted');const parents=await db().prepare("SELECT id,student_ids FROM members WHERE role='parent' AND status='active'").all<any>();for(const p of parents.results)if(arr(p.student_ids).includes(studentId))await notify(p.id,student.name+' 학생의 오늘 영어 학습기록이 도착했습니다.','/#growth-plan?student='+encodeURIComponent(studentId)+'&date='+date,id+':submitted');await audit(a,'growth-submit',id);}
 return json({record:view({id,version:(old?.version||0)+1,created_at:old?.created_at||time,updated_at:time,data:JSON.stringify(familyStudyData(data,a.role==='owner'))},attached)});
})}
