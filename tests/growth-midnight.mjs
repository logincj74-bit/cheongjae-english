import assert from 'node:assert/strict';
import {harness} from './harness.mjs';
let platform={userId:'owner'};
const {sql,load}=harness(()=>platform), member=load('app/api/member/route.ts'), growth=load('app/api/growth/route.ts'), camera=load('app/api/growth-camera/route.ts');
async function call(mod,path,body,cookie='',status=200){const response=await mod[body?'POST':'GET'](new Request('https://academy.test'+path,{method:body?'POST':'GET',headers:{origin:'https://academy.test',cookie,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));const data=await response.json();assert.equal(response.status,status,JSON.stringify(data));return {data,cookie:response.headers.get('set-cookie')?.split(';')[0]||''};}
const mp=(action,data={},cookie='',status=200)=>call(member,'/api/member',{action,...data},cookie,status);
await mp('bootstrap');await mp('configure',{username:'owner',password:'Testing8'});platform=null;
const owner=(await mp('login',{username:'owner',password:'Testing8'})).cookie;
await mp('register',{username:'midnight',name:'자정 검증 학생',password:'Testing8',role:'student',phone:'01000000000'},'',201);
const student=sql.prepare("SELECT id FROM members WHERE username='midnight'").get().id;
await mp('approve',{id:student,role:'student'},owner);
const cookie=(await mp('login',{username:'midnight',password:'Testing8'})).cookie;
// Freeze the clock after registration; no real accounts, photos or notifications are used.
const RealDate=globalThis.Date;let clock='2026-12-02T14:50:00Z';
globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[clock]));}static now(){return RealDate.parse(clock);}};
const versions=new Map();
async function save(date,content,attachments=[],submit=false){const r=(await call(growth,'/api/growth',{action:'save',studentId:student,date,version:versions.get(date)||0,minutes:90,content,homework:'done',attachments,submit},cookie)).data.record;versions.set(date,r.version);return r;}
async function photo(date){const session=(await call(camera,'/api/growth-camera',{action:'start',date},cookie)).data;const form=new FormData();form.set('sessionId',session.id);form.set('capturedAt',new Date().toISOString());form.set('file',new File([new Uint8Array([255,216,255,217])],'study.jpg',{type:'image/jpeg'}));const response=await camera.POST(new Request('https://academy.test/api/growth-camera',{method:'POST',headers:{origin:'https://academy.test',cookie},body:form}));assert.equal(response.status,201);return (await response.json()).id;}
try{
 let yesterday=await save('2026-12-02','2일 자정 전 공부');
 clock='2026-12-02T15:10:00Z'; // Dec 3, 00:10 KST
 assert.equal((await call(growth,'/api/growth?action=students',null,cookie)).data.defaultDate,'2026-12-02');
 // Old clients or notification links must never silently save the calendar day during the late-night window.
 const rejected=await call(growth,'/api/growth',{action:'save',studentId:student,date:'2026-12-03',version:0,minutes:60,content:'2일 공부를 오늘 날짜로 잘못 전송',attachments:[]},cookie,422);assert.equal(rejected.data.code,'STUDY_DATE_CONFIRM');assert.equal(rejected.data.suggestedDate,'2026-12-02');assert.equal(sql.prepare("SELECT COUNT(*) n FROM ops_records WHERE json_extract(data,'$.date')='2026-12-03'").get().n,0);
 const secondPhotos=[];for(let i=0;i<3;i++)secondPhotos.push(await photo('2026-12-02'));
 yesterday=await save('2026-12-02','2일 공부를 3일 새벽에 제출',secondPhotos,true);
 assert.equal(yesterday.data.date,'2026-12-02');assert.equal(yesterday.createdAt,'2026-12-02T14:50:00.000Z');assert.equal(yesterday.updatedAt,'2026-12-02T15:10:00.000Z');
 const commented=(await call(growth,'/api/growth',{action:'comment',id:yesterday.id,version:yesterday.version,text:'2일 공부에 대한 코멘트'},owner)).data.record;versions.set('2026-12-02',commented.version);
 clock='2026-12-03T14:00:00Z'; // Dec 3, 23:00 KST
 assert.equal((await call(growth,'/api/growth?action=students',null,cookie)).data.defaultDate,'2026-12-03');
 const thirdPhotos=[];for(let i=0;i<3;i++)thirdPhotos.push(await photo('2026-12-03'));
 let today=await save('2026-12-03','3일 밤 11시 별도 공부',thirdPhotos,true);
 assert.notEqual(today.id,yesterday.id);assert.equal(today.data.comments.length,0);
 today=await save('2026-12-03','3일 밤 11시 기록 수정',thirdPhotos,true);
 await save('2026-12-02','2일 기록만 추가 수정',secondPhotos,false);
 const result=(await call(growth,'/api/growth?student='+student+'&from=2026-12-02&to=2026-12-03',null,cookie)).data.records;
 assert.equal(result.length,2);const byDate=Object.fromEntries(result.map(r=>[r.data.date,r]));
 assert.equal(byDate['2026-12-02'].data.content,'2일 기록만 추가 수정');assert.equal(byDate['2026-12-03'].data.content,'3일 밤 11시 기록 수정');
 assert.equal(byDate['2026-12-02'].data.comments.length,1);assert.equal(byDate['2026-12-03'].data.comments.length,0);
 assert.deepEqual(byDate['2026-12-02'].files.map(f=>f.id).sort(),secondPhotos.sort());assert.deepEqual(byDate['2026-12-03'].files.map(f=>f.id).sort(),thirdPhotos.sort());
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM ops_records WHERE kind='daily-study'").get().n,2);
 // An intentional 'Today' selection is allowed for someone who truly starts studying after midnight.
 clock='2026-12-02T16:00:00Z';const explicit=(await call(growth,'/api/growth',{action:'save',studentId:student,date:'2026-12-03',version:today.version,minutes:90,content:'오늘 새벽에 시작한 공부',attachments:thirdPhotos,studyDateConfirmed:true},cookie)).data.record;assert.equal(explicit.data.date,'2026-12-03');assert.equal(explicit.data.studyDateSelection.date,'2026-12-03');
 console.log('PASS exact midnight scenario: Dec 2 draft at 23:50, Dec 3 00:10 late Dec 2 photo submission, Dec 3 23:00 independent submission; repeat edits preserve each day, camera evidence, comments and actual timestamps.');
}finally{globalThis.Date=RealDate;}
