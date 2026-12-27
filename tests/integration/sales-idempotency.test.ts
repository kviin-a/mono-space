import assert from "node:assert/strict";
import { before, after, it } from "node:test";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createTransaction } from "@/services/transaction.service";
import { formFingerprint, type FormValues } from "@/components/sales-form";
import { MenuItemServiceError, createMenuItem } from "@/services/menu-item.service";

const suffix = crypto.randomUUID().replace(/-/g, "");
let staffId: bigint;
let ingredientId: bigint;
let menuItemId: bigint;

before(async () => {
  const _owner = await prisma.users.create({
    data: {
      name: `Sales idempotency owner ${suffix}`,
      email: `sales-idem-owner-${suffix}@example.test`,
      password_hash: "integration-test-only",
      role: "OWNER",
    },
    select: { id: true },
  });

  const staff = await prisma.users.create({
    data: {
      name: `Sales idempotency staff ${suffix}`,
      email: `sales-idem-staff-${suffix}@example.test`,
      password_hash: "integration-test-only",
      role: "STAFF",
    },
    select: { id: true },
  });
  staffId = staff.id;

  const ingredient = await prisma.ingredients.create({
    data: {
      sku: `SALES-IDEM-ING-${suffix}`,
      name: `Sales idempotency ingredient ${suffix}`,
      unit: "kg",
      minimum_stock: new Prisma.Decimal("1"),
      purchase_price: new Prisma.Decimal("5"),
      inventory: { create: { quantity: new Prisma.Decimal("10") } },
    },
    select: { id: true },
  });
  ingredientId = BigInt(ingredient.id);

  const menuItem = await createMenuItem(
    {
      sku: `SALES-IDEM-MENU-${suffix}`,
      name: `Sales idempotency menu ${suffix}`,
      sellingPrice: 12.5,
      description: null,
      recipes: [{ ingredientId, quantity: 0.1 }],
    },
    "OWNER",
  );
  menuItemId = BigInt(menuItem.id);
});

after(async () => {
  try {
    if (menuItemId) {
      await prisma.menu_item_ingredients.deleteMany({ where: { menu_item_id: menuItemId } });
      await prisma.menu_items.delete({ where: { id: menuItemId } });
    }
    if (ingredientId) {
      await prisma.stock_movements.deleteMany({ where: { ingredient_id: ingredientId } });
      await prisma.inventory.deleteMany({ where: { ingredient_id: ingredientId } });
      await prisma.ingredients.delete({ where: { id: ingredientId } });
    }
    await prisma.users.deleteMany({ where: { email: { contains: suffix } } });
  } finally {
    await prisma.$disconnect();
  }
});

it("formFingerprint produces the same fingerprint for identical payloads", () => {
  const payloadA = {
    paymentMethod: "CASH",
    notes: null,
    items: [{ menuItemId: "1", quantity: 2 }],
  } as unknown as FormValues;
  const payloadB = {
    paymentMethod: "CASH",
    notes: "",
    items: [{ menuItemId: "1", quantity: 2 }],
  } as unknown as FormValues;
  assert.equal(formFingerprint(payloadA), formFingerprint(payloadB));
});

it("formFingerprint ignores item ordering", () => {
  const payloadA = {
    paymentMethod: "CASH",
    notes: null,
    items: [
      { menuItemId: "1", quantity: 1 },
      { menuItemId: "2", quantity: 2 },
    ],
  } as unknown as FormValues;
  const payloadB = {
    paymentMethod: "CASH",
    notes: null,
    items: [
      { menuItemId: "2", quantity: 2 },
      { menuItemId: "1", quantity: 1 },
    ],
  } as unknown as FormValues;
  assert.equal(formFingerprint(payloadA), formFingerprint(payloadB));
});

it("formFingerprint produces different fingerprints for different payloads", () => {
  const payloadA = {
    paymentMethod: "CASH",
    notes: null,
    items: [{ menuItemId: "1", quantity: 2 }],
  } as unknown as FormValues;
  const payloadB = {
    paymentMethod: "QRIS",
    notes: null,
    items: [{ menuItemId: "1", quantity: 2 }],
  } as unknown as FormValues;
  const payloadC = {
    paymentMethod: "CASH",
    notes: null,
    items: [{ menuItemId: "1", quantity: 3 }],
  } as unknown as FormValues;
  const payloadD = {
    paymentMethod: "CASH",
    notes: "different note",
    items: [{ menuItemId: "1", quantity: 2 }],
  } as unknown as FormValues;
  assert.notEqual(formFingerprint(payloadA), formFingerprint(payloadB));
  assert.notEqual(formFingerprint(payloadA), formFingerprint(payloadC));
  assert.notEqual(formFingerprint(payloadA), formFingerprint(payloadD));
});

it("reusing an idempotency key with the same payload returns the existing transaction without duplicating", async () => {
  assert.ok(menuItemId);
  const idempotencyKey = crypto.randomUUID();
  const input = {
    paymentMethod: "CASH" as const,
    notes: null,
    items: [{ menuItemId, quantity: 1 }],
    idempotencyKey,
  };

  const first = await createTransaction(input, "OWNER", staffId);
  assert.equal(first.code.startsWith("MS-"), true);
  assert.equal(first.items[0].quantity, 1);

  // Retrying with the same key and same payload must return the same transaction.
  const second = await createTransaction(input, "OWNER", staffId);
  assert.equal(second.id, first.id);
  assert.equal(second.code, first.code);

  // Only one transaction row should exist.
  const count = await prisma.transactions.count({
    where: { idempotency_key: idempotencyKey },
  });
  assert.equal(count, 1);

  // Only one stock movement should exist.
  const movementCount = await prisma.stock_movements.count({
    where: { reference_type: "TRANSACTION", reference_id: BigInt(first.id) },
  });
  assert.equal(movementCount, 1);

  await prisma.transactions.delete({ where: { id: BigInt(first.id) } });
});

it("a changed payload with the same idempotency key throws IDEMPOTENCY_KEY_REUSED", async () => {
  assert.ok(menuItemId);
  const idempotencyKey = crypto.randomUUID();
  const inputA = {
    paymentMethod: "CASH" as const,
    notes: null,
    items: [{ menuItemId, quantity: 1 }],
    idempotencyKey,
  };
  const inputB = {
    paymentMethod: "CASH" as const,
    notes: null,
    items: [{ menuItemId, quantity: 2 }],
    idempotencyKey,
  };

  await createTransaction(inputA, "OWNER", staffId);

  await assert.rejects(
    createTransaction(inputB, "OWNER", staffId),
    (error: unknown) =>
      error instanceof MenuItemServiceError === false &&
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code: string }).code === "IDEMPOTENCY_KEY_REUSED",
  );

  const created = await prisma.transactions.findFirst({
    where: { idempotency_key: idempotencyKey },
    select: { id: true },
  });
  assert.ok(created);
  await prisma.transactions.delete({ where: { id: created!.id } });
});
