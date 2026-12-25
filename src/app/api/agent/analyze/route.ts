import { requireAuthenticatedUser } from "@/lib/auth";
import { analyzeStockWithGemini } from "@/agents/gemini-stock-agent";

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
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
    const data = await analyzeStockWithGemini(auth.user.id);

    return Response.json({
      success: true,
      data,
      message: data.message,
    });
  } catch (error) {
    console.error("POST /api/agent/analyze failed:", error);

    return errorResponse(
      502,
      "AI_PROVIDER_ERROR",
      "Gemini gagal menyelesaikan analisis stok",
    );
  }
}
