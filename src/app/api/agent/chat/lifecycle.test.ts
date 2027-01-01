import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRunFinishGuard } from "./lifecycle";

describe("Chat Agent Run finish guard", () => {
  it("finishes exactly once", async () => {
    const calls: Array<{
      status: string;
      summary?: string | null;
    }> = [];
    const finish = async (
      _runId: bigint,
      input: {
        status: "SUCCESS" | "FAILED" | "CANCELLED";
        summary?: string | null;
      },
    ) => {
      calls.push(input);
    };
    const finishRun = createRunFinishGuard(BigInt(1), finish);

    await finishRun({ status: "SUCCESS", summary: "Selesai" });
    await finishRun({
      status: "FAILED",
      errorCode: "AI_STREAM_ERROR",
    });
    await finishRun({ status: "CANCELLED" });

    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.status, "SUCCESS");
  });

  it("does nothing when run creation failed", async () => {
    let calls = 0;
    const finishRun = createRunFinishGuard(null, async () => {
      calls += 1;
    });
    await finishRun({ status: "FAILED" });
    assert.equal(calls, 0);
  });

  it("fail-open does not throw when finish persistence fails", async () => {
    const finishRun = createRunFinishGuard(BigInt(1), async () => {
      throw new Error("password=secret");
    });
    await assert.doesNotReject(
      finishRun({ status: "FAILED", errorCode: "AI_PROVIDER_ERROR" }),
    );
  });
});
