import type {PoolClient} from 'pg';
import {chartFor,type CatalogProduct} from '../app/lib/catalog';
import {isRecord,priceTotals,validShipping,type ShippingSettings} from './validation.mjs';
import {catalogFallback} from './storefront';
import {RequestProblem} from './http';

export const defaultShipping:ShippingSettings={fee:0,freeAbove:0,description:'',postEnabled:true,pickupEnabled:true,pickupDescription:'',pickupAddress:''};
const colors=['صورتی','مشکی','کرم','سرمه‌ای'];
export type OrderLine={id:string;name:string;price:number;size:string;color:string;qty:number};

/** Shared quote/checkout calculation; never trusts submitted prices or totals. */
export async function calculateOrder(client:Pick<PoolClient,'query'>,items:unknown,coupon:unknown,lock=false,method:'post'|'pickup'='post'){
  if(!Array.isArray(items)||items.length<1||items.length>100)throw new RequestProblem('سبد خرید معتبر نیست.');
  const catalogResult=await client.query("SELECT value FROM shop_documents WHERE key='catalog'"+(lock?' FOR SHARE':''));
  const products=(catalogResult.rows[0]?.value??catalogFallback()) as CatalogProduct[];
  const lines:OrderLine[]=[];
  for(const item of items){
    if(!isRecord(item)||typeof item.id!=='string'||typeof item.size!=='string'||typeof item.color!=='string'||!Number.isInteger(item.qty)||Number(item.qty)<1||Number(item.qty)>100)throw new RequestProblem('محصول یا تعداد نامعتبر است.');
    const product=products.find(p=>p.id===item.id);
    if(!product||!Number.isSafeInteger(product.price)||product.price<=0||!chartFor(product).some(row=>row.size===item.size)||!colors.includes(item.color))throw new RequestProblem('محصول، اندازه یا رنگ نامعتبر است.');
    const existing=lines.find(line=>line.id===item.id&&line.size===item.size&&line.color===item.color);
    if(existing){existing.qty+=Number(item.qty);if(existing.qty>100)throw new RequestProblem('تعداد یک مدل در سفارش بیش از حد مجاز است.');}
    else lines.push({id:product.id,name:product.name,price:product.price,size:item.size,color:item.color,qty:Number(item.qty)});
  }
  // Deterministic locking order avoids deadlocks when baskets contain the same variants.
  lines.sort((a,b)=>`${a.id}/${a.size}/${a.color}`.localeCompare(`${b.id}/${b.size}/${b.color}`,'en'));
  let total=0;
  for(const x of lines){const p={price:x.price};total+=p.price*x.qty;}
  if(!Number.isSafeInteger(total))throw new RequestProblem('مبلغ سفارش بیش از حد مجاز است.');
  let percent=0;
  if(coupon!==undefined&&coupon!==null&&coupon!==''){
    if(typeof coupon!=='string'||!/^[A-Z0-9_-]{3,30}$/i.test(coupon.trim()))throw new RequestProblem('کد تخفیف معتبر نیست.',409);
    const result=await client.query('SELECT percent FROM shop_coupons WHERE code=$1 AND active AND (expires_at IS NULL OR expires_at>now())'+(lock?' FOR SHARE':''),[coupon.trim().toUpperCase()]);
    if(!result.rowCount)throw new RequestProblem('کد تخفیف معتبر نیست.',409);
    percent=result.rows[0].percent;
  }
  const shippingResult=await client.query("SELECT value FROM shop_documents WHERE key='shipping_settings'"+(lock?' FOR SHARE':''));
  const shipping=shippingResult.rows[0]?.value??defaultShipping;
  if(!validShipping(shipping))throw new RequestProblem('تعرفه ارسال فروشگاه معتبر نیست.',503);
  return {lines,...priceTotals(total,percent,shipping,method)};
}
