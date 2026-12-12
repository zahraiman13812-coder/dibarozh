// Legacy categories without an active flag remain enabled.
export function activeCategories(categories){return categories.filter(category=>category.active!==false);}
export function visibleCatalog(products,categories){const hidden=new Set(categories.filter(category=>category.active===false).map(category=>category.id));return products.filter(product=>!hidden.has(product.cat));}
export function categoriesCoverCatalog(products,categories){const ids=new Set(categories.map(category=>category.id));return products.every(product=>ids.has(product.cat));}
