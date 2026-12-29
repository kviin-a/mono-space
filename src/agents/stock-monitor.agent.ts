
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getDashboardTimeWindows } from "@/services/dashboard.service";
import {
  buildStockRecommendationPreview,
  getReorderPoint,
  indexOpenPurchaseRecords,
  stockRecommendationPreviewsMatch,
  type OpenPurchaseRecord,
  type StockRecommendationPreview,
  type StockRecommendationIngredient,
} from "./stock-recommendation";

function groupOpenPurchaseItems(
  items: {
    ingredient_id: bigint;
    purchases: { id: bigint; status: string };
  }[],
) {
  const records: OpenPurchaseRecord[] = items.map((item) => ({
    ingredientId: item.ingredient_id,
    purchaseId: item.purchases.id,
    status: item.purchases.status,
  }));

  return indexOpenPurchaseRecords(records);
}

// Rata-rata pemakaian 14 hari, window sama dengan dashboard.
type StockDatabase = Prisma.TransactionClient | typeof prisma;

async function getDailyUsage(database: StockDatabase) {
  const { usageStart, tomorrowStart } = getDashboardTimeWindows(new Date());
  const rows = await database.stock_movements.groupBy({
    by: ["ingredient_id"],
    where: {
      movement_type: "SALE_OUT",
      created_at: { gte: usageStart, lt: tomorrowStart },
    },
    _sum: { quantity: true },
  });
  const averages = new Map(
    rows.map((row) => [
      row.ingredient_id,
      (row._sum.quantity ?? new Prisma.Decimal(0)).dividedBy(14).toDecimalPlaces(6),
    ]),
  );

  return (ingredientId: bigint) =>
    averages.get(ingredientId) ?? new Prisma.Decimal(0);
}

export class StockRecommendationPreviewChangedError extends Error {
  constructor() {
    super("Preview stok berubah; buat preview baru sebelum melanjutkan.");
    this.name = "StockRecommendationPreviewChangedError";
  }
}

export class StockRecommendationConflictError extends Error {
  constructor() {
    super(
      "Rekomendasi tidak dapat dibuat karena data stok berubah bersamaan. Buat preview baru dan coba kembali.",
    );
    this.name = "StockRecommendationConflictError";
  }
}

export async function retrySerializableTransaction<T>(
  operation: () => Promise<T>,
) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const isConflict =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034";
      if (!isConflict || attempt === 3) {
        if (isConflict) {
          throw new StockRecommendationConflictError();
        }
        throw error;
      }
    }
  }

  throw new StockRecommendationConflictError();
}

export async function getStockSnapshot() {
  const ingredients = await prisma.ingredients.findMany({
    where: {
      is_active: true,
      minimum_stock: { gt: 0 },
    },
    select: {
      id: true,
      sku: true,
      name: true,
      unit: true,
      minimum_stock: true,
      inventory: {
        select: {
          quantity: true,
        },
      },
    },
  });

  const openPurchaseItems = await prisma.purchase_items.findMany({
    where: {
      purchases: {
        is: {
          status: { in: ["DRAFT", "PENDING_APPROVAL"] },
        },
      },
    },
    select: {
      ingredient_id: true,
      purchases: {
        select: {
          id: true,
          status: true,
        },
      },
    },
  });

  const openPurchasesByIngredient =
    groupOpenPurchaseItems(openPurchaseItems);

  const dailyUsage = await getDailyUsage(prisma);

  const lowStock = ingredients.flatMap((ingredient) => {
    const currentQuantity =
      ingredient.inventory?.quantity ?? new Prisma.Decimal(0);

    const reorderPoint = getReorderPoint(
      ingredient.minimum_stock,
      dailyUsage(ingredient.id),
    );

    if (!currentQuantity.lessThan(reorderPoint)) {
      return [];
    }

    const openPurchases =
      openPurchasesByIngredient.get(ingredient.id.toString()) ?? [];

    return [
      {
        sku: ingredient.sku,
        name: ingredient.name,
        unit: ingredient.unit,
        currentQuantity: currentQuantity.toString(),
        minimumStock: ingredient.minimum_stock.toString(),
        alreadyIncludedInOpenPurchase: openPurchases.length > 0,
        openPurchases,
      },
    ];
  });

  return {
    trackedIngredients: ingredients.length,
    lowStock,
  };
}

export async function getStockRecommendationPreview(
  database: StockDatabase = prisma,) {
  const ingredients = await database.ingredients.findMany({
    where: {
      is_active: true,
      minimum_stock: { gt: 0 },
    },
    select: {
      id: true,
      sku: true,
      name: true,
      unit: true,
      minimum_stock: true,
      purchase_price: true,
      default_supplier_id: true,
      suppliers: {
        select: {
          name: true,
          is_active: true,
        },
      },
      inventory: {
        select: {
          quantity: true,
        },
      },
    },
    orderBy: { id: "asc" },
  });

  const openPurchaseItems = await database.purchase_items.findMany({
    where: {
      purchases: {
        is: {
          status: { in: ["DRAFT", "PENDING_APPROVAL"] },
        },
      },
    },
    select: {
      ingredient_id: true,
      purchases: {
        select: {
          id: true,
          status: true,
        },
      },
    },
  });

  const openPurchasesByIngredient =
    groupOpenPurchaseItems(openPurchaseItems);

  const dailyUsage = await getDailyUsage(database);

  const recommendationIngredients: StockRecommendationIngredient[] =
    ingredients.map((ingredient) => ({
      id: ingredient.id,
      sku: ingredient.sku,
      name: ingredient.name,
      unit: ingredient.unit,
      minimumStock: ingredient.minimum_stock,
      dailyUsageAverage: dailyUsage(ingredient.id),
      purchasePrice: ingredient.purchase_price,
      defaultSupplierId: ingredient.default_supplier_id,
      supplier: ingredient.suppliers
        ? {
            name: ingredient.suppliers.name,
            isActive: ingredient.suppliers.is_active,
          }
        : null,
      currentQuantity:
        ingredient.inventory?.quantity ?? new Prisma.Decimal(0),
    }));

  return buildStockRecommendationPreview(
    recommendationIngredients,
    openPurchasesByIngredient,
  );
}

export async function analyzeStockAndCreateRecommendations(
  userId: bigint,
  expectedPreview: StockRecommendationPreview,
) {
  const createInTransaction = () =>
    prisma.$transaction(
      async (database) => {
      const ingredients = await database.ingredients.findMany({
        where: {
          is_active: true,
          minimum_stock: { gt: 0 },
        },
        select: {
          id: true,
          sku: true,
          name: true,
          unit: true,
          minimum_stock: true,
          purchase_price: true,
          default_supplier_id: true,
          suppliers: {
            select: {
              name: true,
              is_active: true,
            },
          },
          inventory: {
            select: {
              quantity: true,
            },
          },
        },
        orderBy: { id: "asc" },
      });

      const openPurchaseItems =
        await database.purchase_items.findMany({
          where: {
            purchases: {
              is: {
                status: { in: ["DRAFT", "PENDING_APPROVAL"] },
              },
            },
          },
          select: {
            ingredient_id: true,
            purchases: {
              select: {
                id: true,
                status: true,
              },
            },
          },
        });

      const openPurchasesByIngredient =
        groupOpenPurchaseItems(openPurchaseItems);

      const dailyUsage = await getDailyUsage(database);

      const preview = buildStockRecommendationPreview(
        ingredients.map((ingredient) => ({
          id: ingredient.id,
          sku: ingredient.sku,
          name: ingredient.name,
          unit: ingredient.unit,
          minimumStock: ingredient.minimum_stock,
          dailyUsageAverage: dailyUsage(ingredient.id),
          purchasePrice: ingredient.purchase_price,
          defaultSupplierId: ingredient.default_supplier_id,
          supplier: ingredient.suppliers
            ? {
                name: ingredient.suppliers.name,
                isActive: ingredient.suppliers.is_active,
              }
            : null,
          currentQuantity:
            ingredient.inventory?.quantity ?? new Prisma.Decimal(0),
        })),
        openPurchasesByIngredient,
      );

      if (
        expectedPreview &&
        !stockRecommendationPreviewsMatch(preview, expectedPreview)
      ) {
        throw new StockRecommendationPreviewChangedError();
      }

      const recommendations = [];

      for (const group of preview.recommendations) {
        const supplierId = BigInt(group.supplier.id);
        const subtotal = new Prisma.Decimal(group.subtotal);

        const createdPurchase = await database.purchases.create({
          data: {
            supplier_id: supplierId,
            status: "PENDING_APPROVAL",
            subtotal,
            notes: group.items.map((item) => item.reason).join("\n"),
            created_by: userId,
            purchase_items: {
              create: group.items.map((item) => ({
                ingredient_id: BigInt(item.ingredientId),
                quantity: new Prisma.Decimal(item.quantity),
                unit_price: new Prisma.Decimal(item.unitPrice),
                line_total: new Prisma.Decimal(item.lineTotal),
              })),
            },
          },
          select: {
            id: true,
            purchase_items: {
              select: {
                id: true,
                quantity: true,
                unit_price: true,
                line_total: true,
                ingredients: {
                  select: {
                    id: true,
                    sku: true,
                    name: true,
                    unit: true,
                  },
                },
              },
            },
          },
        });

        // Membuat indeks pencarian bahan berdasarkan ID.
        const itemsByIngredient = new Map<
          string,
          (typeof group.items)[number]
        >(
          group.items.map((item) => [
            item.ingredientId,
            item,
          ]),
        );

        recommendations.push({
          purchaseId: createdPurchase.id.toString(),
          status: "PENDING_APPROVAL" as const,

          supplier: {
            id: supplierId.toString(),
            name: group.supplier.name,
          },

          subtotal: subtotal.toString(),

          items: createdPurchase.purchase_items.map(
            (purchaseItem) => {
              const ingredientId =
                purchaseItem.ingredients.id.toString();

              const item = itemsByIngredient.get(ingredientId);

              if (!item) {
                throw new Error(
                  "Created recommendation item could not be matched",
                );
              }

              return {
                purchaseItemId: purchaseItem.id.toString(),
                ingredientId,
                sku: purchaseItem.ingredients.sku,
                name: purchaseItem.ingredients.name,
                unit: purchaseItem.ingredients.unit,
                currentQuantity: item.currentQuantity,
                minimumStock: item.minimumStock,
                quantity: purchaseItem.quantity.toString(),
                unitPrice: purchaseItem.unit_price.toString(),
                lineTotal: purchaseItem.line_total.toString(),
                reason: item.reason,
              };
            },
          ),
        });
      }

      return {
        recommendations,
        skipped: preview.skipped,
        message:
          "Analisis aturan stok selesai; rekomendasi menunggu persetujuan owner",
      };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );

  return retrySerializableTransaction(createInTransaction);
}
