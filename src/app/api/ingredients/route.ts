import { Prisma } from "@prisma/client";
import { requireAuthenticatedUser } from "@/lib/auth";
import { readBoundedJson } from "@/lib/request-json";
import { parseIsActiveFilter } from "@/lib/active-filter";
import {
  createIngredient,
  IngredientServiceError,
  listIngredients,
  type CreateIngredientInput,
} from "@/services/ingredient.service";

type ParseResult<T> = { value: T } | { error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseString(
  body: Record<string, unknown>,
  key: string,
  maxLength: number,
): ParseResult<string> {
  const value = body[key];

  if (typeof value !== "string" || value.trim().length === 0) {
    return { error: `${key} wajib berupa teks yang tidak kosong` };
  }

  const normalized = value.trim();
  if (normalized.length > maxLength) {
    return { error: `${key} maksimal ${maxLength} karakter` };
  }

  return { value: normalized };
}

function parseId(
  body: Record<string, unknown>,
  key: string,
): ParseResult<bigint | null> {
  const value = body[key];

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

  return { value: BigInt(text) };
}

function parseDecimal(
  body: Record<string, unknown>,
  key: string,
  scale: number,
  maxValue: number,
): ParseResult<number> {
  const value = body[key] === undefined ? 0 : body[key];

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

function parseCreateIngredient(
  value: unknown,
): ParseResult<CreateIngredientInput> {
  if (!isRecord(value)) {
    return { error: "Body harus berupa object JSON" };
  }

  const body = value;
  const allowedKeys = new Set([
    "sku",
    "name",
    "unit",
    "categoryId",
    "supplierId",
    "minimumStock",
    "purchasePrice",
    "initialQuantity",
  ]);
  const unknownKey = Object.keys(body).find((key) => !allowedKeys.has(key));

  if (unknownKey) {
    return { error: `Field tidak dikenal: ${unknownKey}` };
  }

  const sku = parseString(body, "sku", 60);
  if ("error" in sku) return sku;

  const name = parseString(body, "name", 150);
  if ("error" in name) return name;

  const unit = parseString(body, "unit", 30);
  if ("error" in unit) return unit;

  const categoryId = parseId(body, "categoryId");
  if ("error" in categoryId) return categoryId;

  const supplierId = parseId(body, "supplierId");
  if ("error" in supplierId) return supplierId;

  const minimumStock = parseDecimal(
    body,
    "minimumStock",
    3,
    999_999_999.999,
  );
  if ("error" in minimumStock) return minimumStock;

  const purchasePrice = parseDecimal(
    body,
    "purchasePrice",
    2,
    99_999_999_999.99,
  );
  if ("error" in purchasePrice) return purchasePrice;

  const initialQuantity = parseDecimal(
    body,
    "initialQuantity",
    3,
    999_999_999.999,
  );
  if ("error" in initialQuantity) return initialQuantity;

  return {
    value: {
      sku: sku.value,
      name: name.value,
      unit: unit.value,
      categoryId: categoryId.value,
      supplierId: supplierId.value,
      minimumStock: minimumStock.value,
      purchasePrice: purchasePrice.value,
      initialQuantity: initialQuantity.value,
    },
  };
}

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
  );
}

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser();
  if ("response" in auth) return auth.response;

  const activeFilter = parseIsActiveFilter(request);
  if ("error" in activeFilter) {
    return errorResponse(400, "VALIDATION_ERROR", activeFilter.error);
  }

  try {
    const data = await listIngredients(auth.user.role, activeFilter.value);

    return Response.json({
      success: true,
      data,
      message: "Daftar bahan berhasil dimuat",
    });
  } catch (error) {
    console.error("GET /api/ingredients failed:", error);

    return Response.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Gagal memuat daftar bahan",
        },
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return auth.response;

  if (auth.user.role !== "OWNER") {
    return errorResponse(
      403,
      "INGREDIENT_FORBIDDEN",
      "Hanya OWNER yang dapat mengelola bahan baku",
    );
  }

  const bodyResult = await readBoundedJson(request, 64_000);
  if (bodyResult.type === "too_large") {
    return errorResponse(413, "REQUEST_TOO_LARGE", "Data bahan terlalu besar");
  }
  if (bodyResult.type === "invalid_json") {
    return errorResponse(400, "INVALID_JSON", "Body harus berupa JSON valid");
  }
  const body = bodyResult.value;

  const parsed = parseCreateIngredient(body);
  if ("error" in parsed) {
    return errorResponse(400, "VALIDATION_ERROR", parsed.error);
  }

  try {
    const data = await createIngredient(
      parsed.value,
      auth.user.role,
      auth.user.id,
    );

    return Response.json(
      {
        success: true,
        data,
        message: "Bahan berhasil ditambahkan",
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof IngredientServiceError) {
      return errorResponse(404, error.code, error.message);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return errorResponse(
          409,
          "SKU_ALREADY_EXISTS",
          "SKU bahan sudah digunakan",
        );
      }

      if (error.code === "P2003") {
        return errorResponse(
          400,
          "INVALID_REFERENCE",
          "Kategori atau supplier tidak valid",
        );
      }
    }

    console.error("POST /api/ingredients failed:", error);
    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal menambahkan bahan",
    );
  }
}
