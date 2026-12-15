/** Formats a US dollar amount, keeping two significant digits for non-zero amounts under one cent. */
export function formatUsd(
  amount: number,
  format: (value: number, options: Intl.NumberFormatOptions) => string,
): string {
  return format(
    amount,
    amount > 0 && amount < 0.01
      ? { style: 'currency', currency: 'USD', maximumSignificantDigits: 2 }
      : { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 },
  );
}
