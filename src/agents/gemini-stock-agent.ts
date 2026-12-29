import { google } from "@ai-sdk/google";
import { generateText, isStepCount } from "ai";
import {
  createMonoSpaceAgentTools,
  MONO_SPACE_AGENT_INSTRUCTIONS,
} from "@/agents/mono-space.agent";

export async function analyzeStockWithGemini(
  userId: bigint,
  locale: "en" | "id" = "id",
) {
  const modelId = process.env.GEMINI_MODEL?.trim() || "gemini-helium";
  const { tools, state } = createMonoSpaceAgentTools({
    userId,
    role: "OWNER",
    allowRecommendationCreation: true,
  });

  const languageInstruction =
    locale === "en"
      ? "Answer in clear, concise English."
      : "Jawab ringkas dalam Bahasa Indonesia.";

  const result = await generateText({
    model: google(modelId),
    instructions:
      MONO_SPACE_AGENT_INSTRUCTIONS +
      "\nUntuk tugas analisis stok ini: (1) buat rencana 3-5 langkah; " +
      "(2) baca snapshot stok dan preview rekomendasi; " +
      "(3) jika preview memiliki rekomendasi, buat rekomendasi berstatus menunggu persetujuan; " +
      "(4) jelaskan temuan, rekomendasi, dan bahan yang dilewati berdasarkan hasil tools. " +
      "Jangan membuat rekomendasi jika preview kosong. " +
      languageInstruction,
    prompt:
      "Periksa kondisi stok saat ini dan jelaskan temuan penting untuk owner. " +
      "Buat rekomendasi pembelian hanya jika preview menunjukkan item yang dapat direkomendasikan.",
    tools,
    stopWhen: isStepCount(8),
    maxOutputTokens: 768,
    temperature: 0.2,
  });

  if (
    !state.snapshotRead ||
    !state.preview ||
    !result.text.trim()
  ) {
    throw new Error("Gemini did not complete the required stock analysis");
  }

  return {
    ...(state.created ?? {}),
    plan: state.plans,
    aiSummary: result.text.trim(),
    model: modelId,
  };
}
