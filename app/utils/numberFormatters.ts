const USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  trailingZeroDisplay: "stripIfInteger",
});

/**
 * Every dollar value in the app goes through this one function, so they all
 * read alike: two decimals ($1.50, $5,858.10), dropped only when both round
 * to zero ($1, not $1.00).
 */
export const formatCurrency = (value: number): string => USD.format(value);

/**
 * Formats a number with consistent locale settings.
 *
 * @param value - The number to format
 * @param options - Intl.NumberFormatOptions
 * @returns A formatted number string
 */
export const formatNumber = (value: number, options: Intl.NumberFormatOptions = {}) => {
  return new Intl.NumberFormat("en-US", options).format(value);
};

/**
 * Formats a percentage value.
 *
 * @param value - The number to format (e.g. 0.452 or 45.2)
 * @param isDecimal - Whether the input is a decimal (0.452) or whole number (45.2)
 * @returns A formatted percentage string
 */
export const formatPercent = (value: number, isDecimal = false) => {
  const num = isDecimal ? value : value / 100;
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(num);
};

/**
 * Formats a token balance with appropriate precision based on the amount.
 *
 * @param balance - The numeric balance to format
 * @returns A formatted balance string
 */
export const formatBalance = (balance: number): string => {
  if (balance === 0) return "0";
  if (balance < 0.0001) return balance.toExponential(2);
  if (balance < 1) return balance.toFixed(6);
  if (balance < 1000) return balance.toFixed(4);
  return balance.toFixed(2);
};
