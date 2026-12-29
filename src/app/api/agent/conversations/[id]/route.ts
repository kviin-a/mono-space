import { requireAuthenticatedUser } from "@/lib/auth";
import { getUserConversationDetail } from "@/services/ai-conversation.service";

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    {
      success: false,
      error: { code, message },
    },
    { status },
  );
}

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  request: Request,
  context: RouteContext,
) {
  const auth = await requireAuthenticatedUser(request);

  if ("response" in auth) {
    return auth.response;
  }

  try {
    const { id } = await context.params;

    const conversation = await getUserConversationDetail(
      auth.user.id,
      id,
    );

    if (!conversation) {
      return errorResponse(
        404,
        "CONVERSATION_NOT_FOUND",
        "Percakapan tidak ditemukan",
      );
    }

    return Response.json({
      success: true,
      data: conversation,
    });
  } catch (error) {
    console.error("GET /api/agent/conversations/[id] failed:", error);

    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal mengambil detail percakapan",
    );
  }
}