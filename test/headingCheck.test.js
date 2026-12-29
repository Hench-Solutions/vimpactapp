import { describe, expect, test } from "bun:test";
import * as XLSX from "xlsx";

import { checkFileHeadings } from "../src/pages/uploads/headingCheck.js";

const type = {
  label: "IRN - Flipkart",
  headings: ["IRN ID", "Doc ID", "Invoice ID"],
};
const fileOf = (grid, bookType = "xlsx") => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(grid), "Sheet1");
  return new File(
    [XLSX.write(book, { type: "array", bookType })],
    `f.${bookType}`,
  );
};

describe("headings are checked before a file is uploaded", () => {
  test("matching headings below title rows pass, in either format", async () => {
    for (const format of ["xlsx", "xls"])
      expect(
        await checkFileHeadings(
          fileOf(
            [
              ["Report"],
              [],
              [" irn  id", "DOC ID", "Invoice ID"],
              ["A", 1, "X"],
            ],
            format,
          ),
          type,
        ),
      ).toBeNull();
  });

  test("a changed or extra column is named", async () => {
    const problem = await checkFileHeadings(
      fileOf([["IRN ID", "Doc No", "Invoice ID", "Extra"]]),
      type,
    );
    expect(problem.message).toMatch(/do not match IRN - Flipkart/);
    expect(problem.details).toEqual([
      'Column B: expected "Doc ID", found "Doc No"',
      'Column D: "Extra" is not expected',
    ]);
  });

  test("a column only some versions have may be there or not, but in its place", async () => {
    const both = { ...type, optional: ["Doc ID"] };
    const check = (row) => checkFileHeadings(fileOf([row]), both);
    expect(await check(["IRN ID", "Invoice ID"])).toBeNull();
    expect(await check(["IRN ID", "Doc ID", "Invoice ID"])).toBeNull();
    expect(
      (await check(["IRN ID", "Invoice ID", "Doc ID"])).details,
    ).toHaveLength(2);
  });

  test("a file of another document says which one it looks like", async () => {
    const bank = {
      key: "bank",
      label: "Bank Statement - HDFC",
      headings: ["Date", "Narration", "Value Dt"],
    };
    const problem = await checkFileHeadings(
      fileOf([["Date", "Narration", "Value Dt"]]),
      type,
      [type, bank],
    );
    expect(problem.message).toBe(
      "This looks like a Bank Statement - HDFC file, not IRN - Flipkart. Nothing was uploaded. Choose Bank Statement - HDFC as the file type and send it again.",
    );
  });

  test("another document's file is refused", async () => {
    const problem = await checkFileHeadings(
      fileOf([["Date", "Narration"]]),
      type,
    );
    expect(problem.message).toMatch(/IRN - Flipkart headings were not found/);
  });

  test("a Stock Status file is accepted even with extra BUSY columns", async () => {
    const stock = {
      key: "stock",
      label: "Stock Status",
      looseHeadings: true,
      headings: ["Item Details", "Parent Group", "Unit", "Price"],
    };
    expect(
      await checkFileHeadings(
        fileOf([
          ["VIMPACT CARE"],
          [
            "SKU CODE",
            "Item Details",
            "Parent Group",
            "Packaging Qty.",
            "Qty.",
            "Unit",
            "Price",
            "Amount",
          ],
        ]),
        stock,
      ),
    ).toBeNull();
    const problem = await checkFileHeadings(
      fileOf([["Item Details", "Unit", "Price"]]),
      stock,
    );
    expect(problem.message).toMatch(/Stock Status headings were not found/);
  });

  test("a file that is not a workbook is refused", async () => {
    const problem = await checkFileHeadings(
      new File(["hello"], "a.xlsx"),
      type,
    );
    expect(problem.message).toMatch(/could not be opened/);
  });
});
