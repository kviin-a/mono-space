import {
  finishAgentRun,
  failOpenAgentPersistence,
  type AgentPersistenceDatabase,
} from "@/services/agent-run.service";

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
