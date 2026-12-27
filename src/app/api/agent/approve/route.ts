import { requireAuthenticatedUser } from "@/lib/auth";
import {
  PurchaseServiceError,
  reviewAgentPurchase,
} from "@/services/purchase.service";
import { parseAgentPurchaseDecision } from "./validation";
import { readBoundedJson } from "@/lib/request-json";

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
  );
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return auth.response;

  if (auth.user.role !== "OWNER") {
    return errorResponse(
      403,
      "FORBIDDEN",
      "Hanya owner yang dapat meninjau rekomendasi",
    );
  }

  const bodyResult = await readBoundedJson(request, 16_384);
  if (bodyResult.type === "too_large") {
    return errorResponse(413, "REQUEST_TOO_LARGE", "Body terlalu besar");
  }
  if (bodyResult.type === "invalid_json") {
    return errorResponse(400, "INVALID_JSON", "Body harus berupa JSON valid");
  }
  const body = bodyResult.value;

  const parsed = parseAgentPurchaseDecision(body);
  if ("error" in parsed) {
    return errorResponse(400, "VALIDATION_ERROR", parsed.error);
  }

  try {
    const { purchaseId, ...decision } = parsed.value;
    const data = await reviewAgentPurchase(
      purchaseId,
      auth.user.id,
      decision,
      auth.user.role,
    );

    return Response.json({
      success: true,
      data,
      message:
        decision.action === "EDIT"
          ? "Jumlah rekomendasi diperbarui; masih menunggu persetujuan"
          : decision.action === "APPROVE"
            ? "Rekomendasi disetujui dan menjadi DRAFT; stok belum berubah"
            : "Rekomendasi ditolak",
    });
  } catch (error) {
    if (error instanceof PurchaseServiceError) {
      const status =
        error.code === "RECOMMENDATION_NOT_FOUND" ? 404 : 409;
      return errorResponse(status, error.code, error.message);
    }

    if (error instanceof RangeError) {
      return errorResponse(400, "TOTAL_TOO_LARGE", error.message);
    }

    console.error("POST /api/agent/approve failed:", error);
    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal memproses persetujuan rekomendasi",
    );
  }
}
