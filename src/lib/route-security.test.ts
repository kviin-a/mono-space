import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { resolve } from "node:path";

function routeSource(relativePath: string) {
  return readFileSync(
    resolve(process.cwd(), relativePath),
    "utf8",
  );
}

describe("critical route security guard wiring", () => {
  it("requires authenticated sessions and OWNER checks for privileged routes", () => {
    const routes = [
      "src/app/api/suppliers/route.ts",
      "src/app/api/suppliers/[id]/route.ts",
      "src/app/api/ingredients/route.ts",
      "src/app/api/ingredients/[id]/route.ts",
      "src/app/api/menu-items/route.ts",
      "src/app/api/menu-items/[id]/route.ts",
      "src/app/api/purchases/[id]/receive/route.ts",
      "src/app/api/agent/approve/route.ts",
    ];

    for (const route of routes) {
      const source = routeSource(route);
      assert.match(
        source,
        /requireAuthenticatedUser/,
        `${route} must use session authentication`,
      );
      assert.match(
        source,
        /OWNER/,
        `${route} must contain an OWNER authorization check`,
      );
    }
  });

  it("keeps STAFF restrictions explicit in purchase and AI review routes", () => {
    const receive = routeSource(
      "src/app/api/purchases/[id]/receive/route.ts",
    );
    const approve = routeSource("src/app/api/agent/approve/route.ts");

    assert.match(receive, /Hanya OWNER yang dapat menerima pembelian/);
    assert.match(approve, /Hanya owner yang dapat meninjau rekomendasi/);
  });
});
