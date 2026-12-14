import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,act,roomStatus,progress} from './site/job.mjs';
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
 assert.equal(progress(act(act(state,'pay'),'close')).heading,'Job closed');
 assert.equal(progress(initial()).heading,'Work not started');
});
