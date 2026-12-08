// Account-bound offline puzzle recipes and an idempotent completion journal.
import {accountApi} from './cloud.js';
import {generateBoard,OutOfWordsError} from './board.js';
import {createRng} from './rng.js';

const PREFIX='filword-ranked-v1:';
let activeMode='adult',timer,busy;
const volatile=new Map();
const owner=()=>{try{return JSON.parse(localStorage.getItem('filword-owner'))}catch{return null}};
const key=(mode=activeMode)=>{const id=owner();return id?`${PREFIX}${id}:${mode}`:null};
function read(mode=activeMode){const k=key(mode);if(volatile.has(k))return structuredClone(volatile.get(k));try{return JSON.parse(localStorage.getItem(k))||{queue:[]}}catch{return {queue:[]}}}
function write(data,mode=activeMode){const k=key(mode);if(!k)return;try{localStorage.setItem(k,JSON.stringify(data));volatile.delete(k)}catch{volatile.set(k,structuredClone(data))}}
export const seedFor=(seed,ordinal)=>Math.floor(createRng((seed+ordinal)>>>0)()*4294967296);
export const proofKey=p=>`${p.stream}:${p.ordinal}`;
export const pendingRanked=()=>read().queue||[];
export const pendingRankedCount=()=>['adult','kids'].reduce((n,mode)=>n+(read(mode).queue?.length||0),0);

export function mergePendingRanked(proofs){
  if(!Array.isArray(proofs)||!owner())return;
  const data=read(),known=new Set(data.queue.map(proofKey));
  for(const proof of proofs){
    if(typeof proof?.stream!=='string'||!Number.isInteger(proof.ordinal)||!Array.isArray(proof.paths))continue;
    if(!known.has(proofKey(proof))){data.queue.push(proof);known.add(proofKey(proof))}
  }
  write(data);
}

export function installLegacyRecipe(mode,plan){
  write({device:plan.device,recipe:plan.recipe,queue:[]},mode);
}

export async function startRanked(mode){
  activeMode=mode;
  if(!owner())return;
  const account=owner();
  try{mergePendingRanked(JSON.parse(localStorage.getItem(mode==='kids'?'filword-kids-state':'filword-state'))?.rankedProofs)}catch{/* Keep the original save untouched. */}
  const saved=read();
  if(!saved.device){saved.device=crypto.randomUUID();write(saved)}
  // An existing offline recipe remains usable while a request is unavailable.
  if(!saved.recipe){
    try{
      const r=await accountApi('/api/play/stream','POST',{mode,device:saved.device},4000);
      if(r.ok){const recipe=await r.json();if(owner()===account){write({...read(),recipe});window.dispatchEvent(new Event('filword-ranked-ready'))}}
    }catch{/* Offline play remains available. */}
  }
  schedule();
}

export function attachLegacy(board){
  if(board.ranked)return board;
  const legacy=read().recipe?.legacy;
  const signature=b=>JSON.stringify([b?.letters,b?.words?.map(w=>[w.word,w.cells])]);
  if(legacy&&signature(legacy.board)===signature(board))return {...board,ranked:{stream:legacy.id,ordinal:0,legacy:true}};
  return board;
}

export function rankedBoard(index){
  const saved=read();const recipe=saved.recipe;
  if(!recipe)return null;
  const cycle=activeMode==='kids'?220:2110;
  let used=new Set(recipe.cycle_solved>=cycle?[]:recipe.used);
  let board,restarted=recipe.cycle_solved>=cycle;
  try{board=generateBoard(index,{size:activeMode==='kids'?5:8,seed:seedFor(recipe.seed,recipe.ordinal),used})}
  catch(error){if(!(error instanceof OutOfWordsError))throw error;used=new Set();restarted=true;board=generateBoard(index,{size:activeMode==='kids'?5:8,seed:seedFor(recipe.seed,recipe.ordinal),used})}
  return {...board,ranked:{stream:recipe.id,ordinal:recipe.ordinal,restarted}};
}

export function completedRanked(board){
  if(!board.ranked)return;
  const data=read();
  const proof={stream:board.ranked.stream,ordinal:board.ranked.ordinal,paths:board.words.map(w=>[...w.cells])};
  if(!data.queue.some(p=>proofKey(p)===proofKey(proof)))data.queue.push(proof);
  if(data.recipe?.id===proof.stream&&data.recipe.ordinal===proof.ordinal){
    const cycle=activeMode==='kids'?220:2110;
    const previous=board.ranked.restarted?[]:data.recipe.used;
    data.recipe={...data.recipe,ordinal:proof.ordinal+1,cycle_solved:(board.ranked.restarted?0:data.recipe.cycle_solved)+1,
      used:[...new Set([...previous,...board.words.map(w=>w.g||w.word)])]};
  }
  // Recipe advancement and journal append are persisted in the same write.
  write(data);schedule();
}

function schedule(){clearTimeout(timer);timer=setTimeout(()=>{timer=null;const task=read().recipe?flushRanked():startRanked(activeMode);Promise.resolve(task).catch(()=>{}).finally(()=>{if(owner()&&(!read().recipe||['adult','kids'].some(mode=>read(mode).queue?.length)))schedule()})},10000)}

export async function flushRanked(){
  if(busy)return busy;
  if(!owner()||navigator.onLine===false)return;
  const account=owner();
  busy=(async()=>{
    for(const mode of ['adult','kids']){
      const data=read(mode),batch=data.queue?.slice(0,32)||[];
      if(!batch.length)continue;
      const response=await accountApi('/api/play/complete','POST',{proofs:batch},15000);
      if(!response.ok)continue;
      const result=await response.json();
      if(owner()!==account)return;
      const acknowledged=new Set((result.receipts||[]).map(proofKey));
      const current=read(mode);
      current.queue=current.queue.filter(p=>!acknowledged.has(proofKey(p)));
      write(current,mode);
      window.dispatchEvent(new CustomEvent('filword-ranked-updated',{detail:{fields:result.fields,pending:current.queue.length}}));
    }
  })().finally(()=>{busy=null});
  return busy;
}

if(typeof window!=='undefined')window.addEventListener('online',()=>{startRanked(activeMode).then(flushRanked).catch(()=>{})});
