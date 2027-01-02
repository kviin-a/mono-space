
import { requireAuthenticatedUser } from "@/lib/auth";
import {
  consumeApiRateLimit,
  rateLimitResponse,
} from "@/lib/api-rate-limit";
import {
  analyzeStockWithGemini,
  getGeminiStockModelId,
} from "@/agents/gemini-stock-agent";
import { StockRecommendationConflictError } from "@/agents/stock-monitor.agent";
import {
  getGeminiErrorResponse,
  getSafeGeminiErrorMessage,
} from "@/lib/gemini-error";
import {
  createAgentRun,
  failOpenAgentPersistence,
} from "@/services/agent-run.service";
import { createRunFinishGuard } from "@/app/api/agent/chat/lifecycle";
import {
  completeAnalyzeRun,
  failAnalyzeRun,
} from "./lifecycle";

function errorResponse(
  status: number,
  code: string,
  message: string,
  headers?: HeadersInit,
) {
  return Response.json(
    { success: false, error: { code, message } },
    { status, headers },
  );
}

export async function POST(request: Request) {
  // 1. Periksa autentikasi pengguna
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return auth.response;

  // 2. Khusus OWNER
  if (auth.user.role !== "OWNER") {
    return errorResponse(
      403,
      "FORBIDDEN",
      "Akses ditolak. Fitur analisis AI hanya dapat digunakan oleh OWNER.",
    );
  }

  let limit: Awaited<ReturnType<typeof consumeApiRateLimit>>;
  try {
    limit = await consumeApiRateLimit(
      "agent-analyze",
      auth.user.id.toString(),
      3,
      60,
    );
  } catch (error) {
    console.error("POST /api/agent/analyze rate limit failed:", error);
    return errorResponse(
      503,
      "RATE_LIMIT_UNAVAILABLE",
      "Pembatasan permintaan AI tidak tersedia",
    );
  }

  if (!limit.allowed) {
    return rateLimitResponse(
      limit.retryAfter,
      "ANALYZE_RATE_LIMITED",
      "Terlalu banyak permintaan analisis. Coba lagi sebentar.",
    );
  }

  const modelId = getGeminiStockModelId();
  const run = await failOpenAgentPersistence(
    () =>
      createAgentRun({
        userId: auth.user.id,
        executionType: "ANALYZE",
        requestText: "Analisis stok",
        modelId,
      }),
    "Agent Run create persistence failed",
  );
  const finishRun = createRunFinishGuard(run?.id ?? null);

  // 3. Periksa konfigurasi Gemini
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    await failAnalyzeRun({
      errorCode: "AI_NOT_CONFIGURED",
      errorMessage: "Konfigurasi Gemini belum tersedia di server",
      finishRun,
    });

    return errorResponse(
      503,
      "AI_NOT_CONFIGURED",
      "Konfigurasi Gemini belum tersedia di server",
    );
  }

  try {
    const locale = request.headers
      .get("accept-language")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase()
      .startsWith("en")
      ? "en"
      : "id";

    const data = await analyzeStockWithGemini(
      auth.user.id,
      locale,
      run?.id ?? null,
    );

    await completeAnalyzeRun({
      data,
      finishRun,
    });

    return Response.json({
      success: true,
      data,
      message: data.message ?? data.aiSummary,
    });
  } catch (error) {
    if (error instanceof StockRecommendationConflictError) {
      await failAnalyzeRun({
        errorCode: "STOCK_CONFLICT",
        errorMessage:
          "Analisis stok gagal karena data stok berubah bersamaan.",
        finishRun,
      });

      return errorResponse(
        409,
        "STOCK_CONFLICT",
        error.message,
      );
    }

    const failure = getGeminiErrorResponse(error);

    console.error("POST /api/agent/analyze failed:", {
      errorName: error instanceof Error ? error.name : typeof error,
      detail: getSafeGeminiErrorMessage(error),
      code: failure.code,
      status: failure.status,
    });

    await failAnalyzeRun({
      errorCode: failure.code,
      errorMessage: failure.message,
      finishRun,
    });

    return errorResponse(
      failure.status,
      failure.code,
      failure.message,
      failure.retryAfter
        ? { "Retry-After": failure.retryAfter }
        : undefined,
    );
  }
}
