import {db} from './db';
import {session} from './auth';
export type StaffRole='owner'|'products'|'warehouse'|'support';
export const permissions:Record<StaffRole,readonly string[]>={
 owner:['*'],
 products:['admin/catalog','admin/media','admin/categories','admin/wholesale-packs','admin/reviews','admin/content','admin/contact','admin/shipping'],
 warehouse:['admin/inventory','admin/stock','admin/stock-report'],
 support:['admin/orders','admin/customers','admin/wholesale-requests','admin/alerts','admin/reviews','admin/status']
};
export function allowed(role:StaffRole,action:string,method:string){
 if(role==='owner')return true;
 if(action==='admin/session')return method==='GET';
 if(action==='admin/logout')return method==='POST';
 if(action==='admin/password'||action==='admin/backup'||action==='admin/staff'||action==='admin/test-shopping')return false;
 if(!['GET','POST'].includes(method))return false;
 if(['admin/orders','admin/customers','admin/alerts'].includes(action))return method==='GET'&&permissions[role].includes(action);
 if(action==='admin/status')return method==='POST'&&role==='support';
 if(action==='admin/inventory')return method==='POST'&&role==='warehouse';
 if(action==='admin/media')return method==='POST'&&role==='products';
 if(action==='admin/catalog'||action==='admin/content'||action==='admin/categories'||action==='admin/wholesale-packs'||action==='admin/contact'||action==='admin/shipping')return method==='POST'&&role==='products';
 return permissions[role].some(prefix=>action===prefix||action.startsWith(prefix+'/'));
}
export async function currentStaff(){
 const adminId=await session('admin');
 if(adminId==='admin')return {id:adminId,role:'owner' as StaffRole,username:'مدیر اصلی'};
 // A staff member must sign in as a real customer using the verified OTP flow.
 // Legacy standalone staff/password sessions intentionally have no privileges.
 const customerId=await session('customer');
 if(!customerId)return null;
 const result=await db().query(`SELECT r.customer_id AS id,r.role,r.active,
 COALESCE(NULLIF(c.email,''),c.phone) AS username
 FROM shop_customer_staff_roles r JOIN shop_customers c ON c.id=r.customer_id
 WHERE r.customer_id=$1 AND (c.email_verified=true OR c.phone_verified=true)`,[customerId]);
 const row=result.rows[0];
 return row?.active && Object.prototype.hasOwnProperty.call(permissions,row.role)
  ? {id:row.id as string,role:row.role as StaffRole,username:row.username as string}:null;
}
