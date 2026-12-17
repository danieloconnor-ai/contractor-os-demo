import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';

const mode=process.argv[2];
assert.ok(['journey','performance'].includes(mode));
const browser=await chromium.launch({channel:'chrome'});
try {
 const errors=[];
 const durations=[];
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:820},hasTouch:width<500});
  page.setDefaultTimeout(5000);
  page.on('pageerror',err=>errors.push(err.message));
  const origin='https://fixture.invalid';
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin || !/^\/[a-z0-9.-]+$/.test(url.pathname))return route.abort();
   const path='public'+url.pathname;
   const contentType={mjs:'text/javascript',css:'text/css',jpg:'image/jpeg',html:'text/html'}[path.split('.').pop()];
   if(!contentType)return route.abort();
   await route.fulfill({body:await readFile(path),contentType});
  });
  const start=performance.now();
  await page.goto(origin+'/index.html');
  await page.waitForSelector('[data-action=survey]');
  const elapsed=performance.now()-start;
  await page.locator('.shortcuts a[href="#task"]').press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'task');
  console.log('Local first action',width,Math.round(elapsed),'ms');
  assert.ok(elapsed<5000);
  const step=async action=>{
   const before=performance.now();
   await page.locator('[data-action='+action+']').press('Enter');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   durations.push(performance.now()-before);
  };
  if(mode==='performance'){
   for(let i=0;i<3;i++){
    for(const a of ['survey','approve1','paint','sign','paint','sign','invoice','pay'])await step(a);
    await page.locator('[data-review=acceptWork]').press('Enter');
    await step('close');await step('restart');
   }
  }else{
   for(const a of ['survey','add','approve1'])await step(a);
   assert.match(await page.innerText('#notice'),/office/);
   for(const a of ['approve2','paint','sign','paint','sign','paint','sign','invoice','half','close'])await step(a);
   assert.match(await page.innerText('#notice'),/still due/);
   await step('pay');
   await page.locator('.pair summary').nth(1).click();
   await page.locator('[data-review=issue10]').click();
   assert.equal(await page.locator('[data-action=close]').count(),0);
   await step('correct');
   await page.locator('[data-review=acceptWork]').press('Enter');
   await step('close');
   assert.match(await page.innerText('#task'),/£1,350/);
   assert.equal(await page.getAttribute('#task a[href^="review"]','href'),'review.html?rooms=3');
   const [file]=await Promise.all([page.waitForEvent('download'),page.click('[data-report]')]);
   assert.match(await readFile(await file.path(),'utf8'),/Studio · Missed patch/);
  }
  if(mode==='journey'){
   await page.goto(origin+'/review.html');
   await page.locator('#collect').press('Enter');
   await page.locator('#collect').click();
   assert.equal(await page.innerText('#due'),'£566.25');
   assert.ok(await page.isDisabled('#extra'));
   await page.click('#collect');
   assert.equal(await page.innerText('#due'),'£0');
   await page.locator('#hours').press('Home');
   assert.equal(await page.innerText('#profit'),'£420');
   await page.locator('#hours').press('End');
   assert.equal(await page.innerText('#due'),'£0');
   assert.match(await page.innerText('#variance'),/below plan/);
   await page.click('#collect');
   assert.ok(await page.isEnabled('#extra'));
   assert.match(await page.innerText('#profit'),/-60/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
 if(mode==='performance'){
  durations.sort((a,b)=>a-b);
  const p95=durations[Math.ceil(.95*durations.length)-1];
  console.log('Local keyboard transition p95',Math.round(p95),'ms over',durations.length,'steps');
  assert.ok(p95<1000,'Local transition p95 exceeds 1 second');
 }
 console.log('PASS',mode);
}finally{await browser.close()}
