import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function listStockAlerts() {
  const ingredients = await prisma.ingredients.findMany({
    where: { is_active: true },
    orderBy: { name: "asc" },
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

  return ingredients.flatMap((ingredient) => {
    const quantity =
      ingredient.inventory?.quantity ?? new Prisma.Decimal(0);
    const isOutOfStock = quantity.lessThanOrEqualTo(0);
    const isLowStock =
      !isOutOfStock && quantity.lessThanOrEqualTo(ingredient.minimum_stock);

    if (!isOutOfStock && !isLowStock) {
      return [];
    }

    return [
      {
        ingredientId: ingredient.id.toString(),
        sku: ingredient.sku,
        ingredientName: ingredient.name,
        unit: ingredient.unit,
        type: isOutOfStock ? "OUT_OF_STOCK" : "LOW_STOCK",
        currentQuantity: quantity.toString(),
        minimumStock: ingredient.minimum_stock.toString(),
        message: isOutOfStock
          ? `${ingredient.name} habis`
          : `${ingredient.name} berada di bawah batas stok minimum`,
      },
    ];
  });
}