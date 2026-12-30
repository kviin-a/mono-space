import {
  getStockRecommendationPreview,
  retrySerializableTransaction,
} from "@/agents/stock-monitor.agent";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type CreatePurchaseInput = {
  supplierId: bigint;
  invoiceNumber: string | null;
  notes: string | null;
  items: {
    ingredientId: bigint;
    quantity: number;
    unitPrice: number;
  }[];
};

export class PurchaseServiceError extends Error {
  constructor(
    readonly code:
      | "FORBIDDEN"
      | "SUPPLIER_NOT_FOUND"
      | "INGREDIENT_NOT_FOUND"
      | "INGREDIENT_INACTIVE"
      | "PURCHASE_NOT_FOUND"
      | "PURCHASE_NOT_DRAFT"
      | "RECOMMENDATION_NOT_FOUND"
      | "RECOMMENDATION_NOT_PENDING"
      | "RECOMMENDATION_CONFLICT"
      | "RECOMMENDATION_ITEMS_MISMATCH"
      | "RESTOCK_PREVIEW_OUTDATED",
    message: string,
  ) {
    super(message);
    this.name = "PurchaseServiceError";
  }
}

const purchaseSelect = {
  id: true,
  invoice_number: true,
  purchase_date: true,
  status: true,
  subtotal: true,
  notes: true,
  reviewed_at: true,
  suppliers: {
    select: {
      id: true,
      name: true,
    },
  },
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
  reviewed_user: {
    select: {
      id: true,
      name: true,
    },
  },
} satisfies Prisma.purchasesSelect;

type PurchaseRecord = Prisma.purchasesGetPayload<{
  select: typeof purchaseSelect;
}>;

export type PurchaseViewerRole = "OWNER" | "STAFF";

const maxMoney = new Prisma.Decimal("999999999999.99");
const maxQuantity = new Prisma.Decimal("999999999.999");

function requireValidQuantity(value: number, label: string): Prisma.Decimal {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RangeError(`${label} harus berupa angka yang valid`);
  }
  if (value <= 0) {
    throw new RangeError(`${label} harus positif`);
  }
  const decimal = new Prisma.Decimal(value);
  const scaled = decimal.toDecimalPlaces(3);
  if (!scaled.equals(decimal)) {
    throw new RangeError(`${label} maksimal 3 angka desimal`);
  }
  if (decimal.greaterThan(maxQuantity)) {
    throw new RangeError(`${label} melebihi batas maksimum yang didukung`);
  }
  return decimal;
}

function requireValidUnitPrice(value: number, label: string): Prisma.Decimal {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RangeError(`${label} harus berupa angka yang valid`);
  }
  if (value <= 0) {
    throw new RangeError(`${label} harus positif`);
  }
  const decimal = new Prisma.Decimal(value);
  const scaled = decimal.toDecimalPlaces(2);
  if (!scaled.equals(decimal)) {
    throw new RangeError(`${label} maksimal 2 angka desimal`);
  }
  if (decimal.greaterThan(maxMoney)) {
    throw new RangeError(`${label} melebihi batas maksimum yang didukung`);
  }
  return decimal;
}

function serializePurchase(
  purchase: PurchaseRecord,
  role: PurchaseViewerRole,
) {
  const isOwner = role === "OWNER";

  return {
    id: purchase.id.toString(),
    invoiceNumber: purchase.invoice_number,
    purchaseDate: purchase.purchase_date.toISOString(),
    status: purchase.status,

    items: purchase.purchase_items.map((item) => ({
      id: item.id.toString(),
      ingredient: {
        id: item.ingredients.id.toString(),
        sku: item.ingredients.sku,
        name: item.ingredients.name,
        unit: item.ingredients.unit,
      },
      quantity: item.quantity.toString(),

      ...(isOwner && {
        unitPrice: item.unit_price.toString(),
        lineTotal: item.line_total.toString(),
      }),
    })),

    ...(isOwner && {
      subtotal: purchase.subtotal.toString(),
      notes: purchase.notes,
      reviewedAt: purchase.reviewed_at?.toISOString() ?? null,

      reviewedBy: purchase.reviewed_user
        ? {
            id: purchase.reviewed_user.id.toString(),
            name: purchase.reviewed_user.name,
          }
        : null,

      supplier: {
        id: purchase.suppliers.id.toString(),
        name: purchase.suppliers.name,
      },
    }),
  };
}

export async function listPurchases(role: PurchaseViewerRole) {
  const purchases = await prisma.purchases.findMany({
    orderBy: [{ purchase_date: "desc" }, { id: "desc" }],
    select: purchaseSelect,
  });

  return purchases.map((purchase) => serializePurchase(purchase, role));
}

export async function createPurchase(
  input: CreatePurchaseInput,
  role: PurchaseViewerRole,
  userId: bigint,
) {
  // Validasi jumlah item pembelian
  if (input.items.length === 0) {
    throw new RangeError("Pilih minimal satu bahan untuk pembelian");
  }

  if (input.items.length > 100) {
    throw new RangeError("Maksimal 100 bahan per pembelian");
  }
  const lines = input.items.map((item) => {
    const quantity = requireValidQuantity(item.quantity, "quantity");
    const unitPrice = requireValidUnitPrice(item.unitPrice, "unit_price");
    const rawLineTotal = quantity.mul(unitPrice);
    const lineTotal = rawLineTotal.toDecimalPlaces(2);

    if (!rawLineTotal.equals(lineTotal)) {
      throw new RangeError(
        "Line total harus memiliki maksimal 2 angka desimal",
      );
    }

    if (lineTotal.greaterThan(maxMoney)) {
      throw new RangeError("Line total melebihi batas yang didukung");
    }

    return {
      ...item,
      quantity,
      unitPrice,
      lineTotal,
    };
  });

  const subtotal = lines.reduce(
    (total, item) => total.plus(item.lineTotal),
    new Prisma.Decimal(0),
  );

  if (
    lines.some((item) => item.lineTotal.greaterThan(maxMoney)) ||
    subtotal.greaterThan(maxMoney)
  ) {
    throw new RangeError("Total pembelian melebihi batas yang didukung");
  }

  return prisma.$transaction(async (database) => {
    const supplier = await database.suppliers.findUnique({
      where: { id: input.supplierId },
      select: { id: true, is_active: true },
    });

    if (!supplier || !supplier.is_active) {
      throw new PurchaseServiceError(
        "SUPPLIER_NOT_FOUND",
        "Supplier tidak ditemukan atau tidak aktif",
      );
    }

    const ingredientIds = [
      ...new Set(lines.map((item) => item.ingredientId)),
    ].sort((left, right) =>
      left < right ? -1 : left > right ? 1 : 0,
    );

    const ingredients = await database.$queryRaw<
      {
        id: bigint;
        name: string;
        is_active: boolean;
      }[]
    >(Prisma.sql`
      SELECT id, name, is_active
      FROM ingredients
      WHERE id IN (${Prisma.join(ingredientIds)})
      ORDER BY id
      FOR UPDATE
    `);

    const ingredientsById = new Map(
      ingredients.map((ingredient) => [
        ingredient.id.toString(),
        ingredient,
      ]),
    );

    for (const ingredientId of ingredientIds) {
      const ingredient = ingredientsById.get(
        ingredientId.toString(),
      );

      if (!ingredient) {
        throw new PurchaseServiceError(
          "INGREDIENT_NOT_FOUND",
          `Bahan dengan ID ${ingredientId.toString()} tidak ditemukan`,
        );
      }

      if (!ingredient.is_active) {
        throw new PurchaseServiceError(
          "INGREDIENT_INACTIVE",
          `Bahan "${ingredient.name}" tidak aktif`,
        );
      }
    }

    const purchase = await database.purchases.create({
      data: {
        supplier_id: input.supplierId,
        invoice_number: input.invoiceNumber,
        status: "DRAFT",
        subtotal,
        notes: input.notes,
        created_by: userId,
        purchase_items: {
          create: lines.map((item) => ({
            ingredient_id: item.ingredientId,
            quantity: item.quantity,
            unit_price: item.unitPrice,
            line_total: item.lineTotal,
          })),
        },
      },
      select: { id: true },
    });

    const createdPurchase = await database.purchases.findUnique({
      where: { id: purchase.id },
      select: purchaseSelect,
    });

    if (!createdPurchase) {
      throw new Error("Created purchase could not be loaded");
    }

    return serializePurchase(createdPurchase, role);
  });
}
export type CreateRestockDraftsInput = {
  items: {
    ingredientId: bigint;
    quantity: number;
  }[];
};


export async function createRestockDrafts(
  input: CreateRestockDraftsInput,
  role: PurchaseViewerRole,
  userId: bigint,
) {
  if (input.items.length === 0) {
    throw new RangeError("Pilih minimal satu bahan untuk direstock");
  }

  if (input.items.length > 100) {
    throw new RangeError("Maksimal 100 bahan per pembelian");
  }

  const seenIds = new Set<string>();

  const requestedItems = input.items.map((item) => {
    const id = item.ingredientId.toString();

    if (seenIds.has(id)) {
      throw new RangeError(
        "Bahan yang sama tidak boleh dipilih dua kali",
      );
    }

    seenIds.add(id);

    return {
      ingredientId: item.ingredientId,
      quantity: requireValidQuantity(item.quantity, "quantity"),
    };
  });

  const createInTransaction = () =>
    prisma.$transaction(
      async (database) => {
        // Kunci semua bahan berdasarkan urutan ID yang konsisten.
        const sortedIngredientIds = requestedItems
          .map((item) => item.ingredientId)
          .sort((left, right) =>
            left < right ? -1 : left > right ? 1 : 0,
          );

        const lockedIngredients = await database.$queryRaw<
          { id: bigint }[]
        >(Prisma.sql`
          SELECT id
          FROM ingredients
          WHERE id IN (${Prisma.join(sortedIngredientIds)})
          ORDER BY id
          FOR UPDATE
        `);

        if (lockedIngredients.length !== requestedItems.length) {
          throw new PurchaseServiceError(
            "INGREDIENT_NOT_FOUND",
            "Salah satu bahan tidak ditemukan",
          );
        }

        // Hitung ulang preview menggunakan transaksi yang sama.
        const preview = await getStockRecommendationPreview(database);

        const recommendedByIngredient = new Map<
          string,
          {
            supplierId: bigint;
            supplierName: string;
            quantity: Prisma.Decimal;
            unitPrice: Prisma.Decimal;
            lineTotal: Prisma.Decimal;
          }
        >();

        for (const group of preview.recommendations) {
          for (const item of group.items) {
            recommendedByIngredient.set(item.ingredientId, {
              supplierId: BigInt(group.supplier.id),
              supplierName: group.supplier.name,
              quantity: new Prisma.Decimal(item.quantity),
              unitPrice: new Prisma.Decimal(item.unitPrice),
              lineTotal: new Prisma.Decimal(item.lineTotal),
            });
          }
        }

        // Pastikan semua pilihan masih memenuhi rekomendasi terbaru.
        for (const requested of requestedItems) {
          const recommendation = recommendedByIngredient.get(
            requested.ingredientId.toString(),
          );

          if (
            !recommendation ||
            !recommendation.quantity.equals(requested.quantity)
          ) {
            throw new PurchaseServiceError(
              "RESTOCK_PREVIEW_OUTDATED",
              "Rekomendasi restock sudah berubah atau bahan sudah memiliki pembelian terbuka. Muat ulang rekomendasi AI.",
            );
          }
        }

        // Kelompokkan pilihan berdasarkan supplier.
        const grouped = new Map<
          bigint,
          {
            supplierName: string;
            items: {
              ingredientId: bigint;
              quantity: Prisma.Decimal;
              unitPrice: Prisma.Decimal;
              lineTotal: Prisma.Decimal;
            }[];
            subtotal: Prisma.Decimal;
          }
        >();

        for (const requested of requestedItems) {
          const recommendation = recommendedByIngredient.get(
            requested.ingredientId.toString(),
          );

          if (!recommendation) {
            throw new PurchaseServiceError(
              "RESTOCK_PREVIEW_OUTDATED",
              "Rekomendasi restock sudah tidak tersedia",
            );
          }

          const unitPrice = recommendation.unitPrice;
          const rawLineTotal = requested.quantity.mul(unitPrice);
          const lineTotal = rawLineTotal.toDecimalPlaces(2);

          if (
            !rawLineTotal.equals(lineTotal) ||
            !lineTotal.equals(recommendation.lineTotal)
          ) {
            throw new PurchaseServiceError(
              "RESTOCK_PREVIEW_OUTDATED",
              "Harga atau total rekomendasi berubah. Muat ulang preview AI.",
            );
          }

          if (
            unitPrice.lessThanOrEqualTo(0) ||
            unitPrice.greaterThan(maxMoney) ||
            lineTotal.greaterThan(maxMoney)
          ) {
            throw new RangeError(
              "Harga atau total pembelian tidak valid",
            );
          }

          const currentGroup = grouped.get(
            recommendation.supplierId,
          ) ?? {
            supplierName: recommendation.supplierName,
            items: [],
            subtotal: new Prisma.Decimal(0),
          };

          currentGroup.items.push({
            ingredientId: requested.ingredientId,
            quantity: requested.quantity,
            unitPrice,
            lineTotal,
          });

          currentGroup.subtotal =
            currentGroup.subtotal.plus(lineTotal);

          if (currentGroup.subtotal.greaterThan(maxMoney)) {
            throw new RangeError(
              "Total pembelian melebihi batas nilai yang didukung",
            );
          }

          grouped.set(recommendation.supplierId, currentGroup);
        }

        // Buat DRAFT tanpa mengubah inventory.
        const createdPurchases = [];

        for (const [supplierId, group] of grouped) {
          const purchase = await database.purchases.create({
            data: {
              supplier_id: supplierId,
              status: "DRAFT",
              subtotal: group.subtotal,
              notes:
                "Dibuat dari pilihan rekomendasi restock AI.",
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
            },
          });

          const createdPurchase =
            await database.purchases.findUnique({
              where: {
                id: purchase.id,
              },
              select: purchaseSelect,
            });

          if (!createdPurchase) {
            throw new Error(
              "Purchase DRAFT gagal dimuat setelah dibuat",
            );
          }

          createdPurchases.push(
            serializePurchase(createdPurchase, role),
          );
        }

        return createdPurchases;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );

  return retrySerializableTransaction(createInTransaction);
}


export async function receivePurchase(
  purchaseId: bigint,
  role: PurchaseViewerRole,
  userId: bigint,
) {
  if (role !== "OWNER") {
    throw new PurchaseServiceError(
      "FORBIDDEN",
      "Hanya OWNER yang dapat menerima pembelian",
    );
  }

  return prisma.$transaction(async (database) => {
    const lockedPurchases = await database.$queryRaw<
      { id: bigint; status: string }[]
    >`
      SELECT id, status
      FROM purchases
      WHERE id = ${purchaseId}
      FOR UPDATE
    `;
    const lockedPurchase = lockedPurchases[0];

    if (!lockedPurchase) {
      throw new PurchaseServiceError(
        "PURCHASE_NOT_FOUND",
        "Pembelian tidak ditemukan",
      );
    }

    if (lockedPurchase.status !== "DRAFT") {
      throw new PurchaseServiceError(
        "PURCHASE_NOT_DRAFT",
        "Hanya pembelian berstatus DRAFT yang dapat diterima",
      );
    }

    const purchase = await database.purchases.findUnique({
      where: { id: purchaseId },
      select: {
        purchase_items: {
          select: {
            ingredient_id: true,
            quantity: true,
          },
        },
      },
    });

    if (!purchase) {
      throw new PurchaseServiceError(
        "PURCHASE_NOT_FOUND",
        "Pembelian tidak ditemukan",
      );
    }

    const ingredientIds = [
      ...new Set(purchase.purchase_items.map((item) => item.ingredient_id)),
    ].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));

    if (ingredientIds.length > 0) {
      const ingredientRows = await database.$queryRaw<
        { id: bigint; is_active: boolean | number }[]
      >(Prisma.sql`
        SELECT id, is_active
        FROM ingredients
        WHERE id IN (${Prisma.join(ingredientIds)})
        FOR UPDATE
      `);
      const ingredientsById = new Map(
        ingredientRows.map((ingredient) => [
          ingredient.id.toString(),
          ingredient,
        ]),
      );

      for (const ingredientId of ingredientIds) {
        const ingredient = ingredientsById.get(ingredientId.toString());
        if (!ingredient) {
          throw new PurchaseServiceError(
            "INGREDIENT_NOT_FOUND",
            "Salah satu bahan pada pembelian tidak ditemukan",
          );
        }
        if (
          ingredient.is_active === false ||
          ingredient.is_active === 0
        ) {
          throw new PurchaseServiceError(
            "INGREDIENT_INACTIVE",
            "Salah satu bahan pada pembelian tidak aktif",
          );
        }
      }
    }

    const received = await database.purchases.updateMany({
      where: {
        id: purchaseId,
        status: "DRAFT",
      },
      data: {
        status: "RECEIVED",
      },
    });

    if (received.count !== 1) {
      throw new PurchaseServiceError(
        "PURCHASE_NOT_DRAFT",
        "Pembelian sudah diproses oleh permintaan lain",
      );
    }

    const quantitiesByIngredient = new Map<bigint, Prisma.Decimal>();

    for (const item of purchase.purchase_items) {
      const current =
        quantitiesByIngredient.get(item.ingredient_id) ??
        new Prisma.Decimal(0);

      quantitiesByIngredient.set(
        item.ingredient_id,
        current.plus(item.quantity),
      );
    }

    const sortedQuantities = [...quantitiesByIngredient.entries()].sort(
      ([left], [right]) => (left < right ? -1 : left > right ? 1 : 0),
    );

    const receivedAt = new Date();

    for (const [ingredientId, quantity] of sortedQuantities) {
      await database.inventory.upsert({
        where: {
          ingredient_id: ingredientId,
        },
        create: {
          ingredient_id: ingredientId,
          quantity,
          updated_at: receivedAt,
        },
        update: {
          quantity: {
            increment: quantity,
          },
          updated_at: receivedAt,
        },
      });
    }

    await database.stock_movements.createMany({
      data: sortedQuantities.map(([ingredientId, quantity]) => ({
        ingredient_id: ingredientId,
        movement_type: "PURCHASE_IN",
        quantity,
        reference_type: "PURCHASE",
        reference_id: purchaseId,
        notes: "Stok bertambah dari penerimaan pembelian",
        created_by: userId,
      })),
    });

    const receivedPurchase = await database.purchases.findUnique({
      where: { id: purchaseId },
      select: purchaseSelect,
    });

    if (!receivedPurchase) {
      throw new Error("Received purchase could not be loaded");
    }

    return serializePurchase(receivedPurchase, role);
  });
}

export type AgentPurchaseDecision =
  | {
      action: "APPROVE" | "REJECT";
      items?: never;
    }
  | {
      action: "EDIT";
      items: {
        purchaseItemId: bigint;
        quantity: number;
      }[];
    };

export async function reviewAgentPurchase(
  purchaseId: bigint,
  reviewerId: bigint,
  decision: AgentPurchaseDecision,
  role: PurchaseViewerRole,
) {
  if (role !== "OWNER") {
    throw new PurchaseServiceError(
      "FORBIDDEN",
      "Hanya OWNER yang dapat mengubah atau memproses rekomendasi AI",
    );
  }

  return prisma.$transaction(async (database) => {
    const initialPurchase = await database.purchases.findUnique({
      where: { id: purchaseId },
      select: {
        purchase_items: {
          select: {
            id: true,
            quantity: true,
          },
        },
      },
    });

    if (!initialPurchase) {
      throw new PurchaseServiceError(
        "RECOMMENDATION_NOT_FOUND",
        "Rekomendasi pembelian tidak ditemukan",
      );
    }

    const initialItemsById = new Map(
      initialPurchase.purchase_items.map((item) => [
        item.id.toString(),
        item.quantity,
      ]),
    );

    const lockedPurchases = await database.$queryRaw<
      { id: bigint; status: string }[]
    >`
      SELECT id, status
      FROM purchases
      WHERE id = ${purchaseId}
      FOR UPDATE
    `;
    const lockedPurchase = lockedPurchases[0];

    if (!lockedPurchase) {
      throw new PurchaseServiceError(
        "RECOMMENDATION_NOT_FOUND",
        "Rekomendasi pembelian tidak ditemukan",
      );
    }

    if (lockedPurchase.status !== "PENDING_APPROVAL") {
      throw new PurchaseServiceError(
        "RECOMMENDATION_NOT_PENDING",
        "Rekomendasi ini tidak lagi menunggu persetujuan",
      );
    }

    const currentItems = await database.$queryRaw<
      { id: bigint; quantity: Prisma.Decimal }[]
    >(Prisma.sql`
      SELECT id, quantity
      FROM purchase_items
      WHERE purchase_id = ${purchaseId}
      FOR UPDATE
    `);

    if (
      currentItems.length !== initialItemsById.size ||
      currentItems.some((item) => {
        const initialQuantity = initialItemsById.get(item.id.toString());
        return (
          !initialQuantity ||
          !item.quantity.equals(initialQuantity)
        );
      })
    ) {
      throw new PurchaseServiceError(
        "RECOMMENDATION_CONFLICT",
        "Rekomendasi sudah diubah oleh permintaan lain. Muat ulang lalu coba kembali.",
      );
    }

    const pendingPurchase = await database.purchases.findUnique({
      where: { id: purchaseId },
      select: {
        status: true,
        purchase_items: {
          select: {
            id: true,
            quantity: true,
            unit_price: true,
          },
        },
      },
    });

    if (!pendingPurchase) {
      throw new PurchaseServiceError(
        "RECOMMENDATION_NOT_FOUND",
        "Rekomendasi pembelian tidak ditemukan",
      );
    }

    if (pendingPurchase.status !== "PENDING_APPROVAL") {
      throw new PurchaseServiceError(
        "RECOMMENDATION_NOT_PENDING",
        "Rekomendasi ini tidak lagi menunggu persetujuan",
      );
    }

    const reviewedAt = new Date();

    if (decision.action === "EDIT") {
      const currentItems = new Map(
        pendingPurchase.purchase_items.map((item) => [item.id, item]),
      );

      if (
        decision.items.length !== currentItems.size ||
        decision.items.some(
          (item) => !currentItems.has(item.purchaseItemId),
        )
      ) {
        throw new PurchaseServiceError(
          "RECOMMENDATION_ITEMS_MISMATCH",
          "Edit harus menyertakan seluruh item rekomendasi yang ada",
        );
      }

      let subtotal = new Prisma.Decimal(0);

      for (const item of decision.items) {
        const currentItem = currentItems.get(item.purchaseItemId);

        if (!currentItem) {
          throw new PurchaseServiceError(
            "RECOMMENDATION_ITEMS_MISMATCH",
            "Item rekomendasi tidak valid",
          );
        }

        const quantity = requireValidQuantity(
          item.quantity,
          `quantity item ${currentItem.id.toString()}`,
        );

        const rawLineTotal = currentItem.unit_price.mul(quantity);
        const lineTotal = rawLineTotal.toDecimalPlaces(2);

        if (!rawLineTotal.equals(lineTotal)) {
          throw new RangeError(
            "Line total harus memiliki maksimal 2 angka desimal",
          );
        }

        if (lineTotal.greaterThan(maxMoney)) {
          throw new RangeError("Line total melebihi batas yang didukung");
        }

        subtotal = subtotal.plus(lineTotal);

        await database.purchase_items.update({
          where: {
            id: currentItem.id,
          },
          data: {
            quantity,
            line_total: lineTotal,
          },
        });
      }

      if (subtotal.greaterThan(maxMoney)) {
        throw new RangeError(
          "Total rekomendasi melebihi batas yang didukung",
        );
      }

      await database.purchases.update({
        where: {
          id: purchaseId,
        },
        data: {
          subtotal,
          updated_at: reviewedAt,
        },
      });
    } else {
      const updated = await database.purchases.updateMany({
        where: {
          id: purchaseId,
          status: "PENDING_APPROVAL",
        },
        data: {
          status: decision.action === "APPROVE" ? "DRAFT" : "CANCELLED",
          reviewed_by: reviewerId,
          reviewed_at: reviewedAt,
          updated_at: reviewedAt,
        },
      });

      if (updated.count !== 1) {
        throw new PurchaseServiceError(
          "RECOMMENDATION_NOT_PENDING",
          "Rekomendasi sudah diproses oleh permintaan lain",
        );
      }
    }

    const reviewedPurchase = await database.purchases.findUnique({
      where: {
        id: purchaseId,
      },
      select: purchaseSelect,
    });

    if (!reviewedPurchase) {
      throw new Error("Reviewed recommendation could not be loaded");
    }

    return serializePurchase(reviewedPurchase, role);
  });
}
