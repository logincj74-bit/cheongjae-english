import assert from 'node:assert/strict';
import {harness} from './harness.mjs';
let platform={userId:'owner'};const {sql,load,BUCKET}=harness(()=>platform),member=load('app/api/member/route.ts'),growth=load('app/api/growth/route.ts'),portal=load('app/api/portal/route.ts'),files=load('app/api/files/route.ts'),camera=load('app/api/growth-camera/route.ts'),security=load('lib/security.ts');
async function call(module,path,method='GET',data,cookie='',status=200,headers={}){const response=await module[method](new Request('https://academy.test'+path,{method,headers:{origin:'https://academy.test',cookie,'content-type':'application/json',...headers},...(data?{body:JSON.stringify(data)}:{})}));let result;try{result=await response.json();}catch{}assert.equal(response.status,status,JSON.stringify(result));return {result,cookie:response.headers.get('set-cookie')?.split(';')[0]||''};}
const mp=(action,data={},cookie='',status=200)=>call(member,'/api/member','POST',{action,...data},cookie,status);
await mp('bootstrap');await mp('configure',{username:'ownerlogin',password:'Testing8'});platform=null;const owner=(await mp('login',{username:'ownerlogin',password:'Testing8'})).cookie;
const people={};for(const [name,role] of [['studentA','student'],['studentB','student'],['parentA','parent'],['parentB','parent'],['teacherA','teacher']]){await mp('register',{username:name,password:'Testing8',name,role,phone:'01000000000'},'',201);const id=sql.prepare('SELECT id FROM members WHERE username=?').get(name.toLowerCase()).id;await mp('approve',{id,role},owner);people[name]={id,cookie:(await mp('login',{username:name,password:'Testing8'})).cookie};}
const A=people.studentA,B=people.studentB,P=people.parentA,Q=people.parentB,T=people.teacherA;sql.prepare('UPDATE members SET student_ids=? WHERE id=?').run(JSON.stringify([A.id]),P.id);sql.prepare('UPDATE members SET student_ids=? WHERE id=?').run(JSON.stringify([B.id]),Q.id);
const today=security.kstDay(),yesterday=new Date(Date.parse(today)-86400000).toISOString().slice(0,10),tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10);
const save=(data,cookie=A.cookie,status=200)=>call(growth,'/api/growth','POST',{action:'save',studentId:A.id,date:today,version:0,minutes:0,content:'',homework:'none',attachments:[],...data},cookie,status);
await call(growth,'/api/growth','GET',null,'',401);await call(growth,'/api/growth','GET',null,T.cookie,403);await save({},P.cookie,403);await save({studentId:B.id},A.cookie,403);await save({date:new Date(Date.parse(today)-2*86400000).toISOString().slice(0,10)},A.cookie,403);await save({date:tomorrow},A.cookie,400);await save({date:'2026-02-30'},owner,400);await save({minutes:601},A.cookie,400);await save({submit:true},A.cookie,400);
// A private draft is available only to the student and owner; no draft notifications.
const initialNotices=sql.prepare('SELECT COUNT(*) n FROM app_notifications').get().n;
let record=(await save({plan:'단어 복습',minutes:20,content:'단어 10개'})).result.record;assert.equal(record.version,1);assert.equal(record.data.studentName,'studentA');assert.equal(sql.prepare('SELECT COUNT(*) n FROM app_notifications').get().n,initialNotices);
assert.equal((await call(growth,'/api/growth','GET',null,A.cookie)).result.records.length,1);assert.equal((await call(growth,'/api/growth','GET',null,P.cookie)).result.records.length,0);await call(portal,'/api/portal?id='+record.id,'GET',null,P.cookie,403);
await save({version:0,content:'stale'},A.cookie,409);
// Uploaded evidence must belong to this student, and file access follows live family links.
await call(camera,'/api/growth-camera','POST',{action:'start'},P.cookie,403);
await call(camera,'/api/growth-camera','POST',{action:'start'},T.cookie,403);
await save({version:1,minutes:60,content:'사진 없는 제출',submit:true},A.cookie,400);
async function captureUpload(person,sessionId,capturedAt=new Date().toISOString(),expected=201){
 const form=new FormData();form.set('file',new File([new Uint8Array([255,216,255,217])],'camera.jpg',{type:'image/jpeg'}));form.set('sessionId',sessionId);form.set('capturedAt',capturedAt);
 const response=await camera.POST(new Request('https://academy.test/api/growth-camera',{method:'POST',headers:{origin:'https://academy.test',cookie:person.cookie},body:form}));const result=await response.json();assert.equal(response.status,expected,JSON.stringify(result));return result;
}
const session=(await call(camera,'/api/growth-camera','POST',{action:'start'},A.cookie)).result;
await captureUpload(B,session.id,undefined,409);
const evidence=await captureUpload(A,session.id);assert.equal(evidence.capture.source,'camera');assert.ok(evidence.capture.capturedAt);assert.ok(evidence.capture.receivedAt);assert.equal(evidence.capture.sessionStartedAt,session.startedAt);
await captureUpload(A,session.id,undefined,409);
const expired=(await call(camera,'/api/growth-camera','POST',{action:'start'},A.cookie)).result;sql.prepare('UPDATE growth_camera_sessions SET expires_at=? WHERE id=?').run('2000-01-01T00:00:00.000Z',expired.id);await captureUpload(A,expired.id,undefined,409);
for(const [id,person] of [['evidence-b',B],['gallery-a',A]]){await BUCKET.put(id,new Uint8Array([137,80,78,71]));sql.prepare('INSERT INTO ops_files(id,owner_id,object_key,name,mime,size,created_at) VALUES(?,?,?,?,?,?,?)').run(id,person.id,id,id+'.png','image/png',4,new Date().toISOString());}
await save({version:1,attachments:['gallery-a']},A.cookie,403);

await save({version:1,attachments:['evidence-b']},A.cookie,403);
const extraPhotos=[];for(let i=0;i<3;i++){const started=(await call(camera,'/api/growth-camera','POST',{action:'start'},A.cookie)).result;extraPhotos.push(await captureUpload(A,started.id));}const photoIds=[evidence.id,...extraPhotos.map(file=>file.id)];
await save({version:1,minutes:65,content:'사진 2장 제출',attachments:photoIds.slice(0,2),submit:true},A.cookie,400);
record=(await save({version:1,minutes:65,content:'독해 2지문과 단어 복습',homework:'done',question:'문장 구조 질문',attachments:photoIds,submit:true})).result.record;assert.equal(record.version,2);assert.ok(record.data.submittedAt);assert.equal(record.files.length,4);
const parentView=(await call(growth,'/api/growth','GET',null,P.cookie)).result;assert.equal(parentView.records.length,1);assert.equal(parentView.records[0].files[0].id,evidence.id);assert.equal(parentView.records[0].files[0].capture.receivedAt,evidence.capture.receivedAt);await save({version:2,minutes:65,content:'사진 삭제 시도',attachments:[]},A.cookie,400);assert.equal(parentView.students[0].id,A.id);assert.equal((await call(growth,'/api/growth','GET',null,Q.cookie)).result.records.length,0);assert.equal((await call(growth,'/api/growth','GET',null,B.cookie)).result.records.length,0);
await call(portal,'/api/portal?id='+record.id,'GET',null,Q.cookie,403);await call(files,'/api/files?id='+evidence.id+'&inline=1','GET',null,Q.cookie,403);await call(files,'/api/files?id='+evidence.id+'&inline=1','GET',null,P.cookie,200);
assert.ok(sql.prepare('SELECT title FROM app_notifications WHERE recipient=?').all(P.id).some(n=>n.title.includes('학습기록')));assert.equal(sql.prepare("SELECT COUNT(*) n FROM app_notifications WHERE recipient=? AND title LIKE '%학습기록%'").get(Q.id).n,0);
const comment={action:'comment',id:record.id,version:2,text:'스스로 오답까지 확인했네요. 내일은 문장 구조를 함께 살펴봅시다.'};for(const person of [A,P,T])await call(growth,'/api/growth','POST',comment,person.cookie,403);
await call(growth,'/api/growth','POST',comment,owner);await call(growth,'/api/growth','POST',comment,owner,409);await save({version:2,minutes:70,content:'conflict'},A.cookie,409);
record=(await save({version:3,minutes:70,content:'복습 내용 추가',homework:'done',attachments:photoIds})).result.record;assert.equal(record.data.comments.length,1);assert.ok((await call(growth,'/api/growth','GET',null,P.cookie)).result.records[0].data.comments[0].text.includes('오답'));
// Yesterday can be entered/corrected only by owner. Student deletion is rejected; trash can restore.
const previous=(await save({date:yesterday,minutes:60,content:'어제 기록',submit:true},owner)).result.record;assert.ok(previous.id.endsWith(yesterday));
await call(growth,'/api/growth','POST',{action:'delete',id:record.id,version:record.version,confirm:true},A.cookie,403);
await call(growth,'/api/growth','POST',{action:'delete',id:record.id,version:record.version,confirm:true},owner);assert.equal((await call(growth,'/api/growth','GET',null,P.cookie)).result.records.length,1);
await call(portal,'/api/portal','POST',{action:'restore',id:record.id,confirm:true},owner);assert.equal((await call(growth,'/api/growth','GET',null,P.cookie)).result.records.length,2);
sql.prepare("UPDATE members SET student_ids='[]' WHERE id=?").run(P.id);assert.equal((await call(growth,'/api/growth','GET',null,P.cookie)).result.records.length,0);await call(files,'/api/files?id='+evidence.id+'&inline=1','GET',null,P.cookie,403);
await call(growth,'/api/growth','POST',{action:'comment',id:record.id,version:5,text:'origin'},owner,403,{origin:'https://other.test'});
// Owner-only scoped trash: restore, selection purge and all remaining study records.
for(const cookie of [A.cookie,P.cookie,T.cookie]){
 await call(portal,'/api/portal?action=trash&kind=daily-study','GET',null,cookie,403);
 await call(portal,'/api/portal','POST',{action:'purge',id:record.id,confirm:true},cookie,403);
}
const activeStudy=sql.prepare("SELECT * FROM ops_records WHERE kind='daily-study' AND deleted_at IS NULL").all();
for(const r of activeStudy)await call(growth,'/api/growth','POST',{action:'delete',id:r.id,version:r.version,confirm:true},owner);
const now=new Date().toISOString();
sql.prepare("INSERT INTO ops_records(id,kind,author_id,audience,targets,data,created_at,updated_at,deleted_at) VALUES('unrelated-trash','announcement',?,'all','[]',?,?,?,?)").run(A.id,JSON.stringify({title:'다른 공지'}),now,now,now);
const trash=async()=> (await call(portal,'/api/portal?action=trash&kind=daily-study','GET',null,owner)).result;
let list=await trash();assert.ok(list.records.length>=2);assert.equal(list.forms.length,0);assert.ok(list.records.every(r=>r.kind==='daily-study'));
const chosen=list.records[0];await call(portal,'/api/portal','POST',{action:'restore',id:chosen.id,confirm:true},owner);assert.ok(sql.prepare('SELECT deleted_at FROM ops_records WHERE id=?').get(chosen.id).deleted_at===null);
const restored=sql.prepare('SELECT * FROM ops_records WHERE id=?').get(chosen.id);await call(growth,'/api/growth','POST',{action:'delete',id:restored.id,version:restored.version,confirm:true},owner);
await call(portal,'/api/portal','POST',{action:'purge',id:chosen.id,confirm:true},owner);assert.equal(sql.prepare('SELECT id FROM ops_records WHERE id=?').get(chosen.id),undefined);assert.ok((await trash()).records.length>=1);
for(const r of (await trash()).records)await call(portal,'/api/portal','POST',{action:'purge',id:r.id,confirm:true},owner);
assert.equal((await trash()).records.length,0);assert.ok(sql.prepare("SELECT id FROM ops_records WHERE id='unrelated-trash'").get());
console.log('PASS owner-only study trash: scoped listing, restore, selected purge, remaining-item purge; other content trash preserved.');
console.log('PASS camera-only evidence: one-use session, owner binding, expiry, required photo, gallery rejection, capture/server timestamps; daily learning: isolated drafts, student saves and submission, current family permissions, image ownership, parent read-only, owner comments, conflicts, past-day locks, notifications, trash restore and origin checks.');
