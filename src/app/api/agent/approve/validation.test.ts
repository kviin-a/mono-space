import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseAgentPurchaseDecision } from "./validation";

describe("parseAgentPurchaseDecision", () => {
  it("parses an approval and preserves its positive ID", () => {
    assert.deepEqual(parseAgentPurchaseDecision({
      purchaseId: "2",
      action: "APPROVE",
    }), {
      value: {
        purchaseId: BigInt("2"),
        action: "APPROVE",
      },
    });
  });

  it("rejects invalid and out-of-range purchase IDs", () => {
    for (const purchaseId of [
      0,
      -1,
      1.5,
      Number.MAX_SAFE_INTEGER + 1,
      "18446744073709551616",
    ]) {
      assert.ok(
        "error" in parseAgentPurchaseDecision({
          purchaseId,
          action: "APPROVE",
        }),
        `expected purchaseId ${String(purchaseId)} to be rejected`,
      );
    }
  });

  it("requires an EDIT request to contain valid unique item IDs and quantities", () => {
    assert.deepEqual(parseAgentPurchaseDecision({
      purchaseId: 2,
      action: "EDIT",
      items: [
        { purchaseItemId: "7", quantity: 2.125 },
        { purchaseItemId: 8, quantity: 1 },
      ],
    }), {
      value: {
        purchaseId: BigInt("2"),
        action: "EDIT",
        items: [
          { purchaseItemId: BigInt("7"), quantity: 2.125 },
          { purchaseItemId: BigInt("8"), quantity: 1 },
        ],
      },
    });

    const invalidEdits = [
      { purchaseId: 2, action: "EDIT", items: [] },
      {
        purchaseId: 2,
        action: "EDIT",
        items: [
          { purchaseItemId: 7, quantity: 1 },
          { purchaseItemId: "7", quantity: 2 },
        ],
      },
      {
        purchaseId: 2,
        action: "EDIT",
        items: [{ purchaseItemId: 7, quantity: 0 }],
      },
      {
        purchaseId: 2,
        action: "EDIT",
        items: [{ purchaseItemId: 7, quantity: 1.0001 }],
      },
      {
        purchaseId: 2,
        action: "EDIT",
        items: [{ purchaseItemId: 7, quantity: 1, unitPrice: 1 }],
      },
    ];

    for (const body of invalidEdits) {
      assert.ok("error" in parseAgentPurchaseDecision(body));
    }
  });

  it("rejects unexpected fields and item data on non-edit actions", () => {
    assert.ok(
      "error" in parseAgentPurchaseDecision({
        purchaseId: 2,
        action: "APPROVE",
        items: [],
      }),
    );
    assert.ok(
      "error" in parseAgentPurchaseDecision({
        purchaseId: 2,
        action: "REJECT",
        extra: true,
      }),
    );
  });
});
