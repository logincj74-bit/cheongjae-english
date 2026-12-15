import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const context=vm.createContext({Intl,Date});vm.runInContext(fs.readFileSync('public/daily-welcome.js','utf8'),context);const {select,messages,images}=context.CJWelcome;
assert.equal(messages.length,31);assert.equal(new Set(messages.map(m=>m[0])).size,31);assert.equal(images.length,11);for(const image of images)assert.ok(fs.existsSync('public'+image.src));
const before=select(new Date('2026-10-29T14:59:59Z')),after=select(new Date('2026-10-29T15:00:00Z'));
assert.equal(before.day,'2026-10-29');assert.equal(after.day,'2026-10-30');assert.notEqual(before.src,after.src);assert.notEqual(before.title,after.title);assert.deepEqual(after,select(new Date('2026-10-30T14:59:59Z')));
for(let d=0;d<400;d++){const day=select(new Date(Date.UTC(2026,0,1+d))),next=select(new Date(Date.UTC(2026,0,2+d)));assert.notEqual(day.title,next.title);assert.notEqual(day.src,next.src);assert.ok(day.body&&day.alt);}
const fixed={welcomeMode:'fixed',welcomePhoto:'04',welcomeTitle:'원장 직접 작성',welcomeBody:'고정한 응원'};assert.equal(select(new Date('2026-10-30'),fixed).title,fixed.welcomeTitle);assert.equal(select(new Date('2026-11-01'),fixed).title,fixed.welcomeTitle);assert.equal(select(new Date(),fixed).src,'/assets/interior/cheongjae-interior-04.jpeg');
console.log('PASS: KST midnight rotation, consistent same-day display, distinct consecutive images and 31 messages across 400 days, image files present, owner fixed mode.');
