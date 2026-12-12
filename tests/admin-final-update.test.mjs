import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {activeCategories,visibleCatalog,categoriesCoverCatalog} from '../src/app/lib/category-visibility.mjs';
import {validSiteContent} from '../src/server/validation.mjs';
import {canTestCheckout} from '../src/server/test-checkout.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('legacy categories stay active; disabled products disappear and deletion is blocked when referenced',()=>{
 const categories=[{id:'one'},{id:'two',active:false},{id:'three',active:true}];const products=[{id:'a',cat:'one'},{id:'b',cat:'two'}];
 assert.deepEqual(activeCategories(categories).map(c=>c.id),['one','three']);
 assert.deepEqual(visibleCatalog(products,categories).map(p=>p.id),['a']);
 assert.equal(products.length,2);assert.equal(categoriesCoverCatalog(products,categories),true);assert.equal(categoriesCoverCatalog(products,categories.filter(c=>c.id!=='two')),false);
 assert.equal(visibleCatalog(products,categories.map(c=>({...c,active:true}))).length,2);
});
test('category flags validate and public pricing honors them',()=>{
 const body={texts:{},images:{},links:{},hiddenSections:[],showBenefits:true,categoryItems:[{id:'test-cat',name:'test',image:'/images/categories/kat.webp',active:false}]};
 assert.equal(validSiteContent(body),true);assert.equal(validSiteContent({...body,categoryItems:[{...body.categoryItems[0],active:'false'}]}),false);
 for(const f of ['src/server/pricing.ts','src/server/storefront.ts','src/server/customer-content.ts','src/app/api/store/[...action]/route.ts'])assert.match(read(f),/visibleCatalog/);
});
test('staff, review and message deletions execute database DELETE with server authorization',()=>{
 const route=read('src/app/api/store/[...action]/route.ts');assert.match(route,/DELETE FROM shop_customer_staff_roles WHERE customer_id=\$1/);assert.match(route,/allowed\(staff.role,action,req.method\)/);
 assert.match(read('src/server/customer-content.ts'),/DELETE FROM shop_reviews WHERE id=\$1/);assert.match(read('src/server/support-chat.ts'),/DELETE FROM shop_support_messages WHERE customer_id=\$1 AND id=\$2/);
 assert.match(read('db/013-hard-delete-support.sql'),/CREATE TABLE IF NOT EXISTS shop_support_deletions/);assert.match(read('src/server/staff-access.ts'),/role==='owner'&&method==='POST'/);
});
test('live test payment cannot be reactivated with legacy flags or any external domain',()=>{
 assert.equal(canTestCheckout(true,{TEST_CHECKOUT_ENABLED:'true',SITE_URL:'http://127.0.0.1:3000'}),false);
 assert.equal(canTestCheckout(true,{INTERNAL_CHECKOUT_TESTS:'true',TEST_CHECKOUT_ENABLED:'true',SITE_URL:'https://dibarozh.ir'}),false);
});
test('SEO admin section is removed while storefront SEO and security remain',()=>{
 const ui=read('src/app/components/admin-workspace.tsx');assert.doesNotMatch(ui,/'seo'|AdminSeo|سئو و ثبت در گوگل/);
 const component=read('src/app/components/admin-seo.tsx');assert.doesNotMatch(component,/AdminSeo|admin\/seo|سئو و ثبت در گوگل/);
 assert.match(ui,/<AdminSecurityStatus\/>/);assert.match(component,/export function AdminSecurityStatus/);
 assert.match(read('src/app/[[...slug]]/page.tsx'),/verification:\{google:seo.googleVerification\}/);
 assert.match(read('src/app/sitemap.ts'),/export default/);assert.match(read('src/app/robots.ts'),/export default/);
 assert.match(read('src/app/form-responsive.css'),/flex:0 0 18px/);assert.match(read('src/app/layout.tsx'),/form-responsive.css/);
});

test('site admin gets only the new review and support permissions and corresponding menu tabs',async()=>{
 // Execute the pure authorization logic, excluding database/session imports.
 const source=read('src/server/staff-access.ts').split('export async function currentStaff')[0].replace(/^import .*\n/gm,'');
 const {stripTypeScriptTypes}=await import('node:module');
 const {allowed}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
 for(const action of ['admin/support','admin/support/pending']){assert.equal(allowed('site_admin',action,'GET'),true);assert.equal(allowed('site_admin',action,'POST'),false);}
 for(const action of ['admin/support/messages','admin/reviews'])for(const method of ['GET','POST'])assert.equal(allowed('site_admin',action,method),true);
 assert.equal(allowed('site_admin','admin/support/messages/delete','POST'),true);
 assert.equal(allowed('site_admin','admin/support/messages/delete','GET'),false);
 for(const action of ['admin/staff','admin/staff/delete','admin/security-status','admin/seo','admin/backup','admin/report','admin/categories','admin/alerts','admin/support/unknown'])for(const method of ['GET','POST'])assert.equal(allowed('site_admin',action,method),false);
 for(const action of ['admin/support/messages','admin/support/messages/delete','admin/reviews'])assert.equal(allowed('site_admin',action,'DELETE'),false);
 const ui=read('src/app/components/admin-workspace.tsx');assert.match(ui,/site_admin:\[[^\]]*'reviews','support-chat'\]/);assert.match(ui,/if\(!visibleTabs.includes\('support-chat'\)\)return/);
});
