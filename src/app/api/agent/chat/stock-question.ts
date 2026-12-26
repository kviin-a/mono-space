type InventoryItem = {
  name: string;
  currentQuantity: string;
  minimumStock: string;
  unit: string;
};

export function answerLowStockQuestion(
  question: string,
  inventory: readonly InventoryItem[],
): string | null {
  const normalizedQuestion = question.toLowerCase();
  const asksAboutLowStock =
    (normalizedQuestion.includes("bahan") ||
      normalizedQuestion.includes("ingredient")) &&
    (normalizedQuestion.includes("stok") ||
      normalizedQuestion.includes("stock")) &&
    (normalizedQuestion.includes("minimum") ||
      normalizedQuestion.includes("minimal")) &&
    (normalizedQuestion.includes("bawah") ||
      normalizedQuestion.includes("below") ||
      normalizedQuestion.includes("under"));

  if (!asksAboutLowStock) return null;

  const lowStockItems = inventory.filter(
    (item) => Number(item.currentQuantity) <= Number(item.minimumStock),
  );
  const isIndonesian =
    normalizedQuestion.includes("bahan") ||
    normalizedQuestion.includes("stok") ||
    normalizedQuestion.includes("bawah");

  if (lowStockItems.length === 0) {
    return isIndonesian
      ? "Saat ini tidak ada bahan yang berada pada atau di bawah stok minimum."
      : "No ingredients are currently at or below minimum stock.";
  }

  const itemList = lowStockItems
    .map(
      (item) =>
        `${item.name}: ${item.currentQuantity} ${item.unit} (minimum: ${item.minimumStock} ${item.unit})`,
    )
    .join("; ");
  return isIndonesian
    ? `Bahan pada atau di bawah stok minimum: ${itemList}`
    : `Ingredients at or below minimum stock: ${itemList}`;
}
