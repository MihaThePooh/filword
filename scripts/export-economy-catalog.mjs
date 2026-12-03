// Export only public catalogue data; no player saves or authentication files.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {BACKGROUNDS} from '../src/shop.js';
import {CELL_SKINS} from '../src/skins.js';
import {isExcludedWord} from '../src/word-policy.js';
const target=process.argv[2];if(!target)throw new Error('Provide an output directory');
mkdirSync(target,{recursive:true});
const catalog={backgrounds:Object.fromEntries(BACKGROUNDS.map(x=>[x.id,x.price])),cats:Object.fromEntries(CELL_SKINS.map(x=>[x.id,x.price]))};
const bonus=JSON.parse(readFileSync(new URL('../data/bonus.json',import.meta.url))).filter(w=>!isExcludedWord(w));
writeFileSync(resolve(target,'economy.json'),JSON.stringify(catalog,null,2)+'\n');
writeFileSync(resolve(target,'bonus.json'),JSON.stringify(bonus)+'\n');
console.log(JSON.stringify({backgrounds:BACKGROUNDS.length,cats:CELL_SKINS.length,bonus:bonus.length}));
