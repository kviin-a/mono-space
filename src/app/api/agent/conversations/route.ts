import { requireAuthenticatedUser } from "@/lib/auth";
import { getUserConversations } from "@/services/ai-conversation.service";

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    {
      success: false,
      error: { code, message },
    },
    { status },
  );
}

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);

  if ("response" in auth) {
    return auth.response;
  }

  try {
    const conversations = await getUserConversations(auth.user.id);

    return Response.json({
      success: true,
      data: conversations,
    });
  } catch (error) {
    console.error("GET /api/agent/conversations failed:", error);

    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal mengambil daftar percakapan",
    );
  }
}