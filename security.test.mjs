import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
test('Public scripts have no string-to-HTML insertion and use local modules',()=>{
 for(const name of readdirSync('public',{recursive:true}).filter(f=>f.endsWith('.mjs'))){
  const source=readFileSync('public/'+name,'utf8');
  assert.doesNotMatch(source,/\b(?:innerHTML|outerHTML|insertAdjacentHTML|createContextualFragment|parseFromString|document\.write)\b/,name);
  for(const [,target] of source.matchAll(/(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g))assert.match(target,/^\.\/[\w./-]+\.mjs$/,name);
 }
});
test('Both pages require local scripts and restrict script sinks',()=>{
 for(const page of ['index','client']){
  const html=readFileSync('public/'+page+'.html','utf8');
  for(const directive of ["default-src 'none'","script-src 'self'","require-trusted-types-for 'script'","trusted-types 'none'","base-uri 'none'","form-action 'none'"])assert.ok(html.includes(directive),directive);
  assert.doesNotMatch(html,/unsafe-inline|unsafe-eval/);
 }
});
test('QR library matches the npm qrcode-generator 2.0.4 distribution',()=>{
 const digest=createHash('sha256').update(readFileSync('public/vendor/qrcode.mjs')).digest('hex');
 assert.equal(digest,'ea91d7118a5395289170da848b7c6758b996163bfbccf312591ab65a4911b7c0');
});

import {DatabaseSync} from 'node:sqlite';
test('Approval migration preserves existing sessions and indexes role lookups',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec("CREATE TABLE sessions(reader TEXT PRIMARY KEY,writer TEXT UNIQUE NOT NULL,events TEXT NOT NULL,expires INTEGER NOT NULL); CREATE INDEX expiry ON sessions(expires); INSERT INTO sessions VALUES('r','w','[]',1)");
  db.exec(readFileSync('migration-approval.sql','utf8'));
  assert.deepEqual({...db.prepare('SELECT * FROM sessions').get()},{reader:'r',writer:'w',events:'[]',expires:1,approver:null});
  for(const key of ['reader','writer','approver','expires']){
   const plan=db.prepare('EXPLAIN QUERY PLAN SELECT events FROM sessions WHERE '+key+'=?').get('fixture');
   assert.match(plan.detail,/USING INDEX/);
  }
 }finally{db.close()}
});
test('Release assets stay local and only the reviewed Worker is connected',()=>{
 const config=readFileSync('wrangler.toml','utf8');
 assert.match(config,/^main = "worker.mjs"$/m);
 assert.match(config,/^database_name = "contractor-progress-demo"$/m);
 assert.match(config,/^preview_urls = false$/m);
 const css=readFileSync('public/style.css','utf8');
 assert.doesNotMatch(css,/@import/i);
 assert.deepEqual(css.match(/url\([^)]*\)/gi),['url(rooms.jpg)']);
 assert.equal(readFileSync('public/rooms.jpg').subarray(0,3).toString('hex'),'ffd8ff');
 assert.match(readFileSync('public/vendor/LICENSE.txt','utf8'),/MIT License/);
 for(const name of ['index','client']){
  const page=readFileSync('public/'+name+'.html','utf8');
  assert.deepEqual([...page.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m=>m[1]),[name==='index'?'app.mjs':'client.mjs']);
  assert.equal(page.match(/connect-src ([^;]+)/)?.[1],'https://contractor-progress.danieloconnor1778.workers.dev');
 }
});
