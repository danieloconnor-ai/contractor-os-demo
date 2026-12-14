import {areas,roomStatus,gbp,cost} from './job.mjs';

export function plan(job){
 const rooms=areas.map((room,i)=>{
  const state=job.defect&&job.flagged===i?'waiting':i>=job.rooms?'out':i<job.signed?'signed':i<job.painted?'waiting':'';
  const label=job.approved||i>=job.rooms?roomStatus(job,i):room.metres+' m²';
  return '<div class="'+state+'">'+room.name+'<small>'+label+'</small></div>';
 });
 return '<div class="label">Room plan &nbsp; / &nbsp; '+(job.approved?'Job progress':'Wall areas')+'</div><div class="rooms">'+rooms.join('')+'</div>';
}

export function update(job){
 const {closed,step,painted,signed,rooms,paid,invoice}=job;
 const room=areas[signed]?.name;
 if(job.pending)return ['Office proposed · +£270','Waiting for the client to choose a quote using the separate approval link.'];
 if(job.decision && !painted)return [job.rooms===3?'Office approved':'Office declined','The contractor can start work on '+rooms+' rooms for '+gbp(cost(rooms))+'.'];
 if(closed)return ['Job closed','Every room passed inspection and the balance is clear.'];
 switch(step){
  case 0:return ['Survey complete','The surveyor is preparing a quote for Reception and the Studio.'];
  case 1:return [rooms===3?'Office added · +'+gbp(cost(3)-cost(2)):'Quote ready','The client reviews the '+(rooms===3?'revised ':'')+'price in the walkthrough.'];
  case 2:
   if(painted>signed)return [room+' painted','The site supervisor will inspect the '+room.toLowerCase()+' next.'];
   return [signed?areas[signed-1].name+' signed off':'Quote approved','The decorator will paint the '+room.toLowerCase()+' next.'];
  case 3:return ['All rooms signed off','Accounts can issue the invoice for '+gbp(cost(rooms))+'.'];
  case 4:return [paid?gbp(paid)+' received':'Invoice issued','Accounts is waiting for '+gbp(invoice-paid)+(paid?' to settle the balance.':' in payment.')];
  case 5:
   if(job.accepted)return ['Work accepted','The manager can now close the job.'];
   if(job.defect)return ['Correction requested',job.defect+'. The decorator will return it for review.'];
   if(job.corrected)return ['Check the correction',job.corrected+'. The decorator marked this fixed.'];
   return ['Final inspection','The client can now check each room and accept the work or request a correction.'];
 }
}
