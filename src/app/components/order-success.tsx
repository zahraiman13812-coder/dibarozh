
import {CheckCircle2} from 'lucide-react';
import {TextRoll} from '@/components/core/text-roll';

export default function OrderSuccess(){
  return (
    <section className="diba-order-success" role="status" dir="rtl">
      <div className="diba-order-success__check">
        <CheckCircle2 size={28} aria-hidden="true"/>
      </div>
      <h2><TextRoll>سفارش شما با موفقیت ثبت شد!</TextRoll></h2>
      <p>از خرید شما از دیبارژ سپاسگزاریم.</p>
      <p className="diba-order-success__hint">
        سفارش شما ثبت شده است؛ پرداخت هنوز انجام نشده است.
        وضعیت سفارش را در حساب کاربری پیگیری کنید.
      </p>
    </section>
  );
}
