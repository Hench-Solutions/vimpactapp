/** Quantity × master price, money to 2 decimals. */
export const lineAmount = (qty, price) => {
  const qtyMilli = Math.round(Number(qty) * 1000);
  const pricePaise = Math.round(Number(price) * 100);
  return Math.round((qtyMilli * pricePaise) / 1000) / 100;
};

export function quantityProblem(raw, allowsDecimals) {
  if (raw === "" || raw == null) return "Enter the quantity.";
  const n = Number(String(raw).replace(/,/g, ""));
  if (!Number.isFinite(n) || n < 0) return "Quantity cannot be negative.";
  if (!allowsDecimals && !Number.isInteger(n))
    return "This unit uses whole numbers only.";
  if (allowsDecimals) {
    const scaled = Math.abs(n * 1000);
    if (Math.abs(scaled - Math.round(scaled)) > 1e-6)
      return "Quantity can have at most 3 decimal places.";
  }
  return "";
}

export function formatQty(value) {
  if (value == null || value === "") return "—";
  return Number(value).toLocaleString("en-IN", { maximumFractionDigits: 3 });
}
