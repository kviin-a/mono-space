import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, it } from "node:test";
import { prisma } from "@/lib/prisma";
import {
  createTransaction,
  TransactionServiceError,
} from "@/services/transaction.service";

const suffix = randomUUID().replace(/-/g, "");
let userId: bigint;
let supplierId: bigint;
let categoryId: bigint;
let ingredientId: bigint;
let menuItemId: bigint;

before(async () => {
  const user = await prisma.users.create({
    data: {
      name: `Inventory audit ${suffix}`,
      email: `inventory-audit-${suffix}@example.test`,
      password_hash: "integration-test-only",
      role: "OWNER",
    },
  });
  userId = user.id;

  const supplier = await prisma.suppliers.create({
    data: { name: `Inventory audit supplier ${suffix}` },
  });
  supplierId = supplier.id;

  const category = await prisma.categories.create({
    data: { name: `Inventory audit ${suffix}` },
  });
  categoryId = category.id;

  const ingredient = await prisma.ingredients.create({
    data: {
      sku: `INV-AUDIT-${suffix}`,
      name: "Inventory audit ingredient",
      unit: "pcs",
      category_id: categoryId,
      default_supplier_id: supplierId,
      purchase_price: "10.00",
      inventory: { create: { quantity: "5.000" } },
    },
  });
  ingredientId = ingredient.id;

  const menuItem = await prisma.menu_items.create({
    data: {
      sku: `INV-MENU-${suffix}`,
      name: "Inventory audit menu",
      selling_price: "25.00",
      menu_item_ingredients: {
        create: { ingredient_id: ingredientId, quantity: "1.000" },
      },
    },
  });
  menuItemId = menuItem.id;
});

after(async () => {
  await prisma.stock_movements.deleteMany({
    where: { ingredient_id: ingredientId },
  });
  await prisma.transaction_items.deleteMany({
    where: { menu_item_id: menuItemId },
  });
  await prisma.transactions.deleteMany({
    where: { created_by: userId },
  });
  await prisma.menu_item_ingredients.deleteMany({
    where: { menu_item_id: menuItemId },
  });
  await prisma.menu_items.deleteMany({ where: { id: menuItemId } });
  await prisma.inventory.deleteMany({ where: { ingredient_id: ingredientId } });
  await prisma.ingredients.deleteMany({ where: { id: ingredientId } });
  await prisma.suppliers.deleteMany({ where: { id: supplierId } });
  await prisma.categories.deleteMany({ where: { id: categoryId } });
  await prisma.users.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

async function setStock(quantity: string) {
  await prisma.inventory.update({
    where: { ingredient_id: ingredientId },
    data: { quantity },
  });
}

it("creates a sale and deducts inventory according to the recipe", async () => {
  await setStock("5.000");
  const transaction = await createTransaction(
    {
      paymentMethod: "CASH",
      notes: null,
      items: [{ menuItemId, quantity: 2 }],
    },
    "OWNER",
    userId,
  );

  assert.equal(transaction.items[0]?.quantity, 2);
  assert.equal(Number(transaction.items[0]?.lineTotal), 50);
  const inventory = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  assert.equal(Number(inventory.quantity.toString()), 3);

  const movements = await prisma.stock_movements.findMany({
    where: {
      reference_type: "TRANSACTION",
      reference_id: BigInt(transaction.id),
    },
  });
  assert.equal(movements.length, 1);
  assert.equal(Number(movements[0]?.quantity.toString()), 2);
});

it("rejects insufficient stock and rolls back the sale header", async () => {
  await setStock("1.000");
  const beforeCount = await prisma.transactions.count({
    where: { created_by: userId },
  });

  await assert.rejects(
    createTransaction(
      {
        paymentMethod: "CASH",
        notes: null,
        items: [{ menuItemId, quantity: 2 }],
      },
      "OWNER",
      userId,
    ),
    (error: unknown) =>
      error instanceof TransactionServiceError &&
      error.code === "INSUFFICIENT_STOCK",
  );

  assert.equal(
    await prisma.transactions.count({ where: { created_by: userId } }),
    beforeCount,
  );
  const inventory = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  assert.equal(Number(inventory.quantity.toString()), 1);
});

it("allows only one of two concurrent sales to consume final stock", async () => {
  await setStock("1.000");
  const results = await Promise.allSettled([
    createTransaction(
      { paymentMethod: "CASH", notes: null, items: [{ menuItemId, quantity: 1 }] },
      "OWNER",
      userId,
    ),
    createTransaction(
      { paymentMethod: "CASH", notes: null, items: [{ menuItemId, quantity: 1 }] },
      "OWNER",
      userId,
    ),
  ]);

  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  const inventory = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  assert.equal(Number(inventory.quantity.toString()), 0);
});

it("returns the existing sale for duplicate idempotency retries", async () => {
  await setStock("2.000");
  const input = {
    paymentMethod: "CASH" as const,
    notes: null,
    items: [{ menuItemId, quantity: 1 }],
    idempotencyKey: `inventory-retry-${suffix}`,
  };

  const beforeCount = await prisma.transactions.count({
    where: { created_by: userId },
  });
  const first = await createTransaction(input, "OWNER", userId);
  const retry = await createTransaction(input, "OWNER", userId);

  const inventory = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  assert.equal(Number(inventory.quantity.toString()), 1);
  assert.equal(first.id, retry.id);

  const transactions = await prisma.transactions.count({
    where: { created_by: userId },
  });
  assert.equal(transactions, beforeCount + 1);
});

it("handles concurrent idempotency retries with the same key", async () => {
  await setStock("2.000");
  const input = {
    paymentMethod: "CASH" as const,
    notes: null,
    items: [{ menuItemId, quantity: 1 }],
    idempotencyKey: `inventory-concurrent-${suffix}`,
  };

  const beforeCount = await prisma.transactions.count({
    where: { created_by: userId },
  });
  const beforeMovements = await prisma.stock_movements.count({
    where: { created_by: userId },
  });

  const results = await Promise.allSettled([
    createTransaction(input, "OWNER", userId),
    createTransaction(input, "OWNER", userId),
  ]);

  assert.equal(results.filter((r) => r.status === "fulfilled").length, 2);
  const [first, second] = results.map((r) =>
    r.status === "fulfilled" ? r.value : null,
  );
  assert.ok(first && second);
  assert.equal(first.id, second.id);

  const transactions = await prisma.transactions.count({
    where: { created_by: userId },
  });
  assert.equal(transactions, beforeCount + 1);

  const inventory = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  assert.equal(Number(inventory.quantity.toString()), 1);

  const movements = await prisma.stock_movements.count({
    where: { created_by: userId },
  });
  assert.equal(movements, beforeMovements + 1);
});

it("rejects reuse of an idempotency key with different request data", async () => {
  await setStock("5.000");
  const key = `inventory-conflict-${suffix}`;
  await createTransaction(
    {
      paymentMethod: "CASH",
      notes: null,
      items: [{ menuItemId, quantity: 1 }],
      idempotencyKey: key,
    },
    "OWNER",
    userId,
  );

  await assert.rejects(
    createTransaction(
      {
        paymentMethod: "CASH",
        notes: "different",
        items: [{ menuItemId, quantity: 1 }],
        idempotencyKey: key,
      },
      "OWNER",
      userId,
    ),
    (error: unknown) =>
      error instanceof TransactionServiceError &&
      error.code === "IDEMPOTENCY_KEY_REUSED",
  );
});
