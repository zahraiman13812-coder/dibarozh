import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isoFromJalali,jalaliFromIso,validExpense,summarizeExpenses} from '../src/app/lib/admin-finance.mjs';
import {validInitialStock} from '../src/app/lib/initial-stock.mjs';
import {getArrivalPromoBanners} from '../src/app/lib/site-banners.ts';

test('Persian expense dates normalize both digit sets and reject invalid dates',()=>{
 assert.equal(isoFromJalali('۱۴۰۴/۰۱/۰۱'),'2025-03-21');
 assert.equal(isoFromJalali('١٤٠٣/١٢/٣٠'),'2025-03-20');
 assert.equal(isoFromJalali('1402/12/30'),null);
 assert.equal(isoFromJalali('1404/07/31'),null);
 assert.equal(isoFromJalali('2025-03-21'),null);
 assert.equal(jalaliFromIso('2025-03-21'),'1404/01/01');
 assert.equal(validExpense({description:'test',category:'test',amount:100,date:'1404/1/1'}),true);
 assert.equal(validExpense({description:'test',category:'test',amount:-1,date:'1404/1/1'}),false);
});
test('Expense subtotals are exact by category and Jalali month',()=>{
 const s=summarizeExpenses([{category:'a',amount:'9007199254740991',expense_date:'2025-03-21'},{category:'a',amount:'10',expense_date:'2025-03-22'},{category:'b',amount:'20',expense_date:'2025-04-22'}]);
 assert.equal(s.total,9007199254741021n);assert.deepEqual(s.categories,[['a',9007199254741001n],['b',20n]]);assert.deepEqual(s.months,[['1404/02',20n],['1404/01',9007199254741001n]]);
});
test('initial inventory rejects duplicates, unknown sizes and invalid quantities',()=>{
 const row={size:'M',color:'black',quantity:2};assert.equal(validInitialStock([row],['M']),true);assert.equal(validInitialStock([],['M']),true);
 for(const rows of [[row,{...row,color:' black '}],[{...row,size:'L'}],[{...row,quantity:-1}],[{...row,quantity:1.5}],[{...row,color:' '}]])assert.equal(validInitialStock(rows,['M']),false);
});
test('arrival promo editor keeps two independent slots after deleting hero or promo lists',()=>{
 assert.deepEqual(getArrivalPromoBanners({banners:[],arrivalPromoBanners:[]}),[]);
 const slots=getArrivalPromoBanners({banners:[],arrivalPromoBanners:[]},true);assert.equal(slots.length,2);assert.notEqual(slots[0].id,slots[1].id);assert.ok(slots.every(b=>!b.enabled));
 assert.deepEqual(getArrivalPromoBanners({banners:[],arrivalPromoBanners:[{...slots[1],enabled:true}]},true)[0],{...slots[1],enabled:true});
});
