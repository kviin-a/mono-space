import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  safeAgentPersistenceError,
  sanitizeAgentTraceInput,
  sanitizeAgentTraceText,
} from "@/lib/agent-trace-sanitizer";

type AgentRunStatus = "RUNNING" | "SUCCESS" | "FAILED" | "CANCELLED";
type AgentToolTraceStatus = "RUNNING" | "SUCCESS" | "FAILED" | "CANCELLED";
type AgentExecutionType = "CHAT" | "ANALYZE" | "FAST_PATH";
type AgentPlanStepStatus =
  | "PENDING"
  | "RUNNING"
  | "SUCCESS"
  | "FAILED"
  | "SKIPPED"
  | "CANCELLED";

export type AgentPersistenceDatabase = Pick<
  typeof prisma,
  | "agent_runs"
  | "agent_tool_traces"
  | "agent_task_plans"
  | "agent_task_plan_steps"
> & {
  $transaction: typeof prisma.$transaction;
};

export class AgentRunPersistenceError extends Error {
  constructor(
    readonly code:
      | "RUN_NOT_FOUND"
      | "RUN_TERMINAL"
      | "TRACE_NOT_FOUND"
      | "TRACE_TERMINAL"
      | "PLAN_NOT_FOUND"
      | "STEP_NOT_FOUND"
      | "STEP_TERMINAL"
      | "STEP_TRANSITION_INVALID",
    message: string,
  ) {
    super(message);
    this.name = "AgentRunPersistenceError";
  }
}

type AgentRunInput = {
  userId: bigint;
  conversationId?: bigint | null;
  executionType: AgentExecutionType;
  requestText: string;
  modelId?: string | null;
};

type FinishAgentRunInput = {
  status: Exclude<AgentRunStatus, "RUNNING">;
  summary?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  partialSuccess?: boolean;
  createdRecommendation?: boolean;
  finishedAt?: Date;
};

type CreateToolTraceInput = {
  runId: bigint;
  toolName: string;
  inputSafe?: unknown;
};

type FinishToolTraceInput = {
  status: Exclude<AgentToolTraceStatus, "RUNNING">;
  outputSummary?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  finishedAt?: Date;
};

type CreateTaskPlanInput = {
  runId: bigint;
  reason?: string | null;
  steps: string[];
};

type UpdatePlanStepInput = {
  stepId: bigint;
  status: AgentPlanStepStatus;
  updatedAt?: Date;
};

function durationMs(startedAt: Date, finishedAt: Date) {
  return Math.max(0, finishedAt.getTime() - startedAt.getTime());
}

function isTerminalRun(status: string) {
  return status !== "RUNNING";
}

function isTerminalTrace(status: string) {
  return status !== "RUNNING";
}

function isTerminalStep(status: string) {
  return status !== "PENDING" && status !== "RUNNING";
}

async function lockRun(database: Prisma.TransactionClient, runId: bigint) {
  const locked = await database.agent_runs.updateMany({
    where: { id: runId, status: "RUNNING" },
    data: { updated_at: new Date() },
  });

  if (locked.count === 1) {
    return;
  }

  const run = await database.agent_runs.findUnique({
    where: { id: runId },
    select: { status: true },
  });

  if (!run) {
    throw new AgentRunPersistenceError(
      "RUN_NOT_FOUND",
      "Agent Run tidak ditemukan",
    );
  }

  throw new AgentRunPersistenceError(
    "RUN_TERMINAL",
    "Agent Run sudah selesai dan tidak dapat menerima trace atau plan baru",
  );
}

export async function createAgentRun(
  input: AgentRunInput,
  database: AgentPersistenceDatabase = prisma,
) {
  return database.agent_runs.create({
    data: {
      user_id: input.userId,
      conversation_id: input.conversationId ?? null,
      execution_type: input.executionType,
      request_text: sanitizeAgentTraceText(input.requestText),
      model_id: input.modelId?.trim() || null,
      status: "RUNNING",
    },
  });
}

export async function finishAgentRun(
  runId: bigint,
  input: FinishAgentRunInput,
  database: AgentPersistenceDatabase = prisma,
) {
  const finishedAt = input.finishedAt ?? new Date();
  const run = await database.agent_runs.findUnique({
    where: { id: runId },
    select: { id: true, status: true, started_at: true },
  });

  if (!run) {
    throw new AgentRunPersistenceError(
      "RUN_NOT_FOUND",
      "Agent Run tidak ditemukan",
    );
  }

  if (isTerminalRun(run.status)) {
    throw new AgentRunPersistenceError(
      "RUN_TERMINAL",
      "Agent Run sudah selesai dan tidak dapat diubah kembali",
    );
  }

  const updated = await database.agent_runs.updateMany({
    where: { id: runId, status: "RUNNING" },
    data: {
      status: input.status,
      summary:
        input.summary === undefined
          ? undefined
          : input.summary === null
            ? null
            : sanitizeAgentTraceText(input.summary),
      error_code:
        input.errorCode === undefined ||
        input.errorCode === null ||
        input.errorCode.trim() === ""
          ? null
          : sanitizeAgentTraceText(input.errorCode).slice(0, 80),
      error_message:
        input.errorMessage === undefined
          ? undefined
          : input.errorMessage === null
            ? null
            : sanitizeAgentTraceText(input.errorMessage),
      partial_success: input.partialSuccess ?? false,
      created_recommendation: input.createdRecommendation ?? false,
      finished_at: finishedAt,
      duration_ms: durationMs(run.started_at, finishedAt),
      updated_at: finishedAt,
    },
  });

  if (updated.count !== 1) {
    throw new AgentRunPersistenceError(
      "RUN_TERMINAL",
      "Agent Run sudah selesai oleh permintaan lain",
    );
  }

  return database.agent_runs.findUniqueOrThrow({
    where: { id: runId },
  });
}

export async function updateAgentRunHeartbeat(
  runId: bigint,
  heartbeatAt = new Date(),
  database: AgentPersistenceDatabase = prisma,
) {
  const updated = await database.agent_runs.updateMany({
    where: { id: runId, status: "RUNNING" },
    data: {
      heartbeat_at: heartbeatAt,
      updated_at: heartbeatAt,
    },
  });

  if (updated.count !== 1) {
    const run = await database.agent_runs.findUnique({
      where: { id: runId },
      select: { id: true },
    });
    if (!run) {
      throw new AgentRunPersistenceError(
        "RUN_NOT_FOUND",
        "Agent Run tidak ditemukan",
      );
    }
    throw new AgentRunPersistenceError(
      "RUN_TERMINAL",
      "Agent Run sudah selesai",
    );
  }

  return true;
}

export async function createAgentToolTrace(
  input: CreateToolTraceInput,
  database: AgentPersistenceDatabase = prisma,
) {
  return database.$transaction(async (transaction) => {
    try {
      await lockRun(transaction, input.runId);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      ) {
        throw new AgentRunPersistenceError(
          "RUN_NOT_FOUND",
          "Agent Run tidak ditemukan",
        );
      }
      throw error;
    }

    const maxSequence =
      await transaction.agent_tool_traces.aggregate({
        where: { run_id: input.runId },
        _max: { sequence: true },
      });

    return transaction.agent_tool_traces.create({
      data: {
        run_id: input.runId,
        sequence: (maxSequence._max.sequence ?? 0) + 1,
        tool_name: input.toolName.trim().slice(0, 80),
        input_safe:
          input.inputSafe === undefined
            ? Prisma.DbNull
            : sanitizeAgentTraceInput(input.inputSafe),
        status: "RUNNING",
      },
    });
  });
}

export async function finishAgentToolTrace(
  traceId: bigint,
  input: FinishToolTraceInput,
  database: AgentPersistenceDatabase = prisma,
) {
  const trace = await database.agent_tool_traces.findUnique({
    where: { id: traceId },
    select: { id: true, status: true, started_at: true },
  });

  if (!trace) {
    throw new AgentRunPersistenceError(
      "TRACE_NOT_FOUND",
      "Tool trace tidak ditemukan",
    );
  }

  if (isTerminalTrace(trace.status)) {
    throw new AgentRunPersistenceError(
      "TRACE_TERMINAL",
      "Tool trace sudah selesai dan tidak dapat diselesaikan ulang",
    );
  }

  const finishedAt = input.finishedAt ?? new Date();
  const updated = await database.agent_tool_traces.updateMany({
    where: { id: traceId, status: "RUNNING" },
    data: {
      status: input.status,
      output_summary:
        input.outputSummary === undefined
          ? undefined
          : input.outputSummary === null
            ? null
            : sanitizeAgentTraceText(input.outputSummary),
      error_code:
        input.errorCode === undefined ||
        input.errorCode === null ||
        input.errorCode.trim() === ""
          ? null
          : sanitizeAgentTraceText(input.errorCode).slice(0, 80),
      error_message:
        input.errorMessage === undefined
          ? undefined
          : input.errorMessage === null
            ? null
            : sanitizeAgentTraceText(input.errorMessage),
      finished_at: finishedAt,
      duration_ms: durationMs(trace.started_at, finishedAt),
      updated_at: finishedAt,
    },
  });

  if (updated.count !== 1) {
    throw new AgentRunPersistenceError(
      "TRACE_TERMINAL",
      "Tool trace sudah selesai oleh permintaan lain",
    );
  }

  return database.agent_tool_traces.findUniqueOrThrow({
    where: { id: traceId },
  });
}

export async function createAgentTaskPlan(
  input: CreateTaskPlanInput,
  database: AgentPersistenceDatabase = prisma,
) {
  return database.$transaction(async (transaction) => {
    try {
      await lockRun(transaction, input.runId);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      ) {
        throw new AgentRunPersistenceError(
          "RUN_NOT_FOUND",
          "Agent Run tidak ditemukan",
        );
      }
      throw error;
    }

    const maxRevision = await transaction.agent_task_plans.aggregate({
      where: { run_id: input.runId },
      _max: { revision: true },
    });

    return transaction.agent_task_plans.create({
      data: {
        run_id: input.runId,
        revision: (maxRevision._max.revision ?? 0) + 1,
        reason:
          input.reason === undefined || input.reason === null
            ? null
            : sanitizeAgentTraceText(input.reason),
        agent_task_plan_steps: {
          create: input.steps.map((step, index) => ({
            sequence: index + 1,
            step_text: sanitizeAgentTraceText(step).slice(0, 120),
            status: "PENDING",
          })),
        },
      },
      include: {
        agent_task_plan_steps: {
          orderBy: { sequence: "asc" },
        },
      },
    });
  });
}

export async function updateAgentTaskPlanStep(
  input: UpdatePlanStepInput,
  database: AgentPersistenceDatabase = prisma,
) {
  const step = await database.agent_task_plan_steps.findUnique({
    where: { id: input.stepId },
    select: { id: true, status: true, started_at: true },
  });

  if (!step) {
    throw new AgentRunPersistenceError(
      "STEP_NOT_FOUND",
      "Plan step tidak ditemukan",
    );
  }

  if (isTerminalStep(step.status)) {
    throw new AgentRunPersistenceError(
      "STEP_TERMINAL",
      "Plan step sudah terminal",
    );
  }

  const validTransitions: Record<
    "PENDING" | "RUNNING",
    readonly AgentPlanStepStatus[]
  > = {
    PENDING: ["RUNNING", "SKIPPED", "CANCELLED"],
    RUNNING: ["SUCCESS", "FAILED", "CANCELLED"],
  };

  if (
    !validTransitions[step.status as "PENDING" | "RUNNING"].includes(
      input.status,
    )
  ) {
    throw new AgentRunPersistenceError(
      "STEP_TRANSITION_INVALID",
      `Transisi plan step dari ${step.status} ke ${input.status} tidak valid`,
    );
  }

  const updatedAt = input.updatedAt ?? new Date();
  const isTargetTerminal =
    input.status !== "PENDING" && input.status !== "RUNNING";
  const startedAt = step.started_at ?? updatedAt;
  const startsNow = input.status === "RUNNING";
  const isPendingCancellation =
    step.status === "PENDING" &&
    (input.status === "SKIPPED" || input.status === "CANCELLED");

  const updated = await database.agent_task_plan_steps.updateMany({
    where: { id: input.stepId, status: step.status },
    data: {
      status: input.status,
      started_at:
        startsNow || (isTargetTerminal && !isPendingCancellation)
          ? startedAt
          : undefined,
      finished_at: isTargetTerminal ? updatedAt : null,
      duration_ms:
        isTargetTerminal && !isPendingCancellation
          ? durationMs(startedAt, updatedAt)
          : undefined,
      updated_at: updatedAt,
    },
  });

  if (updated.count !== 1) {
    throw new AgentRunPersistenceError(
      "STEP_TERMINAL",
      "Plan step sudah diubah oleh permintaan lain",
    );
  }

  return database.agent_task_plan_steps.findUniqueOrThrow({
    where: { id: input.stepId },
  });
}

export async function failOpenAgentPersistence<T>(
  operation: () => Promise<T>,
  context: string,
  logger: Pick<Console, "error"> = console,
): Promise<T | null> {
  try {
    return await operation();
  } catch (error) {
    try {
      logger.error(context, safeAgentPersistenceError(error));
    } catch {
      // Logger failure must not turn a fail-open persistence error into a throw.
    }
    return null;
  }
}
