import {photos,download,saveReport} from './handover.mjs';
let current;
import {plan,update} from './overview.mjs';
import {initial,act,progress,cost,gbp} from './job.mjs';
import {request} from './live.mjs';
const approval=location.hash.startsWith('#approve-');
const key=location.hash.slice(approval?9:1);
const prompt=document.querySelector('.readOnly');
const label=document.querySelector('.intro .label');
let sending=false;
if(approval){
 label.textContent='Fictional job · Quote decision';
 prompt.textContent='This practice decision only changes the demo. No payment is taken.';
}
const status=document.querySelector('#status'),view=document.querySelector('#snapshot');
const checked=document.querySelector('#checked');
let revision=-1,finished=false,busy=false,timer,expiry;
function stop(){
 finished=true;
 clearTimeout(timer);
 view.replaceChildren();
 prompt.textContent='';
 checked.textContent='';
 status.dataset.connection='ended';
 status.textContent='This link has ended or expired. Ask the person running the demo for a new link.';
}
function render(job){
 current=job;
 const {rooms,painted,signed,invoice,paid,step,closed,history}=job;
 const info=progress(job);
 let [headline,next]=update(job);
 const choosing=approval&&job.pending;
 if(choosing){
  headline='Include the office?';
  next='Reception and the Studio cost £1,080. Painting the office adds 15 m² at £18 per m². Your choice is final for this demo and tells the contractor which rooms to paint.';
 }else if(approval){
  label.textContent='Fictional job · Decision recorded';
  prompt.textContent=job.rooms===3?'All three rooms approved for £1,350.':'Office declined. Two rooms approved for £1,080.';
 }

 if(approval&&!choosing){
  if(step<5)prompt.textContent+=' Continue on the contractor screen. Keep this page open for final inspection after payment.';
  else{
   label.textContent='Fictional job · Client handover';
   prompt.textContent=closed?'Job closed. Download your completion report below.':job.accepted?'Thank you. The contractor can close the job now.':job.defect?'Your request is with the decorator. Keep this page open for the correction.':'Check each room below. Report a problem or accept all the work.';
  }
 }
 const gallery=step===5?photos(job,approval&&!job.accepted&&!job.defect):'';
 const line=(label,value)=>'<div class="line"><span>'+label+'</span><strong>'+value+'</strong></div>';
 const meter=(label,value)=>'<div>'+label+'<progress aria-label="'+label+'" max="'+rooms+'" value="'+value+'"></progress></div>';
 const price=invoice?'Invoice total':job.approved?'Approved quote':step?'Quote '+job.version:'Estimate';
 const change=rooms===3?line('Original quote',gbp(cost(2)))+line(job.pending?'Proposed office':'Office added','+'+gbp(cost(rooms)-cost(2))):'';
 const payments=invoice?line('Received',gbp(paid))+line('Outstanding',gbp(invoice-paid)):'<p class="next">No invoice issued yet.</p>';
 const controls=choosing?'<div class="decision">'+line('Extra for the office','+£270')+
  '<button class="go" data-vote="acceptOffice">Approve all three · £1,350</button>'+
  '<button data-vote="keepOriginal">Decline office and approve two · £1,080</button><p role="status" id="result"></p></div>':'';
 const entries=[...history].reverse().concat('Brief received · Rowan House');
 view.innerHTML='<div class="layout"><section id="task">'+
  '<div class="news"><p class="label">'+info.heading+'</p><h2>'+headline+'</h2><p>'+next+'</p>'+controls+(closed?download:'')+gallery+'</div>'+
  '<div id="plan">'+plan(job)+(job.approved?'<div id="progress"><div>'+meter(info.work,painted)+meter(info.checks,signed)+'</div></div>':'')+'</div>'+
  '</section><aside><section class="ledger"><h3>Costs and payments</h3>'+change+line(price,gbp(cost(rooms)))+payments+'</section>'+
  '<div id="record"><h3>Job history</h3><ol>'+entries.map(entry=>'<li>'+entry+'</li>').join('')+'</ol></div></aside></div>';
}
async function refresh(){
 if(finished||busy||document.hidden)return;
 clearTimeout(timer);
 busy=true;
 try{
  const {events,expires}=await request(approval?'review':'view',key);
  if(finished)return;
  if(events.length>revision){
   render(events.reduce(act,initial()));
   revision=events.length;
   clearTimeout(expiry);
   expiry=setTimeout(stop,Math.max(0,expires-Date.now()));
  }
  if(status.dataset.connection!=='live'){
   status.dataset.connection='live';
   status.textContent='Live · Updates every 4 seconds';
  }
  checked.textContent='Last checked '+new Date().toLocaleTimeString('en-GB');
 }catch(e){
  if(e.message==='410')stop();
  else if(!finished && status.dataset.connection!=='offline'){status.dataset.connection='offline';status.textContent=revision<0?'Unable to connect. Retrying…':'Offline · Showing the last available update. Retrying…'}
 }finally{busy=false;if(!finished)timer=setTimeout(refresh,4000)}
}
document.addEventListener('visibilitychange',refresh);
view.addEventListener('click',async event=>{
 if(event.target.closest('[data-report]')&&current?.closed){saveReport(current);return}
 const choice=event.target.closest('[data-vote],[data-review]');
 if(!approval||!choice||sending||finished)return;
 sending=true;
 const result=document.querySelector('#result,#reviewStatus');
 const buttons=view.querySelectorAll('button');
 buttons.forEach(b=>b.disabled=true);
 result.textContent='Saving your decision…';
 try{
  const {events}=choice.dataset.review?
    await request('handover',key,{revision,action:choice.dataset.review}):
    await request(choice.dataset.vote,key);
  if(!finished&&events.length>revision){
   render(events.reduce(act,initial()));
   revision=events.length;
   window.scrollTo(0,0);
  }
 }catch{
  result.textContent='Checking the saved decision. If the choices remain, try again.';
  await refresh();
  buttons.forEach(b=>b.disabled=false);
 }finally{sending=false}
});
if(approval?/^[a-f0-9]{64}$/.test(key):/^[a-f0-9-]{36}$/.test(key))refresh();else stop();
addEventListener('hashchange',()=>location.reload());
