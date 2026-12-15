'use strict';
window.CJPushClient={create({get,post,identity,enabled,report,navigator:nav=navigator,window:win=window,document:doc=document}){
 let linked='',checkedAt=0,pending=null;
 const status=text=>{const el=doc.getElementById('push-status');if(el)el.textContent=text};
 const supported=()=>('serviceWorker'in nav)&&('PushManager'in win)&&('Notification'in win);
 async function connect(prompt=false){
  if(!enabled()){status('로그인 후 알림을 켜주세요.');return null}
  if(!supported()){status('아이폰·아이패드는 홈 화면에 추가한 청재앱에서 알림을 켜주세요.');if(prompt)throw Error('아이폰·아이패드: Safari 공유 → 홈 화면에 추가 → 설치된 청재앱 실행 → 알림 설정하기');return null}
  const uid=identity();let permission=win.Notification.permission;
  // Permission requests must happen directly in the tap handler, before network requests.
  if(prompt&&permission==='default')permission=await win.Notification.requestPermission();
  if(permission!=='granted'){linked='';status(permission==='denied'?'알림 차단됨 · 기기 설정에서 청재앱 알림을 허용해주세요.':'알림 꺼짐 · 알림 설정하기를 눌러주세요.');if(prompt)throw Error('기기 설정에서 청재앱 알림을 허용해주세요.');return null}
  if(!prompt&&linked===uid&&Date.now()-checkedAt<300000){status('이 기기 알림 연결됨 · 앱을 닫아도 수신합니다.');return null}
  if(pending)return pending;
  pending=(async()=>{
   status('이 기기의 알림 연결을 확인하고 있습니다.');
   let timer;const reg=await Promise.race([nav.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('알림 준비 중입니다. 잠시 후 다시 눌러주세요.')),12000)})]).finally(()=>clearTimeout(timer));
   const key=(await get('/api/push')).publicKey,bytes=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-key.length%4)%4)),c=>c.charCodeAt(0));
   let sub=await reg.pushManager.getSubscription();
   if(sub){const health=await post('/api/push',{action:'status',endpoint:sub.endpoint});if(health.lastStatus===404||health.lastStatus===410){if(!prompt)throw Error('이 기기의 알림 구독이 만료되었습니다. 알림 설정하기를 눌러주세요.');await sub.unsubscribe();sub=null}}
   if(sub?.options?.applicationServerKey){const old=new Uint8Array(sub.options.applicationServerKey),match=old.length===bytes.length&&old.every((v,i)=>v===bytes[i]);if(!match){if(!prompt)throw Error('알림 연결을 갱신해야 합니다. 알림 설정하기를 눌러주세요.');await sub.unsubscribe();sub=null}}
   if(!sub){if(!prompt)throw Error('이 기기의 알림 연결이 끊겼습니다. 알림 설정하기를 눌러주세요.');sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes})}
   if(!enabled()||uid!==identity())return null;
   await post('/api/push',{subscription:sub.toJSON()});linked=uid;checkedAt=Date.now();status('이 기기 알림 연결됨 · 앱을 닫아도 수신합니다.');
   if(prompt)report('이 기기의 알림을 켰습니다. 테스트 알림 보내기로 수신을 확인해주세요.',true);return sub;
  })();try{return await pending}catch(e){linked='';status(e.message);throw e}finally{pending=null}
 }
 async function test(){
  await connect(false);if(!supported()||win.Notification.permission!=='granted')throw Error('알림 설정하기를 먼저 눌러주세요.');
  const reg=await nav.serviceWorker.ready,sub=await reg.pushManager.getSubscription();if(!sub)throw Error('알림 설정하기를 먼저 눌러주세요.');
  let result;try{result=await post('/api/push',{action:'test',endpoint:sub.endpoint})}catch(e){reset();status(e.message);throw e}
  report('이 기기의 푸시 서비스가 테스트 알림을 접수했습니다. 잠금 화면·알림 센터에서 수신을 확인해주세요.',true);return result;
 }
 function restore(){connect(false).catch(()=>{})}
 function reset(){linked='';checkedAt=0}
 return {connect,test,restore,reset};
}};
