import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type TransactionPaymentMethod =
  | "CASH"
  | "QRIS"
  | "DEBIT"
  | "CREDIT"
  | "TRANSFER"
  | "OTHER";

export type TransactionViewerRole = "OWNER" | "STAFF";

export type CreateTransactionInput = {
  paymentMethod: TransactionPaymentMethod;
  notes: string | null;
  items: {
    menuItemId: bigint;
    quantity: number;
  }[];
};

export class TransactionServiceError extends Error {
  constructor(
    readonly code:
      | "MENU_ITEM_NOT_FOUND"
      | "MENU_ITEM_RECIPE_REQUIRED"
      | "INGREDIENT_INACTIVE"
      | "INSUFFICIENT_STOCK"
      | "TRANSACTION_TOTAL_TOO_LARGE",
    message: string,
  ) {
    super(message);
    this.name = "TransactionServiceError";
  }
}

const transactionSelect = {
  id: true,
  transaction_code: true,
  transaction_date: true,
  payment_method: true,
  status: true,
  total_amount: true,
  notes: true,
  transaction_items: {
    select: {
      id: true,
      quantity: true,
      unit_price: true,
      line_total: true,
      menu_items: {
        select: {
          id: true,
          sku: true,
          name: true,
        },
      },
    },
  },
} satisfies Prisma.transactionsSelect;

type TransactionRecord = Prisma.transactionsGetPayload<{
  select: typeof transactionSelect;
}>;

function serializeTransaction(
  transaction: TransactionRecord,
  role: TransactionViewerRole,
) {
  const isOwner = role === "OWNER";

  return {
    id: transaction.id.toString(),
    code: transaction.transaction_code,
    transactionDate: transaction.transaction_date.toISOString(),
    paymentMethod: transaction.payment_method,
    status: transaction.status,
    ...(isOwner && {
      totalAmount: transaction.total_amount.toString(),
    }),
    notes: transaction.notes,
    items: transaction.transaction_items.map((item) => ({
      id: item.id.toString(),
      menuItem: {
        id: item.menu_items.id.toString(),
        sku: item.menu_items.sku,
        name: item.menu_items.name,
      },
      quantity: item.quantity,
      ...(isOwner && {
        unitPrice: item.unit_price.toString(),
        lineTotal: item.line_total.toString(),
      }),
    })),
  };
}

export async function listTransactions(role: TransactionViewerRole) {
  const transactions = await prisma.transactions.findMany({
    orderBy: [{ transaction_date: "desc" }, { id: "desc" }],
    select: transactionSelect,
  });

  return transactions.map((transaction) =>
    serializeTransaction(transaction, role),
  );
}

export async function createTransaction(
  input: CreateTransactionInput,
  role: TransactionViewerRole,
  userId: bigint,
) {
  return prisma.$transaction(async (database) => {
    const menuItemIds = [...new Set(input.items.map((item) => item.menuItemId))];
    const menuItems = await database.menu_items.findMany({
      where: {
        id: { in: menuItemIds },
        is_active: true,
      },
      select: {
        id: true,
        selling_price: true,
        menu_item_ingredients: {
          select: {
            ingredient_id: true,
            quantity: true,
            ingredients: {
              select: {
                name: true,
                is_active: true,
              },
            },
          },
        },
      },
    });

    if (menuItems.length !== menuItemIds.length) {
      throw new TransactionServiceError(
        "MENU_ITEM_NOT_FOUND",
        "Satu atau lebih menu tidak ditemukan atau tidak aktif",
      );
    }

    const menuItemsById = new Map(menuItems.map((item) => [item.id, item]));
    const requiredIngredients = new Map<
      bigint,
      { name: string; quantity: Prisma.Decimal }
    >();
    let totalAmount = new Prisma.Decimal(0);

    for (const line of input.items) {
      const menuItem = menuItemsById.get(line.menuItemId);

      if (!menuItem) {
        throw new TransactionServiceError(
          "MENU_ITEM_NOT_FOUND",
          "Menu tidak ditemukan",
        );
      }

      if (menuItem.menu_item_ingredients.length === 0) {
        throw new TransactionServiceError(
          "MENU_ITEM_RECIPE_REQUIRED",
          "Menu belum memiliki resep bahan",
        );
      }

      totalAmount = totalAmount.plus(
        menuItem.selling_price.mul(line.quantity),
      );

      for (const recipe of menuItem.menu_item_ingredients) {
        if (!recipe.ingredients.is_active) {
          throw new TransactionServiceError(
            "INGREDIENT_INACTIVE",
            `Bahan "${recipe.ingredients.name}" tidak aktif`,
          );
        }

        const requiredQuantity = recipe.quantity.mul(line.quantity);
        const existing = requiredIngredients.get(recipe.ingredient_id);
        requiredIngredients.set(recipe.ingredient_id, {
          name: recipe.ingredients.name,
          quantity: existing
            ? existing.quantity.plus(requiredQuantity)
            : requiredQuantity,
        });
      }
    }

    if (totalAmount.greaterThan("999999999999.99")) {
      throw new TransactionServiceError(
        "TRANSACTION_TOTAL_TOO_LARGE",
        "Total transaksi melebihi batas yang didukung",
      );
    }

    const transaction = await database.transactions.create({
      data: {
        transaction_code: `MS-${randomUUID()}`,
        payment_method: input.paymentMethod,
        status: "COMPLETED",
        total_amount: totalAmount,
        notes: input.notes,
        created_by: userId,
      },
      select: { id: true },
    });

    await database.transaction_items.createMany({
      data: input.items.map((line) => {
        const menuItem = menuItemsById.get(line.menuItemId);

        if (!menuItem) {
          throw new TransactionServiceError(
            "MENU_ITEM_NOT_FOUND",
            "Menu tidak ditemukan",
          );
        }

        return {
          transaction_id: transaction.id,
          menu_item_id: menuItem.id,
          quantity: line.quantity,
          unit_price: menuItem.selling_price,
          line_total: menuItem.selling_price.mul(line.quantity),
        };
      }),
    });

    const sortedRequirements = [...requiredIngredients.entries()].sort(
      ([left], [right]) => (left < right ? -1 : left > right ? 1 : 0),
    );

    for (const [ingredientId, requirement] of sortedRequirements) {
      const updated = await database.inventory.updateMany({
        where: {
          ingredient_id: ingredientId,
          quantity: { gte: requirement.quantity },
        },
        data: {
          quantity: { decrement: requirement.quantity },
          updated_at: new Date(),
        },
      });

      if (updated.count !== 1) {
        const inventory = await database.inventory.findUnique({
          where: { ingredient_id: ingredientId },
          select: { quantity: true },
        });
        const available = inventory?.quantity ?? new Prisma.Decimal(0);

        throw new TransactionServiceError(
          "INSUFFICIENT_STOCK",
          `Stok "${requirement.name}" tidak cukup: tersedia ${available.toString()}, dibutuhkan ${requirement.quantity.toString()}`,
        );
      }
    }

    await database.stock_movements.createMany({
      data: sortedRequirements.map(([ingredientId, requirement]) => ({
        ingredient_id: ingredientId,
        movement_type: "SALE_OUT",
        quantity: requirement.quantity,
        reference_type: "TRANSACTION",
        reference_id: transaction.id,
        notes: "Pengurangan stok dari transaksi penjualan",
        created_by: userId,
      })),
    });

    const createdTransaction = await database.transactions.findUnique({
      where: { id: transaction.id },
      select: transactionSelect,
    });

    if (!createdTransaction) {
      throw new Error("Created transaction could not be loaded");
    }

    return serializeTransaction(createdTransaction, role);
  });
}