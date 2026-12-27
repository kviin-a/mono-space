import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, it } from "node:test";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getDashboardOverview,
  getDashboardTimeWindows,
} from "@/services/dashboard.service";

after(async () => {
  await prisma.$disconnect();
});

it("aggregates dashboard stock, sales, and usage from database records", async () => {
  const suffix = randomUUID().replace(/-/g, "");
  const latestExistingTransaction = await prisma.transactions.findFirst({
    orderBy: [{ transaction_date: "desc" }, { id: "desc" }],
    select: { transaction_date: true },
  });
  const now = latestExistingTransaction
    ? new Date(latestExistingTransaction.transaction_date.getTime() + 24 * 60 * 60 * 1000)
    : new Date("2026-12-26T10:00:00.000Z");
  const windows = getDashboardTimeWindows(now);
  const ingredientIds: bigint[] = [];
  const transactionCodes = [
    `DASHBOARD-${suffix}-TODAY`,
    `DASHBOARD-${suffix}-YESTERDAY`,
    `DASHBOARD-${suffix}-CANCELLED`,
  ];
  const movementReference = `DASH_${suffix}`;

  const before = await getDashboardOverview("OWNER", now);

  try {
    const ingredients: Array<{ id: bigint }> = [];
    for (const ingredientData of [
      {
        sku: `DASH-NORMAL-${suffix}`,
        name: `Dashboard normal ${suffix}`,
        unit: "kg",
        minimum_stock: new Prisma.Decimal("5.000"),
        purchase_price: new Prisma.Decimal("2.00"),
      },
      {
        sku: `DASH-CRITICAL-${suffix}`,
        name: `Dashboard critical ${suffix}`,
        unit: "L",
        minimum_stock: new Prisma.Decimal("5.000"),
        purchase_price: new Prisma.Decimal("4.00"),
      },
      {
        sku: `DASH-OUT-${suffix}`,
        name: `Dashboard out ${suffix}`,
        unit: "btl",
        minimum_stock: new Prisma.Decimal("1.000"),
        purchase_price: new Prisma.Decimal("6.00"),
      },
    ]) {
      ingredients.push(
        await prisma.ingredients.create({
          data: ingredientData,
          select: { id: true },
        }),
      );
    }
    ingredientIds.push(...ingredients.map((ingredient) => ingredient.id));

    await prisma.inventory.createMany({
      data: [
        {
          ingredient_id: ingredients[0].id,
          quantity: new Prisma.Decimal("10.000"),
        },
        {
          ingredient_id: ingredients[1].id,
          quantity: new Prisma.Decimal("2.000"),
        },
        {
          ingredient_id: ingredients[2].id,
          quantity: new Prisma.Decimal("0.000"),
        },
      ],
    });

    await prisma.stock_movements.createMany({
      data: [
        {
          ingredient_id: ingredients[0].id,
          movement_type: "SALE_OUT",
          quantity: new Prisma.Decimal("7.000"),
          reference_type: movementReference,
          reference_id: ingredients[0].id,
          created_at: new Date(windows.weekStart.getTime() + 60 * 60 * 1000),
        },
        {
          ingredient_id: ingredients[1].id,
          movement_type: "SALE_OUT",
          quantity: new Prisma.Decimal("7.000"),
          reference_type: movementReference,
          reference_id: ingredients[1].id,
          created_at: new Date(windows.usageStart.getTime() + 60 * 60 * 1000),
        },
        {
          ingredient_id: ingredients[1].id,
          movement_type: "SALE_OUT",
          quantity: new Prisma.Decimal("7.000"),
          reference_type: movementReference,
          reference_id: ingredients[1].id,
          created_at: new Date(windows.weekStart.getTime() + 60 * 60 * 1000),
        },
      ],
    });

    await prisma.transactions.createMany({
      data: [
        {
          transaction_code: transactionCodes[0],
          status: "COMPLETED",
          transaction_date: new Date(
            windows.todayStart.getTime() + 60 * 60 * 1000,
          ),
          total_amount: new Prisma.Decimal("100.00"),
        },
        {
          transaction_code: transactionCodes[1],
          status: "COMPLETED",
          transaction_date: new Date(
            windows.todayStart.getTime() - 60 * 60 * 1000,
          ),
          total_amount: new Prisma.Decimal("50.00"),
        },
        {
          transaction_code: transactionCodes[2],
          status: "CANCELLED",
          transaction_date: new Date(
            windows.todayStart.getTime() + 2 * 60 * 60 * 1000,
          ),
          total_amount: new Prisma.Decimal("999.00"),
        },
      ],
    });

    const after = await getDashboardOverview("OWNER", now);
    const normalItem = after.inventory.find(
      (item) => item.id === ingredients[0].id.toString(),
    );
    const criticalItem = after.inventory.find(
      (item) => item.id === ingredients[1].id.toString(),
    );
    const outOfStockItem = after.inventory.find(
      (item) => item.id === ingredients[2].id.toString(),
    );
    const todaySales = after.salesByDay.find(
      (item) => item.date === windows.todayDate,
    );

    assert.ok(normalItem);
    assert.equal(normalItem.status, "NORMAL");
    assert.equal(normalItem.dailyUsageAverage, "0.5");
    assert.equal(normalItem.daysOfCover, "20");
    assert.ok(criticalItem);
    assert.equal(criticalItem.status, "CRITICAL");
    assert.equal(criticalItem.daysOfCover, "2");
    assert.ok(outOfStockItem);
    assert.equal(outOfStockItem.status, "OUT_OF_STOCK");

    assert.ok(before.summary.inventoryValue);
    assert.ok(after.summary.inventoryValue);
    assert.equal(
      new Prisma.Decimal(after.summary.inventoryValue)
        .minus(before.summary.inventoryValue)
        .toFixed(2),
      "28.00",
    );
    assert.equal(
      after.summary.today.transactions - before.summary.today.transactions,
      1,
    );
    assert.equal(
      new Prisma.Decimal(after.summary.today.revenue ?? "0")
        .minus(before.summary.today.revenue ?? "0")
        .toFixed(2),
      "100.00",
    );
    assert.ok(todaySales);
    assert.equal(
      todaySales.transactions -
        (before.salesByDay.find((item) => item.date === windows.todayDate)
          ?.transactions ?? 0),
      1,
    );
    assert.equal(
      new Prisma.Decimal(todaySales.revenue ?? "0")
        .minus(
          before.salesByDay.find((item) => item.date === windows.todayDate)
            ?.revenue ?? "0",
        )
        .toFixed(2),
      "100.00",
    );
    assert.equal(
      after.usageByIngredient.find(
        (item) => item.ingredientId === ingredients[0].id.toString(),
      )?.quantity,
      "7",
    );
    assert.ok(
      after.recentTransactions.some(
        (transaction) => transaction.code === transactionCodes[0],
      ),
    );
  } finally {
    await prisma.stock_movements.deleteMany({
      where: { reference_type: movementReference },
    });
    await prisma.transactions.deleteMany({
      where: { transaction_code: { in: transactionCodes } },
    });
    if (ingredientIds.length > 0) {
      await prisma.inventory.deleteMany({
        where: { ingredient_id: { in: ingredientIds } },
      });
      await prisma.ingredients.deleteMany({
        where: { id: { in: ingredientIds } },
      });
    }
  }
});
