import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const component=fs.readFileSync('src/components/core/MoltenMetal.tsx','utf8');
const css=fs.readFileSync('src/components/core/MoltenMetal.css','utf8');
const layout=fs.readFileSync('src/app/layout.tsx','utf8');
const globalCss=fs.readFileSync('src/app/globals.css','utf8');

test('MoltenMetal uses the requested rose palette and white full-screen backdrop',()=>{
  assert.match(component,/colors=\['#9f446a','#d47d8c'\]/);
  assert.match(component,/coreColor='#d47d8c'/);
  assert.match(component,/mouseInteraction=true/);
  assert.match(component,/flareOnClick=true/);
  assert.match(css,/position:fixed/);
  assert.match(css,/pointer-events:none/);
  assert.match(layout,/MoltenMetal/);
  assert.match(layout,/backgroundColor="?#ffffff/);
  assert.match(globalCss,/body\{margin:0;background:#ffffff/);
  assert.match(globalCss,/\.site-shell\{position:relative;z-index:1/);
});
