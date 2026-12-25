import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("verifies the matching password and rejects a different one", async () => {
    const hash = await hashPassword("test password");

    assert.equal(await verifyPassword("test password", hash), true);
    assert.equal(await verifyPassword("another password", hash), false);
  });

  it("uses a fresh salt for each hash", async () => {
    const [first, second] = await Promise.all([
      hashPassword("test password"),
      hashPassword("test password"),
    ]);

    assert.notEqual(first, second);
    assert.equal(await verifyPassword("test password", first), true);
    assert.equal(await verifyPassword("test password", second), true);
  });

  it("rejects malformed or unsupported stored hashes", async () => {
    const invalidHashes = [
      "",
      "bcrypt$32768$8$1$" + "a".repeat(32) + "$" + "b".repeat(128),
      "scrypt$16384$8$1$" + "a".repeat(32) + "$" + "b".repeat(128),
      "scrypt$32768$8$1$short$short",
      "scrypt$32768$8$1$" +
        "a".repeat(32) +
        "$" +
        "b".repeat(128) +
        "$extra",
    ];

    for (const invalidHash of invalidHashes) {
      assert.equal(await verifyPassword("test password", invalidHash), false);
    }
  });
});
