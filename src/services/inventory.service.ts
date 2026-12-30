
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type InventoryViewerRole = "OWNER" | "STAFF";
export type StockAdjustmentType = "ADJUSTMENT_IN" | "ADJUSTMENT_OUT";

export type AdjustStockInput = {
  ingredientId: bigint;
  movementType: StockAdjustmentType;
  quantity: number;
  notes: string;
};

export class InventoryServiceError extends Error {
  constructor(
    readonly code:
      | "FORBIDDEN"
      | "INGREDIENT_NOT_FOUND"
      | "INGREDIENT_INACTIVE"
      | "INVENTORY_NOT_FOUND"
      | "INSUFFICIENT_STOCK"
      | "STOCK_LIMIT_EXCEEDED",
    message: string,
  ) {
    super(message);
    this.name = "InventoryServiceError";
  }
}

const maxQuantity = new Prisma.Decimal("999999999.999");

function validateAdjustmentQuantity(value: number) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new RangeError("Jumlah penyesuaian harus berupa angka positif");
  }

  const quantity = new Prisma.Decimal(value);

  if (!quantity.equals(quantity.toDecimalPlaces(3))) {
    throw new RangeError("Jumlah penyesuaian maksimal 3 angka desimal");
  }

  if (quantity.greaterThan(maxQuantity)) {
    throw new RangeError("Jumlah penyesuaian melebihi batas maksimum");
  }

  return quantity;
}

export async function adjustStock(
  input: AdjustStockInput,
  role: InventoryViewerRole,
  userId: bigint,
) {
  if (role !== "OWNER") {
    throw new InventoryServiceError(
      "FORBIDDEN",
      "Hanya OWNER yang dapat melakukan penyesuaian stok",
    );
  }

  if (
    input.movementType !== "ADJUSTMENT_IN" &&
    input.movementType !== "ADJUSTMENT_OUT"
  ) {
    throw new RangeError("Jenis penyesuaian stok tidak valid");
  }

  const notes = input.notes.trim();

  if (!notes) {
    throw new RangeError("Alasan penyesuaian stok wajib diisi");
  }

  if (notes.length > 2000) {
    throw new RangeError("Alasan penyesuaian maksimal 2000 karakter");
  }

  const adjustmentQuantity = validateAdjustmentQuantity(input.quantity);

  return prisma.$transaction(async (database) => {
    // Kunci baris inventory agar dua adjustment bersamaan
    // tidak membaca dan mengubah stok berdasarkan nilai yang sama.
    const lockedRows = await database.$queryRaw<
      {
        ingredient_id: bigint;
        quantity: Prisma.Decimal;
        is_active: boolean | number;
      }[]
    >`
      SELECT
        inventory.ingredient_id,
        inventory.quantity,
        ingredients.is_active
      FROM inventory
      INNER JOIN ingredients
        ON ingredients.id = inventory.ingredient_id
      WHERE inventory.ingredient_id = ${input.ingredientId}
      FOR UPDATE
    `;

    const currentInventory = lockedRows[0];

    if (!currentInventory) {
      const ingredient = await database.ingredients.findUnique({
        where: { id: input.ingredientId },
        select: { id: true },
      });

      if (!ingredient) {
        throw new InventoryServiceError(
          "INGREDIENT_NOT_FOUND",
          "Bahan tidak ditemukan",
        );
      }

      throw new InventoryServiceError(
        "INVENTORY_NOT_FOUND",
        "Data persediaan bahan belum tersedia",
      );
    }

    if (
      currentInventory.is_active !== true &&
      currentInventory.is_active !== 1
    ) {
      throw new InventoryServiceError(
        "INGREDIENT_INACTIVE",
        "Bahan yang tidak aktif tidak dapat disesuaikan stoknya",
      );
    }

    const currentQuantity = new Prisma.Decimal(currentInventory.quantity);

    const nextQuantity =
      input.movementType === "ADJUSTMENT_IN"
        ? currentQuantity.plus(adjustmentQuantity)
        : currentQuantity.minus(adjustmentQuantity);

    if (nextQuantity.isNegative()) {
      throw new InventoryServiceError(
        "INSUFFICIENT_STOCK",
        `Stok tidak mencukupi. Stok tersedia ${currentQuantity.toString()}`,
      );
    }

    if (nextQuantity.greaterThan(maxQuantity)) {
      throw new InventoryServiceError(
        "STOCK_LIMIT_EXCEEDED",
        "Hasil penyesuaian melebihi kapasitas stok yang didukung",
      );
    }

    const updatedInventory = await database.inventory.update({
      where: { ingredient_id: input.ingredientId },
      data: {
        quantity: nextQuantity,
        updated_at: new Date(),
      },
      select: {
        ingredient_id: true,
        quantity: true,
        updated_at: true,
      },
    });

    const movement = await database.stock_movements.create({
      data: {
        ingredient_id: input.ingredientId,
        movement_type: input.movementType,
        quantity: adjustmentQuantity,
        reference_type: "MANUAL_ADJUSTMENT",
        notes,
        created_by: userId,
      },
      select: {
        id: true,
        ingredient_id: true,
        movement_type: true,
        quantity: true,
        notes: true,
        created_by: true,
        created_at: true,
      },
    });

    return {
      movement: {
        id: movement.id.toString(),
        ingredientId: movement.ingredient_id.toString(),
        movementType: movement.movement_type,
        quantity: movement.quantity.toString(),
        notes: movement.notes,
        createdBy: movement.created_by?.toString() ?? null,
        createdAt: movement.created_at.toISOString(),
      },
      inventory: {
        ingredientId: updatedInventory.ingredient_id.toString(),
        previousQuantity: currentQuantity.toString(),
        currentQuantity: updatedInventory.quantity.toString(),
        updatedAt: updatedInventory.updated_at.toISOString(),
      },
    };
  });
}

export async function listStockMovements(
  ingredientId: bigint,
  limit = 50,
) {
  const ingredient = await prisma.ingredients.findUnique({
    where: { id: ingredientId },
    select: { id: true },
  });

  if (!ingredient) {
    throw new InventoryServiceError(
      "INGREDIENT_NOT_FOUND",
      "Bahan tidak ditemukan",
    );
  }

  // Batasi hasil agar pemanggil service tidak bisa meminta data berlebihan.
  const safeLimit = Number.isSafeInteger(limit)
    ? Math.min(Math.max(limit, 1), 100)
    : 50;

  const movements = await prisma.stock_movements.findMany({
    where: { ingredient_id: ingredientId },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    take: safeLimit,
    select: {
      id: true,
      movement_type: true,
      quantity: true,
      reference_type: true,
      reference_id: true,
      notes: true,
      created_at: true,
      users: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  return movements.map((movement) => ({
    id: movement.id.toString(),
    movementType: movement.movement_type,
    quantity: movement.quantity.toString(),
    referenceType: movement.reference_type,
    referenceId: movement.reference_id?.toString() ?? null,
    notes: movement.notes,
    createdAt: movement.created_at.toISOString(),
    createdBy: movement.users
      ? {
          id: movement.users.id.toString(),
          name: movement.users.name,
        }
      : null,
  }));
}
