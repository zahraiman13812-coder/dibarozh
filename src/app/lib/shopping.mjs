/** @param {string} text */
export function normalize(text){return text.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d]/g,' ').replace(/\s+/g,' ').trim().toLowerCase();}
/** @param {string} name @param {string} query */
export function matchesProduct(name,query){return normalize(query).split(' ').every(token=>normalize(name).includes(token));}
/** @param {string} cat */
export function outfitCategories(cat){const groups={kat:['shomiz','fabric-pants','sneakers'],sneakers:['jeans','shomiz','kat'],winter:['jeans','sneakers','fabric-pants'],jeans:['shomiz','kat','sneakers'],'fabric-pants':['shomiz','kat','sneakers'],shomiz:['fabric-pants','jeans','kat'],set:['sneakers','kat','winter']};return groups[cat]||['kat','shomiz','sneakers'];}
/** @param {string} cat @param {{bust?:number,waist?:number,hip?:number,foot?:number}} m */
export function recommendSize(cat,m){if(cat==='sneakers'){const foot=m.foot;if(!Number.isFinite(foot)||foot<22||foot>27)return null;return ['۳۶','۳۷','۳۸','۳۹','۴۰','۴۱','۴۲'][[23,23.5,24,24.5,25.5,26,27].findIndex(x=>foot<=x)]||null;}const keys=['jeans','fabric-pants'].includes(cat)?['waist','hip']:['bust','waist','hip'];if(keys.some(k=>!Number.isFinite(m[k])||m[k]<=0))return null;const chart=Array.from({length:13},(_,i)=>[72+i*4,54+i*4,80+i*4]);const i=chart.findIndex(([b,w,h])=>(!keys.includes('bust')||m.bust<=b)&&m.waist<=w&&m.hip<=h);return i<0?null:(30+i*2).toLocaleString('fa-IR');}
