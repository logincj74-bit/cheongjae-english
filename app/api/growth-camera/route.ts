import {editableStudyDay} from '../../../lib/growth-policy';
import {env} from 'cloudflare:workers';
import {db,active,origin,handled,json,fail,body,safe,now,kstDay,limited} from '../../../lib/security';
import {cameraSchema,captureView} from '../../../lib/growth-camera';
export const dynamic='force-dynamic';
export function POST(req:Request){return handled(async()=>{
 origin(req);const a=await active(req);if(!['student','owner'].includes(a.role))fail('학생과 원장만 학습 사진을 촬영할 수 있습니다.',403);
 await cameraSchema();
 if(req.headers.get('content-type')?.includes('application/json')){
  const b=await body(req,2000);if(b.action!=='start')fail('카메라 촬영을 다시 시작해주세요.');await limited('growth-camera:'+a.id,60,3600);
  const startedAt=now(),today=kstDay(startedAt),date=safe(b.date||today,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||date>today||a.role==='student'&&!editableStudyDay(date,today))fail('오늘 또는 어제의 학습 날짜를 선택해주세요.');const id=crypto.randomUUID(),expiresAt=new Date(Date.now()+10*60000).toISOString();
  await db().prepare('INSERT INTO growth_camera_sessions(id,owner_id,study_date,started_at,expires_at) VALUES(?,?,?,?,?)').bind(id,a.id,date,startedAt,expiresAt).run();
  return json({id,startedAt,expiresAt,date});
 }
 if(!env.BUCKET)fail('사진 저장 공간을 연결하고 있습니다.',503);
 const form=await req.formData(),sessionId=safe(form.get('sessionId'),100),capturedAt=safe(form.get('capturedAt'),40),file=form.get('file');
 if(!/^\d{4}-\d{2}-\d{2}T.*Z$/.test(capturedAt)||!Number.isFinite(Date.parse(capturedAt)))fail('촬영 시각을 확인해주세요.');
 if(!(file instanceof File)||!file.size||file.size>10*1024*1024||file.type!=='image/jpeg')fail('카메라로 촬영한 JPG 사진만 저장할 수 있습니다.');
 const bytes=new Uint8Array(await file.arrayBuffer());if(bytes[0]!==255||bytes[1]!==216)fail('촬영 사진 형식을 확인해주세요.');
 const session=await db().prepare('SELECT * FROM growth_camera_sessions WHERE id=? AND owner_id=?').bind(sessionId,a.id).first<any>(),time=now();
 if(!session||session.expires_at<time||a.role==='student'&&!editableStudyDay(session.study_date,kstDay(time))||session.file_id)fail('촬영 시간이 만료되었거나 이미 저장한 사진입니다. 카메라를 다시 열어주세요.',409);
 const id=crypto.randomUUID(),key='uploads/'+id,name='영어학습_직접촬영.jpg';
 const reserved=await db().prepare('UPDATE growth_camera_sessions SET file_id=? WHERE id=? AND owner_id=? AND file_id IS NULL AND expires_at>=?').bind(id,sessionId,a.id,time).run();
 if(!reserved.meta.changes)fail('이미 저장한 촬영입니다. 카메라를 다시 열어주세요.',409);
 try{
  await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:'image/jpeg'}});
  await db().batch([
   db().prepare('INSERT INTO ops_files(id,owner_id,object_key,name,mime,size,created_at) VALUES(?,?,?,?,?,?,?)').bind(id,a.id,key,name,'image/jpeg',file.size,time),
   db().prepare('UPDATE growth_camera_sessions SET captured_at=?,received_at=? WHERE id=? AND file_id=?').bind(capturedAt,time,sessionId,id)
  ]);
 }catch(error){await db().prepare('UPDATE growth_camera_sessions SET file_id=NULL WHERE id=? AND file_id=? AND received_at IS NULL').bind(sessionId,id).run();throw error;}
 return json({id,name,mime:'image/jpeg',size:file.size,capture:captureView({...session,captured_at:capturedAt,received_at:time})},201);
})}
