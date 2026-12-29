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
  | "sales-analysis"
  | "stock-analysis"
  | "purchase-recommendation"
  | "chat";


  export function classifyTerminalRequest(
    prompt: string,
  ): TerminalRequestKind {
    const normalized = prompt.toLocaleLowerCase("id");

    // Analisis penjualan
    if (
      /\b(analisis|analisa|evaluasi|tren|trend)\b/.test(normalized) &&
      /\b(penjualan|sales|omzet|pendapatan)\b/.test(normalized)
    ) {
      return "sales-analysis";
    }

    // Preview restock harus diperiksa sebelum rekomendasi pembelian
    if (
      /\b(preview|pratinjau)\b/.test(normalized) &&
      /\b(restock|stok|stock|pembelian|beli)\b/.test(normalized)
    ) {
      return "restock-preview";
    }

    // Analisis stok
    if (
      /\b(analisis|analisa|evaluasi|tren|trend)\b/.test(normalized) &&
      /\b(stok|stock|inventori|inventory|persediaan|bahan)\b/.test(normalized)
    ) {
      return "stock-analysis";
    }

    // Rekomendasi pembelian
    if (
      /\b(rekomendasi|sarankan|usulkan)\b/.test(normalized) &&
      /\b(pembelian|restock|belanja|beli)\b/.test(normalized)
    ) {
      return "purchase-recommendation";
    }

    // Snapshot stok sederhana
    if (
      /\b(stok|stock|inventori|inventory)\b/.test(normalized)
    ) {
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
  role: "OWNER" | "STAFF" = "OWNER",
) {
  // STAFF hanya mendapatkan informasi operasional.
  // Jangan tampilkan harga, subtotal, supplier, atau referensi pembelian.
  if (role === "STAFF") {
    const recommendedItems = preview.recommendations.flatMap(
      (recommendation) => recommendation.items,
    );

    const lines = [
      "Ringkasan operasional restock (tidak ada pembelian yang dibuat).",
      `Jumlah bahan yang direkomendasikan: ${recommendedItems.length}.`,
    ];

    if (recommendedItems.length === 0) {
      lines.push("Tidak ada bahan yang memenuhi syarat untuk direstock.");
    } else {
      for (const item of recommendedItems) {
        lines.push(
          `- ${item.name} (${item.sku}): rekomendasi ${item.quantity} ${item.unit}; ` +
            `stok saat ini ${item.currentQuantity}, minimum ${item.minimumStock}.`,
        );
      }
    }

    if (preview.skipped.length > 0) {
      lines.push(
        `Bahan yang belum dapat direkomendasikan: ${preview.skipped.length}.`,
      );
    }

    return lines.join("\n");
  }

  // OWNER mendapatkan informasi lengkap.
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
        ?.map(
          (purchase) =>
            `#${purchase.purchaseId} (${purchase.status})`,
        )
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

