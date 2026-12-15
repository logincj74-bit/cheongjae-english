import assert from 'node:assert/strict';
import {createECDH,randomBytes} from 'node:crypto';
import fs from 'node:fs';import vm from 'node:vm';
import {harness} from './harness.mjs';
const {sql,load}=harness(()=>({userId:'owner'})),member=load('app/api/member/route.ts'),route=load('app/api/push/route.ts'),push=load('lib/push.ts'),security=load('lib/security.ts');
const req=b=>new Request('https://academy.test/api/push',{method:'POST',headers:{origin:'https://academy.test','content-type':'application/json'},body:JSON.stringify(b)});
await member.POST(new Request('https://academy.test/api/member',{method:'POST',headers:{origin:'https://academy.test','content-type':'application/json'},body:JSON.stringify({action:'bootstrap'})}));
function subscription(host,suffix){const ecdh=createECDH('prime256v1');ecdh.generateKeys();return {endpoint:`https://${host}/test-${suffix}`,keys:{p256dh:ecdh.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}}}
const apple=subscription('web.push.apple.com','apple'),google=subscription('fcm.googleapis.com','google'),other=subscription('web.push.apple.com','other');
for(const sub of [apple,google])assert.equal((await route.POST(req({subscription:sub}))).status,200);
const appleKey='push:'+await security.hash(apple.endpoint);const googleKey='push:'+await security.hash(google.endpoint);
sql.prepare('INSERT INTO app_settings(key,value) VALUES(?,?)').run('push:other',JSON.stringify({memberId:'other',...other}));
sql.prepare('INSERT INTO app_settings(key,value) VALUES(?,?)').run('push:malformed','broken-json');
const realFetch=globalThis.fetch;let calls=[],statuses=[201];
globalThis.fetch=async(url,options)=>{calls.push({url,options});return new Response(null,{status:statuses.shift()||201})};
try{
 let response=await route.POST(req({action:'test',endpoint:apple.endpoint}));assert.equal(response.status,200);let result=await response.json();assert.equal(result.accepted,1);assert.equal(calls.length,1);assert.equal(calls[0].url,apple.endpoint);
 assert.equal(calls[0].options.headers.Urgency,'high');assert.equal(calls[0].options.headers.TTL,86400);assert.ok(calls[0].options.body.byteLength>100);assert.equal(calls[0].options.headers['Content-Encoding'],'aes128gcm');
 const status=await (await route.POST(req({action:'status',endpoint:apple.endpoint}))).json();assert.equal(status.lastStatus,201);assert.ok(status.lastAttempt);assert.equal(status.keys,undefined);
 assert.equal((await route.POST(req({action:'test',endpoint:other.endpoint}))).status,409,'another member endpoint cannot be tested');
 calls=[];statuses=[503,201];result=await push.deliverPush('owner','id','/#notifications',googleKey);assert.equal(result.accepted,1);assert.equal(calls.length,2,'retry a provider outage once');
 calls=[];statuses=[410];result=await push.deliverPush('owner','expired','/#notifications',appleKey);assert.equal(result.expired,1);assert.equal(calls.length,1);
 calls=[];result=await push.deliverPush('owner','again','/#notifications',appleKey);assert.equal(result.expired,1);assert.equal(calls.length,0,'expired subscriptions stay disabled');
 assert.equal((await (await route.POST(req({action:'status',endpoint:apple.endpoint}))).json()).lastStatus,410);
 const renewed=subscription('web.push.apple.com','apple');assert.equal((await route.POST(req({subscription:renewed}))).status,200);assert.equal((await (await route.POST(req({action:'status',endpoint:apple.endpoint}))).json()).lastStatus,null,'renewed encryption keys clear expiry');
 calls=[];statuses=[403];response=await route.POST(req({action:'test',endpoint:google.endpoint}));assert.equal(response.status,503);assert.match((await response.json()).error,/접수하지/);assert.equal(calls.length,1,'auth rejection is not retried');
 calls=[];result=await push.deliverPush('other','not-active','/#notifications');assert.equal(calls.length,0,'inactive members receive no push');
}finally{globalThis.fetch=realFetch}
// Push events display a system notification even with no page or window open.
const handlers={},shown=[];let clicked=false;const worker={location:{origin:'https://academy.test'},registration:{showNotification:async(...args)=>shown.push(args)},addEventListener:(name,fn)=>handlers[name]=fn,clients:{matchAll:async()=>[],openWindow:async url=>{assert.equal(url,'/#notifications');clicked=true}},skipWaiting(){}};
vm.runInNewContext(fs.readFileSync('public/service-worker.js','utf8'),{self:worker,URL});
let work;handlers.push({data:{json:()=>({id:'closed-app',body:'새 소식'})},waitUntil:p=>work=p});await work;assert.equal(shown.length,1);assert.equal(shown[0][1].tag,'closed-app');assert.ok(fs.existsSync('public'+shown[0][1].icon));
handlers.notificationclick({notification:{close(){}},waitUntil:p=>work=p});await work;assert.equal(clicked,true);
console.log('PASS push: encrypted Apple/Google requests, device-only test, recipient isolation, accepted vs failed results, expiry detection, bounded retry, status privacy, closed-app display and notification click');
