/*
From Uiverse.io by Juanes200122 - https://uiverse.io/Juanes200122/hungry-quail-84
MIT License, Copyright (c) Admin12121, Admin12121 (Admin12121), Juanes200122 (Juan Esteban)
*/
import {CheckCircle2} from 'lucide-react';
import CubeLoader from './cube-loader';
import {TextRoll} from '@/components/core/text-roll';
export default function OrderSuccess(){return <section className="diba-order-success" role="status" dir="rtl"><div className="diba-order-success__check"><CheckCircle2 size={28} aria-hidden="true"/></div><h2><TextRoll>سفارش شما با موفقیت ثبت شد!</TextRoll></h2><p>از خرید شما از دیبارژ سپاسگزاریم.</p><CubeLoader/><p className="diba-order-success__hint">سفارش شما ثبت شده است؛ پرداخت هنوز انجام نشده است. وضعیت سفارش را در حساب کاربری پیگیری کنید.</p></section>}
