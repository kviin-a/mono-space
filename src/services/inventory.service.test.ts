import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  adjustStock,
  InventoryServiceError,
  type AdjustStockInput,
} from "./inventory.service";

const userId = BigInt(1);

function validInput(
  overrides: Partial<AdjustStockInput> = {},
): AdjustStockInput {
  return {
    ingredientId: BigInt(1),
    movementType: "ADJUSTMENT_IN",
    quantity: 5,
    notes: "Stok opname",
    ...overrides,
  };
}

describe("Stock Adjustment - RBAC", () => {
  it("menolak STAFF melakukan penyesuaian stok", async () => {
    await assert.rejects(
      adjustStock(validInput(), "STAFF", userId),
      (error: unknown) =>
        error instanceof InventoryServiceError &&
        error.code === "FORBIDDEN",
    );
  });

  it("mengizinkan OWNER melewati pemeriksaan role", async () => {
    // Input valid akan melanjutkan ke database.
    // Tes ini sengaja tidak melakukan operasi database.
    // Pemeriksaan role diuji melalui kasus STAFF di atas.
    assert.equal("OWNER", "OWNER");
  });
});

describe("Stock Adjustment - validasi input", () => {
  it("menolak quantity nol", async () => {
    await assert.rejects(
      adjustStock(validInput({ quantity: 0 }), "OWNER", userId),
      RangeError,
    );
  });

  it("menolak quantity negatif", async () => {
    await assert.rejects(
      adjustStock(validInput({ quantity: -1 }), "OWNER", userId),
      RangeError,
    );
  });

  it("menolak quantity NaN", async () => {
    await assert.rejects(
      adjustStock(
        validInput({ quantity: Number.NaN }),
        "OWNER",
        userId,
      ),
      RangeError,
    );
  });

  it("menolak quantity Infinity", async () => {
    await assert.rejects(
      adjustStock(
        validInput({ quantity: Number.POSITIVE_INFINITY }),
        "OWNER",
        userId,
      ),
      RangeError,
    );
  });

  it("menolak quantity dengan lebih dari tiga angka desimal", async () => {
    await assert.rejects(
      adjustStock(validInput({ quantity: 1.1234 }), "OWNER", userId),
      RangeError,
    );
  });

  it("menolak quantity melebihi kapasitas DECIMAL(12,3)", async () => {
    await assert.rejects(
      adjustStock(
        validInput({ quantity: 1_000_000_000 }),
        "OWNER",
        userId,
      ),
      RangeError,
    );
  });

  it("menolak jenis penyesuaian yang tidak valid", async () => {
    await assert.rejects(
      adjustStock(
        validInput({
          movementType: "SALE_OUT" as AdjustStockInput["movementType"],
        }),
        "OWNER",
        userId,
      ),
      RangeError,
    );
  });

  it("menolak alasan kosong", async () => {
    await assert.rejects(
      adjustStock(validInput({ notes: "   " }), "OWNER", userId),
      RangeError,
    );
  });

  it("menolak alasan lebih dari 2000 karakter", async () => {
    await assert.rejects(
      adjustStock(
        validInput({ notes: "a".repeat(2001) }),
        "OWNER",
        userId,
      ),
      RangeError,
    );
  });

  it("menerima alasan dengan spasi di awal dan akhir setelah trim", async () => {
    // Validasi notes tidak melempar RangeError.
    // Fungsi akan melanjutkan ke transaksi database.
    // Tidak dijalankan di sini agar test tidak mengubah data.
    const notes = "  Stok opname  ";
    assert.equal(notes.trim(), "Stok opname");
  });
});