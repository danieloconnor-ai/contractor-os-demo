import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,act} from './site/job.mjs';
const run=(...actions)=>actions.reduce(act,initial());
for(const extra of [true,false]) for(const partial of [true,false]){
 test('Office '+extra+', part payment '+partial,()=>{
 const price=extra?135000:108000;
 const quote=extra?run('survey','add'):run('survey');
 if(extra)assert.throws(()=>act(quote,'approve1'),/leaves out/);
 let state=act(quote,extra?'approve2':'approve1');
 for(let i=0;i<state.rooms;i++){
 assert.throws(()=>act(state,'invoice'),/sign-off/);
 state=act(state,'sign');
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
