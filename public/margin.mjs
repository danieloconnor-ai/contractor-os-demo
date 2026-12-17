import {cost} from './job.mjs';

// Separate planning exercise. The client-facing ledger never receives these costs.
export function review(rooms, hours, overhead, extra, receipts) {
  if (![2,3].includes(rooms) || !Number.isInteger(hours) || hours<0 || hours>16 ||
      ![60,120].includes(overhead) || typeof extra!=='boolean' ||
      ![0,1,2,3].includes(receipts)) throw new RangeError('Invalid training scenario');
  const quote=cost(rooms);
  const deposit=quote/4;
  const revenue=quote+(extra?12000:0);
  const final=revenue-deposit;
  const paid=[0,deposit,deposit+final/2,revenue][receipts];
  const materials=rooms===3?24000:18000;
  const labour=rooms===3?63000:51000;
  const estimate=quote-materials-labour-6000;
  const actualLabour=labour+hours*3000+(extra?6000:0);
  const profit=revenue-materials-actualLabour-overhead*100;
  return {quote,deposit,revenue,final,paid,due:revenue-paid,materials,actualLabour,
          estimate,profit,margin:profit/revenue,planned:estimate/quote};
}
