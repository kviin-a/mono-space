import { Prisma } from "@prisma/client";

export const LEAD_TIME_DAYS = 3;
export const COVER_DAYS = 7;

const maxQuantity = new Prisma.Decimal("999999999.999");
const maxMoney = new Prisma.Decimal("999999999999.99");

function requireFiniteDecimal(
  value: Prisma.Decimal,
  label: string,
): Prisma.Decimal {
  if (value.isNaN() || !value.isFinite()) {
    throw new RangeError(`${label} harus berupa angka yang valid`);
  }
  return value;
}

function requireNonNegativeDecimal(
  value: Prisma.Decimal,
  label: string,
): Prisma.Decimal {
  requireFiniteDecimal(value, label);
  if (value.lessThan(0)) {
    throw new RangeError(`${label} tidak boleh negatif`);
  }
  return value;
}

function requirePositiveDecimal(
  value: Prisma.Decimal,
  label: string,
): Prisma.Decimal {
  requireNonNegativeDecimal(value, label);
  if (value.lessThanOrEqualTo(0)) {
    throw new RangeError(`${label} harus positif`);
  }
  return value;
}

function requireMaxValue(
  value: Prisma.Decimal,
  max: Prisma.Decimal,
  label: string,
): Prisma.Decimal {
  requireFiniteDecimal(value, label);
  if (value.greaterThan(max)) {
    throw new RangeError(`${label} melebihi batas maksimum yang didukung`);
  }
  return value;
}

export function getReorderPoint(
  minimumStock: Prisma.Decimal,
  dailyUsageAverage: Prisma.Decimal,
) {
  requireNonNegativeDecimal(minimumStock, "minimum_stock");
  requireNonNegativeDecimal(dailyUsageAverage, "daily_usage_average");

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
  dailyUsageAverage: Prisma.Decimal;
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
    requirePositiveDecimal(
      ingredient.minimumStock,
      `minimum_stock (${ingredient.sku})`,
    );
    requireNonNegativeDecimal(
      ingredient.dailyUsageAverage ?? new Prisma.Decimal(0),
      `daily_usage_average (${ingredient.sku})`,
    );
    requireNonNegativeDecimal(
      ingredient.currentQuantity,
      `current_quantity (${ingredient.sku})`,
    );
    requireNonNegativeDecimal(
      ingredient.purchasePrice,
      `purchase_price (${ingredient.sku})`,
    );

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

    const exactQuantity = reorderPoint
      .plus((ingredient.dailyUsageAverage ?? new Prisma.Decimal(0)).mul(COVER_DAYS))
      .minus(ingredient.currentQuantity);
    const quantity = exactQuantity.toDecimalPlaces(3, 0);

    requireMaxValue(quantity, maxQuantity, `quantity (${ingredient.sku})`);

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
      .toDecimalPlaces(2, 4);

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
