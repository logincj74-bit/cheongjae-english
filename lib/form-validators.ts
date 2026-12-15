import {fail} from './security';
export function student_records(d:any){
 const fields=['name','school','grade','enrolled','teacher','phone','stage','strength','weakness','vocabulary','grammar','reading','other'];
 const clean:any={};for(const f of fields){if(d[f]!==undefined&&typeof d[f]!=='string')fail('입력 항목을 확인해주세요.');clean[f]=(d[f]||'').trim();if(clean[f].length>(f==='name'?100:4000))fail('입력 항목의 길이를 줄여주세요.')}
 if(!clean.name)fail('학생 이름을 입력해주세요.');
 if(!['','1','2','3'].includes(clean.stage))fail('자기주도 단계를 확인해주세요.');
 for(const [key,cols] of [['exams',['exam','goal','score','change','memo']],['counseling',['date','content','action']]] as const){
 if(!Array.isArray(d[key])||d[key].length>100)fail('기록은 항목별 100행까지 저장할 수 있습니다.');
 clean[key]=[];for(const row of d[key]){const out:any={};for(const c of cols){if(typeof row?.[c]!=='string'||row[c].length>4000)fail('기록의 입력 내용을 확인해주세요.');out[c]=row[c].trim()}clean[key].push(out)}
 }

 return clean;
}
export function weekly_plans(d:any){
 const fields=['name','start','end','goal','stage','rating','good','reason','next','teacher','comment'];
 const clean:any={};for(const f of fields){if(d[f]!==undefined&&typeof d[f]!=='string')fail('입력 항목을 확인해주세요.');clean[f]=(d[f]||'').trim();if(clean[f].length>(f==='name'?100:4000))fail('입력 항목의 길이를 줄여주세요.')}
 if(!clean.name)fail('학생 이름을 입력해주세요.');
 const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 if(!validDate(clean.start)||!validDate(clean.end)||clean.start>clean.end)fail('시작일과 종료일을 올바르게 입력해주세요.');
 if(!['','1','2','3'].includes(clean.stage)||!['','high','middle','low'].includes(clean.rating))fail('단계와 점검 비율을 확인해주세요.');
 const days=['월','화','수','목','금','토','일'];
 if(!Array.isArray(d.days)||d.days.length!==7)fail('월요일부터 일요일까지 7일 계획을 확인해주세요.');
 clean.days=[];for(let i=0;i<7;i++){const row=d.days[i];if(!row||row.day!==days[i]||typeof row.plan!=='string'||typeof row.actual!=='string'||typeof row.done!=='boolean'||row.plan.length>4000||row.actual.length>4000)fail('요일별 입력 내용을 확인해주세요.');clean.days.push({day:days[i],plan:row.plan.trim(),actual:row.actual.trim(),done:row.done})}

 return clean;
}
export function error_notes(d:any){
 const fields=['name','date','scope','topTypes'];
 const clean:any={};for(const f of fields){if(d[f]!==undefined&&typeof d[f]!=='string')fail('입력 항목을 확인해주세요.');clean[f]=(d[f]||'').trim();if(clean[f].length>(f==='name'?100:4000))fail('입력 항목의 길이를 줄여주세요.')}
 if(!clean.name)fail('학생 이름을 입력해주세요.');
 const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 if(!validDate(clean.date))fail('날짜를 올바르게 입력해주세요.');
 if(!Array.isArray(d.rows)||d.rows.length<1||d.rows.length>100)fail('오답 기록은 1~100행으로 입력해주세요.');
 clean.rows=[];for(const row of d.rows){
 if(!row||typeof row!=='object'||Array.isArray(row))fail('문항별 입력 내용을 확인해주세요.');
 const item:any={};for(const f of ['number','area','reason','reasonNote','core','next']){if(typeof row[f]!=='string'||row[f].length>(f==='number'?100:4000))fail('문항별 입력 내용을 확인해주세요.');item[f]=row[f].trim()}
 if(!['','concept','mistake','guess'].includes(item.reason))fail('틀린 이유를 선택 항목에서 골라주세요.');
 clean.rows.push(item);
 }

 return clean;
}
export function monthly_reports(d:any){
 const fields=['name','month','teacher','stage','average','homeworkRate','attendanceCount','attendanceTotal','trend','learned','good','improve','next','home','principal','contact'];
 const clean:any={};for(const f of fields){if(d[f]!==undefined&&typeof d[f]!=='string')fail('입력 항목을 확인해주세요.');clean[f]=(d[f]||'').trim();if(clean[f].length>(['name','teacher','principal','contact'].includes(f)?100:4000))fail('입력 항목의 길이를 줄여주세요.')}
 if(!clean.name)fail('학생 이름을 입력해주세요.');
 if(!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(clean.month))fail('대상 연월을 올바르게 입력해주세요.');
 if(!['','1','2','3'].includes(clean.stage)||!['','up','same','down'].includes(clean.trend))fail('단계와 지난달 대비 항목을 확인해주세요.');
 for(const [f,max,integer] of [['average',100000,false],['homeworkRate',100,false],['attendanceCount',1000,true],['attendanceTotal',1000,true]] as const){const value=clean[f];if(value==='')continue;if(!/^\d+(\.\d+)?$/.test(value)||!Number.isFinite(Number(value))||Number(value)>max||(integer&&!Number.isInteger(Number(value))))fail(f==='homeworkRate'?'과제 이행률은 0~100%로 입력해주세요.':'점수와 출석 횟수를 올바르게 입력해주세요.')}
 if(clean.attendanceCount!==''&&clean.attendanceTotal!==''&&Number(clean.attendanceCount)>Number(clean.attendanceTotal))fail('출석 횟수가 전체 수업 횟수보다 클 수 없습니다.');

 return clean;
}