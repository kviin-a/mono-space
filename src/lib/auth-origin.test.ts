import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateRequestOrigin } from "./auth";

async function withAppOrigin(
  origin: string | undefined,
  action: () => void | Promise<void>,
) {
  const previousOrigin = process.env.APP_ORIGIN;

  if (origin === undefined) {
    delete process.env.APP_ORIGIN;
  } else {
    process.env.APP_ORIGIN = origin;
  }

  try {
    await action();
  } finally {
    if (previousOrigin === undefined) {
      delete process.env.APP_ORIGIN;
    } else {
      process.env.APP_ORIGIN = previousOrigin;
    }
  }
}

function postRequest(origin: string) {
  return new Request("http://localhost:3000/api/test", {
    method: "POST",
    headers: { origin },
  });
}

describe("request origin validation", () => {
  it("accepts a request from the configured development origin", async () => {
    await withAppOrigin("http://localhost:3000", () => {
      assert.equal(
        validateRequestOrigin(postRequest("http://localhost:3000")),
        null,
      );
    });
  });

  it("accepts the production origin configured by the environment", async () => {
    await withAppOrigin("https://app.example.com", () => {
      assert.equal(
        validateRequestOrigin(postRequest("https://app.example.com")),
        null,
      );
    });
  });

  it("rejects requests from a different origin", async () => {
    await withAppOrigin("http://localhost:3000", async () => {
      const response = validateRequestOrigin(
        postRequest("https://attacker.example"),
      );

      assert.ok(response);
      assert.equal(response.status, 403);
      assert.equal((await response.json()).error.code, "INVALID_ORIGIN");
    });
  });

  it("returns an explicit configuration error when APP_ORIGIN is missing or invalid", async () => {
    for (const configuredOrigin of [undefined, "not-an-origin"]) {
      await withAppOrigin(configuredOrigin, async () => {
        const response = validateRequestOrigin(
          postRequest("http://localhost:3000"),
        );

        assert.ok(response);
        assert.equal(response.status, 500);
        assert.deepEqual(await response.json(), {
          success: false,
          error: {
            code: "ORIGIN_CONFIGURATION_ERROR",
            message: "Konfigurasi keamanan server belum benar",
          },
        });
      });
    }
  });
});
