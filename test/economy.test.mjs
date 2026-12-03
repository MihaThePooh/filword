import test from 'node:test';
import assert from 'node:assert/strict';
import {projectEconomy,startEconomy,recordEconomy,flushEconomy,pendingEconomy,canonicalStats,legacyConflict} from '../src/economy.js';

const wallet=coins=>({coins,coinsEarned:coins,coinsSpent:0,wordsFound:0,bonusFound:0,defsOpened:0,maxWords:0,
  cleanBoards:0,sniperBoards:0,hintsUsed:0,totalMs:0,solved:0,shuffles:0,awardCoins:{},
  shop:{owned:[]},skins:{owned:[]}});

test('offline projection charges catalogue price and pays cascading achievements once',()=>{
  const base=wallet(1000);
  const events=[{kind:'buy',category:'cats',item:'c21',price:0},{kind:'word',completed:true,clean:true,sniper:true,wordCount:1}];
  const s=projectEconomy(base,events);
  assert.equal(s.coins,806);assert.equal(s.coinsSpent,500);
  assert.deepEqual(s.skins.owned,['c21']);assert.equal(s.awardCoins.sniper,300);
  assert.equal(base.coins,1000);
  assert.equal(projectEconomy(s,[{kind:'buy',category:'cats',item:'c21'}]).coins,806);
});

test('durable journal keeps in-flight changes, clears only receipts, and corrects rejected purchases',async()=>{
  const values=new Map();
  globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
  globalThis.window=new EventTarget();globalThis.document={querySelector:()=>null};
  Object.defineProperty(globalThis,'navigator',{value:{onLine:true},configurable:true});
  localStorage.setItem('filword-owner',JSON.stringify('00000000-0000-4000-8000-000000000103'));
  localStorage.setItem('filword-stats',JSON.stringify(wallet(1000)));
  let release,request;
  const canonical={adult:wallet(1000),kids:wallet(0)};
  globalThis.fetch=async(path,opts)=>{
    if(path==='/api/economy')return new Response(JSON.stringify({owner:'00000000-0000-4000-8000-000000000103',wallets:canonical}));
    request=JSON.parse(opts.body);
    return new Promise(resolve=>{release=result=>resolve(new Response(JSON.stringify(result)))})
  };
  await startEconomy();
  assert.ok(recordEconomy('adult','buy',{category:'cats',item:'c21'}));
  const first=pendingEconomy()[0];
  const sending=flushEconomy();
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.ok(recordEconomy('adult','buy',{category:'cats',item:'c22'}));
  const second=pendingEconomy()[1];
  const afterFirst={...wallet(500),coinsEarned:1000,coinsSpent:500,skins:{owned:['c21']}};
  release({owner:'00000000-0000-4000-8000-000000000103',outcomes:[{id:first.id,ok:true}],wallets:{adult:afterFirst,kids:wallet(0)}});
  // flush starts the remaining round with the event recorded in flight.
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(request.events[0].id,second.id);
  release({owner:'00000000-0000-4000-8000-000000000103',outcomes:[{id:second.id,ok:false,error:'insufficient_coins'}],wallets:{adult:afterFirst,kids:wallet(0)}});
  await sending;
  assert.equal(pendingEconomy().length,0);
  const s=canonicalStats({coins:999999,skins:{owned:['c21','c22','prize-gold'],equipped:['c21','c22']},shop:{owned:['rug'],active:'rug'}},'adult');
  assert.equal(s.coins,500);assert.deepEqual(s.skins.owned,['c21']);assert.deepEqual(s.skins.equipped,['c21']);
  assert.deepEqual(s.shop.owned,[]);assert.equal(s.shop.active,null);
});

test('legacy differences stay pending instead of silently erasing offline purchases',()=>{
 const wallets={adult:wallet(1000),kids:wallet(0)};
 assert.equal(legacyConflict({adult:JSON.stringify({coins:1100})},wallets),true);
 assert.equal(legacyConflict({adult:JSON.stringify({coins:500,skins:{owned:['c21']}})},wallets),true);
 assert.equal(legacyConflict({adult:JSON.stringify({coins:1000})},wallets),false);
});
