import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { describe, it } from "node:test";
import {
  buildStockRecommendationPreview,
  indexOpenPurchaseRecords,
  stockRecommendationPreviewsMatch,
  type StockRecommendationIngredient,
} from "./stock-recommendation";

const ingredient = (
  overrides: Partial<StockRecommendationIngredient> = {},
): StockRecommendationIngredient => ({
  id: BigInt(1),
  sku: "ING-001",
  name: "Kopi",
  unit: "kg",
  minimumStock: new Prisma.Decimal("3"),
  purchasePrice: new Prisma.Decimal("12.50"),
  dailyUsageAverage: new Prisma.Decimal(0),
  defaultSupplierId: BigInt(10),
  supplier: { name: "Supplier A", isActive: true },
  currentQuantity: new Prisma.Decimal("1.25"),
  ...overrides,
});

describe("indexOpenPurchaseRecords", () => {
  it("groups open purchases by ingredient and deduplicates purchase items", () => {
    const grouped = indexOpenPurchaseRecords([
      {
        ingredientId: BigInt(1),
        purchaseId: BigInt(78),
        status: "DRAFT",
      },
      {
        ingredientId: BigInt(1),
        purchaseId: BigInt(77),
        status: "PENDING_APPROVAL",
      },
      {
        ingredientId: BigInt(1),
        purchaseId: BigInt(77),
        status: "PENDING_APPROVAL",
      },
      {
        ingredientId: BigInt(2),
        purchaseId: BigInt(77),
        status: "PENDING_APPROVAL",
      },
    ]);

    assert.deepEqual(grouped.get("1"), [
      { purchaseId: "77", status: "PENDING_APPROVAL" },
      { purchaseId: "78", status: "DRAFT" },
    ]);
    assert.deepEqual(grouped.get("2"), [
      { purchaseId: "77", status: "PENDING_APPROVAL" },
    ]);
  });
});

describe("buildStockRecommendationPreview", () => {
  it("calculates precise quantities and groups preview items by supplier", () => {
    const preview = buildStockRecommendationPreview(
      [
        ingredient(),
        ingredient({
          id: BigInt(2),
          sku: "ING-002",
          name: "Susu",
          currentQuantity: new Prisma.Decimal("2"),
          purchasePrice: new Prisma.Decimal("3.25"),
        }),
      ],
      new Map(),
    );

    assert.equal(preview.recommendations.length, 1);
    assert.equal(preview.recommendations[0]?.supplier.name, "Supplier A");
    assert.equal(preview.recommendations[0]?.subtotal, "25.13");
    assert.deepEqual(
      preview.recommendations[0]?.items.map((item) => ({
        sku: item.sku,
        quantity: item.quantity,
        lineTotal: item.lineTotal,
      })),
      [
        { sku: "ING-001", quantity: "1.75", lineTotal: "21.88" },
        { sku: "ING-002", quantity: "1", lineTotal: "3.25" },
      ],
    );
    assert.deepEqual(preview.skipped, []);
  });

  it("reports already ordered, missing/inactive supplier, and invalid price items", () => {
    const preview = buildStockRecommendationPreview(
      [
        ingredient({ id: BigInt(1) }),
        ingredient({ id: BigInt(2), defaultSupplierId: null, supplier: null }),
        ingredient({
          id: BigInt(3),
          supplier: { name: "Supplier B", isActive: false },
        }),
        ingredient({
          id: BigInt(4),
          purchasePrice: new Prisma.Decimal(0),
        }),
        ingredient({
          id: BigInt(5),
          currentQuantity: new Prisma.Decimal(3),
        }),
      ],
      new Map([
        ["1", [{ purchaseId: "77", status: "PENDING_APPROVAL" }]],
      ]),
    );

    assert.deepEqual(
      preview.skipped.map((item) => item.ingredientId),
      ["1", "2", "3", "4"],
    );
    assert.equal(preview.recommendations.length, 0);
    assert.deepEqual(preview.skipped[0]?.openPurchases, [
      { purchaseId: "77", status: "PENDING_APPROVAL" },
    ]);
  });

  it("reorders above minimum stock when usage is high", () => {
    const preview = buildStockRecommendationPreview(
      [
        ingredient({
          currentQuantity: new Prisma.Decimal("4"),
          dailyUsageAverage: new Prisma.Decimal("2"),
        }),
      ],
      new Map(),
    );

    // titik pesan = max(3, 2 x 3) = 6; jumlah = 6 + 2 x 7 - 4 = 16
    assert.equal(preview.recommendations[0]?.items[0]?.quantity, "16");
  });

  it("membulatkan quantity ke atas hingga 3 desimal untuk mencegah kekurangan stok", () => {
    const preview = buildStockRecommendationPreview(
      [
        ingredient({
          minimumStock: new Prisma.Decimal("3"),
          currentQuantity: new Prisma.Decimal("1.9995"),
          dailyUsageAverage: new Prisma.Decimal(0),
        }),
      ],
      new Map(),
    );

    assert.equal(preview.recommendations[0]?.items[0]?.quantity, "1.001");
  });

  it("menerima nilai nol untuk penggunaan harian dan stok saat ini", () => {
    const preview = buildStockRecommendationPreview(
      [
        ingredient({
          currentQuantity: new Prisma.Decimal(0),
          dailyUsageAverage: new Prisma.Decimal(0),
        }),
      ],
      new Map(),
    );

    assert.equal(preview.recommendations[0]?.items[0]?.quantity, "3");
  });

  it("menolak quantity yang melebihi batas DECIMAL(12,3)", () => {
    assert.throws(
      () =>
        buildStockRecommendationPreview(
          [
            ingredient({
              minimumStock: new Prisma.Decimal("999999999.999"),
              currentQuantity: new Prisma.Decimal(0),
              dailyUsageAverage: new Prisma.Decimal(1),
            }),
          ],
          new Map(),
        ),
      RangeError,
    );
  });

  it("skips supplier totals that exceed the purchase amount limit", () => {
    const preview = buildStockRecommendationPreview(
      [
        ingredient({
          minimumStock: new Prisma.Decimal("2"),
          currentQuantity: new Prisma.Decimal(0),
          purchasePrice: new Prisma.Decimal("999999999999.99"),
        }),
      ],
      new Map(),
    );

    assert.equal(preview.recommendations.length, 0);
    assert.equal(preview.skipped[0]?.ingredientId, "1");
    assert.match(preview.skipped[0]?.reason ?? "", /batas nilai pembelian/);
  });

  it("detects when a preview changes before pending purchases are created", () => {
    const preview = buildStockRecommendationPreview([ingredient()], new Map());
    const changedPreview = buildStockRecommendationPreview(
      [ingredient({ currentQuantity: new Prisma.Decimal("2") })],
      new Map(),
    );

    assert.equal(stockRecommendationPreviewsMatch(preview, preview), true);
    assert.equal(
      stockRecommendationPreviewsMatch(preview, changedPreview),
      false,
    );
    const openPurchasePreview = buildStockRecommendationPreview(
      [ingredient()],
      new Map([
        ["1", [{ purchaseId: "77", status: "PENDING_APPROVAL" }]],
      ]),
    );
    assert.equal(
      stockRecommendationPreviewsMatch(preview, openPurchasePreview),
      false,
    );
  });
});
