import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { answerLowStockQuestion } from "./stock-question";

const inventory = [
  {
    name: "Susu",
    currentQuantity: "2",
    minimumStock: "3",
    unit: "L",
  },
  {
    name: "Kopi",
    currentQuantity: "5",
    minimumStock: "5",
    unit: "kg",
  },
  {
    name: "Gula",
    currentQuantity: "10",
    minimumStock: "4",
    unit: "kg",
  },
];

describe("answerLowStockQuestion", () => {
  it("answers matching Indonesian and English stock questions from inventory data", () => {
    assert.equal(
      answerLowStockQuestion(
        "Bahan apa yang berada di bawah stok minimum?",
        inventory,
      ),
      "Bahan pada atau di bawah stok minimum: Susu: 2 L (minimum: 3 L); Kopi: 5 kg (minimum: 5 kg)",
    );
    assert.equal(
      answerLowStockQuestion(
        "Which ingredients are below minimum stock?",
        inventory,
      ),
      "Ingredients at or below minimum stock: Susu: 2 L (minimum: 3 L); Kopi: 5 kg (minimum: 5 kg)",
    );
  });

  it("reports when no ingredients are at or below the minimum", () => {
    assert.equal(
      answerLowStockQuestion(
        "Bahan apa yang berada di bawah stok minimum?",
        [{ ...inventory[2] }],
      ),
      "Saat ini tidak ada bahan yang berada pada atau di bawah stok minimum.",
    );
  });

  it("does not intercept unrelated questions", () => {
    assert.equal(
      answerLowStockQuestion("How much milk did we use this week?", inventory),
      null,
    );
  });
});
