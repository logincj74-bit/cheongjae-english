'use strict';
window.CJMediaPreview=(()=>{
 const states=new WeakMap(),posters=new Map();let coverIndex=null;
 const isVideo=file=>file.type?.startsWith('video/')||/\.(mp4|mov|webm)$/i.test(file.name||'');
 async function frame(source){
  const local=source instanceof Blob,url=local?URL.createObjectURL(source):source,video=document.createElement('video');
  video.muted=true;video.playsInline=true;video.preload='auto';video.style.cssText='position:fixed;left:-10px;top:-10px;width:1px;height:1px;opacity:0;pointer-events:none';video.dataset.previewProbe='true';
  let timer;const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('영상 표지를 만들지 못했습니다. 재생 가능한 H.264 MP4 파일로 다시 선택해주세요.')),25000);});
  const work=(async()=>{await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(Error('이 기기에서 영상을 읽을 수 없습니다. H.264 MP4 파일로 다시 선택해주세요.'));video.src=url;document.body.append(video);video.load();});
   if(!video.videoWidth||!video.videoHeight)throw Error('이 브라우저에서 영상 화면을 읽을 수 없습니다. H.264 MP4 형식으로 변환하거나 이 영상을 재생할 수 있는 휴대폰에서 다시 올려주세요.');
   const canvas=document.createElement('canvas'),scale=Math.min(1,1200/video.videoWidth,1200/video.videoHeight);canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));const context=canvas.getContext('2d');if(!context)throw Error('영상 표지를 만들 수 없습니다.');
   const duration=Number.isFinite(video.duration)?video.duration:20,positions=[...new Set([.25,1,2,Math.max(3,duration*.08),duration*.2,duration*.4,duration*.65].map(value=>Math.min(value,Math.max(0,duration-.04))))];let brightest=-1,bestFrame=null;
   for(const position of positions){const target=position;
    await new Promise((resolve,reject)=>{video.onseeked=resolve;video.onerror=()=>reject(Error('영상 장면을 읽지 못했습니다.'));if(Math.abs(video.currentTime-target)<.001&&video.readyState>=2)resolve();else video.currentTime=target;});
    context.drawImage(video,0,0,canvas.width,canvas.height);const sample=context.getImageData(0,0,canvas.width,canvas.height).data;let light=0,count=0;for(let i=0;i<sample.length;i+=400){light+=sample[i]+sample[i+1]+sample[i+2];count+=3;}const brightness=light/count;if(brightness>brightest){brightest=brightness;bestFrame=context.getImageData(0,0,canvas.width,canvas.height);}if(brightness>25)break;
   }
   if(bestFrame)context.putImageData(bestFrame,0,0);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));if(!blob)throw Error('영상 표지를 저장하지 못했습니다.');return blob;
  })();
  try{return await Promise.race([work,deadline]);}finally{clearTimeout(timer);video.pause();video.removeAttribute('src');video.load();video.remove();if(local)URL.revokeObjectURL(url);}
 }
 async function upload(file,send){const form=new FormData();form.set('file',file);if(isVideo(file))form.set('poster',new File([await frame(file)],'video-poster.jpg',{type:'image/jpeg'}));return send('/api/files',{method:'POST',body:form});}
 async function resolvePoster(source){
  const parsed=new URL(source,location.href);
  if(parsed.origin===location.origin&&parsed.pathname==='/api/files'&&parsed.searchParams.has('id')){parsed.searchParams.set('preview','1');try{const response=await fetch(parsed.href,{credentials:'same-origin'});if(response.ok&&response.headers.get('content-type')?.startsWith('image/jpeg'))return await response.blob();}catch{/* Older videos can generate a matching cover directly. */}}
  if(parsed.origin===location.origin&&parsed.pathname==='/api/files'){
   try{if(!coverIndex)coverIndex=fetch('/media-covers/index.json',{cache:'no-cache'}).then(response=>response.ok?response.json():{}).catch(()=>({}));const index=await coverIndex,path=index[parsed.searchParams.get('id')];if(typeof path==='string'&&/^\/media-covers\/[a-zA-Z0-9-]+\.jpg$/.test(path)){const response=await fetch(path);if(response.ok)return await response.blob();}}catch{/* Unlisted files still use their own video frames. */}
  }
  return frame(source);
 }
 function update(video){if(video.dataset.previewProbe||!video.isConnected)return;const source=video.getAttribute('src')||video.querySelector('source')?.getAttribute('src');if(!source)return;
  const previous=states.get(video);if(previous?.source===source)return;
  const state={source,started:false};states.set(video,state);
  // A source change must invalidate its old cover immediately, including blob previews.
  if(previous)video.removeAttribute('poster');
  if(video.hasAttribute('poster')&&!video.hasAttribute('data-media-preview'))return;
  video.removeAttribute('poster');video.dataset.mediaPreviewState='loading';
  if(!posters.has(source))posters.set(source,resolvePoster(source).then(blob=>URL.createObjectURL(blob)).catch(error=>{posters.delete(source);throw error;}));
  posters.get(source).then(url=>{if(!video.isConnected||states.get(video)!==state)return;video.poster=url;video.dataset.mediaPreviewState='ready';}).catch(()=>{if(states.get(video)===state){video.dataset.mediaPreviewState='unavailable';video.preload='auto';/* Show this video's own frame; never restore another video's cover. */}});
 }
 function mount(root=document){if(root.matches?.('video'))update(root);root.querySelectorAll?.('video').forEach(update);}
 const start=()=>{mount();new MutationObserver(changes=>{for(const change of changes){if(change.type==='attributes'){const video=change.target.matches('video')?change.target:change.target.closest('video');if(video)update(video);}else change.addedNodes.forEach(node=>{if(node.nodeType===1)mount(node);});}}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['src']});};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 return {frame,upload,mount};
})();
