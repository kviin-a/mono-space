import { Prisma } from "@prisma/client";
import { requireAuthenticatedUser } from "@/lib/auth";
import { readBoundedJson } from "@/lib/request-json";
import {
  deleteIngredient,
  IngredientServiceError,
  updateIngredient,
  type UpdateIngredientInput,
} from "@/services/ingredient.service";

type ParseResult<T> = { value: T } | { error: string };
const maxUnsignedBigInt = BigInt("18446744073709551615");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseText(value: unknown, key: string, maxLength: number): ParseResult<string> {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { error: `${key} wajib berupa teks yang tidak kosong` };
  }
  const text = value.trim();
  return text.length <= maxLength
    ? { value: text }
    : { error: `${key} maksimal ${maxLength} karakter` };
}

function parseId(value: unknown, key: string): ParseResult<bigint | null> {
  if (value === undefined || value === null || value === "") {
    return { value: null };
  }
  if (
    typeof value !== "string" &&
    (typeof value !== "number" || !Number.isSafeInteger(value))
  ) {
    return { error: `${key} harus berupa ID bilangan bulat positif` };
  }
  const text = String(value);
  if (!/^[1-9]\d*$/.test(text)) {
    return { error: `${key} harus berupa ID bilangan bulat positif` };
  }
  const id = BigInt(text);
  return id <= maxUnsignedBigInt
    ? { value: id }
    : { error: `${key} melebihi batas ID yang didukung` };
}

function parseDecimal(
  value: unknown,
  key: string,
  scale: number,
  maxValue: number,
): ParseResult<number> {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > maxValue ||
    Number(value.toFixed(scale)) !== value
  ) {
    return {
      error: `${key} harus berupa angka non-negatif dengan maksimal ${scale} angka desimal`,
    };
  }
  return { value };
}

function parseUpdateIngredient(value: unknown): ParseResult<UpdateIngredientInput> {
  const allowedKeys = new Set([
    "sku",
    "name",
    "unit",
    "categoryId",
    "supplierId",
    "minimumStock",
    "purchasePrice",
  ]);
  if (!isRecord(value)) {
    return { error: "Body harus berupa object JSON" };
  }
  const unknownKey = Object.keys(value).find((key) => !allowedKeys.has(key));
  if (unknownKey) {
    return { error: `Field tidak dikenal: ${unknownKey}` };
  }

  const sku = parseText(value.sku, "sku", 60);
  if ("error" in sku) return sku;
  const name = parseText(value.name, "name", 150);
  if ("error" in name) return name;
  const unit = parseText(value.unit, "unit", 30);
  if ("error" in unit) return unit;
  const categoryId = parseId(value.categoryId, "categoryId");
  if ("error" in categoryId) return categoryId;
  const supplierId = parseId(value.supplierId, "supplierId");
  if ("error" in supplierId) return supplierId;
  const minimumStock = parseDecimal(
    value.minimumStock,
    "minimumStock",
    3,
    999_999_999.999,
  );
  if ("error" in minimumStock) return minimumStock;
  const purchasePrice = parseDecimal(
    value.purchasePrice,
    "purchasePrice",
    2,
    99_999_999_999.99,
  );
  if ("error" in purchasePrice) return purchasePrice;

  return {
    value: {
      sku: sku.value,
      name: name.value,
      unit: unit.value,
      categoryId: categoryId.value,
      supplierId: supplierId.value,
      minimumStock: minimumStock.value,
      purchasePrice: purchasePrice.value,
    },
  };
}

function parseRouteId(value: string) {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = BigInt(value);
  return id <= maxUnsignedBigInt ? id : null;
}

function errorResponse(status: number, code: string, message: string) {
  return Response.json({ success: false, error: { code, message } }, { status });
}

async function authorizeOwner(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return { response: auth.response } as const;
  if (auth.user.role !== "OWNER") {
    return {
      response: errorResponse(403, "FORBIDDEN", "Hanya OWNER yang dapat mengelola bahan baku"),
    } as const;
  }
  return { user: auth.user } as const;
}

export async function PUT(
  request: Request,
  context: RouteContext<"/api/ingredients/[id]">,
) {
  const auth = await authorizeOwner(request);
  if ("response" in auth) return auth.response;
  const id = parseRouteId((await context.params).id);
  if (id === null) {
    return errorResponse(400, "VALIDATION_ERROR", "ID bahan tidak valid");
  }

  let body: unknown;
  try {
    const bodyResult = await readBoundedJson(request, 64_000);
    if (bodyResult.type === "too_large") {
      return errorResponse(413, "REQUEST_TOO_LARGE", "Data bahan terlalu besar");
    }
    if (bodyResult.type === "invalid_json") {
      throw new Error("INVALID_JSON");
    }
    body = bodyResult.value;
  } catch {
    return errorResponse(400, "INVALID_JSON", "Body harus berupa JSON valid");
  }
  const parsed = parseUpdateIngredient(body);
  if ("error" in parsed) {
    return errorResponse(400, "VALIDATION_ERROR", parsed.error);
  }

  try {
    const data = await updateIngredient(id, parsed.value, auth.user.role);
    return Response.json({ success: true, data, message: "Bahan berhasil diperbarui" });
  } catch (error) {
    if (error instanceof IngredientServiceError) {
      const status = error.code === "INGREDIENT_NOT_FOUND" ? 404 : 400;
      return errorResponse(status, error.code, error.message);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return errorResponse(409, "SKU_ALREADY_EXISTS", "SKU bahan sudah digunakan");
      }
      if (error.code === "P2003") {
        return errorResponse(400, "INVALID_REFERENCE", "Kategori atau supplier tidak valid");
      }
    }
    console.error("PUT /api/ingredients/[id] failed:", error);
    return errorResponse(500, "INTERNAL_SERVER_ERROR", "Gagal memperbarui bahan");
  }
}

export async function DELETE(
  request: Request,
  context: RouteContext<"/api/ingredients/[id]">,
) {
  const auth = await authorizeOwner(request);
  if ("response" in auth) return auth.response;
  const id = parseRouteId((await context.params).id);
  if (id === null) {
    return errorResponse(400, "VALIDATION_ERROR", "ID bahan tidak valid");
  }

  try {
    const data = await deleteIngredient(id, auth.user.role);
    return Response.json({
      success: true,
      data,
      message: "Bahan dinonaktifkan; stok dan histori tetap tersimpan",
    });
  } catch (error) {
    if (error instanceof IngredientServiceError) {
      const status = error.code === "INGREDIENT_NOT_FOUND" ? 404 : 403;
      return errorResponse(status, error.code, error.message);
    }
    console.error("DELETE /api/ingredients/[id] failed:", error);
    return errorResponse(500, "INTERNAL_SERVER_ERROR", "Gagal menonaktifkan bahan");
  }
}
