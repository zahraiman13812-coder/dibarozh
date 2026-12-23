export type AdminVerifyResult={
  status:string;
  verification?:{kind:'not_checked'|'paid'|'unpaid'|'uncertain';code?:string};
};
export type VerifyFeedback={tone:'success'|'warning'|'error';message:string};

export function describeAdminVerification(result:AdminVerifyResult):VerifyFeedback {
  const {status,verification}=result;
  if(verification?.kind==='not_checked'){
    if(status==='succeeded')return {tone:'success',message:'استعلام تازه انجام نشد؛ این پرداخت قبلاً در سایت تأیید شده است.'};
    return {tone:'warning',message:'استعلام تازه انجام نشد؛ ممکن است استعلام دیگری در حال اجرا باشد یا وضعیت سفارش تغییر کرده باشد. چند لحظه بعد دوباره بررسی کنید.'};
  }
  if(verification?.kind==='uncertain'){
    const code=verification.code;
    const detail=code==='transport'?'ارتباط با درگاه برقرار نشد یا پاسخ به‌موقع دریافت نشد.'
      :code==='configuration'?'تنظیمات درگاه یا مبلغ سفارش معتبر نیست.'
      :code==='unexpected'?'پاسخ درگاه قابل تشخیص نیست.'
      :'پاسخ درگاه تأیید قطعی پرداخت نیست.';
    return {tone:'error',message:detail+(code?' (کد: '+code+')':'')+' وضعیت پرداخت را در پنل درگاه بررسی کنید؛ وجه را دوباره دریافت نکنید.'};
  }
  if(status==='succeeded')return {tone:'success',message:'پرداخت تأیید شد.'};
  if(status==='review')return {tone:'warning',message:'پرداخت نیازمند بررسی مالی است؛ کالا ارسال نشود.'};
  if(status==='expired')return {tone:'warning',message:'پرداخت تأیید نشد؛ مهلت سفارش پایان یافته و موجودی آزاد شده است.'};
  if(status==='failed'||status==='cancelled')return {tone:'warning',message:'سفارش بسته شده است؛ پرداخت موفق تأیید نشد.'};
  if(status==='refunded')return {tone:'warning',message:'بازپرداخت قبلاً در سایت ثبت شده است.'};
  if(verification?.kind==='unpaid')return {tone:'warning',message:'استعلام انجام شد: درگاه هنوز پرداخت موفق را تأیید نکرده است. (کد: '+(verification.code??'0')+')'};
  return {tone:'warning',message:'پرداخت هنوز تأیید نشده است.'};
}
