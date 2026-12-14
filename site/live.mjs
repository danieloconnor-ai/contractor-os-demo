const host='https://contractor-progress.danieloconnor1778.workers.dev';
export async function request(route,key,events){
 const response=await fetch(host+'/'+route,{
  method:'POST',headers:key?{Authorization:key}:{},
  body:events?JSON.stringify(events):undefined,
  signal:AbortSignal.timeout(9000),referrerPolicy:'no-referrer'
 });
 if(!response.ok)throw Error(String(response.status));
 return response.json();
}
