export const allFields=def=>def.sections.flatMap(s=>s.fields||[]);
export const fieldFor=(table,column,index)=>{const override=table.rowOverrides?.[String(index)]?.[column.key];return override?{...override,key:column.key,label:override.label||column.label}:column};
const text=v=>typeof v==='string'?v.trim():'';
export function defaultValue(field,now=new Date()){
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 if(field.type==='multi')return [];
 if(field.type==='checkbox')return false;
 if(field.default==='@today')return date;
 if(field.default==='@month')return date.slice(0,7);
 if(field.default==='@year')return date.slice(0,4);
 return field.default??'';
}
export function blankRow(table,index=0){const row={};for(const col of table.columns){const f=fieldFor(table,col,index);if(f.type==='calculated')continue;row[f.key]=f.type==='locked'?String(table.fixedRows?.[index]?.[f.key]??''):defaultValue(f)}return row}
export function blankData(def){return {docTitle:def.title,fields:Object.fromEntries(allFields(def).filter(f=>f.type!=='calculated').map(f=>[f.key,defaultValue(f)])),tables:Object.fromEntries((def.tables||[]).map(t=>[t.key,Array.from({length:t.fixedRows?.length||t.initialRows||1},(_,i)=>blankRow(t,i))]))}}
export function usedRow(table,row){return table.columns.some(f=>{if(['locked','calculated'].includes(f.type))return false;const v=row[f.key];return Array.isArray(v)?v.length>0:typeof v==='boolean'?v:typeof v==='string'&&v.trim()!==''})}
const has=v=>typeof v==='string'&&v.trim()!=='';
const delta=(before,after)=>{if(!has(before)||!has(after))return '';const n=Math.round((Number(after)-Number(before))*100)/100;return (n>0?'+':'')+n};
export function compute(calc,values){
 if(calc==='average'){const nums=Array.from({length:8},(_,i)=>values['s'+(i+1)]).filter(has).map(Number);return nums.length?(nums.reduce((a,b)=>a+b,0)/nums.length).toFixed(1):''}
 if(calc==='homework'){const marks=Array.from({length:6},(_,i)=>values['d'+(i+1)]).filter(v=>['○ 완료','△ 일부','× 미완료'].includes(v));if(!marks.length)return '';const sum=marks.reduce((s,v)=>s+(v==='○ 완료'?1:v==='△ 일부'?.5:0),0);return (sum/marks.length*100).toFixed(1)+'%'}
 if(calc==='writingRate'){if(!has(values.objective)||!has(values.written))return '';const total=Number(values.objective)+Number(values.written);return total?(Number(values.written)/total*100).toFixed(1)+'%':''}
 if(calc==='scoreDelta')return delta(values.previous,values.current);
 if(calc==='delta')return delta(values.before,values.after);
 return '';
}
function cleanField(field,value){
 const fail=()=>{throw new Error(field.label+' 항목을 올바르게 입력해주세요.')};
 if(field.type==='multi'){if(value===undefined)value=[];if(!Array.isArray(value)||value.some(v=>typeof v!=='string'||!field.options.includes(v))||new Set(value).size!==value.length)fail();if(field.required&&!value.length)fail();return [...value]}
 if(field.type==='checkbox'){if(value===undefined)return false;if(typeof value!=='boolean')fail();return value}
 if(value===undefined)value='';if(typeof value!=='string')fail();value=value.trim();if(value.length>(field.maxLength||4000))fail();if(value===''){if(field.required)fail();return ''}
 if(field.type==='select'&&!field.options.includes(value))fail();
 if(field.type==='date'&&(!/^\d{4}-\d{2}-\d{2}$/.test(value)||Number.isNaN(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value))fail();
 if(field.type==='month'&&!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value))fail();
 if(field.type==='number'){if(!/^[+-]?\d+(\.\d+)?$/.test(value)||!Number.isFinite(Number(value))||(field.min!==undefined&&Number(value)<field.min)||(field.max!==undefined&&Number(value)>field.max)||(field.integer&&!Number.isInteger(Number(value))))fail()}
 return value;
}
export function validateRecord(def,data){
 if(!data||typeof data!=='object'||Array.isArray(data)||!data.fields||typeof data.fields!=='object'||Array.isArray(data.fields)||!data.tables||typeof data.tables!=='object'||Array.isArray(data.tables))throw new Error('양식 입력 내용을 확인해주세요.');
 const docTitle=cleanField({label:'기록 이름',type:'text',required:true,maxLength:200},data.docTitle);
 const clean={docTitle,fields:{},tables:{}};
 for(const f of allFields(def))if(f.type!=='calculated')clean.fields[f.key]=cleanField(f,data.fields[f.key]);
 for(const pair of def.datePairs||[]){const [start,end]=pair.map(k=>clean.fields[k]);if(start&&end&&start>end)throw new Error('종료일은 시작일보다 빠를 수 없습니다.')}
 for(const table of def.tables||[]){const rows=data.tables[table.key];if(!Array.isArray(rows)||rows.length<1||rows.length>(table.maxRows||100)||(table.fixedRows&&rows.length!==table.fixedRows.length))throw new Error(table.title+'의 행 수를 확인해주세요.');clean.tables[table.key]=rows.map((row,i)=>{if(!row||typeof row!=='object'||Array.isArray(row))throw new Error(table.title+'의 내용을 확인해주세요.');const out={};for(const col of table.columns){const f=fieldFor(table,col,i);if(f.type==='calculated')continue;if(f.type==='locked'){const fixed=String(table.fixedRows[i][f.key]??'');if(row[f.key]!==fixed)throw new Error('고정된 항목 이름은 변경할 수 없습니다.');out[f.key]=fixed}else out[f.key]=cleanField(f,row[f.key]);}return out})}
 if(def.rules?.includes('scores')&&clean.fields.fullScore!==''){const max=Number(clean.fields.fullScore);for(const row of clean.tables.scores)for(let i=1;i<=8;i++)if(row['s'+i]!==''&&Number(row['s'+i])>max)throw new Error('테스트 점수가 만점 기준보다 큽니다.');if(clean.fields.retest!==''&&Number(clean.fields.retest)>max)throw new Error('재시험 기준이 만점 기준보다 큽니다.')}
 return clean;
}
