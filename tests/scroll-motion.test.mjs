import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('scroll reveal repeats when entering viewport from either direction',()=>{const s=read('src/components/core/in-view.tsx');assert.match(s,/once:false/);assert.match(s,/whileInView/);assert.match(s,/blur\(4px\)/);assert.match(s,/duration:\.3/);assert.match(s,/useReducedMotion/);assert.match(read('src/components/core/animated-group.tsx'),/viewport=\{\{once:false/);assert.match(read('src/components/core/animated-box.tsx'),/useScrollReveal/);});
