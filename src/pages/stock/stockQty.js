// The same limits as the API's stockQty.js.
const MAX_QTY = 2_000_000_000;
// Commas only group digits, as 1,234,567 or 12,34,567: "1,5" is not 15.
const NUMBER = /^-?(\d+|\d{1,3}(,\d{2,3})*,\d{3})(\.\d+)?$/;

/** The number typed, once quantityProblem has passed it. */
export const toQuantity = (raw) => Number(raw.replace(/,/g, ""));

export function quantityProblem(raw, allowsDecimals) {
  const text = String(raw ?? "").trim();
  if (!text) return "Enter the quantity.";
  if (!NUMBER.test(text)) return "Enter the quantity as a number.";
  const n = toQuantity(text);
  if (n < 0) return "Quantity cannot be negative.";
  if (n > MAX_QTY) return "Quantity is too large.";
  if (!allowsDecimals)
    return Number.isInteger(n) ? "" : "This unit uses whole numbers only.";
  const scaled = n * 1000;
  // Large numbers carry a little more rounding error of their own.
  return (
      Math.abs(scaled - Math.round(scaled)) > Math.max(1e-6, scaled * 4e-15)
    ) ?
      "Quantity can have at most 3 decimal places."
    : "";
}

export const formatQty = (value) =>
  Number(value).toLocaleString("en-IN", { maximumFractionDigits: 3 });
