
import { requireAuthenticatedUser } from "@/lib/auth";
import { readBoundedJson } from "@/lib/request-json";
import {
  adjustStock,
  InventoryServiceError,
  listStockMovements,
  type AdjustStockInput,
} from "@/services/inventory.service";

type ParseResult<T> = { value: T } | { error: string };

const maxUnsignedBigInt = BigInt("18446744073709551615");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseId(value: unknown): ParseResult<bigint> {
  if (
    typeof value !== "string" &&
    (typeof value !== "number" || !Number.isSafeInteger(value))
  ) {
    return { error: "ingredientId harus berupa ID bilangan bulat positif" };
  }

  const text = String(value);

  if (!/^[1-9]\d*$/.test(text)) {
    return { error: "ingredientId harus berupa ID bilangan bulat positif" };
  }

  const id = BigInt(text);

  if (id > maxUnsignedBigInt) {
    return { error: "ingredientId melebihi batas ID yang didukung" };
  }

  return { value: id };
}

function parseAdjustment(value: unknown): ParseResult<AdjustStockInput> {
  if (!isRecord(value)) {
    return { error: "Body harus berupa object JSON" };
  }

  const allowedKeys = new Set([
    "ingredientId",
    "movementType",
    "quantity",
    "notes",
  ]);

  const unknownKey = Object.keys(value).find(
    (key) => !allowedKeys.has(key),
  );

  if (unknownKey) {
    return { error: `Field tidak dikenal: ${unknownKey}` };
  }

  const ingredientId = parseId(value.ingredientId);
  if ("error" in ingredientId) return ingredientId;

  if (
    value.movementType !== "ADJUSTMENT_IN" &&
    value.movementType !== "ADJUSTMENT_OUT"
  ) {
    return {
      error: "movementType harus ADJUSTMENT_IN atau ADJUSTMENT_OUT",
    };
  }

  if (
    typeof value.quantity !== "number" ||
    !Number.isFinite(value.quantity) ||
    value.quantity <= 0 ||
    value.quantity > 999_999_999.999 ||
    Number(value.quantity.toFixed(3)) !== value.quantity
  ) {
    return {
      error: "quantity harus berupa angka positif dengan maksimal 3 angka desimal",
    };
  }

  if (typeof value.notes !== "string") {
    return { error: "notes wajib berupa teks" };
  }

  const notes = value.notes.trim();

  if (!notes) {
    return { error: "Alasan penyesuaian stok wajib diisi" };
  }

  if (notes.length > 2000) {
    return { error: "Alasan penyesuaian maksimal 2000 karakter" };
  }

  return {
    value: {
      ingredientId: ingredientId.value,
      movementType: value.movementType,
      quantity: value.quantity,
      notes,
    },
  };
}

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
  );
}

function serviceErrorResponse(error: InventoryServiceError) {
  const status =
    error.code === "INGREDIENT_NOT_FOUND" ||
    error.code === "INVENTORY_NOT_FOUND"
      ? 404
      : error.code === "FORBIDDEN"
        ? 403
        : 409;

  return errorResponse(status, error.code, error.message);
}

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser();

  if ("response" in auth) return auth.response;

  const ingredientId = parseId(
    new URL(request.url).searchParams.get("ingredientId"),
  );

  if ("error" in ingredientId) {
    return errorResponse(400, "VALIDATION_ERROR", ingredientId.error);
  }

  try {
    const data = await listStockMovements(ingredientId.value);

    return Response.json({
      success: true,
      data,
      message: "Riwayat pergerakan stok berhasil dimuat",
    });
  } catch (error) {
    console.error("GET /api/stock-adjustments failed:", error);

    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal memuat riwayat pergerakan stok",
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);

  if ("response" in auth) return auth.response;

  if (auth.user.role !== "OWNER") {
    return errorResponse(
      403,
      "FORBIDDEN",
      "Hanya OWNER yang dapat melakukan penyesuaian stok",
    );
  }

  const bodyResult = await readBoundedJson(request, 16_000);

  if (bodyResult.type === "too_large") {
    return errorResponse(
      413,
      "REQUEST_TOO_LARGE",
      "Data penyesuaian stok terlalu besar",
    );
  }

  if (bodyResult.type === "invalid_json") {
    return errorResponse(400, "INVALID_JSON", "Body harus berupa JSON valid");
  }

  const parsed = parseAdjustment(bodyResult.value);

  if ("error" in parsed) {
    return errorResponse(400, "VALIDATION_ERROR", parsed.error);
  }

  try {
    const data = await adjustStock(
      parsed.value,
      auth.user.role,
      auth.user.id,
    );

    return Response.json(
      {
        success: true,
        data,
        message: "Penyesuaian stok berhasil disimpan",
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof InventoryServiceError) {
      return serviceErrorResponse(error);
    }

    if (error instanceof RangeError) {
      return errorResponse(400, "VALIDATION_ERROR", error.message);
    }

    console.error("POST /api/stock-adjustments failed:", error);

    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal melakukan penyesuaian stok",
    );
  }
}
