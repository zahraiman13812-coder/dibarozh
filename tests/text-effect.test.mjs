import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('TextLoop cycles through editable header messages and supports pause and reduced motion',()=>{
 const s=read('src/components/core/text-loop.tsx'),store=read('src/app/store.tsx');assert.match(s,/AnimatePresence initial=\{false\} mode="wait"/);assert.match(s,/setIndex\(i=>\(i\+1\)%count\)/);assert.match(s,/clearInterval/);assert.match(s,/useReducedMotion/);assert.match(s,/setPaused\(p=>!p\)/);assert.match(store,/className="topline"><TextLoop>/);assert.match(read('src/app/lib/site-texts.ts'),/تازه‌های دیبارژ را کشف کنید/);
});
test('TextRoll wraps all existing semantic headings and preserves readable Persian text',()=>{
 const s=read('src/components/core/text-roll.tsx');assert.match(s,/aria-hidden="true"/);assert.doesNotMatch(s,/split\(/);const css=read('src/app/globals.css');assert.match(css,/translateY\(-100%\)/);assert.match(css,/prefers-reduced-motion:reduce\)\{\.text-roll-track/);for(const file of readdirSync('src',{recursive:true}).filter(p=>p.endsWith('.tsx'))){const source=read('src/'+file);for(const heading of source.matchAll(/<h[1-6]\b[^>]*>(.*?)<\/h[1-6]>/gs))assert.ok(heading[1].startsWith('<TextRoll>'),file);}
});
