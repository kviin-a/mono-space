
import { requireAuthenticatedUser } from "@/lib/auth";
import {
  PurchaseServiceError,
  receivePurchase,
} from "@/services/purchase.service";

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
  );
}

export async function POST(
  request: Request,
  context: RouteContext<"/api/purchases/[id]/receive">,
) {
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return auth.response;

  // Hanya OWNER yang boleh menerima pembelian.
  if (auth.user.role !== "OWNER") {
    return errorResponse(
      403,
      "FORBIDDEN",
      "Hanya OWNER yang dapat menerima pembelian",
    );
  }

  const { id } = await context.params;

  if (!/^[1-9]\d*$/.test(id)) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "ID pembelian harus berupa bilangan bulat positif",
    );
  }

  let purchaseId: bigint;

  try {
    purchaseId = BigInt(id);
  } catch {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "ID pembelian tidak valid",
    );
  }

  if (purchaseId > BigInt("18446744073709551615")) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "ID pembelian melebihi batas yang didukung",
    );
  }

  try {
    const data = await receivePurchase(
      purchaseId,
      auth.user.role,
      auth.user.id,
    );

    return Response.json({
      success: true,
      data,
      message: "Pembelian diterima dan stok berhasil ditambahkan",
    });
  } catch (error) {
    if (error instanceof PurchaseServiceError) {
      const status = error.code === "PURCHASE_NOT_FOUND" ? 404 : 409;
      return errorResponse(status, error.code, error.message);
    }

    console.error("POST /api/purchases/[id]/receive failed:", error);

    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal menerima pembelian",
    );
  }
}
