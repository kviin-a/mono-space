import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  localMenuCatalogStorageKey,
  readLocalMenuCatalog,
  writeLocalMenuCatalog,
} from "./local-menu-catalog";
import type { ShopProduct } from "./shop-data";

let storedValue: string | null;
let originalWindow: PropertyDescriptor | undefined;

const testProduct: ShopProduct = {
  slug: "iced-vanilla-latte",
  name: "Iced Vanilla Latte",
  description: "Vanilla and espresso over ice.",
  shortDescription: "Vanilla latte",
  category: "Coffee",
  price: 28000,
  image: "data:image/webp;base64,dGVzdA==",
  available: true,
  featured: true,
};

beforeEach(() => {
  storedValue = null;
  originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) =>
          key === localMenuCatalogStorageKey ? storedValue : null,
        setItem: (key: string, value: string) => {
          if (key !== localMenuCatalogStorageKey) {
            throw new Error(`Unexpected storage key: ${key}`);
          }
          storedValue = value;
        },
      },
    },
  });
});

afterEach(() => {
  if (originalWindow) {
    Object.defineProperty(globalThis, "window", originalWindow);
  } else {
    Reflect.deleteProperty(globalThis, "window");
  }
});

describe("local menu catalog", () => {
  it("returns an empty catalog when nothing is saved", () => {
    assert.deepEqual(readLocalMenuCatalog(), []);
  });

  it("writes and restores valid menu products", () => {
    writeLocalMenuCatalog([testProduct]);

    assert.deepEqual(readLocalMenuCatalog(), [testProduct]);
  });

  it("rejects malformed saved catalog data", () => {
    storedValue = "{not json";
    assert.throws(() => readLocalMenuCatalog());

    storedValue = JSON.stringify([{ slug: "incomplete" }]);
    assert.throws(() => readLocalMenuCatalog(), /invalid format/i);
  });
});
