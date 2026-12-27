import { requireAuthenticatedUser } from "@/lib/auth";
import { readBoundedJson } from "@/lib/request-json";
import {
  createTransaction,
  listTransactions,
  TransactionServiceError,
  type CreateTransactionInput,
  type TransactionPaymentMethod,
} from "@/services/transaction.service";

type ParseResult<T> = { value: T } | { error: string };

const paymentMethods = [
  "CASH",
  "QRIS",
  "DEBIT",
  "CREDIT",
  "TRANSFER",
  "OTHER",
] as const;
const maxUnsignedBigInt = BigInt("18446744073709551615");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPaymentMethod(value: unknown): value is TransactionPaymentMethod {
  return (
    typeof value === "string" &&
    paymentMethods.some((paymentMethod) => paymentMethod === value)
  );
}

function parseMenuItemId(value: unknown): ParseResult<bigint> {
  if (
    typeof value !== "string" &&
    (typeof value !== "number" || !Number.isSafeInteger(value))
  ) {
    return { error: "menuItemId harus berupa ID bilangan bulat positif" };
  }

  const text = String(value);
  if (!/^[1-9]\d*$/.test(text)) {
    return { error: "menuItemId harus berupa ID bilangan bulat positif" };
  }

  const id = BigInt(text);
  if (id > maxUnsignedBigInt) {
    return { error: "menuItemId melebihi batas ID yang didukung" };
  }

  return { value: id };
}

function parseTransactionItem(
  value: unknown,
): ParseResult<CreateTransactionInput["items"][number]> {
  if (!isRecord(value)) {
    return { error: "Setiap item transaksi harus berupa object" };
  }

  const allowedKeys = new Set(["menuItemId", "quantity"]);
  const unknownKey = Object.keys(value).find((key) => !allowedKeys.has(key));
  if (unknownKey) {
    return { error: `Field item tidak dikenal: ${unknownKey}` };
  }

  const menuItemId = parseMenuItemId(value.menuItemId);
  if ("error" in menuItemId) return menuItemId;

  const quantity = value.quantity;
  if (
    typeof quantity !== "number" ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 4_294_967_295
  ) {
    return {
      error: "quantity harus berupa bilangan bulat positif yang didukung",
    };
  }

  return {
    value: {
      menuItemId: menuItemId.value,
      quantity,
    },
  };
}

function parseNotes(value: unknown): ParseResult<string | null> {
  if (value === undefined || value === null || value === "") {
    return { value: null };
  }

  if (typeof value !== "string") {
    return { error: "notes harus berupa teks" };
  }

  const notes = value.trim();
  if (notes.length > 16_000) {
    return { error: "notes maksimal 16000 karakter" };
  }

  return { value: notes || null };
}

function parseCreateTransaction(
  value: unknown,
): ParseResult<CreateTransactionInput> {
  if (!isRecord(value)) {
    return { error: "Body harus berupa object JSON" };
  }

  const allowedKeys = new Set(["paymentMethod", "items", "notes"]);
  const unknownKey = Object.keys(value).find((key) => !allowedKeys.has(key));
  if (unknownKey) {
    return { error: `Field tidak dikenal: ${unknownKey}` };
  }

  if (!isPaymentMethod(value.paymentMethod)) {
    return { error: "paymentMethod tidak valid" };
  }

  if (!Array.isArray(value.items) || value.items.length === 0) {
    return { error: "items harus berisi minimal satu item transaksi" };
  }

  if (value.items.length > 50) {
    return { error: "Maksimal 50 item per transaksi" };
  }

  const items: CreateTransactionInput["items"] = [];
  for (const rawItem of value.items) {
    const item = parseTransactionItem(rawItem);
    if ("error" in item) return item;
    items.push(item.value);
  }

  const notes = parseNotes(value.notes);
  if ("error" in notes) return notes;

  return {
    value: {
      paymentMethod: value.paymentMethod,
      items,
      notes: notes.value,
    },
  };
}

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
  );
}

function transactionServiceErrorResponse(error: TransactionServiceError) {
  const status =
    error.code === "MENU_ITEM_NOT_FOUND"
      ? 404
      : error.code === "TRANSACTION_TOTAL_TOO_LARGE"
        ? 400
        : 409;

  return errorResponse(status, error.code, error.message);
}

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if ("response" in auth) return auth.response;

  try {
    const data = await listTransactions(auth.user.role);

    return Response.json({
      success: true,
      data,
      message: "Riwayat transaksi berhasil dimuat",
    });
  } catch (error) {
    console.error("GET /api/transactions failed:", error);

    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal memuat riwayat transaksi",
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return auth.response;

  const idempotencyKey = request.headers.get("Idempotency-Key")?.trim();
  if (
    !idempotencyKey ||
    idempotencyKey.length > 128 ||
    !/^[A-Za-z0-9_-]+$/.test(idempotencyKey)
  ) {
    return errorResponse(
      400,
      "IDEMPOTENCY_KEY_REQUIRED",
      "Header Idempotency-Key harus berisi 1-128 karakter alfanumerik, _ atau -",
    );
  }

  const bodyResult = await readBoundedJson(request, 64_000);
  if (bodyResult.type === "too_large") {
    return errorResponse(413, "REQUEST_TOO_LARGE", "Data transaksi terlalu besar");
  }
  if (bodyResult.type === "invalid_json") {
    return errorResponse(400, "INVALID_JSON", "Body harus berupa JSON valid");
  }
  const body = bodyResult.value;

  const parsed = parseCreateTransaction(body);
  if ("error" in parsed) {
    return errorResponse(400, "VALIDATION_ERROR", parsed.error);
  }

  try {
    const data = await createTransaction(
      { ...parsed.value, idempotencyKey },
      auth.user.role,
      auth.user.id,
    );

    return Response.json(
      {
        success: true,
        data,
        message: "Transaksi berhasil dibuat dan stok telah diperbarui",
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof TransactionServiceError) {
      return transactionServiceErrorResponse(error);
    }

    console.error("POST /api/transactions failed:", error);
    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal membuat transaksi",
    );
  }
}
