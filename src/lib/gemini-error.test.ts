import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { APICallError, RetryError } from "ai";
import {
  getGeminiErrorResponse,
  getSafeGeminiErrorMessage,
} from "./gemini-error";

function providerError(statusCode: number, responseHeaders?: Record<string, string>) {
  return new APICallError({
    message: "provider failure",
    url: "https://example.test/generate",
    requestBodyValues: {},
    statusCode,
    responseHeaders,
    responseBody: "provider details must not be exposed",
  });
}

describe("getGeminiErrorResponse", () => {
  it("maps rate limits and preserves a safe retry hint", () => {
    assert.deepEqual(
      getGeminiErrorResponse(
        providerError(429, { "Retry-After": "60" }),
      ),
      {
        status: 429,
        code: "AI_RATE_LIMITED",
        message:
          "Kuota Gemini terlampaui. Tunggu hingga kuota pulih atau periksa batas di Google AI Studio.",
        retryAfter: "60",
      },
    );
  });

  it("maps rate limits wrapped by the AI SDK retry error", () => {
    const retryError = new RetryError({
      message: "all retries failed",
      reason: "maxRetriesExceeded",
      errors: [providerError(429)],
    });

    assert.equal(getGeminiErrorResponse(retryError).status, 429);
    assert.equal(getGeminiErrorResponse(retryError).code, "AI_RATE_LIMITED");
  });

  it("maps invalid provider credentials without exposing provider details", () => {
    const response = getGeminiErrorResponse(providerError(403));

    assert.equal(response.status, 503);
    assert.equal(response.code, "AI_PROVIDER_AUTH_ERROR");
    assert.equal(
      JSON.stringify(response).includes("provider details"),
      false,
    );
  });

  it("returns a generic provider error for unrelated failures", () => {
    assert.equal(
      getGeminiErrorResponse(new Error("internal details")).status,
      502,
    );
  });
});

describe("getSafeGeminiErrorMessage", () => {
  it("redacts keys and database credentials and limits diagnostic length", () => {
    const message = getSafeGeminiErrorMessage(
      new Error(
        "failed https://example.test/?key=AIzaSy0123456789012345678901234567890 " +
          "mysql://user:password@localhost:3307/database " +
          "x".repeat(300),
      ),
    );

    assert.equal(message.includes("AIzaSy"), false);
    assert.equal(message.includes("user:password"), false);
    assert.equal(message.length, 240);
  });
});
