import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createAgentRun,
  finishAgentRun,
  updateAgentRunHeartbeat,
  createAgentToolTrace,
  finishAgentToolTrace,
  createAgentTaskPlan,
  updateAgentTaskPlanStep,
  failOpenAgentPersistence,
  AgentRunPersistenceError,
  type AgentPersistenceDatabase,
} from "./agent-run.service";
import { sanitizeAgentTraceInput } from "@/lib/agent-trace-sanitizer";

function databaseFake() {
  const runs = new Map<string, {
    id: bigint;
    status: string;
    started_at: Date;
    heartbeat_at: Date | null;
  }>();
  const traces = new Map<string, {
    id: bigint;
    run_id: bigint;
    sequence: number;
    status: string;
    started_at: Date;
  }>();
  const plans = new Map<string, {
    id: bigint;
    run_id: bigint;
    revision: number;
  }>();
  const steps = new Map<string, {
    id: bigint;
    plan_id: bigint;
    sequence: number;
    status: string;
    started_at: Date | null;
  }>();

  let runId = BigInt(0);
  let traceId = BigInt(0);
  let planId = BigInt(0);
  let stepId = BigInt(0);
  let transactionQueue = Promise.resolve();

  const database = {
    agent_runs: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        runId += BigInt(1);
        const row = {
          id: runId,
          user_id: data.user_id,
          conversation_id: data.conversation_id ?? null,
          execution_type: data.execution_type,
          request_text: data.request_text,
          status: "RUNNING",
          model_id: data.model_id ?? null,
          started_at: new Date("2027-01-02T00:00:00Z"),
          finished_at: null,
          duration_ms: null,
          heartbeat_at: null,
          partial_success: false,
          created_recommendation: false,
          summary: null,
          error_code: null,
          error_message: null,
        };
        runs.set(runId.toString(), row);
        return row;
      },
      findUnique: async ({ where }: { where: { id: bigint } }) =>
        runs.get(where.id.toString()) ?? null,
      findUniqueOrThrow: async ({ where }: { where: { id: bigint } }) => {
        const row = runs.get(where.id.toString());
        if (!row) throw new Error("missing");
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: bigint; status?: string };
        data: Record<string, unknown>;
      }) => {
        const row = runs.get(where.id.toString());
        if (!row || (where.status && row.status !== where.status)) {
          return { count: 0 };
        }
        Object.assign(row, data);
        return { count: 1 };
      },
      update: async ({ where }: { where: { id: bigint } }) => {
        const row = runs.get(where.id.toString());
        if (!row) throw new Error("missing");
        return row;
      },
      aggregate: async () => ({ _max: { revision: 0 } }),
    },
    agent_tool_traces: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        traceId += BigInt(1);
        const row = {
          id: traceId,
          run_id: data.run_id as bigint,
          sequence: data.sequence as number,
          tool_name: data.tool_name,
          input_safe: data.input_safe,
          status: "RUNNING",
          started_at: new Date("2027-01-02T00:00:00Z"),
        };
        traces.set(traceId.toString(), row);
        return row;
      },
      findUnique: async ({ where }: { where: { id: bigint } }) =>
        traces.get(where.id.toString()) ?? null,
      findUniqueOrThrow: async ({ where }: { where: { id: bigint } }) => {
        const row = traces.get(where.id.toString());
        if (!row) throw new Error("missing");
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: bigint; status?: string };
        data: Record<string, unknown>;
      }) => {
        const row = traces.get(where.id.toString());
        if (!row || (where.status && row.status !== where.status)) {
          return { count: 0 };
        }
        Object.assign(row, data);
        return { count: 1 };
      },
      aggregate: async ({ where }: { where: { run_id: bigint } }) => {
        const seq = [...traces.values()]
          .filter((trace) => trace.run_id === where.run_id)
          .map((trace) => trace.sequence);
        return { _max: { sequence: seq.length ? Math.max(...seq) : null } };
      },
    },
    agent_task_plans: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        planId += BigInt(1);
        const row = {
          id: planId,
          run_id: data.run_id as bigint,
          revision: data.revision as number,
          reason: data.reason as string | null,
        };
        plans.set(planId.toString(), row);
        const createdSteps = (
          data.agent_task_plan_steps as { create: Array<Record<string, unknown>> }
        ).create.map((item, index) => {
          stepId += BigInt(1);
          const step = {
            id: stepId,
            plan_id: planId,
            sequence: (item.sequence as number) ?? index + 1,
            step_text: item.step_text as string,
            status: item.status as string,
            started_at: null,
          };
          steps.set(stepId.toString(), step);
          return step;
        });
        return { ...row, agent_task_plan_steps: createdSteps };
      },
      aggregate: async ({ where }: { where: { run_id: bigint } }) => {
        const revisions = [...plans.values()]
          .filter((plan) => plan.run_id === where.run_id)
          .map((plan) => plan.revision);
        return { _max: { revision: revisions.length ? Math.max(...revisions) : null } };
      },
    },
    agent_task_plan_steps: {
      findUnique: async ({ where }: { where: { id: bigint } }) =>
        steps.get(where.id.toString()) ?? null,
      findUniqueOrThrow: async ({ where }: { where: { id: bigint } }) => {
        const row = steps.get(where.id.toString());
        if (!row) throw new Error("missing");
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: bigint; status?: string };
        data: Record<string, unknown>;
      }) => {
        const row = steps.get(where.id.toString());
        if (!row || (where.status && row.status !== where.status)) {
          return { count: 0 };
        }
        Object.assign(row, data);
        return { count: 1 };
      },
    },
    $transaction: async (operation: (tx: unknown) => Promise<unknown>) => {
      const result = transactionQueue.then(() => operation(database));
      transactionQueue = result.then(() => undefined, () => undefined);
      return result;
    },
  };

  return database;
}

describe("Agent Run persistence", () => {
  it("creates and completes run", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "Analisis stok password=secret",
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(run.status, "RUNNING");
    assert.equal(run.request_text.includes("secret"), false);

    const finished = await finishAgentRun(run.id, {
      status: "SUCCESS",
      summary: "Selesai",
      partialSuccess: true,
      createdRecommendation: true,
      finishedAt: new Date("2027-01-02T00:00:05Z"),
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(finished.status, "SUCCESS");
    assert.equal(finished.duration_ms, 5_000);
    assert.equal(finished.partial_success, true);
    assert.equal(finished.created_recommendation, true);
  });

  it("sanitizes error code and limits to 80 characters", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "Analisis",
    }, database as unknown as AgentPersistenceDatabase);
    const finished = await finishAgentRun(run.id, {
      status: "FAILED",
      errorCode: "X".repeat(100),
      finishedAt: new Date("2027-01-02T00:00:01Z"),
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(finished.error_code?.length, 80);
  });

  it("sanitizes sensitive error code", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "Analisis",
    }, database as unknown as AgentPersistenceDatabase);
    const finished = await finishAgentRun(run.id, {
      status: "FAILED",
      errorCode: "password=secret",
      finishedAt: new Date("2027-01-02T00:00:01Z"),
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(finished.error_code?.includes("secret"), false);
  });

  it("failed and cancelled runs are terminal", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "ANALYZE",
      requestText: "Analisis",
    }, database as unknown as AgentPersistenceDatabase);
    await finishAgentRun(run.id, {
      status: "FAILED",
      errorCode: "AI_PROVIDER_ERROR",
      errorMessage: "provider failed",
    }, database as unknown as AgentPersistenceDatabase);
    await assert.rejects(
      finishAgentRun(run.id, { status: "CANCELLED" }, database as unknown as AgentPersistenceDatabase),
      (error: unknown) =>
        error instanceof AgentRunPersistenceError &&
        error.code === "RUN_TERMINAL",
    );

    const cancelledRun = await createAgentRun({
      userId: BigInt(1),
      executionType: "ANALYZE",
      requestText: "Batalkan",
    }, database as unknown as AgentPersistenceDatabase);
    const cancelled = await finishAgentRun(cancelledRun.id, {
      status: "CANCELLED",
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(cancelled.status, "CANCELLED");
  });

  it("heartbeat updates running run", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "FAST_PATH",
      requestText: "stok",
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(await updateAgentRunHeartbeat(
      run.id,
      new Date("2027-01-02T00:00:01Z"),
      database as unknown as AgentPersistenceDatabase,
    ), true);
  });
});

describe("Tool trace persistence", () => {
  it("creates sequence and completes trace", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "stok",
    }, database as unknown as AgentPersistenceDatabase);
    const trace = await createAgentToolTrace({
      runId: run.id,
      toolName: "get_stock_snapshot",
      inputSafe: { password: "secret", query: "stok" },
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(trace.sequence, 1);
    assert.deepEqual(trace.input_safe, {
      password: "[REDACTED]",
      query: "stok",
    });

    it("rejects trace on terminal run", async () => {
      const database = databaseFake();
      const run = await createAgentRun({
        userId: BigInt(1),
        executionType: "CHAT",
        requestText: "stok",
      }, database as unknown as AgentPersistenceDatabase);
      await finishAgentRun(run.id, {
        status: "SUCCESS",
      }, database as unknown as AgentPersistenceDatabase);
      await assert.rejects(
        createAgentToolTrace({
          runId: run.id,
          toolName: "get_stock_snapshot",
        }, database as unknown as AgentPersistenceDatabase),
        (error: unknown) =>
          error instanceof AgentRunPersistenceError &&
          error.code === "RUN_TERMINAL",
      );
    });

    it("rejects trace on missing run", async () => {
      const database = databaseFake();
      await assert.rejects(
        createAgentToolTrace({
          runId: BigInt(999),
          toolName: "get_stock_snapshot",
        }, database as unknown as AgentPersistenceDatabase),
        (error: unknown) =>
          error instanceof AgentRunPersistenceError &&
          error.code === "RUN_NOT_FOUND",
      );
    });
    const finished = await finishAgentToolTrace(trace.id, {
      status: "SUCCESS",
      outputSummary: "tracked=10",
      finishedAt: new Date("2027-01-02T00:00:02Z"),
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(finished.status, "SUCCESS");
    assert.equal(finished.duration_ms, 2_000);
  });

  it("terminal trace cannot be completed twice", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "stok",
    }, database as unknown as AgentPersistenceDatabase);
    const trace = await createAgentToolTrace({
      runId: run.id,
      toolName: "get_stock_snapshot",
    }, database as unknown as AgentPersistenceDatabase);
    await finishAgentToolTrace(trace.id, { status: "FAILED" }, database as unknown as AgentPersistenceDatabase);
    await assert.rejects(
      finishAgentToolTrace(trace.id, { status: "CANCELLED" }, database as unknown as AgentPersistenceDatabase),
      (error: unknown) =>
        error instanceof AgentRunPersistenceError &&
        error.code === "TRACE_TERMINAL",
    );
  });

  it("completes cancelled trace successfully", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "stok",
    }, database as unknown as AgentPersistenceDatabase);
    const trace = await createAgentToolTrace({
      runId: run.id,
      toolName: "get_stock_snapshot",
    }, database as unknown as AgentPersistenceDatabase);
    const cancelled = await finishAgentToolTrace(trace.id, {
      status: "CANCELLED",
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(cancelled.status, "CANCELLED");
  });

  it("assigns unique sequence for concurrent tool starts", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "stok",
    }, database as unknown as AgentPersistenceDatabase);
    const traces = await Promise.all([
      createAgentToolTrace({
        runId: run.id,
        toolName: "get_stock_snapshot",
      }, database as unknown as AgentPersistenceDatabase),
      createAgentToolTrace({
        runId: run.id,
        toolName: "get_sales_by_day",
      }, database as unknown as AgentPersistenceDatabase),
    ]);
    assert.deepEqual(
      traces.map((trace) => trace.sequence).sort((left, right) => left - right),
      [1, 2],
    );
  });
});

describe("Task plan persistence", () => {
  it("creates revision and steps", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "rencana",
    }, database as unknown as AgentPersistenceDatabase);
    const plan = await createAgentTaskPlan({
      runId: run.id,
      reason: "analisis",
      steps: ["Baca stok", "Baca penjualan"],
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(plan.revision, 1);
    assert.equal(plan.agent_task_plan_steps.length, 2);
    assert.equal(plan.agent_task_plan_steps[0].sequence, 1);
  });

  it("sanitizes sensitive plan reason and step text", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "rencana",
    }, database as unknown as AgentPersistenceDatabase);
    const plan = await createAgentTaskPlan({
      runId: run.id,
      reason: "password=secret",
      steps: ["Baca token=session", "Baca apiKey=AIza123456789012345678901234567890"],
    }, database as unknown as AgentPersistenceDatabase);

    assert.equal(plan.reason?.includes("secret"), false);
    assert.equal(plan.agent_task_plan_steps[0].step_text.includes("session"), false);
    assert.equal(
      plan.agent_task_plan_steps[1].step_text.includes("AIza"),
      false,
    );
  });

  it("rejects plan on terminal run", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "rencana",
    }, database as unknown as AgentPersistenceDatabase);
    await finishAgentRun(run.id, {
      status: "FAILED",
    }, database as unknown as AgentPersistenceDatabase);
    await assert.rejects(
      createAgentTaskPlan({
        runId: run.id,
        steps: ["Baca stok"],
      }, database as unknown as AgentPersistenceDatabase),
      (error: unknown) =>
        error instanceof AgentRunPersistenceError &&
        error.code === "RUN_TERMINAL",
    );
  });

  it("rejects plan on missing run", async () => {
    const database = databaseFake();
    await assert.rejects(
      createAgentTaskPlan({
        runId: BigInt(999),
        steps: ["Baca stok"],
      }, database as unknown as AgentPersistenceDatabase),
      (error: unknown) =>
        error instanceof AgentRunPersistenceError &&
        error.code === "RUN_NOT_FOUND",
    );
  });

  it("updates step status and duration", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "rencana",
    }, database as unknown as AgentPersistenceDatabase);
    const plan = await createAgentTaskPlan({
      runId: run.id,
      steps: ["Baca stok"],
    }, database as unknown as AgentPersistenceDatabase);
    const step = plan.agent_task_plan_steps[0];
    await updateAgentTaskPlanStep({
      stepId: step.id,
      status: "RUNNING",
      updatedAt: new Date("2027-01-02T00:00:01Z"),
    }, database as unknown as AgentPersistenceDatabase);
    const done = await updateAgentTaskPlanStep({
      stepId: step.id,
      status: "SUCCESS",
      updatedAt: new Date("2027-01-02T00:00:03Z"),
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(done.status, "SUCCESS");
    assert.equal(done.duration_ms, 2_000);
  });

  it("supports valid PENDING and RUNNING transitions", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "rencana",
    }, database as unknown as AgentPersistenceDatabase);
    const plan = await createAgentTaskPlan({
      runId: run.id,
      steps: ["A", "B", "C", "D", "E"],
    }, database as unknown as AgentPersistenceDatabase);
    const [a, b, c, d, e] = plan.agent_task_plan_steps;

    await updateAgentTaskPlanStep({
      stepId: a.id,
      status: "RUNNING",
    }, database as unknown as AgentPersistenceDatabase);
    await updateAgentTaskPlanStep({
      stepId: a.id,
      status: "SUCCESS",
    }, database as unknown as AgentPersistenceDatabase);
    await updateAgentTaskPlanStep({
      stepId: b.id,
      status: "RUNNING",
    }, database as unknown as AgentPersistenceDatabase);
    await updateAgentTaskPlanStep({
      stepId: b.id,
      status: "FAILED",
    }, database as unknown as AgentPersistenceDatabase);
    await updateAgentTaskPlanStep({
      stepId: c.id,
      status: "SKIPPED",
    }, database as unknown as AgentPersistenceDatabase);
    await updateAgentTaskPlanStep({
      stepId: d.id,
      status: "CANCELLED",
    }, database as unknown as AgentPersistenceDatabase);
    await updateAgentTaskPlanStep({
      stepId: e.id,
      status: "RUNNING",
    }, database as unknown as AgentPersistenceDatabase);
    const finalStep = await updateAgentTaskPlanStep({
      stepId: e.id,
      status: "CANCELLED",
    }, database as unknown as AgentPersistenceDatabase);
    assert.equal(finalStep.status, "CANCELLED");
  });

  it("rejects invalid step transitions", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "rencana",
    }, database as unknown as AgentPersistenceDatabase);
    const plan = await createAgentTaskPlan({
      runId: run.id,
      steps: ["A", "B", "C"],
    }, database as unknown as AgentPersistenceDatabase);
    const [a, b, c] = plan.agent_task_plan_steps;

    await assert.rejects(
      updateAgentTaskPlanStep({
        stepId: a.id,
        status: "PENDING",
      }, database as unknown as AgentPersistenceDatabase),
      (error: unknown) =>
        error instanceof AgentRunPersistenceError &&
        error.code === "STEP_TRANSITION_INVALID",
    );
    await updateAgentTaskPlanStep({
      stepId: b.id,
      status: "RUNNING",
    }, database as unknown as AgentPersistenceDatabase);
    await assert.rejects(
      updateAgentTaskPlanStep({
        stepId: b.id,
        status: "PENDING",
      }, database as unknown as AgentPersistenceDatabase),
      (error: unknown) =>
        error instanceof AgentRunPersistenceError &&
        error.code === "STEP_TRANSITION_INVALID",
    );
    await updateAgentTaskPlanStep({
      stepId: c.id,
      status: "SKIPPED",
    }, database as unknown as AgentPersistenceDatabase);
    await assert.rejects(
      updateAgentTaskPlanStep({
        stepId: c.id,
        status: "RUNNING",
      }, database as unknown as AgentPersistenceDatabase),
      (error: unknown) =>
        error instanceof AgentRunPersistenceError &&
        error.code === "STEP_TERMINAL",
    );
  });

  it("assigns unique revision for concurrent plan updates", async () => {
    const database = databaseFake();
    const run = await createAgentRun({
      userId: BigInt(1),
      executionType: "CHAT",
      requestText: "rencana",
    }, database as unknown as AgentPersistenceDatabase);
    const plans = await Promise.all([
      createAgentTaskPlan({
        runId: run.id,
        steps: ["Baca stok"],
      }, database as unknown as AgentPersistenceDatabase),
      createAgentTaskPlan({
        runId: run.id,
        steps: ["Baca penjualan"],
      }, database as unknown as AgentPersistenceDatabase),
    ]);
    assert.deepEqual(
      plans.map((plan) => plan.revision).sort((left, right) => left - right),
      [1, 2],
    );
  });
});

describe("Fail-open persistence", () => {
  it("sanitizes API key and database credentials", () => {
    const input = sanitizeAgentTraceInput({
      apiKey: "AIza123456789012345678901234567890",
      databaseUrl: "mysql://user:password@localhost:3307/mono_space",
      password: "secret",
      query: "stok",
    });
    assert.deepEqual(input, {
      apiKey: "[REDACTED]",
      databaseUrl: "[REDACTED]",
      password: "[REDACTED]",
      query: "stok",
    });
  });

  it("returns null and logs sanitized error", async () => {
    let logged = "";
    const result = await failOpenAgentPersistence(
      async () => {
        throw new Error("mysql://user:password@localhost/database");
      },
      "Agent trace persistence failed",
      {
        error: (_context: string, message: string) => {
          logged = message;
        },
      },
    );
    assert.equal(result, null);
    assert.equal(logged.includes("password"), false);
  });

  it("does not throw when logger throws", async () => {
    const result = await failOpenAgentPersistence(
      async () => {
        throw new Error("password=secret");
      },
      "Agent trace persistence failed",
      {
        error: () => {
          throw new Error("logger failed");
        },
      },
    );
    assert.equal(result, null);
  });
});
