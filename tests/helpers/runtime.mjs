import {PGlite} from '@electric-sql/pglite';
import {PGLiteSocketServer} from '@electric-sql/pglite-socket';
import {spawn} from 'node:child_process';
import {randomBytes, randomUUID, createHmac} from 'node:crypto';
import {readdir, readFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {fileURLToPath} from 'node:url';
import {defaultProducts, chartFor} from '../../src/app/lib/catalog.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
async function unusedPort() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

/** Local PostgreSQL-WASM instance; this never reads or connects to a configured shop database. */
export async function startTestServer({mode = 'production', mockAq=false, slowAq=false, port: chosenPort} = {}) {
  const database = await PGlite.create();
  const migrationDirectory = new URL('../../db/', import.meta.url);
  const migrations = (await readdir(migrationDirectory)).filter(name => /^\d+.*\.sql$/.test(name)).sort();
  for (const name of migrations) await database.exec(await readFile(new URL(name, migrationDirectory), 'utf8'));
  const customerId = randomUUID();
  await database.query('INSERT INTO shop_customers(id,email,password_hash,email_verified,phone,phone_verified) VALUES($1,$2,$3,true,$4,true)', [customerId, 'integration@example.test', 'unused-test-account', '09120000000']);
  const documents = {
    catalog: defaultProducts,
    content: {texts: {}, pageTexts: {}, images: {}, links: {}, showBenefits: true, hiddenSections: []},
    shipping_settings: {fee: 65000, freeAbove: 5000000, description: 'تعرفه آزمایشی'},
    wholesale_packs: {[defaultProducts[0].id]: {enabled: true, units: 6, stock: 10, price: 1198000, description: 'ترکیب سایز و رنگ فروشگاه'}},
  };
  for (const [key, value] of Object.entries(documents)) await database.query('INSERT INTO shop_documents(key,value) VALUES($1,$2::jsonb)', [key, JSON.stringify(value)]);
  for (const product of defaultProducts) {
    for (const row of chartFor(product).slice(0, 3)) {
      for (const color of ['صورتی','مشکی','کرم','سرمه‌ای']) {
        await database.query('INSERT INTO shop_inventory(product_id,size,color,quantity) VALUES($1,$2,$3,5)', [product.id,row.size,color]);
      }
    }
  }
  await database.query("INSERT INTO shop_coupons(code,percent,active) VALUES('TEST10',10,true)");
  const socket = new PGLiteSocketServer({db: database, port: 0, host: '127.0.0.1', maxConnections: 20});
  await socket.start();
  const port = chosenPort ?? await unusedPort();
  const baseURL = `http://127.0.0.1:${port}`;
  const secret = randomBytes(48).toString('base64url');
  const password = randomBytes(24).toString('base64url');
  const env = {...process.env, NODE_ENV: mode, DATABASE_URL: `postgresql://postgres:postgres@${socket.getServerConn()}/postgres`, SESSION_SECRET: secret, ADMIN_PASSWORD: password, SITE_URL: baseURL, NEXT_TELEMETRY_DISABLED: '1', MELIPAYAMAK_API_KEY: '', MELIPAYAMAK_BODY_ID: '', INTERNAL_CHECKOUT_TESTS:'true', TEST_CHECKOUT_ENABLED: 'true', ALLOW_PUBLIC_TEST_CHECKOUT: 'true'};
  env.AQAYEPARDAKHT_ENABLED=mockAq?'true':'false';
  env.AQAYEPARDAKHT_PIN=mockAq?'fixture-pin':'';
  const reconcileSecret=randomBytes(32).toString('hex');env.AQ_RECONCILE_SECRET=reconcileSecret;env.AQ_FIXTURE_DELAY=slowAq?'true':'false';
  if(mockAq){env.SITE_URL='https://dibarozh.test';env.NODE_TLS_REJECT_UNAUTHORIZED='1';env.TEST_CHECKOUT_ENABLED='false';}
  const origin=env.SITE_URL;
  const child = spawn(process.execPath, [...(mockAq?['--require','./tests/helpers/aq-mock.cjs']:[]),'node_modules/next/dist/bin/next', mode === 'development' ? 'dev' : 'start', '--hostname', '127.0.0.1', '--port', String(port)], {cwd: root, env, stdio: ['ignore','pipe','pipe']});
  let logs = '';
  child.stdout.on('data', data => {logs = (logs + data.toString()).slice(-30000);});
  child.stderr.on('data', data => {logs = (logs + data.toString()).slice(-30000);});
  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    child.kill('SIGTERM');
    if (child.exitCode === null) await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(3000)]);
    if (child.exitCode === null) child.kill('SIGKILL');
    await socket.stop();
    await database.close();
  };
  try {
    const deadline = Date.now() + 120000;
    let online = false;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) throw new Error('Next.js exited: ' + logs);
      try {
        const health = await fetch(baseURL + '/api/store/health', {signal: AbortSignal.timeout(2000)});
        if (health.ok) {online = true; break;}
      } catch { /* Wait for the isolated process. */ }
      await delay(250);
    }
    if (!online) throw new Error('Test server did not start: ' + logs);
    const login = await fetch(baseURL + '/api/store/admin/login', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: origin}, body: JSON.stringify({password})});
    if (!login.ok) throw new Error('Test admin login failed: ' + await login.text());
    const adminCookie = login.headers.get('set-cookie').split(';', 1)[0];
    const customerCookieFor = id => {
      const raw = Buffer.from(JSON.stringify({role: 'customer', id, exp: Date.now() + 3600000})).toString('base64url');
      return `diba_customer=${raw}.${createHmac('sha256', secret).update(raw).digest('base64url')}`;
    };
    const customerCookie = customerCookieFor(customerId);
    const request = async (path, {method = 'GET', body, cookie, headers = {}} = {}) => {
      const requestHeaders = {...headers, ...(cookie ? {Cookie: cookie} : {}), ...(method !== 'GET' ? {Origin: origin} : {})};
      if (body !== undefined && !(body instanceof FormData)) requestHeaders['Content-Type'] = 'application/json';
      const response = await fetch(baseURL + path, {method, headers: requestHeaders, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body)});
      const value = response.headers.get('content-type')?.includes('application/json') ? await response.json() : await response.text();
      return {response, value};
    };
    return {baseURL, password, reconcileSecret, adminCookie, customerCookie, customerCookieFor, customerId, database, request, stop, get logs() {return logs;}};
  } catch (error) {
    await stop();
    throw error;
  }
}
