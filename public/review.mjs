import {review} from './margin.mjs';
import {gbp} from './job.mjs';
const el=id=>document.getElementById(id);
const rooms=location.search==='?rooms=2'?2:3;
const pct=n=>(100*n).toFixed(1)+'%';
let receipts=0;
function draw(){
  const hours=Number(el('hours').value);
  const overhead=el('overhead').checked?120:60;
  const extra=el('extra').checked;
  const r=review(rooms,hours,overhead,extra,receipts);
  for(const key of ['quote','deposit','final','paid','due','materials','actualLabour','estimate','profit','revenue'])
    el(key).textContent=gbp(r[key]);
  el('scope').textContent=rooms===3?'Reception, Studio and Office':'Reception and Studio';
  el('time').textContent=hours+' h';
  el('planned').textContent=pct(r.planned);
  el('actual').textContent=pct(r.margin);
  const points=Math.round((r.margin-r.planned)*1000)/10;
  el('variance').textContent=points===0?'Margin matches plan.':
    'Margin is '+Math.abs(points).toFixed(1)+' percentage points '+(points>0?'above':'below')+' plan.';
  el('extra').disabled=receipts>=2;
  el('scopeHelp').textContent=receipts>=2?'Final invoice locked. Replay payments to change the scope.':'Change the scope before paying the final invoice.';
  el('collect').textContent=['Record deposit','Pay half the final invoice','Settle remaining balance','Replay payments'][receipts];
  const delta=r.profit-r.estimate;
  el('note').textContent=(r.due?'Payment outstanding. ':'Paid in full. ')+
    (delta===0?'Profit matches the estimate.': 'Profit is '+gbp(Math.abs(delta))+(delta>0?' above':' below')+' estimate.')+
    ' Extra labour costs '+gbp(hours*3000)+'. Overhead adds '+gbp((overhead-60)*100)+
    ' to the allowance.'+(extra?' The door adds £60 after labour.':'');
}
el('collect').onclick=()=>{receipts=(receipts+1)%4;draw()};
document.addEventListener('input',draw);
draw();
