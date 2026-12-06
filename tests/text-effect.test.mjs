import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(path,'utf8');

test('TextLoop cycles through editable header messages and supports pause and reduced motion',()=>{
  const source=read('src/components/core/text-loop.tsx'),store=read('src/app/store.tsx');
  assert.match(source,/AnimatePresence initial=\{false\} mode="wait"/);
  assert.match(source,/setIndex\(i=>\(i\+1\)%count\)/);
  assert.match(source,/clearInterval/);
  assert.match(source,/useReducedMotion/);
  assert.match(source,/setPaused\(p=>!p\)/);
  assert.match(store,/className="topline"><TextLoop>/);
  assert.match(read('src/app/lib/site-texts.ts'),/تازه‌های دیبارژ را کشف کنید/);
});

test('headings preserve complete Persian labels without the removed rolling effect',()=>{
  const source=read('src/components/core/text-roll.tsx');
  assert.doesNotMatch(source,/aria-hidden|text-roll-track|split\(|motion\./);
  assert.match(source,/\{children\}/);
  const css=read('src/app/navy-theme.css');
  assert.match(css,/:is\(h1,h2,h3,h4,h5,h6\).*animation: none !important/);
});

test('product cards and server error pages retain semantic headings without requiring animation',()=>{
  assert.match(read('src/app/store.tsx'),/<h3>\{x\.name\}<\/h3>/);
  assert.match(read('src/app/wholesale.tsx'),/<h3>\{product\.name\}<\/h3>/);
  assert.match(read('src/app/not-found.tsx'),/<h1>[^<]+<\/h1>/);
});
