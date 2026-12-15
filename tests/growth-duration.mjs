import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {parse} from 'espree';
const source=fs.readFileSync('public/growth.js','utf8');
const nodes=parse(source,{ecmaVersion:'latest',range:true}).body[1].expression.right.callee.body.body;
let declarations='';
for(const node of nodes){if(node.type==='FunctionDeclaration')declarations+=source.slice(...node.range)+'\n';if(node.type==='VariableDeclaration')for(const item of node.declarations)if(['esc','stamp','statusNames','shift','commentsHTML','inkRead','inkPresent','hasQuestion','commentEdits','commentEditKey','studyEditable'].includes(item.id.name))declarations+='const '+source.slice(...item.range)+';\n';}
const ctx={window:{},Intl,Date,console,setTimeout,clearTimeout,FormData:class{constructor(form){this.values=form.values;}get(key){return this.values[key]??'';}}};vm.createContext(ctx);vm.runInContext(declarations,ctx);
const date='2026-11-26',record={id:'record',version:3,updatedAt:date,data:{studentId:'s',date,minutes:90,content:'기존 기록',homework:'done',comments:[],submittedAt:date},files:[]};ctx.record=record;
for(const minutes of [0,30,60,90,599,600,1250]){ctx.minutes=minutes;const text=vm.runInContext('durationText(minutes)',ctx);assert.equal(text,`${Math.floor(minutes/60)}시간 ${minutes%60}분`);}
for(const role of ['student','owner','parent']){
 ctx.view={me:{role},owner:role==='owner',editing:role==='owner',date,data:{today:date},studentName:'학생'};
 const html=vm.runInContext('editor(view,record)',ctx);
 if(role==='parent'){assert.ok(html.includes('1시간 30분'));assert.ok(!html.includes('name="studyHours"'));}
 else{assert.ok(!html.includes('type="file"'));assert.ok(html.includes('data-growth-camera'));assert.ok(html.includes('최소 3장 필수'));assert.ok(html.includes('name="studyHours"'));assert.ok(html.includes('value="1"'));assert.ok(html.includes('name="studyMinutes"'));assert.ok(html.includes('value="30"'));}
}
ctx.date=date;assert.ok(vm.runInContext('pastList({date},[record])',ctx).includes('1시간 30분'));

const minutesInput={value:'30',validity:{valid:true},setCustomValidity(message){this.validity.valid=!message;this.message=message;}},hoursInput={value:'1',validity:{valid:true}},preview={textContent:''},submitButton={};
const form={elements:{studyHours:hoursInput,studyMinutes:minutesInput},values:{studyHours:'1',studyMinutes:'30',content:'기존 기록'},dataset:{},reportValidity(){return minutesInput.validity.valid;},querySelector(selector){if(selector==='[data-growth-duration]')return preview;if(selector==='[type="submit"]')return submitButton;return null;}};
ctx.form=form;vm.runInContext('updateDuration(form)',ctx);assert.equal(preview.textContent,'총 1시간 30분');
hoursInput.value='10';minutesInput.value='1';vm.runInContext('updateDuration(form)',ctx);assert.equal(minutesInput.validity.valid,false);
minutesInput.value='0';vm.runInContext('updateDuration(form)',ctx);assert.equal(minutesInput.validity.valid,true);assert.equal(preview.textContent,'총 10시간 0분');
hoursInput.value='1';minutesInput.value='30';
ctx.saved=null;ctx.request=async(url,payload)=>{ctx.saved=payload;return {record:{...record,version:4,data:{...record.data,...payload}}};};
ctx.saveContext={root:{querySelectorAll(){return [];},querySelector(selector){return selector==='#growth-form'?form:null;}},dirty:true,queue:Promise.resolve(),uploading:Promise.resolve(),counter:1,student:'s',date,version:3,files:[1,2,3,4].map(i=>({id:'camera-photo'+i,capture:{source:'camera'}})),data:{records:[record]}};
await vm.runInContext('persist(saveContext,true)',ctx);assert.equal(ctx.saved.minutes,90);assert.equal(ctx.saved.version,3);assert.equal(ctx.saved.submit,true);assert.equal(ctx.saveContext.dirty,false);
console.log('PASS hours/minutes: existing records reopen correctly, student/owner editing, parent/history display, total-limit validation and 90-minute save round trip.');

record.data.comments=[{id:'comment',text:'기존 코멘트 <태그>',createdAt:'2026-11-26T01:00:00Z',updatedAt:'2026-11-26T02:00:00Z'}];
for(const role of ['owner','student','parent']){ctx.commentView={me:{role,id:role},owner:role==='owner'};const html=vm.runInContext('commentsHTML(record,commentView)',ctx);assert.equal(html.includes('data-comment-edit'),role==='owner');assert.equal(html.includes('수정 내용 저장'),role==='owner');assert.ok(html.includes('작성 '));assert.ok(html.includes(' · 수정 '));assert.ok(html.includes('&lt;태그&gt;'));}
console.log('PASS owner-only comment editor, save/cancel controls and escaped timestamped family views.');
assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('monthRange("2024-02")',ctx))),{from:'2024-02-01',to:'2024-02-29'});assert.equal(vm.runInContext('shiftMonth("2026-01",-1)',ctx),'2025-12');
ctx.monthView={owner:true,studentName:'검증 학생',student:'s',date,month:'2026-11',data:{today:date}};
const archiveHTML=vm.runInContext('pastList(monthView,[record])',ctx);assert.ok(archiveHTML.includes('날짜별 기록'));assert.ok(archiveHTML.includes('type="month"'));assert.ok(archiveHTML.includes('data-growth-open-date'));assert.ok(archiveHTML.includes('코멘트 1개'));assert.ok(!archiveHTML.includes('기존 코멘트 &lt;태그&gt;'));assert.ok(!archiveHTML.includes('growth-comment-edit'));
console.log('PASS monthly date navigation: leap-year month bounds, year rollover, compact single-detail list with photo/comment counts.');

// A clear date is present on both owner/student forms; owner save never submits on the student's behalf.
for(const role of ['owner','student']){ctx.explicitView={me:{role},owner:role==='owner',editing:true,date,data:{today:date},studentName:'학생'};const formHTML=vm.runInContext('editor(explicitView,record)',ctx);assert.ok(formHTML.includes('11월 26일 기록 저장'));assert.ok(formHTML.includes('2026-11-26에 공부한 내용'));if(role==='owner'){assert.ok(!formHTML.includes('공부 마치고 제출'));assert.ok(formHTML.includes('저장 후 닫기'));}}
assert.equal(vm.runInContext('dayState({student:"s",month:"2026-10",data:{records:[]}},"2026-11-26")',ctx),'기록 열기');
// Even an unchanged manual save returns a real completion; automatic save remains a no-op when clean.
ctx.saved=null;ctx.saveContext.dirty=false;await vm.runInContext('persist(saveContext,false)',ctx);assert.equal(ctx.saved,null);await vm.runInContext('persist(saveContext,false,true)',ctx);assert.equal(ctx.saved.date,date);
console.log('PASS explicit date labels, owner/student save actions, unknown-month day status and manual-save confirmation.');
// A page left open across midnight updates Today/Yesterday shortcuts, never the selected study date.
const RealDate=ctx.Date;ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:['2026-12-02T15:10:00Z']));}};
const dayButtons=[0,1].map(()=>({dataset:{},setAttribute(name,value){this[name]=value;}})),dayInput={value:'2026-12-02'},monthInput={value:'2026-12'};
ctx.current={date:'2026-12-02',month:'2026-12',student:'s',data:{today:'2026-12-02',records:[]},root:{querySelector(selector){return selector==='[data-growth-date]'?dayInput:selector==='[data-growth-month]'?monthInput:null;},querySelectorAll(){return dayButtons;}}};
vm.runInContext('refreshCalendarDay()',ctx);assert.equal(ctx.current.date,'2026-12-02');assert.equal(dayInput.value,'2026-12-02');assert.equal(dayInput.max,'2026-12-03');assert.equal(dayButtons[0].dataset.growthDay,'2026-12-02');assert.equal(dayButtons[1].dataset.growthDay,'2026-12-03');assert.equal(dayButtons[0]['aria-pressed'],'true');ctx.Date=RealDate;
console.log('PASS live midnight rollover: study date stays pinned; dated Yesterday/Today shortcuts and date-picker maximum roll over correctly.');

// A stale notification URL for the current calendar day must start on yesterday during the late window.
ctx.request=async url=>url.includes('action=students')?{students:[{id:'s',name:'학생'}],today:'2027-01-01',defaultDate:'2026-12-31'}:{students:[{id:'s',name:'학생'}],today:'2027-01-01',records:[]};
ctx.current={me:{role:'student'},student:'s',date:'2027-01-01',defaultDatePending:false,chooseLatest:false};
vm.runInContext('paint=()=>{}',ctx);await vm.runInContext('load(current)',ctx);assert.equal(ctx.current.date,'2026-12-31');assert.equal(ctx.current.month,'2026-12');
ctx.current={me:{role:'student'},student:'s',date:'2027-01-01',studyDateConfirmed:'2027-01-01',defaultDatePending:false,chooseLatest:false};await vm.runInContext('load(current)',ctx);assert.equal(ctx.current.date,'2027-01-01');
console.log('PASS stale-link midnight guard: unconfirmed Jan 1 opens Dec 31; deliberate Today selection stays Jan 1.');
