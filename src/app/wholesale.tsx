'use client';

import {useState} from 'react';
import Link from 'next/link';
import {Package,Truck,ShoppingBag} from 'lucide-react';
import {formatFaCurrency,formatFaNumber} from '@/app/lib/format';
import {TextRoll} from '@/components/core/text-roll';
import {AnimatedGroup} from '@/components/core/animated-group';
import {AnimatedSection,AnimatedCard} from '@/components/core/animated-box';
import {useSiteContent} from './components/site-content';
import StoreImage from './components/store-image';
import {Gallery} from './components/shopping-tools';
import CartPurchaseControl from './components/cart-purchase-control';
import {matchesProduct} from './lib/shopping.mjs';
import type {CatalogProduct} from './lib/catalog';
import type {CartItem} from './lib/cart-store';
import {packQuantityValid,wholesaleCartItem,isWholesaleItem,type PackMap} from './lib/wholesale-packs.mjs';

const money=formatFaCurrency;
type Props={products:CatalogProduct[];cats:string[][];selectedId:string;packs:PackMap;loading:boolean;cart:CartItem[];add:(items:CartItem[])=>boolean;change:(item:CartItem,delta:1|-1)=>void};
export default function Wholesale({products,cats,selectedId,packs,loading,cart,add,change}:Props){
  const {t}=useSiteContent();
  const [category,setCategory]=useState(''),[query,setQuery]=useState('');
  const available=products.filter(product=>packs[product.id]?.enabled);
  const selected=available.find(product=>product.id===selectedId);
  const pack=selected?packs[selected.id]:undefined;
  const filtered=available.filter(product=>(!category||product.cat===category)&&matchesProduct(product.name,query));
  const control=(product:CatalogProduct,compact=false)=>{
    const value=packs[product.id];
    const item=cart.find(row=>isWholesaleItem(row)&&row.id===product.id);
    return <CartPurchaseControl compact={compact} productName={`${product.name} (جین)`} quantity={item?.qty??0} available={value.enabled?value.stock:0} loading={loading} onAdd={()=>{if(packQuantityValid(1,value.stock))add([wholesaleCartItem(product.id)]);}} onChange={delta=>{if(item)change(item,delta);}}/>;
  };
  return <div className="wholesale">
    <AnimatedSection className="wholesale-intro panel"><Package size={42}/><div><h2><TextRoll>{t('خرید عمده از دیبارژ')}</TextRoll></h2><p>{t('محصولات را به صورت جین انتخاب کنید؛ قیمت و موجودی هر جین توسط فروشگاه تعیین می‌شود.')}</p></div><Link className="outline" href="/cart"><ShoppingBag size={18}/>{t('سبد خرید')}</Link></AnimatedSection>
    {loading&&<p role="status">{t('در حال دریافت موجودی همکاری یا تلاش برای اتصال مجدد…')}</p>}
    {!selectedId&&<>
      <div className="wholesale-filter"><input aria-label={t('جستجوی محصول عمده')} placeholder={t('جستجوی محصول')} value={query} onChange={event=>setQuery(event.target.value)}/><select aria-label={t('دسته‌بندی')} value={category} onChange={event=>setCategory(event.target.value)}><option value="">{t('همه دسته‌بندی‌ها')}</option>{cats.map(item=><option key={item[0]} value={item[0]}>{t(item[1])}</option>)}</select></div>
      <AnimatedGroup preset="scale" className="wholesale-grid">{filtered.map(product=>{const value=packs[product.id];return <AnimatedCard className="product reference-product wholesale-card" key={product.id}>
        <div className="reference-product-media"><Link className="reference-product-image" href={`/wholesale/${product.id}`}><StoreImage src={product.image} alt={product.name}/></Link><Link className="product-delivery" href="/shipping" aria-label={t('ارسال سفارش')}><Truck size={21} strokeWidth={1.5}/></Link></div>
        <Link className="reference-product-title" href={`/wholesale/${product.id}`} title={product.name}><h3>{product.name}</h3></Link><p className="wholesale-pack-summary">{formatFaNumber(value.units,0)} {t('عدد در هر جین')} · {value.stock>0?t('موجود'):t('ناموجود')}</p>
        <div className="product-price"><div className="price-current"><strong>{formatFaNumber(value.price,0)}</strong><span>{t('تومان')}</span></div><small className="wholesale-price-caption">{t('قیمت هر جین')}</small></div>
        <div className="wholesale-card-actions"><Link className="outline" href={`/wholesale/${product.id}`}>{t('مشاهده مشخصات')}</Link>{control(product,true)}</div>
      </AnimatedCard>;})}</AnimatedGroup>
      {!loading&&!filtered.length&&<p>{t(available.length?'محصولی با این فیلترها پیدا نشد.':'هنوز محصول همکاری فعال نشده است.')}</p>}
    </>}
    {selectedId&&<>
      <Link className="outline" href="/wholesale">{t('بازگشت به محصولات همکاری')}</Link>
      {!loading&&(!selected||!pack)&&<p>{t('این محصول برای همکاری فعال نیست.')}</p>}
      {selected&&pack&&<AnimatedSection className="detail panel wholesale-order">
        <Gallery key={selected.id} product={selected}/><div className="detail-info"><span className="eyebrow">{t('فروش به همکار · جین')}</span><h2><TextRoll>{selected.name}</TextRoll></h2><p>{selected.desc}</p>{selected.fabric&&<p>{t('جنس پارچه:')} {selected.fabric}</p>}{selected.care&&<p>{t('راهنمای نگهداری:')} {selected.care}</p>}
          <div className="wholesale-pack-detail"><strong>{money(pack.price)} / {t('جین')}</strong><p>{formatFaNumber(pack.units,0)} {t('قطعه در هر جین')} · {t('موجودی')} {formatFaNumber(pack.stock,0)} {t('جین')}</p>{pack.description&&<p>{t('ترکیب سایز و رنگ:')} {pack.description}</p>}<p>{t('قیمت تقریبی هر قطعه:')} {money(Math.round(pack.price/pack.units))}</p></div>
          {control(selected)}<p>{t('تعداد سبد خرید بر حسب جین است، نه قطعه. مبلغ نهایی در سرور محاسبه می‌شود.')}</p><Link className="primary full" href="/cart">{t('مشاهده سبد خرید و ادامه سفارش')}</Link>
        </div>
      </AnimatedSection>}
    </>}
  </div>;
}
