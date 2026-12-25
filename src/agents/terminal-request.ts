import type {
  getStockRecommendationPreview,
  getStockSnapshot,
} from "./stock-monitor.agent";

type StockSnapshot = Awaited<ReturnType<typeof getStockSnapshot>>;
type StockRecommendationPreview = Awaited<
  ReturnType<typeof getStockRecommendationPreview>
>;

export type TerminalRequestKind =
  | "restock-preview"
  | "stock-snapshot"
  | "chat";

export function classifyTerminalRequest(
  prompt: string,
): TerminalRequestKind {
  const normalized = prompt.toLocaleLowerCase("id");
  const asksForRecommendation =
    /\b(preview|pratinjau|rekomendasi)\b/.test(normalized);
  const mentionsRestock =
    /\b(restock|stok|stock|pembelian|beli)\b/.test(normalized);

  if (asksForRecommendation && mentionsRestock) {
    return "restock-preview";
  }

  if (/\b(stok|stock|inventori|inventory)\b/.test(normalized)) {
    return "stock-snapshot";
  }

  return "chat";
}

export function formatStockSnapshot(snapshot: StockSnapshot) {
  if (snapshot.lowStock.length === 0) {
    return `Tidak ada bahan di bawah stok minimum (${snapshot.trackedIngredients} bahan dipantau).`;
  }

  return [
    `Stok menipis (${snapshot.lowStock.length} dari ${snapshot.trackedIngredients} bahan dipantau):`,
    ...snapshot.lowStock.map((item) => {
      const purchaseStatus = item.alreadyIncludedInOpenPurchase
        ? "sudah ada di pembelian terbuka"
        : "belum ada di pembelian terbuka";
      const purchaseReferences = item.openPurchases
        .map(
          (purchase) =>
            `#${purchase.purchaseId} (${purchase.status})`,
        )
        .join(", ");
      const purchaseDetails = purchaseReferences
        ? `; pembelian: ${purchaseReferences}`
        : "";

      return (
        `- ${item.name} (${item.sku}): stok ${item.currentQuantity} ${item.unit}, ` +
        `minimum ${item.minimumStock} ${item.unit}; ${purchaseStatus}` +
        `${purchaseDetails}.`
      );
    }),
  ].join("\n");
}

export function formatStockRecommendationPreview(
  preview: StockRecommendationPreview,
) {
  const lines = [
    "Preview rekomendasi restock (tidak ada pembelian yang dibuat).",
  ];

  if (preview.recommendations.length === 0) {
    lines.push("Tidak ada rekomendasi restock yang memenuhi syarat.");
  }

  for (const recommendation of preview.recommendations) {
    lines.push(
      `Supplier: ${recommendation.supplier.name}; estimasi total ${recommendation.subtotal}.`,
    );
    for (const item of recommendation.items) {
      lines.push(
        `- ${item.name} (${item.sku}): rekomendasi ${item.quantity} ${item.unit}; ` +
          `stok ${item.currentQuantity}, minimum ${item.minimumStock}; ` +
          `harga satuan ${item.unitPrice}, total ${item.lineTotal}.`,
      );
    }
  }

  if (preview.skipped.length > 0) {
    lines.push("Item dilewati:");
    for (const item of preview.skipped) {
      const purchaseReferences = item.openPurchases
        ?.map((purchase) => `#${purchase.purchaseId} (${purchase.status})`)
        .join(", ");
      const purchaseDetails = purchaseReferences
        ? `; pembelian terbuka: ${purchaseReferences}`
        : "";
      lines.push(
        `- ${item.name} (${item.sku}): ${item.reason}${purchaseDetails}.`,
      );
    }
  }

  return lines.join("\n");
}
