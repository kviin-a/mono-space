import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  completeGeminiChatFinish,
  createRunFinishGuard,
} from "./lifecycle";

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

    describe("Gemini chat assistant persistence lifecycle", () => {
      it("finishes SUCCESS only after assistant message is saved", async () => {
        const calls: Array<{
          status: string;
          summary?: string | null;
        }> = [];
        const finishRun = createRunFinishGuard(BigInt(1), async (
          _runId,
          input,
        ) => {
          calls.push(input);
        });

        await completeGeminiChatFinish({
          event: {
            finishReason: "stop",
            text: "Jawaban Gemini",
          },
          userId: BigInt(1),
          conversationId: "10",
          saveAssistantMessage: async () => true,
          finishRun,
        });

        assert.deepEqual(calls, [{
          status: "SUCCESS",
          summary: "Jawaban Gemini",
        }]);
      });

      it("finishes FAILED when assistant save returns false", async () => {
        const calls: Array<{
          status: string;
          errorCode?: string | null;
        }> = [];
        const finishRun = createRunFinishGuard(BigInt(1), async (
          _runId,
          input,
        ) => {
          calls.push(input);
        });

        await completeGeminiChatFinish({
          event: {
            finishReason: "stop",
            text: "Jawaban Gemini",
          },
          userId: BigInt(1),
          conversationId: "10",
          saveAssistantMessage: async () => false,
          finishRun,
        });

        assert.deepEqual(calls, [{
          status: "FAILED",
          errorCode: "ASSISTANT_STORAGE_FAILED",
          errorMessage:
            "Jawaban Gemini berhasil dibuat tetapi gagal disimpan.",
        }]);
      });

      it("finishes FAILED when assistant save throws", async () => {
        const calls: Array<{
          status: string;
          errorCode?: string | null;
        }> = [];
        const finishRun = createRunFinishGuard(BigInt(1), async (
          _runId,
          input,
        ) => {
          calls.push(input);
        });

        await completeGeminiChatFinish({
          event: {
            finishReason: "stop",
            text: "Jawaban Gemini",
          },
          userId: BigInt(1),
          conversationId: "10",
          saveAssistantMessage: async () => {
            throw new Error("mysql://user:password@localhost/database");
          },
          finishRun,
          logger: {
            error: () => undefined,
          },
        });

        assert.deepEqual(calls, [{
          status: "FAILED",
          errorCode: "ASSISTANT_STORAGE_FAILED",
          errorMessage:
            "Jawaban Gemini berhasil dibuat tetapi gagal disimpan.",
        }]);
      });

      it("failed assistant persistence cannot be followed by SUCCESS", async () => {
        const calls: Array<{
          status: string;
          summary?: string | null;
        }> = [];
        const finishRun = createRunFinishGuard(BigInt(1), async (
          _runId,
          input,
        ) => {
          calls.push(input);
        });

        await completeGeminiChatFinish({
          event: {
            finishReason: "stop",
            text: "Jawaban Gemini",
          },
          userId: BigInt(1),
          conversationId: "10",
          saveAssistantMessage: async () => false,
          finishRun,
        });
        await finishRun({
          status: "SUCCESS",
          summary: "Jawaban Gemini",
        });

        assert.equal(calls.length, 1);
        assert.equal(calls[0]?.status, "FAILED");
      });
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
