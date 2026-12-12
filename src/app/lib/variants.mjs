export const standardSizes=Array.from({length:33},(_,i)=>(28+i).toLocaleString('fa-IR',{useGrouping:false}));
export const inventorySizes=[...standardSizes,'فری سایز'];
export function availableVariants(rows,id){return rows.filter(row=>row.product_id===id&&Number.isInteger(row.quantity)&&row.quantity>0);}
export function variantSizes(rows){return [...new Set(rows.map(row=>row.size))].sort((a,b)=>a.localeCompare(b,'fa',{numeric:true}));}
export function variantColors(rows,size){return [...new Set(rows.filter(row=>!size||row.size===size).map(row=>row.color))];}
export function chooseVariant(rows,preferred){
 const exact=preferred&&rows.find(row=>row.size===preferred.size&&row.color===preferred.color);
 const row=exact||(preferred&&rows.find(row=>row.size===preferred.size))||rows[0];
 return row?{size:row.size,color:row.color}:{size:'',color:''};
}
