export function quantityProblem(raw, allowsDecimals) {
  const text = String(raw ?? "")
    .trim()
    .replace(/,/g, "");
  if (!text) return "Enter the quantity.";
  if (!/^-?\d+(\.\d+)?$/.test(text)) return "Enter the quantity as a number.";
  const n = Number(text);
  if (n < 0) return "Quantity cannot be negative.";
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
