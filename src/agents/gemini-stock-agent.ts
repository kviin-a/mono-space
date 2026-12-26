import { google } from "@ai-sdk/google";
import { generateText, isStepCount, tool } from "ai";
import { z } from "zod";
import {
  analyzeStockAndCreateRecommendations,
  getStockRecommendationPreview,
  getStockSnapshot,
} from "@/agents/stock-monitor.agent";

type Preview = Awaited<ReturnType<typeof getStockRecommendationPreview>>;
type Recommendations = Awaited<
  ReturnType<typeof analyzeStockAndCreateRecommendations>
>;

export async function analyzeStockWithGemini(
  userId: bigint,
  locale: "en" | "id" = "id",
) {
  const modelId = process.env.GEMINI_MODEL?.trim() || "gemini-helium";
  // Satu objek pemegang: TypeScript tidak melacak assignment di dalam closure tool.
  const state = {
    created: null as Recommendations | null,
    preview: undefined as Preview | undefined,
    snapshotRead: false,
    plans: [] as { steps: string[]; reason?: string }[],
  };
  const languageInstruction =
    locale === "en"
      ? "Answer in clear, concise English."
      : "Jawab ringkas dalam Bahasa Indonesia.";

  const result = await generateText({
    model: google(modelId),
    instructions:
      "Kamu adalah asisten pemantau stok MONO_SPACE. Kerjakan tujuan dengan rencana: " +
      "(1) panggil update_plan dengan 3 sampai 5 langkah singkat; " +
      "(2) panggil get_stock_snapshot lalu preview_recommendations; " +
      "(3) nilai ulang rencana setelah preview: jika recommendations kosong, JANGAN panggil create_recommendations, " +
      "panggil update_plan dengan reason, lalu jelaskan bahan yang dilewati dan apa yang harus owner perbaiki; " +
      "jika sebagian bahan dilewati, buat rekomendasi untuk sisanya dan sebut alasan yang dilewati; " +
      "(4) jika create_recommendations gagal karena preview berubah, panggil preview_recommendations sekali lagi lalu coba sekali lagi. " +
      "Jelaskan berdasarkan data tool saja. Jangan mengarang jumlah pembelian, harga, atau supplier. " +
      "Jangan menyetujui atau menerima pembelian. " +
      languageInstruction,
    prompt:
      "Periksa kondisi stok saat ini dan jelaskan temuan penting untuk owner.",
    tools: {
      update_plan: tool({
        description:
          "Catat atau revisi rencana kerja (2 sampai 6 langkah singkat). Panggil pertama sebelum tool lain, " +
          "dan panggil lagi dengan reason saat rencana berubah karena hasil tool.",
        inputSchema: z.object({
          steps: z.array(z.string().min(1).max(120)).min(2).max(6),
          reason: z.string().max(200).optional(),
        }),
        execute: async (input) => {
          state.plans.push(input);
          return { saved: state.plans.length };
        },
      }),
      get_stock_snapshot: tool({
        description:
          "Membaca snapshot bahan aktif yang stoknya di bawah minimum dan menandai " +
          "bahan yang sudah ada di pembelian terbuka. Tool ini hanya membaca data.",
        inputSchema: z.object({}),
        execute: async () => {
          state.snapshotRead = true;
          return getStockSnapshot();
        },
      }),
      preview_recommendations: tool({
        description:
          "Pratinjau rekomendasi pembelian yang bisa dibuat dan bahan yang dilewati beserta alasannya. " +
          "Hanya membaca, tidak membuat apa pun.",
        inputSchema: z.object({}),
        execute: async () => {
          state.preview = await getStockRecommendationPreview();
          return state.preview;
        },
      }),
      create_recommendations: tool({
        description:
          "Buat rekomendasi pembelian berstatus menunggu persetujuan owner. " +
          "Panggil hanya jika preview punya recommendations. Tidak menyetujui apa pun.",
        inputSchema: z.object({}),
        execute: async () => {
          state.created = await analyzeStockAndCreateRecommendations(
            userId,
            state.preview,
          );
          return state.created;
        },
      }),
    },
    stopWhen: isStepCount(8),
    maxOutputTokens: 768,
    temperature: 0.2,
  });

  if (
    !(state.snapshotRead || state.preview) ||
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