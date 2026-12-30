import { expect, test } from "bun:test";

import { quantityProblem } from "../src/pages/stock/stockQty.js";

test("PCS refuses a decimal; KG allows three places", () => {
  expect(quantityProblem("1.5", false)).toMatch(/whole numbers/);
  expect(quantityProblem("1.234", true)).toBe("");
  expect(quantityProblem("1.2345", true)).toMatch(/3 decimal/);
  expect(quantityProblem("-1", true)).toMatch(/negative/);
  expect(quantityProblem("0", false)).toBe("");
  expect(quantityProblem(" ", true)).toMatch(/Enter the quantity/);
});
