import {currentStaff,allowed} from './staff-access';
import {randomUUID} from 'node:crypto';
import {NextRequest, NextResponse} from 'next/server';
import {db} from './db';
import {loginAttempt, session} from './auth';
import {normalizePhone} from './customer-otp';
import {isSameOrigin, readJsonBody, RequestProblem} from './http';
import {isRecord, isUuid} from './validation.mjs';
import type {CatalogProduct} from '../app/lib/catalog';
import {visibleCatalog} from '../app/lib/category-visibility.mjs';
import {catalogFallback,loadStorefront} from './storefront';

const text = (value: unknown, maximum: number, required = true): value is string =>
  typeof value === 'string' && value.length <= maximum && (!required || Boolean(value.trim()));

export async function contentEndpoint(request: NextRequest, action: () => Promise<unknown>) {
  try {
    if (request.method !== 'GET' && !isSameOrigin(request, request.nextUrl.origin)) {
      throw new RequestProblem('درخواست نامعتبر است.', 403);
    }
    return NextResponse.json(await action(), {headers: {'Cache-Control': 'no-store'}});
  } catch (error) {
    const problem = error instanceof RequestProblem;
    if (!problem) {
      const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : 'UNKNOWN';
      console.error('Customer content API failure:', code);
    }
    return NextResponse.json({error: problem ? error.message : 'دریافت یا ذخیره اطلاعات ناموفق بود. لطفاً دوباره تلاش کنید.'}, {
      status: problem ? error.status : 503,
      headers: {'Cache-Control': 'no-store'},
    });
  }
}

async function objectBody(request: Request) {
  const body = await readJsonBody(request);
  if (!isRecord(body)) throw new RequestProblem('ساختار درخواست معتبر نیست.');
  return body as Record<string, unknown>;
}

async function requireAdmin(action: string, method: string) {
  const staff = await currentStaff();
  if (!staff) throw new RequestProblem('ابتدا وارد پنل مدیریت شوید.', 401);
  if (!allowed(staff.role, action, method)) throw new RequestProblem('دسترسی مجاز نیست.', 403);
}

type ReviewRow = {id: string; product_id: string; name: string; body: string; rating: number; status: string; created_at: Date | string};
const reviewShape = (row: ReviewRow) => ({
  id: row.id, productId: row.product_id, name: row.name, body: row.body, rating: row.rating,
  status: row.status, date: new Date(row.created_at).toISOString(), createdAt: new Date(row.created_at).toISOString(),
});

export async function publicReviews(request: NextRequest) {
  const productId = request.nextUrl.searchParams.get('productId');
  if (!text(productId, 100)) throw new RequestProblem('محصول نامعتبر است.');
  if(!(await loadStorefront()).products.some(p=>p.id===productId))throw new RequestProblem('محصول در دسترس نیست.',404);
  const result = await db().query<ReviewRow>(
    "SELECT id,product_id,name,body,rating,status,created_at FROM shop_reviews WHERE product_id=$1 AND status='approved' ORDER BY created_at DESC LIMIT 100",
    [productId],
  );
  return result.rows.map(reviewShape);
}

export async function createReview(request: NextRequest) {
  const customerId = await session('customer');
  if (!customerId) throw new RequestProblem('برای ارسال دیدگاه ابتدا وارد حساب کاربری شوید.', 401);
  const body = await objectBody(request);
  if (!text(body.productId, 100) || !text(body.name, 60) || !text(body.body, 1000) ||
      !Number.isInteger(body.rating) || Number(body.rating) < 1 || Number(body.rating) > 5) {
    throw new RequestProblem('نام، متن دیدگاه و امتیاز ۱ تا ۵ را وارد کنید.');
  }
  const products = (await loadStorefront()).products;
  if (!products.some(product => product.id === body.productId)) throw new RequestProblem('محصول پیدا نشد.', 404);
  const customer = await db().query('SELECT id FROM shop_customers WHERE id=$1', [customerId]);
  if (!customer.rowCount) throw new RequestProblem('دوباره وارد حساب کاربری شوید.', 401);
  if (!await loginAttempt('review:' + customerId)) throw new RequestProblem('تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید.', 429);
  const id = randomUUID();
  const result = await db().query(
    "INSERT INTO shop_reviews(id,product_id,customer_id,name,body,rating) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(product_id,customer_id) DO NOTHING RETURNING id",
    [id, body.productId, customerId, body.name.trim(), body.body.trim(), body.rating],
  );
  if (!result.rowCount) throw new RequestProblem('شما قبلاً برای این محصول دیدگاه ثبت کرده‌اید.', 409);
  return {id, status: 'pending'};
}

export async function adminReviews(request: NextRequest) {
  await requireAdmin('admin/reviews', request.method);
  if (request.method === 'GET') {
    const result = await db().query<ReviewRow>('SELECT id,product_id,name,body,rating,status,created_at FROM shop_reviews ORDER BY created_at DESC LIMIT 1000');
    return {items: result.rows.map(reviewShape)};
  }
  const body = await objectBody(request);
  if(isUuid(body.id)&&body.action==='delete'){const deleted=await db().query('DELETE FROM shop_reviews WHERE id=$1 RETURNING id',[body.id]);if(!deleted.rowCount)throw new RequestProblem('دیدگاه پیدا نشد.',404);return {ok:true};}
  if (!isUuid(body.id) || typeof body.status !== 'string' || !['pending','approved','rejected'].includes(body.status)) throw new RequestProblem('وضعیت دیدگاه معتبر نیست.');
  const result = await db().query('UPDATE shop_reviews SET status=$2 WHERE id=$1 RETURNING id', [body.id, body.status]);
  if (!result.rowCount) throw new RequestProblem('دیدگاه پیدا نشد.', 404);
  return {ok: true};
}

type Pack = {enabled: boolean; units: number; stock: number; price: number; description: string};
type WholesaleRow = {id: string; shop: string; phone: string; city: string; note: string; lines: unknown; total: number | string; status: string; created_at: Date | string};
const wholesaleShape = (row: WholesaleRow) => ({
  id: row.id, shop: row.shop, phone: row.phone, city: row.city, note: row.note, lines: row.lines,
  total: Number(row.total), status: row.status, date: new Date(row.created_at).toLocaleDateString('fa-IR'), createdAt: new Date(row.created_at).toISOString(),
});

export async function createWholesaleRequest(request: NextRequest) {
  const body = await objectBody(request);
  const phone = normalizePhone(body.phone);
  if (!text(body.productId, 100) || !text(body.shop, 150) || !phone || !text(body.city, 100) ||
      !text(body.note ?? '', 2000, false) || !Number.isSafeInteger(body.qty) || Number(body.qty) < 1 || Number(body.qty) > 100000) {
    throw new RequestProblem('محصول، تعداد جین، نام فروشگاه، شماره همراه و شهر را درست وارد کنید.');
  }
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    // Serialize the short submission transaction to enforce the spam limits reliably.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('diba-wholesale-requests'))");
    const counts = await client.query<{recent: number; total: number}>(
      "SELECT count(*) FILTER(WHERE phone=$1 AND created_at>now()-interval '10 minutes')::int AS recent,count(*)::int AS total FROM shop_wholesale_requests WHERE created_at>now()-interval '1 hour'", [phone],
    );
    if (counts.rows[0].recent >= 5 || counts.rows[0].total >= 1000) throw new RequestProblem('تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید.', 429);
    const documents = await client.query<{key: string; value: unknown}>("SELECT key,value FROM shop_documents WHERE key IN ('catalog','wholesale_packs','content') FOR SHARE");
    const values = Object.fromEntries(documents.rows.map(row => [row.key, row.value]));
    const products = visibleCatalog((values.catalog ?? catalogFallback()) as CatalogProduct[],(values.content as {categoryItems?:{id:string;active?:boolean}[]}|undefined)?.categoryItems??[]);
    const packs = (values.wholesale_packs ?? {}) as Record<string, Pack>;
    const product = products.find(product => product.id === body.productId);
    const pack = packs[body.productId];
    const quantity = Number(body.qty);
    if (!product || !pack?.enabled || !Number.isSafeInteger(pack.price) || pack.price <= 0 || !Number.isSafeInteger(pack.units) || pack.units < 1) {
      throw new RequestProblem('این محصول برای همکاری فعال نیست.', 409);
    }
    if (!Number.isSafeInteger(pack.stock) || quantity > pack.stock) throw new RequestProblem('تعداد درخواستی از موجودی جین بیشتر است.', 409);
    const total = quantity * pack.price;
    if (!Number.isSafeInteger(total)) throw new RequestProblem('مبلغ درخواست نامعتبر است.');
    const lines = [{id: product.id, name: product.name, size: pack.description || 'ترکیبی', color: 'ترکیبی', qty: quantity, units: pack.units, unit: pack.price, price: pack.price}];
    const result = await client.query<WholesaleRow>(
      'INSERT INTO shop_wholesale_requests(id,shop,phone,city,note,lines,total) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7) RETURNING *',
      [randomUUID(), body.shop.trim(), phone, body.city.trim(), String(body.note ?? '').trim(), JSON.stringify(lines), total],
    );
    await client.query('COMMIT');
    return wholesaleShape(result.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function adminWholesaleRequests(request: NextRequest) {
  await requireAdmin('admin/wholesale-requests', request.method);
  if (request.method === 'GET') {
    const result = await db().query<WholesaleRow>('SELECT * FROM shop_wholesale_requests ORDER BY created_at DESC LIMIT 1000');
    return {items: result.rows.map(wholesaleShape)};
  }
  const body = await objectBody(request);
  if (!isUuid(body.id) || typeof body.status !== 'string' || !['جدید','در حال بررسی','پاسخ داده شده','بسته شده'].includes(body.status)) throw new RequestProblem('وضعیت درخواست معتبر نیست.');
  const result = await db().query('UPDATE shop_wholesale_requests SET status=$2 WHERE id=$1 RETURNING id', [body.id, body.status]);
  if (!result.rowCount) throw new RequestProblem('درخواست پیدا نشد.', 404);
  return {ok: true};
}
