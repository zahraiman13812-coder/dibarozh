import {asciiDigits} from '../app/lib/phone.mjs';
import {validDeliveryMethodId,estimateDeliveryFee,deliveryOptions} from '../app/lib/cart-delivery.mjs';
/** Pure validation shared by API handlers and behavior tests. */
export const MAX_PRICE = 1_000_000_000;
export const pageIds = new Set(['home','support','tracking','shop','category','product','cart','checkout','payment','account','wholesale','about','contact','faq','shipping','returns','size-guide','terms','privacy','compare','favorites','not-found']);
const measurements = new Set(['height','bust','chestWidth','waist','hip','thigh','foot']);
export const isRecord = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
export const isUuid = value => typeof value === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
export const imagePath = value => typeof value === 'string' && value.length <= 500 && (
  /^\/images\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:webp|png|jpe?g)$/i.test(value) && !value.includes('..') ||
  value.startsWith('/api/media/') && isUuid(value.slice('/api/media/'.length))
);
const boundedText = (value, limit, required = false) => typeof value === 'string' && value.length <= limit && (!required || Boolean(value.trim()));
const stringMap = (value, maxEntries, maxLength) => isRecord(value) && Object.keys(value).length <= maxEntries && Object.entries(value).every(([key,v]) => key.length <= 2000 && !['__proto__','prototype','constructor'].includes(key) && boundedText(v,maxLength));
export function validSocialLink(key,value) {
  if (value === '') return true;
  if (!boundedText(value,2000) || /[\s\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    const hosts = key === 'instagram' ? ['instagram.com','www.instagram.com'] : key === 'rubika' ? ['rubika.ir','www.rubika.ir'] : [];
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && hosts.includes(url.hostname);
  } catch { return false; }
}
export function validInternalHref(value) {
  if(!boundedText(value,2000,true)||!/^\/(?!\/)[^\s\\]*$/.test(value)||/[\u0000-\u0020\u007f]/.test(value))return false;
  const path=value.split(/[?#]/,1)[0];
  if(/%2f|%5c/i.test(path))return false;
  try{return new URL(value,'https://local.invalid').origin==='https://local.invalid';}catch{return false;}
}
export function validBanners(value) {
  return Array.isArray(value)&&value.length<=20&&value.every(banner=>isRecord(banner)
    &&typeof banner.id==='string'&&/^[a-z0-9][a-z0-9_-]{0,99}$/i.test(banner.id)
    &&boundedText(banner.title,200,true)&&imagePath(banner.desktopImage)&&imagePath(banner.mobileImage)
    &&validInternalHref(banner.href)&&typeof banner.enabled==='boolean')
    &&new Set(value.map(banner=>banner.id)).size===value.length;
}
export function validSiteContent(body) {
  if (!isRecord(body) || !stringMap(body.texts,4000,10000) || !stringMap(body.images,300,500) || !stringMap(body.links,100,2000)) return false;
  if (!Object.values(body.images).every(value => value === '' || imagePath(value))) return false;
  if (!['instagram','rubika'].every(key => body.links[key] === undefined || validSocialLink(key,body.links[key]))) return false;
  if (body.pageTexts !== undefined && (!isRecord(body.pageTexts) || !Object.entries(body.pageTexts).every(([page,map]) => pageIds.has(page) && stringMap(map,2000,10000)))) return false;
  if (body.categoryItems !== undefined && (!Array.isArray(body.categoryItems) || body.categoryItems.length > 60 || !body.categoryItems.every(c => isRecord(c) && typeof c.id==='string' && /^[a-z0-9-]{2,40}$/.test(c.id) && boundedText(c.name,60,true) && imagePath(c.image) && (c.active===undefined||typeof c.active==='boolean')) || new Set(body.categoryItems.map(c=>c.id)).size !== body.categoryItems.length)) return false;
  if (body.banners !== undefined && !validBanners(body.banners)) return false;
  if (body.arrivalPromoBanners !== undefined && (!validBanners(body.arrivalPromoBanners) || body.arrivalPromoBanners.length > 2)) return false;
  if (body.shopMaxPrice !== undefined && (!Number.isSafeInteger(body.shopMaxPrice) || body.shopMaxPrice < 1 || body.shopMaxPrice > 1000000000000)) return false;
  for (const key of ['specialMode','arrivalsMode']) if (body[key] !== undefined && !['auto','manual'].includes(body[key])) return false;
  for (const key of ['specialProductIds','arrivalProductIds']) if (body[key] !== undefined && (!Array.isArray(body[key]) || body[key].length > 2000 || !body[key].every(id => boundedText(id,100,true)))) return false;
  const sections = ['hero','categories','wholesale','special','arrivals','looks','brand'];
  if (!Array.isArray(body.hiddenSections) || body.hiddenSections.length > sections.length || !body.hiddenSections.every(key => sections.includes(key)) || typeof body.showBenefits !== 'boolean') return false;
  if (body.theme !== undefined && (!isRecord(body.theme) || !['primary','accent','background','text'].every(key=>typeof body.theme[key] === 'string' && /^#[0-9a-f]{6}$/i.test(body.theme[key])) || (body.theme.line !== undefined && (typeof body.theme.line !== 'string'||!/^#[0-9a-f]{6}$/i.test(body.theme.line))) || !Number.isInteger(body.theme.buttonRadius) || body.theme.buttonRadius < 0 || body.theme.buttonRadius > 32 || !['outline','filled'].includes(body.theme.iconStyle))) return false;
  return true;
}
export function cleanSiteContent(body) {
  const allowed = ['texts','pageTexts','images','categoryItems','banners','arrivalPromoBanners','shopMaxPrice','specialMode','specialProductIds','arrivalsMode','arrivalProductIds','hiddenSections','showBenefits','theme'];
  return {...Object.fromEntries(allowed.filter(key=>body[key] !== undefined).map(key=>[key,body[key]])),links:Object.fromEntries(['instagram','rubika'].filter(key=>typeof body.links?.[key] === 'string' && validSocialLink(key,body.links[key])).map(key=>[key,body.links[key]]))};
}
export function validProductDetails(p) {
  return p.price <= MAX_PRICE && (p.previousPrice === undefined || Number.isSafeInteger(p.previousPrice) && p.previousPrice > p.price && p.previousPrice <= MAX_PRICE)
    && (p.images === undefined || Array.isArray(p.images) && p.images.length <= 40 && p.images.every(imagePath))
    && (!p.video || typeof p.video === 'string' && /^\/videos\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(mp4|webm)$/i.test(p.video) && !p.video.includes('..'))
    && [p.fabric,p.care,p.modelDetails].every(v=>v === undefined || boundedText(v,2000))
    && [p.modelHeight,p.modelSize].every(v=>v === undefined || boundedText(v,80))
    && (p.measurements === undefined || Array.isArray(p.measurements) && p.measurements.length <= measurements.size && p.measurements.every(k=>measurements.has(k)) && new Set(p.measurements).size === p.measurements.length)
    && (p.sizeChart === undefined || Array.isArray(p.sizeChart) && p.sizeChart.length > 0 && p.sizeChart.length <= 100 && p.sizeChart.every(r=>isRecord(r) && boundedText(r.size,40,true) && isRecord(r.limits) && Object.entries(r.limits).every(([k,v])=>measurements.has(k) && typeof v === 'number' && Number.isFinite(v) && v>0 && v<=250)) && new Set(p.sizeChart.map(r=>r.size)).size === p.sizeChart.length);
}
function validCustomMethods(methods){
  return Array.isArray(methods)&&methods.length<=12&&new Set(methods.map(m=>m?.id)).size===methods.length&&methods.every(m=>isRecord(m)&&validDeliveryMethodId(m.id)&&m.id.startsWith('custom-')&&boundedText(m.name,80,true)&&Number.isSafeInteger(m.fee)&&m.fee>=0&&m.fee<=MAX_PRICE&&Number.isSafeInteger(m.freeAbove)&&m.freeAbove>=0&&m.freeAbove<=MAX_PRICE*100&&boundedText(m.description,1000));
}
export function validShipping(value) {
  return isRecord(value) && Number.isSafeInteger(value.fee) && value.fee >= 0 && value.fee <= MAX_PRICE && Number.isSafeInteger(value.freeAbove) && value.freeAbove >= 0 && value.freeAbove <= MAX_PRICE * 100 && boundedText(value.description,1000) && (value.postEnabled === undefined || typeof value.postEnabled === 'boolean') && (value.pickupEnabled === undefined || typeof value.pickupEnabled === 'boolean') && (value.pickupDescription === undefined || boundedText(value.pickupDescription,1000)) && (value.pickupAddress === undefined || boundedText(value.pickupAddress,1000)) && (value.customMethods === undefined || validCustomMethods(value.customMethods)) && deliveryOptions(value).length>0;
}
export function priceTotals(subtotal,percent,shipping,method='post') {
  if (!Number.isSafeInteger(subtotal) || subtotal < 0 || !Number.isInteger(percent) || percent < 0 || percent > 90 || !validShipping(shipping)) throw new Error('Invalid pricing inputs');
  const discount = Math.floor(subtotal * percent / 100);
  const net = subtotal - discount;
  const fee = estimateDeliveryFee(shipping,method,net);
  if (fee===null) throw new Error('Invalid delivery method');
  const total = net + fee;
  if (!Number.isSafeInteger(total)) throw new Error('Unsafe total');
  return {subtotal,discount,shipping:fee,total};
}
export function validDelivery(value,required=false) {
  if (!isRecord(value)) return false;
  if (!['province','city','district','street','alley','postal','unit','kind'].every(key=>value[key] === undefined && (!required || ['street','alley','district'].includes(key)) || boundedText(value[key],200,required && ['province','city','postal','unit'].includes(key)))) return false;
  if (value.postal && !/^[0-9۰-۹٠-٩]{10,13}$/.test(value.postal)) return false;
  if (value.kind && !['شهر','روستا'].includes(value.kind)) return false;
  if ((value.lat === undefined) !== (value.lon === undefined)) return false;
  if (value.lat !== undefined && (!Number.isFinite(value.lat) || Math.abs(value.lat)>90 || !Number.isFinite(value.lon) || Math.abs(value.lon)>180)) return false;
  return true;
}
export function cleanDelivery(value){
  const result={};
  for(const key of ['province','city','district','street','alley','postal','unit','kind'])if(typeof value[key]==='string')result[key]=key==='postal'?asciiDigits(value[key]):value[key];
  if(value.lat!==undefined&&value.lon!==undefined){result.lat=value.lat;result.lon=value.lon;}
  return result;
}
export function validRecipient(value) {
  return isRecord(value) && boundedText(value.name,200,true) && boundedText(value.phone,30,true) && /^[+0-9۰-۹٠-٩\s()-]{7,30}$/.test(value.phone) && (value.method === undefined || validDeliveryMethodId(value.method)) && boundedText(value.address,2000,value.method !== 'pickup') && validDelivery(value.delivery,value.method !== 'pickup');
}
export function cleanCustomerData(body) {
  if (!isRecord(body)) return null;
  const result = {};
  for (const key of ['name','phone','address']) if (body[key] !== undefined) { if (!boundedText(body[key],key==='address'?2000:key==='phone'?30:200)) return null; result[key]=body[key]; }
  if (body.delivery !== undefined) { if (!validDelivery(body.delivery)) return null; result.delivery=cleanDelivery(body.delivery); }
  if (body.favorites !== undefined) { if (!Array.isArray(body.favorites) || body.favorites.length>2000 || !body.favorites.every(id=>boundedText(id,100,true))) return null; result.favorites=[...new Set(body.favorites)]; }
  if (body.measurements !== undefined) { if (!isRecord(body.measurements) || !Object.entries(body.measurements).every(([key,v])=>measurements.has(key) && Number.isFinite(v) && v>=0 && v<=250)) return null; result.measurements=body.measurements; }
  if (body.styles !== undefined) {
    if (!Array.isArray(body.styles) || body.styles.length>100 || !body.styles.every(style=>isRecord(style) && boundedText(style.name,200,true) && Array.isArray(style.items) && style.items.length<=100 && style.items.every(item=>isRecord(item) && ['id','size','color'].every(key=>boundedText(item[key],100,true))))) return null;
    result.styles=body.styles;
  }
  return result;
}
