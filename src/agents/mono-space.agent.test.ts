import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createMonoSpaceAgentTools } from "./mono-space.agent";

describe("Mono Space Agent RBAC dan pembatasan mode", () => {
  it("OWNER pada chat biasa hanya mendapat preview, bukan tool pembuatan rekomendasi", () => {
    const result = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
    });

    assert.ok("preview_recommendations" in result.tools);
    assert.ok(!("create_recommendations" in result.tools));
  });

  it("OWNER pada workflow analisis stok khusus mendapat tool pembuatan rekomendasi", () => {
    const result = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
      allowRecommendationCreation: true,
    });

    assert.ok("preview_recommendations" in result.tools);
    assert.ok("create_recommendations" in result.tools);
  });

  it("STAFF tidak mendapat tools rekomendasi meskipun opsi pembuatan diaktifkan", () => {
    const result = createMonoSpaceAgentTools({
      userId: BigInt(2),
      role: "STAFF",
      allowRecommendationCreation: true,
    });

    assert.ok(!("preview_recommendations" in result.tools));
    assert.ok(!("create_recommendations" in result.tools));
  });

  it("STAFF tetap mendapatkan tools operasional", () => {
    const result = createMonoSpaceAgentTools({
      userId: BigInt(2),
      role: "STAFF",
    });

    assert.ok("get_stock_snapshot" in result.tools);
    assert.ok("get_sales_by_day" in result.tools);
    assert.ok("get_ingredient_usage" in result.tools);
  });
});

describe("Mono Space Agent create_recommendations validasi snapshot", () => {
  it("menolak pembuatan rekomendasi sebelum snapshot dibaca", async () => {
    const { tools, state } = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
      allowRecommendationCreation: true,
    });

    // Simulasi preview sudah tersedia tapi snapshot belum dibaca
    state.preview = {
      recommendations: [
        {
          supplier: { id: "1", name: "Supplier A" },
          subtotal: "10.00",
          items: [
            {
              ingredientId: "1",
              sku: "ING-001",
              name: "Bahan A",
              unit: "kg",
              currentQuantity: "1.000",
              minimumStock: "3.000",
              quantity: "2.000",
              unitPrice: "5.00",
              lineTotal: "10.00",
              reason: "test",
            },
          ],
        },
      ],
      skipped: [],
      message: "test",
    };

    const createTool = tools as unknown as {
      create_recommendations: { execute: (input: object) => Promise<unknown> };
    };

    await assert.rejects(
      createTool.create_recommendations.execute({}),
      (error: unknown) =>
        error instanceof Error &&
        error.message.includes("Snapshot stok wajib dibaca"),
    );
  });

  it("menolak pembuatan rekomendasi jika preview kosong", async () => {
    const { tools, state } = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
      allowRecommendationCreation: true,
    });

    state.snapshotRead = true;
    state.preview = {
      recommendations: [],
      skipped: [],
      message: "test",
    };

    const createTool = tools as unknown as {
      create_recommendations: { execute: (input: object) => Promise<unknown> };
    };

    await assert.rejects(
      createTool.create_recommendations.execute({}),
      (error: unknown) =>
        error instanceof Error &&
        error.message.includes("Tidak ada rekomendasi yang dapat dibuat"),
    );
  });

  it("mencegah pembuatan rekomendasi berulang dalam satu sesi", async () => {
    const { tools, state } = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
      allowRecommendationCreation: true,
    });

    state.snapshotRead = true;
    state.preview = {
      recommendations: [
        {
          supplier: { id: "1", name: "Supplier A" },
          subtotal: "10.00",
          items: [
            {
              ingredientId: "1",
              sku: "ING-001",
              name: "Bahan A",
              unit: "kg",
              currentQuantity: "1.000",
              minimumStock: "3.000",
              quantity: "2.000",
              unitPrice: "5.00",
              lineTotal: "10.00",
              reason: "test",
            },
          ],
        },
      ],
      skipped: [],
      message: "test",
    };
    state.created = { recommendations: [], skipped: [], message: "sudah ada" };

    const createTool = tools as unknown as {
      create_recommendations: { execute: (input: object) => Promise<unknown> };
    };

    await assert.rejects(
      createTool.create_recommendations.execute({}),
      (error: unknown) =>
        error instanceof Error &&
        error.message.includes("Rekomendasi sudah dibuat dalam sesi AI ini"),
    );
  });
});
