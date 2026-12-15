import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const window={};vm.runInNewContext(fs.readFileSync('public/push-client.js','utf8'),{window,Uint8Array,atob,setTimeout,clearTimeout,Date,Error});
let permission='granted',permissionCalls=0,subscribeCalls=0,unsubscribeCalls=0,posts=[],uid='parent',active=true,health={registered:true},sub;
const key=new Uint8Array(65).fill(1),keyText=Buffer.from(key).toString('base64url');
function fresh(){return {endpoint:'https://web.push.apple.com/example',options:{applicationServerKey:key.buffer},toJSON(){return {endpoint:this.endpoint,keys:{}}},async unsubscribe(){unsubscribeCalls++;sub=null}}}
sub=fresh();const status={textContent:''},nav={serviceWorker:{ready:Promise.resolve({pushManager:{async getSubscription(){return sub},async subscribe(){subscribeCalls++;sub=fresh();return sub}}})}},win={PushManager:{},Notification:{get permission(){return permission},async requestPermission(){permissionCalls++;permission='granted';return permission}}};
let messages=[];const manager=window.CJPushClient.create({navigator:nav,window:win,document:{getElementById:()=>status},identity:()=>uid,enabled:()=>active,get:async()=>({publicKey:keyText}),post:async(url,data)=>{posts.push(data);return data.action==='status'?health:{accepted:1}},report:(...args)=>messages.push(args)});
await manager.connect(false);assert.equal(posts.filter(p=>p.subscription).length,1,'restores a saved device connection');assert.equal(permissionCalls,0);
await manager.connect(false);assert.equal(posts.filter(p=>p.subscription).length,1,'does not flood registration while rendering');
await manager.test();assert.equal(posts.at(-1).action,'test');assert.equal(posts.at(-1).endpoint,sub.endpoint);assert.match(messages.at(-1)[0],/접수/);
manager.reset();health={registered:true,lastStatus:410};await assert.rejects(manager.connect(false),/만료/);assert.equal(unsubscribeCalls,0,'silent checks do not recreate subscriptions');
await manager.connect(true);assert.equal(unsubscribeCalls,1);assert.equal(subscribeCalls,1,'tap replaces an expired endpoint');
manager.reset();health={registered:false};permission='default';await manager.connect(false);assert.equal(permissionCalls,0,'never prompts without a tap');
await manager.connect(true);assert.equal(permissionCalls,1);
manager.reset();permission='denied';await manager.connect(false);assert.match(status.textContent,/차단/);
active=false;await manager.connect(false);assert.match(status.textContent,/로그인/);
const unsupported=window.CJPushClient.create({navigator:{},window:{},document:{getElementById:()=>status},identity:()=>uid,enabled:()=>true,get:async()=>{},post:async()=>{},report:()=>{}});await unsupported.connect(false);assert.match(status.textContent,/홈 화면/);
console.log('PASS push client: restore, render deduplication, device test, expiry recovery after tap, gesture-only permission, denied permission and iPhone installation guidance');
