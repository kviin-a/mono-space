import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readBoundedForm } from "./request-json";

describe("readBoundedForm", () => {
  it("parses a bounded urlencoded form body", async () => {
    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "email=user%40example.test&password=secret",
    });

    const result = await readBoundedForm(request, 16_384);
    assert.equal(result.type, "success");
    if (result.type === "success") {
      assert.equal(result.value.get("email"), "user@example.test");
      assert.equal(result.value.get("password"), "secret");
    }
  });

  it("rejects a streaming urlencoded body over the limit", async () => {
    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "email=" + "a".repeat(16_385),
    });

    const result = await readBoundedForm(request, 16_384);
    assert.equal(result.type, "too_large");
  });

  it("rejects declared content length over the limit", async () => {
    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "content-length": "16385",
      },
      body: "email=x",
    });

    const result = await readBoundedForm(request, 16_384);
    assert.equal(result.type, "too_large");
  });
});