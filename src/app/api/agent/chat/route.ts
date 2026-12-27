
import { google } from "@ai-sdk/google";
import {
  createTextStreamResponse,
  isStepCount,
  streamText,
  toTextStream,
} from "ai";

import { getStockSnapshot } from "@/agents/stock-monitor.agent";
import {
  classifyTerminalRequest,
  formatStockSnapshot,
} from "@/agents/terminal-request";
import {
  createMonoSpaceAgentTools,
  MONO_SPACE_AGENT_INSTRUCTIONS,
} from "@/agents/mono-space.agent";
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
import { parseChatMessages } from "./validation";

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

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

export async function POST(request: Request) {
  // 1. Autentikasi pengguna
  const auth = await requireAuthenticatedUser(request);

  if ("response" in auth) {
    return auth.response;
  }

  // 2. Membaca body dengan batas ukuran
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

  const body = bodyResult.value;

  // 3. Validasi struktur body
  if (
    !isRecord(body) ||
    Object.keys(body).some((key) => key !== "messages")
  ) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "Body hanya boleh berisi messages",
    );
  }

  // 4. Validasi percakapan
  const parsed = parseChatMessages(body.messages);

  if ("error" in parsed) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error,
    );
  }

  // 5. Rate limiting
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

  // 6. Jalur cepat untuk pertanyaan kondisi stok
  // Tidak memanggil Gemini karena data stok dapat diambil langsung.
  const lastUserMessage = [...parsed.value]
    .reverse()
    .find((message) => message.role === "user");

  if (
    lastUserMessage &&
    classifyTerminalRequest(lastUserMessage.content) ===
      "stock-snapshot"
  ) {
    try {
      const snapshot = await getStockSnapshot();

      return new Response(
        formatStockSnapshot(snapshot),
        {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
          },
        },
      );
    } catch (error) {
      console.error(
        "POST /api/agent/chat stock snapshot failed:",
        error,
      );

      return errorResponse(
        500,
        "STOCK_SNAPSHOT_FAILED",
        "Gagal mengambil data stok dari database.",
      );
    }
  }

  // 7. Validasi konfigurasi Gemini
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    return errorResponse(
      503,
      "AI_NOT_CONFIGURED",
      "Konfigurasi Gemini belum tersedia di server",
    );
  }

  // 8. Inisialisasi model
  const modelId =
    process.env.GEMINI_MODEL?.trim() || "gemini-helium";

  // Hak akses tool ditentukan berdasarkan role di agent.
  // Tidak perlu mengirim canCreateRecommendations.
  const { tools } = createMonoSpaceAgentTools({
    userId: auth.user.id,
    role: auth.user.role,
  });

  try {
    // 9. Menjalankan AI Agent
    const result = streamText({
      model: google(modelId),

      instructions: MONO_SPACE_AGENT_INSTRUCTIONS,

      messages: parsed.value,

      tools,

      stopWhen: isStepCount(8),

      maxOutputTokens: 768,

      temperature: 0.4,

      abortSignal: request.signal,

      // Logging error dari provider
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
      },

      // Logging setiap langkah agent
      onStepFinish: (event) => {
        console.info("MONO SPACE AI STEP:", {
          finishReason: event.finishReason,
          toolCalls: event.toolCalls?.map(
            (tool) => tool.toolName,
          ),
          usage: event.usage,
        });
      },

      // Logging penyelesaian agent
      onFinish: (event) => {
        console.info("MONO SPACE AI FINISHED:", {
          finishReason: event.finishReason,
          steps: event.steps.length,
          textLength: event.text.length,
          usage: event.totalUsage,
        });
      },
    });

    // 10. Mengubah stream menjadi text stream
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

    // 11. Mengirim respons streaming ke frontend
    return createTextStreamResponse({
      stream: toTextStream({ stream }),

      headers: {
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    // 12. Penanganan error utama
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

    return errorResponse(
      failure.status,
      failure.code,
      failure.message,
    );
  }
}
