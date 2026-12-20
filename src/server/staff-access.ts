import {db} from './db';
import {session} from './auth';
export type StaffRole='owner'|'products'|'warehouse'|'support'|'site_admin';
export const permissions:Record<StaffRole,readonly string[]>={
 owner:['*'],
 site_admin:['admin/orders','admin/customers','admin/status','admin/catalog','admin/media','admin/inventory','admin/inventory/delete','admin/stock','admin/stock-report','admin/support','admin/support/pending','admin/support/messages','admin/support/messages/delete','admin/reviews'],
 products:['admin/catalog','admin/media','admin/categories','admin/wholesale-packs','admin/reviews','admin/content','admin/contact','admin/shipping'],
 warehouse:['admin/inventory','admin/inventory/delete','admin/stock','admin/stock-report'],
 support:['admin/support','admin/orders','admin/customers','admin/wholesale-requests','admin/alerts','admin/reviews','admin/status']
};
export function allowed(role:StaffRole,action:string,method:string){
 if(action==='admin/catalog'&&method==='GET')return ['owner','products','warehouse','site_admin'].includes(role);
 if(action.startsWith('admin/aqayepardakht/'))return role==='owner'&&(['admin/aqayepardakht/resolve','admin/aqayepardakht/recover','admin/aqayepardakht/refund','admin/aqayepardakht/approve'].includes(action)?method==='POST':['admin/aqayepardakht/attention','admin/aqayepardakht/events','admin/aqayepardakht/ledger'].includes(action)&&method==='GET');
 if(action==='admin/orders/delete')return method==='POST'&&role==='owner';
 if(action==='admin/inventory/delete')return method==='POST'&&['owner','site_admin','warehouse'].includes(role);
 if(action==='admin/stock')return method==='GET'&&['owner','products','warehouse','site_admin'].includes(role);
 if(action.startsWith('admin/staff/'))return role==='owner'&&method==='POST';
 if(action==='admin/support/messages/delete')return method==='POST'&&['owner','support','site_admin'].includes(role);
 if(['admin/support','admin/support/pending','admin/support/messages'].includes(action))return ['owner','support','site_admin'].includes(role)&&(method==='GET'||(action==='admin/support/messages'&&method==='POST'));
 if(role==='owner')return true;
 // Keep this role restricted to the approved operational areas, with exact action/method matching.
 if(role==='site_admin'){
  if(action==='admin/session')return method==='GET';
  if(action==='admin/logout')return method==='POST';
  if(['admin/orders','admin/customers','admin/stock','admin/stock-report'].includes(action))return method==='GET';
  if(['admin/status','admin/catalog','admin/inventory'].includes(action))return method==='POST';
  if(action==='admin/media'||action==='admin/reviews')return method==='GET'||method==='POST';
  return false;
 }
 if(action==='admin/session')return method==='GET';
 if(action==='admin/logout')return method==='POST';
 if(action==='admin/password'||action==='admin/backup'||action==='admin/staff'||action==='admin/test-shopping')return false;
 if(!['GET','POST'].includes(method))return false;
 if(['admin/orders','admin/customers','admin/alerts'].includes(action))return method==='GET'&&permissions[role].includes(action);
 if(action==='admin/status')return method==='POST'&&role==='support';
 if(action==='admin/inventory')return method==='POST'&&role==='warehouse';
 if(action==='admin/media')return role==='products'&&(method==='GET'||method==='POST');
 if(action==='admin/catalog'||action==='admin/content'||action==='admin/categories'||action==='admin/wholesale-packs'||action==='admin/contact'||action==='admin/shipping')return role==='products'&&(method==='POST'||(['admin/wholesale-packs','admin/contact','admin/shipping'].includes(action)&&method==='GET'));
 return permissions[role].includes(action);
}
export async function currentStaff(){
 const adminId=await session('admin');
 if(adminId==='admin')return {id:adminId,role:'owner' as StaffRole,username:'مدیر اصلی'};
 // A staff member must sign in as a real customer using the verified OTP flow.
 // Legacy standalone staff/password sessions intentionally have no privileges.
 const customerId=await session('customer');
 if(!customerId)return null;
 const result=await db().query(`SELECT r.customer_id AS id,r.role,r.active,
 c.phone AS username
 FROM shop_customer_staff_roles r JOIN shop_customers c ON c.id=r.customer_id
 WHERE r.customer_id=$1 AND c.phone_verified=true AND NOT c.is_test`,[customerId]);
 const row=result.rows[0];
 return row?.active && Object.prototype.hasOwnProperty.call(permissions,row.role)
  ? {id:row.id as string,role:row.role as StaffRole,username:row.username as string}:null;
}
