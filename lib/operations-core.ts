export function billingPeriod(start:string,offset=0){if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||Number.isNaN(Date.parse(start))||new Date(start).toISOString().slice(0,10)!==start)throw Error('등록일을 확인해주세요.');const [y,m,d]=start.split('-').map(Number);const anniversary=(n:number)=>{const first=new Date(Date.UTC(y,m-1+n,1));const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();return new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),Math.min(d,last)))};const a=anniversary(offset),b=anniversary(offset+1);b.setUTCDate(b.getUTCDate()-1);return {start:a.toISOString().slice(0,10),end:b.toISOString().slice(0,10)}}
export const defaultTuition=(grade:string)=>grade==='high'?400000:350000;
function feeMonth(month:string){const value=String(month||'').trim(),match=value.match(/^(?:\d{4}-)?(0?[1-9]|1[0-2])(?:월)?$/);return match?Number(match[1])+'월':value}
export function feeMessage(grade:string,_period:any,month:string,amount=defaultTuition(grade)){return `" 합격하는 공부 자세 "

와이즈뷰청재 영어전문학원입니다🌿

소중한 자녀의 영어 공부를 청재에 믿고 맡겨주셔서 진심으로 감사드립니다😊

📌 ${feeMonth(month)} 교육비 안내 문자 보내드립니다.

청재 원비는 ${Number(amount).toLocaleString('en-US')}원 입니다.
교육비는 최초 등록일을 기준으로 한 달 단위로 안내드립니다.

안내드린 기간 내에 납부해 주시면 감사하겠습니다🤗

<학원 계좌>
카카오뱅크 3333-21-3795577 (이청재)

입금하실 때에는 학생 이름으로 부탁드립니다. 입금자명이 다른 경우, 학생 이름과 입금자명을 문자로 알려주시면 확인에 도움이 됩니다.

💳카드 결제도 가능합니다.

🟢 이미 납부하신 학부모님께서는 양해 부탁드립니다. 보내주신 교육비는 확인하여 반영하겠습니다.

학생 한 명 한 명의 이해와 성장을 세심하게 살피고, 배운 내용을 스스로 익히는 힘을 기를 수 있도록 매 수업 최선을 다하겠습니다.

늘 함께해 주셔서 감사합니다. 오늘도 편안한 하루 보내세요🌿`}

export function canRead(a:any,r:any){if(!r||r.deleted_at)return false;if(a?.role==='owner')return true;const data=typeof r.data==='string'?JSON.parse(r.data):r.data;const targets=typeof r.targets==='string'?JSON.parse(r.targets):r.targets||[];if(r.kind==='daily-study')return a?.status==='active'&&!a.must_change&&(a.role==='student'&&a.id===data.studentId||a.role==='parent'&&!!data.submittedAt&&(typeof a.student_ids==='string'?JSON.parse(a.student_ids):a.studentIds||[]).includes(data.studentId));if(['held','review'].includes(data.moderation))return a?.id===r.author_id;if(r.kind==='bill')return a?.status==='active'&&a.role==='parent'&&targets.includes(a.id);if(data.private)return a?.status==='active'&&a.id===r.author_id;if(r.audience==='public')return true;if(!a||a.status!=='active'||a.must_change)return false;if(targets.length&&!targets.includes(a.id))return false;if(r.audience==='all')return true;if(r.audience==='staff')return ['owner','teacher'].includes(a.role);return r.audience===a.role}
export const suspicious=(s:string)=>/(씨발|시발놈|개새끼|죽여버|섹스영상|야동|성인사이트|도박사이트|불법대출)/i.test(s)||((s.match(/https?:\/\//g)||[]).length>4);
export const formReadable=(role:string,kind:string)=>role==='owner'||role==='teacher'||['weekly-plans','error-notes','monthly-reports'].includes(kind)||['academy-direction','exam-notice','vacation-notice','vacation-report'].includes(kind);
export const formWritable=(role:string,kind:string)=>role==='owner'||role==='teacher'||(role==='student'&&['weekly-plans','error-notes'].includes(kind));
