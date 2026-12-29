import { expect, test } from "bun:test";

import { lineAmount, quantityProblem } from "../src/pages/stock/stockQty.js";

test("amount is quantity times price, to paise", () => {
  expect(lineAmount(310.5, 181.89)).toBe(56476.85);
  expect(lineAmount(12.5, 290.32)).toBe(3629);
});

test("PCS refuses a decimal; KG allows three places", () => {
  expect(quantityProblem("1.5", false)).toMatch(/whole numbers/);
  expect(quantityProblem("1.234", true)).toBe("");
  expect(quantityProblem("1.2345", true)).toMatch(/3 decimal/);
  expect(quantityProblem("-1", true)).toMatch(/negative/);
});
