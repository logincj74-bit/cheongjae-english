'use strict';
window.CJFlashcardManager = (() => {
  const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function parse(text) {
    const delimiter=text.includes('\t')?'\t':',';
    const rows=[];let row=[],cell='',quoted=false;
    for(let index=0;index<text.length;index++){
      const char=text[index];
      if(char==='"'){if(quoted&&text[index+1]==='"'){cell+='"';index++;}else quoted=!quoted;}
      else if(!quoted&&(char===delimiter||char==='\n')){row.push(cell.trim());cell='';if(char==='\n'){rows.push(row);row=[];}}
      else if(char!=='\r')cell+=char;
    }
    if(quoted)throw Error('따옴표가 닫히지 않은 행이 있습니다.');
    row.push(cell.trim());rows.push(row);
    const populated=rows.filter(row=>row.some(Boolean));
    if(populated[0]&&/^(word|영단어|단어)$/i.test(populated[0][0].replace(/^\uFEFF/,'')))populated.shift();
    const words=populated.map((row,index)=>{if(row.length<2||!row[0]||!row[1])throw Error((index+1)+'번째 행의 영단어와 뜻을 확인해주세요.');return {word:row[0].replace(/^\uFEFF/,''),meaning:row.slice(1).join(', ')};});
    if(!words.length||words.length>1000)throw Error('한 번에 1~1,000개 단어를 등록해주세요.');return words;
  }
  async function mount(host,member){
    if(member.role!=='owner')return;
    let state,trash=false,selected=new Set(),busy=false,query='',set='all';
    async function request(data){const response=await fetch('/api/flashcards',{credentials:'same-origin',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,version:state.version})}:{})});const result=await response.json();if(!response.ok)throw Error(result.error);return result;}
    const notice=message=>{const status=host.querySelector('[role=status]');if(status)status.textContent=message;};
    const candidates=()=>state.words.filter(word=>!word.purgedAt&&Boolean(word.deletedAt)===trash&&(set==='all'||String(word.set)===set)&&(word.word+' '+word.meaning).toLowerCase().includes(query.toLowerCase()));
    async function reload(){state=await request();selected.clear();draw();}
    function draw(){
      if(!host.isConnected)return;
      const words=candidates();
      host.innerHTML=`<details class="panel"><summary>원장 단어장 관리</summary><div class="portal-toolbar"><button class="portal-btn secondary" data-fm="toggle">${trash?'학습 단어로 돌아가기':'단어 휴지통'}</button><button class="portal-btn secondary" data-fm="reload">다시 불러오기</button></div>
      ${!trash?'<form id="fm-import" class="portal-form"><h3>새 단어장 올리기</h3><label>단어장 이름<input name="title" required maxlength="120" placeholder="중등 1학년 · 1과"></label><label>CSV·TSV·TXT 파일 · UTF-8<input id="fm-file" type="file" accept=".csv,.tsv,.txt"></label><label>영단어와 뜻 · 한 줄에 한 단어<textarea name="words" required placeholder="apple,사과&#10;study,공부하다"></textarea></label><p>영단어와 뜻을 쉼표 또는 탭으로 구분해주세요. 등록하면 플래시카드가 자동 생성됩니다.</p><button type="submit" class="portal-btn">단어장 저장</button></form>':''}
      <label>단어 검색<input id="fm-search" type="search" value="${escape(query)}"></label><label>단어장 선택<select id="fm-set"><option value="all">전체 단어장</option>${state.sets.map(item=>`<option value="${item.id}" ${set===String(item.id)?'selected':''}>${escape(item.title)}</option>`).join('')}</select></label>
      <div class="portal-toolbar"><label><input type="checkbox" id="fm-all" ${words.length&&words.every(word=>selected.has(word.id))?'checked':''}>검색 결과 전체 선택 (${words.length}개)</label><span id="fm-selected">${selected.size}개 선택</span><button class="portal-btn secondary" data-fm="${trash?'restore':'archive'}">${trash?'선택 복원':'선택 삭제 · 휴지통'}</button>${trash?'<button class="portal-btn secondary" data-fm="purge">선택 영구삭제</button>':''}</div><p role="status"></p>
      <div class="portal-list">${words.slice(0,100).map(word=>`<div class="portal-row"><label><input type="checkbox" data-fm-id="${word.id}" ${selected.has(word.id)?'checked':''}><strong>${escape(word.word)}</strong> · ${escape(word.meaning)}</label>${!trash?`<button type="button" class="portal-btn secondary" data-fm-edit="${word.id}">단어 수정</button>`:''}</div>`).join('')||'<p>해당 단어가 없습니다.</p>'}</div>${words.length>100?'<p>처음 100개를 표시합니다. 검색하거나 단어장을 선택해 범위를 좁혀주세요. 전체 선택은 검색 결과 전체에 적용됩니다.</p>':''}</details>`;
    }
    async function change(data){if(busy)return;busy=true;host.querySelectorAll('button').forEach(button=>button.disabled=true);try{await request(data);await reload();const root=document.querySelector('#cj-vocabulary');if(root)await window.CJVocabulary.mount(root,member,'english-flashcards');notice('저장했습니다. 학습 카드에도 반영되었습니다.');}catch(error){notice(error.message);}finally{busy=false;host.querySelectorAll('button').forEach(button=>button.disabled=false);}}
    host.addEventListener('click',async event=>{
      const edit=event.target.closest('[data-fm-edit]');
      if(edit){const word=state.words.find(word=>word.id===Number(edit.dataset.fmEdit));const dialog=document.createElement('dialog');dialog.className='portal-dialog';dialog.innerHTML=`<form method="dialog" class="portal-form"><h2>단어 수정</h2><label>영단어<input name="word" value="${escape(word.word)}" required maxlength="120"></label><label>뜻<textarea name="meaning" required maxlength="1000">${escape(word.meaning)}</textarea></label><button type="submit" class="portal-btn" value="save">저장</button><button type="button" class="portal-btn secondary" id="fm-cancel">취소</button></form>`;document.body.append(dialog);dialog.querySelector('#fm-cancel').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{if(dialog.returnValue==='save'){const form=dialog.querySelector('form');void change({action:'save',id:word.id,word:form.word.value,meaning:form.meaning.value});}dialog.remove();});dialog.showModal();return;}
      const action=event.target.closest('[data-fm]')?.dataset.fm;if(!action||busy)return;
      if(action==='toggle'){trash=!trash;selected.clear();draw();return;}if(action==='reload'){try{await reload();}catch(error){notice(error.message);}return;}
      const ids=[...selected];if(!ids.length){notice('단어를 선택해주세요.');return;}
      if(!window.confirm(ids.length+'개 단어를 '+({archive:'휴지통으로 이동',restore:'복원',purge:'영구삭제'}[action])+'하시겠습니까?'+(action==='purge'?' 복원할 수 없습니다.':'')))return;
      await change({action,ids,confirm:true});
    });
    host.addEventListener('submit',async event=>{if(event.target.id!=='fm-import')return;event.preventDefault();try{const form=event.target,words=parse(form.words.value);if(!window.confirm(form.title.value+'에 '+words.length+'개 단어를 저장하시겠습니까?'))return;await change({action:'import',title:form.title.value,words});}catch(error){notice(error.message);}});
    host.addEventListener('change',async event=>{
      if(event.target.id==='fm-all'){selected=new Set(event.target.checked?candidates().map(word=>word.id):[]);draw();}
      if(event.target.dataset.fmId){const id=Number(event.target.dataset.fmId);if(event.target.checked)selected.add(id);else selected.delete(id);host.querySelector('#fm-selected').textContent=selected.size+'개 선택';}
      if(event.target.id==='fm-set'){set=event.target.value;selected.clear();draw();}
      if(event.target.id==='fm-file'){const file=event.target.files[0];if(!file)return;if(file.size>1500000){notice('파일은 1.5MB 이하로 올려주세요.');return;}host.querySelector('[name=words]').value=await file.text();notice('파일을 읽었습니다. 내용을 확인하고 단어장 저장을 눌러주세요.');}
    });
    host.addEventListener('input',event=>{if(event.target.id!=='fm-search')return;query=event.target.value;selected.clear();const position=event.target.selectionStart;draw();const input=host.querySelector('#fm-search');input.focus();input.setSelectionRange(position,position);});
    try{await reload();}catch(error){host.textContent=error.message;}
  }
  return {mount,parse};
})();
