'use client';
import {useState} from 'react';
import {validColorAllocation} from '../lib/initial-stock.mjs';
import type {StockRow} from '../lib/variants.mjs';

/** A combined label never provides enough information to guess quantities by color. */
export default function LegacyColorAllocation({row,names,busy,onSave}:{row:StockRow;names:string[];busy:boolean;onSave:(allocations:{color:string;quantity:number}[])=>Promise<boolean>}){
 const [values,setValues]=useState<Record<string,string>>({});
 const allocations=names.map(color=>({color,quantity:values[color]?.trim()?Number(values[color]):NaN}));
 const total=allocations.reduce((sum,item)=>sum+(Number.isInteger(item.quantity)&&item.quantity>=0?item.quantity:0),0);
 const valid=validColorAllocation(row.color,row.quantity,allocations);
 return <fieldset className="admin-stock-editor"><legend>تفکیک رنگ‌های ثبت‌شده قبلی</legend>
  <p>سایز {row.size} | رنگ قبلی: {row.color} | موجودی کل: {row.quantity.toLocaleString('fa-IR')}</p>
  <p>این ترکیب تا زمان تفکیک در فروشگاه قابل خرید نیست. تعداد واقعی هر رنگ را وارد کنید؛ اگر رنگی موجود نیست، صفر بزنید. موجودی به رنگ‌های مقصد اضافه و ردیف قبلی صفر می‌شود.</p>
  {names.length>0?<form className="form" onSubmit={async e=>{e.preventDefault();if(!valid||busy)return;if(window.confirm('تعدادهای واردشده به موجودی رنگ‌های جداگانه اضافه شوند؟'))await onSave(allocations);}}>
   <div className="admin-stock-fields">{names.map(color=><label key={color}>{color}<input type="number" min="0" max={row.quantity} step="1" required value={values[color]??''} onChange={e=>setValues(prev=>({...prev,[color]:e.target.value}))}/></label>)}</div>
   <p role="status">مجموع واردشده: {total.toLocaleString('fa-IR')} از {row.quantity.toLocaleString('fa-IR')}</p>
   <button type="submit" className="primary" disabled={busy||!valid}>ثبت و تفکیک موجودی</button>
  </form>:<p role="alert">نام رنگ قبلی قابل تفکیک نیست؛ برای اصلاح دستی این رکورد با مدیر فنی تماس بگیرید.</p>}
 </fieldset>;
}
