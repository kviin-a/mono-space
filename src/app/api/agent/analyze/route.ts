import { requireAuthenticatedUser } from "@/lib/auth";
import { analyzeStockAndCreateRecommendations } from "@/agents/stock-monitor.agent";

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
  );
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return auth.response;

  try {
    const data = await analyzeStockAndCreateRecommendations(auth.user.id);

    return Response.json({
      success: true,
      data,
      message: data.message,
    });
  } catch (error) {
    console.error("POST /api/agent/analyze failed:", error);

    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal menganalisis stok",
    );
  }
}
