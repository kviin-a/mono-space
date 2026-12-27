
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createMonoSpaceAgentTools } from "./mono-space.agent";

describe("Mono Space Agent RBAC", () => {
  it("OWNER mendapatkan tools rekomendasi", () => {
    const result = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
    });

    assert.ok("preview_recommendations" in result.tools);
    assert.ok("create_recommendations" in result.tools);
  });

  it("STAFF tidak mendapatkan tools rekomendasi", () => {
    const result = createMonoSpaceAgentTools({
      userId: BigInt(2),
      role: "STAFF",
    });

    assert.ok(!("preview_recommendations" in result.tools));
    assert.ok(!("create_recommendations" in result.tools));
  });

  it("STAFF tetap mendapatkan tools operasional", () => {
    const result = createMonoSpaceAgentTools({
      userId: BigInt(2),
      role: "STAFF",
    });

    assert.ok("get_stock_snapshot" in result.tools);
    assert.ok("get_sales_by_day" in result.tools);
    assert.ok("get_ingredient_usage" in result.tools);
  });
});
