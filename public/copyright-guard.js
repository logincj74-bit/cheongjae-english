'use strict';
(()=>{
 const scope='[data-cj-copyright]';
 const container=node=>(node?.nodeType===1?node:node?.parentElement)?.closest?.(scope);
 const selected=()=>{const s=window.getSelection?.();if(container(s?.anchorNode)||container(s?.focusNode))return true;for(let i=0;i<(s?.rangeCount||0);i++)for(const el of document.querySelectorAll(scope))if(s.getRangeAt(i).intersectsNode(el))return true;return false};
 for(const type of ['copy','cut','contextmenu','dragstart','selectstart'])document.addEventListener(type,event=>{if(container(event.target)||(['copy','cut'].includes(type)&&selected()))event.preventDefault()},true);
 document.addEventListener('keydown',event=>{if(!(event.ctrlKey||event.metaKey)||event.altKey)return;const key=event.key.toLowerCase();if((['c','x'].includes(key)&&(container(event.target)||selected()))||(['s','p'].includes(key)&&document.querySelector(scope)))event.preventDefault()},true);
})();
