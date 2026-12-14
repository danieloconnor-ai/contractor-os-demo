import {initial,act,isFeedback} from './public/job.mjs';

const origin='https://danieloconnor-ai.github.io';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type',
 'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply=(body={},status=200)=>Response.json(body,{status,headers});
const hash=async key=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),b=>b.toString(16).padStart(2,'0')).join('');

export function validate(events){
 if(!Array.isArray(events)||events.length>110||events.some(e=>typeof e!=='string'))throw Error('Invalid actions');
 return events.reduce(act,initial());
}

const pending=['survey','add','request'];
const waiting=JSON.stringify(pending);
const decisions=['acceptOffice','keepOriginal'];
const proposed=JSON.stringify(pending.slice(0,2));

export default {
 async scheduled(_,env){await env.DB.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()).run()},
 async fetch(req,env){
  const path=new URL(req.url).pathname;
  if(req.headers.get('Origin')!==origin)return reply({},403);
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST')return reply({},405);
  if(path==='/start'||path==='/sync'){
   if(path==='/start'&&!(await env.START_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'demo'})).success)return reply({},429);
   if(Number(req.headers.get('Content-Length')??Infinity)>4096)return reply({},413);
   let events;
   try{events=await req.json();validate(events)}catch{return reply({},400)}
   const data=JSON.stringify(events);
   if(path==='/start'){
    if(events.includes('request'))return reply({},409);
    const reader=crypto.randomUUID(),writer=crypto.randomUUID(),expires=Date.now()+1800000;
    await env.DB.prepare('INSERT INTO sessions(reader,writer,events,expires) VALUES(?,?,?,?)')
     .bind(await hash(reader),await hash(writer),data,expires).run();
    return reply({reader,writer,expires});
   }
   const key=await hash(req.headers.get('Authorization')||'');
   const current=await env.DB.prepare('SELECT events FROM sessions WHERE writer=? AND expires>?').bind(key,Date.now()).first();
   if(!current)return reply({},410);
   const additions=events.slice(JSON.parse(current.events).length);
   if(additions.some(e=>e==='request'||decisions.includes(e)||(events.includes('request')&&isFeedback(e))))return reply({},409);
   if(JSON.parse(current.events).some((e,i)=>events[i]!==e))return reply({},409);
   const result=await env.DB.prepare('UPDATE sessions SET events=? WHERE writer=? AND events=? AND expires>?')
    .bind(data,key,current.events,Date.now()).run();
   return reply({},result.meta.changes?200:409);
  }
  const key=await hash(req.headers.get('Authorization')||'');
  if(path==='/invite'){
   const approver=await hash('office:'+req.headers.get('Authorization'));
   const result=await env.DB.prepare('UPDATE sessions SET approver=?, events=? WHERE writer=? AND expires>? AND events IN (?,?)')
    .bind(await hash(approver),waiting,key,Date.now(),proposed,waiting).run();
   return result.meta.changes?reply({approver}):reply({},409);
  }
  if(path==='/acceptOffice'||path==='/keepOriginal'){
   const events=[...pending,path.slice(1)];
   const result=await env.DB.prepare('UPDATE sessions SET events=? WHERE approver=? AND expires>? AND events=?')
    .bind(JSON.stringify(events),key,Date.now(),waiting).run();
   return result.meta.changes?reply({events}):reply({},409);
  }
  if(path==='/handover'){
   if(Number(req.headers.get('Content-Length')??Infinity)>128)return reply({},413);
   const input=await req.json().catch(()=>null);
   if(typeof input?.action!=='string'||!isFeedback(input.action))return reply({},400);
   const row=await env.DB.prepare('SELECT events FROM sessions WHERE approver=? AND expires>?').bind(key,Date.now()).first();
   if(!row)return reply({},410);
   const events=JSON.parse(row.events);
   if(input.revision!==events.length)return reply({},409);
   events.push(input.action);
   try{validate(events)}catch{return reply({},409)}
   const result=await env.DB.prepare('UPDATE sessions SET events=? WHERE approver=? AND expires>? AND events=?')
    .bind(JSON.stringify(events),key,Date.now(),row.events).run();
   return result.meta.changes?reply({events}):reply({},409);
  }
  if(path==='/end'){
   await env.DB.prepare('DELETE FROM sessions WHERE writer=?').bind(key).run();
   return reply();
  }
  if(path!=='/view'&&path!=='/review')return reply({},404);
  const row=await env.DB.prepare(path==='/review'?'SELECT events,expires FROM sessions WHERE approver=? AND expires>?':'SELECT events,expires FROM sessions WHERE reader=? AND expires>?').bind(key,Date.now()).first();
  return row?reply({events:JSON.parse(row.events),expires:row.expires}):reply({},410);
 }
};
