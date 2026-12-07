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
 if(action==='admin/session'||action==='admin/logout')return true;
 if(action==='admin/password'||action==='admin/backup'||action==='admin/staff'||action==='admin/test-shopping')return false;
 return permissions[role].some(prefix=>action===prefix||action.startsWith(prefix+'/'));
}
export async function currentStaff(){
 const id=await session('admin');
 if(!id)return null;
 if(id==='admin')return {id,role:'owner' as StaffRole,username:'مدیر اصلی'};
 const result=await db().query('SELECT id,username,role,active FROM shop_staff WHERE id=$1',[id]);
 const row=result.rows[0];
 return row?.active&&row?.role in permissions?{id:row.id as string,role:row.role as StaffRole,username:row.username as string}:null;
}
