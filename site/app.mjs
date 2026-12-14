import {record,resetShare} from './share.mjs';
import {initial,act,areas,rate,stages,cost,gbp,roomStatus,progress} from './job.mjs';
const $=id=>document.getElementById(id);
let job=initial();
function row(label,value){return '<div class="line"><span>'+label+'</span><strong>'+value+'</strong></div>'}
function button(id,text,primary=false){
  return '<button data-action="'+id+'" class="'+(primary?'go':'alt')+'">'+text+(primary?' <span aria-hidden="true">→</span>':'')+'</button>';
}
function screen(){
  const {step,rooms,version,signed,paid,invoice,closed}=job;
  const total=gbp(cost(rooms)), due=gbp(invoice-paid);
  const items=areas.slice(0,rooms).map((a,i)=>row(a.name+' · '+a.metres+' m²',step===2?roomStatus(job,i):gbp(a.metres*rate))).join('');
  if(closed) return ['Job complete','Job closed and paid','Every room was signed off and the receipts match the invoice. You can review the steps in the job history.',row('Invoice paid',total)+row('Balance','£0'),button('restart','Try another route',true)];
  switch(step){
    case 0:return ['Surveyor','Price the two rooms','The client wants Reception and the Studio painted. We’ve measured the walls and priced them at £18 per m². Check the total, then create the quote.',items+row('Quote total',total),button('survey','Create quote for client',true)];
    case 1:return ['Client',rooms===2?'Which rooms do you want painted?':'Approve the revised price',rooms===2?'You’re the client now. Add the office to see a revised quote, or approve the original two rooms.':'The office adds £270. Approve quote 2 for all three rooms. Curious what happens if you choose the old price? Try quote 1.',rooms===2?items+row('Quote 1',total):row('Quote 1 · two rooms',gbp(cost(2)))+row('Office · 15 m²','+£270')+row('Quote 2 · three rooms',total),rooms===2?button('add','Add office · +£270',true)+button('approve1','Approve two rooms · '+total):button('approve2','Approve quote 2 · '+total,true)+button('approve1','Try quote 1 · '+gbp(cost(2)))];
    case 2:{
      const name=areas[signed].name;
      const waiting=job.painted>signed;
      return waiting?
        ['Site supervisor','Inspect '+name,'The decorator has finished '+name+'. In this example the finish meets the agreed standard. Sign off the room to confirm the inspection.',items,button('sign','Sign off '+name,true)+button('invoice','Try invoicing early')]:
        ['Decorator','Paint '+name,'You’re working from approved quote '+version+'. Imagine you’ve finished painting the '+areas[signed].metres+' m² of walls in '+name+'. Mark the room painted to request an inspection.',items,button('paint','Mark '+name+' painted',true)+button('invoice','Try invoicing early')];
    }
    case 3:return ['Accounts','Invoice the client','All '+rooms+' rooms are signed off. Check the charges against approved quote '+version+'. Issue the invoice to ask the client for payment.',items+row('Invoice total',total),button('invoice','Issue invoice · '+total,true)];
    case 4:return ['Accounts',paid?'Record the balance':'Record a payment',paid?'The client has paid half. Try closing the job to see why it stays open, then record the rest.':'The client has the invoice. Choose how much they pay. Try half first to see how the team tracks the balance.',row('Invoiced',total)+row('Received',gbp(paid))+row('Still due',due),paid?button('pay','Record remaining '+due,true)+button('close','Try closing now'):button('half','Record half · '+gbp(invoice/2),true)+button('pay','Record full payment · '+total)];
    case 5:return ['Job manager','Finish the job','The client has paid in full. Check the signed rooms and balance before closing the job.',row('Rooms signed off',signed+' of '+rooms)+row('Received',gbp(paid))+row('Balance',due),button('close','Close job',true)];
  }
}
function draw(focus=false){
  const [role,title,help,rows,actions]=screen();
  const next = [
    'You’ll review the price as the client.',
    job.rooms===2?'Adding the office updates the price. Approval starts the work.':'The decorator starts in Reception.',
    job.painted===job.signed?'The supervisor checks '+areas[job.signed]?.name+'.':job.signed+1<job.rooms?'Paint '+areas[job.signed+1]?.name+' next.':'Accounts can prepare the invoice.',
    'You’ll record what the client pays.',
    'Once the balance reaches £0, the manager can close the job.',
    'Closing gives you a summary of the job.'
  ][job.step];
  $('rail').innerHTML=stages.map((s,i)=>'<li '+(!job.closed && job.step===i?'aria-current="step"':'')+' class="'+(i<job.step||job.closed?'done':'')+'"><b>'+(i<job.step||job.closed?'✓':i+1)+'</b>'+s+'</li>').join('');
  const status=progress(job);
  const summary='<section id="progress" aria-label="Job progress"><strong>'+status.heading+'</strong><span>'+status.billing+'</span>'+
    (job.approved?'<div>'+[status.work,status.checks].map((text,i)=>
      '<div>'+text+'<progress aria-label="'+text+'" max="'+job.rooms+'" value="'+(i?job.signed:job.painted)+'"></progress></div>').join('')+'</div>':'')+'</section>';
  $('task').innerHTML='<p class="label">'+(job.closed?'Complete':'Step '+(job.step+1)+' of 6')+(job.closed?'':' &nbsp; / &nbsp; You’re the '+role.toLowerCase().replace('accounts','accounts lead'))+'</p><h2 tabindex="-1" id="question" aria-describedby="help progress">'+title+'</h2><p id="help">'+help+'</p>'+summary+'<div class="rows">'+rows+'</div><div role="alert" id="notice"></div><div class="actions">'+actions+'</div>'+(job.closed?'':'<p class="next"><strong>Up next</strong> '+next+'</p>');
  $('plan').innerHTML='<div class="label">Room plan &nbsp; / &nbsp; '+(job.approved?'Job progress':'Wall areas')+'</div><div class="rooms">'+areas.map((a,i)=>'<div class="'+(i>=job.rooms?'out':i<job.signed?'signed':i<job.painted?'waiting':'')+'">'+a.name+'<small>'+(job.approved||i>=job.rooms?roomStatus(job,i):a.metres+' m²')+'</small></div>').join('')+'</div>';
  $('record').innerHTML='<h3>Job history</h3><ol>'+['Brief received · Rowan House',...job.history].map(t=>'<li>'+t+'</li>').join('')+'</ol>';
  if(focus){
    $('question').focus({preventScroll:true});
    if(innerWidth<=760 || $('rail').getBoundingClientRect().top<0)$('rail').scrollIntoView();
  }
}
$('task').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const action=b.dataset.action;
  if(e.detail>1)return;
  if(action==='restart'){resetShare();job=initial();}
  else{
    try{job=act(job,action);record(action)}
    catch(error){$('notice').textContent=error.message;$('notice').scrollIntoView({block:'nearest'});return}
  }
  draw(true);
});
const modal=document.querySelector('dialog');
$('reset').onclick=()=>{modal.returnValue='';modal.showModal()};
modal.onclose=()=>{if(modal.returnValue==='reset'){resetShare();job=initial();draw(true)}};
draw();
