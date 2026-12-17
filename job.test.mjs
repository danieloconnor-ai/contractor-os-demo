import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,act,roomStatus,progress} from './public/job.mjs';
const run=(...actions)=>actions.reduce(act,initial());
for(const extra of [true,false]) for(const partial of [true,false]){
 test('Office '+extra+', part payment '+partial,()=>{
 const price=extra?135000:108000;
 const quote=extra?run('survey','add'):run('survey');
 if(extra)assert.throws(()=>act(quote,'approve1'),/leaves out/);
 let state=act(quote,extra?'approve2':'approve1');
 for(let i=0;i<state.rooms;i++){
 assert.throws(()=>act(state,'invoice'),/sign-off/);
 assert.throws(()=>act(state,'sign'),/painting/);
 state=act(state,'paint');
 assert.equal(roomStatus(state,i),'Awaiting sign-off');
 assert.throws(()=>act(state,'paint'));
 assert.throws(()=>act(state,'invoice'),/sign-off/);
 state=act(state,'sign');
 assert.equal(roomStatus(state,i),'Signed off');
 }
 state=act(state,'invoice');
 assert.equal(state.invoice,price);
 assert.throws(()=>act(state,'invoice'));
 if(partial){
 state=act(state,'half');
 assert.equal(state.paid,price/2);
 assert.throws(()=>act(state,'half'));
 }
 assert.throws(()=>act(state,'close'),/still due/);
 state=act(state,'pay');
 assert.equal(state.paid,price);
 assert.throws(()=>act(state,'pay'));
 assert.throws(()=>act(state,'close'),/acceptance/);
 state=act(state,'acceptWork');
 assert.equal(act(state,'close').closed,true);
 assert.throws(()=>act(act(state,'close'),'close'));
 assert.equal(quote.approved,null);
 });
}
test('Cannot skip survey',()=>{for(const a of ['approve1','sign','invoice','half','pay','close','unknown'])assert.throws(()=>run(a))});

test('Progress follows actual work and payments',()=>{
 let state=run('survey','approve1');
 assert.equal(roomStatus(state,2),'Outside quote');
 state=act(state,'paint');
 assert.equal(progress(state).work,'1 of 2 painted');
 assert.equal(progress(state).checks,'0 of 2 signed off');
 state=['sign','paint','sign','invoice','half'].reduce(act,state);
 assert.equal(progress(state).billing,'£540 of £1,080 received');
 assert.equal(progress(act(state,'pay')).heading,'Paid in full');
 assert.equal(progress(act(act(act(state,'pay'),'acceptWork'),'close')).heading,'Job closed');
 assert.equal(progress(initial()).heading,'Work not started');
});

import {validate} from './worker.mjs';
test('Only valid fictional action sequences may be shared',()=>{
 assert.equal(validate(['survey','add','approve2','paint']).painted,1);
 for(const invalid of [null,{},['paint'],['survey','add','approve1'],['survey','approve1','sign'],['custom text'],Array(17).fill('sign')]){
  assert.throws(()=>validate(invalid));
 }
});

import worker from './worker.mjs';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
test('Client key cannot publish or stop a session, updates cannot rewind, expiry clears access',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync('schema.sql','utf8'));
 const env={START_LIMIT:{limit:()=>({success:true})},DB:{prepare(sql){
  const statement=db.prepare(sql);
  return {bind:(...args)=>({first:()=>statement.get(...args),run:()=>({meta:statement.run(...args)})})};
 }}};
 async function call(route,key='',events=[]){
  const body=JSON.stringify(events);
  return worker.fetch(new Request('https://example.org/'+route,{method:'POST',body,
   headers:{origin:'https://danieloconnor-ai.github.io',authorization:key,'content-length':String(body.length)}}),env);
 }
 try{
  const {reader,writer}=await (await call('start')).json();
  assert.notEqual(reader,writer);
  assert.equal((await call('sync',reader,['survey'])).status,410);
  await call('end',reader);
  assert.equal((await call('sync',writer,['survey'])).status,200);
  assert.equal((await call('sync',writer,[])).status,409);
  assert.deepEqual((await (await call('view',reader)).json()).events,['survey']);
  for(const decision of ['acceptOffice','keepOriginal']){
   const {reader:r,writer:w}=await (await call('start','',['survey','add'])).json();
   assert.equal((await call('invite',r)).status,409);
   const {approver}=await (await call('invite',w)).json();
   assert.ok(approver);
   assert.equal((await call('review',r)).status,410);
   const pending=['survey','add','request'];
   assert.deepEqual((await (await call('view',r)).json()).events,pending);
   for(const role of [r,w])assert.equal((await call(decision,role)).status,409);
   assert.equal((await call('sync',w,[...pending,decision,'paint'])).status,409);
   assert.equal((await call('sync',w,['survey','add','approve2'])).status,409);
   assert.equal((await call('sync',w,[...pending,'paint'])).status,400);
   assert.equal((await call(decision,approver)).status,200);
   assert.equal((await call('acceptOffice',approver)).status,409);
   assert.equal((await call('keepOriginal',approver)).status,409);
   const result=await (await call('review',approver)).json();
   const rooms=decision==='acceptOffice'?3:2;
   const events=[...result.events,...Array(rooms).fill(['paint','sign']).flat(),'invoice'];
   assert.equal(validate(events).invoice,rooms===3?135000:108000);
   assert.equal((await call('sync',w,events)).status,200);
   events.push('pay');
   assert.equal((await call('sync',w,events)).status,200);
   const send=(key,action,revision=events.length)=>call('handover',key,{action,revision});
   assert.equal((await send(r,'acceptWork')).status,410);
   assert.equal((await send(w,'acceptWork')).status,410);
   assert.equal((await call('sync',w,[...events,'acceptWork','close'])).status,409);
   if(rooms===2)assert.equal((await send(approver,'issue20')).status,409);
   assert.equal((await send(approver,'issue10')).status,200);
   assert.equal((await send(approver,'acceptWork')).status,409);
   events.push('issue10','correct');
   assert.equal((await call('sync',w,events)).status,200);
   assert.equal((await send(approver,'acceptWork',events.length-2)).status,409);
   assert.equal((await send(approver,'acceptWork')).status,200);
   assert.equal((await call('sync',w,[...events,'acceptWork','close'])).status,200);
   await call('end',w);
   assert.equal((await call('review',approver)).status,410);
  }
  db.exec('UPDATE sessions SET expires=0');
  assert.equal((await call('view',reader)).status,410);
  await worker.scheduled(null,env);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,0);
 }finally{db.close()}
});

import {plan,update} from './public/overview.mjs';
test('Client sees the change and the next responsible role',()=>{
 const revised=run('survey','add');
 assert.equal(update(revised)[0],'Office added · +£270');
 const work=['approve2','paint','sign','paint'].reduce(act,revised);
 assert.deepEqual(update(work),['Studio painted','The site supervisor will inspect the studio next.']);
 assert.match(displayText(plan(work)),/Reception.*Signed off.*Studio.*Awaiting sign-off.*Office.*Not started/);
 assert.match(update(act(work,'sign'))[1],/decorator.*office/);
 const half=['sign','paint','sign','invoice','half'].reduce(act,work);
 assert.match(update(half)[1],/£675/);
 assert.equal(update(act(half,'pay'))[0],'Final inspection');
});

test('Pending office proposal blocks solo approval, work and invoicing',()=>{
 const pending=run('survey','add','request');
 for(const action of ['approve1','approve2','paint','sign','invoice','request']){
  assert.throws(()=>act(pending,action),/Wait for the client/);
 }
 assert.throws(()=>run('survey','request'));
 assert.throws(()=>run('survey','add','acceptOffice'));
 assert.equal(roomStatus(act(pending,'keepOriginal'),2),'Outside quote');
 assert.equal(roomStatus(act(pending,'acceptOffice'),2),'Not started');
});

import {report,photos} from './public/handover.mjs';
test('Completion report requires acceptance after the last correction',()=>{
 const paid=run('survey','approve1','paint','sign','paint','sign','invoice','pay');
 assert.throws(()=>report(paid));
 assert.doesNotMatch(displayText(photos(paid)),/Office/);
 const flagged=act(paid,'issue01');
 assert.throws(()=>act(flagged,'acceptWork'));
 assert.equal(update(flagged)[0],'Correction requested');
 const fixed=act(flagged,'correct');
 assert.equal(update(fixed)[0],'Check the correction');
 assert.throws(()=>act(fixed,'close'));
 const closed=act(act(fixed,'acceptWork'),'close');
 assert.match(report(closed),/Reception · Uneven finish/);
 assert.match(report(closed),/£1,080/);
});

import {h,renderInto,historyList} from './public/ui.mjs';
function displayText(content){
 const parent={ownerDocument:{
  createTextNode:text=>({text}),
  createElement:tag=>({tag,setAttribute(){},append(...nodes){this.text=nodes.map(n=>n.text).join(' ')}})
 },replaceChildren(...nodes){this.text=nodes.map(n=>n.text).join(' ')}};
 renderInto(parent,content);
 return parent.text;
}
test('Rendering treats markup as text and rejects arbitrary tags, attributes and objects',()=>{
 const entry='Room <b>example</b> & "quoted"';
 assert.equal(displayText(historyList([entry])),'Job history '+entry);
 assert.throws(()=>h('script'));
 assert.throws(()=>h('div',{onclick:'example'}));
 assert.throws(()=>displayText({tag:'div',attrs:{},children:[]}));
});

import {review} from './public/margin.mjs';
test('Deposit, variation, partial settlement and cost overrun',()=>{
  const r=review(3,4,120,true,2);
  assert.equal(r.final,113250);
  assert.equal(r.due,56625);
  assert.equal(r.profit,30000);
  assert.equal(review(3,4,120,true,3).due,0);
  assert.equal(review(2,0,60,false,0).profit,33000);
  assert.ok(review(2,16,120,false,3).profit<0);
  assert.throws(()=>review(2,-1,60,false,1),RangeError);
});
