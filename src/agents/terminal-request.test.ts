import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyTerminalRequest,
  formatStockRecommendationPreview,
  formatStockSnapshot,
} from "./terminal-request";

describe("classifyTerminalRequest", () => {
  it("routes stock and restock questions to deterministic handlers", () => {
    assert.equal(
      classifyTerminalRequest("Buat preview rekomendasi restock"),
      "restock-preview",
    );
    assert.equal(
      classifyTerminalRequest("Stok apa yang menipis?"),
      "stock-snapshot",
    );
    assert.equal(classifyTerminalRequest("Kamu siapa?"), "chat");
  });
});

describe("formatStockRecommendationPreview", () => {
  it("lists every recommendation and every skipped item", () => {
    const formatted = formatStockRecommendationPreview({
      recommendations: [
        {
          supplier: { id: "4", name: "Supplier A" },
          subtotal: "21.88",
          items: [
            {
              ingredientId: "8",
              sku: "ING-001",
              name: "Kopi",
              unit: "kg",
              currentQuantity: "1.25",
              minimumStock: "3",
              quantity: "1.75",
              unitPrice: "12.5",
              lineTotal: "21.88",
              reason: "Stok di bawah minimum.",
            },
          ],
        },
      ],
      skipped: [
        {
          ingredientId: "9",
          sku: "ING-002",
          name: "Susu",
          reason: "Sudah tercakup dalam pembelian terbuka",
          openPurchases: [{ purchaseId: "77", status: "PENDING_APPROVAL" }],
        },
      ],
      message: "Preview selesai; tidak ada pembelian yang dibuat.",
    });

    assert.match(formatted, /Supplier A/);
    assert.match(formatted, /1\.75 kg/);
    assert.match(formatted, /21\.88/);
    assert.match(formatted, /Susu/);
    assert.match(formatted, /Sudah tercakup/);
    assert.match(formatted, /#77/);
    assert.match(formatted, /PENDING_APPROVAL/);
    assert.match(formatted, /tidak ada pembelian yang dibuat/i);
  });
});

describe("formatStockSnapshot", () => {
  it("lists every low-stock ingredient and its open-purchase status", () => {
    const formatted = formatStockSnapshot({
      trackedIngredients: 2,
      lowStock: [
        {
          sku: "ING-001",
          name: "Kopi",
          unit: "kg",
          currentQuantity: "1.25",
          minimumStock: "3",
          alreadyIncludedInOpenPurchase: true,
          openPurchases: [{ purchaseId: "77", status: "PENDING_APPROVAL" }],
        },
      ],
    });

    assert.match(formatted, /Kopi/);
    assert.match(formatted, /1\.25 kg/);
    assert.match(formatted, /sudah ada di pembelian terbuka/i);
    assert.match(formatted, /#77/);
    assert.match(formatted, /PENDING_APPROVAL/);
  });
});
it("prioritizes restock preview over purchase recommendation", () => {
  assert.equal(
    classifyTerminalRequest("Buat preview rekomendasi restock"),
    "restock-preview",
  );

  assert.equal(
    classifyTerminalRequest(
      "Tolong buat pratinjau rekomendasi pembelian bahan",
    ),
    "restock-preview",
  );
});

it("keeps purchase recommendation intent separate", () => {
  assert.equal(
    classifyTerminalRequest(
      "Buat rekomendasi pembelian bahan",
    ),
    "purchase-recommendation",
  );
});