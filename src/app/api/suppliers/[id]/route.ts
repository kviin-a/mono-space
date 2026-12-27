import { requireAuthenticatedUser } from "@/lib/auth";
import { readBoundedJson } from "@/lib/request-json";
import {
  deleteSupplier,
  SupplierPermissionError,
  SupplierServiceError,
  updateSupplier,
  type CreateSupplierInput,
} from "@/services/supplier.service";

type ParseResult<T> = { value: T } | { error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseText(
  value: unknown,
  key: string,
  maxLength: number,
  required: boolean,
): ParseResult<string | null> {
  if (value === undefined || value === null || value === "") {
    return required
      ? { error: `${key} wajib diisi` }
      : { value: null };
  }

  if (typeof value !== "string") {
    return { error: `${key} harus berupa teks` };
  }

  const text = value.trim();
  if (required && text.length === 0) {
    return { error: `${key} wajib diisi` };
  }
  if (text.length > maxLength) {
    return { error: `${key} maksimal ${maxLength} karakter` };
  }

  return { value: text || null };
}

function parseSupplier(value: unknown): ParseResult<CreateSupplierInput> {
  const allowedKeys = new Set([
    "name",
    "contactPerson",
    "phone",
    "email",
    "address",
    "notes",
  ]);
  if (!isRecord(value)) {
    return { error: "Body harus berupa object JSON" };
  }

  const unknownKey = Object.keys(value).find((key) => !allowedKeys.has(key));
  if (unknownKey) {
    return { error: `Field tidak dikenal: ${unknownKey}` };
  }

  const name = parseText(value.name, "name", 150, true);
  if ("error" in name) return name;
  const contactPerson = parseText(value.contactPerson, "contactPerson", 120, false);
  if ("error" in contactPerson) return contactPerson;
  const phone = parseText(value.phone, "phone", 30, false);
  if ("error" in phone) return phone;
  const email = parseText(value.email, "email", 190, false);
  if ("error" in email) return email;
  if (
    email.value !== null &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)
  ) {
    return { error: "email harus menggunakan format email yang valid" };
  }
  const address = parseText(value.address, "address", 16_000, false);
  if ("error" in address) return address;
  const notes = parseText(value.notes, "notes", 16_000, false);
  if ("error" in notes) return notes;

  return {
    value: {
      name: name.value ?? "",
      contactPerson: contactPerson.value,
      phone: phone.value,
      email: email.value,
      address: address.value,
      notes: notes.value,
    },
  };
}

function parseId(value: string) {
  if (!/^[1-9]\d*$/.test(value)) return null;
  try {
    const id = BigInt(value);
    return id <= BigInt("18446744073709551615") ? id : null;
  } catch {
    return null;
  }
}

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
  );
}

async function authorizeOwner(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return { response: auth.response } as const;
  if (auth.user.role !== "OWNER") {
    return {
      response: errorResponse(403, "FORBIDDEN", "Hanya OWNER yang dapat mengelola supplier"),
    } as const;
  }
  return { user: auth.user } as const;
}

export async function PUT(
  request: Request,
  context: RouteContext<"/api/suppliers/[id]">,
) {
  const auth = await authorizeOwner(request);
  if ("response" in auth) return auth.response;

  const id = parseId((await context.params).id);
  if (id === null) {
    return errorResponse(400, "VALIDATION_ERROR", "ID supplier tidak valid");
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
    const data = await updateSupplier(id, parsed.value, auth.user.role);
    return Response.json({ success: true, data, message: "Supplier berhasil diperbarui" });
  } catch (error) {
    if (error instanceof SupplierPermissionError) {
      return errorResponse(403, "FORBIDDEN", error.message);
    }
    if (error instanceof SupplierServiceError) {
      return errorResponse(404, error.code, error.message);
    }
    console.error("PUT /api/suppliers/[id] failed:", error);
    return errorResponse(500, "INTERNAL_SERVER_ERROR", "Gagal memperbarui supplier");
  }
}

export async function DELETE(
  request: Request,
  context: RouteContext<"/api/suppliers/[id]">,
) {
  const auth = await authorizeOwner(request);
  if ("response" in auth) return auth.response;

  const id = parseId((await context.params).id);
  if (id === null) {
    return errorResponse(400, "VALIDATION_ERROR", "ID supplier tidak valid");
  }

  try {
    const data = await deleteSupplier(id, auth.user.role);
    return Response.json({
      success: true,
      data,
      message: data.deleted
        ? "Supplier berhasil dihapus"
        : "Supplier dinonaktifkan; histori bahan dan pembelian tetap tersimpan",
    });
  } catch (error) {
    if (error instanceof SupplierPermissionError) {
      return errorResponse(403, "FORBIDDEN", error.message);
    }
    if (error instanceof SupplierServiceError) {
      return errorResponse(404, error.code, error.message);
    }
    console.error("DELETE /api/suppliers/[id] failed:", error);
    return errorResponse(500, "INTERNAL_SERVER_ERROR", "Gagal menonaktifkan supplier");
  }
}
