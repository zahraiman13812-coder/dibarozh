import type {PoolClient} from 'pg';
import {type CatalogProduct} from '../app/lib/catalog';
import {isRecord,priceTotals,validShipping,type ShippingSettings} from './validation.mjs';
import {visibleCatalog} from '../app/lib/category-visibility.mjs';
import {catalogFallback} from './storefront';
import {RequestProblem} from './http';
import {cartLineKey,isWholesaleItem,validCartKind,packQuantityValid,type PackMap} from '../app/lib/wholesale-packs.mjs';
import {readPacks} from './wholesale-stock';
import {isSingleColor} from '../app/lib/variants.mjs';
import {deliveryOptions} from '../app/lib/cart-delivery.mjs';

export const defaultShipping:ShippingSettings={fee:0,freeAbove:0,description:'',postEnabled:true,pickupEnabled:true,pickupDescription:'',pickupAddress:''};
export type OrderLine={id:string;name:string;price:number;size:string;color:string;qty:number;kind?:'wholesale';units?:number;packDescription?:string};

/** Shared quote/checkout calculation; never trusts submitted prices or totals. */
export async function calculateOrder(client:Pick<PoolClient,'query'>,items:unknown,coupon:unknown,lock=false,method:string='post'){
  if(!Array.isArray(items)||items.length<1||items.length>100)throw new RequestProblem('سبد خرید معتبر نیست.');
  const catalogResult=await client.query("SELECT value FROM shop_documents WHERE key='catalog'"+(lock?' FOR SHARE':''));
  const contentResult=await client.query("SELECT value FROM shop_documents WHERE key='content'"+(lock?' FOR SHARE':''));
  const products=visibleCatalog((catalogResult.rows[0]?.value??catalogFallback()) as CatalogProduct[],contentResult.rows[0]?.value?.categoryItems??[]);
  const lines:OrderLine[]=[];
  const packs:PackMap=items.some(item=>isRecord(item)&&isWholesaleItem(item))?await readPacks(client,lock):{};
  for(const item of items){
    if(!isRecord(item)||typeof item.id!=='string'||typeof item.size!=='string'||typeof item.color!=='string'||!validCartKind(item)||!Number.isInteger(item.qty)||Number(item.qty)<1||Number(item.qty)>100)throw new RequestProblem('محصول یا تعداد نامعتبر است.');
    const product=products.find(p=>p.id===item.id);
    if(!product||!Number.isSafeInteger(product.price)||product.price<=0||!item.size.trim()||item.size.length>40||!item.color.trim()||item.color.length>60)throw new RequestProblem('محصول، اندازه یا رنگ نامعتبر است.');
    const wholesale=isWholesaleItem(item);
    if(!wholesale&&!isSingleColor(item.color))throw new RequestProblem('رنگ این محصول باید دوباره انتخاب شود.',409);
    const pack=wholesale?packs[product.id]:undefined;
    if(wholesale&&(!pack?.enabled||!Number.isSafeInteger(pack.price)||pack.price<1||!Number.isSafeInteger(pack.units)||pack.units<1||pack.units>100))throw new RequestProblem('جین همکاری در دسترس نیست.',409);
    const key=cartLineKey({id:item.id,size:item.size,color:item.color,kind:wholesale?'wholesale':'retail'});
    const existing=lines.find(line=>cartLineKey(line)===key);
    if(existing){existing.qty+=Number(item.qty);if(existing.qty>100)throw new RequestProblem('تعداد یک مدل در سفارش بیش از حد مجاز است.');}
    else lines.push({id:product.id,name:pack?`${product.name} (جین ${pack.units} عددی)`:product.name,price:pack?pack.price:product.price,size:item.size,color:item.color,qty:Number(item.qty),...(pack?{kind:'wholesale' as const,units:pack.units,packDescription:pack.description}:{})});
  }
  // Deterministic locking order avoids deadlocks when baskets contain the same variants.
  lines.sort((a,b)=>`${a.id}/${a.size}/${a.color}`.localeCompare(`${b.id}/${b.size}/${b.color}`,'en'));
  for(const line of lines)if(isWholesaleItem(line)&&!packQuantityValid(line.qty,packs[line.id].stock))throw new RequestProblem('موجودی جین کافی نیست: '+line.name,409);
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
  const selected=deliveryOptions(shipping).find(option=>option.id===method);
  if(!selected)throw new RequestProblem('روش ارسال دیگر فعال نیست.',409);
  return {lines,packs,deliveryLabel:selected.name,...priceTotals(total,percent,shipping,method)};
}
