import { requireAuthenticatedUser } from "@/lib/auth";
import { analyzeStockWithGemini } from "@/agents/gemini-stock-agent";
import {
  getGeminiErrorResponse,
  getSafeGeminiErrorMessage,
} from "@/lib/gemini-error";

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
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return auth.response;

  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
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
    const data = await analyzeStockWithGemini(auth.user.id, locale);

    return Response.json({
      success: true,
      data,
      message: data.message,
    });
  } catch (error) {
    const failure = getGeminiErrorResponse(error);
    console.error("POST /api/agent/analyze failed:", {
      errorName: error instanceof Error ? error.name : typeof error,
      detail: getSafeGeminiErrorMessage(error),
      code: failure.code,
      status: failure.status,
    });

    return errorResponse(
      failure.status,
      failure.code,
      failure.message,
      failure.retryAfter ? { "Retry-After": failure.retryAfter } : undefined,
    );
  }
}
