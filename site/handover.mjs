import {areas,issues,gbp} from './job.mjs';

const finishes=['forest green','sage green','slate blue'];
export function photos(job,canReview=false){
 const rooms=areas.slice(0,job.rooms).map(({name},i)=>{
  const controls=canReview?'<details><summary>Report a problem in '+name+'</summary>'+
   issues.map((reason,j)=>'<button data-review="issue'+i+j+'">'+reason+'</button>').join('')+'</details>':'';
  const note=job.flagged===i?'<p class="repair">'+(job.defect?'Needs attention':'Reported fixed')+' · '+(job.defect||job.corrected)+'</p>':'';
  return '<section class="pair"><h3>'+name+'</h3><div class="pictures">'+
    ['Before','After'].map((label,k)=>'<figure><div class="shot r'+i+' c'+k+'" role="img" aria-label="'+name+(k?' painted '+finishes[i]:' with worn walls')+'"></div><figcaption>'+label+'</figcaption></figure>').join('')+
    '</div>'+note+controls+'</section>';
 }).join('');
 return '<div class="gallery"><p>AI-generated examples for this fictional job. Corrections are recorded in the history. The images stay the same.</p>'+rooms+
 (canReview?'<button class="go" data-review="acceptWork">Accept all '+job.rooms+' rooms</button><p role="status" id="reviewStatus"></p>':'')+'</div>';
}

export const download='<button data-report>Download completion report</button>';
export function report(job){
 if(!job.closed||!job.accepted||job.defect||job.paid!==job.invoice)throw Error('Job still open');
 return ['CONTRACTOR OS  /  ROWAN HOUSE','Completion report · Fictional walkthrough',
 'Generated '+new Date().toISOString(),'',
 'Quote '+job.version+' · '+gbp(job.invoice),'Paid '+gbp(job.paid)+' · Balance £0',
 'Client accepted all rooms · Job closed',job.decision?'Two-device demo':'Solo simulation','',
 ...areas.slice(0,job.rooms).map(a=>a.name+' · '+a.metres+' m² · inspected and accepted'),
 '', 'Job history', ...job.history.map((entry,i)=>(i+1)+'. '+entry),
 '', 'Simulated activity only. No actual work, charges or signatures.'].join('\n');
}
export function saveReport(job){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([report(job)],{type:'text/plain;charset=utf-8'}));
 a.download='Rowan-House-completion.txt';
 document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
