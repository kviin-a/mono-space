
import { Prisma } from "@prisma/client";
import { requireAuthenticatedUser } from "@/lib/auth";
import { readBoundedJson } from "@/lib/request-json";
import { getStockRecommendationPreview } from "@/agents/stock-monitor.agent";
import {
  createPurchase,
  createRestockDrafts,
  listPurchases,
  PurchaseServiceError,
  type CreatePurchaseInput,
} from "@/services/purchase.service";

type ParseResult<T> = { value: T } | { error: string };

type CreateRestockDraftsInput = {
  items: {
    ingredientId: bigint;
    quantity: number;
  }[];
};

const maxUnsignedBigInt = BigInt("18446744073709551615");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseId(value: unknown, key: string): ParseResult<bigint> {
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

  if (id > maxUnsignedBigInt) {
    return { error: `${key} melebihi batas ID yang didukung` };
  }

  return { value: id };
}

function parseOptionalText(
  value: unknown,
  key: string,
  maxLength: number,
): ParseResult<string | null> {
  if (value === undefined || value === null || value === "") {
    return { value: null };
  }

  if (typeof value !== "string") {
    return { error: `${key} harus berupa teks` };
  }

  const text = value.trim();

  if (text.length > maxLength) {
    return { error: `${key} maksimal ${maxLength} karakter` };
  }

  return { value: text || null };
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
    value <= 0 ||
    value > maxValue ||
    Number(value.toFixed(scale)) !== value
  ) {
    return {
      error: `${key} harus berupa angka positif dengan maksimal ${scale} angka desimal`,
    };
  }

  return { value };
}

function parsePurchaseItem(
  value: unknown,
): ParseResult<CreatePurchaseInput["items"][number]> {
  if (!isRecord(value)) {
    return { error: "Setiap item pembelian harus berupa object" };
  }

  const allowedKeys = new Set(["ingredientId", "quantity", "unitPrice"]);
  const unknownKey = Object.keys(value).find((key) => !allowedKeys.has(key));

  if (unknownKey) {
    return { error: `Field item tidak dikenal: ${unknownKey}` };
  }

  const ingredientId = parseId(value.ingredientId, "ingredientId");
  if ("error" in ingredientId) return ingredientId;

  const quantity = parseDecimal(
    value.quantity,
    "quantity",
    3,
    999_999_999.999,
  );
  if ("error" in quantity) return quantity;

  const unitPrice = parseDecimal(
    value.unitPrice,
    "unitPrice",
    2,
    999_999_999_999.99,
  );
  if ("error" in unitPrice) return unitPrice;

  return {
    value: {
      ingredientId: ingredientId.value,
      quantity: quantity.value,
      unitPrice: unitPrice.value,
    },
  };
}

function parseCreateRestockDrafts(
  value: unknown,
): ParseResult<CreateRestockDraftsInput> {
  if (!isRecord(value)) {
    return { error: "Body harus berupa object JSON" };
  }

  const allowedKeys = new Set(["source", "items"]);
  const unknownKey = Object.keys(value).find((key) => !allowedKeys.has(key));

  if (unknownKey) {
    return { error: `Field tidak dikenal: ${unknownKey}` };
  }

  if (value.source !== "AI_RESTOCK") {
    return { error: "Sumber pembelian tidak valid" };
  }

  if (!Array.isArray(value.items) || value.items.length === 0) {
    return { error: "Pilih minimal satu bahan restock" };
  }

  if (value.items.length > 100) {
    return { error: "Maksimal 100 bahan per pembelian" };
  }

  const items: CreateRestockDraftsInput["items"] = [];
  const seenIds = new Set<string>();

  for (const rawItem of value.items) {
    if (!isRecord(rawItem)) {
      return { error: "Setiap item harus berupa object" };
    }

    const allowedItemKeys = new Set(["ingredientId", "quantity"]);
    const unknownItemKey = Object.keys(rawItem).find(
      (key) => !allowedItemKeys.has(key),
    );

    if (unknownItemKey) {
      return { error: `Field item tidak dikenal: ${unknownItemKey}` };
    }

    const ingredientId = parseId(rawItem.ingredientId, "ingredientId");
    if ("error" in ingredientId) return ingredientId;

    const quantity = parseDecimal(
      rawItem.quantity,
      "quantity",
      3,
      999_999_999.999,
    );
    if ("error" in quantity) return quantity;

    const id = ingredientId.value.toString();

    if (seenIds.has(id)) {
      return { error: "Bahan yang sama tidak boleh dipilih dua kali" };
    }

    seenIds.add(id);

    items.push({
      ingredientId: ingredientId.value,
      quantity: quantity.value,
    });
  }

  return { value: { items } };
}

export function parseCreatePurchase(
  value: unknown,
): ParseResult<CreatePurchaseInput> {
  if (!isRecord(value)) {
    return { error: "Body harus berupa object JSON" };
  }

  const allowedKeys = new Set([
    "supplierId",
    "invoiceNumber",
    "notes",
    "items",
  ]);

  const unknownKey = Object.keys(value).find((key) => !allowedKeys.has(key));

  if (unknownKey) {
    return { error: `Field tidak dikenal: ${unknownKey}` };
  }

  const supplierId = parseId(value.supplierId, "supplierId");
  if ("error" in supplierId) return supplierId;

  const invoiceNumber = parseOptionalText(
    value.invoiceNumber,
    "invoiceNumber",
    100,
  );
  if ("error" in invoiceNumber) return invoiceNumber;

  const notes = parseOptionalText(value.notes, "notes", 16_000);
  if ("error" in notes) return notes;

  if (!Array.isArray(value.items) || value.items.length === 0) {
    return { error: "items harus berisi minimal satu item pembelian" };
  }

  if (value.items.length > 100) {
    return { error: "Maksimal 100 item per pembelian" };
  }

  const items: CreatePurchaseInput["items"] = [];

  for (const rawItem of value.items) {
    const item = parsePurchaseItem(rawItem);
    if ("error" in item) return item;

    items.push(item.value);
  }

  return {
    value: {
      supplierId: supplierId.value,
      invoiceNumber: invoiceNumber.value,
      notes: notes.value,
      items,
    },
  };
}

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    {
      success: false,
      error: { code, message },
    },
    { status },
  );
}

function serviceErrorResponse(error: PurchaseServiceError) {
  const status =
    error.code === "PURCHASE_NOT_FOUND" ||
    error.code === "SUPPLIER_NOT_FOUND" ||
    error.code === "INGREDIENT_NOT_FOUND"
      ? 404
      : 409;

  return errorResponse(status, error.code, error.message);
}

function handlePurchaseError(
  error: unknown,
  context: string,
  fallbackMessage: string,
) {
  if (error instanceof PurchaseServiceError) {
    return serviceErrorResponse(error);
  }

  if (error instanceof RangeError) {
    return errorResponse(400, "VALIDATION_ERROR", error.message);
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return errorResponse(
        409,
        "INVOICE_ALREADY_EXISTS",
        "Nomor invoice sudah digunakan",
      );
    }

    if (error.code === "P2003") {
      return errorResponse(
        400,
        "INVALID_REFERENCE",
        "Supplier atau bahan tidak valid",
      );
    }
  }

  console.error(context, error);

  return errorResponse(
    500,
    "INTERNAL_SERVER_ERROR",
    fallbackMessage,
  );
}

export async function GET() {
  const auth = await requireAuthenticatedUser();

  if ("response" in auth) return auth.response;

  try {
    const data = await listPurchases(auth.user.role);

    return Response.json({
      success: true,
      data,
      message: "Daftar pembelian berhasil dimuat",
    });
  } catch (error) {
    console.error("GET /api/purchases failed:", error);

    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal memuat daftar pembelian",
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);

  if ("response" in auth) return auth.response;

  const bodyResult = await readBoundedJson(request, 64_000);

  if (bodyResult.type === "too_large") {
    return errorResponse(
      413,
      "REQUEST_TOO_LARGE",
      "Data pembelian terlalu besar",
    );
  }

  if (bodyResult.type === "invalid_json") {
    return errorResponse(
      400,
      "INVALID_JSON",
      "Body harus berupa JSON valid",
    );
  }

  const body = bodyResult.value;

  // Jalur khusus pembelian dari rekomendasi AI.
  if (isRecord(body) && body.source === "AI_RESTOCK") {
    const parsedRestock = parseCreateRestockDrafts(body);

    if ("error" in parsedRestock) {
      return errorResponse(
        400,
        "VALIDATION_ERROR",
        parsedRestock.error,
      );
    }

    try {
      // Hitung ulang rekomendasi di server.
      const preview = await getStockRecommendationPreview();



      const eligibleItems = new Map<string, number>(
        preview.recommendations.flatMap((group) =>
          group.items.map((item) => [
            item.ingredientId.toString(),
            Number(item.quantity),
          ] as [string, number]),
        ),
      );


      for (const requested of parsedRestock.value.items) {
        const recommendedQuantity = eligibleItems.get(
          requested.ingredientId.toString(),
        );

        if (
          recommendedQuantity === undefined ||
          recommendedQuantity !== requested.quantity
        ) {
          return errorResponse(
            409,
            "RESTOCK_PREVIEW_OUTDATED",
            "Rekomendasi restock sudah berubah. Muat ulang rekomendasi AI.",
          );
        }
      }

      const data = await createRestockDrafts(
        parsedRestock.value,
        auth.user.role,
        auth.user.id,
      );

      return Response.json(
        {
          success: true,
          data,
          message:
            "Pembelian dari rekomendasi AI berhasil disimpan sebagai DRAFT; stok belum berubah",
        },
        { status: 201 },
      );
    } catch (error) {
      return handlePurchaseError(
        error,
        "POST /api/purchases AI_RESTOCK failed:",
        "Gagal membuat DRAFT dari rekomendasi AI",
      );
    }
  }

  // Jalur pembelian manual yang sudah ada.
  const parsed = parseCreatePurchase(body);

  if ("error" in parsed) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error,
    );
  }

  try {
    const data = await createPurchase(
      parsed.value,
      auth.user.role,
      auth.user.id,
    );

    return Response.json(
      {
        success: true,
        data,
        message: "Pembelian disimpan sebagai DRAFT; stok belum berubah",
      },
      { status: 201 },
    );
  } catch (error) {
    return handlePurchaseError(
      error,
      "POST /api/purchases failed:",
      "Gagal membuat pembelian",
    );
  }
}
