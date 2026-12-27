import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { after, before, it } from "node:test";
import { Prisma } from "@prisma/client";
import { POST as postShopChat } from "@/app/api/shop/chat/route";
import { parseIsActiveFilter } from "@/lib/active-filter";
import { prisma } from "@/lib/prisma";
import {
  consumeApiRateLimit,
  hashRateLimitSubject,
  rateLimitResponse,
} from "@/lib/api-rate-limit";
import {
  clearLoginFailures,
  isLoginBlocked,
  recordFailedLogin,
} from "@/lib/login-rate-limit";
import {
  createIngredient,
  IngredientServiceError,
  listIngredients,
  updateIngredient,
  deleteIngredient,
} from "@/services/ingredient.service";
import {
  MenuItemServiceError,
  createMenuItem,
  deleteMenuItem,
  listMenuItems,
  updateMenuItem,
} from "@/services/menu-item.service";
import {
  createPurchase,
  listPurchases,
  PurchaseServiceError,
  receivePurchase,
  reviewAgentPurchase,
} from "@/services/purchase.service";
import {
  createTransaction,
  TransactionServiceError,
} from "@/services/transaction.service";
import {
  deleteSupplier,
  listSuppliers,
  SupplierPermissionError,
  updateSupplier,
} from "@/services/supplier.service";

const suffix = randomUUID().replace(/-/g, "");
let ownerId: bigint;
let staffId: bigint;
let supplierId: bigint;
let categoryId: bigint;
let ingredientId: bigint;
let menuItemId: bigint;
let inactiveIngredientMenuItemId: bigint | undefined;
let transactionId: bigint;
let auditTransactionId: bigint | undefined;
let draftPurchaseId: bigint;
let pendingPurchaseId: bigint;

before(async () => {
  const owner = await prisma.users.create({
    data: {
      name: `Hardening owner ${suffix}`,
      email: `hardening-owner-${suffix}@example.test`,
      password_hash: "integration-test-only",
      role: "OWNER",
    },
    select: { id: true },
  });
  ownerId = owner.id;

  const staff = await prisma.users.create({
    data: {
      name: `Hardening staff ${suffix}`,
      email: `hardening-staff-${suffix}@example.test`,
      password_hash: "integration-test-only",
      role: "STAFF",
    },
    select: { id: true },
  });
  staffId = staff.id;

  const category = await prisma.categories.create({
    data: { name: `Hardening category ${suffix}` },
    select: { id: true },
  });
  categoryId = category.id;

  const supplier = await prisma.suppliers.create({
    data: { name: `Hardening supplier ${suffix}` },
    select: { id: true },
  });
  supplierId = supplier.id;

  const ingredient = await createIngredient(
    {
      categoryId,
      supplierId,
      sku: `HARD-ING-${suffix}`,
      name: `Hardening ingredient ${suffix}`,
      unit: "kg",
      minimumStock: 2,
      purchasePrice: 4.5,
      initialQuantity: 6.5,
    },
    "OWNER",
    ownerId,
  );
  ingredientId = BigInt(ingredient.id);

  const menuItem = await createMenuItem(
    {
      sku: `HARD-MENU-${suffix}`,
      name: `Hardening menu ${suffix}`,
      sellingPrice: 12.5,
      description: "Original",
      recipes: [{ ingredientId, quantity: 0.1 }],
    },
    "OWNER",
  );
  menuItemId = BigInt(menuItem.id);

  const transaction = await prisma.transactions.create({
    data: {
      transaction_code: `HARDENING-${suffix}`,
      total_amount: new Prisma.Decimal("12.50"),
      transaction_items: {
        create: {
          menu_item_id: menuItemId,
          quantity: 1,
          unit_price: new Prisma.Decimal("12.50"),
          line_total: new Prisma.Decimal("12.50"),
        },
      },
    },
    select: { id: true },
  });
  transactionId = transaction.id;

  const draft = await createPurchase(
    {
      supplierId,
      invoiceNumber: `HARD-DRAFT-${suffix}`,
      notes: null,
      items: [{ ingredientId, quantity: 1, unitPrice: 4.5 }],
    },
    "STAFF",
    staffId,
  );
  draftPurchaseId = BigInt(draft.id);

  const pending = await prisma.purchases.create({
    data: {
      supplier_id: supplierId,
      invoice_number: `HARD-PENDING-${suffix}`,
      status: "PENDING_APPROVAL",
      subtotal: new Prisma.Decimal("4.50"),
      purchase_items: {
        create: {
          ingredient_id: ingredientId,
          quantity: new Prisma.Decimal("1.000"),
          unit_price: new Prisma.Decimal("4.50"),
          line_total: new Prisma.Decimal("4.50"),
        },
      },
    },
    select: { id: true },
  });
  pendingPurchaseId = pending.id;
});

after(async () => {
  try {
    await prisma.api_rate_limits.deleteMany({
      where: {
        subject_hash: {
          in: [
            hashRateLimitSubject("integration-hardening", suffix),
            hashRateLimitSubject(
              "integration-hardening-concurrent",
              suffix,
            ),
          ],
        },
      },
    });
    if (transactionId) {
      await prisma.transactions.deleteMany({ where: { id: transactionId } });
    }
    if (auditTransactionId) {
      await prisma.transactions.deleteMany({
        where: { id: auditTransactionId },
      });
    }
    if (supplierId) {
      await prisma.purchases.deleteMany({
        where: { supplier_id: supplierId },
      });
    }
    if (menuItemId) {
      await prisma.menu_item_ingredients.deleteMany({
        where: { menu_item_id: menuItemId },
      });
      await prisma.menu_items.deleteMany({ where: { id: menuItemId } });
    }
    if (inactiveIngredientMenuItemId) {
      await prisma.menu_item_ingredients.deleteMany({
        where: { menu_item_id: inactiveIngredientMenuItemId },
      });
      await prisma.menu_items.deleteMany({
        where: { id: inactiveIngredientMenuItemId },
      });
    }
    if (ingredientId) {
      await prisma.stock_movements.deleteMany({
        where: { ingredient_id: ingredientId },
      });
      await prisma.inventory.deleteMany({
        where: { ingredient_id: ingredientId },
      });
      await prisma.ingredients.deleteMany({ where: { id: ingredientId } });
    }
    if (categoryId) {
      await prisma.categories.deleteMany({ where: { id: categoryId } });
    }
    if (supplierId) {
      await prisma.suppliers.deleteMany({ where: { id: supplierId } });
    }
    await prisma.users.deleteMany({
      where: { email: { contains: suffix } },
    });
  } finally {
    await prisma.$disconnect();
  }
});

it("allows OWNER supplier updates and rejects STAFF updates", async () => {
  assert.ok(supplierId);
  const updated = await updateSupplier(
    supplierId,
    {
      name: `Updated supplier ${suffix}`,
      contactPerson: "Owner edit",
      phone: null,
      email: null,
      address: null,
      notes: null,
    },
    "OWNER",
  );
  assert.equal(updated.name, `Updated supplier ${suffix}`);

  await assert.rejects(
    updateSupplier(
      supplierId,
      {
        name: "Staff edit",
        contactPerson: null,
        phone: null,
        email: null,
        address: null,
        notes: null,
      },
      "STAFF",
    ),
    (error: unknown) =>
      error instanceof SupplierPermissionError &&
      error.code === "SUPPLIER_FORBIDDEN",
  );
});

it("deactivates a supplier with ingredient and purchase history", async () => {
  assert.ok(supplierId);
  const result = await deleteSupplier(supplierId, "OWNER");
  assert.equal(result.deleted, false);
  assert.equal(result.isActive, false);

  const supplier = await prisma.suppliers.findUniqueOrThrow({
    where: { id: supplierId },
    select: { is_active: true },
  });
  assert.equal(supplier.is_active, false);
  assert.equal(
    await prisma.purchases.count({ where: { id: draftPurchaseId } }),
    1,
  );
});

it("attributes the initial stock movement to the ingredient creator", async () => {
  assert.ok(ingredientId);
  const movement = await prisma.stock_movements.findFirstOrThrow({
    where: {
      ingredient_id: ingredientId,
      reference_type: "INITIAL_STOCK",
      reference_id: ingredientId,
    },
    select: { created_by: true },
  });
  assert.equal(movement.created_by, ownerId);
});

it("allows OWNER ingredient updates, rejects STAFF, and leaves inventory unchanged", async () => {
  assert.ok(ingredientId);
  const updated = await updateIngredient(
    ingredientId,
    {
      sku: `HARD-ING-EDIT-${suffix}`,
      name: `Edited ingredient ${suffix}`,
      unit: "g",
      categoryId,
      supplierId,
      minimumStock: 3.25,
      purchasePrice: 7.75,
    },
    "OWNER",
  );
  assert.equal(updated.purchasePrice, "7.75");

  await assert.rejects(
    updateIngredient(
      ingredientId,
      {
        sku: `HARD-ING-STAFF-${suffix}`,
        name: "Staff edit",
        unit: "kg",
        categoryId,
        supplierId,
        minimumStock: 0,
        purchasePrice: 0,
      },
      "STAFF",
    ),
    (error: unknown) =>
      error instanceof IngredientServiceError &&
      error.code === "INGREDIENT_FORBIDDEN",
  );

  const inventory = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
    select: { quantity: true },
  });
  assert.equal(inventory.quantity.toFixed(3), "6.500");
});

it("allows OWNER menu edits while preserving transaction snapshots", async () => {
  assert.ok(menuItemId);
  const updated = await updateMenuItem(
    menuItemId,
    {
      sellingPrice: 15,
      description: "Updated without rewriting sold lines",
      recipes: [{ ingredientId, quantity: 0.2 }],
    },
    "OWNER",
  );
  assert.equal(updated.sellingPrice, "15");
  assert.equal(updated.recipes[0]?.quantity, "0.2");

  await assert.rejects(
    updateMenuItem(
      menuItemId,
      { name: "Historical name change" },
      "OWNER",
    ),
    (error: unknown) =>
      error instanceof MenuItemServiceError &&
      error.code === "MENU_ITEM_HISTORY_LOCKED",
  );

  const item = await prisma.transaction_items.findFirstOrThrow({
    where: { transaction_id: transactionId },
    select: { unit_price: true, line_total: true, menu_item_id: true },
  });
  assert.equal(item.unit_price.toFixed(2), "12.50");
  assert.equal(item.line_total.toFixed(2), "12.50");
  assert.equal(item.menu_item_id, menuItemId);
});

it("attributes transactions and sale stock movements to the creating user", async () => {
  assert.ok(menuItemId);
  assert.ok(staffId);
  const transaction = await createTransaction(
    {
      paymentMethod: "CASH",
      notes: null,
      items: [{ menuItemId, quantity: 1 }],
    },
    "STAFF",
    staffId,
  );
  auditTransactionId = BigInt(transaction.id);
  const createdTransaction = await prisma.transactions.findUniqueOrThrow({
    where: { id: auditTransactionId },
    select: { created_by: true },
  });
  assert.equal(createdTransaction.created_by, staffId);

  const movements = await prisma.stock_movements.findMany({
    where: {
      reference_type: "TRANSACTION",
      reference_id: auditTransactionId,
    },
    select: { created_by: true },
  });
  assert.equal(movements.length, 1);
  assert.equal(movements[0]?.created_by, staffId);
});

it("rejects STAFF menu mutations and soft-deletes menu with transaction history", async () => {
  assert.ok(menuItemId);
  await assert.rejects(
    createMenuItem(
      {
        sku: `HARD-STAFF-MENU-${suffix}`,
        name: "Staff menu",
        sellingPrice: 1,
        description: null,
        recipes: [{ ingredientId, quantity: 1 }],
      },
      "STAFF",
    ),
    (error: unknown) =>
      error instanceof MenuItemServiceError &&
      error.code === "MENU_ITEM_FORBIDDEN",
  );
  await assert.rejects(
    updateMenuItem(menuItemId, { sellingPrice: 1 }, "STAFF"),
    (error: unknown) =>
      error instanceof MenuItemServiceError &&
      error.code === "MENU_ITEM_FORBIDDEN",
  );
  await assert.rejects(
    deleteMenuItem(menuItemId, "STAFF"),
    (error: unknown) =>
      error instanceof MenuItemServiceError &&
      error.code === "MENU_ITEM_FORBIDDEN",
  );

  const deleted = await deleteMenuItem(menuItemId, "OWNER");
  assert.equal(deleted.deleted, false);
  const menu = await prisma.menu_items.findUniqueOrThrow({
    where: { id: menuItemId },
    select: { is_active: true },
  });
  assert.equal(menu.is_active, false);
  assert.equal(
    await prisma.transaction_items.count({
      where: { transaction_id: transactionId },
    }),
    1,
  );
  await assert.rejects(
    createTransaction(
      {
        paymentMethod: "CASH",
        notes: null,
        items: [{ menuItemId, quantity: 1 }],
      },
      "STAFF",
      staffId,
    ),
    (error: unknown) =>
      error instanceof Error &&
      "code" in error &&
      error.code === "MENU_ITEM_NOT_FOUND",
  );
});

it("keeps an ingredient and its stock history when deleting a used ingredient", async () => {
  assert.ok(ingredientId);
  const result = await deleteIngredient(ingredientId, "OWNER");
  assert.equal(result.isActive, false);

  const ingredient = await prisma.ingredients.findUniqueOrThrow({
    where: { id: ingredientId },
    select: { is_active: true },
  });
  assert.equal(ingredient.is_active, false);
  assert.equal(
    await prisma.menu_item_ingredients.count({
      where: { ingredient_id: ingredientId },
    }),
    1,
  );
  assert.equal(
    await prisma.stock_movements.count({
      where: {
        ingredient_id: ingredientId,
        reference_type: "INITIAL_STOCK",
      },
    }),
    1,
  );
  assert.equal(
    (await prisma.inventory.findUniqueOrThrow({
      where: { ingredient_id: ingredientId },
      select: { quantity: true },
    })).quantity.toFixed(3),
    "6.300",
  );

  const inactiveIngredientMenuItem = await prisma.menu_items.create({
    data: {
      sku: `HARD-INACTIVE-RECIPE-${suffix}`,
      name: `Inactive recipe menu ${suffix}`,
      selling_price: new Prisma.Decimal("1.00"),
      menu_item_ingredients: {
        create: {
          ingredient_id: ingredientId,
          quantity: new Prisma.Decimal("0.100"),
        },
      },
    },
    select: { id: true },
  });
  inactiveIngredientMenuItemId = inactiveIngredientMenuItem.id;

  await assert.rejects(
    createTransaction(
      {
        paymentMethod: "CASH",
        notes: null,
        items: [{ menuItemId: inactiveIngredientMenuItem.id, quantity: 1 }],
      },
      "STAFF",
      staffId,
    ),
    (error: unknown) =>
      error instanceof TransactionServiceError &&
      error.code === "INGREDIENT_INACTIVE",
  );
});

it("filters inactive records while the unfiltered service default remains inclusive", async () => {
  assert.ok(ingredientId);
  assert.ok(supplierId);
  assert.ok(menuItemId);

  const inactiveIngredients = await listIngredients("OWNER", false);
  const inactiveSuppliers = await listSuppliers("OWNER", false);
  const inactiveMenuItems = await listMenuItems(false);
  assert.ok(inactiveIngredients.some((item) => item.id === ingredientId.toString()));
  assert.ok(inactiveSuppliers.some((item) => item.id === supplierId.toString()));
  assert.ok(inactiveMenuItems.some((item) => item.id === menuItemId.toString()));

  const activeIngredients = await listIngredients("OWNER", true);
  const activeSuppliers = await listSuppliers("OWNER", true);
  const activeMenuItems = await listMenuItems(true);
  assert.equal(activeIngredients.some((item) => item.id === ingredientId.toString()), false);
  assert.equal(activeSuppliers.some((item) => item.id === supplierId.toString()), false);
  assert.equal(activeMenuItems.some((item) => item.id === menuItemId.toString()), false);
  assert.ok(
    (await listIngredients("OWNER")).some(
      (item) => item.id === ingredientId.toString(),
    ),
  );
  assert.deepEqual(
    parseIsActiveFilter(new Request("http://localhost/api/suppliers")),
    { value: undefined },
  );
  assert.deepEqual(
    parseIsActiveFilter(
      new Request("http://localhost/api/suppliers?isActive=false"),
    ),
    { value: false },
  );
  assert.deepEqual(
    parseIsActiveFilter(
      new Request("http://localhost/api/suppliers?isActive=all"),
    ),
    { value: undefined },
  );
  assert.ok(
    "error" in
      parseIsActiveFilter(
        new Request("http://localhost/api/suppliers?isActive=inactive"),
      ),
  );

  const activeSupplier = await prisma.suppliers.create({
    data: { name: `Hardening active supplier ${suffix}` },
    select: { id: true },
  });
  try {
    await assert.rejects(
      createPurchase(
        {
          supplierId: activeSupplier.id,
          invoiceNumber: `HARD-INACTIVE-ING-${suffix}`,
          notes: null,
          items: [{ ingredientId, quantity: 1, unitPrice: 1 }],
        },
        "STAFF",
        staffId,
      ),
      (error: unknown) =>
        error instanceof PurchaseServiceError &&
        error.code === "INGREDIENT_INACTIVE",
    );
  } finally {
    await prisma.suppliers.delete({ where: { id: activeSupplier.id } });
  }
});

it("returns HTTP 429 when a shared rate limit is exhausted", async () => {
  const scope = "integration-hardening";
  const first = await consumeApiRateLimit(scope, suffix, 1, 60);
  assert.equal(first.allowed, true);

  const second = await consumeApiRateLimit(scope, suffix, 1, 60);
  assert.equal(second.allowed, false);
  const response = rateLimitResponse(
    second.retryAfter,
    "CHAT_RATE_LIMITED",
    "Too many requests",
  );
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get("Retry-After")) > 0);
});

it("enforces a shared rate limit atomically across concurrent requests", async () => {
  const scope = "integration-hardening-concurrent";
  const results = await Promise.all([
    consumeApiRateLimit(scope, suffix, 1, 60),
    consumeApiRateLimit(scope, suffix, 1, 60),
  ]);
  assert.equal(results.filter((result) => result.allowed).length, 1);
  assert.equal(results.filter((result) => !result.allowed).length, 1);
});

it("locks only on the fifth login failure and does not extend an active lock", async () => {
  const email = `login-lock-${suffix}@example.test`;
  await clearLoginFailures(email);

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const status = await recordFailedLogin(email);
    assert.equal(status.blocked, false, `failure ${attempt} must not lock`);
  }

  const fifth = await recordFailedLogin(email);
  assert.equal(fifth.blocked, true);
  assert.ok(fifth.retryAfter >= 899 && fifth.retryAfter <= 900);

  const locked = await isLoginBlocked(email);
  assert.equal(locked.blocked, true);
  assert.ok(locked.retryAfter >= 899 && locked.retryAfter <= 900);
  await clearLoginFailures(email);
});

it("reset login failure state after its 15-minute window expires", async () => {
  const email = `login-expiry-${suffix}@example.test`;
  await clearLoginFailures(email);

  await prisma.login_rate_limits.create({
    data: {
      email_hash: createHash("sha256").update(email).digest("hex"),
      failed_attempts: 4,
      window_started_at: new Date(Date.now() - 16 * 60 * 1000),
      locked_until: null,
    },
  });

  const status = await recordFailedLogin(email);
  assert.equal(status.blocked, false);

  const record = await prisma.login_rate_limits.findUniqueOrThrow({
    where: { email_hash: createHash("sha256").update(email).digest("hex") },
  });
  assert.equal(record.failed_attempts, 1);
  assert.equal(record.locked_until, null);
  await clearLoginFailures(email);
});

it("handles parallel login failures atomically", async () => {
  const email = `login-parallel-${suffix}@example.test`;
  await clearLoginFailures(email);

  await Promise.all(
    Array.from({ length: 20 }, async () => recordFailedLogin(email)),
  );

  const finalStatus = await isLoginBlocked(email);
  assert.equal(finalStatus.blocked, true);
  await clearLoginFailures(email);
});

it("rejects oversized shop chat streams without Content-Length", async () => {
  const previousOrigin = process.env.APP_ORIGIN;
  process.env.APP_ORIGIN = "http://localhost:3000";

  try {
    const requestInit = {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("x".repeat(40_001)));
          controller.close();
        },
      }),
      duplex: "half",
    } as RequestInit & { duplex: "half" };
    const request = new Request(
      "http://localhost:3000/api/shop/chat",
      requestInit,
    );
    assert.equal(request.headers.get("content-length"), null);

    const response = await postShopChat(request);
    assert.equal(response.status, 413);
    assert.equal((await response.json()).error.code, "REQUEST_TOO_LARGE");
  } finally {
    if (previousOrigin === undefined) {
      delete process.env.APP_ORIGIN;
    } else {
      process.env.APP_ORIGIN = previousOrigin;
    }
  }
});

it("rejects receipt when an ingredient is inactive and preserves purchase and stock", async () => {
  const activeSupplier = await prisma.suppliers.create({
    data: { name: `Inactive receipt supplier ${suffix}` },
  });
  const ingredient = await createIngredient(
    {
      sku: `HARD-INACTIVE-RECEIPT-${suffix}`,
      name: "Inactive receipt ingredient",
      unit: "pcs",
      categoryId: categoryId,
      supplierId: activeSupplier.id,
      minimumStock: 0,
      purchasePrice: 10,
      initialQuantity: 4,
    },
    "OWNER",
    ownerId,
  );
  const ingredientId = BigInt(ingredient.id);
  const purchase = await createPurchase(
    {
      supplierId: activeSupplier.id,
      invoiceNumber: `HARD-INACTIVE-RECEIPT-${suffix}`,
      notes: null,
      items: [{
        ingredientId,
        quantity: 2,
        unitPrice: 10,
      }],
    },
    "OWNER",
    ownerId,
  );

  await deleteIngredient(ingredientId, "OWNER");

  await assert.rejects(
    receivePurchase(BigInt(purchase.id), "OWNER", ownerId),
    (error: unknown) =>
      error instanceof PurchaseServiceError &&
      error.code === "INGREDIENT_INACTIVE",
  );

  const storedPurchase = await prisma.purchases.findUniqueOrThrow({
    where: { id: BigInt(purchase.id) },
  });
  assert.equal(storedPurchase.status, "DRAFT");
  const inventory = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  assert.equal(inventory.quantity.toFixed(3), "4.000");
  assert.equal(
    await prisma.stock_movements.count({
      where: {
        reference_type: "PURCHASE",
        reference_id: BigInt(purchase.id),
      },
    }),
    0,
  );

  await prisma.purchase_items.deleteMany({
    where: { purchase_id: BigInt(purchase.id) },
  });
  await prisma.purchases.delete({ where: { id: BigInt(purchase.id) } });
  await prisma.stock_movements.deleteMany({ where: { ingredient_id: ingredientId } });
  await prisma.stock_alerts.deleteMany({ where: { ingredient_id: ingredientId } });
  await prisma.stock_predictions.deleteMany({ where: { ingredient_id: ingredientId } });
  await prisma.menu_item_ingredients.deleteMany({ where: { ingredient_id: ingredientId } });
  await prisma.inventory.delete({ where: { ingredient_id: ingredientId } });
  await prisma.ingredients.delete({ where: { id: ingredientId } });
  await prisma.suppliers.delete({ where: { id: activeSupplier.id } });
});

it("rejects a purchase if any of multiple ingredients is inactive", async () => {
  const activeSupplier = await prisma.suppliers.create({
    data: { name: `Multi receipt supplier ${suffix}` },
  });
  const activeIngredient = await createIngredient(
    {
      sku: `HARD-MULTI-A-${suffix}`,
      name: "Multi receipt active",
      unit: "pcs",
      categoryId,
      supplierId: activeSupplier.id,
      minimumStock: 0,
      purchasePrice: 10,
      initialQuantity: 3,
    },
    "OWNER",
    ownerId,
  );
  const inactiveIngredient = await createIngredient(
    {
      sku: `HARD-MULTI-I-${suffix}`,
      name: "Multi receipt inactive",
      unit: "pcs",
      categoryId,
      supplierId: activeSupplier.id,
      minimumStock: 0,
      purchasePrice: 10,
      initialQuantity: 3,
    },
    "OWNER",
    ownerId,
  );
  const purchase = await createPurchase(
    {
      supplierId: activeSupplier.id,
      invoiceNumber: `HARD-MULTI-${suffix}`,
      notes: null,
      items: [
        { ingredientId: BigInt(activeIngredient.id), quantity: 1, unitPrice: 10 },
        { ingredientId: BigInt(inactiveIngredient.id), quantity: 1, unitPrice: 10 },
      ],
    },
    "OWNER",
    ownerId,
  );
  await deleteIngredient(BigInt(inactiveIngredient.id), "OWNER");

  await assert.rejects(
    receivePurchase(BigInt(purchase.id), "OWNER", ownerId),
    (error: unknown) =>
      error instanceof PurchaseServiceError &&
      error.code === "INGREDIENT_INACTIVE",
  );
  const stored = await prisma.purchases.findUniqueOrThrow({
    where: { id: BigInt(purchase.id) },
  });
  assert.equal(stored.status, "DRAFT");
  assert.equal(
    await prisma.stock_movements.count({
      where: { reference_type: "PURCHASE", reference_id: BigInt(purchase.id) },
    }),
    0,
  );

  await prisma.purchase_items.deleteMany({ where: { purchase_id: BigInt(purchase.id) } });
  await prisma.purchases.delete({ where: { id: BigInt(purchase.id) } });
  await prisma.inventory.deleteMany({
    where: { ingredient_id: { in: [BigInt(activeIngredient.id), BigInt(inactiveIngredient.id)] } },
  });
  await prisma.stock_movements.deleteMany({
    where: { ingredient_id: { in: [BigInt(activeIngredient.id), BigInt(inactiveIngredient.id)] } },
  });
  await prisma.stock_alerts.deleteMany({
    where: { ingredient_id: { in: [BigInt(activeIngredient.id), BigInt(inactiveIngredient.id)] } },
  });
  await prisma.stock_predictions.deleteMany({
    where: { ingredient_id: { in: [BigInt(activeIngredient.id), BigInt(inactiveIngredient.id)] } },
  });
  await prisma.menu_item_ingredients.deleteMany({
    where: { ingredient_id: { in: [BigInt(activeIngredient.id), BigInt(inactiveIngredient.id)] } },
  });
  await prisma.ingredients.deleteMany({
    where: { id: { in: [BigInt(activeIngredient.id), BigInt(inactiveIngredient.id)] } },
  });
  await prisma.suppliers.delete({ where: { id: activeSupplier.id } });
});

it("allows only one concurrent receipt to change purchase and stock", async () => {
  const activeSupplier = await prisma.suppliers.create({
    data: { name: `Concurrent receipt supplier ${suffix}` },
  });
  const ingredient = await createIngredient(
    {
      sku: `HARD-CONCURRENT-${suffix}`,
      name: "Concurrent receipt ingredient",
      unit: "pcs",
      categoryId,
      supplierId: activeSupplier.id,
      minimumStock: 0,
      purchasePrice: 10,
      initialQuantity: 1,
    },
    "OWNER",
    ownerId,
  );
  const purchase = await createPurchase(
    {
      supplierId: activeSupplier.id,
      invoiceNumber: `HARD-CONCURRENT-${suffix}`,
      notes: null,
      items: [{ ingredientId: BigInt(ingredient.id), quantity: 2, unitPrice: 10 }],
    },
    "OWNER",
    ownerId,
  );

  const results = await Promise.allSettled([
    receivePurchase(BigInt(purchase.id), "OWNER", ownerId),
    receivePurchase(BigInt(purchase.id), "OWNER", ownerId),
  ]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(results.filter((result) => result.status === "rejected").length, 1);
  const stored = await prisma.purchases.findUniqueOrThrow({
    where: { id: BigInt(purchase.id) },
  });
  assert.equal(stored.status, "RECEIVED");
  const inventory = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: BigInt(ingredient.id) },
  });
  assert.equal(Number(inventory.quantity.toString()), 3);
  assert.equal(
    await prisma.stock_movements.count({
      where: { reference_type: "PURCHASE", reference_id: BigInt(purchase.id) },
    }),
    1,
  );

  await prisma.purchase_items.deleteMany({ where: { purchase_id: BigInt(purchase.id) } });
  await prisma.stock_movements.deleteMany({ where: { reference_type: "PURCHASE", reference_id: BigInt(purchase.id) } });
  await prisma.purchase_items.deleteMany({ where: { purchase_id: BigInt(purchase.id) } });
  await prisma.purchases.delete({ where: { id: BigInt(purchase.id) } });
  await prisma.inventory.delete({ where: { ingredient_id: BigInt(ingredient.id) } });
  await prisma.stock_movements.deleteMany({ where: { ingredient_id: BigInt(ingredient.id) } });
  await prisma.stock_alerts.deleteMany({ where: { ingredient_id: BigInt(ingredient.id) } });
  await prisma.stock_predictions.deleteMany({ where: { ingredient_id: BigInt(ingredient.id) } });
  await prisma.menu_item_ingredients.deleteMany({ where: { ingredient_id: BigInt(ingredient.id) } });
  await prisma.ingredients.delete({ where: { id: BigInt(ingredient.id) } });
  await prisma.suppliers.delete({ where: { id: activeSupplier.id } });
});

it("serializes concurrent deactivate and receipt consistently", async () => {
  const activeSupplier = await prisma.suppliers.create({
    data: { name: `Concurrent deactivate supplier ${suffix}` },
  });
  const ingredient = await createIngredient(
    {
      sku: `HARD-DEACTIVATE-${suffix}`,
      name: "Concurrent deactivate ingredient",
      unit: "pcs",
      categoryId,
      supplierId: activeSupplier.id,
      minimumStock: 0,
      purchasePrice: 10,
      initialQuantity: 1,
    },
    "OWNER",
    ownerId,
  );
  const ingredientId = BigInt(ingredient.id);
  const purchase = await createPurchase(
    {
      supplierId: activeSupplier.id,
      invoiceNumber: `HARD-DEACTIVATE-${suffix}`,
      notes: null,
      items: [{ ingredientId, quantity: 1, unitPrice: 10 }],
    },
    "OWNER",
    ownerId,
  );

  const results = await Promise.allSettled([
    receivePurchase(BigInt(purchase.id), "OWNER", ownerId),
    deleteIngredient(ingredientId, "OWNER"),
  ]);
  const receiptResult = results[0];
  const purchaseRow = await prisma.purchases.findUniqueOrThrow({
    where: { id: BigInt(purchase.id) },
  });
  const ingredientRow = await prisma.ingredients.findUniqueOrThrow({
    where: { id: ingredientId },
  });
  const movementCount = await prisma.stock_movements.count({
    where: { reference_type: "PURCHASE", reference_id: BigInt(purchase.id) },
  });

  if (receiptResult.status === "fulfilled") {
    assert.equal(purchaseRow.status, "RECEIVED");
    assert.equal(movementCount, 1);
  } else {
    assert.equal(purchaseRow.status, "DRAFT");
    assert.equal(ingredientRow.is_active, false);
    assert.equal(movementCount, 0);
  }

  await prisma.purchase_items.deleteMany({ where: { purchase_id: BigInt(purchase.id) } });
  await prisma.stock_movements.deleteMany({ where: { reference_type: "PURCHASE", reference_id: BigInt(purchase.id) } });
  await prisma.purchase_items.deleteMany({ where: { purchase_id: BigInt(purchase.id) } });
  await prisma.purchases.delete({ where: { id: BigInt(purchase.id) } });
  await prisma.inventory.delete({ where: { ingredient_id: ingredientId } });
  await prisma.stock_movements.deleteMany({ where: { ingredient_id: ingredientId } });
  await prisma.stock_alerts.deleteMany({ where: { ingredient_id: ingredientId } });
  await prisma.stock_predictions.deleteMany({ where: { ingredient_id: ingredientId } });
  await prisma.menu_item_ingredients.deleteMany({ where: { ingredient_id: ingredientId } });
  await prisma.ingredients.delete({ where: { id: ingredientId } });
  await prisma.suppliers.delete({ where: { id: activeSupplier.id } });
});

it("rejects purchase item creation for a missing ingredient through the foreign key", async () => {
  const activeSupplier = await prisma.suppliers.create({
    data: { name: `Missing ingredient supplier ${suffix}` },
  });
  await assert.rejects(
    prisma.purchases.create({
      data: {
        supplier_id: activeSupplier.id,
        invoice_number: `HARD-MISSING-${suffix}`,
        status: "DRAFT",
        purchase_items: {
          create: [{
            ingredient_id: BigInt("18446744073709551500"),
            quantity: "1.000",
            unit_price: "10.00",
            line_total: "10.00",
          }],
        },
      },
    }),
  );
  await prisma.suppliers.delete({ where: { id: activeSupplier.id } });
});

it("keeps STAFF purchase creation in DRAFT and blocks review and receipt", async () => {
  await prisma.suppliers.update({
    where: { id: supplierId },
    data: { is_active: true },
  });
  await prisma.ingredients.update({
    where: { id: ingredientId },
    data: { is_active: true },
  });
  assert.ok(draftPurchaseId);
  assert.ok(pendingPurchaseId);
  const draft = await prisma.purchases.findUniqueOrThrow({
    where: { id: draftPurchaseId },
    select: { status: true, created_by: true },
  });
  assert.equal(draft.status, "DRAFT");
  assert.equal(draft.created_by, staffId);

  const staffPurchase = (await listPurchases("STAFF")).find(
    (purchase) => purchase.id === draftPurchaseId.toString(),
  );
  assert.ok(staffPurchase);
  assert.equal("supplier" in staffPurchase, false);
  assert.equal("subtotal" in staffPurchase, false);
  const staffRecommendation = (await listPurchases("STAFF")).find(
    (purchase) => purchase.id === pendingPurchaseId.toString(),
  );
  assert.ok(staffRecommendation);
  assert.equal(staffRecommendation.status, "PENDING_APPROVAL");
  assert.equal("supplier" in staffRecommendation, false);
  assert.equal("subtotal" in staffRecommendation, false);
  const ownerRecommendation = (await listPurchases("OWNER")).find(
    (purchase) => purchase.id === pendingPurchaseId.toString(),
  );
  assert.ok(ownerRecommendation);
  assert.equal("supplier" in ownerRecommendation, true);
  assert.equal("subtotal" in ownerRecommendation, true);

  await assert.rejects(
    reviewAgentPurchase(
      pendingPurchaseId,
      ownerId,
      { action: "APPROVE" },
      "STAFF",
    ),
    (error: unknown) =>
      error instanceof PurchaseServiceError && error.code === "FORBIDDEN",
  );
  await assert.rejects(
    receivePurchase(draftPurchaseId, "STAFF", staffId),
    (error: unknown) =>
      error instanceof PurchaseServiceError && error.code === "FORBIDDEN",
  );

  await receivePurchase(draftPurchaseId, "OWNER", ownerId);
  const receivedMovements = await prisma.stock_movements.findMany({
    where: {
      reference_type: "PURCHASE",
      reference_id: draftPurchaseId,
    },
    select: { created_by: true },
  });
  assert.equal(receivedMovements.length, 1);
  assert.equal(receivedMovements[0]?.created_by, ownerId);
});
