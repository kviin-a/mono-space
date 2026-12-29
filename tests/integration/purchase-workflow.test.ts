import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, it } from "node:test";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  PurchaseServiceError,
  receivePurchase,
  reviewAgentPurchase,
} from "@/services/purchase.service";
import {
  analyzeStockAndCreateRecommendations,
  getStockRecommendationPreview,
  StockRecommendationPreviewChangedError,
} from "@/agents/stock-monitor.agent";

const suffix = randomUUID().replace(/-/g, "");
let ownerId: bigint | undefined;
let supplierId: bigint | undefined;
let ingredientId: bigint | undefined;
let recommendationIngredientId: bigint | undefined;
let purchaseId: bigint | undefined;
const recommendationPurchaseIds: bigint[] = [];

before(async () => {
  const owner = await prisma.users.create({
    data: {
      name: `Integration owner ${suffix}`,
      email: `integration-${suffix}@example.test`,
      password_hash: "integration-test-only",
    },
    select: { id: true },
  });
  ownerId = owner.id;

  const supplier = await prisma.suppliers.create({
    data: { name: `Integration supplier ${suffix}` },
    select: { id: true },
  });
  supplierId = supplier.id;

  const ingredient = await prisma.ingredients.create({
    data: {
      default_supplier_id: supplier.id,
      sku: `TEST-${suffix}`,
      name: `Integration ingredient ${suffix}`,
      unit: "unit",
    },
    select: { id: true },
  });
  ingredientId = ingredient.id;

  await prisma.inventory.create({
    data: {
      ingredient_id: ingredient.id,
      quantity: new Prisma.Decimal("1.000"),
    },
  });

  const recommendationIngredient = await prisma.ingredients.create({
    data: {
      default_supplier_id: supplier.id,
      sku: `RESTOCK-${suffix}`,
      name: `Restock ingredient ${suffix}`,
      unit: "unit",
      minimum_stock: new Prisma.Decimal("3.000"),
      purchase_price: new Prisma.Decimal("8.00"),
    },
    select: { id: true },
  });
  recommendationIngredientId = recommendationIngredient.id;

  await prisma.inventory.create({
    data: {
      ingredient_id: recommendationIngredient.id,
      quantity: new Prisma.Decimal("0.500"),
    },
  });

  const purchase = await prisma.purchases.create({
    data: {
      supplier_id: supplier.id,
      invoice_number: `TEST-PO-${suffix}`,
      status: "PENDING_APPROVAL",
      subtotal: new Prisma.Decimal("20.00"),
      purchase_items: {
        create: {
          ingredient_id: ingredient.id,
          quantity: new Prisma.Decimal("2.500"),
          unit_price: new Prisma.Decimal("8.00"),
          line_total: new Prisma.Decimal("20.00"),
        },
      },
    },
    select: { id: true },
  });
  purchaseId = purchase.id;
});

after(async () => {
  try {
    if (purchaseId) {
      await prisma.stock_movements.deleteMany({
        where: { reference_type: "PURCHASE", reference_id: purchaseId },
      });
      await prisma.purchases.deleteMany({ where: { id: purchaseId } });
    }

    for (const recommendationPurchaseId of recommendationPurchaseIds) {
      await prisma.purchases.deleteMany({
        where: { id: recommendationPurchaseId },
      });
    }

    if (recommendationIngredientId) {
      await prisma.inventory.deleteMany({
        where: { ingredient_id: recommendationIngredientId },
      });
      await prisma.ingredients.deleteMany({
        where: { id: recommendationIngredientId },
      });
    }

    if (ingredientId) {
      await prisma.inventory.deleteMany({
        where: { ingredient_id: ingredientId },
      });
      await prisma.ingredients.deleteMany({ where: { id: ingredientId } });
    }

    if (supplierId) {
      await prisma.suppliers.deleteMany({ where: { id: supplierId } });
    }

    if (ownerId) {
      await prisma.users.deleteMany({ where: { id: ownerId } });
    }
  } finally {
    await prisma.$disconnect();
  }
});

it("approves without changing stock and receives the purchase exactly once", async () => {
  assert.ok(ownerId);
  assert.ok(ingredientId);
  assert.ok(purchaseId);

  const approved = await reviewAgentPurchase(purchaseId, ownerId, {
    action: "APPROVE",
  }, "OWNER");

  assert.equal(approved.status, "DRAFT");
  assert.equal(approved.reviewedBy?.id, ownerId.toString());

  const inventoryBeforeReceive = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
    select: { quantity: true },
  });
  assert.equal(inventoryBeforeReceive.quantity.toFixed(3), "1.000");

  await assert.rejects(
    reviewAgentPurchase(purchaseId, ownerId, { action: "APPROVE" }, "OWNER"),
    (error: unknown) =>
      error instanceof PurchaseServiceError &&
      error.code === "RECOMMENDATION_NOT_PENDING",
  );

  const received = await receivePurchase(purchaseId, "OWNER", ownerId);
  assert.equal(received.status, "RECEIVED");

  const inventoryAfterReceive = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
    select: { quantity: true },
  });
  assert.equal(inventoryAfterReceive.quantity.toFixed(3), "3.500");

  const movementsAfterReceive = await prisma.stock_movements.count({
    where: {
      ingredient_id: ingredientId,
      reference_type: "PURCHASE",
      reference_id: purchaseId,
    },
  });
  assert.equal(movementsAfterReceive, 1);
  const receivedMovement = await prisma.stock_movements.findFirstOrThrow({
    where: {
      ingredient_id: ingredientId,
      reference_type: "PURCHASE",
      reference_id: purchaseId,
    },
    select: { created_by: true },
  });
  assert.equal(receivedMovement.created_by, ownerId);

  await assert.rejects(
    receivePurchase(purchaseId, "OWNER", ownerId),
    (error: unknown) =>
      error instanceof PurchaseServiceError &&
      error.code === "PURCHASE_NOT_DRAFT",
  );

  const inventoryAfterDuplicateReceive = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
    select: { quantity: true },
  });
  assert.equal(inventoryAfterDuplicateReceive.quantity.toFixed(3), "3.500");
  assert.equal(
    await prisma.stock_movements.count({
      where: {
        ingredient_id: ingredientId,
        reference_type: "PURCHASE",
        reference_id: purchaseId,
      },
    }),
    1,
  );
});

it("creates pending recommendations only when the confirmed preview is still current", async () => {
  assert.ok(ownerId);
  assert.ok(recommendationIngredientId);
  const targetIngredientId = recommendationIngredientId;

  const firstPreview = await getStockRecommendationPreview();
  assert.ok(
    firstPreview.recommendations.some((group) =>
      group.items.some(
        (item) => item.ingredientId === targetIngredientId.toString(),
      ),
    ),
  );

  await prisma.inventory.update({
    where: { ingredient_id: targetIngredientId },
    data: { quantity: new Prisma.Decimal("3.000") },
  });

  await assert.rejects(
    analyzeStockAndCreateRecommendations(ownerId, firstPreview),
    (error: unknown) =>
      error instanceof StockRecommendationPreviewChangedError,
  );
  assert.equal(
    await prisma.purchases.count({ where: { created_by: ownerId } }),
    0,
  );

  await prisma.inventory.update({
    where: { ingredient_id: targetIngredientId },
    data: { quantity: new Prisma.Decimal("0.500") },
  });
  const confirmedPreview = await getStockRecommendationPreview();
  const result = await analyzeStockAndCreateRecommendations(
    ownerId,
    confirmedPreview,
  );

  recommendationPurchaseIds.push(
    ...result.recommendations.map((recommendation) =>
      BigInt(recommendation.purchaseId),
    ),
  );
  assert.ok(result.recommendations.length > 0);
  assert.ok(
    result.recommendations.every(
      (recommendation) => recommendation.status === "PENDING_APPROVAL",
    ),
  );
  assert.ok(
    result.recommendations.some((recommendation) =>
      recommendation.items.some(
        (item) => item.ingredientId === targetIngredientId.toString(),
      ),
    ),
  );
});

it("mengizinkan hanya satu request EDIT rekomendasi secara bersamaan", async () => {
  assert.ok(ownerId);
  assert.ok(purchaseId);

  const purchase = await prisma.purchases.findUniqueOrThrow({
    where: { id: purchaseId },
    select: {
      purchase_items: {
        select: { id: true, quantity: true, unit_price: true },
      },
    },
  });
  assert.ok(purchase);

  const item = purchase.purchase_items[0];
  assert.ok(item);

  const results = await Promise.allSettled([
    reviewAgentPurchase(
      purchaseId,
      ownerId,
      { action: "EDIT", items: [{ purchaseItemId: item.id, quantity: 3 }] },
      "OWNER",
    ),
    reviewAgentPurchase(
      purchaseId,
      ownerId,
      { action: "EDIT", items: [{ purchaseItemId: item.id, quantity: 5 }] },
      "OWNER",
    ),
  ]);

  const fulfilled = results.filter((r) => r.status === "fulfilled");
  const rejected = results.filter((r) => r.status === "rejected");

  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);

  const finalPurchase = await prisma.purchases.findUniqueOrThrow({
    where: { id: purchaseId },
    select: { status: true, subtotal: true },
  });
  assert.equal(finalPurchase.status, "PENDING_APPROVAL");

  const finalItems = await prisma.purchase_items.findMany({
    where: { purchase_id: purchaseId },
    select: { quantity: true, line_total: true },
  });
  assert.equal(finalItems.length, 1);
  // Hanya satu quantity yang menang, bukan keduanya
  assert.ok(
    finalItems[0].quantity.equals(new Prisma.Decimal("3")) ||
      finalItems[0].quantity.equals(new Prisma.Decimal("5")),
  );
});
