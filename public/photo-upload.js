'use strict';
window.CJPhotoUpload=(()=>{
 const LIMIT=10*1024*1024;
 async function prepare(file){
  const ext=file.name.split('.').pop().toLowerCase();
  const standard=['jpg','jpeg','png','webp'].includes(ext);
  if(standard&&file.size<=LIMIT)return file;
  if(!standard&&!file.type.startsWith('image/')&&!['heic','heif','gif','avif'].includes(ext))return file;
  const url=URL.createObjectURL(file),img=new Image();
  try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('이 사진을 읽을 수 없습니다. 사진 앱에서 JPEG로 내보낸 뒤 다시 선택해주세요.'));img.src=url});
   const scale=Math.min(1,3200/img.naturalWidth,3200/img.naturalHeight),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');if(!ctx)throw Error('사진을 준비하지 못했습니다. 다시 선택해주세요.');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.92,.82,.7,.55]){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));if(blob&&blob.size<=LIMIT)return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg',lastModified:file.lastModified})}
   throw Error('사진 용량을 줄이지 못했습니다. 더 작은 사진을 선택해주세요.');
  }finally{URL.revokeObjectURL(url)}
 }
 async function batch(selected,{existing,upload,onUpdate,onProgress,prepareFile=prepare}){const result=[...existing],errors=[];for(let i=0;i<selected.length;i++){const file=selected[i];if(result.length>=5){errors.push('사진·파일은 최대 5개까지 첨부할 수 있습니다.');break}onProgress(i+1,selected.length);try{const prepared=await prepareFile(file);result.push(await upload(prepared));onUpdate([...result])}catch(e){errors.push(file.name+': '+e.message)}}return {files:result,errors}}
 return {prepare,batch};
})();
