/** One formatter for prices, reports and editable amounts throughout the site. */
const numberFormatters = new Map<number, Intl.NumberFormat>();

export function formatFaNumber(value: number, maximumFractionDigits = 2): string {
  const digits = Math.max(0, Math.min(20, Math.trunc(maximumFractionDigits)));
  let formatter = numberFormatters.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat('fa-IR', {
      useGrouping: true,
      maximumFractionDigits: digits,
    });
    numberFormatters.set(digits, formatter);
  }
  return formatter.format(Number.isFinite(value) ? value : 0);
}

/** Prices are stored as whole tomans; never convert their stored numeric value to a formatted string. */
export const formatFaCurrency = (value: number): string =>
  `${formatFaNumber(value, 0)} تومان`;

/** Accept English, Persian and Arabic digits, including pasted grouped amounts. */
export function parseFaNumber(value: string | number): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : Number.NaN;
  const normalized = value
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\s,٬\u200e\u200f\u061c]/g, '')
    .replace(/٫/g, '.')
    .replace(/−/g, '-');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return Number.NaN;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : Number.NaN;
}
