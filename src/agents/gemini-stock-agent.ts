import { google } from "@ai-sdk/google";
import { generateText, isStepCount } from "ai";
import {
  createMonoSpaceAgentTools,
  MONO_SPACE_AGENT_INSTRUCTIONS,
} from "@/agents/mono-space.agent";
import type { MonoSpaceAgentState } from "@/agents/mono-space.agent";

export function getGeminiStockModelId() {
  return process.env.GEMINI_MODEL?.trim() || "gemini-helium";
}

export function finalizeGeminiStockAnalysis(
  resultText: string,
  state: MonoSpaceAgentState,
  modelId: string,
  generationError?: unknown,
) {
  if (generationError) {
    if (state.created) {
      return {
        ...state.created,
        plan: state.plans,
        aiSummary:
          "Rekomendasi pembelian berhasil dibuat dan menunggu persetujuan owner. Ringkasan teks dari AI tidak tersedia karena proses pembuatan jawaban terakhir gagal, tetapi data rekomendasi telah disimpan ke database.",
        model: modelId,
      };
    }

    if (state.creationError) {
      throw state.creationError;
    }

    throw generationError;
  }

  if (!state.snapshotRead || !state.preview) {
    throw new Error("Gemini did not complete the required stock analysis");
  }

  const hasRecommendations = state.preview.recommendations.length > 0;

  if (hasRecommendations && !state.created) {
    if (state.creationError) {
      throw state.creationError;
    }
    throw new Error(
      "Gemini did not create the required stock recommendations",
    );
  }

  let aiSummary = resultText.trim();

  if (!aiSummary && state.created) {
    aiSummary =
      "Rekomendasi pembelian berhasil dibuat dan menunggu persetujuan owner. Ringkasan teks dari AI tidak tersedia, tetapi data rekomendasi telah disimpan ke database.";
  } else if (!aiSummary) {
    throw new Error("Gemini did not complete the required stock analysis");
  }

  return {
    ...(state.created ?? {}),
    plan: state.plans,
    aiSummary,
    model: modelId,
  };
}

export async function analyzeStockWithGemini(
  userId: bigint,
  locale: "en" | "id" = "id",
  runId: bigint | null = null,
  dependencies?: {
    createTools?: typeof createMonoSpaceAgentTools;
    generateText?: typeof generateText;
  },
) {
  const modelId = getGeminiStockModelId();
  const createTools =
    dependencies?.createTools ?? createMonoSpaceAgentTools;
  const generate = dependencies?.generateText ?? generateText;
  const { tools, state } = createTools({
    userId,
    role: "OWNER",
    allowRecommendationCreation: true,
    runId,
  });

  const languageInstruction =
    locale === "en"
      ? "Answer in clear, concise English."
      : "Jawab ringkas dalam Bahasa Indonesia.";

  try {
    const result = await generate({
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

    return finalizeGeminiStockAnalysis(result.text, state, modelId);
  } catch (error) {
    return finalizeGeminiStockAnalysis("", state, modelId, error);
  }
}
