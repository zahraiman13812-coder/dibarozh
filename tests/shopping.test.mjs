import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchesProduct, recommendSize, outfitCategories} from '../src/app/lib/shopping.mjs';
test('Persian search normalization and multiple tokens',()=>{assert.ok(matchesProduct('کتونی مدل ویژه دیبارژ','كتوني ویژه'));assert.ok(!matchesProduct('کتونی','شومیز'));assert.ok(matchesProduct('شلوار پارچه‌ای','پارچه ای'));});
test('size recommendation uses largest measurement and rejects outside chart',()=>{assert.equal(recommendSize('shomiz',{bust:87,waist:70,hip:98}), '۳۹');assert.equal(recommendSize('shomiz',{bust:87,waist:70,hip:100}),'۴۰');assert.equal(recommendSize('jeans',{waist:110,hip:140}),'۶۰');assert.equal(recommendSize('jeans',{waist:115,hip:141}),null);assert.equal(recommendSize('socks',{foot:24.5}),'۳۹');assert.equal(recommendSize('kat',{bust:0,waist:70,hip:95}),null);});
test('outfits exclude own category',()=>{for(const cat of ['accessories','socks','leather-coat','jeans','winter','shomiz','fabric-pants','manto','jacket','kat','homewear','tshirt','top']){assert.ok(outfitCategories(cat).length>=2);assert.ok(!outfitCategories(cat).includes(cat));}});
