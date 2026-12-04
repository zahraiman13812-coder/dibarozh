/** Shared Persian number and currency formatting for the storefront. */
export const formatFaNumber = (value: number, maximumFractionDigits = 2): string =>
  new Intl.NumberFormat('fa-IR', {
    useGrouping: true,
    maximumFractionDigits,
  }).format(Number.isFinite(value) ? value : 0);

export const formatFaCurrency = (value: number): string =>
  `${formatFaNumber(value, 2)} تومان`;
