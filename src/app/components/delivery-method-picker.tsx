'use client';
import {MapPin,Truck} from 'lucide-react';
import {formatFaCurrency} from '../lib/format';
import {deliveryEnabled,deliveryOptions,estimateDeliveryFee,type DeliveryMethod,type Shipping} from '../lib/cart-delivery.mjs';

type Props={shipping:Shipping|null;method:DeliveryMethod;subtotal:number;onChange:(method:DeliveryMethod)=>void;disabled?:boolean;error:string;retry:()=>void};
export default function DeliveryMethodPicker({shipping,method,subtotal,onChange,disabled,error,retry}:Props){
  const postFee=estimateDeliveryFee(shipping,'post',subtotal);
  return <fieldset className="checkout-delivery-method" disabled={disabled}>
    <legend>روش دریافت سفارش</legend>
    {error?<><div role="alert">{error}</div><button type="button" className="outline" onClick={retry}>دریافت دوباره هزینه بسته‌بندی</button></>:!shipping?<div role="status">در حال دریافت روش‌های ارسال…</div>:<>
      {deliveryEnabled(shipping,'post')&&<label className="delivery-method-option">
        <input type="radio" name="delivery-method" value="post" checked={method==='post'} onChange={()=>onChange('post')}/><Truck size={20} aria-hidden="true"/>
        <span><strong>ارسال با پست</strong><small>تعرفه بسته‌بندی برای این روش اعمال می‌شود.</small></span><b>{postFee===null?'—':postFee===0?'رایگان':formatFaCurrency(postFee)}</b>
      </label>}
      {deliveryEnabled(shipping,'pickup')&&<label className="delivery-method-option">
        <input type="radio" name="delivery-method" value="pickup" checked={method==='pickup'} onChange={()=>onChange('pickup')}/><MapPin size={20} aria-hidden="true"/>
        <span><strong>تحویل حضوری</strong><small>دریافت از فروشگاه</small></span><b>رایگان</b>
      </label>}
      {deliveryOptions(shipping).filter(option=>option.id!=='post'&&option.id!=='pickup').map(option=>{const fee=estimateDeliveryFee(shipping,option.id,subtotal);return <label key={option.id} className="delivery-method-option"><input type="radio" name="delivery-method" value={option.id} checked={method===option.id} onChange={()=>onChange(option.id)}/><Truck size={20} aria-hidden="true"/><span><strong>{option.name}</strong><small>{option.description||'ارسال به نشانی شما'}</small></span><b>{fee===null?'—':fee===0?'رایگان':formatFaCurrency(fee)}</b></label>})}
      {method==='pickup'&&deliveryEnabled(shipping,'pickup')&&<div className="delivery-method-note">{shipping.pickupAddress||'آدرس تحویل حضوری را از فروشگاه دریافت کنید.'}{shipping.pickupDescription&&<div>{shipping.pickupDescription}</div>}</div>}
    </>}
  </fieldset>;
}
