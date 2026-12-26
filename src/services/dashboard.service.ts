
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const dayInMilliseconds = 24 * 60 * 60 * 1000;
const jakartaOffsetInMilliseconds = 7 * 60 * 60 * 1000;
const usageAverageDays = 14;
const criticalCoverDays = new Prisma.Decimal(2);

export type DashboardViewerRole = "OWNER" | "STAFF";

type DailySalesRow = {
  day: string;
  transactionCount: bigint;
  revenue: string;
};

type DashboardInventoryItem = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  currentQuantity: string;
  minimumStock: string;
  purchasePrice?: string;
  dailyUsageAverage: string;
  daysOfCover: string | null;
  status: "OUT_OF_STOCK" | "CRITICAL" | "LOW_STOCK" | "NORMAL";
  updatedAt: string | null;
};

type DashboardSummary = {
  trackedIngredients: number;
  ingredientsBelowMinimum: number;
  criticalIngredients: number;
  outOfStockIngredients: number;
  today: {
    transactions: number;
    revenue?: string;
    averageTransaction?: string;
  };
  inventoryValue?: string;
};

function jakartaDateKey(date: Date) {
  return new Date(date.getTime() + jakartaOffsetInMilliseconds)
    .toISOString()
    .slice(0, 10);
}

export function getDashboardTimeWindows(now: Date) {
  const jakartaNow = new Date(now.getTime() + jakartaOffsetInMilliseconds);

  const jakartaMidnight = Date.UTC(
    jakartaNow.getUTCFullYear(),
    jakartaNow.getUTCMonth(),
    jakartaNow.getUTCDate(),
  );

  const todayStart = new Date(
    jakartaMidnight - jakartaOffsetInMilliseconds,
  );

  return {
    todayDate: jakartaDateKey(todayStart),
    todayStart,
    tomorrowStart: new Date(
      todayStart.getTime() + dayInMilliseconds,
    ),
    weekStart: new Date(
      todayStart.getTime() - 6 * dayInMilliseconds,
    ),
    usageStart: new Date(
      todayStart.getTime() - (usageAverageDays - 1) * dayInMilliseconds,
    ),
  };
}

function statusOrder(status: DashboardInventoryItem["status"]) {
  switch (status) {
    case "OUT_OF_STOCK":
      return 0;
    case "CRITICAL":
      return 1;
    case "LOW_STOCK":
      return 2;
    case "NORMAL":
      return 3;
  }
}

export function summarizeIngredientStock(
  currentQuantity: Prisma.Decimal,
  minimumStock: Prisma.Decimal,
  usageTotal: Prisma.Decimal,
) {
  const dailyUsageAverage = usageTotal
    .dividedBy(usageAverageDays)
    .toDecimalPlaces(6);

  const exactDaysOfCover = usageTotal.greaterThan(0)
    ? currentQuantity
        .mul(usageAverageDays)
        .dividedBy(usageTotal)
    : null;

  const status: DashboardInventoryItem["status"] =
    currentQuantity.lessThanOrEqualTo(0)
      ? "OUT_OF_STOCK"
      : exactDaysOfCover?.lessThanOrEqualTo(criticalCoverDays)
        ? "CRITICAL"
        : currentQuantity.lessThanOrEqualTo(minimumStock)
          ? "LOW_STOCK"
          : "NORMAL";

  return {
    dailyUsageAverage,
    daysOfCover: exactDaysOfCover?.toDecimalPlaces(2) ?? null,
    status,
  };
}

export async function getDashboardOverview(
  role: DashboardViewerRole,
  now = new Date(),
) {
  const isOwner = role === "OWNER";
  const windows = getDashboardTimeWindows(now);

  const [
    ingredients,
    todaySales,
    salesByDayRecords,
    usageRecords,
    weeklyUsageRecords,
    recentTransactions,
    openPurchases,
  ] = await Promise.all([
    prisma.ingredients.findMany({
      where: { is_active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        sku: true,
        name: true,
        unit: true,
        minimum_stock: true,
        ...(isOwner && {
          purchase_price: true,
        }),
        inventory: {
          select: {
            quantity: true,
            updated_at: true,
          },
        },
      },
    }),

    prisma.transactions.aggregate({
      where: {
        status: "COMPLETED",
        transaction_date: {
          gte: windows.todayStart,
          lt: windows.tomorrowStart,
        },
      },
      _count: { _all: true },
      _sum: { total_amount: true },
    }),

    prisma.$queryRaw<DailySalesRow[]>(Prisma.sql`
      SELECT
        DATE_FORMAT(
          DATE_ADD(transaction_date, INTERVAL 7 HOUR),
          '%Y-%m-%d'
        ) AS day,
        COUNT(*) AS transactionCount,
        CAST(COALESCE(SUM(total_amount), 0) AS CHAR) AS revenue
      FROM transactions
      WHERE status = 'COMPLETED'
        AND transaction_date >= ${windows.weekStart}
        AND transaction_date < ${windows.tomorrowStart}
      GROUP BY DATE_FORMAT(
        DATE_ADD(transaction_date, INTERVAL 7 HOUR),
        '%Y-%m-%d'
      )
      ORDER BY day ASC
    `),

    prisma.stock_movements.groupBy({
      by: ["ingredient_id"],
      where: {
        movement_type: "SALE_OUT",
        created_at: {
          gte: windows.usageStart,
          lt: windows.tomorrowStart,
        },
      },
      _sum: { quantity: true },
    }),

    prisma.stock_movements.groupBy({
      by: ["ingredient_id"],
      where: {
        movement_type: "SALE_OUT",
        created_at: {
          gte: windows.weekStart,
          lt: windows.tomorrowStart,
        },
      },
      _sum: { quantity: true },
    }),

    prisma.transactions.findMany({
      orderBy: [
        { transaction_date: "desc" },
        { id: "desc" },
      ],
      take: 5,
      select: {
        id: true,
        transaction_code: true,
        transaction_date: true,
        payment_method: true,
        status: true,
        total_amount: true,
        _count: {
          select: { transaction_items: true },
        },
      },
    }),

    prisma.purchases.findMany({
      where: {
        status: {
          in: ["DRAFT", "PENDING_APPROVAL"],
        },
      },
      orderBy: [
        { purchase_date: "desc" },
        { id: "desc" },
      ],
      take: 5,
      select: {
        id: true,
        purchase_date: true,
        status: true,
        ...(isOwner && {
          subtotal: true,
          suppliers: {
            select: {
              id: true,
              name: true,
            },
          },
        }),
        _count: {
          select: { purchase_items: true },
        },
      },
    }),
  ]);

  const usageByIngredient = new Map(
    usageRecords.map((record) => [
      record.ingredient_id.toString(),
      record._sum.quantity ?? new Prisma.Decimal(0),
    ]),
  );

  const weeklyUsageByIngredient = new Map(
    weeklyUsageRecords.map((record) => [
      record.ingredient_id.toString(),
      record._sum.quantity ?? new Prisma.Decimal(0),
    ]),
  );

  let inventoryValue = new Prisma.Decimal(0);

  const inventoryItems: DashboardInventoryItem[] = ingredients.map(
    (ingredient) => {
      const currentQuantity =
        ingredient.inventory?.quantity ?? new Prisma.Decimal(0);

      const usageTotal =
        usageByIngredient.get(ingredient.id.toString()) ??
        new Prisma.Decimal(0);

      const stockSummary = summarizeIngredientStock(
        currentQuantity,
        ingredient.minimum_stock,
        usageTotal,
      );

      if (isOwner) {
        inventoryValue = inventoryValue.plus(
          currentQuantity.mul(ingredient.purchase_price),
        );
      }

      return {
        id: ingredient.id.toString(),
        sku: ingredient.sku,
        name: ingredient.name,
        unit: ingredient.unit,
        currentQuantity: currentQuantity.toString(),
        minimumStock: ingredient.minimum_stock.toString(),
        ...(isOwner && {
          purchasePrice: ingredient.purchase_price.toString(),
        }),
        dailyUsageAverage: stockSummary.dailyUsageAverage.toString(),
        daysOfCover: stockSummary.daysOfCover?.toString() ?? null,
        status: stockSummary.status,
        updatedAt:
          ingredient.inventory?.updated_at.toISOString() ?? null,
      };
    },
  );

  inventoryItems.sort((left, right) => {
    const statusDifference =
      statusOrder(left.status) - statusOrder(right.status);

    if (statusDifference !== 0) return statusDifference;

    if (
      left.daysOfCover !== null &&
      right.daysOfCover !== null
    ) {
      const coverDifference =
        Number(left.daysOfCover) - Number(right.daysOfCover);

      if (coverDifference !== 0) return coverDifference;
    } else if (left.daysOfCover !== null) {
      return -1;
    } else if (right.daysOfCover !== null) {
      return 1;
    }

    return left.name.localeCompare(right.name);
  });

  const salesByDate = new Map(
    salesByDayRecords.map((record) => [
      record.day,
      {
        transactions: Number(record.transactionCount),
        revenue: new Prisma.Decimal(record.revenue).toFixed(2),
      },
    ]),
  );

  const salesByDay = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(
      windows.weekStart.getTime() + index * dayInMilliseconds,
    );

    const day = jakartaDateKey(date);

    return {
      date: day,
      transactions: salesByDate.get(day)?.transactions ?? 0,
      ...(isOwner && {
        revenue: salesByDate.get(day)?.revenue ?? "0.00",
      }),
    };
  });

  const todayTransactionCount = todaySales._count._all;

  const todayRevenue =
    todaySales._sum.total_amount ?? new Prisma.Decimal(0);

  const recentStockAlerts = inventoryItems.filter(
    (item) => item.status !== "NORMAL",
  );

  const summary: DashboardSummary = {
    trackedIngredients: inventoryItems.length,

    ingredientsBelowMinimum: inventoryItems.filter((item) =>
      new Prisma.Decimal(item.currentQuantity).lessThanOrEqualTo(
        new Prisma.Decimal(item.minimumStock),
      ),
    ).length,

    criticalIngredients: inventoryItems.filter(
      (item) => item.status === "CRITICAL",
    ).length,

    outOfStockIngredients: inventoryItems.filter(
      (item) => item.status === "OUT_OF_STOCK",
    ).length,

    today: {
      transactions: todayTransactionCount,
      ...(isOwner && {
        revenue: todayRevenue.toFixed(2),
        averageTransaction:
          todayTransactionCount > 0
            ? todayRevenue
                .dividedBy(todayTransactionCount)
                .toDecimalPlaces(2)
                .toString()
            : "0.00",
      }),
    },
  };

  if (isOwner) {
    summary.inventoryValue = inventoryValue.toFixed(2);
  }

  return {
    generatedAt: now.toISOString(),
    timeZone: "Asia/Jakarta",
    summary,
    inventory: inventoryItems,
    salesByDay,

    usageByIngredient: inventoryItems
      .flatMap((item) => {
        const quantity = weeklyUsageByIngredient.get(item.id);

        return quantity && quantity.greaterThan(0)
          ? [
              {
                ingredientId: item.id,
                sku: item.sku,
                name: item.name,
                unit: item.unit,
                quantity: quantity.toString(),
              },
            ]
          : [];
      })
      .sort(
        (left, right) =>
          Number(right.quantity) - Number(left.quantity),
      ),

    recentStockAlerts,

    recentTransactions: recentTransactions.map((transaction) => ({
      id: transaction.id.toString(),
      code: transaction.transaction_code,
      date: transaction.transaction_date.toISOString(),
      status: transaction.status,
      paymentMethod: transaction.payment_method,
      ...(isOwner && {
        totalAmount: transaction.total_amount.toString(),
      }),
      itemCount: transaction._count.transaction_items,
    })),

    openPurchases: openPurchases.map((purchase) => ({
      id: purchase.id.toString(),
      date: purchase.purchase_date.toISOString(),
      status: purchase.status,
      ...(isOwner && {
        subtotal: purchase.subtotal.toString(),
        supplier: {
          id: purchase.suppliers.id.toString(),
          name: purchase.suppliers.name,
        },
      }),
      itemCount: purchase._count.purchase_items,
    })),
  };
}
