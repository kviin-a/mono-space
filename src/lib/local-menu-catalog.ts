import type { ShopProduct } from "@/lib/shop-data";

export const localMenuCatalogStorageKey = "mono-space-local-menu-catalog";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isShopProduct(value: unknown): value is ShopProduct {
  if (!isRecord(value)) return false;

  return (
    typeof value.slug === "string" &&
    typeof value.name === "string" &&
    typeof value.description === "string" &&
    typeof value.shortDescription === "string" &&
    typeof value.category === "string" &&
    typeof value.price === "number" &&
    Number.isFinite(value.price) &&
    typeof value.image === "string" &&
    (value.image.startsWith("/customer/") ||
      value.image.startsWith("data:image/")) &&
    typeof value.available === "boolean" &&
    (value.featured === undefined || typeof value.featured === "boolean")
  );
}

export function readLocalMenuCatalog(): ShopProduct[] {
  const savedCatalog = window.localStorage.getItem(localMenuCatalogStorageKey);
  if (!savedCatalog) return [];

  const parsedCatalog: unknown = JSON.parse(savedCatalog);
  if (!Array.isArray(parsedCatalog) || !parsedCatalog.every(isShopProduct)) {
    throw new Error("Saved menu catalog has an invalid format");
  }

  return parsedCatalog;
}

export function writeLocalMenuCatalog(products: ShopProduct[]) {
  window.localStorage.setItem(
    localMenuCatalogStorageKey,
    JSON.stringify(products),
  );
}
