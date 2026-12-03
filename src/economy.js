// A durable account-bound journal. Only server receipts settle real balances.
import {accountApi} from './cloud.js';
import {evaluate} from './achievements.js';
import {BACKGROUNDS,shopOf} from './shop.js';
import {CELL_SKINS,skinsOf} from './skins.js';

const PREFIX='filword-economy-v1:';
const statsKey=mode=>mode==='kids'?'filword-kids-stats':'filword-stats';
const owner=()=>{try{return JSON.parse(localStorage.getItem('filword-owner'))}catch{return null}};
const prices={backgrounds:new Map(BACKGROUNDS.map(x=>[x.id,x.price])),cats:new Map(CELL_SKINS.map(x=>[x.id,x.price]))};
let busy=null,starting=null;
function read(){try{return JSON.parse(localStorage.getItem(PREFIX+owner()))||{queue:[]}}catch{return {queue:[]}}}
function write(data){localStorage.setItem(PREFIX+owner(),JSON.stringify(data))}
export const economyReady=()=>Boolean(owner()&&read().wallets&&!read().migrationPending);
export const pendingEconomy=()=>read().queue||[];
export function mergeEconomy(events){
  if(!owner()||!Array.isArray(events))return;
  const data=read(),known=new Set(data.queue.map(e=>e.id));
  for(const event of events)if(typeof event?.id==='string'&&!known.has(event.id)){data.queue.push(event);known.add(event.id)}
  write(data);
}

// Optimism never grants authority: a rejected transaction is removed and the
// remaining local operations are replayed over the server's canonical wallet.
export function projectEconomy(base,events){
  let s=structuredClone(base);
  for(const event of events){
    const gain=n=>{s.coins+=n;s.coinsEarned+=n};
    if(event.kind==='word'){
      s.wordsFound++;gain(1);
      if(event.completed){s.solved++;gain(5);if(event.clean)s.cleanBoards++;if(event.sniper)s.sniperBoards++}
      s.maxWords=Math.max(s.maxWords,event.wordCount||0);
    }else if(event.kind==='bonus'){s.bonusFound++;gain(3);s.maxWords=Math.max(s.maxWords,event.wordCount||0)}
    else if(event.kind==='hint'){if(s.coins<10)continue;s.coins-=10;s.coinsSpent+=10;s.hintsUsed++}
    else if(event.kind==='definition')s.defsOpened++;
    else if(event.kind==='time')s.totalMs+=event.ms;
    else if(event.kind==='shuffle'){s.solved=0;s.shuffles++}
    else if(event.kind==='buy'){
      const key=event.category==='cats'?'skins':'shop',price=prices[event.category]?.get(event.item);
      if(!price||s[key].owned.includes(event.item)||s.coins<price)continue;
      s.coins-=price;s.coinsSpent+=price;s[key].owned.push(event.item);
    }
    for(let i=0;i<3;i++){
      const result=evaluate(s);if(!result.awarded.length)break;
      const earned=result.stats.coins-s.coins;s=result.stats;s.coinsEarned+=earned;
    }
  }
  return s;
}

export function canonicalStats(stats,mode){
  const data=read();if(!data.wallets?.[mode])return stats;
  const s=projectEconomy(data.wallets[mode],data.queue.filter(e=>e.mode===mode));
  const next={...stats};
  for(const k of ['coins','coinsEarned','coinsSpent','awardCoins'])next[k]=s[k];
  for(const k of ['shop','skins']){
    next[k]={...stats?.[k],owned:[...s[k].owned]};
    if(k==='shop'&&!next[k].owned.includes(next[k].active))next[k].active=null;
    if(k==='skins'&&Array.isArray(next[k].equipped)){
      const owned=new Set([...next[k].owned,...(stats?.champions?.owned||[])]);
      next[k].equipped=next[k].equipped.filter(id=>owned.has(id));
    }
  }
  return next;
}
function refresh(journalChanged=false){
  let changed=journalChanged;
  for(const mode of ['adult','kids']){
    let prior;try{prior=JSON.parse(localStorage.getItem(statsKey(mode)))}catch{}
    if(prior){const next=JSON.stringify(canonicalStats(prior,mode));if(next!==JSON.stringify(prior)){changed=true;localStorage.setItem(statsKey(mode),next)}}
  }
  if(changed)window.dispatchEvent(new CustomEvent('filword-economy-updated',{detail:{journalChanged}}));
}
export function checkpointLegacy(){
  if(!owner())return;
  const data=read();if(data.wallets||data.legacy)return;
  data.legacy={adult:localStorage.getItem(statsKey('adult')),kids:localStorage.getItem(statsKey('kids')),
    adultState:localStorage.getItem('filword-state'),kidsState:localStorage.getItem('filword-kids-state')};
  write(data);
}
export function legacyConflict(legacy,wallets){
  for(const mode of ['adult','kids']){
    let prior;try{prior=JSON.parse(legacy?.[mode])}catch{}
    if(!prior)continue;
    if((prior.coins||0)>wallets[mode].coins)return true;
    if(shopOf(prior).owned.some(id=>!wallets[mode].shop.owned.includes(id)))return true;
    if(skinsOf(prior).owned.some(id=>!wallets[mode].skins.owned.includes(id)))return true;
  }
  return false;
}
export function acceptWallets(wallets){
  if(!wallets?.adult||!wallets?.kids)return;
  const data=read();data.wallets=wallets;write(data);refresh();
}
export async function startEconomy(){
  if(starting)return starting;
  if(!owner())return;
  const account=owner();
  starting=(async()=>{
    for(const key of ['filword-state','filword-kids-state']){try{mergeEconomy(JSON.parse(localStorage.getItem(key))?.economyEvents)}catch{/* Keep the original journal. */}}
    if(navigator.onLine===false){if(!economyReady())throw new Error('economy_unavailable');return}
    const response=await accountApi('/api/economy');
    if(!response.ok)throw new Error('economy_unavailable');
    const result=await response.json();if(owner()!==account)return;
    if(result.owner!==account)throw new Error('economy_account_changed');
    const data=read();
    checkpointLegacy();
    const current=read();
    if(!current.wallets&&legacyConflict(current.legacy,result.wallets)){
      current.migrationPending=true;current.candidate=result.wallets;write(current);
      window.dispatchEvent(new Event('filword-economy-legacy-pending'));
      throw new Error('economy_legacy_pending');
    }
    current.migrationPending=false;current.wallets=result.wallets;write(current);refresh();
  })().finally(()=>{starting=null});
  return starting;
}
export function recordEconomy(mode,kind,details={}){
  if(!economyReady())return false;
  const data=read();
  data.queue.push({id:crypto.randomUUID(),mode,kind,...details});
  try{write(data);return true}catch{return false}
}
export function recordBoardEconomy(mode,kind,board,details={}){
  if(!board?.ranked)return false;
  return recordEconomy(mode,kind,{stream:board.ranked.stream,ordinal:board.ranked.ordinal,...details});
}
export async function flushEconomy(){
  if(busy)return busy;
  if(!owner()||navigator.onLine===false)return;
  const account=owner();
  busy=(async()=>{
    if(!economyReady())await startEconomy();
    if(!economyReady())throw new Error('economy_unavailable');
    for(let round=0;round<4;round++){
      const data=read();
      if(!data.queue.length)break;
      const batch=[];
      for(const event of data.queue.slice(0,256)){
        if(JSON.stringify({events:[...batch,event]}).length>30000)break;
        batch.push(event);
      }
      if(!batch.length)throw new Error('economy_event_too_large');
      const response=await accountApi('/api/economy/events','POST',{owner:account,events:batch},20000);
      if(!response.ok)throw new Error(`economy_sync_${response.status}`);
      const result=await response.json();if(owner()!==account)return;
    if(result.owner!==account)throw new Error('economy_account_changed');
      const settled=new Set(result.outcomes.map(x=>x.id));
      const current=read();current.queue=current.queue.filter(e=>!settled.has(e.id));
      current.wallets=result.wallets;write(current);refresh(true);
      const rejected=result.outcomes.filter(x=>!x.ok);
      if(rejected.length)window.dispatchEvent(new CustomEvent('filword-economy-rejected',{detail:rejected}));
    }
    if(read().queue.length)throw new Error('economy_sync_pending');
  })().finally(()=>{busy=null});
  return busy;
}
