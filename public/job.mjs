// All amounts are fictional, in integer pence. No tax or payment processing.
export const areas = [
  {name:'Reception', metres:36},
  {name:'Studio', metres:24},
  {name:'Office', metres:15}
];
export const rate = 1800;
export const stages = ['Survey','Quote','Work','Invoice','Payment','Close'];
export const initial = () => ({step:0, rooms:2, version:1, approved:null,
  painted:0, signed:0, invoice:0, paid:0, closed:false, history:[]});
export const cost = n => areas.slice(0,n).reduce((sum,r)=>sum+r.metres*rate,0);
export const gbp = p => '£'+(p/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2}).replace(/\.00$/,'');
export const issues=['Missed patch','Uneven finish','Paint on trim'];
export const isFeedback=a=>a==='acceptWork'||/^issue[0-2][0-2]$/.test(a);
export function act(s,action){
  const room = areas[s.signed];
  const balance = s.invoice-s.paid;
  const next = (changes,entry) => ({...s,...changes,history:[...s.history,entry]});
  const blocked = reason => {throw new Error(reason)};
  if(s.closed) blocked('This job is closed. Start again to try another route.');
  if(s.pending && !['acceptOffice','keepOriginal'].includes(action))
    blocked('Wait for the client to choose a quote on their device.');
  if(isFeedback(action)){
    if(s.step!==5||s.accepted||s.defect)blocked('This job is not waiting for a client decision.');
    if(action==='acceptWork')return next({accepted:true},'Client accepted all '+s.rooms+' rooms');
    const index=Number(action[5]),reason=issues[Number(action[6])];
    if(index>=s.rooms)blocked('Room outside approved scope.');
    if((s.round||0)>=40)blocked('Practice limit reached. Start another job.');
    const defect=areas[index].name+' · '+reason;
    return next({defect,flagged:index,round:(s.round||0)+1},'Client requested a correction · '+defect);
  }
  switch(action){
    case 'correct':
      if(!s.defect||s.step!==5)break;
      return next({defect:null,corrected:s.defect},'Decorator corrected '+s.defect+' · returned for review');
    case 'request':
      if(s.step!==1 || s.version!==2) break;
      return next({pending:true},'Office proposed · waiting for the client');
    case 'acceptOffice': case 'keepOriginal':{
      if(!s.pending) break;
      const extra=action==='acceptOffice';
      const rooms=extra?3:2,version=extra?2:1;
      return next({step:2,rooms,version,approved:version,pending:false,decision:action},
        (extra?'Office approved':'Office declined')+' · client approved '+rooms+' rooms for '+gbp(cost(rooms)));
    }
    case 'survey':
      if(s.step===0) return next({step:1},'Survey recorded · Reception and Studio');
      break;
    case 'add':
      if(s.step===1 && s.rooms===2)
        return next({rooms:3,version:2},'Office proposed · quote 2 prepared');
      break;
    case 'approve1': case 'approve2':
      if(s.step!==1) break;
      if(action!=='approve'+s.version) blocked('Quote 1 leaves out the office. Review the extra £270 and approve quote 2 to include all three rooms.');
      return next({approved:s.version,step:2},'Quote '+s.version+' approved · '+gbp(cost(s.rooms)));
    case 'paint':
      if(s.step!==2 || s.approved!==s.version || s.painted!==s.signed || s.painted>=s.rooms) break;
      return next({painted:s.painted+1},room.name+' painted · awaiting inspection');
    case 'sign':
      if(s.step===2 && s.painted!==s.signed+1) blocked('Finish painting before sign-off.');
      if(s.step!==2 || s.approved!==s.version || s.signed>=s.rooms) break;
      return next({signed:s.signed+1,step:s.signed+1===s.rooms?3:2},room.name+' signed off');
    case 'invoice':
      if(s.step===2 && s.painted===s.signed) blocked(room.name+' still needs painting and sign-off before invoicing.');
      if(s.step===2) blocked(room.name+' still needs sign-off. Finish the room checks before invoicing.');
      if(s.step!==3 || s.painted!==s.rooms || s.signed!==s.rooms || s.approved!==s.version) break;
      return next({invoice:cost(s.rooms),step:4},'Invoice issued · '+gbp(cost(s.rooms)));
    case 'half': case 'pay':{
      if(s.step!==4 || balance<=0 || (action==='half' && s.paid)) break;
      const amount=action==='half'?balance/2:balance;
      return next({paid:s.paid+amount,step:amount===balance?5:4},'Receipt recorded · '+gbp(amount));
    }
    case 'close':
      if(s.invoice && balance>0) blocked(gbp(balance)+' is still due. Record the outstanding amount before closing.');
      if(s.step!==5 || !s.invoice || balance!==0) break;
      if(!s.accepted)blocked('Client acceptance is required before closing.');
      return next({closed:true},'Job closed · balance £0');
  }
  blocked('That action is unavailable at this stage. Follow the current step.');
}

export function roomStatus(job,i){
  if(i>=job.rooms) return 'Outside quote';
  if(job.defect&&job.flagged===i)return 'Correction needed';
  if(i<job.signed) return 'Signed off';
  if(i<job.painted) return 'Awaiting sign-off';
  return 'Not started';
}

export function progress(job){
  const {rooms,painted,signed,paid,invoice,closed}=job;
  const heading = closed?'Job closed':invoice?
    (paid===invoice?'Paid in full':paid?'Part paid':'Awaiting payment'):
    ['Work not started','Awaiting approval','Work on site','Ready to invoice'][job.step];
  return {
    heading,
    work: painted+' of '+rooms+' painted',
    checks: signed+' of '+rooms+' signed off',
    billing: invoice?gbp(paid)+' of '+gbp(invoice)+' received':'Invoice not issued'
  };
}
