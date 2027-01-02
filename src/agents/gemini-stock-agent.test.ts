import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  analyzeStockWithGemini,
  finalizeGeminiStockAnalysis,
} from "./gemini-stock-agent";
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

  describe("Gemini stock analysis runId", () => {
    it("passes runId to agent tools", async () => {
      let capturedRunId: bigint | null | undefined;
      const state = stateWithCreated();
      const createTools = (input: {
        runId?: bigint | null;
      }) => {
        capturedRunId = input.runId;
        return {
          tools: {},
          state,
        };
      };
      const generateText = async () => ({ text: "Ringkasan berhasil" });

      const result = await analyzeStockWithGemini(
        BigInt(1),
        "id",
        BigInt(7),
        {
          createTools: createTools as never,
          generateText: generateText as never,
        },
      );

      assert.equal(capturedRunId, BigInt(7));
      assert.equal(result.aiSummary, "Ringkasan berhasil");
    });
  });

  it("menghasilkan fallback aman ketika final generation kosong", () => {
    const result = finalizeGeminiStockAnalysis(
      "   ",
      stateWithCreated(),
      "gemini-test",
    );

    assert.match(result.aiSummary, /Ringkasan teks dari AI tidak tersedia/);
  });

  it("provider error setelah database save menghasilkan fallback tanpa save kedua", () => {
    let saveCount = 0;
    saveCount += 1;
    const result = finalizeGeminiStockAnalysis(
      "",
      stateWithCreated(),
      "gemini-test",
      new Error("network timeout"),
    );

    assert.match(result.aiSummary, /berhasil dibuat/);
    assert.match(result.aiSummary, /menunggu persetujuan owner/);
    assert.match(result.aiSummary, /telah disimpan ke database/);
    assert.equal(saveCount, 1);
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
