import type {Metadata} from 'next';
import {notFound, redirect} from 'next/navigation';
import {currentStaff,allowed} from '../../../../server/staff-access';
import {readOrdersForPrint} from '../../../../server/order-print';
import {formatFaCurrency, formatFaNumber} from '../../../lib/format';
import {MAX_PRINT_LABELS, orderPaymentLabel, parseOrderPrintRequest, recipientAddress, shortOrderId, type AdminOrder, type OrderItem} from '../../../lib/orders';
import PrintControls from './print-controls';
import './print.css';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'چاپ فاکتور و برچسب سفارش | مدیریت دیبارژ',
  robots: {index: false, follow: false, nocache: true, noarchive: true},
  referrer: 'no-referrer',
};

function displayDate(order: AdminOrder) {
  if (!order.createdAt) return order.date;
  const date = new Date(order.createdAt);
  if (Number.isNaN(date.getTime())) return order.date;
  return new Intl.DateTimeFormat('fa-IR', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran'}).format(date);
}

function Invoice({order, storeAddress}: {order: AdminOrder; storeAddress: string}) {
  const subtotal = order.subtotal ?? order.total + (order.discount ?? 0) - (order.shipping ?? 0);
  return <article className="order-invoice" data-invoice-id={order.id}>
    <header className="invoice-header"><div><p className="invoice-brand">دیبارژ</p><h2>{order.isTest ? 'فاکتور سفارش آزمایشی' : 'فاکتور سفارش'}</h2>{storeAddress && <p>{storeAddress}</p>}</div><div className="invoice-identifiers"><strong>سفارش <bdi>#{shortOrderId(order.id)}</bdi></strong><p>{displayDate(order)}</p><span>{order.status ?? 'ثبت شده'}</span></div></header>
    {order.isTest && <p className="invoice-test-note">سفارش آزمایشی — هیچ مبلغ واقعی پرداخت نشده است.</p>}
    <section className="invoice-recipient"><h3>مشخصات گیرنده</h3><div className="invoice-recipient-grid"><p><strong>نام:</strong> {order.recipient?.name || order.customer}</p>{order.recipient?.phone && <p><strong>تلفن گیرنده:</strong> <bdi>{order.recipient.phone}</bdi></p>}<p className="invoice-address"><strong>نشانی:</strong> {recipientAddress(order.recipient) || 'ثبت نشده'}</p>{order.recipient?.delivery?.postal && <p><strong>کد پستی:</strong> <bdi>{order.recipient.delivery.postal}</bdi></p>}</div></section>
    <div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th scope="col">ردیف</th><th scope="col">محصول / شناسه</th><th scope="col">سایز / رنگ</th><th scope="col">تعداد</th><th scope="col">قیمت واحد (تومان)</th><th scope="col">جمع (تومان)</th></tr></thead><tbody>{order.items.map((item, index) => <tr key={`${item.id}-${index}`}><td>{formatFaNumber(index + 1, 0)}</td><td>{item.name || item.id}<small><bdi>{item.id}</bdi></small></td><td>{item.size} / {item.color}</td><td>{formatFaNumber(item.qty, 0)}</td><td>{typeof item.price === 'number' ? formatFaNumber(item.price, 0) : 'ثبت نشده'}</td><td>{typeof item.price === 'number' ? formatFaNumber(item.price * item.qty, 0) : 'ثبت نشده'}</td></tr>)}</tbody></table></div>
    <div className="invoice-bottom"><section className="invoice-payment"><h3>وضعیت پرداخت</h3><p>{orderPaymentLabel(order)}</p>{order.paymentReference && <p>کد پیگیری: <bdi>{order.paymentReference}</bdi></p>}<small>شناسه کامل سفارش: <bdi>{order.id}</bdi></small></section><dl className="invoice-totals"><div><dt>جمع کالاها</dt><dd>{formatFaCurrency(subtotal)}</dd></div><div><dt>تخفیف</dt><dd>{formatFaCurrency(order.discount ?? 0)}</dd></div><div><dt>هزینه ارسال</dt><dd>{formatFaCurrency(order.shipping ?? 0)}</dd></div><div className="invoice-grand-total"><dt>مبلغ کل سفارش</dt><dd>{formatFaCurrency(order.total)}</dd></div></dl></div>
    <footer className="invoice-footnote">مقادیر این فاکتور از اطلاعات ثبت‌شدهٔ سفارش خوانده شده‌اند.{!order.isTest && order.paymentStatus !== 'succeeded' && ' این سند به‌تنهایی تأیید دریافت وجه نیست.'}</footer>
  </article>;
}

function ProductLabel({order, item, unit}: {order: AdminOrder; item: OrderItem; unit: number}) {
  return <article className="order-product-label" data-label-order={order.id}>
    <header><strong>دیبارژ</strong><span>سفارش <bdi>#{shortOrderId(order.id)}</bdi></span>{order.isTest && <span className="label-test">آزمایشی</span>}</header>
    <h2>{item.name || item.id}</h2><p className="product-label-variant"><strong>سایز: {item.size}</strong><strong>رنگ: {item.color}</strong></p><p className="product-label-id">شناسه کالا: <bdi>{item.id}</bdi></p>
    <footer><span>{order.recipient?.name || order.customer}</span><strong>عدد {formatFaNumber(unit, 0)} از {formatFaNumber(item.qty, 0)}</strong></footer>
  </article>;
}

export default async function OrderPrintPage({searchParams}: {searchParams: Promise<Record<string, string | string[] | undefined>>}) {
  const staff = await currentStaff();
  if (!staff) redirect('/admin');
  if (!allowed(staff.role, 'admin/orders', 'GET')) notFound();
  const request = parseOrderPrintRequest(await searchParams);
  if (!request) notFound();
  const data = await readOrdersForPrint(request.ids);
  if (!data) notFound();
  const labelCount = data.orders.reduce((count, order) => count + order.items.reduce((quantity, item) => quantity + item.qty, 0), 0);
  const labelsAllowed = labelCount <= MAX_PRINT_LABELS;
  const invoices = request.kind === 'invoice';
  return <main className={`order-print-document ${invoices ? 'print-invoices' : 'print-labels'}`}>
    <PrintControls title={invoices ? 'پیش‌نمایش فاکتور سفارش‌ها' : 'پیش‌نمایش برچسب محصولات'} count={`${formatFaNumber(data.orders.length, 0)} سفارش${invoices ? '' : ` · ${formatFaNumber(labelCount, 0)} برچسب (یک برچسب برای هر عدد کالا)`}`} canPrint={invoices || labelsAllowed}/>
    {invoices ? data.orders.map(order => <Invoice order={order} storeAddress={data.storeAddress} key={order.id}/>) : !labelsAllowed ? <p className="print-limit-error" role="alert">تعداد برچسب‌ها بیشتر از {formatFaNumber(MAX_PRINT_LABELS, 0)} است. تعداد سفارش‌های انتخابی را کاهش دهید و دوباره چاپ کنید.</p> : <div className="product-label-grid">{data.orders.flatMap(order => order.items.flatMap((item, index) => Array.from({length: item.qty}, (_, unit) => <ProductLabel key={`${order.id}-${index}-${unit}`} order={order} item={item} unit={unit + 1}/>)))}</div>}
  </main>;
}
