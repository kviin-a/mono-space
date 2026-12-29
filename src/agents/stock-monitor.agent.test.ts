import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { describe, it } from "node:test";
import {
  retrySerializableTransaction,
  StockRecommendationConflictError,
} from "./stock-monitor.agent";

function conflict() {
  return new Prisma.PrismaClientKnownRequestError("conflict", {
    code: "P2034",
    clientVersion: "test",
  });
}

describe("retrySerializableTransaction", () => {
  it("retry P2034 terbatas lalu berhasil", async () => {
    let attempts = 0;
    const result = await retrySerializableTransaction(async () => {
      attempts += 1;
      if (attempts < 3) throw conflict();
      return "ok";
    });

    assert.equal(result, "ok");
    assert.equal(attempts, 3);
  });

  it("menghentikan retry setelah tiga konflik", async () => {
    let attempts = 0;
    await assert.rejects(
      retrySerializableTransaction(async () => {
        attempts += 1;
        throw conflict();
      }),
      StockRecommendationConflictError,
    );
    assert.equal(attempts, 3);
  });

  it("tidak retry error selain P2034", async () => {
    let attempts = 0;
    const error = new Error("database unavailable");
    await assert.rejects(
      retrySerializableTransaction(async () => {
        attempts += 1;
        throw error;
      }),
      error,
    );
    assert.equal(attempts, 1);
  });
});
