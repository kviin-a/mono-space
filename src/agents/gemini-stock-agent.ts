import { google } from "@ai-sdk/google";
import { generateText, isStepCount, tool } from "ai";
import { z } from "zod";
import {
  analyzeStockAndCreateRecommendations,
  getStockSnapshot,
} from "@/agents/stock-monitor.agent";

export async function analyzeStockWithGemini(
  userId: bigint,
  locale: "en" | "id" = "id",
) {
  const modelId = process.env.GEMINI_MODEL?.trim() || "gemini-helium";
  let snapshotToolExecuted = false;
  const languageInstruction =
    locale === "en"
      ? "Answer in clear, concise English."
      : "Jawab ringkas dalam Bahasa Indonesia.";

  const result = await generateText({
    model: google(modelId),
    instructions:
      "Kamu adalah asisten pemantau stok MONO_SPACE. Gunakan tool get_stock_snapshot " +
      "tepat satu kali. Jelaskan bahan yang berada di bawah stok minimum berdasarkan " +
      "data tool saja. Jangan mengarang jumlah pembelian, harga, atau supplier. " +
      "Jangan menyetujui atau menerima pembelian. " +
      languageInstruction,
    prompt:
      "Periksa kondisi stok saat ini dan jelaskan temuan penting untuk owner.",
    tools: {
      get_stock_snapshot: tool({
        description:
          "Membaca snapshot bahan aktif yang stoknya di bawah minimum dan menandai " +
          "bahan yang sudah ada di pembelian terbuka. Tool ini hanya membaca data.",
        inputSchema: z.object({}),
        execute: async () => {
          snapshotToolExecuted = true;
          return getStockSnapshot();
        },
      }),
    },
    prepareStep: ({ stepNumber }) => ({
      toolChoice:
        stepNumber === 0
          ? { type: "tool", toolName: "get_stock_snapshot" }
          : "none",
    }),
    stopWhen: isStepCount(2),
    maxOutputTokens: 512,
    temperature: 0.2,
  });

  if (!snapshotToolExecuted || !result.text.trim()) {
    throw new Error("Gemini did not complete the required stock analysis");
  }

  const recommendations =
    await analyzeStockAndCreateRecommendations(userId);

  return {
    ...recommendations,
    aiSummary: result.text.trim(),
    model: modelId,
  };
}
