import assert from "node:assert/strict";
import { describe, it, after } from "node:test";
import { Prisma } from "@prisma/client";
import { createPurchase } from "./purchase.service";
import { prisma } from "../lib/prisma";

after(async () => {
  await prisma.$disconnect();
});

const supplierId = BigInt(1);
const ingredientId = BigInt(1);
const role = "OWNER" as const;
const userId = BigInt(1);

function inputWith(items: { ingredientId: bigint; quantity: number; unitPrice: number }[]) {
  return {
    supplierId,
    invoiceNumber: null,
    notes: null,
    items,
  };
}

describe("Purchase service validasi input", () => {
  it("menolak quantity negatif", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: -1, unitPrice: 10 }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak quantity nol", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 0, unitPrice: 10 }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak quantity NaN", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: NaN as unknown as number, unitPrice: 10 }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak quantity Infinity", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: Infinity as unknown as number, unitPrice: 10 }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak quantity melebihi batas DECIMAL(12,3)", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 1_000_000_000, unitPrice: 1 }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak quantity dengan presisi lebih dari 3 desimal", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 0.0001, unitPrice: 10 }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak harga negatif", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 1, unitPrice: -5 }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak harga NaN", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 1, unitPrice: NaN as unknown as number }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak harga Infinity", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 1, unitPrice: Infinity as unknown as number }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak harga melebihi batas DECIMAL(14,2)", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 1, unitPrice: 1_000_000_000_000 }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak harga dengan presisi lebih dari 2 desimal", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 1, unitPrice: 10.005 }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak line total dengan presisi lebih dari 2 desimal", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 1.001, unitPrice: 10.25 }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menolak subtotal overflow melebihi DECIMAL(14,2)", async () => {
    const bigPrice = new Prisma.Decimal("999999999999.99");
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 2, unitPrice: Number(bigPrice) }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menerima quantity dan harga yang valid (gagal di DB karena supplier tidak ada)", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 1.5, unitPrice: 10 }]), role, userId),
      (error: unknown) =>
        error instanceof Error &&
        (error.message.includes("tidak ditemukan") ||
          error.message.includes("Supplier")),
    );
  });

  it("menolak line total batas maksimum quantity karena presisi melebihi 2 desimal", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 999_999_999.999, unitPrice: 1 }]), role, userId),
      (error: unknown) => error instanceof RangeError,
    );
  });

  it("menerima batas maksimum harga DECIMAL(14,2)", async () => {
    await assert.rejects(
      createPurchase(inputWith([{ ingredientId, quantity: 1, unitPrice: 999_999_999_999.99 }]), role, userId),
      (error: unknown) =>
        error instanceof Error &&
        (error.message.includes("tidak ditemukan") ||
          error.message.includes("Supplier")),
    );
  });
});
