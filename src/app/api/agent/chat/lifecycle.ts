import {
  finishAgentRun,
  failOpenAgentPersistence,
  type AgentPersistenceDatabase,
} from "@/services/agent-run.service";
import { safeAgentPersistenceError } from "@/lib/agent-trace-sanitizer";

type FinishStatus = "SUCCESS" | "FAILED" | "CANCELLED";

type FinishInput = {
  status: FinishStatus;
  summary?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  partialSuccess?: boolean;
  createdRecommendation?: boolean;
};

type FinishAgentRun = (
  runId: bigint,
  input: FinishInput,
  database?: AgentPersistenceDatabase,
) => Promise<unknown>;

type SaveAssistantMessage = (
  userId: bigint,
  conversationId: string,
  content: string,
) => Promise<boolean>;

type GeminiFinishEvent = {
  finishReason: string;
  text: string;
};

export function createRunFinishGuard(
  runId: bigint | null,
  finish: FinishAgentRun = finishAgentRun,
) {
  let attempted = false;

  return async (input: FinishInput) => {
    if (!runId || attempted) {
      return;
    }

    attempted = true;
    await failOpenAgentPersistence(
      () => finish(runId, input),
      "Agent Run finish persistence failed",
    );
  };
}

export async function completeGeminiChatFinish({
  event,
  userId,
  conversationId,
  saveAssistantMessage,
  finishRun,
  logger = console,
}: {
  event: GeminiFinishEvent;
  userId: bigint;
  conversationId: string;
  saveAssistantMessage: SaveAssistantMessage;
  finishRun: (input: FinishInput) => Promise<void>;
  logger?: Pick<Console, "error">;
}) {
  if (event.finishReason === "error" || !event.text.trim()) {
    await finishRun({
      status: "FAILED",
      errorCode:
        event.finishReason === "error"
          ? "AI_STREAM_ERROR"
          : "EMPTY_RESPONSE",
      errorMessage:
        event.finishReason === "error"
          ? "Gemini gagal menyelesaikan stream"
          : "Gemini mengembalikan jawaban kosong",
    });
    return;
  }

  let saved: boolean;
  try {
    saved = await saveAssistantMessage(
      userId,
      conversationId,
      event.text,
    );
  } catch (error) {
    try {
      logger.error(
        "MONO SPACE AI: assistant persistence failed.",
        safeAgentPersistenceError(error),
      );
    } catch {
      // Logger failure must not change the run lifecycle.
    }

    await finishRun({
      status: "FAILED",
      errorCode: "ASSISTANT_STORAGE_FAILED",
      errorMessage:
        "Jawaban Gemini berhasil dibuat tetapi gagal disimpan.",
    });
    return;
  }

  if (!saved) {
    try {
      logger.error(
        "MONO SPACE AI: assistant message not saved.",
        { conversationId },
      );
    } catch {
      // Logger failure must not change the run lifecycle.
    }

    await finishRun({
      status: "FAILED",
      errorCode: "ASSISTANT_STORAGE_FAILED",
      errorMessage:
        "Jawaban Gemini berhasil dibuat tetapi gagal disimpan.",
    });
    return;
  }

  await finishRun({
    status: "SUCCESS",
    summary: event.text,
  });
}
