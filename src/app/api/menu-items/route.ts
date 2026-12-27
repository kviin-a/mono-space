import { Prisma } from "@prisma/client";
import { requireAuthenticatedUser } from "@/lib/auth";
import { readBoundedJson } from "@/lib/request-json";
import { parseIsActiveFilter } from "@/lib/active-filter";
import {
  createMenuItem,
  listMenuItems,
  MenuItemServiceError,
  type CreateMenuItemInput,
} from "@/services/menu-item.service";

type ParseResult<T> = { value: T } | { error: string };
const maxUnsignedBigInt = BigInt("18446744073709551615");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseText(
  value: unknown,
  key: string,
  maxLength: number,
): ParseResult<string> {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { error: `${key} wajib berupa teks yang tidak kosong` };
  }

  const text = value.trim();
  if (text.length > maxLength) {
    return { error: `${key} maksimal ${maxLength} karakter` };
  }

  return { value: text };
}

function parseDescription(value: unknown): ParseResult<string | null> {
  if (value === undefined || value === null || value === "") {
    return { value: null };
  }

  if (typeof value !== "string") {
    return { error: "description harus berupa teks" };
  }

  const description = value.trim();
  if (description.length > 16_000) {
    return { error: "description maksimal 16000 karakter" };
  }

  return { value: description || null };
}

function parseDecimal(
  value: unknown,
  key: string,
  scale: number,
  maxValue: number,
  allowZero: boolean,
): ParseResult<number> {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    (!allowZero && value === 0) ||
    value > maxValue ||
    Number(value.toFixed(scale)) !== value
  ) {
    const minimum = allowZero ? "non-negatif" : "lebih besar dari 0";
    return {
      error: `${key} harus berupa angka ${minimum} dengan maksimal ${scale} angka desimal`,
    };
  }

  return { value };
}

function parseIngredientId(value: unknown): ParseResult<bigint> {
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

function parseRecipe(
  value: unknown,
): ParseResult<CreateMenuItemInput["recipes"][number]> {
  if (!isRecord(value)) {
    return { error: "Setiap recipe harus berupa object" };
  }

  const allowedKeys = new Set(["ingredientId", "quantity"]);
  const unknownKey = Object.keys(value).find((key) => !allowedKeys.has(key));
  if (unknownKey) {
    return { error: `Field recipe tidak dikenal: ${unknownKey}` };
  }

  const ingredientId = parseIngredientId(value.ingredientId);
  if ("error" in ingredientId) return ingredientId;

  const quantity = parseDecimal(
    value.quantity,
    "quantity",
    3,
    999_999_999.999,
    false,
  );
  if ("error" in quantity) return quantity;

  return {
    value: {
      ingredientId: ingredientId.value,
      quantity: quantity.value,
    },
  };
}

function parseCreateMenuItem(
  value: unknown,
): ParseResult<CreateMenuItemInput> {
  if (!isRecord(value)) {
    return { error: "Body harus berupa object JSON" };
  }

  const allowedKeys = new Set([
    "sku",
    "name",
    "sellingPrice",
    "description",
    "recipes",
  ]);
  const unknownKey = Object.keys(value).find((key) => !allowedKeys.has(key));
  if (unknownKey) {
    return { error: `Field tidak dikenal: ${unknownKey}` };
  }

  const sku = parseText(value.sku, "sku", 60);
  if ("error" in sku) return sku;

  const name = parseText(value.name, "name", 150);
  if ("error" in name) return name;

  const sellingPrice = parseDecimal(
    value.sellingPrice,
    "sellingPrice",
    2,
    99_999_999_999.99,
    true,
  );
  if ("error" in sellingPrice) return sellingPrice;

  const description = parseDescription(value.description);
  if ("error" in description) return description;

  if (!Array.isArray(value.recipes) || value.recipes.length === 0) {
    return { error: "recipes harus berisi minimal satu bahan" };
  }

  if (value.recipes.length > 100) {
    return { error: "Maksimal 100 bahan per resep menu" };
  }

  const recipes: CreateMenuItemInput["recipes"] = [];
  const ingredientIds = new Set<string>();

  for (const rawRecipe of value.recipes) {
    const recipe = parseRecipe(rawRecipe);
    if ("error" in recipe) return recipe;

    const ingredientId = recipe.value.ingredientId.toString();
    if (ingredientIds.has(ingredientId)) {
      return { error: "Bahan yang sama tidak boleh muncul dua kali dalam resep" };
    }

    ingredientIds.add(ingredientId);
    recipes.push(recipe.value);
  }

  return {
    value: {
      sku: sku.value,
      name: name.value,
      sellingPrice: sellingPrice.value,
      description: description.value,
      recipes,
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
    const data = await listMenuItems(activeFilter.value);

    return Response.json({
      success: true,
      data,
      message: "Daftar menu berhasil dimuat",
    });
  } catch (error) {
    console.error("GET /api/menu-items failed:", error);

    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal memuat daftar menu",
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return auth.response;

  if (auth.user.role !== "OWNER") {
    return errorResponse(403, "FORBIDDEN", "Hanya OWNER yang dapat mengelola menu");
  }

  const bodyResult = await readBoundedJson(request, 64_000);
  if (bodyResult.type === "too_large") {
    return errorResponse(413, "REQUEST_TOO_LARGE", "Data menu terlalu besar");
  }
  if (bodyResult.type === "invalid_json") {
    return errorResponse(400, "INVALID_JSON", "Body harus berupa JSON valid");
  }
  const body = bodyResult.value;

  const parsed = parseCreateMenuItem(body);
  if ("error" in parsed) {
    return errorResponse(400, "VALIDATION_ERROR", parsed.error);
  }

  try {
    const data = await createMenuItem(parsed.value, auth.user.role);

    return Response.json(
      {
        success: true,
        data,
        message: "Menu dan resep berhasil dibuat",
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof MenuItemServiceError) {
      if (error.code === "MENU_ITEM_FORBIDDEN") {
        return errorResponse(403, error.code, error.message);
      }
      const status = error.code === "INGREDIENT_NOT_FOUND" ? 404 : 409;
      return errorResponse(status, error.code, error.message);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return errorResponse(409, "SKU_ALREADY_EXISTS", "SKU menu sudah digunakan");
      }

      if (error.code === "P2003") {
        return errorResponse(400, "INVALID_REFERENCE", "Bahan resep tidak valid");
      }
    }

    console.error("POST /api/menu-items failed:", error);
    return errorResponse(
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal membuat menu",
    );
  }
}
