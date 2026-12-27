import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getClientIp } from "./api-rate-limit";

function request(headers: Record<string, string>) {
  return new Request("http://localhost:3000/api/shop/chat", {
    method: "POST",
    headers,
  });
}

describe("getClientIp", () => {
  it("does not trust forwarding headers without a trusted proxy secret", () => {
    assert.equal(
      getClientIp(request({
        "x-real-ip": "203.0.113.10",
        "x-forwarded-for": "198.51.100.20",
      })),
      "unknown",
    );
  });

  it("rejects a spoofed trusted proxy secret", () => {
    process.env.TRUSTED_PROXY_SHARED_SECRET = "trusted-secret";
    try {
      assert.equal(
        getClientIp(request({
          "x-mono-space-proxy-secret": "spoofed",
          "x-mono-space-client-ip": "203.0.113.10",
        })),
        "unknown",
      );
    } finally {
      delete process.env.TRUSTED_PROXY_SHARED_SECRET;
    }
  });

  it("accepts one valid IPv4 or IPv6 address behind the trusted proxy", () => {
    process.env.TRUSTED_PROXY_SHARED_SECRET = "trusted-secret";
    try {
      assert.equal(
        getClientIp(request({
          "x-mono-space-proxy-secret": "trusted-secret",
          "x-mono-space-client-ip": "203.0.113.10",
        })),
        "203.0.113.10",
      );
      assert.equal(
        getClientIp(request({
          "x-mono-space-proxy-secret": "trusted-secret",
          "x-mono-space-client-ip": "2001:db8::10",
        })),
        "2001:db8::10",
      );
    } finally {
      delete process.env.TRUSTED_PROXY_SHARED_SECRET;
    }
  });

  it("rejects malformed and ambiguous forwarding values", () => {
    process.env.TRUSTED_PROXY_SHARED_SECRET = "trusted-secret";
    try {
      for (const value of ["", "not-an-ip", "10.0.0.1, 10.0.0.2"]) {
        assert.equal(
          getClientIp(request({
            "x-mono-space-proxy-secret": "trusted-secret",
            "x-mono-space-client-ip": value,
            "x-forwarded-for": value,
          })),
          "unknown",
        );
      }
    } finally {
      delete process.env.TRUSTED_PROXY_SHARED_SECRET;
    }
  });

  it("uses a fail-closed policy for unknown IP identities", () => {
    delete process.env.TRUSTED_PROXY_SHARED_SECRET;
    assert.equal(getClientIp(request({
      "x-real-ip": "203.0.113.10",
    })), "unknown");
  });
});