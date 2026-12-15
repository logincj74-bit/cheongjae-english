import {harness} from './harness.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { transformSync } from 'esbuild';
import {allFields,blankData,validateRecord,compute,fieldFor} from '../public/form-core.js';
const defs=JSON.parse(fs.readFileSync('public/form-definitions.json','utf8'));
assert.equal(defs.length,16);assert.deepEqual(defs.map(d=>d.index),Array.from({length:16},(_,i)=>i+4));assert.equal(new Set(defs.map(d=>d.key)).size,16);
for(const def of defs){assert.equal(new Set(allFields(def).map(f=>f.key)).size,allFields(def).length,def.key);for(const t of def.tables||[]){assert.equal(new Set(t.columns.map(c=>c.key)).size,t.columns.length);assert.ok(t.section>=0&&t.section<def.sections.length)}}
let user=null;
const {load}=harness(()=>user);
const {GET,POST}=load('app/api/academy-records/route.ts');

const base='https://academy.test/api/academy-records';const req=(method,type,body,origin='https://academy.test',id=null)=>new Request(base+'?type='+encodeURIComponent(type)+(id?'&id='+id:''),{method,headers:{origin,'content-type':'application/json'},...(body!==undefined?{body:JSON.stringify(body)}:{})});
assert.equal((await GET(req('GET',defs[0].key))).status,401);user={userId:'owner'};
assert.equal((await GET(req('GET','unknown'))).status,400);
const populate=(f,value)=>{if(f.type==='checkbox')return true;if(f.type==='multi')return f.options.slice(0,2);if(f.type==='select')return f.options[0];if(value!=='')return value;if(f.type==='number')return String(Math.max(f.min||0,1));if(f.type==='date')return '2026-10-29';if(f.type==='month')return '2026-10';return '검증용 내용';};
const sample=def=>{const d=blankData(def);d.docTitle='검증 · '+def.title;for(const f of allFields(def))if(f.type!=='calculated')d.fields[f.key]=populate(f,d.fields[f.key]);for(const t of def.tables||[])d.tables[t.key].forEach((row,i)=>{for(const c of t.columns){const f=fieldFor(t,c,i);if(!['calculated','locked'].includes(f.type))row[f.key]=populate(f,row[f.key]);}});return d;};
let savedCount=0;
for(const def of defs){let data=sample(def);let r=await POST(req('POST',def.key,{data}));assert.equal(r.status,201,def.key+': '+await r.clone().text());const record=await r.json();savedCount++;
 r=await GET(req('GET',def.key,undefined,undefined,record.id));assert.equal(r.status,200);assert.deepEqual((await r.json()).data,validateRecord(def,data));
 data.docTitle+=' 수정';r=await POST(req('POST',def.key,{id:record.id,version:1,data}));assert.equal(r.status,200);assert.equal((await r.json()).version,2);
 assert.equal((await POST(req('POST',def.key,{id:record.id,version:1,data}))).status,409);
 assert.equal((await POST(req('POST',def.key,{data},'https://outsider.test'))).status,403);
 user={userId:'other'};assert.equal((await GET(req('GET',def.key,undefined,undefined,record.id))).status,401);assert.equal((await POST(req('POST',def.key,{id:record.id,version:2,data}))).status,401);user={userId:'owner'};
 const other=defs.find(d=>d.key!==def.key);assert.equal((await GET(req('GET',other.key,undefined,undefined,record.id))).status,404);assert.equal((await POST(req('POST',other.key,{id:record.id,version:2,data:sample(other)}))).status,403);
 assert.equal((await POST(req('POST',def.key,{data:{...data,docTitle:''}}))).status,400);
 for(const f of allFields(def)){
  if(f.required)assert.equal((await POST(req('POST',def.key,{data:{...data,fields:{...data.fields,[f.key]:''}}}))).status,400);
  if(f.type==='multi')assert.equal((await POST(req('POST',def.key,{data:{...data,fields:{...data.fields,[f.key]:['unknown']}}}))).status,400);
  if(f.type==='select')assert.equal((await POST(req('POST',def.key,{data:{...data,fields:{...data.fields,[f.key]:'unknown'}}}))).status,400);
 }
 for(const t of def.tables||[]){const invalid=structuredClone(data);invalid.tables[t.key]=[];assert.equal((await POST(req('POST',def.key,{data:invalid}))).status,400);const bad=structuredClone(data);const col=t.columns.find(c=>c.type==='locked');if(col){bad.tables[t.key][0][col.key]='改変';assert.equal((await POST(req('POST',def.key,{data:bad}))).status,400)}}
}
assert.equal(savedCount,16);
const check=(key,mutator)=>{const def=defs.find(d=>d.key===key),d=sample(def);mutator(d);assert.throws(()=>validateRecord(def,d))};
check('new-consultation',d=>d.fields.date='2026-02-30');
check('parent-counseling',d=>d.fields.reasons=['정기','정기']);
check('risk-check',d=>d.tables.students[0].absence='false');
check('test-log',d=>{d.fields.fullScore='100';d.tables.scores[0].s1='101'});
check('test-log',d=>{d.fields.fullScore='100';d.fields.retest='101'});
check('test-log',d=>{d.fields.start='2026-11-01';d.fields.end='2026-10-01'});
check('assignment-check',d=>d.tables.assignments[0].d1='unknown');
check('school-exam-analysis',d=>d.fields.objective='1.5');
check('vacation-report',d=>d.tables.growth[2].after='101');
check('vacation-report',d=>d.tables.growth[3].before='4');
check('monthly-operations',d=>d.tables.metrics[3].m3='101');
check('semester-review',d=>d.fields.retention='-1');
assert.equal(compute('average',{s1:'0',s2:'80',s3:''}),'40.0');assert.equal(compute('average',{}),'');
assert.equal(compute('homework',{d1:'○ 완료',d2:'△ 일부',d3:'× 미완료',d4:'결 결석',d5:'',d6:'○ 완료'}),'62.5%');assert.equal(compute('homework',{d1:'결 결석'}),'');
assert.equal(compute('writingRate',{objective:'20',written:'5'}),'20.0%');assert.equal(compute('writingRate',{objective:'0',written:'0'}),'');
assert.equal(compute('scoreDelta',{previous:'80',current:'86.5'}),'+6.5');assert.equal(compute('scoreDelta',{previous:'80',current:'70'}),'-10');assert.equal(compute('delta',{before:'0',after:'0'}),'0');
const op=defs.find(d=>d.key==='monthly-operations');const opData=sample(op);opData.tables.metrics[5].m3='-8.5';assert.equal(validateRecord(op,opData).tables.metrics[5].m3,'-8.5');opData.tables.metrics[0].m3='0';opData.tables.metrics[0].m4='';assert.equal(validateRecord(op,opData).tables.metrics[0].m3,'0');assert.equal(validateRecord(op,opData).tables.metrics[0].m4,'');
assert.equal((await POST(req('POST',defs[0].key,null))).status,400);
console.log('PASS: all 16 templates create/reload/update, account and form-type isolation, conflict/origin validation, required fields, choices, locked rows, numeric/date bounds and actual calculation examples.');
