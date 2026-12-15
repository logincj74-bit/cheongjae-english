'use strict';
window.CJNotificationCenter={create({get,post,navigate,onError,identity,enabled,document:doc=document}){
 let generation=0,sequence=0,lastToast='',opening=false;
 const signature=n=>n.id+'|'+n.created_at;
 const dismiss=()=>doc.getElementById('cj-notification-toast')?.remove();
 function badge(count){const el=doc.getElementById('notification-count');if(el){el.textContent=String(count);el.hidden=count===0}}
 async function open(n,trigger){if(opening)return;opening=true;generation++;dismiss();if(trigger)trigger.disabled=true;
  try{const result=await post({action:'read-notification',id:n.id,createdAt:n.created_at});badge(result.unreadCount);navigate(result.path||'/#notifications')}
  catch(e){lastToast='';if(trigger?.isConnected)trigger.disabled=false;onError(e)}
  finally{opening=false}
 }
 async function readAll(){generation++;dismiss();try{const result=await post({action:'read-notifications'});badge(result.unreadCount??0)}catch(e){lastToast='';throw e}}
 async function refresh(){if(!enabled()||opening)return;const epoch=generation,request=++sequence,user=identity();try{const data=await get();if(epoch!==generation||request!==sequence||user!==identity()||!enabled())return;const unread=data.items.filter(n=>!n.read_at);badge(data.unreadCount??unread.length);
  if(!unread.length){dismiss();return}
  const n=unread[0],sig=signature(n);if(lastToast===sig)return;lastToast=sig;dismiss();
  const toast=doc.createElement('aside');toast.id='cj-notification-toast';toast.className='notification-toast';toast.setAttribute('role','status');
  const title=doc.createElement('strong');title.textContent='청재 새 알림';const text=doc.createElement('p');text.textContent=n.title;
  const toolbar=doc.createElement('div');toolbar.className='portal-toolbar';const view=doc.createElement('button');view.type='button';view.className='portal-btn';view.textContent='알림 확인';view.addEventListener('click',()=>open(n,view));
  const close=doc.createElement('button');close.type='button';close.className='portal-btn secondary';close.textContent='닫기';close.addEventListener('click',dismiss);
  toolbar.append(view,close);toast.append(title,text,toolbar);doc.body.append(toast);
 }catch{/* A later refresh retries a transient connection failure. */}}
 return {open,readAll,refresh};
}};
