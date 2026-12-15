'use strict';
window.CJWriting=(()=>{
 const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
 const colors={black:'#30263f',purple:'#6550a3',blue:'#285aa8'};
 const present=value=>!!value?.strokes?.length;
 function valid(value){if(!present(value))return {version:1,strokes:[]};return {version:1,strokes:value.strokes.filter(s=>colors[s.ink]&&[2,4,6].includes(s.width)&&Array.isArray(s.points)&&s.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=1000&&p[1]>=0&&p[1]<=650)).map(s=>({ink:s.ink,width:s.width,points:s.points.map(p=>[...p])}))};}
 function path(points){if(!points.length)return '';let text=`M ${points[0][0]} ${points[0][1]}`;for(let i=1;i<points.length;i++){const p=points[i],next=points[i+1];text+=next?` Q ${p[0]} ${p[1]} ${(p[0]+next[0])/2} ${(p[1]+next[1])/2}`:` L ${p[0]} ${p[1]}`;}return text;}
 function read(value,label='손글씨 기록'){const data=valid(value);if(!data.strokes.length)return '';return `<figure class="ink-read"><svg viewBox="0 0 1000 650" role="img" aria-label="${escape(label)}"><title>${escape(label)}</title>${data.strokes.map(stroke=>stroke.points.length===1?`<circle cx="${stroke.points[0][0]}" cy="${stroke.points[0][1]}" r="${stroke.width/2}" fill="${colors[stroke.ink]}"/>`:`<path d="${path(stroke.points)}" fill="none" stroke="${colors[stroke.ink]}" stroke-width="${stroke.width}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg><figcaption>${escape(label)} · 손글씨</figcaption></figure>`;}
 // Match 청라 daily planner: one native text area for both Apple Pencil Scribble and keyboards.
 // Legacy vector notes remain visible and are sent back unchanged on save.
 function field(name,label,text,ink,placeholder='',required=false){
  const data=valid(ink),rows=name==='content'||name==='comment'?5:3;
  return `<section class="ink-field" data-ink-field="${escape(name)}" data-ink="${escape(JSON.stringify(data))}"><label>${escape(label)}${required?'':' <small>선택</small>'}<textarea class="growth-study-writing" name="${name==='comment'?'text':escape(name)}" rows="${rows}" maxlength="${name==='plan'?300:name==='question'?2000:3000}" placeholder="${escape(placeholder)}">${escape(text)}</textarea></label>${present(data)?`<details class="ink-legacy" open><summary>이전에 저장한 손글씨</summary>${read(data,label)}<p class="ink-help">기존 손글씨는 보관됩니다. 추가 내용은 위 입력칸에 작성해주세요.</p></details>`:''}</section>`;
 }
 function mount(){return [];}
 function collect(form){return Object.fromEntries([...form.querySelectorAll('[data-ink-field]')].map(box=>{let data;try{data=valid(JSON.parse(box.dataset.ink));}catch{data=null;}return [box.dataset.inkField,present(data)?data:null];}));}
 return {field,read,mount,collect,present};
})();
