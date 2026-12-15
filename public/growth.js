'use strict';
window.CJGrowth = (() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const stamp = value => value ? new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}) : '';
  const statusNames = {none:'별도 숙제 없음',done:'완료',partial:'일부 완료',notyet:'아직 못 했어요'};
  let current = null,draftOwner='';
  const commentDrafts=new Map(),commentEdits=new Map();
  const inkRead=(ink,label)=>window.CJWriting?.read(ink,label)||'';
  const inkPresent=ink=>!!ink?.strokes?.length;
  const studyEditable=(date,today)=>date>=shift(today,-1)&&date<=today;
  function defaultStudyDate(now=new Date()){const kst=new Date(now.getTime()+9*3600000),date=kst.toISOString().slice(0,10);return kst.getUTCHours()<6?shift(date,-1):date;}
  const hasQuestion=record=>!!(record?.data.question||inkPresent(record?.data.handwriting?.question));
  function writingField(name,label,text,ink,placeholder,required=false){return window.CJWriting?.field(name,label,text,ink,placeholder,required)||`<label>${esc(label)}<textarea name="${name==='comment'?'text':name}" rows="3">${esc(text)}</textarea></label>`;}
  const commentKey=ctx=>ctx.me.id+':'+ctx.record?.id;
  const commentDirty=ctx=>commentDrafts.has(commentKey(ctx))||[...commentEdits.keys()].some(key=>key.startsWith(ctx.me.id+':'));
  const commentEditKey=(ctx,id,commentId)=>ctx.me.id+':'+id+':'+commentId;
  async function request(url,body) {
    const response=await fetch(url,{credentials:'same-origin',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
    let result;try{result=await response.json();}catch{throw Error('서버 응답을 확인하지 못했습니다. 입력은 유지됩니다.');}
    if(!response.ok){const error=Error(result.error||'저장하지 못했습니다. 다시 시도해주세요.');error.status=response.status;throw error;}return result;
  }
  const shift = (date,days) => new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
  function dayLabel(date){return new Date(date+'T12:00:00+09:00').toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric'});}
  function feedback(ctx,text,error=false){const node=ctx.root.querySelector('[data-growth-status]');if(node){node.textContent=text;node.className='growth-status'+(error?' error':'');}}
  function selectedRecord(ctx){return ctx.data.records.find(record=>record.data.studentId===ctx.student&&record.data.date===ctx.date)||null;}
  function durationText(minutes){const total=Math.max(0,Math.trunc(Number(minutes)||0));return Math.floor(total/60)+'시간 '+total%60+'분';}
  function durationValue(hours,minutes){return Number(hours||0)*60+Number(minutes||0);}
  function updateDuration(form){const hours=form.elements.studyHours,minutes=form.elements.studyMinutes,total=durationValue(hours.value,minutes.value);minutes.setCustomValidity(total>600?'실제 공부한 시간은 하루 최대 10시간까지 입력해주세요.':'');const preview=form.querySelector('[data-growth-duration]');if(preview)preview.textContent=Number.isInteger(total)&&total>=0&&total<=600&&hours.validity.valid&&minutes.validity.valid?'총 '+durationText(total):'시간은 0~10, 분은 0~59로 입력해주세요. 하루 최대 10시간까지 기록할 수 있습니다.';}
  function stats(records){const submitted=records.filter(record=>record.data.submittedAt);return {days:submitted.length,minutes:submitted.reduce((sum,record)=>sum+record.data.minutes,0),goal:submitted.filter(record=>record.data.minutes>=60).length,homework:submitted.filter(record=>record.data.homework==='done').length};}
  function summary(records){const value=stats(records);return `<div class="growth-summary" aria-label="최근 7일 학습 요약"><div><strong>${value.days}일</strong><span>공부 기록</span></div><div><strong>${durationText(value.minutes)}</strong><span>누적 영어 공부</span></div><div><strong>${value.goal}일</strong><span>1시간 이상 실천</span></div><div><strong>${value.homework}일</strong><span>숙제 완료</span></div></div>`;}
  function commentArticle(record,comment,ctx){
    const draft=ctx?.owner?commentEdits.get(commentEditKey(ctx,record.id,comment.id)):null;
    return `<article class="growth-comment"><strong>이청 원장</strong><small>작성 ${esc(stamp(comment.createdAt))}${comment.updatedAt?' · 수정 '+esc(stamp(comment.updatedAt)):''}</small><div data-comment-view ${draft?'hidden':''}><p>${esc(comment.text)}</p>${inkRead(comment.handwriting,'원장님 코멘트')}${ctx?.owner?`<div class="portal-toolbar"><button type="button" class="portal-btn secondary" data-comment-edit>✏️ 수정</button><button type="button" class="portal-btn secondary" data-comment-trash data-record-id="${esc(record.id)}" data-comment-id="${esc(comment.id)}">🗑️ 삭제 · 휴지통으로</button></div>`:''}</div>${ctx?.owner?`<form class="growth-comment-edit" data-record-id="${esc(record.id)}" data-comment-id="${esc(comment.id)}" ${draft?'':'hidden'}><label>원장님 코멘트 수정<textarea name="text" rows="5" maxlength="3000">${esc(draft?.text??comment.text)}</textarea></label>${inkPresent(comment.handwriting)?'<p class="portal-meta">기존 손글씨는 유지됩니다. 수정할 내용을 입력칸에 작성해주세요.</p>':''}<div class="portal-toolbar"><button type="submit" class="portal-btn">수정 내용 저장</button><button type="button" class="portal-btn secondary" data-comment-cancel>취소</button></div><p data-comment-status role="status" aria-live="polite"></p></form>`:''}</article>`;
  }
  const commentsHTML = (record,ctx) => `<section class="growth-comments"><h3>💬 원장님 코멘트</h3>${record?.data.comments?.length?record.data.comments.map(comment=>commentArticle(record,comment,ctx)).join(''):'<p class="portal-meta">원장님의 확인과 코멘트를 기다리고 있어요.</p>'}</section>`;
  function photoTimes(file){return file.capture?`<figcaption class="growth-photo-times"><span>📷 촬영 · 휴대폰 시각<br>${esc(stamp(file.capture.capturedAt))}</span><span>☁️ 서버 접수<br>${esc(stamp(file.capture.receivedAt))}</span></figcaption>`:'<figcaption class="growth-photo-times">이전 첨부 사진 · 촬영 시각 미기록</figcaption>';}
  function pictures(files){return files.map(file=>`<figure class="growth-photo"><img loading="lazy" src="/api/files?id=${encodeURIComponent(file.id)}&inline=1" alt="학습 확인 사진 ${esc(file.name)}">${photoTimes(file)}</figure>`).join('');}
  function monthRange(month){const [year,m]=month.split('-').map(Number);return {from:month+'-01',to:new Date(Date.UTC(year,m,0)).toISOString().slice(0,10)};}
  function shiftMonth(month,amount){const [year,m]=month.split('-').map(Number);return new Date(Date.UTC(year,m-1+amount,1)).toISOString().slice(0,7);}
  function recordRows(ctx,records){return records.slice().sort((a,b)=>b.data.date.localeCompare(a.data.date)).map(record=>`<button type="button" class="growth-date-row" data-growth-open-date="${esc(record.data.date)}" aria-current="${record.data.date===ctx.date?'date':'false'}"><strong>${esc(new Date(record.data.date+'T12:00:00+09:00').toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short'}))}</strong><span>${durationText(record.data.minutes)} · 사진 ${record.files?.length||0}장 · 코멘트 ${record.data.comments?.length||0}개${record.data.submittedAt?'':' · 작성 중'}</span><p>${esc(record.data.content||record.data.plan||(inkPresent(record.data.handwriting?.content)?'손글씨로 작성한 기록':'작성 중인 기록'))}</p></button>`).join('')||'<p class="portal-empty">이 달에 저장된 기록이 없습니다. 다른 달을 선택해주세요.</p>';}
  function pastList(ctx,records){const month=ctx.month||ctx.date.slice(0,7),student=ctx.studentName||'학생';return `<section class="growth-history growth-date-browser" aria-label="날짜별 영어기록"><h2>${esc(student)} · 날짜별 기록</h2><div class="growth-month-controls"><button type="button" class="portal-btn secondary" data-growth-month-step="-1">지난달</button><label>조회할 달<input type="month" data-growth-month value="${month}" max="${(ctx.data?.today||ctx.date).slice(0,7)}"></label><button type="button" class="portal-btn secondary" data-growth-month-step="1" ${month>=(ctx.data?.today||ctx.date).slice(0,7)?'disabled':''}>다음달</button></div><p class="portal-meta">날짜를 누르면 공부 내용·사진·코멘트를 함께 볼 수 있습니다.</p><div data-growth-date-list class="growth-date-list">${recordRows(ctx,records)}</div></section>`;}

  function reviewed(record){const comments=record?.data.comments||[];return !!record?.data.submittedAt&&comments.some(comment=>comment.createdAt>=record.data.submittedAt);}
  function rosterHTML(ctx,submitted,missing){ctx.rosterFilter=ctx.rosterFilter||'needs';return `<section class="panel"><h2>오늘의 확인 · ${esc(ctx.date)}</h2><div class="portal-toolbar"><span>제출 ${submitted.length}명</span><span>미제출 ${missing.length}명</span><span>질문 ${submitted.filter(row=>hasQuestion(row)&&!reviewed(row)).length}명</span></div><p class="portal-meta">확인이 필요한 제출부터 보여드립니다. 학생을 누르면 기록을 읽고 바로 코멘트를 남길 수 있습니다.</p><div class="portal-toolbar">${[['needs','확인 대기'],['question','질문'],['missing','미제출'],['all','전체']].map(([value,label])=>`<button type="button" class="portal-btn secondary" data-growth-filter="${value}" aria-pressed="${ctx.rosterFilter===value}">${label}</button>`).join('')}</div><div class="growth-roster">${ctx.data.students.map(student=>{const record=submitted.find(r=>r.data.studentId===student.id),state=record?reviewed(record)?'reviewed':'needs':'missing',question=hasQuestion(record)&&!reviewed(record),hidden=ctx.rosterFilter!=='all'&&(ctx.rosterFilter==='question'?!question:ctx.rosterFilter!==state);return `<button type="button" class="portal-btn ${student.id===ctx.student?'':'secondary'}" data-growth-pick="${esc(student.id)}" data-growth-state="${state}" data-growth-question="${question}" ${hidden?'hidden':''}>${esc(student.name)} · ${record?durationText(record.data.minutes)+(question?' · 질문':'')+(state==='reviewed'?' · 확인':' · 확인 대기'):'미제출'}</button>`;}).join('')}</div><p data-growth-roster-empty class="portal-meta"></p></section>`;}
  function editor(ctx,record){const data=record?.data||{},editable=ctx.owner&&ctx.editing||ctx.me.role==='student'&&studyEditable(ctx.date,ctx.data.today);ctx.files=record?.files?.slice()||[];
    if(!editable)return `<section class="panel"><h2>${esc(ctx.studentName)} · ${esc(ctx.date)}</h2>${ctx.owner?'<button type="button" class="portal-btn" data-growth-edit>✏️ 기록 작성·수정</button>':''}${record?`<p class="portal-meta">학습일 ${esc(data.date)} · 마지막 저장 ${esc(stamp(record.updatedAt))}</p><p><strong>${durationText(data.minutes)}</strong> 공부 · 숙제 ${esc(statusNames[data.homework])}</p>${data.submittedAt?`<p class="portal-meta">실제 제출 시각 ${esc(stamp(data.submittedAt))} · 학습 날짜와 별도로 보관됩니다.</p>`:''}${data.plan||inkPresent(data.handwriting?.plan)?`<p class="growth-pre"><strong>오늘의 목표</strong><br>${esc(data.plan)}</p>${inkRead(data.handwriting?.plan,'오늘 할 영어 한 가지')}`:''}<p class="growth-pre">${esc(data.content)}</p>${inkRead(data.handwriting?.content,'무엇을 공부했나요')}${hasQuestion(record)?`<p class="growth-pre"><strong>질문</strong><br>${esc(data.question)}</p>${inkRead(data.handwriting?.question,'막힌 부분이나 질문')}`:''}${pictures(ctx.files)}${commentsHTML(record,ctx)}`:'<p>이 날짜에 저장된 기록이 없습니다.</p>'}${ctx.me.role==='student'?'<p class="portal-meta">오늘·어제 기록은 작성·수정할 수 있습니다. 이전 날짜의 수정은 원장님께 요청해주세요.</p>':''}</section>`;
    return `<form id="growth-form" class="portal-form growth-form"><h2>${esc(dayLabel(ctx.date))} 영어기록 ${ctx.owner?'작성·수정':'🌱'}</h2><p class="portal-meta">${esc(ctx.date)}에 공부한 내용입니다. 지금 저장하는 시각과 공부한 날짜는 따로 남습니다.</p><p class="growth-writing-help">펜슬·키보드 모두 가능해요. 펜슬은 아이패드 설정의 ‘손글씨 입력’을 켜주세요.</p>
      ${writingField('plan','🎯 오늘 할 영어 한 가지',data.plan,data.handwriting?.plan,'예: 단어 20개 복습하고 독해 숙제 끝내기')}
      <fieldset class="growth-duration"><legend>⏱ 실제 공부한 시간</legend><div class="growth-duration-fields"><label>시간<input name="studyHours" type="number" inputmode="numeric" min="0" max="10" step="1" value="${data.minutes==null?'':Math.floor(data.minutes/60)}" placeholder="예: 1"></label><label>분<input name="studyMinutes" type="number" inputmode="numeric" min="0" max="59" step="1" value="${data.minutes==null?'':data.minutes%60}" placeholder="예: 30"></label></div><p data-growth-duration class="portal-meta" aria-live="polite"></p></fieldset>
      ${writingField('content','📖 무엇을 공부했나요?',data.content,data.handwriting?.content,'예: 단어 20개 복습, 독해 2지문 풀이와 오답 정리',true)}
      <label>📚 숙제는 어디까지 했나요?<select name="homework">${Object.entries(statusNames).map(([value,label])=>`<option value="${value}" ${value===(data.homework||'none')?'selected':''}>${label}</option>`).join('')}</select></label>
      ${writingField('question','🙋 막힌 부분이나 질문',data.question,data.handwriting?.question,'예: 독해 3번 문장 구조가 잘 이해되지 않아요.')}
      <section class="growth-evidence" aria-label="공부한 흔적 직접 촬영"><h3>📷 공부한 흔적 · 최소 3장 필수 (추가 촬영 가능)</h3><p>공부한 책이나 노트를 카메라로 직접 찍어주세요. 앨범에서 고른 사진은 사용할 수 없어요. 촬영 시각과 서버 접수 시각을 함께 남깁니다.</p><button type="button" class="portal-btn secondary" data-growth-camera>📷 카메라로 촬영하기</button><p data-growth-photo-count class="portal-meta"></p><div data-growth-files class="growth-photo-grid"></div><small>촬영 시각은 휴대폰 시계 기준입니다. 얼굴 등 개인정보가 찍히지 않도록 책과 노트만 촬영해주세요.</small></section>
      <p class="portal-meta">${ctx.owner?'제출된 기록을 수정하면 학생과 연결된 학부모에게도 함께 반영됩니다.':'입력 중에도 자동 저장됩니다. 공부를 마치면 제출하여 원장님과 학부모님께 알려주세요.'} 같은 날짜는 이어서 수정하고, 다른 날은 위에서 날짜를 바꾸면 됩니다.</p>
      <div class="portal-toolbar growth-save-actions"><button type="${ctx.owner?'submit':'button'}" class="portal-btn ${ctx.owner?'':'secondary'}" data-growth-save>${esc(dayLabel(ctx.date))} 기록 저장</button>${ctx.owner?'':`<button type="submit" class="portal-btn">${data.submittedAt?'수정 내용 제출':'공부 마치고 제출'}</button>`}${ctx.owner?'<button type="button" class="portal-btn secondary" data-growth-finish>저장 후 닫기</button>':''}</div></form>${commentsHTML(record,ctx)}`;
  }
  function ownerTools(ctx,record){if(!ctx.owner||!record)return '';return `<section class="panel growth-owner-tools"><h3>원장 확인</h3>${record.data.submittedAt?`<form id="growth-comment-form"><p class="growth-writing-help">아래 입력칸에 펜슬이나 키보드로 코멘트를 작성하세요. 아이패드의 손글씨 입력을 켜면 쓴 글이 텍스트로 바뀝니다.</p>${writingField('comment','학생에게 코멘트 남기기',commentDrafts.get(commentKey(ctx))?.text||'',commentDrafts.get(commentKey(ctx))?.handwriting,'잘한 점 한 가지와 다음에 보완할 점을 짧게 남겨주세요.',true)}<p class="portal-meta">저장 버튼을 누르면 학생과 학부모에게 공개됩니다. 작성 중인 코멘트는 이 브라우저를 열어둔 동안 유지됩니다.</p><button class="portal-btn" type="submit">코멘트 저장 · 학생·학부모에게 알림</button></form>`:'<p>아직 임시 저장한 기록입니다. 학생이 제출하면 코멘트를 남길 수 있습니다.</p>'}</section>`;}
  function filePreviews(ctx){const count=ctx.root.querySelector('[data-growth-photo-count]');if(count)count.textContent='촬영한 사진 '+ctx.files.length+'장 · 최소 3장, 더 촬영해도 됩니다.';const node=ctx.root.querySelector('[data-growth-files]');if(node)node.innerHTML=ctx.files.map(file=>`<div class="growth-file"><img src="/api/files?id=${encodeURIComponent(file.id)}&inline=1" alt="직접 촬영한 학습 사진">${photoTimes(file)}<button type="button" data-growth-remove="${esc(file.id)}" aria-label="${esc(file.name)} 사진 제외">사진 제외</button></div>`).join('');}
  function dayState(ctx,date){const record=ctx.data.records.find(row=>row.data.studentId===ctx.student&&row.data.date===date);return record?(record.data.submittedAt?'제출 완료':'작성 중'):ctx.month===date.slice(0,7)?'아직 기록 없음':'기록 열기';}
  function paint(ctx){
    ctx.writingControllers?.forEach(api=>api.destroy());
    const chosen=ctx.data.students.find(student=>student.id===ctx.student);ctx.studentName=chosen?.name||'';
    const records=ctx.data.records.filter(record=>record.data.studentId===ctx.student),record=selectedRecord(ctx);ctx.record=record;ctx.version=record?.version||0;
    const family=ctx.me.role==='parent',archive=pastList(ctx,records);
    const management=ctx.owner?`<details class="growth-manage"><summary>기록 관리</summary><div class="portal-toolbar">${record?`<button type="button" class="portal-btn secondary" data-growth-delete="${esc(record.id)}">🗑️ 이 기록 삭제</button>`:''}<button type="button" class="portal-btn secondary" data-op="go" data-route="trash?kind=daily-study">🗑️ 휴지통</button></div>${record?`<div class="growth-date-correction"><label>학습일 수정<input type="date" data-growth-move-date value="${esc(record.data.date)}" max="${ctx.data.today}"></label><button type="button" class="portal-btn secondary" data-growth-move>날짜 변경 저장</button></div>`:''}</details>`:'';
    const days=[['어제',shift(ctx.data.today,-1)],['오늘',ctx.data.today]];
    const datePicker=`<section class="growth-study-day" aria-label="공부한 날짜 선택"><div class="growth-day-heading"><label>📅 공부한 날짜<input data-growth-date type="date" max="${ctx.data.today}" value="${ctx.date}"></label><div class="growth-day-buttons">${days.map(([label,date])=>{const state=dayState(ctx,date);return `<button type="button" class="portal-btn secondary" data-growth-day="${date}" aria-pressed="${ctx.date===date}"><strong>${esc(dayLabel(date))} · ${label} 기록</strong><span>${state}</span></button>`;}).join('')}</div></div><p class="growth-selected-day"><strong>지금 ${esc(dayLabel(ctx.date))}에 공부한 ${record?'기록을 보고 있어요':family?'기록이 아직 없어요':'내용을 기록해요'}.</strong> 새벽 0~6시는 어제 공부로 시작합니다. 실제 공부한 날짜로 저장되며 제출 시각은 따로 남습니다.</p></section>`;
    ctx.root.innerHTML=`<p data-growth-status class="growth-status" role="status" aria-live="polite"></p><div class="growth-controls">${ctx.me.role!=='student'?`<label>${family?'자녀':'학생'}<select data-growth-student>${ctx.data.students.map(student=>`<option value="${esc(student.id)}" ${student.id===ctx.student?'selected':''}>${esc(student.name)}${student.school?' · '+esc(student.school):''}</option>`).join('')}</select></label>`:''}${ctx.owner?'<button type="button" class="portal-btn secondary" data-op="go" data-route="trash?kind=daily-study">🗑️ 휴지통</button>':''}</div>
    ${datePicker}
    ${ctx.owner||family?archive:''}
    <div data-growth-detail tabindex="-1">${editor(ctx,record)}${ownerTools(ctx,record)}${management}</div>
    ${ctx.me.role==='student'?`<details class="home-growth-history" ${ctx.archiveOpen?'open':''}><summary>날짜별 지난 기록 보기</summary>${archive}</details>`:''}
    <details class="growth-reload"><summary>다른 기기에서 저장한 내용 확인</summary><p>현재 입력을 먼저 저장한 뒤, 같은 날짜의 최신 기록을 다시 불러옵니다. 초기화하거나 새 기록을 추가하지 않습니다.</p><button type="button" class="portal-btn secondary" data-growth-refresh>최신 저장 내용 불러오기</button></details>`;
    ctx.dirty=false;ctx.counter=0;ctx.composing=false;filePreviews(ctx);wire(ctx);
  }
  async function load(ctx){
    const sequence=(ctx.loadSequence||0)+1;ctx.loadSequence=sequence;
    if(!ctx.data){const roster=await request('/api/growth?action=students');if(current!==ctx||sequence!==ctx.loadSequence)return;ctx.data={...roster,records:[]};if(ctx.defaultDatePending){ctx.date=roster.defaultDate||ctx.date;ctx.defaultDatePending=false;}if(ctx.me.role==='student'&&ctx.date===roster.today&&roster.defaultDate!==roster.today&&ctx.studyDateConfirmed!==ctx.date){ctx.date=roster.defaultDate;ctx.month=ctx.date.slice(0,7);ctx.lateDateNotice=true;}}
    if(!ctx.data.students.some(student=>student.id===ctx.student))ctx.student=ctx.data.students[0]?.id||'';
    if(!ctx.student){ctx.root.innerHTML=(ctx.owner?'<button type="button" class="portal-btn secondary" data-op="go" data-route="trash?kind=daily-study">영어기록 휴지통</button>':'')+'<p class="portal-empty">'+(ctx.owner?'승인된 학생이 등록되면 기록을 확인할 수 있습니다.':'연결된 학생이 없습니다. 원장에게 확인해주세요.')+'</p>';return;}
    ctx.month=ctx.month||ctx.date.slice(0,7);const month=ctx.month,student=ctx.student,range=monthRange(month);
    const result=await request('/api/growth?student='+encodeURIComponent(student)+'&from='+range.from+'&to='+range.to);
    if(current!==ctx||sequence!==ctx.loadSequence||ctx.month!==month||ctx.student!==student)return;
    ctx.data=result;const records=result.records.filter(r=>r.data.studentId===student);
    if(ctx.chooseLatest){ctx.date=records.slice().sort((a,b)=>b.data.date.localeCompare(a.data.date))[0]?.data.date||(month===result.today.slice(0,7)?result.today:range.to);ctx.chooseLatest=false;}
    paint(ctx);
  }
  async function navigateRecords(ctx,change){
    if(ctx.navigating)return false;if(ctx.commentSaving||ctx.submitPending||ctx.root.querySelector('.growth-comment-edit[data-saving]')){feedback(ctx,'저장이 끝난 뒤 날짜를 바꿔주세요.');return false;}if(ctx.pendingUploads){feedback(ctx,'사진 저장이 끝난 뒤 이동해주세요.');return false;}
    const previous={student:ctx.student,date:ctx.date,month:ctx.month,editing:ctx.editing,chooseLatest:ctx.chooseLatest,studyDateConfirmed:ctx.studyDateConfirmed};ctx.navigating=true;ctx.root.inert=true;
    try{await persist(ctx,false);change();feedback(ctx,dayLabel(ctx.date)+' 기록을 불러오는 중…');await load(ctx);return true;}catch(error){Object.assign(ctx,previous);const date=ctx.root.querySelector('[data-growth-date]'),student=ctx.root.querySelector('[data-growth-student]'),month=ctx.root.querySelector('[data-growth-month]');if(date)date.value=ctx.date;if(student)student.value=ctx.student;if(month)month.value=ctx.month;feedback(ctx,error.message,true);return false;}finally{ctx.root.inert=false;ctx.navigating=false;}
  }
  async function switchMonth(ctx,month){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month>ctx.data.today.slice(0,7))return;return navigateRecords(ctx,()=>{ctx.month=month;ctx.chooseLatest=true;ctx.archiveOpen=true;ctx.editing=false;});}

  function markDirty(ctx){ctx.dirty=true;ctx.counter++;const form=ctx.root.querySelector('#growth-form');if(form)form.dataset.cjDirty='true';clearTimeout(ctx.timer);feedback(ctx,'입력 중 · 잠시 후 자동 저장됩니다.');if(!ctx.composing)ctx.timer=setTimeout(()=>persist(ctx,false).catch(()=>{}),1200);}
  function persist(ctx,submit=false,force=false){clearTimeout(ctx.timer);const job=async()=>{
    await ctx.uploading;
    const form=ctx.root.querySelector('#growth-form');if(!form||!submit&&!ctx.dirty&&!force)return;
    updateDuration(form);
    if(submit&&!ctx.owner&&ctx.files.filter(file=>file.capture?.source==='camera').length<3){feedback(ctx,'공부한 흔적을 카메라로 최소 3장 촬영한 뒤 제출해주세요. 3장보다 더 올려도 됩니다.',true);throw Error('학습 사진은 최소 3장이 필요합니다.');}
    if(!form.reportValidity())throw Error('공부 시간과 입력 항목을 확인해주세요.');
    const fields=new FormData(form),counter=ctx.counter,payload={action:'save',studentId:ctx.student,date:ctx.date,version:ctx.version,handwriting:window.CJWriting?.collect(form)||{},plan:fields.get('plan'),minutes:durationValue(fields.get('studyHours'),fields.get('studyMinutes')),content:fields.get('content'),homework:fields.get('homework'),question:fields.get('question'),attachments:ctx.files.map(file=>file.id),studyDateConfirmed:ctx.studyDateConfirmed===ctx.date,submit};
    const button=form.querySelector('[type="submit"]');if(submit)button.disabled=true;feedback(ctx,dayLabel(ctx.date)+(submit?' 기록을 제출하고 있습니다…':' 기록을 저장하고 있습니다…'));
    try{const result=await request('/api/growth',payload);ctx.record=result.record;ctx.version=result.record.version;ctx.data.records=ctx.data.records.filter(row=>row.id!==result.record.id).concat(result.record);if(ctx.counter===counter){ctx.dirty=false;form.dataset.cjDirty='false';}feedback(ctx,dayLabel(result.record.data.date)+(submit?' 기록 제출 완료 · 원장님과 학부모님께 알렸습니다.':' 기록 저장 완료')+' · 실제 저장 시각 '+stamp(result.record.updatedAt));if(submit&&ctx.counter===counter){button.textContent='수정 내용 제출';}updateDayButtons(ctx);const rows=ctx.data.records.filter(row=>row.data.studentId===ctx.student);const overview=ctx.root.querySelector('.growth-summary');if(overview)overview.outerHTML=summary(rows);const list=ctx.root.querySelector('[data-growth-date-list]');if(list)list.innerHTML=recordRows(ctx,rows);return result.record;}
    catch(error){feedback(ctx,error.message+(error.status===409?' 작성 내용은 현재 화면에 유지되어 있습니다. 복사해 둔 뒤 새로고침해주세요.':''),true);throw error;}finally{if(submit)button.disabled=false;}
  };ctx.queue=ctx.queue.catch(()=>{}).then(job);return ctx.queue;}
  async function switchView(ctx,student,date){return navigateRecords(ctx,()=>{const changed=ctx.student!==student;ctx.student=student;ctx.date=date;ctx.studyDateConfirmed=date;ctx.month=date.slice(0,7);ctx.chooseLatest=false;ctx.editing=ctx.owner&&!ctx.data.records.some(row=>row.data.studentId===student&&row.data.date===date);if(changed)ctx.editing=false;});}

  function closeCamera(ctx,force=false){const camera=ctx.camera;if(!camera)return;if(camera.uploading&&!force)return;camera.cancelled=true;camera.stream?.getTracks().forEach(track=>track.stop());camera.dialog.close();camera.dialog.remove();ctx.camera=null;}
  async function openCamera(ctx){
    if(ctx.pendingUploads)return;
    if(!navigator.mediaDevices?.getUserMedia){feedback(ctx,'이 브라우저에서 카메라를 사용할 수 없습니다. 휴대폰의 Safari 또는 Chrome에서 청재앱을 열고 카메라 권한을 허용해주세요.',true);return;}
    closeCamera(ctx);const dialog=document.createElement('dialog');dialog.className='growth-camera-dialog';dialog.setAttribute('aria-label','공부한 흔적 카메라 촬영');
    dialog.innerHTML='<h2>📷 공부한 책·노트 촬영</h2><p>책과 노트가 잘 보이도록 맞춰주세요. 촬영 시각을 함께 기록합니다.</p><video autoplay muted playsinline aria-label="후면 카메라 미리보기"></video><canvas hidden aria-label="방금 촬영한 사진"></canvas><p data-camera-status role="status" aria-live="polite">카메라 권한을 확인하고 있습니다…</p><div class="portal-toolbar"><button type="button" class="portal-btn" data-camera-shoot disabled>사진 찍기</button><button type="button" class="portal-btn secondary" data-camera-retake hidden>다시 찍기</button><button type="button" class="portal-btn" data-camera-save hidden>이 사진 저장</button><button type="button" class="portal-btn secondary" data-camera-close>닫기</button></div>';
    document.body.append(dialog);dialog.showModal();const camera={dialog,stream:null,blob:null,session:null,capturedAt:null,cancelled:false,uploading:false};ctx.camera=camera;
    const video=dialog.querySelector('video'),canvas=dialog.querySelector('canvas'),status=dialog.querySelector('[data-camera-status]'),shoot=dialog.querySelector('[data-camera-shoot]'),retake=dialog.querySelector('[data-camera-retake]'),save=dialog.querySelector('[data-camera-save]');
    dialog.querySelector('[data-camera-close]').onclick=()=>closeCamera(ctx);dialog.addEventListener('cancel',event=>{event.preventDefault();closeCamera(ctx);});
    retake.onclick=()=>{camera.blob=null;video.hidden=false;canvas.hidden=true;shoot.hidden=false;retake.hidden=true;save.hidden=true;status.textContent='책과 노트를 맞춘 뒤 사진을 찍어주세요.';};
    shoot.onclick=async()=>{if(!video.videoWidth||!video.videoHeight){status.textContent='카메라 화면이 준비된 뒤 다시 눌러주세요.';return;}shoot.disabled=true;status.textContent='촬영 준비 중…';try{
      const session=await request('/api/growth-camera',{action:'start',date:ctx.date});if(camera.cancelled||current!==ctx)return;
      const ratio=Math.min(1,1800/video.videoWidth,1800/video.videoHeight);canvas.width=Math.round(video.videoWidth*ratio);canvas.height=Math.round(video.videoHeight*ratio);canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);camera.capturedAt=new Date().toISOString();camera.session=session;
      camera.blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.88));if(!camera.blob)throw Error('사진을 만들지 못했습니다. 다시 촬영해주세요.');if(camera.cancelled)return;
      video.hidden=true;canvas.hidden=false;shoot.hidden=true;retake.hidden=false;save.hidden=false;status.textContent='촬영 · '+stamp(camera.capturedAt)+' (휴대폰 시각). 사진을 확인하고 저장해주세요.';
    }catch(error){status.textContent=error.message;}finally{shoot.disabled=false;}};
    save.onclick=async()=>{if(camera.uploading||!camera.blob)return;camera.uploading=true;ctx.pendingUploads=true;save.disabled=true;retake.disabled=true;status.textContent='촬영한 사진을 서버에 저장하고 있습니다…';
      const job=(async()=>{const form=new FormData();form.set('file',new File([camera.blob],'영어학습_직접촬영.jpg',{type:'image/jpeg'}));form.set('sessionId',camera.session.id);form.set('capturedAt',camera.capturedAt);const response=await fetch('/api/growth-camera',{method:'POST',credentials:'same-origin',body:form});const file=await response.json();if(!response.ok)throw Error(file.error||'사진을 저장하지 못했습니다.');if(current!==ctx)return;ctx.files.push(file);filePreviews(ctx);ctx.dirty=true;ctx.counter++;})();
      ctx.uploading=job.catch(()=>{});
      try{await job;camera.uploading=false;closeCamera(ctx,true);if(current===ctx){feedback(ctx,'직접 촬영 사진을 저장했습니다.');await persist(ctx,false);}}
      catch(error){status.textContent=error.message;feedback(ctx,error.message,true);}finally{camera.uploading=false;ctx.pendingUploads=false;save.disabled=false;retake.disabled=false;}
    };
    try{const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});if(camera.cancelled||current!==ctx){stream.getTracks().forEach(track=>track.stop());return;}camera.stream=stream;video.srcObject=stream;await video.play();if(camera.cancelled)return;shoot.disabled=false;status.textContent='책과 노트를 맞춘 뒤 사진을 찍어주세요.';}
    catch(error){camera.stream?.getTracks().forEach(track=>track.stop());status.textContent=error.name==='NotAllowedError'?'카메라 권한이 꺼져 있습니다. 브라우저의 사이트 설정에서 카메라를 허용한 뒤 다시 열어주세요.':error.name==='NotFoundError'?'카메라가 연결되어 있지 않습니다. 카메라가 있는 휴대폰에서 이용해주세요.':'카메라를 열지 못했습니다. 다른 카메라 앱을 닫고 다시 시도해주세요. 작성 내용은 유지됩니다.';}
  }
  function wire(ctx){
    const root=ctx.root,form=root.querySelector('#growth-form');
    ctx.writingControllers=window.CJWriting?.mount(root)||[];
    root.querySelector('[data-growth-edit]')?.addEventListener('click',()=>{const comment=root.querySelector('#growth-comment-form textarea');if((comment?.value.trim()||commentDirty(ctx))&&!window.confirm('작성 중인 코멘트가 있습니다. 기록 수정 화면으로 이동하시겠습니까?'))return;ctx.editing=true;paint(ctx);});
    root.querySelector('[data-growth-finish]')?.addEventListener('click',async()=>{try{await persist(ctx,false,true);ctx.editing=false;paint(ctx);feedback(ctx,dayLabel(ctx.date)+' 기록을 저장했습니다.');}catch{}});
    const applyRoster=()=>{let visible=0;root.querySelectorAll('[data-growth-pick]').forEach(button=>{button.hidden=ctx.rosterFilter!=='all'&&(ctx.rosterFilter==='question'?button.dataset.growthQuestion!=='true':ctx.rosterFilter!==button.dataset.growthState);if(!button.hidden)visible++;});const empty=root.querySelector('[data-growth-roster-empty]');if(empty)empty.textContent=visible?'':'이 조건에 해당하는 학생이 없습니다.';};
    root.querySelectorAll('[data-growth-filter]').forEach(button=>button.addEventListener('click',()=>{ctx.rosterFilter=button.dataset.growthFilter;root.querySelectorAll('[data-growth-filter]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));applyRoster();}));if(ctx.owner)applyRoster();
    if(form){updateDuration(form);form.addEventListener('input',event=>{if(event.target.matches('input[type="file"]'))return;if(['studyHours','studyMinutes'].includes(event.target.name))updateDuration(form);markDirty(ctx);});form.addEventListener('compositionstart',()=>{ctx.composing=true;clearTimeout(ctx.timer);});form.addEventListener('compositionend',()=>{ctx.composing=false;markDirty(ctx);});form.addEventListener('submit',async event=>{event.preventDefault();if(ctx.submitPending)return;ctx.submitPending=true;try{await persist(ctx,!ctx.owner,true);}catch{}finally{ctx.submitPending=false;}});if(!ctx.owner)form.querySelector('[data-growth-save]').addEventListener('click',async event=>{const button=event.currentTarget;button.disabled=true;try{await persist(ctx,false,true);}catch{}finally{button.disabled=false;}});
      form.querySelector('[data-growth-camera]').addEventListener('click',()=>openCamera(ctx));
      form.querySelector('[data-growth-files]').addEventListener('click',event=>{const button=event.target.closest('[data-growth-remove]');if(!button)return;if(!ctx.owner&&ctx.record?.data.submittedAt&&ctx.files.length<=Math.min(3,ctx.record.files?.length||3)){feedback(ctx,'제출한 기록의 사진은 최소 3장을 유지해주세요. 이전 기록은 저장된 사진 수를 유지해주세요. 새 사진을 촬영한 뒤 기존 사진을 제외해주세요.',true);return;}ctx.files=ctx.files.filter(file=>file.id!==button.dataset.growthRemove);filePreviews(ctx);markDirty(ctx);});}
    if(ctx.archiveClick)root.removeEventListener('click',ctx.archiveClick);
    ctx.archiveClick=async event=>{const button=event.target.closest('[data-growth-open-date]');if(!button)return;ctx.archiveOpen=true;if(button.dataset.growthOpenDate!==ctx.date&&!await switchView(ctx,ctx.student,button.dataset.growthOpenDate))return;const detail=root.querySelector('[data-growth-detail]');detail?.scrollIntoView({block:'start',behavior:'smooth'});detail?.focus({preventScroll:true});};root.addEventListener('click',ctx.archiveClick);
    root.querySelector('[data-growth-month]')?.addEventListener('change',event=>switchMonth(ctx,event.target.value));
    root.querySelectorAll('[data-growth-month-step]').forEach(button=>button.addEventListener('click',()=>switchMonth(ctx,shiftMonth(ctx.month,Number(button.dataset.growthMonthStep)))));
    const openDay=async date=>{if(await switchView(ctx,ctx.student,date)){const detail=root.querySelector('[data-growth-detail]');detail?.scrollIntoView({block:'start',behavior:'smooth'});detail?.focus({preventScroll:true});}};
    root.querySelectorAll('[data-growth-day]').forEach(button=>button.addEventListener('click',()=>openDay(button.dataset.growthDay)));
    root.querySelector('[data-growth-date]')?.addEventListener('change',event=>openDay(event.target.value||ctx.data.today));
    root.querySelector('[data-growth-student]')?.addEventListener('change',event=>switchView(ctx,event.target.value,ctx.date));
    root.querySelectorAll('[data-growth-pick]').forEach(button=>button.addEventListener('click',()=>switchView(ctx,button.dataset.growthPick,ctx.date)));
    root.querySelector('[data-growth-refresh]').addEventListener('click',async()=>{if(await navigateRecords(ctx,()=>{}))feedback(ctx,dayLabel(ctx.date)+' 최신 저장 내용을 불러왔습니다. 기존 기록은 그대로입니다.');});
    const commentForm=root.querySelector('#growth-comment-form');commentForm?.addEventListener('input',()=>{const text=commentForm.querySelector('[name=text]').value,handwriting=window.CJWriting?.collect(commentForm).comment||null;if(text.trim()||inkPresent(handwriting))commentDrafts.set(commentKey(ctx),{text,handwriting,requestId:commentDrafts.get(commentKey(ctx))?.text===text?commentDrafts.get(commentKey(ctx))?.requestId:undefined});else commentDrafts.delete(commentKey(ctx));});
    commentForm?.addEventListener('submit',async event=>{event.preventDefault();if(ctx.commentSaving)return;ctx.commentSaving=true;const form=event.target,button=form.querySelector('[type=submit]'),draft=commentDrafts.get(commentKey(ctx))||{},requestId=draft.requestId||crypto.randomUUID();commentDrafts.set(commentKey(ctx),{...draft,requestId});button.disabled=true;try{if(ctx.dirty)await persist(ctx,false);await request('/api/growth',{action:'comment',requestId,id:ctx.record.id,version:ctx.version,text:new FormData(form).get('text'),handwriting:window.CJWriting?.collect(form).comment||null});commentDrafts.delete(commentKey(ctx));await load(ctx);feedback(ctx,'코멘트를 저장하고 학생·학부모에게 알렸습니다.');}catch(error){feedback(ctx,error.message,true);}finally{ctx.commentSaving=false;button.disabled=false;}});
    root.querySelector('[data-growth-move]')?.addEventListener('click',async event=>{
      const date=root.querySelector('[data-growth-move-date]').value;if(!date||!window.confirm('이 기록의 학습 날짜를 '+date+'로 옮기시겠습니까? 사진·코멘트도 함께 이동합니다.'))return;
      const button=event.currentTarget;button.disabled=true;try{if(ctx.dirty)await persist(ctx,false);await ctx.queue;await request('/api/growth',{action:'move-date',id:ctx.record.id,version:ctx.version,date,confirm:true});ctx.date=date;ctx.month=date.slice(0,7);ctx.editing=false;await load(ctx);feedback(ctx,'학습 날짜를 '+date+'로 정정했습니다.');}catch(error){feedback(ctx,error.message,true);}finally{button.disabled=false;}
    });
    root.querySelectorAll('[data-comment-trash]').forEach(button=>button.addEventListener('click',async()=>{
      if(!ctx.owner||button.disabled||!window.confirm('이 코멘트만 휴지통으로 보내시겠습니까? 영어 학습기록과 사진은 유지됩니다.'))return;button.disabled=true;
      try{if(ctx.dirty)await persist(ctx,false);await ctx.queue;const record=ctx.data.records.find(r=>r.id===button.dataset.recordId);if(!record)throw Error('기록을 다시 확인해주세요.');await request('/api/growth',{action:'trash-comment',id:record.id,version:record.version,commentId:button.dataset.commentId,confirm:true});commentEdits.delete(commentEditKey(ctx,record.id,button.dataset.commentId));await load(ctx);feedback(ctx,'코멘트를 휴지통으로 이동했습니다. 영어기록 휴지통에서 복원·영구삭제할 수 있습니다.');}catch(error){feedback(ctx,error.message,true);}finally{button.disabled=false;}
    }));
    root.querySelectorAll('.growth-comment-edit').forEach(form=>{
      const article=form.closest('.growth-comment'),view=article.querySelector('[data-comment-view]'),edit=article.querySelector('[data-comment-edit]'),cancel=form.querySelector('[data-comment-cancel]'),field=form.querySelector('textarea'),status=form.querySelector('[data-comment-status]'),recordId=form.dataset.recordId,commentId=form.dataset.commentId,key=commentEditKey(ctx,recordId,commentId);
      const remember=()=>commentEdits.set(key,{text:field.value});
      edit.addEventListener('click',()=>{view.hidden=true;form.hidden=false;field.focus();});
      cancel.addEventListener('click',()=>{if(commentEdits.has(key)&&!window.confirm('수정 중인 코멘트를 취소하시겠습니까?'))return;commentEdits.delete(key);form.reset();status.textContent='';form.hidden=true;view.hidden=false;edit.focus();});
      form.addEventListener('input',remember);
      form.addEventListener('submit',async event=>{
        event.preventDefault();if(form.dataset.saving)return;remember();form.dataset.saving='true';const button=form.querySelector('[type=submit]');button.disabled=true;cancel.disabled=true;field.readOnly=true;status.textContent='수정 내용을 저장하고 있습니다…';
        try{
          if(ctx.dirty)await persist(ctx,false);await ctx.queue;
          const record=ctx.data.records.find(row=>row.id===recordId);if(!record)throw Error('기록을 다시 불러온 후 수정해주세요.');
          await request('/api/growth',{action:'edit-comment',id:recordId,commentId,version:record.version,text:field.value});
          commentEdits.delete(key);await load(ctx);feedback(ctx,'원장님 코멘트 수정 내용을 저장했습니다.');
        }catch(error){status.textContent=error.message+' 수정 내용은 입력칸에 유지됩니다.';feedback(ctx,error.message,true);}finally{delete form.dataset.saving;button.disabled=false;cancel.disabled=false;field.readOnly=false;}
      });
    });
    root.querySelectorAll('[data-growth-delete]').forEach(button=>button.addEventListener('click',async()=>{
      if(!ctx.owner||ctx.deleting)return;
      const id=button.dataset.growthDelete,record=ctx.data.records.find(row=>row.id===id);
      if(!record)return;
      if(!window.confirm((record.data.studentName||ctx.studentName)+' · '+record.data.date+' 영어기록을 삭제하여 휴지통으로 보내시겠습니까? 휴지통에서 복원할 수 있습니다.'))return;
      ctx.deleting=true;clearTimeout(ctx.timer);
      const controls=[...root.querySelectorAll('button')].map(node=>({node,disabled:node.disabled}));controls.forEach(({node})=>node.disabled=true);root.inert=true;
      try{
        if(ctx.dirty)await persist(ctx,false);await ctx.queue;
        const latest=ctx.data.records.find(row=>row.id===id)||record;
        await request('/api/growth',{action:'delete',id,version:latest.version,confirm:true});
        commentDrafts.delete(ctx.me.id+':'+id);ctx.dirty=false;ctx.editing=false;
        await load(ctx);feedback(ctx,'영어기록을 휴지통으로 이동했습니다. 영어기록 휴지통에서 복원·영구삭제할 수 있습니다.');
      }catch(error){feedback(ctx,error.message,true);}finally{ctx.deleting=false;root.inert=false;controls.forEach(({node,disabled})=>{if(node.isConnected)node.disabled=disabled;});}
    }));
  }
  async function mount(root,me,params=new URLSearchParams(),options={}){
    reset();if(draftOwner!==me.id){commentDrafts.clear();commentEdits.clear();draftOwner=me.id;}const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),candidate=params.get('date');
    const date=/^\d{4}-\d{2}-\d{2}$/.test(candidate||'')&&candidate<=today?candidate:defaultStudyDate();
    const ctx={chooseLatest:me.role!=='student'&&!candidate,root,me,home:!!options.home,owner:me.role==='owner',defaultDatePending:!candidate,student:params.get('student')||me.id,date,queue:Promise.resolve(),uploading:Promise.resolve(),dirty:false,counter:0,timer:null};current=ctx;
    root.innerHTML='<p>학습기록을 불러오고 있습니다…</p>';try{await load(ctx);}catch(error){root.innerHTML='<p class="portal-empty">'+esc(error.message)+'</p>';}
  }
  function reset(){if(current){closeCamera(current,true);current.writingControllers?.forEach(api=>api.destroy());clearTimeout(current.timer);if(current.dirty)persist(current,false).catch(()=>{});}current=null;}
  function updateDayButtons(ctx){const buttons=ctx.root.querySelectorAll('[data-growth-day]');buttons.forEach((button,index)=>{const date=index===0?shift(ctx.data.today,-1):ctx.data.today;button.dataset.growthDay=date;button.setAttribute('aria-pressed',String(date===ctx.date));button.innerHTML=`<strong>${esc(dayLabel(date))} · ${index===0?'어제':'오늘'} 기록</strong><span>${dayState(ctx,date)}</span>`;});}
  function refreshCalendarDay(){if(!current?.data)return;const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());current.data.today=today;const input=current.root.querySelector('[data-growth-date]');if(input)input.max=today;const month=current.root.querySelector('[data-growth-month]');if(month)month.max=today.slice(0,7);updateDayButtons(current);}

  setInterval(refreshCalendarDay,60000);window.addEventListener('focus',refreshCalendarDay);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&current)closeCamera(current,true);});
  window.addEventListener('beforeunload',event=>{if(current&&(current.dirty||commentDirty(current))){event.preventDefault();event.returnValue='';}});
  return {mount,reset,stats,get dirty(){return !!current?.dirty;}};
})();
