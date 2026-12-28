import {harness} from './harness.mjs';
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {parse} from 'espree';import {Linter} from 'eslint';import globals from 'globals';
const source=fs.readFileSync('public/portal.js','utf8');
// Catch undefined names in every portal category, including code not reached by server tests.
const inherited={pages:'readonly',render:'writable',closeMenus:'readonly',mbtiInfo:'readonly',CJCalendar:'readonly',CJSeason:'readonly',CJWelcome:'readonly',CJPhotoUpload:'readonly',card:'readonly',interiorPhotos:'readonly'};
const undefinedNames=new Linter().verify(source,{languageOptions:{ecmaVersion:'latest',sourceType:'script',globals:{...globals.browser,...inherited}},rules:{'no-undef':'error'}});assert.deepEqual(undefinedNames,[]);
const nodes=parse(source,{ecmaVersion:'latest',range:true}).body[1].expression.callee.body.body;
const allowed=new Set(['E','own','active','staff','day','stamp','button','h','status','field','area','select','kindTitle','routeKind','journalTitles','mbtiGroups','sectionHTML','weatherName','noteDate']);
let declarations='';for(const n of nodes){if(n.type==='FunctionDeclaration')declarations+=source.slice(...n.range)+'\n';if(n.type==='VariableDeclaration')for(const d of n.declarations)if(d.id.type==='Identifier'&&allowed.has(d.id.name))declarations+='const '+source.slice(...d.range)+';\n'}
const catalog=JSON.parse(fs.readFileSync('public/mbti-study-methods.json','utf8')).types;
const c={me:null,settings:{},experience:{},linkedStudents:[],files:[],cachePosts:{},guestTokens:{},window:{},location:{hash:'#mbti'},mbtiState:null,mbtiGroup:'overview',mbtiInfo:catalog,API:'/api/portal',memberAPI:'/api/member',contentAPI:'/api/content',month:'2026-10',URLSearchParams,Intl,Date,sessionStorage:{getItem:()=>null},$ :()=>null};vm.createContext(c);vm.runInContext(declarations,c);
let count=0;for(const role of ['student','parent','owner',null]){c.me=role?{role,status:'active',id:role,name:role,username:'test',info:{},studentIds:[]}:null;for(const [type,guide]of Object.entries(catalog)){c.mbtiState={type,guide};for(const group of ['overview','korean','math','english','science','social','coaching']){c.mbtiGroup=group;const html=vm.runInContext('mbtiView()',c);assert.ok(html.includes(guide.title));assert.ok(!html.includes('data-cj-copyright'));assert.equal(html.includes('data-op="save-mbti"'),!!role);assert.equal(html.includes('data-op="edit-mbti"'),role==='owner');count++}}}
// Exercise other student-facing category renderers with representative read responses.
c.me={role:'student',status:'active',id:'student',name:'검증학생',username:'test',info:{mbti:'ISTJ'},studentIds:[]};c.api=async url=>url.includes('action=notifications')?{items:[],unreadCount:0}:{records:[]};c.loadWeather=async()=>({unavailable:true});
for(const key of ['announcements','studentNews','parentNews','entranceNews','resources','questions','tuition'])assert.equal(typeof await vm.runInContext(`listing('${key}')`,c),'string');
for(const expr of ['newInquiryPage()','inquiryCompose()','accountPage()','passwordPage()','recoveryPage()','weeklyWeather()','journalPage("thoughts")','journalPage("photos-writing")','journalPage("objects-writing")','notificationsPage()','englishLearningPage("english-flashcards")','englishLearningPage("english-wordbook")','englishLearningPage("english-wordtest")'])assert.equal(typeof await vm.runInContext(expr,c),'string',expr);
console.log(`PASS ${count} MBTI role/type/subject screens; student notice/resource/Q&A/account/weather/journal/English screens; all-portal undefined-name check.`);

// External dictionary must not replace the app or depend on its membership/API.
for(const member of [null,{role:'student',status:'active',mustChange:false}]){
 c.me=member;const html=vm.runInContext('etymologyPage()',c);
 assert.ok(html.includes('action="https://www.etymonline.com/search"'));
 assert.ok(html.includes('name="q"'));assert.ok(html.includes('target="_blank"'));
 assert.ok(html.includes('rel="noopener noreferrer"'));assert.ok(html.includes('target="_self"'));
 assert.ok(!html.includes('<iframe'));assert.ok(!html.includes('회원 전용 공간'));
}
assert.ok(source.includes("['영어어원사전','english-etymology']"));
console.log('PASS dictionary entry is public, native GET/new window with same-window recovery; no iframe or member gate.');

// Editing billing controls updates the generated lines while preserving the owner's other changes.
const fee=vm.runInContext("feeText('middle',null,'2026-09')",c);assert.ok(fee.includes('📌 9월'));assert.ok(fee.includes('350,000원'));assert.ok(!fee.includes('식비'));assert.ok(fee.includes('최선을 다하겠습니다'));assert.ok(fee.includes('진심으로 감사드립니다'));
const custom=fee.replace('안내드린 기간 내에 납부해 주시면 감사하겠습니다🤗','10일까지 납부 부탁드립니다🤗');c.customFee=custom;
const synced=vm.runInContext("syncBillText(customFee,'high','2026-11',425000)",c);
assert.ok(synced.includes('📌 11월'));assert.ok(synced.includes('425,000원'));assert.ok(synced.includes('10일까지 납부 부탁드립니다🤗'));assert.ok(!synced.includes('350,000원'));
assert.equal(vm.runInContext("syncBillText(customFee,'middle','9월',350000,true)",c),fee);
c.me={role:'owner',status:'active'};c.api=async()=>({members:[]});const billHTML=await vm.runInContext('billCompose()',c);assert.ok(billHTML.includes('name="amount"'));assert.ok(billHTML.includes('350,000'));assert.ok(!billHTML.includes('300,000'));assert.ok(billHTML.includes('name="month" type="month"'));
console.log('PASS editable tuition defaults, month/amount synchronization and custom-body preservation.');

const feeCore=harness(()=>null).load('lib/operations-core.ts');
for(const grade of ['middle','high'])for(const month of ['2026-09','9월','2027-01'])for(const amount of [undefined,365000]){c.feeArgs={grade,month,amount};assert.equal(vm.runInContext('feeText(feeArgs.grade,null,feeArgs.month,feeArgs.amount)',c),feeCore.feeMessage(grade,null,month,amount));}
const testForm={studentId:{value:'student'},grade:{value:'middle'},amount:{value:'365000',validity:{valid:true}},month:{value:'2027-02'},enrollment:{value:''},offset:{value:'0'},content:{value:fee}};
const parentBox={dataset:{student:'student'},querySelector:()=>null},periodBox={textContent:''};c.window.CJContacts=[];c.$=selector=>({'#bill-form':testForm,'#bill-parents':parentBox,'#bill-period':periodBox}[selector]);
vm.runInContext('updateBill(false)',c);assert.ok(testForm.content.value.includes('📌 2월'));assert.ok(testForm.content.value.includes('365,000원'));assert.ok(periodBox.textContent.includes('등록일'));
console.log('PASS client/server template parity and automatic month/amount updates even before enrollment date selection.');

for(const [enrollment,today,offset,start,end] of [
 ['2026-11-20','2026-12-19',0,'2026-11-20','2026-12-19'],
 ['2026-11-20','2026-12-20',1,'2026-12-20','2027-01-19'],
 ['2027-01-31','2027-02-28',1,'2027-02-28','2027-03-30'],
 ['2028-01-31','2028-02-29',1,'2028-02-29','2028-03-30']
]){c.billingCase={enrollment,today};assert.equal(vm.runInContext('currentBillingOffset(billingCase.enrollment,billingCase.today)',c),offset);c.testOffset=offset;const range=vm.runInContext('period(billingCase.enrollment,testOffset)',c);assert.equal(range.start,start);assert.equal(range.end,end);}
assert.equal(vm.runInContext('amountValue("350,000")',c),350000);
console.log('PASS automatic monthly billing offsets including month-end and leap-year anniversaries; grouped amount parsing.');

// Family home shows the real daily form above promotional content, only after approval.
for(const [role,status,mustChange,visible] of [
 ['student','active',false,true],['parent','active',false,true],
 ['owner','active',false,false],['teacher','active',false,false],
 ['student','pending',false,false],['parent','active',true,false],[null,null,false,false]
]){
 c.me=role?{role,status,mustChange}:null;
 const html=vm.runInContext('homeGrowthSection()',c);
 assert.equal(html.includes('data-growth-home'),visible);
 if(visible){assert.ok(html.includes(role==='parent'?'자녀의 오늘 영어기록':'오늘의 영어기록'));assert.ok(html.includes('id="cj-growth"'));assert.ok(html.includes('data-page="growth-plan"'));}
}
console.log('PASS home daily record for approved students and parents; no guest, pending, password-reset or staff form.');

// English-record trash scopes destructive bulk operations to its displayed records.
c.me={id:'owner',role:'owner',status:'active'};c.location.hash='#trash?kind=daily-study';let trashURL='';
c.api=async url=>{trashURL=url;return {records:[{id:'study-1',kind:'daily-study',data:{title:'학생 영어기록'},deleted_at:'2026-11-27T01:00:00Z'}],forms:[]};};
const scopedTrash=await vm.runInContext('trashPage()',c);assert.ok(trashURL.endsWith('&kind=daily-study'));assert.ok(scopedTrash.includes('영어기록·코멘트 휴지통'));assert.ok(scopedTrash.includes('trash-select-all'));assert.ok(scopedTrash.includes('선택 영구삭제'));assert.ok(scopedTrash.includes('영어기록 전체 영구삭제'));assert.ok(scopedTrash.includes('복원'));assert.equal(c.window.CJTrash.length,1);
console.log('PASS English-record trash controls: scoped list, select all, selected/all permanent deletion and restore.');

// 영단어 메뉴는 이청 Vocab으로 안내한다. 회원만 보이고, 주소에 개인정보를 붙이지 않는다.
c.me=null;assert.ok(!vm.runInContext('englishLearningPage("english-flashcards")',c).includes('icheong-vocab'));
for(const role of ['student','parent','owner']){c.me={role,status:'active',id:'x',name:'검증',username:'test',info:{},studentIds:[]};const html=vm.runInContext('englishLearningPage("english-flashcards")',c);assert.ok(html.includes('href="https://icheong-vocab.icheong.workers.dev/"'));assert.ok(!html.includes('cj-vocabulary')&&!html.includes('검증'));assert.ok(vm.runInContext('englishLearningPage("english-wordbook")',c).includes('cj-vocabulary'))}
assert.ok(source.includes("['이청 Vocab · 영단어 학습','english-flashcards']"));
console.log('PASS vocab entry: members only, no personal data in link, old wordbook screen kept.');
