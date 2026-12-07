import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('service worker pre-caches every module in src/', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const modules = readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.js'));
  for (const m of modules) assert.ok(sw.includes(`'src/${m}'`), `src/${m} missing in sw.js CORE`);
});

test('footer version matches the cache version', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const game = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
  const cache = sw.match(/const CACHE = 'filword-v(\d+)'/)[1];
  const version = game.match(/export const VERSION = (\d+);/)[1];
  assert.equal(version, cache, 'bump VERSION in src/game.js together with CACHE in sw.js');
});

test('offline size counts cached file bodies on a resumed install and survives status queries', async () => {
  const {runInNewContext}=await import('node:vm');
  const source=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  const handlers={},stored=new Map(),scope='https://offline.test/game/';
  const key=value=>new URL(value,scope).href;
  const sizes=new Map();let fetches=0,skipped=0;
  const cache={
    async match(name){return stored.get(key(name))?.clone()},
    async put(name,response){stored.set(key(name),response.clone())}
  };
  const fixture=source+`\nself.fixtureFiles=FILES;`;
  const self={registration:{scope},clients:{async matchAll(){return []}},addEventListener(name,fn){handlers[name]=fn},async skipWaiting(){skipped++}};
  runInNewContext(fixture,{self,caches:{async open(){return cache}},URL,Response,AbortController,setTimeout,clearTimeout,fetch:async name=>{
    fetches++;return new Response(new Uint8Array(sizes.get(key(name))));
  }});
  for(const [index,name]of self.fixtureFiles.entries()){
    sizes.set(key(name),index%19+1);
    if(index%2===0)await cache.put(name,new Response(new Uint8Array(index%19+1)));
  }
  let installing;handlers.install({waitUntil(p){installing=p}});await installing;
  const ready=await(await cache.match('__offline_ready__')).json();
  assert.equal(ready.phase,'ready');assert.equal(skipped,1);
  assert.equal(ready.bytes,[...sizes.values()].reduce((a,b)=>a+b,0));
  assert.equal(fetches,Math.floor(self.fixtureFiles.length/2));
  let inspecting,answer;handlers.message({data:{type:'offline-status'},ports:[{postMessage(value){answer=value}}],waitUntil(p){inspecting=p}});await inspecting;
  assert.equal(answer.bytes,ready.bytes);assert.equal(answer.phase,'ready');
});
