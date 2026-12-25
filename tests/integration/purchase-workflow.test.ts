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

const suffix = randomUUID().replace(/-/g, "");
let ownerId: bigint | undefined;
let supplierId: bigint | undefined;
let ingredientId: bigint | undefined;
let purchaseId: bigint | undefined;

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
  });

  assert.equal(approved.status, "DRAFT");
  assert.equal(approved.reviewedBy?.id, ownerId.toString());

  const inventoryBeforeReceive = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
    select: { quantity: true },
  });
  assert.equal(inventoryBeforeReceive.quantity.toFixed(3), "1.000");

  await assert.rejects(
    reviewAgentPurchase(purchaseId, ownerId, { action: "APPROVE" }),
    (error: unknown) =>
      error instanceof PurchaseServiceError &&
      error.code === "RECOMMENDATION_NOT_PENDING",
  );

  const received = await receivePurchase(purchaseId);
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

  await assert.rejects(
    receivePurchase(purchaseId),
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
