import {photos,download,saveReport} from './handover.mjs';
import {plan} from './overview.mjs';
import {record,resetShare,invite,followDecision,drawQR} from './share.mjs';
import {initial,act,areas,rate,stages,cost,gbp,roomStatus,progress} from './job.mjs';
const $=id=>document.getElementById(id);
let job=initial();
let approvalLink='',requesting=false;
function restart(){
 job=initial();
 approvalLink='';
 requesting=false;
 resetShare();
}
document.addEventListener('sharing-ended',()=>{
 if(job.pending||job.decision){approvalLink='';draw(true)}
});

function row(label,value){return '<div class="line"><span>'+label+'</span><strong>'+value+'</strong></div>'}
function button(id,text,primary=false){
  return '<button data-action="'+id+'" class="'+(primary?'go':'alt')+'">'+text+(primary?' <span aria-hidden="true">→</span>':'')+'</button>';
}
function screen(){
  const {step,rooms,version,signed,paid,invoice,closed}=job;
  const total=gbp(cost(rooms)), due=gbp(invoice-paid);
  const items=areas.slice(0,rooms).map((a,i)=>row(a.name+' · '+a.metres+' m²',step===2?roomStatus(job,i):gbp(a.metres*rate))).join('');
  if(job.pending){
    if(!approvalLink)return ['Contractor','Request ended','The approval link is no longer active. Start a fresh walkthrough to request another decision.','','<button data-action="restart">Start again</button>'];
    return ['Contractor','Waiting for the client','Scan this code with your phone or open the approval link. Anyone with it can choose a quote and later sign off the work. Work stays paused until a decision arrives.',
      '<div id="approvalBox"><canvas hidden id="approvalQR" aria-label="Scan for quote approval"></canvas><div><strong>Office · +£270</strong><p>Two rooms £1,080<br>Three rooms £1,350</p><a id="reviewLink" target="_blank" rel="noopener noreferrer">Open approval link ↗</a></div></div>',
      button('copyApproval','Copy approval link')+'<p id="waiting" role="status">Checking for a decision every 2 seconds.</p>'];
  }
  if(closed) return ['Job complete','Job closed and paid','Every room was signed off and the receipts match the invoice. You can review the steps in the job history.',row('Invoice paid',total)+row('Balance','£0'),download+button('restart','Try another route')];
  switch(step){
    case 0:return ['Surveyor','Price the two rooms','The client wants Reception and the Studio painted. We’ve measured the walls and priced them at £18 per m². Check the total, then create the quote.',items+row('Quote total',total),button('survey','Create quote for client',true)];
    case 1:return [rooms===2?'Client':'Contractor',rooms===2?'Which rooms do you want painted?':'Ask the client about the office',rooms===2?'You’re the client now. Add the office to see a revised quote, or approve the original two rooms.':'The office adds £270. Create a decision link for a second device, or play the client yourself. This is a fictional quote.',rooms===2?items+row('Quote 1',total):row('Quote 1 · two rooms',gbp(cost(2)))+row('Office · 15 m²','+£270')+row('Quote 2 · three rooms',total),rooms===2?button('add','Add office · +£270',true)+button('approve1','Approve two rooms · '+total):button('invite','Request approval on phone',true)+button('approve2','Approve here · '+total)+button('approve1','Try quote 1 · '+gbp(cost(2)))];
    case 2:{
      const name=areas[signed].name;
      const waiting=job.painted>signed;
      return waiting?
        ['Site supervisor','Inspect '+name,'The decorator has finished '+name+'. In this example the finish meets the agreed standard. Sign off the room to confirm the inspection.',items,button('sign','Sign off '+name,true)+button('invoice','Try invoicing early')]:
        ['Decorator','Paint '+name,(job.decision&&!signed?(rooms===3?'Client approved the office. ':'Client declined the office. ')+rooms+' rooms · '+total+'. ':'')+'You’re working from approved quote '+version+'. Imagine you’ve finished painting the '+areas[signed].metres+' m² of walls in '+name+'. Mark the room painted to request an inspection.',items,button('paint','Mark '+name+' painted',true)+button('invoice','Try invoicing early')];
    }
    case 3:return ['Accounts','Invoice the client','All '+rooms+' rooms are signed off. Check the charges against approved quote '+version+'. Issue the invoice to ask the client for payment.',items+row('Invoice total',total),button('invoice','Issue invoice · '+total,true)];
    case 4:return ['Accounts',paid?'Record the balance':'Record a payment',paid?'The client has paid half. Try closing the job to see why it stays open, then record the rest.':'The client has the invoice. Choose how much they pay. Try half first to see how the team tracks the balance.',row('Invoiced',total)+row('Received',gbp(paid))+row('Still due',due),paid?button('pay','Record remaining '+due,true)+button('close','Try closing now'):button('half','Record half · '+gbp(invoice/2),true)+button('pay','Record full payment · '+total)];
    case 5:
      if(!job.accepted){
        if(job.decision&&!approvalLink)return ['Contractor','Client session ended','Start a fresh session to collect acceptance. This job cannot close without it.','',button('restart','Start again',true)];
        if(job.defect)return ['Decorator','Correct the finish',job.defect+'. In this simulation, fix the reported problem, then return the room to the client for another check.',photos(job),button('correct','Mark fixed and request review',true)];
        if(job.decision)return ['Contractor','Waiting for final sign-off','Open the same approval link on your phone to check the rooms. The job stays open until the client accepts.',
          '<div id="approvalBox"><canvas hidden id="approvalQR" aria-label="Scan for final inspection"></canvas><a id="reviewLink" target="_blank" rel="noopener noreferrer">Open client inspection ↗</a></div>',
          button('copyApproval','Copy inspection link')+'<p id="waiting" role="status">Checking for the client’s decision…</p>'];
        return ['Client',job.corrected?'Review the correction':'Inspect the finished rooms','Compare each room. Report a problem to send it back to the decorator, or accept the finished job.',photos(job,true),''];
      }
      return ['Job manager','Finish the job','The client has accepted the work and paid in full. Check the signed rooms and balance before closing the job.',row('Rooms signed off',signed+' of '+rooms)+row('Received',gbp(paid))+row('Balance',due),button('close','Close job',true)];
  }
}
function draw(focus=false){
  const [role,title,help,rows,actions]=screen();
  const next = [
    'You’ll review the price as the client.',
    job.pending?(approvalLink?'The client chooses which rooms to approve.':'Restart to create a new quote.'):job.rooms===2?'Adding the office updates the price. Approval starts the work.':'The client decides whether to include the office.',
    job.painted===job.signed?'The supervisor checks '+areas[job.signed]?.name+'.':job.signed+1<job.rooms?'Paint '+areas[job.signed+1]?.name+' next.':'Accounts can prepare the invoice.',
    'You’ll record what the client pays.',
    'After payment, the client checks the finished rooms.',
    job.accepted?'Close the job to download the report.':job.defect?'The client checks the correction.':'Client acceptance unlocks closure.'
  ][job.step];
  $('rail').innerHTML=stages.map((s,i)=>'<li '+(!job.closed && job.step===i?'aria-current="step"':'')+' class="'+(i<job.step||job.closed?'done':'')+'"><b>'+(i<job.step||job.closed?'✓':i+1)+'</b>'+s+'</li>').join('');
  const status=progress(job);
  const summary='<section id="progress" aria-label="Job progress"><strong>'+status.heading+'</strong><span>'+status.billing+'</span>'+
    (job.approved?'<div>'+[status.work,status.checks].map((text,i)=>
      '<div>'+text+'<progress aria-label="'+text+'" max="'+job.rooms+'" value="'+(i?job.signed:job.painted)+'"></progress></div>').join('')+'</div>':'')+'</section>';
  $('task').innerHTML='<p class="label">'+(job.closed?'Complete':'Step '+(job.step+1)+' of 6')+(job.closed?'':' &nbsp; / &nbsp; You’re the '+role.toLowerCase().replace('accounts','accounts lead'))+'</p><h2 tabindex="-1" id="question" aria-describedby="help progress">'+title+'</h2><p id="help">'+help+'</p>'+summary+'<div class="rows">'+rows+'</div><div role="alert" id="notice"></div><div class="actions">'+actions+'</div>'+(job.closed?'':'<p class="next"><strong>Up next</strong> '+next+'</p>');
  if($('reviewLink')&&approvalLink){
   $('reviewLink').href=approvalLink;
   drawQR(approvalLink,undefined,'approvalQR').catch(()=>{});
  }
  $('plan').innerHTML=plan(job);
  $('record').innerHTML='<h3>Job history</h3><ol>'+['Brief received · Rowan House',...job.history].map(t=>'<li>'+t+'</li>').join('')+'</ol>';
  if(focus){
    $('question').focus({preventScroll:true});
    if(innerWidth<=760 || $('rail').getBoundingClientRect().top<0)$('rail').scrollIntoView();
  }
}
$('task').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-report')){saveReport(job);return}
  const action=b.dataset.review||b.dataset.action;
  if(e.detail>1)return;
  if(requesting)return;
  if(action==='copyApproval'){
    try{await navigator.clipboard.writeText(approvalLink);b.textContent='Link copied'}
    catch{$('notice').textContent='Use the approval link above or scan the code.'}
    return;
  }
  if(action==='invite'){
    const before=job;
    requesting=true;
    $('task').querySelectorAll('button').forEach(el=>el.disabled=true);
    b.textContent='Preparing decision link…';
    try{
      const url=await invite();
      if(before!==job)return;
      approvalLink=url;
      job=act(job,'request');
      draw(true);
      followDecision(decision=>{
        job=act(job,decision);
        draw(true);
      },delayed=>{
        if($('waiting'))$('waiting').textContent=delayed?'Connection delayed. Retrying…':'Checking for a decision every 2 seconds.';
      });
    }catch{
      if(before!==job)return;
      $('notice').textContent='Could not confirm the request. Check your connection and retry, or start again.';
      b.disabled=false;
      b.textContent='Retry approval request';
    }finally{requesting=false}
    return;
  }
  if(action==='restart'){restart();}
  else{
    try{job=act(job,action);record(action)}
    catch(error){$('notice').textContent=error.message;$('notice').scrollIntoView({block:'nearest'});return}
  }
  draw(true);
  if(job.step===5&&job.decision&&!job.accepted&&!job.defect&&approvalLink){
    followDecision(response=>{
      job=act(job,response);
      draw(true);
    },delayed=>{
      if($('waiting'))$('waiting').textContent=delayed?'Connection delayed. Retrying…':'Checking for the client’s decision…';
    },true);
  }
});
const modal=document.querySelector('dialog');
$('reset').onclick=()=>{modal.returnValue='';modal.showModal()};
modal.onclose=()=>{if(modal.returnValue==='reset'){restart();draw(true)}};
draw();
