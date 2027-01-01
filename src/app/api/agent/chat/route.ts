
import { google } from "@ai-sdk/google";
import {
  createTextStreamResponse,
  isStepCount,
  streamText,
  toTextStream,
} from "ai";

import {
  createMonoSpaceAgentTools,
  MONO_SPACE_AGENT_INSTRUCTIONS,
} from "@/agents/mono-space.agent";
import {
  getStockSnapshot,
  getStockRecommendationPreview,
} from "@/agents/stock-monitor.agent";

import {
  classifyTerminalRequest,
  formatStockSnapshot,
  formatStockRecommendationPreview,
} from "@/agents/terminal-request";
import { requireAuthenticatedUser } from "@/lib/auth";
import {
  consumeApiRateLimit,
  rateLimitResponse,
} from "@/lib/api-rate-limit";
import {
  getGeminiErrorResponse,
  getSafeGeminiErrorMessage,
} from "@/lib/gemini-error";
import { readBoundedJson } from "@/lib/request-json";
import {
  prepareConversation,
  saveAssistantMessage,
} from "@/services/ai-conversation.service";
import {
  createAgentRun,
  failOpenAgentPersistence,
} from "@/services/agent-run.service";
import { createRunFinishGuard } from "./lifecycle";
import { parseChatRequest } from "./validation";

function errorResponse(
  status: number,
  code: string,
  message: string,
) {
  return Response.json(
    {
      success: false,
      error: {
        code,
        message,
      },
    },
    { status },
  );
}

function selectModel(task: string): string {
  const complexTasks = [
    "sales-analysis",
    "stock-analysis",
    "purchase-recommendation",
    "restock-preview",
  ];

  return complexTasks.includes(task)
    ? process.env.GEMINI_MODEL_SMART!
    : process.env.GEMINI_MODEL_FAST!;
}

export async function POST(request: Request) {
  // 1. Autentikasi dan validasi Origin.
  const auth = await requireAuthenticatedUser(request);

  if ("response" in auth) {
    return auth.response;
  }

  // 2. Membaca body dengan batas ukuran.
  const bodyResult = await readBoundedJson(request, 40_000);

  if (bodyResult.type === "too_large") {
    return errorResponse(
      413,
      "REQUEST_TOO_LARGE",
      "Pesan terlalu besar",
    );
  }

  if (bodyResult.type === "invalid_json") {
    return errorResponse(
      400,
      "INVALID_JSON",
      "Body harus berupa JSON valid",
    );
  }

  // 3. Validasi request baru.
  // Browser hanya boleh mengirim conversationId dan message.
  const parsed = parseChatRequest(bodyResult.value);

  if ("error" in parsed) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error,
    );
  }

  // 4. Rate limiting.
  let limit: Awaited<
    ReturnType<typeof consumeApiRateLimit>
  >;

  try {
    limit = await consumeApiRateLimit(
      "agent-chat",
      auth.user.id.toString(),
      10,
      60,
    );
  } catch (error) {
    console.error(
      "POST /api/agent/chat rate limit failed:",
      error,
    );

    return errorResponse(
      503,
      "RATE_LIMIT_UNAVAILABLE",
      "Pembatasan permintaan AI tidak tersedia",
    );
  }

  if (!limit.allowed) {
    return rateLimitResponse(
      limit.retryAfter,
      "CHAT_RATE_LIMITED",
      "Terlalu banyak pesan. Coba lagi sebentar.",
    );
  }

  // 5. Buat atau ambil percakapan milik user login.
  // Pesan USER disimpan dan riwayat diambil dari MySQL.
  let conversation;

  try {
    conversation = await prepareConversation(
      auth.user.id,
      parsed.value.conversationId,
      parsed.value.message,
    );
  } catch (error) {
    console.error(
      "POST /api/agent/chat conversation failed:",
      error,
    );

    return errorResponse(
      500,
      "CONVERSATION_STORAGE_FAILED",
      "Gagal menyimpan percakapan.",
    );
  }

  if (!conversation) {
    return errorResponse(
      404,
      "CONVERSATION_NOT_FOUND",
      "Percakapan tidak ditemukan.",
    );
  }

  const conversationId = conversation.conversationId;
  const lastUserMessage = parsed.value.message;
  const task = classifyTerminalRequest(lastUserMessage);

  // 6. Jalur cepat untuk pertanyaan kondisi stok.
  // Tidak membutuhkan Gemini, tetapi hasil tetap disimpan.
  if (task === "stock-snapshot") {
    const run = await failOpenAgentPersistence(
      () =>
        createAgentRun({
          userId: auth.user.id,
          conversationId: BigInt(conversationId),
          executionType: "FAST_PATH",
          requestText: lastUserMessage,
          modelId: null,
        }),
      "Agent Run create persistence failed",
    );
    const finishRun = createRunFinishGuard(run?.id ?? null);

    try {
      const snapshot = await getStockSnapshot();
      const answer = formatStockSnapshot(snapshot);

      const saved = await saveAssistantMessage(
        auth.user.id,
        conversationId,
        answer,
      );

      if (!saved) {
        console.error(
          "Stock snapshot answer could not be persisted.",
          { conversationId },
        );

        await finishRun({
          status: "FAILED",
          errorCode: "ASSISTANT_STORAGE_FAILED",
          errorMessage:
            "Jawaban berhasil dibuat tetapi gagal disimpan.",
        });

        return errorResponse(
          500,
          "ASSISTANT_STORAGE_FAILED",
          "Jawaban berhasil dibuat tetapi gagal disimpan.",
        );
      }

      await finishRun({
        status: "SUCCESS",
        summary: answer,
      });

      return new Response(answer, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Conversation-Id": conversationId,
        },
      });

    } catch (error) {
      console.error(
        "POST /api/agent/chat stock snapshot failed:",
        error,
      );

      await finishRun({
        status: "FAILED",
        errorCode: "STOCK_SNAPSHOT_FAILED",
        errorMessage:
          error instanceof Error
            ? error.message
            : "Gagal mengambil atau menyimpan data stok.",
      });

      return errorResponse(
        500,
        "STOCK_SNAPSHOT_FAILED",
        "Gagal mengambil atau menyimpan data stok.",
      );
    }
  }

  // 7. Jalur deterministik untuk preview rekomendasi restock.
  // Hanya menghitung dan menampilkan rekomendasi.
  // Tidak membuat purchase atau mengubah stok.

  if (task === "restock-preview") {
    const run = await failOpenAgentPersistence(
      () =>
        createAgentRun({
          userId: auth.user.id,
          conversationId: BigInt(conversationId),
          executionType: "FAST_PATH",
          requestText: lastUserMessage,
          modelId: null,
        }),
      "Agent Run create persistence failed",
    );
    const finishRun = createRunFinishGuard(run?.id ?? null);

    try {
      const preview = await getStockRecommendationPreview();

      const answer = formatStockRecommendationPreview(
        preview,
        auth.user.role === "OWNER" ? "OWNER" : "STAFF",
      );

      const saved = await saveAssistantMessage(
        auth.user.id,
        conversationId,
        answer,
      );

      if (!saved) {
        console.error(
          "Restock preview answer could not be persisted.",
          { conversationId },
        );

        await finishRun({
          status: "FAILED",
          errorCode: "ASSISTANT_STORAGE_FAILED",
          errorMessage:
            "Preview berhasil dibuat tetapi gagal disimpan.",
        });

        return errorResponse(
          500,
          "ASSISTANT_STORAGE_FAILED",
          "Preview berhasil dibuat tetapi gagal disimpan.",
        );
      }

      await finishRun({
        status: "SUCCESS",
        summary: answer,
      });

      return new Response(answer, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Conversation-Id": conversationId,
        },
      });
    } catch (error) {
      console.error(
        "POST /api/agent/chat restock preview failed:",
        error,
      );

      await finishRun({
        status: "FAILED",
        errorCode: "RESTOCK_PREVIEW_FAILED",
        errorMessage:
          error instanceof Error
            ? error.message
            : "Gagal membuat preview rekomendasi restock.",
      });

      return errorResponse(
        500,
        "RESTOCK_PREVIEW_FAILED",
        "Gagal membuat preview rekomendasi restock.",
      );
    }
  }

  const modelId = selectModel(task);
  const run = await failOpenAgentPersistence(
    () =>
      createAgentRun({
        userId: auth.user.id,
        conversationId: BigInt(conversationId),
        executionType: "CHAT",
        requestText: lastUserMessage,
        modelId,
      }),
    "Agent Run create persistence failed",
  );
  const finishRun = createRunFinishGuard(run?.id ?? null);

  // 7. Validasi konfigurasi Gemini.
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    await finishRun({
      status: "FAILED",
      errorCode: "AI_NOT_CONFIGURED",
      errorMessage: "Konfigurasi Gemini belum tersedia di server",
    });

    return errorResponse(
      503,
      "AI_NOT_CONFIGURED",
      "Konfigurasi Gemini belum tersedia di server",
    );
  }

  // Hak akses tool ditentukan berdasarkan role server.
  const { tools } = createMonoSpaceAgentTools({
    userId: auth.user.id,
    role: auth.user.role,
    allowRecommendationCreation:
      auth.user.role === "OWNER",
  });

  try {
    // 9. Menjalankan AI Agent.
    const result = streamText({
      model: google(modelId),
      instructions: MONO_SPACE_AGENT_INSTRUCTIONS,

      // Riwayat berasal dari database, bukan browser.
      messages: conversation.messages,

      tools,

      stopWhen: isStepCount(8),

      maxOutputTokens: 768,

      temperature: 0.4,

      abortSignal: request.signal,

      // Logging error provider.
      onError: ({ error }) => {
        const failure = getGeminiErrorResponse(error);

        console.error(
          "POST /api/agent/chat stream failed:",
          {
            errorName:
              error instanceof Error
                ? error.name
                : typeof error,
            detail: getSafeGeminiErrorMessage(error),
            code: failure.code,
            status: failure.status,
          },
        );

        void finishRun({
          status: "FAILED",
          errorCode: failure.code,
          errorMessage: failure.message,
        });
      },

      // Logging setiap langkah agent.
      onStepFinish: (event) => {
        console.info("MONO SPACE AI STEP:", {
          finishReason: event.finishReason,
          toolCalls: event.toolCalls?.map(
            (tool) => tool.toolName,
          ),
          usage: event.usage,
        });
      },

      // Simpan jawaban assistant dari server.
      // Callback ini dijalankan ketika proses streaming selesai.
      onFinish: async (event) => {
        console.info("MONO SPACE AI FINISHED:", {
          finishReason: event.finishReason,
          steps: event.steps.length,
          textLength: event.text.length,
          usage: event.totalUsage,
        });

        // Jangan simpan jawaban dari proses yang gagal.
        if (
          event.finishReason === "error" ||
          !event.text.trim()
        ) {
          await finishRun({
            status: "FAILED",
            errorCode:
              event.finishReason === "error"
                ? "AI_STREAM_ERROR"
                : "EMPTY_RESPONSE",
            errorMessage:
              event.finishReason === "error"
                ? "Gemini gagal menyelesaikan stream"
                : "Gemini mengembalikan jawaban kosong",
          });
          return;
        }

        try {
          const saved = await saveAssistantMessage(
            auth.user.id,
            conversationId,
            event.text,
          );

          if (!saved) {
            console.error(
              "MONO SPACE AI: assistant message not saved.",
              { conversationId },
            );
          }
        } catch (error) {
          console.error(
            "MONO SPACE AI: assistant persistence failed.",
            {
              conversationId,
              error,
            },
          );
        }

        await finishRun({
          status: "SUCCESS",
          summary: event.text,
        });
      },

      onAbort: async () => {
        await finishRun({
          status: "CANCELLED",
          errorCode: "REQUEST_ABORTED",
          errorMessage: "Permintaan chat dibatalkan",
        });
      },
    });

    // 10. Mengubah stream menjadi text stream.
    const stream = result.stream.pipeThrough(
      new TransformStream({
        transform(part, controller) {
          if (part.type === "error") {
            const failure = getGeminiErrorResponse(
              part.error,
            );

            controller.enqueue({
              type: "text-delta",
              id: "provider-error",
              text: `\n\n${failure.message}`,
            });

            return;
          }

          controller.enqueue(part);
        },
      }),
    );

    // 11. Mengirim respons streaming ke frontend.
    return createTextStreamResponse({
      stream: toTextStream({ stream }),

      headers: {
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
        "X-Conversation-Id": conversationId,
      },
    });
  } catch (error) {
    // 12. Penanganan error utama.
    const failure = getGeminiErrorResponse(error);

    console.error(
      "POST /api/agent/chat failed:",
      {
        errorName:
          error instanceof Error
            ? error.name
            : typeof error,
        detail: getSafeGeminiErrorMessage(error),
        code: failure.code,
        status: failure.status,
      },
    );

    await finishRun({
      status:
        request.signal.aborted ||
        (error instanceof Error && error.name === "AbortError")
          ? "CANCELLED"
          : "FAILED",
      errorCode:
        request.signal.aborted ||
        (error instanceof Error && error.name === "AbortError")
          ? "REQUEST_ABORTED"
          : failure.code,
      errorMessage:
        request.signal.aborted ||
        (error instanceof Error && error.name === "AbortError")
          ? "Permintaan chat dibatalkan"
          : failure.message,
    });

    return errorResponse(
      failure.status,
      failure.code,
      failure.message,
    );
  }
}
