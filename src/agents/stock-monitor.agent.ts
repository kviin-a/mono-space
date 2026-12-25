import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type RecommendationItem = {
  ingredientId: bigint;
  sku: string;
  name: string;
  unit: string;
  currentQuantity: Prisma.Decimal;
  minimumStock: Prisma.Decimal;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
  reason: string;
};

type SkippedItem = {
  ingredientId: string;
  sku: string;
  name: string;
  reason: string;
};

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
    select: { ingredient_id: true },
  });
  const alreadyOrdered = new Set(
    openPurchaseItems.map((item) => item.ingredient_id.toString()),
  );
  const lowStock = ingredients.flatMap((ingredient) => {
    const currentQuantity =
      ingredient.inventory?.quantity ?? new Prisma.Decimal(0);

    if (!currentQuantity.lessThan(ingredient.minimum_stock)) {
      return [];
    }

    return [{
      sku: ingredient.sku,
      name: ingredient.name,
      unit: ingredient.unit,
      currentQuantity: currentQuantity.toString(),
      minimumStock: ingredient.minimum_stock.toString(),
      alreadyIncludedInOpenPurchase: alreadyOrdered.has(
        ingredient.id.toString(),
      ),
    }];
  });

  return {
    trackedIngredients: ingredients.length,
    lowStock,
  };
}

export async function analyzeStockAndCreateRecommendations(userId: bigint) {
  return prisma.$transaction(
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
      });

      const openPurchaseItems = await database.purchase_items.findMany({
        where: {
          purchases: {
            is: {
              status: { in: ["DRAFT", "PENDING_APPROVAL"] },
            },
          },
        },
        select: { ingredient_id: true },
      });
      const alreadyOrdered = new Set(
        openPurchaseItems.map((item) => item.ingredient_id.toString()),
      );
      const groupedBySupplier = new Map<
        bigint,
        { name: string; items: RecommendationItem[] }
      >();
      const skipped: SkippedItem[] = [];

      for (const ingredient of ingredients) {
        const currentQuantity =
          ingredient.inventory?.quantity ?? new Prisma.Decimal(0);

        if (!currentQuantity.lessThan(ingredient.minimum_stock)) {
          continue;
        }

        if (alreadyOrdered.has(ingredient.id.toString())) {
          skipped.push({
            ingredientId: ingredient.id.toString(),
            sku: ingredient.sku,
            name: ingredient.name,
            reason: "Sudah tercakup dalam pembelian DRAFT atau menunggu approval",
          });
          continue;
        }

        if (
          !ingredient.default_supplier_id ||
          !ingredient.suppliers ||
          !ingredient.suppliers.is_active
        ) {
          skipped.push({
            ingredientId: ingredient.id.toString(),
            sku: ingredient.sku,
            name: ingredient.name,
            reason: "Tidak memiliki supplier default yang aktif",
          });
          continue;
        }

        if (ingredient.purchase_price.lessThanOrEqualTo(0)) {
          skipped.push({
            ingredientId: ingredient.id.toString(),
            sku: ingredient.sku,
            name: ingredient.name,
            reason: "Harga beli harus diisi sebelum membuat rekomendasi",
          });
          continue;
        }

        const quantity = ingredient.minimum_stock.minus(currentQuantity);
        const unitPrice = ingredient.purchase_price;
        const lineTotal = quantity.mul(unitPrice).toDecimalPlaces(2);
        const reason =
          `Stok ${currentQuantity.toString()} ${ingredient.unit} di bawah ` +
          `minimum ${ingredient.minimum_stock.toString()} ${ingredient.unit}; ` +
          `rekomendasi mengisi selisih ${quantity.toString()} ${ingredient.unit}.`;
        const group = groupedBySupplier.get(ingredient.default_supplier_id);

        const item = {
          ingredientId: ingredient.id,
          sku: ingredient.sku,
          name: ingredient.name,
          unit: ingredient.unit,
          currentQuantity,
          minimumStock: ingredient.minimum_stock,
          quantity,
          unitPrice,
          lineTotal,
          reason,
        };

        if (group) {
          group.items.push(item);
        } else {
          groupedBySupplier.set(ingredient.default_supplier_id, {
            name: ingredient.suppliers.name,
            items: [item],
          });
        }
      }

      const recommendations = [];
      const maxMoney = new Prisma.Decimal("999999999999.99");

      for (const [supplierId, group] of groupedBySupplier) {
        const subtotal = group.items.reduce(
          (total, item) => total.plus(item.lineTotal),
          new Prisma.Decimal(0),
        );

        if (subtotal.greaterThan(maxMoney)) {
          for (const item of group.items) {
            skipped.push({
              ingredientId: item.ingredientId.toString(),
              sku: item.sku,
              name: item.name,
              reason: "Total rekomendasi melebihi batas nilai pembelian",
            });
          }
          continue;
        }

        const createdPurchase = await database.purchases.create({
          data: {
            supplier_id: supplierId,
            status: "PENDING_APPROVAL",
            subtotal,
            notes: group.items
              .map((item) => item.reason)
              .join("\n"),
            created_by: userId,
            purchase_items: {
              create: group.items.map((item) => ({
                ingredient_id: item.ingredientId,
                quantity: item.quantity,
                unit_price: item.unitPrice,
                line_total: item.lineTotal,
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

        recommendations.push({
          purchaseId: createdPurchase.id.toString(),
          status: "PENDING_APPROVAL" as const,
          supplier: {
            id: supplierId.toString(),
            name: group.name,
          },
          subtotal: subtotal.toString(),
          items: createdPurchase.purchase_items.map((purchaseItem) => {
            const item = group.items.find(
              (candidate) =>
                candidate.ingredientId === purchaseItem.ingredients.id,
            );

            if (!item) {
              throw new Error(
                "Created recommendation item could not be matched",
              );
            }

            return {
              purchaseItemId: purchaseItem.id.toString(),
              ingredientId: purchaseItem.ingredients.id.toString(),
              sku: purchaseItem.ingredients.sku,
              name: purchaseItem.ingredients.name,
              unit: purchaseItem.ingredients.unit,
              currentQuantity: item.currentQuantity.toString(),
              minimumStock: item.minimumStock.toString(),
              quantity: purchaseItem.quantity.toString(),
              unitPrice: purchaseItem.unit_price.toString(),
              lineTotal: purchaseItem.line_total.toString(),
              reason: item.reason,
            };
          }),
        });
      }

      return {
        recommendations,
        skipped,
        message:
          "Analisis aturan stok selesai; rekomendasi menunggu persetujuan owner",
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}