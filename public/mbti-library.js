'use strict';
window.CJMBTILibrary = (() => {
  let current=null;
  const collections={
    intro:{title:'MBTI 학습법 소개',description:'학습법의 이해와 활용 안내입니다.',codes:['intro_learning','intro_letter'],labels:{intro_learning:'학습법 이해 · 활용 안내',intro_letter:'청재 MBTI 학습법 소개글'}},
    groups:{title:'MBTI 여섯 그룹 학습 성향',description:'원장용 학습 성향과 상담 참고 자료입니다.',codes:['groups'],labels:{groups:'여섯 그룹 비교 · 실천법'}},
    parents:{title:'학부모 MBTI 학습지도 안내',description:'부모님의 기질과 자녀의 기질을 함께 살펴보세요.',codes:['parent_overview','parent_sj','parent_sp','parent_nf','parent_nt'],labels:{parent_overview:'학부모 종합 안내',parent_sj:'SJ 부모',parent_sp:'SP 부모',parent_nf:'NF 부모',parent_nt:'NT 부모'}}
  };
  async function request(data,collection){
    const response=await fetch('/api/mbti-library'+(!data?'?collection='+collection:''),{credentials:'same-origin',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
    const result=await response.json();if(!response.ok)throw Error(result.error);return result;
  }
  window.CJMBTIPrint={clear(){},open(title,build){
    const printWindow=window.open('','_blank');if(!printWindow)throw Error('인쇄 창 열기를 허용해주세요.');
    printWindow.document.title=title;const style=printWindow.document.createElement('style');style.textContent='body{font:16px sans-serif;line-height:1.8;margin:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aaa;padding:8px;white-space:pre-wrap}p{white-space:pre-wrap}section{break-inside:auto}@page{size:A4;margin:15mm}';printWindow.document.head.append(style);
    const heading=printWindow.document.createElement('h1');heading.textContent='와이즈뷰청재영어전문학원 · '+title;printWindow.document.body.append(heading);build(printWindow.document.body,printWindow.document);printWindow.focus();printWindow.print();
  }};
  async function mount(host,member,group){
    current?.reset();const collection=collections[group],kind=collection?'article':'type';
    current=window.CJMBTIReader.mount({document,host,collection,profile:()=>member,canUse:()=>member?.status==='active',canEdit:()=>member?.role==='owner',confirm:message=>Promise.resolve(window.confirm(message)),readable:error=>error.message||String(error),preference:()=>Promise.resolve(member.info?.mbti||''),savePreference:async value=>{
      const response=await fetch('/api/member',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'mbti',value})});const result=await response.json();if(!response.ok)throw Error(result.error);
    },rpc:async(name,args)=>{
      if(name.endsWith('_list'))return request(null,kind);
      if(name.endsWith('_save'))return request({action:'save',...args},kind);
      if(name.endsWith('_action'))return request({...args,action:args.operation,confirm:true},kind);
      if(name.endsWith('_empty_trash')){
        for(const expected of args.expected_items){const all=await request(null,kind),row=all.find(doc=>doc.code===expected.code);if(!row||row.revision!==expected.revision)throw Error('휴지통이 변경되었습니다. 다시 확인해주세요.');let revision=row.revision;
          if(row.archived_at)await request({action:'purge',target_code:row.code,expected_revision:revision,confirm:true},kind);
          else for(const part of row.content.sections.filter(section=>section.archived_at&&!section.purged_at)){const saved=await request({action:'purge',target_code:row.code,section_id:part.id,expected_revision:revision,confirm:true},kind);revision=saved.revision;}
        }return {ok:true};
      }
      throw Error('작업을 확인해주세요.');
    }});await current.open();
  }
  document.addEventListener('click',event=>{
    const target=event.target.closest('[data-page],[data-op="go"]');if(!target||!current?.dirty)return;
    event.preventDefault();event.stopImmediatePropagation();current.leave().then(ok=>{if(ok)target.click();});
  },true);
  return {mount,reset(){current?.reset();current=null;},get dirty(){return !!current?.dirty}};
})();
