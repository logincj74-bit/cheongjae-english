/**
 * One-time deployment maintenance explicitly confirmed by the owner on 2026-12-03.
 * This is a fixed, version-pinned plan, not a visitor-controlled date-edit endpoint.
 * Original rows and file/notification links are backed up in a non-public setting.
 */
export const REPAIR_KEY='maintenance:growth-study-dates:20261203:confirmed-v1';
const STUDENT='d1fc0f23-baaa-4be1-bfa6-4d8f72517223';
export const CONFIRMED_DATE_MOVES=[
 {from:'2026-12-02',to:'2026-12-01',version:11,createdAt:'2026-12-01T15:36:42.899Z',submittedAt:'2026-12-01T15:38:31.058Z'},
 {from:'2026-12-03',to:'2026-12-02',version:18,createdAt:'2026-12-02T16:26:37.388Z',submittedAt:'2026-12-02T16:33:15.052Z'},
] as const;
const id=(date:string)=>'daily-study:'+STUDENT+':'+date;
const path=(date:string)=>'/#growth-plan?student='+STUDENT+'&date='+date;
export async function repairConfirmedStudyDates(database:D1Database,time=new Date().toISOString()){
 const done=await database.prepare('SELECT value FROM app_settings WHERE key=?').bind(REPAIR_KEY).first<any>();
 if(done)return {status:JSON.parse(done.value).status==='done'?'already-done':'conflict'};
 const found=await database.prepare('SELECT * FROM ops_records WHERE id IN (?,?,?)').bind(id('2026-12-01'),id('2026-12-02'),id('2026-12-03')).all<any>();
 if(!found.results.length)return {status:'not-applicable'};
 const rows=CONFIRMED_DATE_MOVES.map(move=>found.results.find(row=>row.id===id(move.from)));
 if(found.results.some(row=>row.id===id('2026-12-01'))||rows.some((row,index)=>{const move=CONFIRMED_DATE_MOVES[index];if(!row||row.deleted_at||row.kind!=='daily-study'||row.version!==move.version||row.created_at!==move.createdAt)return true;const data=JSON.parse(row.data);return data.studentId!==STUDENT||data.date!==move.from||data.submittedAt!==move.submittedAt;}))return {status:'conflict'};
 const files=await database.prepare('SELECT id,record_id FROM ops_files WHERE record_id IN (?,?)').bind(id('2026-12-02'),id('2026-12-03')).all<any>();
 const notifications=await database.prepare('SELECT id,path FROM app_notifications WHERE path IN (?,?)').bind(path('2026-12-02'),path('2026-12-03')).all<any>();
 const token=crypto.randomUUID(),backup=JSON.stringify({status:'pending',token,confirmedOn:'2026-12-03',startedAt:time,moves:CONFIRMED_DATE_MOVES,backup:{records:rows,files:files.results,notifications:notifications.results}});
 const gate="EXISTS(SELECT 1 FROM app_settings WHERE key=? AND json_extract(value,'$.token')=? AND json_extract(value,'$.status')='pending')";
 const statements=[database.prepare("INSERT INTO app_settings(key,value) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM app_settings WHERE key=?) AND NOT EXISTS(SELECT 1 FROM ops_records WHERE id=?) AND EXISTS(SELECT 1 FROM ops_records WHERE id=? AND version=? AND data=? AND deleted_at IS NULL) AND EXISTS(SELECT 1 FROM ops_records WHERE id=? AND version=? AND data=? AND deleted_at IS NULL)").bind(REPAIR_KEY,backup,REPAIR_KEY,id('2026-12-01'),rows[0].id,rows[0].version,rows[0].data,rows[1].id,rows[1].version,rows[1].data)];
 // Move the earlier record first. Both moves and every linked file commit together.
 for(let index=0;index<CONFIRMED_DATE_MOVES.length;index++){
  const move=CONFIRMED_DATE_MOVES[index],row=rows[index],data=JSON.parse(row.data);
  const corrected={...data,date:move.to,title:data.studentName+' · '+move.to+' 영어 학습기록',dateCorrection:{from:move.from,at:time,token,reason:'owner-confirmed-late-night-study-date'}};
  statements.push(database.prepare('UPDATE ops_records SET id=?,data=?,version=version+1,updated_at=? WHERE id=? AND version=? AND '+gate).bind(id(move.to),JSON.stringify(corrected),time,row.id,row.version,REPAIR_KEY,token));
  statements.push(database.prepare('UPDATE ops_files SET record_id=? WHERE record_id=? AND '+gate).bind(id(move.to),row.id,REPAIR_KEY,token));
 }
 statements.push(database.prepare('UPDATE app_notifications SET path=CASE path WHEN ? THEN ? WHEN ? THEN ? ELSE path END WHERE path IN (?,?) AND '+gate).bind(path('2026-12-02'),path('2026-12-01'),path('2026-12-03'),path('2026-12-02'),path('2026-12-02'),path('2026-12-03'),REPAIR_KEY,token));
 statements.push(database.prepare('INSERT INTO ops_audit(id,actor,action,subject,created_at) SELECT ?,?,?,?,? WHERE '+gate).bind(REPAIR_KEY+':audit','owner-confirmed-maintenance','growth-study-date-repair',JSON.stringify(CONFIRMED_DATE_MOVES),time,REPAIR_KEY,token));
 statements.push(database.prepare("UPDATE app_settings SET value=json_set(value,'$.status','done','$.completedAt',?) WHERE key=? AND json_extract(value,'$.token')=? AND json_extract(value,'$.status')='pending'").bind(time,REPAIR_KEY,token));
 const results=await database.batch(statements);
 return {status:results[0].meta.changes?'done':'conflict'};
}
