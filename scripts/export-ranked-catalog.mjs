// Export the same policy-filtered dictionary used by the browser for the verifier.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {cleanDictionaryEntry} from '../src/word-policy.js';
const target=process.argv[2];
if(!target)throw Error('Pass the backend catalog directory');
mkdirSync(target,{recursive:true});
for(const [mode,file] of [['adult','words'],['kids','kids']]) {
  const entries=JSON.parse(readFileSync(new URL(`../data/${file}.json`,import.meta.url)))
    .map(cleanDictionaryEntry).filter(Boolean).map(({w,r,x,g})=>({w,r,...(g?{g}:{}),...(x===1?{x}: {})}));
  writeFileSync(`${target}/${mode}.json`,JSON.stringify(entries)+'\n');
  console.log(mode,entries.length);
}
