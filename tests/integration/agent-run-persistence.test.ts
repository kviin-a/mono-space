import assert from "node:assert/strict";
import { after, before, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  AgentRunPersistenceError,
  createAgentRun,
  createAgentTaskPlan,
  createAgentToolTrace,
  finishAgentRun,
} from "@/services/agent-run.service";

const suffix = randomUUID().replace(/-/g, "");
let userId: bigint;
const runIds: bigint[] = [];

before(async () => {
  const user = await prisma.users.create({
    data: {
      name: `Agent run integration ${suffix}`,
      email: `agent-run-${suffix}@example.test`,
      password_hash: "integration-test-only",
      role: "OWNER",
    },
  });
  userId = user.id;
});

after(async () => {
  await prisma.agent_runs.deleteMany({
    where: { id: { in: runIds } },
  });
  await prisma.users.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

it("assigns unique concurrent trace sequence on MySQL", async () => {
  const run = await createAgentRun({
    userId,
    executionType: "CHAT",
    requestText: "Concurrent trace",
  });
  runIds.push(run.id);

  const traces = await Promise.all([
    createAgentToolTrace({
      runId: run.id,
      toolName: "get_stock_snapshot",
    }),
    createAgentToolTrace({
      runId: run.id,
      toolName: "get_sales_by_day",
    }),
    createAgentToolTrace({
      runId: run.id,
      toolName: "get_ingredient_usage",
    }),
  ]);

  assert.deepEqual(
    traces.map((trace) => trace.sequence).sort((left, right) => left - right),
    [1, 2, 3],
  );
});

it("assigns unique concurrent plan revision on MySQL", async () => {
  const run = await createAgentRun({
    userId,
    executionType: "ANALYZE",
    requestText: "Concurrent plan",
  });
  runIds.push(run.id);

  const plans = await Promise.all([
    createAgentTaskPlan({
      runId: run.id,
      steps: ["Baca stok"],
    }),
    createAgentTaskPlan({
      runId: run.id,
      steps: ["Baca penjualan"],
    }),
    createAgentTaskPlan({
      runId: run.id,
      steps: ["Buat rekomendasi"],
    }),
  ]);

  assert.deepEqual(
    plans.map((plan) => plan.revision).sort((left, right) => left - right),
    [1, 2, 3],
  );
});

it("rejects trace and plan after run terminal", async () => {
  const run = await createAgentRun({
    userId,
    executionType: "FAST_PATH",
    requestText: "Terminal run",
  });
  runIds.push(run.id);
  await finishAgentRun(run.id, { status: "SUCCESS" });

  await assert.rejects(
    createAgentToolTrace({
      runId: run.id,
      toolName: "get_stock_snapshot",
    }),
    (error: unknown) =>
      error instanceof AgentRunPersistenceError &&
      error.code === "RUN_TERMINAL",
  );

  await assert.rejects(
    createAgentTaskPlan({
      runId: run.id,
      steps: ["Baca stok"],
    }),
    (error: unknown) =>
      error instanceof AgentRunPersistenceError &&
      error.code === "RUN_TERMINAL",
  );
});

it("rejects trace and plan for missing run", async () => {
  const missingRunId = BigInt("18446744073709551615");

  await assert.rejects(
    createAgentToolTrace({
      runId: missingRunId,
      toolName: "get_stock_snapshot",
    }),
    (error: unknown) =>
      error instanceof AgentRunPersistenceError &&
      error.code === "RUN_NOT_FOUND",
  );

  await assert.rejects(
    createAgentTaskPlan({
      runId: missingRunId,
      steps: ["Baca stok"],
    }),
    (error: unknown) =>
      error instanceof AgentRunPersistenceError &&
      error.code === "RUN_NOT_FOUND",
  );
});
