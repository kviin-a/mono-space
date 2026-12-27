import {
  createSupplier,
  listSuppliers,
  SupplierPermissionError,
  type CreateSupplierInput,
} from "@/services/supplier.service";
import { requireAuthenticatedUser } from "@/lib/auth";
import { readBoundedJson } from "@/lib/request-json";
import { parseIsActiveFilter } from "@/lib/active-filter";

type ParseResult<T> = { value: T } | { error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseRequiredText(
  value: unknown,
  key: string,
  maxLength: number,
): ParseResult<string> {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { error: `${key} wajib diisi` };
  }

  const text = value.trim();
  if (text.length > maxLength) {
    return { error: `${key} maksimal ${maxLength} karakter` };
  }

  return { value: text };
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
  if (text.length === 0) {
    return { value: null };
  }

  if (text.length > maxLength) {
    return { error: `${key} maksimal ${maxLength} karakter` };
  }

  return { value: text };
}

function parseSupplier(value: unknown): ParseResult<CreateSupplierInput> {
  if (!isRecord(value)) {
    return { error: "Body harus berupa object JSON" };
  }

  const allowedKeys = new Set([
    "name",
    "contactPerson",
    "phone",
    "email",
    "address",
    "notes",
  ]);
  const unknownKey = Object.keys(value).find((key) => !allowedKeys.has(key));

  if (unknownKey) {
    return { error: `Field tidak dikenal: ${unknownKey}` };
  }

  const name = parseRequiredText(value.name, "name", 150);
  if ("error" in name) return name;

  const contactPerson = parseOptionalText(
    value.contactPerson,
    "contactPerson",
    120,
  );
  if ("error" in contactPerson) return contactPerson;

  const phone = parseOptionalText(value.phone, "phone", 30);
  if ("error" in phone) return phone;

  const email = parseOptionalText(value.email, "email", 190);
  if ("error" in email) return email;

  if (
    email.value !== null &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)
  ) {
    return { error: "email harus menggunakan format email yang valid" };
  }

  const address = parseOptionalText(value.address, "address", 16_000);
  if ("error" in address) return address;

  const notes = parseOptionalText(value.notes, "notes", 16_000);
  if ("error" in notes) return notes;

  return {
    value: {
      name: name.value,
      contactPerson: contactPerson.value,
      phone: phone.value,
      email: email.value,
      address: address.value,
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

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser();
  if ("response" in auth) return auth.response;

  const activeFilter = parseIsActiveFilter(request);
  if ("error" in activeFilter) {
    return errorResponse(400, "VALIDATION_ERROR", activeFilter.error);
  }

  try {
    const data = await listSuppliers(auth.user.role, activeFilter.value);

    return Response.json({
      success: true,
      data,
      message: "Daftar supplier berhasil dimuat",
    });
  } catch (error) {
    console.error("GET /api/suppliers failed:", error);

    return Response.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Gagal memuat daftar supplier",
        },
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return auth.response;

  // Hanya OWNER yang boleh membuat supplier baru.
  if (auth.user.role !== "OWNER") {
    return errorResponse(
      403,
      "FORBIDDEN",
      "Hanya OWNER yang dapat menambahkan supplier",
    );
  }

  const bodyResult = await readBoundedJson(request, 64_000);
  if (bodyResult.type === "too_large") {
    return errorResponse(413, "REQUEST_TOO_LARGE", "Data supplier terlalu besar");
  }
  if (bodyResult.type === "invalid_json") {
    return errorResponse(400, "INVALID_JSON", "Body harus berupa JSON valid");
  }
  const body = bodyResult.value;

  const parsed = parseSupplier(body);
  if ("error" in parsed) {
    return errorResponse(400, "VALIDATION_ERROR", parsed.error);
  }

  try {
    const data = await createSupplier(parsed.value, auth.user.role);

    return Response.json(
      {
        success: true,
        data,
        message: "Supplier berhasil ditambahkan",
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof SupplierPermissionError) {
      return errorResponse(403, "FORBIDDEN", error.message);
    }

    console.error("POST /api/suppliers failed:", error);

    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal menambahkan supplier",
    );
  }
}