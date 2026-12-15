'use strict';
(() => {
  let start = null;
  const ignore = 'input,textarea,select,button,a,video,canvas,[contenteditable],.v-flash,.v-controls,.mbti-grid,.subject-tabs,.portal-select-list';
  document.addEventListener('touchstart',event=>{
    if(event.touches.length!==1 || event.target.closest(ignore) || document.querySelector('[role="dialog"],dialog[open]') || getSelection()?.toString()) { start=null; return; }
    start={x:event.touches[0].clientX,y:event.touches[0].clientY};
  },{passive:true});
  document.addEventListener('touchend',event=>{
    if(!start || event.changedTouches.length!==1)return;
    const dx=event.changedTouches[0].clientX-start.x,dy=event.changedTouches[0].clientY-start.y;
    start=null;
    if(Math.abs(dx)<90 || Math.abs(dx)<Math.abs(dy)*1.8)return;
    const dirty=[...document.querySelectorAll('form')].some(form=>form.dataset.cjDirty==='true');
    if((dirty||window.CJMBTILibrary?.dirty)&&!window.confirm('저장하지 않은 입력 내용이 있습니다. 이동하시겠습니까?'))return;
    if(dx>0)history.back();else history.forward();
  },{passive:true});
  document.addEventListener('input',event=>{const form=event.target.closest('form');if(form)form.dataset.cjDirty='true';});
})();
