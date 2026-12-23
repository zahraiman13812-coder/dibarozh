'use client';

import {useState} from 'react';
import {FileText, Printer, RefreshCw, Tags, Trash2} from 'lucide-react';
import {storeApi} from '../lib/server-api';
import {describeAdminVerification,type AdminVerifyResult,type VerifyFeedback} from '../lib/aq-admin-feedback';
import {formatFaCurrency, formatFaNumber} from '../lib/format';
import {MAX_PRINT_ORDERS, orderStatuses, paymentResultLabels, paymentResult, displayOrderStatus, orderPaymentLabel, canDeleteInvoice, canPurgeTestInvoice, orderPrintUrl, recipientAddress, recipientMethodLabel, shortOrderId, type AdminOrder, type PrintKind} from '../lib/orders';
import './admin-orders.css';

type Props = {orders: AdminOrder[]; onStatus?: (id: string, status: string) => void; canDelete?: boolean; onDeleted?: (id: string) => void};

function PrintLink({ids, kind, children, className = 'outline'}: {ids: string[]; kind: PrintKind; children: React.ReactNode; className?: string}) {
  if (!ids.length || ids.length > MAX_PRINT_ORDERS) return <button type="button" className={className} disabled>{children}</button>;
  return <a className={className} href={orderPrintUrl(ids, kind)} target="_blank" rel="noopener noreferrer">{children}</a>;
}

export default function AdminOrders({orders, onStatus, canDelete=false, onDeleted}: Props) {
  const [loaded, setLoaded] = useState<AdminOrder[] | null>(null);
  const [previousOrders, setPreviousOrders] = useState(orders);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [selection, setSelection] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [verifyingOrder,setVerifyingOrder]=useState<string|null>(null);
  const [verifyFeedback,setVerifyFeedback]=useState<{id:string;feedback:VerifyFeedback}|null>(null);
  const [history,setHistory]=useState<{id:string;events:{event:string;code:string|null;evidence:string|null;created_at:string}[]}|null>(null);
  if (previousOrders !== orders) {
    setPreviousOrders(orders);
    setLoaded(orders);
  }
  const allOrders = loaded ?? orders;
  const search = query.trim().toLocaleLowerCase('fa');
  const filtered = allOrders.filter(order => (!statusFilter || displayOrderStatus(order.status) === statusFilter)
    && (!paymentFilter || paymentResult(order.paymentStatus) === paymentFilter)
    && [order.id, order.customer, order.recipient?.name, order.recipient?.phone, ...order.items.map(item => item.name ?? item.id)].some(value => value?.toLocaleLowerCase('fa').includes(search)));
  const selectedIds = allOrders.filter(order => selection.has(order.id)).map(order => order.id);
  const selectedVisible = filtered.filter(order => selection.has(order.id)).length;

  async function refresh() {
    if (busy) return;
    setBusy('refresh'); setNotice('');
    try { setLoaded(await storeApi<AdminOrder[]>('admin/orders')); setNotice('فهرست سفارش‌ها به‌روز شد.'); }
    catch (error) { setNotice((error as Error).message); }
    finally { setBusy(''); }
  }
  async function changeStatus(order: AdminOrder, status: string) {
    if (busy) return;
    setBusy(order.id); setNotice('');
    try {
      await storeApi('admin/status', 'POST', {id: order.id, status});
      // Reload the authoritative row: cancelling can also change payment and stock state.
      const current = await storeApi<AdminOrder[]>('admin/orders');
      setLoaded(current); onStatus?.(order.id, status); setNotice('وضعیت سفارش ذخیره شد.');
    } catch (error) { setNotice((error as Error).message); }
    finally { setBusy(''); }
  }
  async function resolvePayment(order: AdminOrder, close=false) {
    if (busy || !canDelete || !order.aqState || (order.paymentStatus!=='pending'&&!(order.aqState==='closed'&&order.aqTransaction&&!close))) return;
    const report=(feedback:VerifyFeedback)=>setVerifyFeedback({id:order.id,feedback});
    if (close&&(!order.paymentExpiresAt||new Date(order.paymentExpiresAt).getTime()>Date.now())) {report({tone:'warning',message:'مهلت پرداخت در سایت هنوز تمام نشده است.'});return;}
    if (close && !window.confirm('فقط اگر در پنل آقای پرداخت یا از پشتیبانی درگاه اطمینان گرفته‌اید که این تراکنش نهایی، ناموفق و غیرقابل پرداخت مجدد است، تأیید کنید. موجودی سفارش آزاد می‌شود.')) return;
    const evidence=close?window.prompt('شماره سند یا تیکت تأیید بسته‌شدن قطعی تراکنش در آقای پرداخت (حداقل ۸ کاراکتر؛ بدون اطلاعات کارت)'):undefined;
    if(close&&(!evidence||evidence.trim().length<8))return;
    setBusy(order.id); setNotice(''); setVerifyFeedback(null);setVerifyingOrder(order.id);
    try {
      const result=await storeApi<AdminVerifyResult>('admin/aqayepardakht/resolve','POST',{id:order.id,close,evidence});
      const feedback=describeAdminVerification(result);
      report(feedback);
      try {setLoaded(await storeApi<AdminOrder[]>('admin/orders'));}
      catch {report({...feedback,message:feedback.message+' به‌روزرسانی فهرست ناموفق بود؛ فهرست را دوباره بارگیری کنید.'});}
    } catch (error) {report({tone:'error',message:(error as Error).message});}
    finally {setVerifyingOrder(null);setBusy('');}
  }
  async function recoverPayment(order:AdminOrder) {
    if(busy||!canDelete||!['unknown','closed'].includes(order.aqState??'')||order.aqTransaction)return;
    const transid=window.prompt('شناسه تراکنش را از پنل آقای پرداخت پیدا کنید. مبلغ و شماره فاکتور باید دقیقاً با این سفارش یکسان باشد.');
    if(!transid)return;
    const invoice=window.prompt('شماره فاکتور ثبت‌شده در پنل آقای پرداخت را وارد کنید.');
    const amount=Number(window.prompt('مبلغ ثبت‌شده در پنل آقای پرداخت به تومان، با ارقام انگلیسی'));
    if(invoice!==order.trackingCode||amount!==order.total){setNotice('مبلغ یا شماره فاکتور منطبق نیست.');return;}
    const evidence=window.prompt('شماره سند یا تیکت تطبیق مبلغ و شماره فاکتور (حداقل ۸ کاراکتر)');
    if(!evidence||evidence.trim().length<8)return;
    if(!window.confirm('آیا تطبیق شماره فاکتور، مبلغ و شناسه را در پنل درگاه شخصاً بررسی کرده‌اید؟'))return;
    setBusy(order.id);setNotice('');
    try{await storeApi('admin/aqayepardakht/recover','POST',{id:order.id,transid:transid.trim(),evidence,invoice,amount});await refreshOrders();setNotice('شناسه استعلام شد؛ در صورت دریافت وجه، تأیید مستقل تطبیق مالی برای ارسال لازم است.');}
    catch(error){setNotice((error as Error).message);}finally{setBusy('');}
  }
  async function refreshOrders(){setLoaded(await storeApi<AdminOrder[]>('admin/orders'));}
  async function approveRecovery(order:AdminOrder){
    if(busy||!canDelete||order.aqState!=='recovered_paid_review')return;
    const invoice=window.prompt('شماره فاکتورِ مشاهده‌شده در پنل آقای پرداخت');
    const amount=Number(window.prompt('مبلغ قطعی مشاهده‌شده در پنل، به تومان با ارقام انگلیسی'));
    if(invoice!==order.trackingCode||amount!==order.total){setNotice('شماره فاکتور یا مبلغ منطبق نیست.');return;}
    const evidence=window.prompt('شماره سند تطبیق شناسه تراکنش، مبلغ و فاکتور با پنل (حداقل ۸ کاراکتر)');
    if(!evidence||evidence.trim().length<8||!window.confirm('تأیید می‌کنید این وجه دقیقاً برای همین فاکتور دریافت شده و ارسال کالا مجاز است؟'))return;
    setBusy(order.id);setNotice('');
    try{await storeApi('admin/aqayepardakht/approve','POST',{id:order.id,invoice,amount,evidence});await refreshOrders();setNotice('تطبیق مالی ثبت شد؛ سفارش قابل ارسال است.');}
    catch(error){setNotice((error as Error).message);}finally{setBusy('');}
  }
  async function recordRefund(order:AdminOrder){
    if(busy||!canDelete||!['paid','late_paid','recovered_paid_review'].includes(order.aqState??''))return;
    const reference=window.prompt('مرجع بازپرداخت کامل که قبلاً در پنل درگاه انجام شده (این دکمه وجه منتقل نمی‌کند)');
    if(!reference)return;
    const evidence=window.prompt('سند یا تیکت اثبات بازپرداخت کامل (حداقل ۸ کاراکتر)');
    if(!evidence||evidence.trim().length<8)return;
    if(!window.confirm('تأیید می‌کنید کل مبلغ سفارش واقعاً به مشتری بازپرداخت شده است؟'))return;
    const restock=!order.inventoryReleased&&window.confirm('آیا کالا ارسال نشده یا به انبار سالم برگشته و باید موجودی اضافه شود؟');
    setBusy(order.id);setNotice('');
    try{await storeApi('admin/aqayepardakht/refund','POST',{id:order.id,reference:reference.trim(),amount:order.total,restock,evidence});await refreshOrders();setNotice('سابقه بازپرداخت ثبت شد.');}
    catch(error){setNotice((error as Error).message);}finally{setBusy('');}
  }
  async function seeHistory(order:AdminOrder){
    if(history?.id===order.id){setHistory(null);return;}
    setBusy(order.id);
    try{const events=await storeApi<{event:string;code:string|null;evidence:string|null;created_at:string}[]>('admin/aqayepardakht/events?id='+encodeURIComponent(order.id));setHistory({id:order.id,events});}
    catch(error){setNotice((error as Error).message);}finally{setBusy('');}
  }
  async function deleteInvoice(order: AdminOrder) {
    if (busy || !canDelete || !canDeleteInvoice(order)) return;
    const permanent=canPurgeTestInvoice(order);
    const message=permanent
      ? `سفارش آزمایشی #${shortOrderId(order.id)} برای همیشه از پایگاه داده حذف شود؟ ${order.inventoryReleased?'موجودی قبلاً آزاد شده است.':'موجودی کسرشده این سفارش بازگردانده می‌شود؛ اگر قبلاً دستی موجودی را اصلاح کرده‌اید، تأیید نکنید.'}`
      : `فاکتور سفارش #${shortOrderId(order.id)} از پنل و اسناد چاپی حذف شود؟ سوابق پرداخت و سفارش مشتری محفوظ می‌ماند.`;
    if (!window.confirm(message)) return;
    setBusy(order.id); setNotice('');
    try {
      const result=await storeApi<{ok:boolean;permanent?:boolean}>('admin/orders/delete', 'POST', {id: order.id, permanent});
      setLoaded((previous) => (previous ?? orders).filter(item => item.id !== order.id));
      setSelection(previous => {const next=new Set(previous);next.delete(order.id);return next;});
      onDeleted?.(order.id);
      setNotice(result.permanent?'سفارش آزمایشی برای همیشه حذف شد.':'فاکتور از پنل مدیریت حذف شد.');
    } catch (error) { setNotice((error as Error).message); }
    finally { setBusy(''); }
  }
  function toggle(id: string) {
    setSelection(previous => {const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next;});
  }
  function toggleVisible() {
    setSelection(previous => {
      const next = new Set(previous);
      if (filtered.length && selectedVisible === filtered.length) filtered.forEach(order => next.delete(order.id));
      else filtered.forEach(order => next.add(order.id));
      return next;
    });
  }

  return <section className="panel form admin-orders-panel" aria-label="فهرست و چاپ سفارش‌ها">
    <div className="orders-heading"><div><h2>سفارش‌ها و اسناد چاپی</h2><p>فاکتور و برچسب هر سفارش را جداگانه یا برای چند سفارش انتخاب‌شده آماده کنید.</p></div><button type="button" className="outline" disabled={Boolean(busy)} onClick={refresh}><RefreshCw size={17}/>به‌روزرسانی سفارش‌ها</button></div>
    <div className="orders-filters">
      <label className="diba-floating-field"><input placeholder=" " value={query} onChange={event => setQuery(event.target.value)}/><span className="diba-floating-label">جستجوی سفارش، مشتری یا محصول</span></label>
      <label className="diba-floating-field"><select aria-label="فیلتر وضعیت سفارش" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="">همه وضعیت‌های سفارش</option>{orderStatuses.map(status => <option key={status}>{status}</option>)}</select><span className="diba-floating-label">وضعیت سفارش</span></label>
      <label className="diba-floating-field"><select aria-label="فیلتر وضعیت پرداخت" value={paymentFilter} onChange={event => setPaymentFilter(event.target.value)}><option value="">همه وضعیت‌های پرداخت</option>{Object.entries(paymentResultLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select><span className="diba-floating-label">وضعیت پرداخت</span></label>
    </div>
    <div className="orders-bulk-tools">
      <label className="check"><input type="checkbox" aria-label="انتخاب همه سفارش‌های نمایش‌داده‌شده" checked={filtered.length > 0 && selectedVisible === filtered.length} disabled={!filtered.length} onChange={toggleVisible}/>انتخاب همه نتایج</label>
      <span>{formatFaNumber(selectedIds.length, 0)} سفارش انتخاب شده</span>
      <button type="button" className="textbtn" disabled={!selectedIds.length} onClick={() => setSelection(new Set())}>پاک کردن انتخاب‌ها</button>
      <PrintLink ids={selectedIds} kind="invoice"><Printer size={17}/>چاپ فاکتورهای انتخاب‌شده</PrintLink>
      <PrintLink ids={selectedIds} kind="labels"><Tags size={17}/>چاپ برچسب‌های پستی انتخاب‌شده</PrintLink>
    </div>
    <p className="orders-help">پیش‌نمایش چاپ در صفحهٔ جدید باز می‌شود. در آن صفحه «چاپ / ذخیره PDF» را بزنید. هر نوبت حداکثر {formatFaNumber(MAX_PRINT_ORDERS, 0)} سفارش قابل انتخاب است؛ انتخاب‌های شما با تغییر فیلتر باقی می‌مانند.</p>
    {selectedIds.length > MAX_PRINT_ORDERS && <p role="alert" className="orders-warning">برای چاپ، تعداد انتخاب‌ها را به {formatFaNumber(MAX_PRINT_ORDERS, 0)} سفارش یا کمتر کاهش دهید.</p>}
    <p role="status" aria-live="polite">{notice}</p>
    <p>{formatFaNumber(filtered.length, 0)} سفارش پیدا شد</p>
    {!filtered.length && <div className="orders-empty">سفارشی مطابق این جستجو و فیلترها وجود ندارد.</div>}
    <div className="orders-list">{filtered.map(order => {
      const pending = order.paymentStatus === 'pending';
      const isGateway = Boolean(order.externalPayment);
      const terminal = order.aqState==='recovered_paid_review' || (isGateway && pending) || ['failed', 'cancelled', 'expired', 'refunded'].includes(order.paymentStatus ?? '');
      return <article className="admin-order-card" key={order.id} data-order-id={order.id}>
        <header className="order-card-heading"><label className="check"><input type="checkbox" aria-label={`انتخاب سفارش ${shortOrderId(order.id)}`} checked={selection.has(order.id)} onChange={() => toggle(order.id)}/><strong>سفارش <bdi>#{shortOrderId(order.id)}</bdi></strong></label><span>{order.date}</span>{order.isTest && <span className="order-test-badge">آزمایشی</span>}<strong className="order-total">{formatFaCurrency(order.total)}</strong></header>
        <div className="order-card-content"><div><p><strong>{order.recipient?.name || order.customer}</strong></p><p className="order-identity"><bdi>{order.customer}</bdi>{order.recipient?.phone && <> · <bdi>{order.recipient.phone}</bdi></>}</p><p>روش دریافت: {recipientMethodLabel(order.recipient)}</p>{recipientAddress(order.recipient) && <p>{recipientAddress(order.recipient)}</p>}<p className={`order-payment-label payment-${order.paymentStatus ?? 'legacy'}`}>{orderPaymentLabel(order)}</p>{order.trackingCode && <small>کد پیگیری سفارش: <bdi>{order.trackingCode}</bdi></small>}{order.paymentReference && <small>کد پیگیری: <bdi>{order.paymentReference}</bdi></small>}</div>
          <label className="diba-floating-field"><select aria-label={`وضعیت سفارش ${order.id}`} value={displayOrderStatus(order.status)} disabled={Boolean(busy) || order.status === 'لغو شده' || (order.status === 'تحویل شده' && !order.isTest) || terminal} onChange={event => changeStatus(order, event.target.value)}>{!displayOrderStatus(order.status)&&<option value="" disabled hidden>—</option>}{orderStatuses.map(status => <option key={status} disabled={(isGateway && status==='لغو شده') || (pending && status !== 'لغو شده') || (order.status === 'تحویل شده' && !['تحویل شده', 'لغو شده'].includes(status))}>{status}</option>)}</select><span className="diba-floating-label">وضعیت سفارش</span></label>
        </div>
        <ul className="order-item-list">{order.items.map((item, index) => <li key={`${item.id}-${index}`}><span>{item.name || item.id}</span><small>{item.size} · {item.color} · {formatFaNumber(item.qty, 0)} {item.kind==='wholesale'?'جین':'عدد'}{item.packDescription&&` · ${item.packDescription}`}</small>{typeof item.price === 'number' && <strong>{formatFaCurrency(item.price * item.qty)}</strong>}</li>)}</ul>
        {order.aqState==="unknown"&&<p role="alert">نتیجه ساخت درگاه نامشخص است؛ شماره فاکتور را در پنل درگاه تطبیق دهید.</p>}{order.aqState==="late_paid"&&<p role="alert">پرداخت دیرهنگام؛ ارسال ممنوع، نیازمند بازپرداخت یا بررسی مالی.</p>}{order.aqState==="recovered_paid_review"&&<p role="alert">وجه تأیید شده اما تعلق آن به این فاکتور باید در پنل درگاه جداگانه تطبیق داده شود؛ ارسال ممنوع.</p>}{order.aqState==="creating"&&<p>در حال ایجاد تراکنش</p>}{order.aqState==="refunded"&&<p>بازپرداخت ثبت شده است.</p>}{order.aqTransaction&&<p>شناسه آقای پرداخت: <bdi>{order.aqTransaction}</bdi></p>}
        <footer className="order-card-actions">{canDelete&&pending&&order.aqState&&order.aqState!=="creating"&&<>{order.aqTransaction?<button type="button" className="outline" disabled={Boolean(busy)} onClick={()=>resolvePayment(order)}>{verifyingOrder===order.id?"در حال استعلام…":"استعلام پرداخت"}</button>:<button type="button" className="outline" disabled={Boolean(busy)} onClick={()=>recoverPayment(order)}>بازیابی شناسه از پنل درگاه</button>}<button type="button" className="outline" disabled={Boolean(busy)} onClick={()=>resolvePayment(order,true)}>تعیین تکلیف پرداخت ناموفق</button></>}{canDelete&&order.aqState==="closed"&&order.aqTransaction&&<button type="button" className="outline" disabled={Boolean(busy)} onClick={()=>resolvePayment(order)}>{verifyingOrder===order.id?"در حال استعلام…":"استعلام دیرهنگام"}</button>}{canDelete&&order.aqState==="closed"&&!order.aqTransaction&&<button type="button" className="outline" disabled={Boolean(busy)} onClick={()=>recoverPayment(order)}>تطبیق وجه دیرهنگام از پنل درگاه</button>}{canDelete&&order.aqState==="recovered_paid_review"&&<button type="button" className="outline" disabled={Boolean(busy)} onClick={()=>approveRecovery(order)}>تأیید تطبیق مالی برای ارسال</button>}{canDelete&&order.aqState&&<button type="button" className="outline" disabled={Boolean(busy)} onClick={()=>seeHistory(order)}>سوابق عملیات پرداخت</button>}{canDelete&&["paid","late_paid","recovered_paid_review"].includes(order.aqState??"")&&<button type="button" className="outline" disabled={Boolean(busy)} onClick={()=>recordRefund(order)}>ثبت بازپرداخت انجام‌شده</button>}<PrintLink ids={[order.id]} kind="invoice"><FileText size={17}/>مشاهده فاکتور</PrintLink><PrintLink ids={[order.id]} kind="invoice"><Printer size={17}/>چاپ فاکتور</PrintLink><PrintLink ids={[order.id]} kind="labels"><Tags size={17}/>چاپ برچسب پستی</PrintLink>{canDelete&&<button type="button" className="outline invoice-delete-button" disabled={Boolean(busy)||!canDeleteInvoice(order)} title={canDeleteInvoice(order)?'حذف فاکتور':'پس از تحویل یا لغو سفارش و تعیین تکلیف پرداخت قابل حذف است.'} onClick={()=>deleteInvoice(order)}><Trash2 size={17}/>{canPurgeTestInvoice(order)?'حذف سفارش آزمایشی':'حذف فاکتور'}</button>}</footer>
        <div className="order-verify-feedback" role="status" aria-live="polite">
          {verifyingOrder===order.id&&!verifyFeedback&&<p className="verify-warning">در حال بررسی وضعیت پرداخت؛ لطفاً صبر کنید…</p>}
          {verifyFeedback?.id===order.id&&<p className={'verify-'+verifyFeedback.feedback.tone}>{verifyFeedback.feedback.message}</p>}
        </div>
        {history?.id===order.id&&<div className="order-item-list"><h4>سوابق عملیات پرداخت</h4>{history.events.length?history.events.map((entry,i)=><p key={i}><bdi>{entry.event} {entry.code||""}</bdi> · {new Date(entry.created_at).toLocaleString("fa-IR")}{entry.evidence&&<> · {entry.evidence}</>}</p>):<p>سابقه ثبت‌شده در نسخه جدید وجود ندارد.</p>}</div>}
      </article>;
    })}</div>
  </section>;
}
