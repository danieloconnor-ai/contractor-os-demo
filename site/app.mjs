import {initial,act,areas,rate,stages,cost,gbp} from './job.mjs';
const $=id=>document.getElementById(id);
let job=initial();
function row(label,value){return '<div class="line"><span>'+label+'</span><strong>'+value+'</strong></div>'}
function button(id,text,primary=false){
  return '<button data-action="'+id+'" class="'+(primary?'go':'alt')+'">'+text+(primary?' <span aria-hidden="true">→</span>':'')+'</button>';
}
function screen(){
  const {step,rooms,version,signed,paid,invoice,closed}=job;
  const total=gbp(cost(rooms)), due=gbp(invoice-paid);
  const items=areas.slice(0,rooms).map((a,i)=>row(a.name+' · '+a.metres+' m²',step===2?(i<signed?'Signed off':'Pending'):gbp(a.metres*rate))).join('');
  if(closed) return ['Job complete','All square.','Every room was signed off and the receipts match the invoice. You can review the steps in the job record.',row('Invoice paid',total)+row('Balance','£0'),button('restart','Try another route',true)];
  switch(step){
    case 0:return ['Surveyor','What needs painting?','The client wants the walls in Reception and the Studio painted. Check the measured wall areas below, then create a quote at £18 per m².',items+row('Survey total',total),button('survey','Create quote',true)];
    case 1:return ['Client',rooms===2?'Add the office?':'Which quote would you approve?',rooms===2?'You’ve received a quote for two rooms. Add the office to see what happens to the price, or approve the two rooms as they are.':'The office adds 15 m². Try the old quote to see why the contractor can’t use it.',rooms===2?items+row('Quote 1',total):row('Quote 1 · two rooms',gbp(cost(2)))+row('Office · 15 m²','+£270')+row('Quote 2 · three rooms',total),rooms===2?button('add','Add office · +£270',true)+button('approve1','Approve two rooms · '+total):button('approve2','Approve quote 2 · '+total,true)+button('approve1','Try quote 1 · '+gbp(cost(2)))];
    case 2:return ['Site supervisor','Check '+areas[signed].name,'The decorator has finished. Sign off each room after inspection. Try invoicing early to see what’s missing.',items,button('sign','Sign off '+areas[signed].name,true)+button('invoice','Try invoicing early')];
    case 3:return ['Accounts','Ready to invoice?','All '+rooms+' rooms are signed off. Check the charges against approved quote '+version+'. Issuing the invoice will leave the full amount outstanding.',items+row('Invoice total',total),button('invoice','Issue invoice · '+total,true)];
    case 4:return ['Accounts',paid?'Can you close the job?':'How much came in?',paid?'Only half the invoice has been paid. Try closing now, or record the rest.':'Choose a simulated payment. Record half to see how an outstanding balance affects closure.',row('Invoiced',total)+row('Received',gbp(paid))+row('Still due',due),paid?button('pay','Record remaining '+due,true)+button('close','Try closing now'):button('half','Record half · '+gbp(invoice/2),true)+button('pay','Record full payment · '+total)];
    case 5:return ['Job manager','Close the job?','The client has paid in full. Check the signed rooms and balance before closing the job.',row('Rooms signed off',signed+' of '+rooms)+row('Received',gbp(paid))+row('Balance',due),button('close','Close job',true)];
  }
}
function draw(focus=false){
  const [role,title,help,rows,actions]=screen();
  $('rail').innerHTML=stages.map((s,i)=>'<li '+(job.step===i?'aria-current="step"':'')+' class="'+(i<job.step||job.closed?'done':'')+'"><b>'+(i<job.step||job.closed?'✓':i+1)+'</b>'+s+'</li>').join('');
  $('task').innerHTML='<p class="label">'+(job.closed?'Complete':'Step '+(job.step+1)+' of 6')+' &nbsp; / &nbsp; '+role+'</p><h2 tabindex="-1" id="question" aria-describedby="help">'+title+'</h2><p id="help">'+help+'</p><div class="rows">'+rows+'</div><div role="alert" id="notice"></div><div class="actions">'+actions+'</div>';
  $('plan').innerHTML='<div class="label">Ground floor &nbsp; / &nbsp; Scope</div><div class="rooms">'+areas.map((a,i)=>'<div class="'+(i>=job.rooms?'out':i<job.signed?'signed':'')+'">'+a.name+'<small>'+(i>=job.rooms?'Excluded':i<job.signed?'✓ Signed off':a.metres+' m²')+'</small></div>').join('')+'</div>';
  $('record').innerHTML='<h3>Job record</h3><ol>'+['Brief received · Rowan House',...job.history].map(t=>'<li>'+t+'</li>').join('')+'</ol>';
  if(focus){
    $('question').focus({preventScroll:true});
    if($('rail').getBoundingClientRect().top<0)$('rail').scrollIntoView();
  }
}
$('task').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const action=b.dataset.action;
  if(e.detail>1 && ['pay','sign','close'].includes(action))return;
  if(action==='restart')job=initial();
  else{
    try{job=act(job,action)}
    catch(error){$('notice').textContent=error.message;$('notice').scrollIntoView({block:'nearest'});return}
  }
  draw(true);
});
const modal=document.querySelector('dialog');
$('reset').onclick=()=>{modal.returnValue='';modal.showModal()};
modal.onclose=()=>{if(modal.returnValue==='reset'){job=initial();draw(true)}};
draw();
