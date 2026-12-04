'use client';
import CustomerOtp from './customer-otp';
export default function LoginPhoneSettings({onSaved}:{registered?:string|null;onSaved:()=>Promise<void>}){return <CustomerOtp link onSaved={onSaved}/>;}
