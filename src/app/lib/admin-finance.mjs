import {asciiDigits} from './phone.mjs';
const calendar = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
const tehran = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {year:'numeric',month:'numeric',day:'numeric',timeZone:'Asia/Tehran'});
function parts(format,date){const p=Object.fromEntries(format.formatToParts(date).map(x=>[x.type,x.value]));return [Number(p.year),Number(p.month),Number(p.day)];}
const padded=([y,m,d])=>`${y}/${String(m).padStart(2,'0')}/${String(d).padStart(2,'0')}`;
export const todayJalali=()=>padded(parts(tehran,new Date()));
export function jalaliFromIso(iso){if(typeof iso!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(iso))return '';const date=new Date(iso+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===iso?padded(parts(calendar,date)):'';}
export function isoFromJalali(value){
 if(typeof value!=='string'||value.length>20)return null;
 const match=/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(asciiDigits(value.trim()));if(!match)return null;
 const [y,m,d]=match.slice(1).map(Number);if(y<1300||y>1500||m<1||m>12||d<1||d>(m<=6?31:30))return null;
 const target=y*10000+m*100+d, day=86400000;
 let low=Math.floor(Date.UTC(y+621,0,1)/day),high=Math.floor(Date.UTC(y+622,11,31)/day);
 while(low<=high){const mid=Math.floor((low+high)/2),date=new Date(mid*day);const [py,pm,pd]=parts(calendar,date),key=py*10000+pm*100+pd;if(key===target)return date.toISOString().slice(0,10);if(key<target)low=mid+1;else high=mid-1;}
 return null;
}
export function validExpense(value){return !!value&&typeof value==='object'&&typeof value.description==='string'&&value.description.trim().length>0&&value.description.length<=500&&typeof value.category==='string'&&value.category.trim().length>0&&value.category.length<=80&&Number.isSafeInteger(value.amount)&&value.amount>0&&!!isoFromJalali(value.date);}
export function summarizeExpenses(rows){const categories=new Map(),months=new Map();let total=0n;for(const row of rows){const amount=BigInt(row.amount);total+=amount;const category=row.category,month=jalaliFromIso(row.expense_date).slice(0,7);categories.set(category,(categories.get(category)??0n)+amount);months.set(month,(months.get(month)??0n)+amount);}return {total,categories:[...categories],months:[...months].sort(([a],[b])=>b.localeCompare(a))};}
