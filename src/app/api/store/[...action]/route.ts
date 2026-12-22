import {admit} from '@/server/aq-admission.mjs';
import {checkoutIntent} from '@/server/aq-intent.mjs';
import {aqEnabled,assertAqAmount,claimAqSlot,logAqCreation,finishAqCreation,adminResolveAq,adminRecoverAq,adminApproveAqRecovery,adminRefundAq,cancelCustomerAq} from '@/server/aqayepardakht';
import {supportMessages,sendSupportMessage,supportInbox,customerSupportUnread,markSupportRead,supportPendingCount,deleteSupportMessage} from '../../../../server/support-chat';
import {asciiDigits} from '../../../lib/phone.mjs';
import {isoFromJalali,validExpense} from '../../../lib/admin-finance.mjs';
import {validInitialStock} from '../../../lib/initial-stock.mjs';
import type {CatalogProduct} from '../../../lib/catalog';
import {allocateTrackingCode,orderShape,type OrderRow,expirePendingPayments,getCustomerPayment,completeTestPayment,updateOrderStatus,startTestShopping} from '../../../../server/payments';
import {validDeliveryMethodId} from '../../../lib/cart-delivery.mjs';
import {canTestCheckout} from '../../../../server/test-checkout.mjs';
import {getSeo,saveSeo} from '../../../../server/seo';
import {visibleCatalog,categoriesCoverCatalog} from '../../../lib/category-visibility.mjs';
import {publicSiteContent,catalogFallback} from '../../../../server/storefront';
import {isRecord,isUuid,validSiteContent,cleanSiteContent,validProductDetails,validShipping,validRecipient,cleanDelivery,cleanCustomerData} from '../../../../server/validation.mjs';
import {RequestProblem,readJsonBody,isSameOrigin} from '../../../../server/http';
import {listMedia,uploadMedia} from '../../../../server/media';
import {calculateOrder,defaultShipping} from '../../../../server/pricing';
import {requestOtp,verifyOtp,OtpError,normalizePhone} from '../../../../server/customer-otp';
import {validWholesalePacks,isWholesaleItem} from '../../../lib/wholesale-packs.mjs';
import {replacePacks,savePacks} from '../../../../server/wholesale-stock';
import {NextRequest,NextResponse} from 'next/server';
import {randomUUID,createHash} from 'node:crypto';
import {db,readDocument,writeDocument} from '../../../../server/db';
import {clearSession,equal,loginAttempt,passwordHash,session,setSession,verifyPassword} from '../../../../server/auth';
import {currentStaff,allowed} from '../../../../server/staff-access';
import {deleteAdminInvoice,visibleAdminInvoiceSql} from '../../../../server/order-invoice-delete';
import {cats,sizesForInventory} from '../../../lib/catalog';
import {validProduct} from '../../../lib/catalog-tools.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';

const ok=(v:unknown)=>NextResponse.json(v,{headers:{'Cache-Control':'no-store'}});
const fail=(error:string,status=400)=>NextResponse.json({error},{status,headers:{'Cache-Control':'no-store'}});
const str=(v:unknown,n=200)=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
const catalog=()=>readDocument('catalog',catalogFallback());
const publishedCatalog=async()=>visibleCatalog(await catalog(),(await readDocument<{categoryItems?:{id:string;active?:boolean}[]}>('content',{})).categoryItems??[]);
type CustomerRow={email:string;phone:string|null;profile:{name?:string;phone?:string;address?:string}};
async function handle(req:NextRequest,{params}:{params:Promise<{action:string[]}>}){
 const action=(await params).action.join('/'),get=req.method==='GET';
 const gate=!get&&['customer/order','customer/orders/cancel'].includes(action)?'order':!get&&action==='customer/quote'?'quote':null;
 const release=gate?admit(gate):null;
 if(gate&&!release)return NextResponse.json({error:'سامانه مشغول است؛ چند ثانیه دیگر تلاش کنید.'},{status:429,headers:{'Retry-After':'5','Cache-Control':'no-store'}});
 try{
 if(!get&&!isSameOrigin(req,req.nextUrl.origin))return fail('درخواست نامعتبر',403);
 if(action==='admin/media'){
  const staff=await currentStaff();if(!staff)return fail('ابتدا وارد پنل شوید.',401);if(!allowed(staff.role,'admin/media',req.method))return fail('دسترسی مجاز نیست.',403);
  return ok(get?await listMedia():await uploadMedia(req));
 }
 const parsed=get?{}:await readJsonBody(req,gate?65536:undefined,gate?5000:undefined);
 if(!isRecord(parsed)&&!(action==='admin/catalog'&&Array.isArray(parsed)))return fail('ساختار درخواست معتبر نیست.');
 const body=parsed as Awaited<ReturnType<NextRequest['json']>>;
 if(get&&action==='health'){
  const schemaChecks=[
   'SELECT key,value FROM shop_documents LIMIT 0',
   'SELECT id,phone,phone_verified,email_verified,is_test FROM shop_customers LIMIT 0',
   'SELECT id,code_hash,account_id FROM shop_customer_otp LIMIT 0',
   'SELECT id,mime_type,width,height,size,digest,data FROM shop_media LIMIT 0',
   'SELECT id,subtotal,shipping,client_request_id,request_hash,is_test,payment_status,payment_reference,tracking_code,payment_expires_at,paid_at,inventory_released,aq_transid,aq_checked_at,aq_state,aq_operation,aq_next_check,aq_recovery_only,aq_closed_at,aq_intent_hash,aq_refund_restock FROM shop_orders LIMIT 0',
   'SELECT product_id,size,color,quantity FROM shop_inventory LIMIT 0',
   'SELECT purpose,slot,token,lease_until FROM shop_aq_gateway_slots LIMIT 0',
   'SELECT order_id,event,code FROM shop_aq_events LIMIT 0',
   'SELECT id,token,lease_until,last_errors FROM shop_aq_poll_control LIMIT 0',
   'SELECT code,percent,active,expires_at FROM shop_coupons LIMIT 0',
   'SELECT customer_id,value FROM shop_customer_data LIMIT 0',
   'SELECT id,status FROM shop_reviews LIMIT 0',
   'SELECT id,status FROM shop_wholesale_requests LIMIT 0',
   'SELECT id,customer_id,sender,body,created_at,customer_read_at,deleted_at FROM shop_support_messages LIMIT 0',
   'SELECT id,customer_id,sender,created_at,deleted_at FROM shop_support_deletions LIMIT 0',
  ];
  for(const sql of schemaChecks)await db().query(sql);
  return ok({ok:true,database:'ready'});
 }
 if(get&&action==='wholesale/packs'){await expirePendingPayments();const packs=await readDocument<Record<string,{enabled:boolean;units:number;stock:number;price:number;description:string}>>('wholesale_packs',{});const visibleIds=new Set((await publishedCatalog()).map(p=>p.id));return ok(Object.fromEntries(Object.entries(packs).filter(([id,p])=>p.enabled&&visibleIds.has(id))));}
 if(get&&action==='contact'){const c=await readDocument<Record<string,unknown>>('store_contact',{});return ok(c.published===true?{published:true,address:c.address||'',google:c.google||'',neshan:c.neshan||'',balad:c.balad||''}:{published:false});}
 if(get&&action==='catalog')return ok(await publishedCatalog());
 if(get&&action==='shipping')return ok(await readDocument('shipping_settings',defaultShipping));
 if(get&&action==='content'){const saved=await readDocument<Record<string,unknown>>('content',{});return ok(publicSiteContent(saved));}
 if(get&&action==='stock'){await expirePendingPayments();const ids=new Set((await publishedCatalog()).map(p=>p.id));return ok((await db().query('SELECT product_id,size,color,quantity FROM shop_inventory')).rows.filter(row=>ids.has(row.product_id)));}
 if(action==='admin/login'&&!get){const saved=(await db().query("SELECT value FROM shop_documents WHERE key='admin_password_hash'")).rows[0]?.value as string|undefined;const password=process.env.ADMIN_PASSWORD;if(!saved&&(!password||password.length<12))return fail('رمز مدیر هنوز تنظیم نشده است.',503);if(!await loginAttempt('admin'))return fail('تعداد تلاش بیش از حد',429);if(!str(body.password,512)||!(saved?verifyPassword(body.password,saved):!!password&&equal(body.password,password)))return fail('رمز نامعتبر',401);await db().query("DELETE FROM shop_login_limits WHERE key='admin'");await setSession('admin','admin');return ok({ok:true});}
 if(action==='admin/staff-login'&&!get)return fail('ورود مستقل کارکنان غیرفعال است؛ ابتدا با حساب مشتری وارد شوید.',403);
 if(!get&&['customer/otp/request','customer/otp/verify','customer/otp/link-request','customer/otp/link-verify'].includes(action)){const linking=action.includes('link-');const account=linking?await session('customer'):null;if(linking&&!account)return fail('ابتدا وارد حساب شوید.',401);try{if(action.endsWith('request'))return ok(await requestOtp(body.channel,body.identifier,account));const id=await verifyOtp(body.challenge,body.code,account);await setSession('customer',id);return ok({ok:true});}catch(e){if(e instanceof OtpError)return fail(e.message,e.status);throw e;}}
 if(action.startsWith('admin/')){const staff=await currentStaff();if(!staff)return fail('ابتدا وارد پنل شوید.',401);if(!allowed(staff.role,action,req.method))return fail('دسترسی مجاز نیست.',403);
 if(action==='admin/seo'){return ok(get?await getSeo():await saveSeo(body));}
 if(action==='admin/security-status'&&get){await db().query('SELECT 1');return ok({https:process.env.SITE_URL?.startsWith('https://')===true,sessionSecret:(process.env.SESSION_SECRET||'').length>=32,production:process.env.NODE_ENV==='production',testDisabled:!canTestCheckout(true),database:true});}
 if(action==='admin/staff'&&get)return ok((await db().query(`SELECT r.customer_id AS id,c.phone AS username,r.role,r.active,r.granted_at AS created_at
 FROM shop_customer_staff_roles r JOIN shop_customers c ON c.id=r.customer_id ORDER BY r.granted_at DESC`)).rows);
 if(action==='admin/staff'&&!get){
  const identifier=normalizePhone(body.identifier);
  if(!identifier||!['products','warehouse','support','site_admin'].includes(body.role))return fail('شماره موبایل مشتری و نقش معتبر الزامی است.');
  const customer=await db().query(`SELECT id FROM shop_customers WHERE phone=$1 AND phone_verified=true AND NOT is_test LIMIT 1`,[identifier]);
  if(!customer.rowCount)return fail('مشتری تأییدشده‌ای با این شماره یافت نشد. ابتدا باید با موبایل در فروشگاه ثبت‌نام کرده باشد.',404);
  await db().query(`INSERT INTO shop_customer_staff_roles(customer_id,role,active) VALUES($1,$2,true)
  ON CONFLICT(customer_id) DO UPDATE SET role=EXCLUDED.role,active=true`,[customer.rows[0].id,body.role]);
  return ok({ok:true});
 }
 if(action==='admin/staff/delete'&&!get){if(!isUuid(body.id))return fail('شناسه نامعتبر است.');const result=await db().query('DELETE FROM shop_customer_staff_roles WHERE customer_id=$1 RETURNING customer_id',[body.id]);return result.rowCount?ok({ok:true}):fail('دسترسی یافت نشد.',404);}
 if(action==='admin/staff/enable'&&!get){if(!isUuid(body.id))return fail('شناسه نامعتبر است.');const result=await db().query('UPDATE shop_customer_staff_roles SET active=true WHERE customer_id=$1 RETURNING customer_id',[body.id]);return result.rowCount?ok({ok:true}):fail('دسترسی یافت نشد.',404);}
 if(action==='admin/staff/disable'&&!get){if(!isUuid(body.id))return fail('شناسه نامعتبر است.');await db().query('UPDATE shop_customer_staff_roles SET active=false WHERE customer_id=$1',[body.id]);return ok({ok:true});}
 if(action==='admin/support/pending'&&get)return ok(await supportPendingCount());
 if(action==='admin/support'&&get)return ok(await supportInbox(req.nextUrl.searchParams.get('page')));
 if(action==='admin/support/messages/delete'&&!get){if(!isUuid(body.customerId))return fail('شناسه مشتری نامعتبر است.');return ok(await deleteSupportMessage(body.customerId,body.messageId));}
 if(action==='admin/support/messages'){const target=get?req.nextUrl.searchParams.get('customer'):body.customerId;if(typeof target!=='string'||!isUuid(target))return fail('شناسه مشتری نامعتبر است.');return ok(get?await supportMessages(target,req.nextUrl.searchParams.get('before'),req.nextUrl.searchParams.get('from')):await sendSupportMessage(target,'staff',body.body));}
 if(action==='admin/wholesale-packs'&&get)return ok(await readDocument('wholesale_packs',{}));
 if(action==='admin/wholesale-packs'&&!get){if(!validWholesalePacks(body.expected)||!validWholesalePacks(body.packs))return fail('تنظیمات جین نامعتبر است.');const ids=new Set((await catalog()).map(p=>p.id));if(Object.keys(body.packs).some(id=>!ids.has(id)))return fail('محصول نامعتبر است.');return ok(await replacePacks(body.expected,body.packs));}
 if(action==='admin/shipping'&&get)return ok(await readDocument('shipping_settings',defaultShipping));
 if(action==='admin/shipping'&&!get){if(!validShipping(body))return fail('تعرفه نامعتبر');await writeDocument('shipping_settings',{fee:body.fee,freeAbove:body.freeAbove,description:body.description,postEnabled:body.postEnabled!==false,pickupEnabled:body.pickupEnabled!==false,pickupDescription:body.pickupDescription||'',pickupAddress:body.pickupAddress||'',customMethods:(body.customMethods??[]).map((m:{id:string;name:string;fee:number;freeAbove:number;description:string})=>({id:m.id,name:m.name.trim(),fee:m.fee,freeAbove:m.freeAbove,description:m.description}))});return ok({ok:true});}
 if(action==='admin/alerts'&&get)return ok((await db().query('SELECT a.id,a.product_id,a.kind,a.created_at,c.email,c.phone FROM shop_alerts a JOIN shop_customers c ON c.id=a.customer_id ORDER BY a.created_at DESC LIMIT 1000')).rows);
 if(action==='admin/logout'&&!get){await clearSession('admin');await clearSession('customer');return ok({ok:true});}
 if(action==='admin/session'&&get)return ok({ok:true,role:staff.role,username:staff.username,permissions:staff.role==='owner'?['*']:undefined});
 // The old administrative test-shopping action is not available on the live site.
 if(action==='admin/test-shopping'&&!get){if(!canTestCheckout(true))return fail('این بخش حذف شده است.',404);return ok(await startTestShopping());}
 if(action==='admin/contact'&&get){const saved=await readDocument<Record<string,unknown>>('store_contact',{});const legacy=await readDocument<Record<string,unknown>>('content',{});return ok({address:typeof saved.address==='string'?saved.address:typeof legacy.address==='string'?legacy.address:'',published:saved.published===true,google:saved.google||'',neshan:saved.neshan||'',balad:saved.balad||''});}
 if(action==='admin/contact'&&!get){if(!body||typeof body.address!=='string'||body.address.length>1000)return fail('اطلاعات تماس نامعتبر است.');const maps=['google','neshan','balad'] as const;for(const key of maps){const value=body[key];if(value!==undefined&&value!==''){if(typeof value!=='string'||value.length>2000)return fail('پیوند مسیریاب نامعتبر است.');try{const u=new URL(value);const hosts=key==='google'?['google.com','www.google.com','maps.google.com','maps.app.goo.gl','goo.gl']:key==='neshan'?['neshan.org','www.neshan.org','map.neshan.org','nshn.ir']:['balad.ir','www.balad.ir'];if(u.protocol!=='https:'||u.username||u.password||!hosts.includes(u.hostname))return fail('پیوند مسیریاب نامعتبر است.');}catch{return fail('پیوند مسیریاب نامعتبر است.');}}}const contact={address:body.address.trim(),published:body.published===true,google:body.google||'',neshan:body.neshan||'',balad:body.balad||''};await writeDocument('store_contact',contact);return ok({ok:true});}
 if(action==='admin/password'&&!get){if(!await loginAttempt('admin-password'))return fail('تعداد تلاش بیش از حد',429);if(!str(body.currentPassword,128)||!str(body.newPassword,128)||body.newPassword.length<12)return fail('رمز جدید باید حداقل ۱۲ کاراکتر باشد.');const saved=(await db().query("SELECT value FROM shop_documents WHERE key='admin_password_hash'")).rows[0]?.value as string|undefined;const env=process.env.ADMIN_PASSWORD;if(!(saved?verifyPassword(body.currentPassword,saved):!!env&&equal(body.currentPassword,env)))return fail('رمز فعلی صحیح نیست.',401);await writeDocument('admin_password_hash',passwordHash(body.newPassword));await db().query("DELETE FROM shop_login_limits WHERE key='admin-password'");await setSession('admin','admin');return ok({ok:true});}
 if(action==='admin/stock'&&get){await expirePendingPayments();return ok((await db().query('SELECT product_id,size,color,quantity FROM shop_inventory')).rows);}
 if(action==='admin/catalog'&&get)return ok(await catalog());
 if(action==='admin/catalog'&&!get){
  const client=await db().connect();
  try{
   await client.query('BEGIN');
   await client.query("SELECT pg_advisory_xact_lock(hashtext('diba-catalog-categories'))");
   const savedContent=(await client.query("SELECT value FROM shop_documents WHERE key='content'")).rows[0]?.value as {categoryItems?:{id:string}[]}|undefined;

  const allowedCategories=savedContent?.categoryItems?.map(c=>c.id)??cats.map(c=>c[0]);
  if(Array.isArray(body)){
   if(body.length>2000||!body.every(p=>validProduct(p,allowedCategories)&&validProductDetails(p))||new Set(body.map(p=>p.id)).size!==body.length){await client.query('ROLLBACK');return fail('محصول نامعتبر');}
   await client.query("INSERT INTO shop_documents(key,value) VALUES('catalog',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()",[JSON.stringify(body)]);await client.query('COMMIT');return ok({ok:true});
  }
  // Product creation and its initial inventory are committed together, never overwrite existing stock.
  const product=body.product as CatalogProduct;
  if(!validProduct(product,allowedCategories)||!validProductDetails(product)||!validInitialStock(body.inventory,sizesForInventory(product))){await client.query('ROLLBACK');return fail('محصول یا موجودی اولیه نامعتبر است.');}
   await client.query("INSERT INTO shop_documents(key,value) VALUES('catalog',$1::jsonb) ON CONFLICT(key) DO NOTHING",[JSON.stringify(catalogFallback())]);
   const current=(await client.query("SELECT value FROM shop_documents WHERE key='catalog' FOR UPDATE")).rows[0].value as CatalogProduct[];
   if(current.length>=2000||current.some(p=>p.id===product.id)){await client.query('ROLLBACK');return fail('محصول قبلاً ثبت شده یا ظرفیت محصولات تکمیل است.',409);}
   const next=[...current,product];
   await client.query("UPDATE shop_documents SET value=$1::jsonb,updated_at=now() WHERE key='catalog'",[JSON.stringify(next)]);
   for(const row of body.inventory)await client.query('INSERT INTO shop_inventory(product_id,size,color,quantity) VALUES($1,$2,$3,$4)',[product.id,row.size,row.color.trim(),row.quantity]);
   await client.query('COMMIT');return ok(next);
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 }
 if(action==='admin/content'&&!get){if(!validSiteContent(body))return fail('محتوا نامعتبر است؛ متن، تصویر یا پیوند شبکه اجتماعی را بررسی کنید.');const client=await db().connect();try{await client.query('BEGIN');await client.query("SELECT pg_advisory_xact_lock(hashtext('diba-catalog-categories'))");const documents=await client.query("SELECT key,value FROM shop_documents WHERE key IN ('content','catalog')");const values=Object.fromEntries(documents.rows.map(row=>[row.key,row.value]));const previous=values.content??{};const next=cleanSiteContent(body);const categories=body.categoryItems??previous.categoryItems??cats.map(c=>({id:c[0]}));if(!categoriesCoverCatalog(values.catalog??catalogFallback(),categories)){await client.query('ROLLBACK');return fail('ابتدا محصولات دسته حذف‌شده را به دسته دیگری منتقل کنید.',409);}if(body.categoryItems===undefined&&previous.categoryItems)next.categoryItems=previous.categoryItems;await client.query("INSERT INTO shop_documents(key,value) VALUES('content',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()",[JSON.stringify(next)]);await client.query('COMMIT');return ok({ok:true});}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}}
 if(action==='admin/orders'&&get){await expirePendingPayments();return ok((await db().query<OrderRow>(`SELECT o.* FROM shop_orders o WHERE ${visibleAdminInvoiceSql} ORDER BY CASE WHEN o.aq_state IN ('unknown','late_paid','recovered_paid_review') OR (o.aq_state='closed' AND o.aq_transid IS NULL) THEN 0 WHEN o.aq_state IS NOT NULL AND o.payment_status='pending' THEN 1 ELSE 2 END,o.created_at DESC LIMIT 1000`)).rows.map(orderShape));}
 if(action==='admin/orders/delete'&&req.method==='POST')return ok(await deleteAdminInvoice(body.id,body.permanent));
 if(action==='admin/aqayepardakht/resolve'&&req.method==='POST')return ok(await adminResolveAq(body.id,body.close===true,body.evidence));
 if(action==='admin/aqayepardakht/recover'&&req.method==='POST')return ok(await adminRecoverAq(body.id,body.transid,body.evidence,body.invoice,body.amount));
 if(action==='admin/aqayepardakht/approve'&&req.method==='POST')return ok(await adminApproveAqRecovery(body.id,body.invoice,body.amount,body.evidence));
 if(action==='admin/aqayepardakht/refund'&&req.method==='POST')return ok(await adminRefundAq(body.id,body.reference,body.amount,body.restock===true,body.evidence));
 if(action==='admin/aqayepardakht/attention'&&get){
  const rows=await db().query("SELECT id,tracking_code,aq_state,aq_transid,aq_last_code,created_at,payment_expires_at,aq_next_check FROM shop_orders WHERE aq_state IN ('unknown','late_paid','creating','recovered_paid_review') OR (aq_state='ready' AND payment_status='pending' AND payment_expires_at<=now()) ORDER BY created_at LIMIT 200");
  return ok(rows.rows);
 }
 if(action==='admin/aqayepardakht/ledger'&&get){
  const cash=await db().query(`SELECT month,sum(received)::text AS received,sum(refunded)::text AS refunded FROM (
    SELECT date_trunc('month',paid_at AT TIME ZONE 'Asia/Tehran')::date AS month,total AS received,0 AS refunded FROM shop_orders WHERE aq_state IS NOT NULL AND paid_at>=now()-interval '12 months'
    UNION ALL SELECT date_trunc('month',aq_refunded_at AT TIME ZONE 'Asia/Tehran')::date AS month,0,total FROM shop_orders WHERE aq_state='refunded' AND aq_refunded_at>=now()-interval '12 months'
   ) AS cash GROUP BY month ORDER BY month DESC`);
  const attention=await db().query(`SELECT aq_state,count(*)::int AS orders,sum(total)::text AS total FROM shop_orders WHERE aq_state IN ('late_paid','recovered_paid_review','unknown','creating') OR (aq_state='ready' AND payment_expires_at<=now()) GROUP BY aq_state`);
  const worker=await db().query('SELECT last_started_at,last_finished_at,last_errors FROM shop_aq_poll_control WHERE id');
  return ok({months:cash.rows,attention:attention.rows,worker:worker.rows[0]});
 }
 if(action==='admin/aqayepardakht/events'&&get){
  const target=req.nextUrl.searchParams.get('id');if(!isUuid(target))return fail('شناسه سفارش نامعتبر است.');
  return ok((await db().query("SELECT event,code,evidence,created_at FROM shop_aq_events WHERE order_id=$1 ORDER BY id DESC LIMIT 100",[target])).rows);
 }
 if(action==='admin/status'&&!get)return ok(await updateOrderStatus(body.id,body.status));
 if(action==='admin/customers'&&get)return ok((await db().query<CustomerRow>('SELECT coalesce(c.email,c.phone) AS email,c.phone, coalesce(d.value,\'{}\'::jsonb) AS profile FROM shop_customers c LEFT JOIN shop_customer_data d ON d.customer_id=c.id ORDER BY c.created_at DESC LIMIT 1000')).rows.map(r=>({email:r.email,name:r.profile.name||'',phone:r.phone||r.profile.phone||'',address:r.profile.address||''})));
 if(action==='admin/inventory'&&!get){const p=(await catalog()).find(p=>p.id===body.product_id);if(!p||!sizesForInventory(p).includes(body.size)||typeof body.color!=='string'||!body.color.trim()||body.color.length>60||!Number.isInteger(body.quantity)||body.quantity<0||body.quantity>1000000)return fail('موجودی نامعتبر');await db().query('INSERT INTO shop_inventory(product_id,size,color,quantity) VALUES($1,$2,$3,$4) ON CONFLICT(product_id,size,color) DO UPDATE SET quantity=excluded.quantity',[body.product_id,body.size,body.color.trim(),body.quantity]);return ok({ok:true});}
 // Deleting an inventory variant must not lose units reserved by an unfinished order.
 if(action==='admin/inventory/delete'&&!get){
  if(!str(body.product_id,200)||!str(body.size,40)||!str(body.color,60)||!Number.isInteger(body.quantity)||body.quantity<0)return fail('موجودی نامعتبر است.');
  const client=await db().connect();
  try{
   await client.query('BEGIN');
   const keys=[body.product_id,body.size,body.color];
   const stock=await client.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3 FOR UPDATE',keys);
   if(!stock.rowCount)throw new RequestProblem('این موجودی قبلاً حذف شده است.',404);
   if(stock.rows[0].quantity!==body.quantity)throw new RequestProblem('موجودی تغییر کرده است. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.',409);
   // Checkout updates this same row before creating its order. Check in a separate
   // statement after locking so a concurrent checkout cannot leave a hidden reservation.
   const outstanding=await client.query(`SELECT 1 FROM shop_orders o
    WHERE NOT o.inventory_released AND (o.payment_status='pending' OR
      (o.blu_id IS NULL AND (o.status NOT IN ('لغو شده','تحویل شده') OR (o.is_test AND o.status='تحویل شده'))))
    AND EXISTS (SELECT 1 FROM jsonb_array_elements(o.items) AS line(item)
      WHERE item->>'id'=$1 AND item->>'size'=$2 AND item->>'color'=$3
        AND coalesce(item->>'kind','retail')<>'wholesale') LIMIT 1`,keys);
   if(outstanding.rowCount)throw new RequestProblem('این ترکیب در سفارش دارای احتمال برگشت موجودی است. ابتدا وضعیت سفارش را نهایی کنید.',409);
   await client.query('DELETE FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3',keys);
   await client.query('COMMIT');return ok({ok:true});
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 }
 if(action==='admin/coupons'&&get)return ok((await db().query('SELECT * FROM shop_coupons ORDER BY code')).rows);
 if(action==='admin/coupons'&&!get){if(typeof body.code!=='string'||!/^[A-Z0-9_-]{3,30}$/.test(body.code)||!Number.isInteger(body.percent)||body.percent<1||body.percent>90||typeof body.active!=='boolean')return fail('کد تخفیف نامعتبر');await db().query('INSERT INTO shop_coupons(code,percent,active) VALUES($1,$2,$3) ON CONFLICT(code) DO UPDATE SET percent=excluded.percent,active=excluded.active',[body.code,body.percent,body.active]);return ok({ok:true});}
 if(action==='admin/coupons/delete'&&!get){if(typeof body.code!=='string'||!/^[A-Z0-9_-]{3,30}$/.test(body.code))return fail('کد تخفیف نامعتبر');const r=await db().query('DELETE FROM shop_coupons WHERE code=$1',[body.code]);if(!r.rowCount)return fail('کد تخفیف یافت نشد.',404);return ok({ok:true});}
 if(action==='admin/expenses'&&get)return ok((await db().query("SELECT id,description,amount::text AS amount,category,to_char(expense_date,'YYYY-MM-DD') AS expense_date FROM shop_expenses ORDER BY expense_date DESC,created_at DESC")).rows);
 if(action==='admin/expenses'&&!get){
  if(!validExpense(body)||body.id!==undefined&&!isUuid(body.id))return fail('هزینه یا تاریخ شمسی نامعتبر است.');
  const values=[body.description.trim(),body.amount,body.category.trim(),isoFromJalali(body.date)];
  if(body.id!==undefined){const result=await db().query('UPDATE shop_expenses SET description=$1,amount=$2,category=$3,expense_date=$4::date WHERE id=$5',[...values,body.id]);if(!result.rowCount)return fail('هزینه یافت نشد.',404);}
  else await db().query('INSERT INTO shop_expenses(description,amount,category,expense_date,id) VALUES($1,$2,$3,$4::date,$5)',[...values,randomUUID()]);
  return ok({ok:true});
 }
 if(action==='admin/expenses/delete'&&!get){if(!isUuid(body.id))return fail('شناسه نامعتبر است.');const r=await db().query('DELETE FROM shop_expenses WHERE id=$1',[body.id]);if(!r.rowCount)return fail('هزینه یافت نشد.',404);return ok({ok:true});}
 if(action==='admin/report'&&get){const r=await db().query(`SELECT date_trunc('month',created_at)::date AS month, count(*)::int AS orders, sum(total)::text AS total FROM shop_orders WHERE NOT is_test AND payment_status IN ('legacy','succeeded') AND status NOT IN ('لغو شده','نیازمند بررسی پرداخت') GROUP BY 1 ORDER BY 1 DESC LIMIT 12`);return ok(r.rows);}
 return fail('مسیر نامعتبر',404);}
 if(action.startsWith('customer/')){const id=await session('customer');if(!id)return fail('ابتدا وارد شوید.',401);

 if(action==='customer/support/unread'&&get)return ok(await customerSupportUnread(id));
 if(action==='customer/support/read'&&!get)return ok(await markSupportRead(id,body.through));
 if(action==='customer/support')return ok(get?await supportMessages(id,req.nextUrl.searchParams.get('before'),req.nextUrl.searchParams.get('from')):await sendSupportMessage(id,'customer',body.body));
 if(action==='customer/logout'&&!get){await clearSession('customer');return ok({ok:true});}

 if(action==='customer/session'&&get){const r=await db().query('SELECT coalesce(email,phone) AS email,phone,phone_verified,email AS actual_email,is_test AS "isTest" FROM shop_customers WHERE id=$1',[id]);if(!r.rowCount)return fail('حساب موجود نیست',401);return ok({...r.rows[0],canAq:!r.rows[0].isTest&&aqEnabled(),canTestCheckout:canTestCheckout(r.rows[0].isTest===true)});}
 if(action==='customer/data'&&get)return ok((await db().query('SELECT value FROM shop_customer_data WHERE customer_id=$1',[id])).rows[0]?.value||{});
 if(action==='customer/data'&&!get){const clean=cleanCustomerData(body);if(!clean)return fail('اطلاعات حساب معتبر نیست.');await db().query('INSERT INTO shop_customer_data(customer_id,value) VALUES($1,$2::jsonb) ON CONFLICT(customer_id) DO UPDATE SET value=shop_customer_data.value||excluded.value',[id,JSON.stringify(clean)]);return ok({ok:true});}
 if(action==='customer/orders/cancel'&&req.method==='POST')return ok(await cancelCustomerAq(id,body.id));
 if(action==='customer/orders'&&get){await expirePendingPayments();return ok((await db().query<OrderRow>('SELECT * FROM shop_orders WHERE customer_id=$1 ORDER BY created_at DESC',[id])).rows.map(orderShape));}
 if(action==='customer/tracking'&&!get){
  const code=typeof body.code==='string'&&body.code.length<=20?asciiDigits(body.code.trim()):'';
  if(!/^[0-9]{6}$/.test(code))return fail('کد پیگیری شش رقمی معتبر وارد کنید.');
  await expirePendingPayments();
  const result=await db().query<OrderRow>('SELECT * FROM shop_orders WHERE customer_id=$1 AND tracking_code=$2',[id,code]);
  if(!result.rowCount)return fail('سفارشی با این کد در حساب شما یافت نشد.',404);
  const order=orderShape(result.rows[0]);
  return ok({trackingCode:order.trackingCode,date:order.date,status:order.status,paymentStatus:order.paymentStatus,isTest:order.isTest});
 }
 let useAq=false;
 if(['customer/payment','customer/order'].includes(action)){
  const account=(await db().query('SELECT is_test FROM shop_customers WHERE id=$1',[id])).rows[0];
  useAq=action==='customer/order'&&account?.is_test===false&&aqEnabled();
  if(!account||(!useAq&&!canTestCheckout(account.is_test===true)))return fail('درگاه پرداخت واقعی هنوز فعال نیست. خرید در حال حاضر امکان‌پذیر نیست.',503);
 }
 if(action==='customer/payment'&&get)return ok(await getCustomerPayment(id,req.nextUrl.searchParams.get('id')));
 if(action==='customer/payment'&&!get)return ok(await completeTestPayment(id,body.orderId,body.outcome));
 if(action==='customer/alerts'&&!get){if(!['stock','price'].includes(body.kind)||!(await publishedCatalog()).some(p=>p.id===body.product_id))return fail('محصول نامعتبر');await db().query('INSERT INTO shop_alerts(id,customer_id,product_id,kind) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[randomUUID(),id,body.product_id,body.kind]);return ok({ok:true});}
 if(action==='customer/quote'&&!get){
  await expirePendingPayments();
  if(body.method!==undefined&&!validDeliveryMethodId(body.method))return fail('روش تحویل نامعتبر است.');
  const {lines,packs:quotedPacks,deliveryLabel:quotedDeliveryLabel,...totals}=await calculateOrder(db(),body.items,body.coupon,false,body.method??'post');
  void quotedDeliveryLabel;
  const retail=lines.filter(line=>!isWholesaleItem(line));
  if(retail.length){
   const missing=await db().query(`SELECT l.name FROM jsonb_to_recordset($1::jsonb) AS l(id text,size text,color text,qty integer,name text) LEFT JOIN shop_inventory i ON i.product_id=l.id AND i.size=l.size AND i.color=l.color WHERE coalesce(i.quantity,0)<l.qty LIMIT 1`,[JSON.stringify(retail)]);
   if(missing.rowCount)return fail('موجودی کافی نیست: '+missing.rows[0].name,409);
  }
  for(const line of lines)if(isWholesaleItem(line)&&(quotedPacks[line.id]?.stock??0)<line.qty)return fail('موجودی جین کافی نیست: '+line.name,409);
  return ok(totals);
 }
 if(action==='customer/order'&&!get){
  await expirePendingPayments();
  if(!validRecipient(body.recipient))return fail('اطلاعات گیرنده و نشانی کامل را وارد کنید.');
  if(body.clientRequestId!==undefined&&!isUuid(body.clientRequestId))return fail('شناسه درخواست معتبر نیست.');
  const requestId=body.clientRequestId??null;
  if(useAq&&!requestId)return fail('شناسه درخواست الزامی است.');
  const intentHash=checkoutIntent(body.items,body.coupon,body.recipient);
  if(!intentHash)return fail('سبد خرید معتبر نیست.');
  const requestHash=createHash('sha256').update(JSON.stringify({items:body.items,coupon:body.coupon||'',recipient:body.recipient})).digest('hex');
  const client=await db().connect();
  let released=false;
  try{
   await client.query('BEGIN');
   if(useAq)await client.query("SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'; SET LOCAL idle_in_transaction_session_timeout='15s'");
   if(useAq)await client.query('SELECT id FROM shop_customers WHERE id=$1 FOR UPDATE',[id]);
   if(requestId){
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['order:'+id+':'+requestId]);
    const existing=await client.query<OrderRow&{request_hash:string;aq_intent_hash:string|null}>('SELECT * FROM shop_orders WHERE customer_id=$1 AND client_request_id=$2',[id,requestId]);
    if(existing.rowCount){if(existing.rows[0].request_hash!==requestHash&&(!existing.rows[0].aq_intent_hash||existing.rows[0].aq_intent_hash!==intentHash))throw new RequestProblem('این شناسه قبلاً برای سفارش دیگری استفاده شده است.',409);await client.query('COMMIT');return ok(orderShape(existing.rows[0]));}
   }
   if(useAq){
    const duplicate=await client.query("SELECT 1 FROM shop_orders WHERE customer_id=$1 AND (request_hash=$2 OR aq_intent_hash=$3) AND aq_state IS NOT NULL AND payment_status='pending' LIMIT 1",[id,requestHash,intentHash]);
    if(duplicate.rowCount)throw new RequestProblem('سفارش مشابه بلاتکلیف دارید؛ از حساب کاربری ادامه دهید.',409);
    const limits=(await client.query("SELECT count(*) FILTER(WHERE payment_status='pending')::int AS pending,count(*) FILTER(WHERE created_at>now()-interval '10 minutes')::int AS recent FROM shop_orders WHERE customer_id=$1 AND aq_state IS NOT NULL AND (payment_status='pending' OR created_at>now()-interval '10 minutes')",[id])).rows[0];
    if(limits.pending>=2||limits.recent>=6)throw new RequestProblem('تعداد سفارش‌های باز یا اخیر بیش از حد مجاز است. سفارش‌های حساب کاربری را بررسی کنید.',429);
   }
   const aqToken=useAq?randomUUID():null;
   if(aqToken&&!await claimAqSlot(client,'create',aqToken))throw new RequestProblem('درگاه مشغول است. چند ثانیه دیگر دوباره تلاش کنید.',429);
   const quote=await calculateOrder(client,body.items,body.coupon,true,body.recipient.method??'post');
   if(useAq&&body.expectedTotal!==quote.total)throw new RequestProblem('مبلغ سفارش تغییر کرده است. صفحه را تازه کنید.',409);
   if(useAq)assertAqAmount(quote.total);
   let packsChanged=false;
   for(const line of quote.lines){
    if(isWholesaleItem(line)){quote.packs[line.id].stock-=line.qty;packsChanged=true;continue;}
    const stock=await client.query('UPDATE shop_inventory SET quantity=quantity-$4 WHERE product_id=$1 AND size=$2 AND color=$3 AND quantity >= $4 RETURNING quantity',[line.id,line.size,line.color,line.qty]);
    if(!stock.rowCount)throw new RequestProblem('موجودی کافی نیست: '+line.name,409);
   }
   if(packsChanged)await savePacks(client,quote.packs);
   const customer=(await client.query('SELECT coalesce(email,phone) AS email FROM shop_customers WHERE id=$1',[id])).rows[0]?.email;
   if(!customer)throw new RequestProblem('حساب نامعتبر است.',401);
   const recipient={name:body.recipient.name.trim(),phone:body.recipient.phone.trim(),address:body.recipient.address.trim(),delivery:cleanDelivery(body.recipient.delivery),method:body.recipient.method??'post',methodLabel:quote.deliveryLabel};
   const orderId=randomUUID();
   const trackingCode=await allocateTrackingCode(client);
   // The tracking-code xact lock serializes this bounded global admission check with other inserts.
   if(useAq){
    const outstanding=await client.query("SELECT count(*)::int AS n FROM (SELECT 1 FROM shop_orders WHERE aq_state IS NOT NULL AND payment_status='pending' LIMIT 100) pending");
    if(outstanding.rows[0].n>=100)throw new RequestProblem('ظرفیت سفارش‌های در انتظار بررسی تکمیل است. با پشتیبانی تماس بگیرید.',429);
   }
   const result=await client.query<OrderRow>("INSERT INTO shop_orders(id,customer_id,customer,items,recipient,total,discount,shipping,subtotal,client_request_id,request_hash,is_test,payment_status,status,payment_expires_at,tracking_code,aq_state,aq_operation,aq_lease_until,aq_intent_hash) VALUES($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,'pending',$13,now()+CASE WHEN $14::uuid IS NULL THEN interval '30 minutes' ELSE interval '60 minutes' END,$15,CASE WHEN $14::uuid IS NULL THEN NULL ELSE 'creating' END,$14,CASE WHEN $14::uuid IS NULL THEN NULL ELSE clock_timestamp()+interval '45 seconds' END,$16) RETURNING *",[orderId,id,customer,JSON.stringify(quote.lines),JSON.stringify(recipient),quote.total,quote.discount,quote.shipping,quote.subtotal,requestId,requestHash,!useAq,useAq?'در انتظار پرداخت':'در انتظار پرداخت آزمایشی',aqToken,trackingCode,useAq?intentHash:null]);
   if(aqToken)await logAqCreation(client,orderId);
   await client.query('COMMIT');
   // Release the connection BEFORE the external provider call. A durable intent already exists.
   client.release();released=true;
   if(aqToken)return ok(orderShape(await finishAqCreation(orderId,quote.total,trackingCode,aqToken)));
   return ok(orderShape(result.rows[0]));
  }catch(error){if(!released)await client.query('ROLLBACK');throw error;}finally{if(!released)client.release();}
 }
 }
 return fail('مسیر نامعتبر',404);
 }catch(e){if(e instanceof RequestProblem)return fail(e.message,e.status);const code=typeof e==='object'&&e!==null&&'code' in e?String(e.code):'UNKNOWN';console.error('Store API failure:',action,code);if(!process.env.DATABASE_URL)return fail('دیتابیس تنظیم نشده است. (DB_CONFIG)',503);if(['42P01','42703'].includes(code))return fail('ساختار دیتابیس نیاز به به‌روزرسانی دارد. (DB_SCHEMA)',503);if(!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32)return fail('تنظیمات نشست سرور ناقص است. (SESSION_CONFIG)',503);return fail('ارتباط با پایگاه داده یا سرور ناموفق بود. (SERVER_ERROR)',503);}finally{release?.();}
}
export const GET=handle;export const POST=handle;
