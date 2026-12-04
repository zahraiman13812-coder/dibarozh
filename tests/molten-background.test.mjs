import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const layout=fs.readFileSync('src/app/layout.tsx','utf8');
const globalCss=fs.readFileSync('src/app/globals.css','utf8');

test('global layout avoids a full-screen WebGL animation on the critical render path',()=>{
  assert.doesNotMatch(layout,/MoltenMetal|WebGL/);
  assert.match(layout,/export const viewport=\{width:'device-width'/);
  assert.doesNotMatch(globalCss,/molten-metal-background/);
  assert.match(globalCss,/\.site-shell\{position:relative/);
});
