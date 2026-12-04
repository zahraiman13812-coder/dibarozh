import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validWholesalePacks,packQuantityValid} from '../src/app/lib/wholesale-packs.mjs';
import {readFileSync} from 'node:fs';
const pack={enabled:true,units:6,stock:10,price:600000,description:'ترکیبی'};
test('pack configuration and stock limits',()=>{assert.equal(validWholesalePacks({a:pack}),true);for(const v of [{units:0},{stock:-1},{price:0},{units:1.5},{enabled:'true'}])assert.equal(validWholesalePacks({a:{...pack,...v}}),false);assert.equal(packQuantityValid(10,10),true);assert.equal(packQuantityValid(11,10),false);assert.equal(packQuantityValid(1.5,10),false)});
test('desktop navigation outside sticky header and footer excludes Telegram',()=>{const s=readFileSync('src/app/store.tsx','utf8');assert.ok(s.indexOf('</header>')<s.indexOf('<AnimatedBackground as="nav" enableHover id="site-nav"'));assert.doesNotMatch(s.slice(s.indexOf('<footer>')),/\['telegram','تلگرام'\]/)});
test('pack writes remain behind admin authentication',()=>{const s=readFileSync('src/app/api/store/[...action]/route.ts','utf8');assert.ok(s.indexOf("if(action.startsWith('admin/'))")<s.indexOf("action==='admin/wholesale-packs'"));assert.match(s,/validWholesalePacks\(body\)/)});
