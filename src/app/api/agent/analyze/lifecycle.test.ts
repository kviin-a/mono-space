import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  completeAnalyzeRun,
  failAnalyzeRun,
} from "./lifecycle";

describe("Stock analysis Agent Run lifecycle", () => {
  it("finishes SUCCESS with empty recommendations as not created", async () => {
    const calls: Array<{
      status: string;
      summary?: string | null;
      createdRecommendation?: boolean;
    }> = [];

    await completeAnalyzeRun({
      data: {
        aiSummary: "Analisis selesai",
        recommendations: [],
      },
      finishRun: async (input) => {
        calls.push(input);
      },
    });

    assert.deepEqual(calls, [{
      status: "SUCCESS",
      summary: "Analisis selesai",
      createdRecommendation: false,
    }]);
  });

  it("finishes SUCCESS with recommendation item as created", async () => {
    const calls: Array<{
      status: string;
      summary?: string | null;
      createdRecommendation?: boolean;
    }> = [];

    await completeAnalyzeRun({
      data: {
        aiSummary: "Analisis selesai",
        recommendations: [{ purchaseId: "1" }],
      },
      finishRun: async (input) => {
        calls.push(input);
      },
    });

    assert.deepEqual(calls, [{
      status: "SUCCESS",
      summary: "Analisis selesai",
      createdRecommendation: true,
    }]);
  });

  it("finishes SUCCESS with undefined recommendations as not created", async () => {
    const calls: Array<{
      status: string;
      summary?: string | null;
      createdRecommendation?: boolean;
    }> = [];

    await completeAnalyzeRun({
      data: {
        aiSummary: "Analisis selesai",
      },
      finishRun: async (input) => {
        calls.push(input);
      },
    });

    assert.deepEqual(calls, [{
      status: "SUCCESS",
      summary: "Analisis selesai",
      createdRecommendation: false,
    }]);
  });

  it("finishes FAILED with safe error code and message", async () => {
    const calls: Array<{
      status: string;
      errorCode?: string | null;
      errorMessage?: string | null;
    }> = [];

    await failAnalyzeRun({
      errorCode: "AI_PROVIDER_ERROR",
      errorMessage: "Provider Gemini gagal",
      finishRun: async (input) => {
        calls.push(input);
      },
    });

    assert.deepEqual(calls, [{
      status: "FAILED",
      errorCode: "AI_PROVIDER_ERROR",
      errorMessage: "Provider Gemini gagal",
    }]);
  });
});
