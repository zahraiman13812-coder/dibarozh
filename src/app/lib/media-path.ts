import {isSafeImageSource} from './catalog-tools.mjs';
/** Use the same image allowlist as the catalog API. */
export function isImagePath(value:unknown):value is string{
  return isSafeImageSource(value);
}
