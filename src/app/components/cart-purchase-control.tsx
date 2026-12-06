'use client';

import {LoaderCircle, Minus, Plus, ShoppingBag} from 'lucide-react';
import {formatFaNumber} from '../lib/format';
import {useSiteContent} from './site-content';
import './cart-purchase-control.css';

export type CartPurchaseControlProps = {
  quantity: number;
  /** Total stock for the selected size/color, before subtracting this cart line. */
  available: number;
  onAdd: () => void;
  onChange: (delta: 1 | -1) => void;
  productName: string;
  compact?: boolean;
  loading?: boolean;
};

export default function CartPurchaseControl({
  quantity,
  available,
  onAdd,
  onChange,
  productName,
  compact = false,
  loading = false,
}: CartPurchaseControlProps) {
  const {t} = useSiteContent();
  // Keep the real cart count visible if stock falls below it, so it can still be reduced.
  const count = Number.isFinite(quantity) ? Math.max(0, Math.trunc(quantity)) : 0;
  const limit = Number.isFinite(available) ? Math.max(0, Math.min(100, Math.floor(available))) : 0;
  const inCart = count > 0;
  const canIncrease = !loading && count < limit;
  const firstLabel = inCart
    ? (count === 1 ? t('حذف از سبد خرید') : t('کاهش تعداد'))
    : (loading ? t('در حال دریافت موجودی') : limit > 0 ? t('افزودن به سبد خرید') : t('ناموجود'));

  return (
    <div
      className={`cart-purchase-control${compact ? ' cart-purchase-control--compact' : ''}`}
      aria-busy={loading}
    >
      <div
        className={`cart-purchase-actions${inCart ? ' cart-purchase-actions--quantity' : ''}`}
        role="group"
        aria-label={`${t('خرید محصول')}: ${productName}`}
        dir={inCart ? 'ltr' : 'rtl'}
      >
        {/* Keeping this button mounted preserves keyboard focus when adding or removing the last item. */}
        <button
          type="button"
          className={`cart-purchase-button ${inCart ? 'cart-purchase-decrease' : 'cart-purchase-add'}`}
          aria-label={`${firstLabel}: ${productName}`}
          title={`${firstLabel}: ${productName}`}
          disabled={!inCart && (loading || limit === 0)}
          onClick={() => {
            if (inCart) onChange(-1);
            else if (canIncrease) onAdd();
          }}
        >
          {inCart ? <Minus size={20} aria-hidden="true" /> : <>
            {loading
              ? <LoaderCircle className="cart-purchase-spinner" size={19} aria-hidden="true" />
              : <ShoppingBag size={19} aria-hidden="true" />}
            <span>{loading ? t('در حال دریافت موجودی') : limit === 0 ? t('ناموجود') : compact ? t('افزودن به سبد') : t('افزودن به سبد خرید')}</span>
          </>}
        </button>

        {inCart && <>
          <output className="cart-purchase-value" aria-live="polite" aria-atomic="true" dir="rtl">
            <span className="cart-purchase-sr-only">{productName}، </span>
            <span className="cart-purchase-number">{formatFaNumber(count, 0)}</span>
            <small>{t('در سبد')}</small>
            <span className="cart-purchase-sr-only">
              {loading ? t('در حال دریافت موجودی') : count >= limit ? t('به سقف تعداد قابل سفارش رسیده‌اید.') : ''}
            </span>
          </output>
          <button
            type="button"
            className="cart-purchase-button cart-purchase-increase"
            aria-label={`${t('افزایش تعداد')}: ${productName}`}
            title={loading ? t('در حال دریافت موجودی') : count >= limit ? t('به سقف تعداد قابل سفارش رسیده‌اید.') : `${t('افزایش تعداد')}: ${productName}`}
            disabled={!canIncrease}
            onClick={() => { if (canIncrease) onChange(1); }}
          >
            <Plus size={20} aria-hidden="true" />
          </button>
        </>}
      </div>
    </div>
  );
}
