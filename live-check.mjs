// Explicit, manual production smoke test. Creates and retires fictional sessions only.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const base='https://danieloconnor-ai.github.io/contractor-os-demo/';
const browser=await chromium.launch({channel:'chrome'});
async function receipt(page){
 const [file]=await Promise.all([page.waitForEvent('download'),page.click('[data-report]')]);
 return readFile(await file.path(),'utf8');
}
async function run(count){
 const desk=await browser.newPage({viewport:{width:1280,height:900}});
 const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 let stage='open';
 const errors=[];
 for(const page of [desk,phone]){
  page.setDefaultTimeout(16000);
  page.on('pageerror',e=>errors.push(e.name));
  page.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),new URL(r.url()).hostname)});
 }
 async function action(name){
  stage=name;
  await desk.locator('[data-action='+name+']').press('Enter');
 }
 try{
  await desk.goto(base);
  for(const name of ['survey','add','invite'])await action(name);
  await desk.waitForSelector('#reviewLink[href]');
  const url=new URL(await desk.getAttribute('#reviewLink','href'),base);
  assert.equal(url.origin,new URL(base).origin);
  stage='client decision';
  stage='QR scan';
  const image=await desk.locator('#approvalQR').screenshot();
  const decoded=execFileSync('python3',['-c',`import cv2,numpy as np,sys
im=cv2.imdecode(np.frombuffer(sys.stdin.buffer.read(),np.uint8),0)
print(cv2.QRCodeDetector().detectAndDecode(im)[0])`],{input:image}).toString().trim();
  assert.ok(decoded===url.href);
  console.log('QR matched');
  await phone.goto(decoded);
  await phone.tap(count===3?'[data-vote=acceptOffice]':'[data-vote=keepOriginal]');
  await desk.waitForSelector('[data-action=paint]');
  assert.ok((await desk.innerText('#task')).includes(count===3?'£1,350':'£1,080'));
  console.log('Decision received',count);
  for(let i=0;i<count;i++){await action('paint');await action('sign')}
  for(const name of ['invoice','half','close'])await action(name);
  assert.match(await desk.innerText('#notice'),/still due/);
  await action('pay');
  stage='inspection';
  await phone.getByText('Report a problem in Studio',{exact:true}).tap();
  await phone.tap('[data-review=issue10]');
  await desk.waitForSelector('[data-action=correct]');
  assert.equal(await desk.locator('[data-action=close]').count(),0);
  await action('correct');
  stage='accept correction';
  await phone.tap('[data-review=acceptWork]');
  await action('close');
  stage='reports';
  const a=await receipt(desk),b=await receipt(phone);
  // Each export is timestamped when the user downloads it.
  const content=text=>text.replace(/^Generated .*Z$/m,'Generated');
  assert.equal(content(a),content(b));
  assert.match(a,/Studio · Missed patch/);
  assert.ok(a.includes(count===3?'£1,350':'£1,080'));
  for(const page of [desk,phone])assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log('PASS payment hold, repair, sign-off, matching reports and widths');
 }catch(e){
  console.error('FAIL',stage,e.name,e.code,errors);
  for(const page of [desk,phone])console.log((await page.innerText('body')).replace(/https?:\S+/g,'[link]').slice(0,420));
  process.exitCode=1;
 }finally{
  if(await desk.locator('#end').count()){
   if(!await desk.locator('#end').isVisible())await desk.click('#sharing summary');
   if(await desk.locator('#end').isVisible()){
    await desk.click('#end');
    await desk.getByText(/Sharing ended/).waitFor();
    if(phone.url()!=="about:blank")await phone.getByText(/This link has ended/).waitFor();
    console.log('Session ended on both screens');
   }
  }
  await desk.context().close();
  await phone.context().close();
 }
}
try{await run(3);if(!process.exitCode)await run(2)}finally{await browser.close()}
