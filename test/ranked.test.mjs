import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indexDictionary} from '../src/board.js';
import {startRanked,rankedBoard,completedRanked,flushRanked,mergePendingRanked,pendingRanked} from '../src/ranked.js';

test('offline recipe, duplicate completion, reload journal and in-flight acknowledgements',async()=>{
  const values=new Map();
  const account='00000000-0000-4000-8000-000000000098';
  const stream='00000000-0000-4000-8000-000000000099';
  globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
  localStorage.setItem('filword-owner',JSON.stringify(account));
  globalThis.window=new EventTarget();
  globalThis.document={querySelector:()=>null};
  globalThis.location=new URL('https://filword.example.test/');
  Object.defineProperty(globalThis,'navigator',{value:{onLine:false},configurable:true});
  const originalSetTimeout=globalThis.setTimeout;
  globalThis.setTimeout=(fn,ms)=>{const timer=originalSetTimeout(fn,ms);timer.unref();return timer};
  let release;
  globalThis.fetch=async(path,options)=>{
    if(path.endsWith('/stream'))return new Response(JSON.stringify({id:stream,mode:'adult',seed:42,ordinal:0,used:[],cycle_solved:0,legacy:null}));
    const body=JSON.parse(options.body);
    return new Promise(resolve=>{release=()=>resolve(new Response(JSON.stringify({receipts:body.proofs.map(({stream,ordinal})=>({stream,ordinal})),fields:body.proofs.length})))})
  };
  try{
    await startRanked('adult');
    const index=indexDictionary(JSON.parse(readFileSync(new URL('../data/words.json',import.meta.url))));
    const first=rankedBoard(index);
    completedRanked(first);completedRanked(first);
    assert.equal(pendingRanked().length,1);
    const second=rankedBoard(index);
    assert.equal(second.ranked.ordinal,1);
    assert.notEqual(first.seed,second.seed);
    assert.equal(new Set(first.words.map(w=>w.word)).intersection(new Set(second.words.map(w=>w.word))).size,0);
    mergePendingRanked(pendingRanked());assert.equal(pendingRanked().length,1);
    navigator.onLine=true;
    const pending=flushRanked();
    await new Promise(resolve=>originalSetTimeout(resolve,0));
    completedRanked(second);
    release();await pending;
    assert.equal(pendingRanked().length,1);
    assert.equal(pendingRanked()[0].ordinal,1);
    const next=flushRanked();await new Promise(resolve=>originalSetTimeout(resolve,0));release();await next;
    assert.equal(pendingRanked().length,0);
  }finally{globalThis.setTimeout=originalSetTimeout}
});
