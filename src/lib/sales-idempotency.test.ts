import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clearSalesIdempotencyKey,
  endSalesSubmit,
  formFingerprint,
  resolveSalesIdempotencyKey,
  tryBeginSalesSubmit,
  type SalesIdempotencyState,
} from "./sales-idempotency";

const payload = {
  paymentMethod: "CASH",
  notes: "",
  items: [{ menuItemId: "1", quantity: 2 }],
};

describe("sales idempotency", () => {
  it("reuses the key for an identical payload retry", () => {
    const fingerprint = formFingerprint(payload);
    let generated = 0;
    const createKey = () => `key-${++generated}`;
    const first = resolveSalesIdempotencyKey(null, fingerprint, createKey);
    const retry = resolveSalesIdempotencyKey(first, fingerprint, createKey);

    assert.equal(retry.key, first.key);
    assert.equal(generated, 1);
  });

  it("creates a new key when payload fields change", () => {
    const first = resolveSalesIdempotencyKey(
      null,
      formFingerprint(payload),
      () => "key-1",
    );

    for (const changed of [
      { ...payload, paymentMethod: "QRIS" },
      { ...payload, notes: "new note" },
      { ...payload, items: [{ menuItemId: "1", quantity: 3 }] },
      { ...payload, items: [{ menuItemId: "2", quantity: 2 }] },
    ]) {
      const next = resolveSalesIdempotencyKey(
        first,
        formFingerprint(changed),
        () => "key-2",
      );
      assert.equal(next.key, "key-2");
      assert.notEqual(next.fingerprint, first.fingerprint);
    }
  });

  it("preserves the key across network-error retries", () => {
    const state = resolveSalesIdempotencyKey(
      null,
      formFingerprint(payload),
      () => "network-key",
    );
    const networkErrorRetry = resolveSalesIdempotencyKey(
      state,
      formFingerprint(payload),
      () => "unexpected-new-key",
    );

    assert.equal(networkErrorRetry.key, "network-key");
  });

  it("clears the key after a successful submission", () => {
    const state: SalesIdempotencyState = {
      key: "successful-key",
      fingerprint: formFingerprint(payload),
    };
    assert.ok(state);
    assert.equal(clearSalesIdempotencyKey(), null);
  });

  it("uses a synchronous lock to reject a double submit", () => {
    const lock = { current: false };
    assert.equal(tryBeginSalesSubmit(lock), true);
    assert.equal(tryBeginSalesSubmit(lock), false);
    endSalesSubmit(lock);
    assert.equal(tryBeginSalesSubmit(lock), true);
  });
});
