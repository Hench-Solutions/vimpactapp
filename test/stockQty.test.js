import { expect, test } from "bun:test";

import {
  formatQty,
  quantityProblem,
  toQuantity,
} from "../src/pages/stock/stockQty.js";

test("PCS refuses a decimal; KG allows three places", () => {
  expect(quantityProblem("1.5", false)).toMatch(/whole numbers/);
  expect(quantityProblem("1.234", true)).toBe("");
  expect(quantityProblem("1.2345", true)).toMatch(/3 decimal/);
  expect(quantityProblem("-1", true)).toMatch(/negative/);
  expect(quantityProblem("0", false)).toBe("");
  expect(quantityProblem(" ", true)).toMatch(/Enter the quantity/);
});

test("large quantities follow the API's limits", () => {
  expect(quantityProblem("987654321.123", true)).toBe("");
  expect(quantityProblem("1234567.891", true)).toBe("");
  expect(quantityProblem("1234567.8912", true)).toMatch(/3 decimal/);
  expect(quantityProblem("2000000001", false)).toMatch(/too large/);
});

test("commas are accepted only between groups of digits", () => {
  expect(quantityProblem(formatQty(1234567.5), true)).toBe("");
  expect(quantityProblem("1,234,567", false)).toBe("");
  expect(toQuantity("12,34,567.5")).toBe(1234567.5);
  expect(quantityProblem("1,5", true)).toMatch(/as a number/);
  expect(quantityProblem("1.2,5", true)).toMatch(/as a number/);
});
