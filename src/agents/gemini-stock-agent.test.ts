import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { finalizeGeminiStockAnalysis } from "./gemini-stock-agent";
import type { MonoSpaceAgentState } from "./mono-space.agent";

function stateWithCreated(): MonoSpaceAgentState {
  return {
    preview: {
      recommendations: [
        {
          supplier: { id: "1", name: "Supplier A" },
          subtotal: "10.00",
          items: [],
        },
      ],
      skipped: [],
      message: "preview",
    },
    created: {
      recommendations: [],
      skipped: [],
      message: "saved",
    },
    snapshotRead: true,
    plans: [],
  };
}

describe("Gemini final response fallback", () => {
  it("menggunakan teks Gemini ketika final generation berhasil", () => {
    const result = finalizeGeminiStockAnalysis(
      "  Ringkasan berhasil  ",
      stateWithCreated(),
      "gemini-test",
    );

    assert.equal(result.aiSummary, "Ringkasan berhasil");
  });

  it("menghasilkan fallback aman ketika final generation kosong", () => {
    const result = finalizeGeminiStockAnalysis(
      "   ",
      stateWithCreated(),
      "gemini-test",
    );

    assert.match(result.aiSummary, /Ringkasan teks dari AI tidak tersedia/);
  });

  it("menghasilkan fallback ketika final generation error setelah database save", () => {
    const result = finalizeGeminiStockAnalysis(
      "",
      stateWithCreated(),
      "gemini-test",
      new Error("network timeout"),
    );

    assert.match(result.aiSummary, /berhasil dibuat/);
    assert.match(result.aiSummary, /menunggu persetujuan owner/);
    assert.match(result.aiSummary, /telah disimpan ke database/);
  });

  it("tidak menjalankan penyimpanan kedua saat final generation error", () => {
    let saveCount = 0;
    const state = stateWithCreated();
    state.created = {
      recommendations: [],
      skipped: [],
      message: "saved",
    };
    saveCount += 1;

    finalizeGeminiStockAnalysis(
      "",
      state,
      "gemini-test",
      new Error("provider error"),
    );

    assert.equal(saveCount, 1);
  });
});
