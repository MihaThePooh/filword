import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {generateBoard,indexDictionary} from '../src/board.js';
test('plural correction keeps deterministic offline paths over consecutive boards',()=>{
 const entries=JSON.parse(readFileSync(new URL('../data/words.json',import.meta.url))),current=indexDictionary(entries),old=indexDictionary(entries.map(e=>e.g?{...e,w:e.g,g:undefined}:e));let used=new Set(),replaced=0;
 for(let seed=0;seed<100;seed++){const a=generateBoard(old,{seed,used}),b=generateBoard(current,{seed,used});assert.deepEqual(b.words.map(w=>w.cells),a.words.map(w=>w.cells));assert.deepEqual(b.words.map(w=>w.g||w.word),a.words.map(w=>w.word));assert.ok(!b.words.some(w=>w.word==='законы'));replaced+=b.words.filter(w=>w.g).length;for(const w of b.words)used.add(w.g||w.word)}
 assert.ok(replaced>0);for(const w of ['ножницы','коньки'])assert.ok(entries.some(e=>e.w===w)||JSON.parse(readFileSync(new URL('../data/bonus.json',import.meta.url))).includes(w));
});
