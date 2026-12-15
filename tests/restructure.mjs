import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {harness} from './harness.mjs';
let identity={userId:'owner'};
const {load,sql}=harness(()=>identity),members=load('app/api/member/route.ts'),flashcards=load('app/api/flashcards/route.ts'),english=load('app/api/english/route.ts'),mbti=load('app/api/mbti-library/route.ts');
async function call(module,path,method='GET',data,cookie='',status=200){
  const response=await module[method](new Request('https://test.local'+path,{method,headers:{origin:'https://test.local',cookie,'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})}));
  const result=await response.json();assert.equal(response.status,status,JSON.stringify(result));return {result,cookie:response.headers.get('set-cookie')?.split(';')[0]||''};
}
const member=(action,data={},cookie='',status=200)=>call(members,'/api/member','POST',{action,...data},cookie,status);
await member('bootstrap');await member('configure',{username:'principal',password:'Testing8'});identity=null;
const owner=(await member('login',{username:'principal',password:'Testing8'})).cookie;
for(const role of ['student','parent','teacher']){await member('register',{username:role+'01',password:'Testing8',name:role,phone:'01000000000',role},'',201);const id=sql.prepare('SELECT id FROM members WHERE username=?').get(role+'01').id;await member('approve',{id,role},owner);}
const student=(await member('login',{username:'student01',password:'Testing8'})).cookie,parent=(await member('login',{username:'parent01',password:'Testing8'})).cookie,teacher=(await member('login',{username:'teacher01',password:'Testing8'})).cookie;
const sid=sql.prepare('SELECT id FROM members WHERE username=?').get('student01').id;
await member('enrollment',{id:sid,enrollment:'2026-11-20',expectedEnrollment:''},student,403);
await member('enrollment',{id:sid,enrollment:'2026-11-20',expectedEnrollment:''},owner);
assert.equal(JSON.parse(sql.prepare('SELECT info FROM members WHERE id=?').get(sid).info).enrollment,'2026-11-20');
await member('enrollment',{id:sid,enrollment:'2026-11-21',expectedEnrollment:''},owner,409);
const manage=(data,cookie=owner,status=200)=>call(flashcards,'/api/flashcards','POST',data,cookie,status);
await manage({action:'import',version:0,title:'중등 1과',words:[{word:'apple',meaning:'사과'},{word:'study',meaning:'공부하다'}]},student,403);
await manage({action:'import',version:0,title:'중등 1과',words:[{word:'apple',meaning:'사과'},{word:'study',meaning:'공부하다'}]});
let view=(await call(english,'/api/english','GET',null,student)).result;const set=view.sets.find(set=>set.title==='중등 1과');assert.equal(set.count,2);let word=view.words.find(word=>word.set===set.id);
await manage({action:'save',version:1,id:word.id,word:'Apple',meaning:'사과, 애플'});
await manage({action:'save',version:1,id:word.id,word:'stale',meaning:'충돌'},owner,409);
await manage({action:'archive',version:2,ids:[word.id],confirm:true});
view=(await call(english,'/api/english','GET',null,student)).result;assert.ok(!view.words.some(item=>item.id===word.id));
await manage({action:'restore',version:3,ids:[word.id],confirm:true});
view=(await call(english,'/api/english','GET',null,student)).result;assert.equal(view.words.find(item=>item.id===word.id).word,'Apple');
await manage({action:'archive',version:4,ids:[word.id],confirm:true});await manage({action:'purge',version:5,ids:[word.id],confirm:true});
await manage({action:'restore',version:6,ids:[word.id],confirm:true},owner,409);
const oldWord=view.words.find(item=>item.id<1000000);await manage({action:'archive',version:6,ids:[oldWord.id],confirm:true});await manage({action:'purge',version:7,ids:[oldWord.id],confirm:true});
assert.ok(!(await call(english,'/api/english','GET',null,student)).result.words.some(item=>item.id===oldWord.id));
await call(mbti,'/api/mbti-library','GET',null,'',401);
const docs=(await call(mbti,'/api/mbti-library','GET',null,owner)).result;assert.equal(docs.length,20);assert.equal(docs.reduce((count,doc)=>count+doc.content.sections.length,0),240);
for(const cookie of [student,parent,teacher]){await call(mbti,'/api/mbti-library','GET',null,cookie,403);await call(mbti,'/api/mbti-library?collection=article','GET',null,cookie,403);}
assert.equal((await call(mbti,'/api/mbti-library?collection=article','GET',null,owner)).result.filter(doc=>doc.code.startsWith('parent_')).length,5);
const edit={action:'save',target_code:'ISTJ',section_id:1,expected_revision:0,document_title:'검증 제목',document_frontmatter:'안내',section_title:'검증 항목',section_body:'본문'};
await call(mbti,'/api/mbti-library','POST',edit,teacher,403);await call(mbti,'/api/mbti-library','POST',edit,owner);await call(mbti,'/api/mbti-library','POST',edit,owner,409);
for(const [action,revision] of [['archive',1],['restore',2],['archive',3],['purge',4]])await call(mbti,'/api/mbti-library','POST',{action,target_code:'ISTJ',section_id:1,expected_revision:revision,confirm:true},owner);
const updated=(await call(mbti,'/api/mbti-library','GET',null,owner)).result.find(doc=>doc.code==='ISTJ');assert.equal(updated.content.sections[0].body,'');assert.ok(updated.content.sections[0].purged_at);
const storage=new Map(),root={CJWelcome:{}};const context={window:root,localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)}};
vm.runInNewContext(fs.readFileSync('public/daily-access.js','utf8'),context);assert.ok(root.CJWelcome.shouldShow('2026-11-26'));root.CJWelcome.markShown('2026-11-26');assert.ok(!root.CJWelcome.shouldShow('2026-11-26'));assert.ok(root.CJWelcome.shouldShow('2026-11-27'));
const second={CJWelcome:{}};vm.runInNewContext(fs.readFileSync('public/daily-access.js','utf8'),{...context,window:second});assert.ok(!second.CJWelcome.shouldShow('2026-11-26'));
const manager={};vm.runInNewContext(fs.readFileSync('public/flashcard-manager.js','utf8'),{window:manager});assert.equal(manager.CJFlashcardManager.parse('word,meaning\n"take off","이륙하다, 벗다"')[0].meaning,'이륙하다, 벗다');assert.throws(()=>manager.CJFlashcardManager.parse('apple'));
console.log('PASS enrollment persistence/concurrency; flashcard upload/edit/trash/restore/purge/default tombstones; owner-only edits; 28-document MBTI migration and role separation; daily splash persistence; quoted CSV.');
