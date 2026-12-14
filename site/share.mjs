import {request} from './live.mjs';
const get=id=>document.getElementById(id);
let session,events=[],generation=0,queue=Promise.resolve(),timer;
const say=text=>get('connection').textContent=text;
function clear(message){
 const prior=session;
 generation++;
 clearTimeout(timer);
 session=null;
 document.querySelector('#sharing summary').textContent='Watch this job on a second device';
 get('linkBox').hidden=true;
 get('share').hidden=false;
 get('share').disabled=false;
 get('url').value='';
 get('qr').hidden=true;
 get('qr').width=0;
 get('open').removeAttribute('href');
 say(message);
 if(prior)document.dispatchEvent(new Event('sharing-ended'));
}
export function resetShare(){
 events=[];
 const old=session;
 clear(old?'Sharing stopped. Start a new link for this job.':'');
 if(old)request('end',old.writer).catch(()=>say('The old link may show the last update until expiry.'));
}
get('end').onclick=async()=>{
 const old=session;
 try{
  await request('end',old.writer);
  if(old===session)clear('Sharing ended. Your walkthrough continues here.');
 }catch{say('Could not end sharing. Try again or wait for expiry.')}
};
async function start(){
 const token=++generation;
 get('share').disabled=true;
 say('Creating a read-only link…');
 if(events.includes('request')){
  if(events.at(-1)==='request'){say('Start again to request a new decision.');get('share').disabled=false;return}
  events=events[3]==='acceptOffice'?['survey','add','approve2',...events.slice(4)]:['survey','approve1',...events.slice(4)];
 }
 const count=events.length;
 try{
  const created=await request('start',null,events);
  if(token!==generation){await request('end',created.writer);return}
  session=created;
  document.querySelector('#sharing summary').textContent='Sharing live · Manage client link';
  const url=new URL('client.html',location.href);
  url.hash=created.reader;
  get('open').href=get('url').value=url.href;
  get('linkBox').hidden=false;
  get('until').textContent='Link expires at '+new Date(created.expires).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+' on this device.';
  drawQR(url.href,token).catch(()=>{if(token===generation)say('Use the link below instead of scanning.')});
  get('share').hidden=true;
  timer=setTimeout(()=>clear('Link expired. Start a new link to continue.'),1800000);
  say('Sharing live for 30 minutes. Keep this tab open.');
  if(events.length!==count)sync();
 }catch(e){if(token===generation)clear(e.message==='429'?'Too many links. Try again in a minute.':'Unable to connect. Try again.')}
};
get('share').onclick=start;
function sync(){
 const active=session;
 if(!active)return;
 say('Updating client view…');
 queue=queue.then(async()=>{
  if(active!==session)return;
  try{
   const sent=events.slice();
   await request('sync',active.writer,sent);
   if(active===session&&sent.length===events.length)say('Client view updated. Keep this tab open.');
  }catch(e){
   if(active!==session)return;
   if(e.message==='410')clear('Link expired. Start a new link.');
   else{say('Update delayed. Retrying…');setTimeout(()=>{if(active===session)sync()},5000)}
  }
 });
}
export function record(action){events.push(action);sync()}
get('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(get('url').value);say('Link copied. Open it on a second device.')}
 catch{get('url').select();say('Copy the selected link to share it.')}
};

export async function drawQR(url,token=generation,id='qr'){
 const {default:qrcode}=await import('./vendor/qrcode.mjs');
 if(token!==generation)return;
 const qr=qrcode(0,'M');
 qr.addData(url);
 qr.make();
 const n=qr.getModuleCount(),canvas=get(id),ctx=canvas.getContext('2d');
 canvas.width=canvas.height=(n+8)*6;
 ctx.fillStyle='white';
 ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#102e35';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*6,(y+4)*6,6,6);
 canvas.hidden=false;
}

export async function invite(){
 if(!session){
  if(get('share').disabled)throw Error('Please wait for the current link to finish opening.');
  await start();
 }
 const active=session;
 if(!active)throw Error('Unable to start sharing. Try again in a minute.');
 await queue;
 if(active!==session)throw Error('Sharing ended.');
 if(events.at(-1)!=='request'){
  try{await request('sync',active.writer,events)}
  catch(error){if(error.message!=='409')throw error}
 }
 const result=await request('invite',active.writer);
 if(active!==session)throw Error('Sharing ended.');
 if(events.at(-1)!=='request')events.push('request');
 const url=new URL('client.html',location.href);
 url.hash='approve-'+result.approver;
 get('sharing').open=false;
 return url.href;
}

export function followDecision(onDecision,onDelay,handover=false){
 const active=session;
 const cursor=events.length;
 if(!active)return;
 async function poll(){
  if(active!==session)return;
  try{
   const result=await request('view',active.reader);
   if(active!==session)return;
   const decision=result.events[handover?cursor:3];
   if(handover?Boolean(decision):['acceptOffice','keepOriginal'].includes(decision)){
    events=result.events;
    onDecision(decision);
    return;
   }
   onDelay(false);
  }catch(error){
   if(active!==session)return;
   if(error.message==='410'){clear('Link expired.');return}
   onDelay(true);
  }
  setTimeout(poll,2000);
 }
 poll();
}
