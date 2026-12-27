import { Prisma } from "@prisma/client";
import { requireAuthenticatedUser } from "@/lib/auth";
import { readBoundedJson } from "@/lib/request-json";
import {
  deleteMenuItem,
  MenuItemServiceError,
  updateMenuItem,
  type CreateMenuItemInput,
  type UpdateMenuItemInput,
} from "@/services/menu-item.service";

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

function parseOptionalText(value: unknown): ParseResult<string | null> {
  if (value === null || value === "") return { value: null };
  if (typeof value !== "string") {
    return { error: "description harus berupa teks" };
  }
  const text = value.trim();
  return text.length <= 16_000
    ? { value: text || null }
    : { error: "description maksimal 16000 karakter" };
}

function parseMoney(value: unknown): ParseResult<number> {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 99_999_999_999.99 ||
    Number(value.toFixed(2)) !== value
  ) {
    return {
      error: "sellingPrice harus berupa angka non-negatif dengan maksimal 2 angka desimal",
    };
  }
  return { value };
}

function parseRecipe(value: unknown): ParseResult<CreateMenuItemInput["recipes"][number]> {
  if (!isRecord(value) || Object.keys(value).some((key) => !["ingredientId", "quantity"].includes(key))) {
    return { error: "Setiap recipe harus berisi ingredientId dan quantity" };
  }
  const rawId = value.ingredientId;
  if (
    (typeof rawId !== "string" &&
      (typeof rawId !== "number" || !Number.isSafeInteger(rawId))) ||
    !/^[1-9]\d*$/.test(String(rawId))
  ) {
    return { error: "ingredientId harus berupa ID bilangan bulat positif" };
  }
  const ingredientId = BigInt(String(rawId));
  if (ingredientId > maxUnsignedBigInt) {
    return { error: "ingredientId melebihi batas ID yang didukung" };
  }
  const quantity = value.quantity;
  if (
    typeof quantity !== "number" ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    quantity > 999_999_999.999 ||
    Number(quantity.toFixed(3)) !== quantity
  ) {
    return { error: "quantity harus positif dengan maksimal 3 angka desimal" };
  }
  return { value: { ingredientId, quantity } };
}

function parseUpdate(value: unknown, partial: boolean): ParseResult<UpdateMenuItemInput> {
  const allowed = new Set(["sku", "name", "sellingPrice", "description", "recipes"]);
  if (!isRecord(value)) return { error: "Body harus berupa object JSON" };
  const unknownKey = Object.keys(value).find((key) => !allowed.has(key));
  if (unknownKey) return { error: `Field tidak dikenal: ${unknownKey}` };
  if (partial && Object.keys(value).length === 0) {
    return { error: "Body PATCH tidak boleh kosong" };
  }

  const parsed: UpdateMenuItemInput = {};
  if (!partial || "sku" in value) {
    const sku = parseText(value.sku, "sku", 60);
    if ("error" in sku) return sku;
    parsed.sku = sku.value;
  }
  if (!partial || "name" in value) {
    const name = parseText(value.name, "name", 150);
    if ("error" in name) return name;
    parsed.name = name.value;
  }
  if (!partial || "sellingPrice" in value) {
    const sellingPrice = parseMoney(value.sellingPrice);
    if ("error" in sellingPrice) return sellingPrice;
    parsed.sellingPrice = sellingPrice.value;
  }
  if (!partial || "description" in value) {
    const description = parseOptionalText(value.description);
    if ("error" in description) return description;
    parsed.description = description.value;
  }
  if (!partial || "recipes" in value) {
    if (!Array.isArray(value.recipes) || value.recipes.length === 0 || value.recipes.length > 100) {
      return { error: "recipes harus berisi 1 sampai 100 bahan" };
    }
    const recipes: CreateMenuItemInput["recipes"] = [];
    const ids = new Set<string>();
    for (const rawRecipe of value.recipes) {
      const recipe = parseRecipe(rawRecipe);
      if ("error" in recipe) return recipe;
      const id = recipe.value.ingredientId.toString();
      if (ids.has(id)) return { error: "Bahan yang sama tidak boleh muncul dua kali" };
      ids.add(id);
      recipes.push(recipe.value);
    }
    parsed.recipes = recipes;
  }
  return { value: parsed };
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
      response: errorResponse(403, "FORBIDDEN", "Hanya OWNER yang dapat mengelola menu"),
    } as const;
  }
  return { user: auth.user } as const;
}

async function update(
  request: Request,
  context: RouteContext<"/api/menu-items/[id]">,
  partial: boolean,
) {
  const auth = await authorizeOwner(request);
  if ("response" in auth) return auth.response;
  const id = parseRouteId((await context.params).id);
  if (id === null) return errorResponse(400, "VALIDATION_ERROR", "ID menu tidak valid");

  const bodyResult = await readBoundedJson(request, 64_000);
  if (bodyResult.type === "too_large") {
    return errorResponse(413, "REQUEST_TOO_LARGE", "Data menu terlalu besar");
  }
  if (bodyResult.type === "invalid_json") {
    return errorResponse(400, "INVALID_JSON", "Body harus berupa JSON valid");
  }
  const body = bodyResult.value;
  const parsed = parseUpdate(body, partial);
  if ("error" in parsed) return errorResponse(400, "VALIDATION_ERROR", parsed.error);

  try {
    const data = await updateMenuItem(id, parsed.value, auth.user.role);
    return Response.json({ success: true, data, message: "Menu berhasil diperbarui" });
  } catch (error) {
    if (error instanceof MenuItemServiceError) {
      const status =
        error.code === "MENU_ITEM_NOT_FOUND" || error.code === "INGREDIENT_NOT_FOUND"
          ? 404
          : error.code === "MENU_ITEM_FORBIDDEN"
            ? 403
            : 409;
      return errorResponse(status, error.code, error.message);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse(409, "SKU_ALREADY_EXISTS", "SKU menu sudah digunakan");
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return errorResponse(400, "INVALID_REFERENCE", "Bahan resep tidak valid");
    }
    console.error("PUT/PATCH /api/menu-items/[id] failed:", error);
    return errorResponse(500, "INTERNAL_SERVER_ERROR", "Gagal memperbarui menu");
  }
}

export async function PUT(
  request: Request,
  context: RouteContext<"/api/menu-items/[id]">,
) {
  return update(request, context, false);
}

export async function PATCH(
  request: Request,
  context: RouteContext<"/api/menu-items/[id]">,
) {
  return update(request, context, true);
}

export async function DELETE(
  request: Request,
  context: RouteContext<"/api/menu-items/[id]">,
) {
  const auth = await authorizeOwner(request);
  if ("response" in auth) return auth.response;
  const id = parseRouteId((await context.params).id);
  if (id === null) return errorResponse(400, "VALIDATION_ERROR", "ID menu tidak valid");

  try {
    const data = await deleteMenuItem(id, auth.user.role);
    return Response.json({
      success: true,
      data,
      message: data.deleted
        ? "Menu berhasil dihapus"
        : "Menu dinonaktifkan; histori transaksi tetap tersimpan",
    });
  } catch (error) {
    if (error instanceof MenuItemServiceError) {
      const status = error.code === "MENU_ITEM_NOT_FOUND" ? 404 : 403;
      return errorResponse(status, error.code, error.message);
    }
    console.error("DELETE /api/menu-items/[id] failed:", error);
    return errorResponse(500, "INTERNAL_SERVER_ERROR", "Gagal menghapus menu");
  }
}
