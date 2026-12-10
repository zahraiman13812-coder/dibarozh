'use client';
import {useState} from 'react';
import {isoFromJalali,jalaliFromIso,todayJalali,summarizeExpenses,type Expense} from '../lib/admin-finance.mjs';
import MoneyInput from './money-input';
const fa=(s:string)=>s.replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const money=(n:bigint)=>`${new Intl.NumberFormat('fa-IR').format(n)} تومان`;
const categories=['خرید کالا','ارسال و بسته‌بندی','تبلیغات','اجاره','حقوق و دستمزد','هاست و خدمات سایت','سایر'];
export default function AdminExpenses({expenses,busy,save}:{expenses:Expense[];busy:boolean;save:(path:string,body:unknown)=>Promise<boolean>}){
 const [editing,setEditing]=useState<string|null>(null),[description,setDescription]=useState(''),[category,setCategory]=useState('سایر'),[amount,setAmount]=useState(0),[date,setDate]=useState(todayJalali),[error,setError]=useState('');
 const reset=()=>{setEditing(null);setDescription('');setCategory('سایر');setAmount(0);setDate(todayJalali());setError('');};
 const summary=summarizeExpenses(expenses);
 return <><form className="form" onSubmit={async e=>{e.preventDefault();if(busy)return;if(!isoFromJalali(date)){setError('تاریخ شمسی معتبر وارد کنید؛ مانند ۱۴۰۵/۰۹/۱۹.');return;}setError('');if(await save('admin/expenses',{...(editing?{id:editing}:{}),description,category,amount,date}))reset();}}>
 <label>شرح هزینه<input required maxLength={500} value={description} onChange={e=>setDescription(e.target.value)}/></label>
 <label>نوع هزینه<input list="expense-categories" required maxLength={80} value={category} onChange={e=>setCategory(e.target.value)}/><datalist id="expense-categories">{[...new Set([...categories,...expenses.map(e=>e.category)])].map(c=><option key={c} value={c}/>)}</datalist></label>
 <label>تاریخ شمسی (سال/ماه/روز)<input required dir="ltr" inputMode="text" placeholder="۱۴۰۵/۰۹/۱۹" maxLength={10} value={fa(date)} onChange={e=>setDate(e.target.value)}/><small>فقط تاریخ هجری شمسی پذیرفته می‌شود.</small></label>
 <label>مبلغ (تومان)<MoneyInput min={1} max={Number.MAX_SAFE_INTEGER} required value={amount||undefined} onValueChange={v=>setAmount(v??0)}/></label>
 {error&&<p role="alert">{error}</p>}<button disabled={busy} className="primary">{editing?'ذخیره ویرایش':'ثبت هزینه'}</button>{editing&&<button type="button" className="outline" disabled={busy} onClick={reset}>انصراف از ویرایش</button>}</form>
 <h3>جمع کل هزینه‌ها: {money(summary.total)}</h3><div className="admin-report"><h3>جمع جداگانه هر نوع هزینه</h3>{summary.categories.map(([c,n])=><p key={c}>{c}: {money(n)}</p>)}<h3>جمع هر ماه شمسی</h3>{summary.months.map(([m,n])=><p key={m}>{fa(m)}: {money(n)}</p>)}</div>
 {!expenses.length&&<p>هنوز هزینه‌ای ثبت نشده است.</p>}{expenses.map(e=><div className="admin-row" key={e.id}><div><strong>{e.description}</strong><p>{e.category} | {fa(jalaliFromIso(e.expense_date))} | {money(BigInt(e.amount))}</p></div><button type="button" className="outline" disabled={busy} onClick={()=>{setEditing(e.id);setDescription(e.description);setCategory(e.category);setDate(jalaliFromIso(e.expense_date));setAmount(Number(e.amount));setError('');}}>ویرایش</button><button type="button" className="outline" disabled={busy} onClick={async()=>{if(window.confirm('این هزینه حذف شود؟')&&await save('admin/expenses/delete',{id:e.id})&&editing===e.id)reset();}}>حذف</button></div>)}</>;
}
