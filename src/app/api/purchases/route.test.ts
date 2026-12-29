import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseCreatePurchase } from "./route";

function body(quantity: number, unitPrice: number) {
  return {
    supplierId: "1",
    invoiceNumber: null,
    notes: null,
    items: [{ ingredientId: "1", quantity, unitPrice }],
  };
}

describe("parseCreatePurchase batas DECIMAL", () => {
  it("menerima batas maksimum quantity dan harga", () => {
    const result = parseCreatePurchase(
      body(999_999_999.999, 999_999_999_999.99),
    );
    assert.ok(!("error" in result));
  });

  it("menolak quantity melebihi batas maksimum", () => {
    const result = parseCreatePurchase(
      body(999_999_999.9991, 1),
    );
    assert.ok("error" in result);
  });

  it("menolak harga melebihi batas maksimum", () => {
    const result = parseCreatePurchase(
      body(1, 999_999_999_999.991),
    );
    assert.ok("error" in result);
  });
});
