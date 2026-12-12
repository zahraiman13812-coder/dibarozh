import {readDocument,writeDocument} from './db';
import {RequestProblem} from './http';
export type SeoSettings={title:string;description:string;googleVerification:string};
const defaults:SeoSettings={title:'',description:'',googleVerification:''};
export async function getSeo():Promise<SeoSettings>{const value=await readDocument<Partial<SeoSettings>>('seo_settings',{});return {...defaults,...value};}
export async function saveSeo(input:Record<string,unknown>){
 const {title,description,googleVerification}=input;
 if(typeof title!=='string'||title.length>100||typeof description!=='string'||description.length>300||typeof googleVerification!=='string'||!/^([A-Za-z0-9_-]{1,200})?$/.test(googleVerification.trim()))throw new RequestProblem('عنوان، توضیحات یا کد تأیید گوگل معتبر نیست.');
 await writeDocument('seo_settings',{title:title.trim(),description:description.trim(),googleVerification:googleVerification.trim()});return {ok:true};
}
