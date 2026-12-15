import assert from 'node:assert/strict';import {harness} from './harness.mjs';
let platform={userId:'owner'};const {sql,load}=harness(()=>platform),member=load('app/api/member/route.ts'),growth=load('app/api/growth/route.ts'),portal=load('app/api/portal/route.ts'),camera=load('app/api/growth-camera/route.ts'),security=load('lib/security.ts'),policy=load('lib/growth-policy.ts');
async function call(mod,path,body,cookie='',expected=200){const response=await mod[body?'POST':'GET'](new Request('https://academy.test'+path,{method:body?'POST':'GET',headers:{origin:'https://academy.test',cookie,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));const data=await response.json();assert.equal(response.status,expected,JSON.stringify(data));return {data,cookie:response.headers.get('set-cookie')?.split(';')[0]||''};}
const mp=(action,data={},cookie='',expected=200)=>call(member,'/api/member',{action,...data},cookie,expected);
await mp('bootstrap');await mp('configure',{username:'owner',password:'Testing8'});platform=null;const owner=(await mp('login',{username:'owner',password:'Testing8'})).cookie;
const users={};for(const [name,role]of [['student','student'],['parent','parent'],['outsider','parent']]){await mp('register',{username:name,name,password:'Testing8',role,phone:'01000000000'},'',201);const id=sql.prepare('SELECT id FROM members WHERE username=?').get(name).id;await mp('approve',{id,role},owner);users[name]={id,cookie:(await mp('login',{username:name,password:'Testing8'})).cookie};}
const student=users.student,parent=users.parent;sql.prepare('UPDATE members SET student_ids=? WHERE id=?').run(JSON.stringify([student.id]),parent.id);
const today=security.kstDay(),yesterday=policy.dayBefore(today),older=policy.dayBefore(yesterday);
assert.equal(policy.defaultStudyDay('2026-12-02T15:10:00Z'),'2026-12-02');assert.equal(policy.defaultStudyDay('2026-12-02T20:59:00Z'),'2026-12-02');assert.equal(policy.defaultStudyDay('2026-12-02T21:00:00Z'),'2026-12-03');assert.equal(policy.defaultStudyDay('2026-12-03T14:00:00Z'),'2026-12-03');
const save=(data,cookie=student.cookie,expected=200)=>call(growth,'/api/growth',{action:'save',studentId:student.id,date:today,version:0,minutes:60,content:'단어와 독해 공부',homework:'done',attachments:[],...data},cookie,expected);
async function photo(date){const session=(await call(camera,'/api/growth-camera',{action:'start',date},student.cookie)).data;assert.equal(session.date,date);const form=new FormData();form.set('sessionId',session.id);form.set('capturedAt',new Date().toISOString());form.set('file',new File([new Uint8Array([255,216,255,217])],'camera.jpg',{type:'image/jpeg'}));const response=await camera.POST(new Request('https://academy.test/api/growth-camera',{method:'POST',headers:{origin:'https://academy.test',cookie:student.cookie},body:form}));assert.equal(response.status,201);return (await response.json()).id;}
await call(camera,'/api/growth-camera',{action:'start',date:older},student.cookie,400);
const photos=[];for(let i=0;i<4;i++)photos.push(await photo(today));
for(const count of [0,1,2])await save({attachments:photos.slice(0,count),submit:true},student.cookie,400);
let r=(await save({attachments:photos,submit:true})).data.record;assert.equal(r.files.length,4);
const original=r.id;
for(const cookie of [student.cookie,parent.cookie])await call(growth,'/api/growth',{action:'move-date',id:r.id,version:r.version,date:yesterday,confirm:true},cookie,403);
await call(growth,'/api/growth',{action:'move-date',id:r.id,version:r.version-1,date:yesterday,confirm:true},owner,409);assert.equal(sql.prepare('SELECT record_id FROM ops_files WHERE id=?').get(photos[0]).record_id,original);
const moved=(await call(growth,'/api/growth',{action:'move-date',id:r.id,version:r.version,date:yesterday,confirm:true},owner)).data;assert.ok(!sql.prepare('SELECT id FROM ops_records WHERE id=?').get(original));assert.ok(sql.prepare('SELECT id FROM ops_records WHERE id=?').get(moved.id));assert.equal(sql.prepare('SELECT COUNT(*) n FROM ops_files WHERE record_id=?').get(moved.id).n,4);
r=(await save({date:yesterday,version:r.version+1,attachments:photos,submit:true})).data.record;assert.equal(r.data.date,yesterday);assert.equal(r.files.length,4);
const latePhoto=await photo(yesterday);const capture=sql.prepare('SELECT * FROM growth_camera_sessions WHERE file_id=?').get(latePhoto);assert.equal(capture.study_date,yesterday);assert.equal(security.kstDay(capture.received_at),today);
r=(await save({date:yesterday,version:r.version,attachments:[...photos,latePhoto],submit:true})).data.record;assert.equal(r.files.length,5);
const newDay=(await save({content:'오늘 날짜의 별도 계획'})).data.record;assert.equal(newDay.data.date,today);assert.notEqual(newDay.id,r.id);
await call(growth,'/api/growth',{action:'move-date',id:newDay.id,version:newDay.version,date:yesterday,confirm:true},owner,409);assert.ok(sql.prepare('SELECT id FROM ops_records WHERE id=?').get(newDay.id));await save({date:older},student.cookie,403);
const first=(await call(growth,'/api/growth',{action:'comment',id:r.id,version:r.version,text:'매일 꾸준하게 공부해요.',requestId:'once-only'},owner)).data.record;
const replay=(await call(growth,'/api/growth',{action:'comment',id:r.id,version:r.version,text:'매일 꾸준하게 공부해요.',requestId:'once-only'},owner)).data.record;assert.equal(replay.version,first.version);assert.equal(replay.data.comments.length,1);
r=first;const commentId=r.data.comments[0].id;
for(const cookie of [student.cookie,parent.cookie])await call(growth,'/api/growth',{action:'trash-comment',id:r.id,version:r.version,commentId,confirm:true},cookie,403);
await call(growth,'/api/growth',{action:'trash-comment',id:r.id,version:r.version,commentId,confirm:true},owner);
let visible=(await call(growth,'/api/growth',null,parent.cookie)).data.records.find(x=>x.id===r.id);assert.equal(visible.data.comments.length,0);assert.equal(visible.data.commentTrash,undefined);assert.equal(visible.files.length,5);
const savedAfterTrash=(await save({date:yesterday,version:visible.version,attachments:[...photos,latePhoto]})).data.record;assert.equal(savedAfterTrash.data.commentTrash,undefined);
assert.equal((await call(portal,'/api/portal?id='+encodeURIComponent(r.id),null,parent.cookie)).data.record.data.commentTrash,undefined);
let trash=(await call(portal,'/api/portal?action=trash&kind=daily-study',null,owner)).data;assert.equal(trash.comments.length,1);assert.equal(trash.comments[0].commentId,commentId);
await call(portal,'/api/portal',{action:'restore',id:r.id,table:'growth_comments',commentId,confirm:true},parent.cookie,403);
await call(portal,'/api/portal',{action:'restore',id:r.id,table:'growth_comments',commentId,confirm:true},owner);
visible=(await call(growth,'/api/growth',null,parent.cookie)).data.records.find(x=>x.id===r.id);assert.equal(visible.data.comments[0].id,commentId);assert.equal(visible.data.comments[0].createdAt,first.data.comments[0].createdAt);
await call(growth,'/api/growth',{action:'trash-comment',id:r.id,version:visible.version,commentId,confirm:true},owner);
await call(portal,'/api/portal',{action:'purge',id:r.id,table:'growth_comments',commentId,confirm:true},owner);
trash=(await call(portal,'/api/portal?action=trash&kind=daily-study',null,owner)).data;assert.equal(trash.comments.length,0);assert.equal(sql.prepare('SELECT COUNT(*) n FROM ops_files WHERE record_id=?').get(r.id).n,5);assert.ok(sql.prepare('SELECT id FROM ops_records WHERE id=?').get(r.id));
console.log('PASS late-day records: KST 06:00 default, today/yesterday independent, owner date correction and collision/permission guards, photo links preserved, late camera time and 3-minimum/5-photo submission.');
console.log('PASS comment trash: owner-only delete/restore/purge, family/API privacy, original comment time and study/photos preserved, duplicate-request idempotency.');
// Month archive reaches older records without widening family permissions.
const archiveDate='2026-01-12';const archive=(await save({date:archiveDate,content:'지난달 이전의 보관 기록',submit:true},owner)).data.record;
const roster=(await call(growth,'/api/growth?action=students',null,parent.cookie)).data;assert.equal(roster.students.length,1);assert.equal(roster.records,undefined);
for(const cookie of [owner,student.cookie,parent.cookie]){const month=(await call(growth,'/api/growth?student='+student.id+'&from=2026-01-01&to=2026-01-31',null,cookie)).data;assert.deepEqual(month.records.map(r=>r.id),[archive.id]);}
await call(growth,'/api/growth?student='+student.id+'&from=2026-01-01&to=2026-01-31',null,users.outsider.cookie,403);
console.log('PASS monthly date archive: older full-month records, student-scoped queries and current parent links enforced.');
