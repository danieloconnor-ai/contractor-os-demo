import {initial,act} from './site/job.mjs';

const origin='https://danieloconnor-ai.github.io';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type',
 'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply=(body={},status=200)=>Response.json(body,{status,headers});
const hash=async key=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),b=>b.toString(16).padStart(2,'0')).join('');

export function validate(events){
 if(!Array.isArray(events)||events.length>16||events.some(e=>typeof e!=='string'))throw Error('Invalid actions');
 return events.reduce(act,initial());
}

export default {
 async scheduled(_,env){await env.DB.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()).run()},
 async fetch(req,env){
  const path=new URL(req.url).pathname;
  if(req.headers.get('Origin')!==origin)return reply({},403);
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST')return reply({},405);
  if(path==='/start'||path==='/sync'){
   if(path==='/start'&&!(await env.START_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'demo'})).success)return reply({},429);
   if(Number(req.headers.get('Content-Length')??Infinity)>512)return reply({},413);
   let events;
   try{events=await req.json();validate(events)}catch{return reply({},400)}
   const data=JSON.stringify(events);
   if(path==='/start'){
    const reader=crypto.randomUUID(),writer=crypto.randomUUID(),expires=Date.now()+1800000;
    await env.DB.prepare('INSERT INTO sessions(reader,writer,events,expires) VALUES(?,?,?,?)')
     .bind(await hash(reader),await hash(writer),data,expires).run();
    return reply({reader,writer,expires});
   }
   const key=await hash(req.headers.get('Authorization')||'');
   const current=await env.DB.prepare('SELECT events FROM sessions WHERE writer=? AND expires>?').bind(key,Date.now()).first();
   if(!current)return reply({},410);
   if(JSON.parse(current.events).some((e,i)=>events[i]!==e))return reply({},409);
   const result=await env.DB.prepare('UPDATE sessions SET events=? WHERE writer=? AND events=? AND expires>?')
    .bind(data,key,current.events,Date.now()).run();
   return reply({},result.meta.changes?200:409);
  }
  const key=await hash(req.headers.get('Authorization')||'');
  if(path==='/end'){
   await env.DB.prepare('DELETE FROM sessions WHERE writer=?').bind(key).run();
   return reply();
  }
  if(path!=='/view')return reply({},404);
  const row=await env.DB.prepare('SELECT events,expires FROM sessions WHERE reader=? AND expires>?').bind(key,Date.now()).first();
  return row?reply({events:JSON.parse(row.events),expires:row.expires}):reply({},410);
 }
};
