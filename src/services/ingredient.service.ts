import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const ingredientSelect = {
  id: true,
  sku: true,
  name: true,
  unit: true,
  minimum_stock: true,
  purchase_price: true,
  is_active: true,
  categories: {
    select: {
      id: true,
      name: true,
    },
  },
  suppliers: {
    select: {
      id: true,
      name: true,
    },
  },
  inventory: {
    select: {
      quantity: true,
      updated_at: true,
    },
  },
} satisfies Prisma.ingredientsSelect;

type IngredientRecord = Prisma.ingredientsGetPayload<{
  select: typeof ingredientSelect;
}>;

export type CreateIngredientInput = {
  sku: string;
  name: string;
  unit: string;
  categoryId: bigint | null;
  supplierId: bigint | null;
  minimumStock: number;
  purchasePrice: number;
  initialQuantity: number;
};

export class IngredientServiceError extends Error {
  constructor(
    readonly code: "CATEGORY_NOT_FOUND" | "SUPPLIER_NOT_FOUND",
    message: string,
  ) {
    super(message);
    this.name = "IngredientServiceError";
  }
}

function serializeIngredient(ingredient: IngredientRecord) {
  return {
    id: ingredient.id.toString(),
    sku: ingredient.sku,
    name: ingredient.name,
    unit: ingredient.unit,
    minimumStock: ingredient.minimum_stock.toString(),
    purchasePrice: ingredient.purchase_price.toString(),
    isActive: ingredient.is_active,
    category: ingredient.categories
      ? {
          id: ingredient.categories.id.toString(),
          name: ingredient.categories.name,
        }
      : null,
    supplier: ingredient.suppliers
      ? {
          id: ingredient.suppliers.id.toString(),
          name: ingredient.suppliers.name,
        }
      : null,
    inventory: ingredient.inventory
      ? {
          quantity: ingredient.inventory.quantity.toString(),
          updatedAt: ingredient.inventory.updated_at.toISOString(),
        }
      : null,
  };
}

export async function listIngredients() {
  const ingredients = await prisma.ingredients.findMany({
    orderBy: { name: "asc" },
    select: ingredientSelect,
  });

  return ingredients.map(serializeIngredient);
}

export async function createIngredient(input: CreateIngredientInput) {
  if (input.categoryId !== null) {
    const category = await prisma.categories.findUnique({
      where: { id: input.categoryId },
      select: { id: true },
    });

    if (!category) {
      throw new IngredientServiceError(
        "CATEGORY_NOT_FOUND",
        "Kategori tidak ditemukan",
      );
    }
  }

  if (input.supplierId !== null) {
    const supplier = await prisma.suppliers.findUnique({
      where: { id: input.supplierId },
      select: { id: true },
    });

    if (!supplier) {
      throw new IngredientServiceError(
        "SUPPLIER_NOT_FOUND",
        "Supplier tidak ditemukan",
      );
    }
  }

  return prisma.$transaction(async (transaction) => {
    const ingredient = await transaction.ingredients.create({
      data: {
        sku: input.sku,
        name: input.name,
        unit: input.unit,
        category_id: input.categoryId,
        default_supplier_id: input.supplierId,
        minimum_stock: input.minimumStock,
        purchase_price: input.purchasePrice,
      },
      select: { id: true },
    });

    await transaction.inventory.create({
      data: {
        ingredient_id: ingredient.id,
        quantity: input.initialQuantity,
      },
    });

    if (input.initialQuantity > 0) {
      await transaction.stock_movements.create({
        data: {
          ingredient_id: ingredient.id,
          movement_type: "ADJUSTMENT_IN",
          quantity: input.initialQuantity,
          reference_type: "INITIAL_STOCK",
          reference_id: ingredient.id,
          notes: "Stok awal saat bahan dibuat",
        },
      });
    }

    const createdIngredient = await transaction.ingredients.findUnique({
      where: { id: ingredient.id },
      select: ingredientSelect,
    });

    if (!createdIngredient) {
      throw new Error("Created ingredient could not be loaded");
    }

    return serializeIngredient(createdIngredient);
  });
}