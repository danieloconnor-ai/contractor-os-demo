import {initial,act,progress,areas,roomStatus,cost,gbp} from './job.mjs';
import {request} from './live.mjs';
const key=location.hash.slice(1);
const status=document.querySelector('#status'),view=document.querySelector('#snapshot');
let revision=-1,finished=false,busy=false,timer,expiry;
function stop(){
 finished=true;
 clearTimeout(timer);
 view.replaceChildren();
 status.textContent='This link has ended or expired. Ask the person running the demo for a new link.';
}
function render(job){
 const {rooms,painted,signed,invoice,paid,step,closed,history}=job;
 const info=progress(job);
 const next=closed?'All rooms are signed off and the invoice is settled.':[
  'The surveyor is preparing your quote.',
  'The client reviews the price in the walkthrough.',
  painted>signed?'The supervisor will inspect the '+areas[signed]?.name.toLowerCase()+'.':'The decorator will paint the '+areas[signed]?.name.toLowerCase()+' next.',
  'Accounts will issue the invoice.',
  'Accounts will record '+(paid?'the remaining balance.':'payment.'),
  'The manager can close this job.'
 ][step];
 const line=(label,value)=>'<div class="line"><span>'+label+'</span><strong>'+value+'</strong></div>';
 view.innerHTML='<div class="layout"><section id="task"><p class="label">Latest update</p><h2>'+info.heading+'</h2><p>'+next+'</p>'+
 '<div id="progress"><div><div>'+info.work+'<progress aria-label="Rooms painted" max="'+rooms+'" value="'+painted+'"></progress></div><div>'+info.checks+'<progress aria-label="Rooms signed off" max="'+rooms+'" value="'+signed+'"></progress></div></div></div>'+
 areas.slice(0,rooms).map((a,i)=>line(a.name,roomStatus(job,i))).join('')+
 '<h3 class="money">Costs and payments</h3>'+line(invoice?'Invoice':job.approved?'Approved quote':step?'Quote '+job.version:'Estimate',gbp(cost(rooms)))+
 (invoice?line('Received',gbp(paid))+line('Outstanding',gbp(invoice-paid)):'<p class="next">No invoice issued yet.</p>')+
 '</section><aside><div id="record"><h3>Job history</h3><ol>'+[...history].reverse().concat('Brief received · Rowan House').map(entry=>'<li>'+entry+'</li>').join('')+'</ol></div></aside></div>';
}
async function refresh(){
 if(finished||busy||document.hidden)return;
 clearTimeout(timer);
 busy=true;
 try{
  const {events,expires}=await request('view',key);
  if(finished)return;
  if(events.length>revision){
   render(events.reduce(act,initial()));
   revision=events.length;
   clearTimeout(expiry);
   expiry=setTimeout(stop,Math.max(0,expires-Date.now()));
  }
  status.textContent='Connected · Checking every 4 seconds';
 }catch(e){
  if(e.message==='410')stop();
  else if(!finished)status.textContent='Connection lost. Updates may be delayed. Retrying…';
 }finally{busy=false;if(!finished)timer=setTimeout(refresh,4000)}
}
document.addEventListener('visibilitychange',refresh);
if(/^[a-f0-9-]{36}$/.test(key))refresh();else stop();
addEventListener('hashchange',()=>location.reload());
