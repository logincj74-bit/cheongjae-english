import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const pending=new Map(),blobs=[];
class TestURL extends URL{static createObjectURL(blob){blobs.push(blob);return 'blob:cover-'+blobs.length;}static revokeObjectURL(){}}
const context={window:{},document:{readyState:'loading',addEventListener(){}},location:{href:'https://academy.test/',origin:'https://academy.test'},URL:TestURL,Blob,File,setTimeout,clearTimeout,fetch(url,options){assert.equal(options.credentials,'same-origin');return new Promise(resolve=>pending.set(new URL(url).searchParams.get('id'),resolve));}};
vm.createContext(context);vm.runInContext(fs.readFileSync('public/media-preview.js','utf8'),context);
const attrs={src:'/api/files?id=old',poster:'old-cover.jpg'},video={isConnected:true,dataset:{},matches:()=>true,querySelectorAll:()=>[],getAttribute:key=>attrs[key]||null,hasAttribute:key=>key in attrs,removeAttribute:key=>delete attrs[key],set poster(value){attrs.poster=value;}};
video.hasAttribute=key=>key==='data-media-preview'||key in attrs;
const preview=context.window.CJMediaPreview;preview.mount(video);assert.equal(attrs.poster,undefined);
attrs.src='/api/files?id=new';preview.mount(video);assert.equal(attrs.poster,undefined);
const reply=(id,label)=>pending.get(id)({ok:true,headers:{get:()=> 'image/jpeg'},blob:async()=>new Blob([label],{type:'image/jpeg'})});
reply('new','new-cover');await new Promise(resolve=>setImmediate(resolve));assert.equal(await blobs[0].text(),'new-cover');assert.equal(attrs.poster,'blob:cover-1');
reply('old','old-cover');await new Promise(resolve=>setImmediate(resolve));assert.equal(attrs.poster,'blob:cover-1','late old request cannot overwrite the new video cover');
attrs.src='/api/files?id=newer';preview.mount(video);assert.equal(attrs.poster,undefined,'source change clears the previous cover immediately');reply('newer','newer-cover');await new Promise(resolve=>setImmediate(resolve));assert.equal(await blobs.at(-1).text(),'newer-cover');
console.log('PASS video preview source identity: immediate stale-cover removal, new-file cover selection and late-response isolation.');
const resolved=[];context.fetch=async url=>{resolved.push(String(url));if(String(url).includes('/api/files'))return {ok:false,headers:{get:()=>null}};if(url==='/media-covers/index.json')return {ok:true,json:async()=>({'existing-hevc':'/media-covers/existing-hevc.jpg'})};assert.equal(url,'/media-covers/existing-hevc.jpg');return {ok:true,blob:async()=>new Blob(['matching-existing-cover'],{type:'image/jpeg'})};};
attrs.src='/api/files?id=existing-hevc';preview.mount(video);await new Promise(resolve=>setImmediate(resolve));assert.equal(await blobs.at(-1).text(),'matching-existing-cover');assert.ok(resolved.includes('/media-covers/existing-hevc.jpg'));
console.log('PASS existing-video cover backfill is bound to the exact original file ID.');
