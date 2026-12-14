import {request} from './live.mjs';
const get=id=>document.getElementById(id);
let session,events=[],generation=0,queue=Promise.resolve(),timer;
const say=text=>get('connection').textContent=text;
function clear(message){
 generation++;
 clearTimeout(timer);
 session=null;
 document.querySelector('#sharing summary').textContent='Watch this job on a second device';
 get('linkBox').hidden=true;
 get('share').hidden=false;
 get('share').disabled=false;
 get('url').value='';
 get('open').removeAttribute('href');
 say(message);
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
get('share').onclick=async()=>{
 const token=++generation;
 get('share').disabled=true;
 say('Creating a read-only link…');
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
  get('share').hidden=true;
  timer=setTimeout(()=>clear('Link expired. Start a new link to continue.'),1800000);
  say('Sharing live for 30 minutes. Keep this tab open.');
  if(events.length!==count)sync();
 }catch(e){if(token===generation)clear(e.message==='429'?'Too many links. Try again in a minute.':'Unable to connect. Try again.')}
};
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
