import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isActiveOwnerAccount,
  isPendingPurchaseConfirmation,
} from "./terminal-confirmation";

describe("isActiveOwnerAccount", () => {
  it("only accepts active owner accounts", () => {
    assert.equal(isActiveOwnerAccount({ role: "OWNER", is_active: true }), true);
    assert.equal(isActiveOwnerAccount({ role: "OWNER", is_active: false }), false);
    assert.equal(isActiveOwnerAccount({ role: "STAFF", is_active: true }), false);
    assert.equal(isActiveOwnerAccount(null), false);
  });
});

describe("isPendingPurchaseConfirmation", () => {
  it("accepts only the explicit pending-approval confirmation phrase", () => {
    assert.equal(
      isPendingPurchaseConfirmation("BUAT PENDING APPROVAL"),
      true,
    );
    assert.equal(
      isPendingPurchaseConfirmation("  buat pending approval  "),
      true,
    );
    assert.equal(isPendingPurchaseConfirmation("buat"), false);
    assert.equal(isPendingPurchaseConfirmation("approve"), false);
  });
});
