import { Prisma } from "@prisma/client";

export const LEAD_TIME_DAYS = 3;
export const COVER_DAYS = 7;

export function getReorderPoint(
  minimumStock: Prisma.Decimal,
  dailyUsageAverage: Prisma.Decimal,
) {
  const usageDuringLead = dailyUsageAverage.mul(LEAD_TIME_DAYS);
  return minimumStock.greaterThan(usageDuringLead)
    ? minimumStock
    : usageDuringLead;
}

export type StockRecommendationIngredient = {
  id: bigint;
  sku: string;
  name: string;
  unit: string;
  minimumStock: Prisma.Decimal;
  purchasePrice: Prisma.Decimal;
  dailyUsageAverage?: Prisma.Decimal;
  defaultSupplierId: bigint | null;
  supplier: { name: string; isActive: boolean } | null;
  currentQuantity: Prisma.Decimal;
};

export type OpenPurchaseReference = {
  purchaseId: string;
  status: string;
};

export type OpenPurchaseRecord = {
  ingredientId: bigint;
  purchaseId: bigint;
  status: string;
};

type PreviewItem = {
  ingredientId: string;
  sku: string;
  name: string;
  unit: string;
  currentQuantity: string;
  minimumStock: string;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
  reason: string;
};

type PreviewGroup = {
  supplier: { id: string; name: string };
  subtotal: string;
  items: PreviewItem[];
};

type SkippedItem = {
  ingredientId: string;
  sku: string;
  name: string;
  reason: string;
  openPurchases?: OpenPurchaseReference[];
};

export function indexOpenPurchaseRecords(records: OpenPurchaseRecord[]) {
  const grouped = new Map<string, OpenPurchaseReference[]>();
  const seenByIngredient = new Map<string, Set<string>>();

  for (const record of records) {
    const ingredientId = record.ingredientId.toString();
    const purchaseId = record.purchaseId.toString();
    const seenPurchases =
      seenByIngredient.get(ingredientId) ?? new Set<string>();

    if (seenPurchases.has(purchaseId)) {
      continue;
    }

    seenPurchases.add(purchaseId);
    seenByIngredient.set(ingredientId, seenPurchases);
    const purchases = grouped.get(ingredientId) ?? [];
    purchases.push({ purchaseId, status: record.status });
    grouped.set(ingredientId, purchases);
  }

  for (const purchases of grouped.values()) {
    purchases.sort((left, right) =>
      left.purchaseId.localeCompare(right.purchaseId),
    );
  }

  return grouped;
}

export function buildStockRecommendationPreview(
  ingredients: StockRecommendationIngredient[],
  openPurchasesByIngredient: ReadonlyMap<
    string,
    OpenPurchaseReference[]
  >,
) {
  const groupedBySupplier = new Map<
    bigint,
    { name: string; subtotal: Prisma.Decimal; items: PreviewItem[] }
  >();
  const skipped: SkippedItem[] = [];

  for (const ingredient of ingredients) {
    const reorderPoint = getReorderPoint(
      ingredient.minimumStock,
      ingredient.dailyUsageAverage ?? new Prisma.Decimal(0),
    );

    if (!ingredient.currentQuantity.lessThan(reorderPoint)) {
      continue;
    }

    const openPurchases =
      openPurchasesByIngredient.get(ingredient.id.toString()) ?? [];
    if (openPurchases.length > 0) {
      skipped.push({
        ingredientId: ingredient.id.toString(),
        sku: ingredient.sku,
        name: ingredient.name,
        reason: "Sudah tercakup dalam pembelian terbuka",
        openPurchases,
      });
      continue;
    }

    if (
      !ingredient.defaultSupplierId ||
      !ingredient.supplier ||
      !ingredient.supplier.isActive
    ) {
      skipped.push({
        ingredientId: ingredient.id.toString(),
        sku: ingredient.sku,
        name: ingredient.name,
        reason: "Tidak memiliki supplier default yang aktif",
      });
      continue;
    }

    if (ingredient.purchasePrice.lessThanOrEqualTo(0)) {
      skipped.push({
        ingredientId: ingredient.id.toString(),
        sku: ingredient.sku,
        name: ingredient.name,
        reason: "Harga beli harus diisi sebelum membuat rekomendasi",
      });
      continue;
    }

    const quantity = reorderPoint
      .plus((ingredient.dailyUsageAverage ?? new Prisma.Decimal(0)).mul(COVER_DAYS))
      .minus(ingredient.currentQuantity)
      .toDecimalPlaces(3);
    const dailyUsageAverage =
      ingredient.dailyUsageAverage ?? new Prisma.Decimal(0);
    const daysUntilEmpty =
      dailyUsageAverage.greaterThan(0)
        ? ingredient.currentQuantity
            .dividedBy(dailyUsageAverage)
            .toDecimalPlaces(2)
            .toString()
        : "tidak diketahui";
    const lineTotal = quantity
      .mul(ingredient.purchasePrice)
      .toDecimalPlaces(2);
    const reason =
      `Pemakaian harian ${dailyUsageAverage.toString()} ${ingredient.unit}; ` +
      `stok diperkirakan habis dalam ${daysUntilEmpty} hari; ` +
      `rekomendasi mengisi ${quantity.toString()} ${ingredient.unit}.`;
    const item: PreviewItem = {
      ingredientId: ingredient.id.toString(),
      sku: ingredient.sku,
      name: ingredient.name,
      unit: ingredient.unit,
      currentQuantity: ingredient.currentQuantity.toString(),
      minimumStock: ingredient.minimumStock.toString(),
      quantity: quantity.toString(),
      unitPrice: ingredient.purchasePrice.toString(),
      lineTotal: lineTotal.toString(),
      reason,
    };
    const group = groupedBySupplier.get(ingredient.defaultSupplierId);

    if (group) {
      group.items.push(item);
      group.subtotal = group.subtotal.plus(lineTotal);
    } else {
      groupedBySupplier.set(ingredient.defaultSupplierId, {
        name: ingredient.supplier.name,
        subtotal: lineTotal,
        items: [item],
      });
    }
  }

  const recommendations: PreviewGroup[] = [];
  const maxMoney = new Prisma.Decimal("999999999999.99");

  for (const [supplierId, group] of groupedBySupplier) {
    if (group.subtotal.greaterThan(maxMoney)) {
      for (const item of group.items) {
        skipped.push({
          ingredientId: item.ingredientId,
          sku: item.sku,
          name: item.name,
          reason: "Total rekomendasi melebihi batas nilai pembelian",
        });
      }
      continue;
    }

    recommendations.push({
      supplier: { id: supplierId.toString(), name: group.name },
      subtotal: group.subtotal.toString(),
      items: group.items,
    });
  }

  return {
    recommendations,
    skipped,
    message: "Preview selesai; tidak ada pembelian yang dibuat.",
  };
}

export type StockRecommendationPreview = ReturnType<
  typeof buildStockRecommendationPreview
>;

export function stockRecommendationPreviewsMatch(
  current: StockRecommendationPreview,
  expected: StockRecommendationPreview,
) {
  return JSON.stringify(current) === JSON.stringify(expected);
}
