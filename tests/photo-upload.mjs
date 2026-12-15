import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const ctx={window:{},File};vm.createContext(ctx);vm.runInContext(fs.readFileSync('public/photo-upload.js','utf8'),ctx);const uploader=ctx.window.CJPhotoUpload;
const small=new File(['jpeg'],'camera.jpg',{type:'image/jpeg'});assert.equal(await uploader.prepare(small),small);
let release;const pending=new Promise(r=>release=r),updates=[],progress=[];let done=false;
const work=uploader.batch([small],{existing:[],upload:async()=>{await pending;return {id:'photo1',mime:'image/jpeg'}},onUpdate:x=>updates.push(x),onProgress:(...x)=>progress.push(x)}).then(x=>{done=true;return x});
await Promise.resolve();assert.equal(done,false);assert.equal(updates.length,0);release();const saved=await work;assert.equal(saved.files[0].id,'photo1');assert.equal(updates.length,1);assert.deepEqual(progress,[[1,1]]);
const partial=await uploader.batch([small,small],{existing:[{id:'old'}],prepareFile:async x=>x,upload:async()=>{if(!done)throw Error('network');done=false;return {id:'new'}},onUpdate:()=>{},onProgress:()=>{}});assert.equal(partial.files.length,2);assert.equal(partial.files[0].id,'old');assert.equal(partial.errors.length,1);
let called=0;const full=await uploader.batch([small],{existing:Array.from({length:5},(_,i)=>({id:String(i)})),upload:async()=>{called++},onUpdate:()=>{},onProgress:()=>{}});assert.equal(called,0);assert.equal(full.files.length,5);assert.equal(full.errors.length,1);
console.log('PASS photo uploads: unchanged small originals, pending upload waits, progress, partial failure retains originals/successes, five-file limit.');
