import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readBoundedForm, readBoundedJson } from "./request-json";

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

describe("readBoundedJson", () => {
  it("parses JSON below the limit", async () => {
    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "user@example.test", password: "secret" }),
    });
    const result = await readBoundedJson(request, 16_384);
    assert.equal(result.type, "success");
  });

  it("rejects JSON above the limit", async () => {
    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "user@example.test", password: "x".repeat(16_385) }),
    });
    const result = await readBoundedJson(request, 16_384);
    assert.equal(result.type, "too_large");
  });

  it("rejects streamed JSON over the limit without reading the remainder", async () => {
    let pulls = 0;
    let cancelCalled = false;
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        if (pulls <= 3) {
          controller.enqueue(encoder.encode("x".repeat(8_192)));
        } else {
          controller.close();
        }
      },
      cancel() {
        cancelCalled = true;
      },
    });
    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      body: stream,
      duplex: "half",
    } as RequestInit);

    const result = await readBoundedJson(request, 16_384);
    assert.equal(result.type, "too_large");
    assert.ok(pulls < 5);
    assert.equal(cancelCalled, true);
  });

  it("rejects streamed form over the limit without reading the remainder", async () => {
    let pulls = 0;
    let cancelCalled = false;
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        if (pulls <= 3) {
          controller.enqueue(encoder.encode("x".repeat(8_192)));
        } else {
          controller.close();
        }
      },
      cancel() {
        cancelCalled = true;
      },
    });
    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: stream,
      duplex: "half",
    } as RequestInit);

    const result = await readBoundedForm(request, 16_384);
    assert.equal(result.type, "too_large");
    assert.ok(pulls < 5);
    assert.equal(cancelCalled, true);
  });
});