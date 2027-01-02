import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createMonoSpaceAgentTools,
  serializeAgentToolTraceOutput,
  type TaskPlanPersistence,
  type ToolTracePersistence,
} from "./mono-space.agent";
import {
  AgentRunPersistenceError,
} from "@/services/agent-run.service";
import { sanitizeAgentTraceInput } from "@/lib/agent-trace-sanitizer";

const noopPlanPersistence = {
  create: async () => ({ id: BigInt(1) }),
} as unknown as TaskPlanPersistence;

const noopTracePersistence = {
  create: async () => ({ id: BigInt(1) }),
  finish: async () => ({ id: BigInt(1) }),
} as unknown as ToolTracePersistence;

describe("Mono Space Agent RBAC dan pembatasan mode", () => {
  it("OWNER pada chat biasa hanya mendapat preview, bukan tool pembuatan rekomendasi", () => {
    const result = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
    });

    assert.ok("preview_recommendations" in result.tools);
    assert.ok(!("create_recommendations" in result.tools));
  });

  it("OWNER pada workflow analisis stok khusus mendapat tool pembuatan rekomendasi", () => {
    const result = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
      allowRecommendationCreation: true,
    });

    assert.ok("preview_recommendations" in result.tools);
    assert.ok("create_recommendations" in result.tools);
  });

  it("STAFF tidak mendapat tools rekomendasi meskipun opsi pembuatan diaktifkan", () => {
    const result = createMonoSpaceAgentTools({
      userId: BigInt(2),
      role: "STAFF",
      allowRecommendationCreation: true,
    });

    assert.ok(!("preview_recommendations" in result.tools));
    assert.ok(!("create_recommendations" in result.tools));
  });

  it("STAFF tetap mendapatkan tools operasional", () => {
    const result = createMonoSpaceAgentTools({
      userId: BigInt(2),
      role: "STAFF",
    });

    assert.ok("get_stock_snapshot" in result.tools);
    assert.ok("get_sales_by_day" in result.tools);
    assert.ok("get_ingredient_usage" in result.tools);
  });
});

describe("Mono Space Agent create_recommendations validasi snapshot", () => {
  it("menolak pembuatan rekomendasi sebelum snapshot dibaca", async () => {
    const { tools, state } = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
      allowRecommendationCreation: true,
    });

    // Simulasi preview sudah tersedia tapi snapshot belum dibaca
    state.preview = {
      recommendations: [
        {
          supplier: { id: "1", name: "Supplier A" },
          subtotal: "10.00",
          items: [
            {
              ingredientId: "1",
              sku: "ING-001",
              name: "Bahan A",
              unit: "kg",
              currentQuantity: "1.000",
              minimumStock: "3.000",
              quantity: "2.000",
              unitPrice: "5.00",
              lineTotal: "10.00",
              reason: "test",
            },
          ],
        },
      ],
      skipped: [],
      message: "test",
    };

    const createTool = tools as unknown as {
      create_recommendations: { execute: (input: object) => Promise<unknown> };
    };

    await assert.rejects(
      createTool.create_recommendations.execute({}),
      (error: unknown) =>
        error instanceof Error &&
        error.message.includes("Snapshot stok wajib dibaca"),
    );
  });
});

describe("Mono Space Agent Tool Trace wrapper", () => {
      function fakeTracePersistence({
        createError,
        finishError,
      }: {
        createError?: Error;
        finishError?: Error;
      } = {}) {
        const calls: Array<{
          kind: "create" | "finish";
          input?: unknown;
          status?: string;
          errorCode?: string | null;
          errorMessage?: string | null;
          outputSummary?: string | null;
        }> = [];
        let sequence = 0;

        const persistence = {
          create: async (input: {
            runId: bigint;
            toolName: string;
            inputSafe?: unknown;
          }) => {
            if (createError) throw createError;
            sequence += 1;
            calls.push({
              kind: "create",
              input: sanitizeAgentTraceInput(input.inputSafe),
              status: "RUNNING",
            });

            return { id: BigInt(sequence) };
          },
          finish: async (
            traceId: bigint,
            input: {
              status: string;
              outputSummary?: string | null;
              errorCode?: string | null;
              errorMessage?: string | null;
            },
          ) => {
            if (finishError) throw finishError;
            calls.push({
              kind: "finish",
              status: input.status,
              outputSummary: input.outputSummary,
              errorCode: input.errorCode,
              errorMessage: input.errorMessage,
            });
            return { id: traceId };
          },
        };

        return {
          calls,
          persistence:
            persistence as unknown as ToolTracePersistence,
        };
      }

      function executeUpdatePlan(
        tracePersistence: ToolTracePersistence,
        runId: bigint | null = BigInt(7),
      ) {
        const { tools } = createMonoSpaceAgentTools({
          userId: BigInt(1),
          role: "OWNER",
          runId,
          tracePersistence,
          planPersistence: noopPlanPersistence,
        });
        const tool = tools as unknown as {
          update_plan: {
            execute: (
              input: {
                steps: string[];
                reason?: string;
              },
            ) => Promise<unknown>;
          };
        };
        return tool.update_plan.execute({
          steps: ["Baca stok", "Baca penjualan"],
          reason: "password=secret",
        });
      }

      it("actual tool success creates RUNNING then finishes SUCCESS", async () => {
        const fake = fakeTracePersistence();
        const output = await executeUpdatePlan(fake.persistence);

        assert.deepEqual(output, {
          saved: 1,
          persisted: true,
          persistenceStatus: "PERSISTED",
        });
        assert.equal(fake.calls.length, 2);
        assert.equal(fake.calls[0].kind, "create");
        assert.equal(fake.calls[0].status, "RUNNING");
        assert.equal(fake.calls[1].kind, "finish");
        assert.equal(fake.calls[1].status, "SUCCESS");
        assert.match(fake.calls[1].outputSummary ?? "", /saved/);
      });

      it("actual tool failure preserves original error and finishes FAILED", async () => {
        const fake = fakeTracePersistence();
        const { tools } = createMonoSpaceAgentTools({
          userId: BigInt(1),
          role: "OWNER",
          allowRecommendationCreation: true,
          runId: BigInt(7),
          tracePersistence: fake.persistence,
        });
        const tool = tools as unknown as {
          create_recommendations: {
            execute: (input: object) => Promise<unknown>;
          };
        };

        await assert.rejects(
          tool.create_recommendations.execute({}),
          (error: unknown) =>
            error instanceof Error &&
            error.message.includes("Snapshot stok wajib dibaca"),
        );
        assert.equal(fake.calls[1].status, "FAILED");
        assert.equal(fake.calls[1].errorCode, "TOOL_EXECUTION_FAILED");
        assert.equal(fake.calls[1].errorMessage, "Tool execution failed");
      });

      it("create trace failure is fail-open and tool succeeds", async () => {
        const fake = fakeTracePersistence({
          createError: new Error("database unavailable"),
        });
        assert.deepEqual(
          await executeUpdatePlan(fake.persistence),
          {
            saved: 1,
            persisted: true,
            persistenceStatus: "PERSISTED",
          },
        );
        assert.equal(fake.calls.length, 0);
      });

      it("finish trace failure is fail-open and tool succeeds", async () => {
        const fake = fakeTracePersistence({
          finishError: new Error("database unavailable"),
        });
        assert.deepEqual(
          await executeUpdatePlan(fake.persistence),
          {
            saved: 1,
            persisted: true,
            persistenceStatus: "PERSISTED",
          },
        );
        assert.equal(fake.calls.length, 1);
      });

      it("null runId runs tool without trace persistence", async () => {
        const fake = fakeTracePersistence();
        assert.deepEqual(
          await executeUpdatePlan(fake.persistence, null),
          {
            saved: 1,
            persisted: false,
            persistenceStatus: "SKIPPED",
          },
        );
        assert.equal(fake.calls.length, 0);
      });

      it("terminal run race is fail-open and tool succeeds", async () => {
        const fake = fakeTracePersistence({
          createError: new AgentRunPersistenceError(
            "RUN_TERMINAL",
            "Agent Run sudah selesai",
          ),
        });
        assert.deepEqual(
          await executeUpdatePlan(fake.persistence),
          {
            saved: 1,
            persisted: true,
            persistenceStatus: "PERSISTED",
          },
        );
      });

      it("input sensitive values are sanitized before persistence", async () => {
        const fake = fakeTracePersistence();
        await executeUpdatePlan(fake.persistence);
        const input = fake.calls[0].input as {
          reason?: string;
        };
        assert.equal(input.reason?.includes("secret"), false);
      });

      it("parallel actual tool executions remain valid", async () => {
        const fake = fakeTracePersistence();
        const { tools } = createMonoSpaceAgentTools({
          userId: BigInt(1),
          role: "OWNER",
          runId: BigInt(7),
          tracePersistence: fake.persistence,
          planPersistence: noopPlanPersistence,
        });
        const tool = tools as unknown as {
          update_plan: {
            execute: (input: {
              steps: string[];
            }) => Promise<unknown>;
          };
        };

        const results = await Promise.all([
          tool.update_plan.execute({ steps: ["A", "B"] }),
          tool.update_plan.execute({ steps: ["C", "D"] }),
        ]);
        assert.deepEqual(results, [
          {
            saved: 1,
            persisted: true,
            persistenceStatus: "PERSISTED",
          },
          {
            saved: 2,
            persisted: true,
            persistenceStatus: "PERSISTED",
          },
        ]);
        assert.equal(fake.calls.filter((call) => call.kind === "create").length, 2);
      });

      it("output sanitizer removes sensitive keys and handles BigInt", () => {
        const serialized = serializeAgentToolTraceOutput({
          password: "secret",
          token: "session",
          apiKey: "AIza123456789012345678901234567890",
          quantity: BigInt(5),
        });
        const output = JSON.parse(serialized) as Record<string, unknown>;
        assert.equal(output.password, "[REDACTED]");
        assert.equal(output.token, "[REDACTED]");
        assert.equal(output.apiKey, "[REDACTED]");
        assert.equal(output.quantity, "5");
      });

      it("factory tool output sensitive keys are sanitized before persistence", async () => {
        const fake = fakeTracePersistence();
        const { tools } = createMonoSpaceAgentTools({
          userId: BigInt(1),
          role: "OWNER",
          runId: BigInt(7),
          tracePersistence: fake.persistence,
          toolExecutionOverrides: {
            update_plan: async () => ({
              password: "secret",
              token: "session",
              apiKey: "AIza123456789012345678901234567890",
              quantity: BigInt(5),
            }),
          },
        });
        const tool = tools as unknown as {
          update_plan: {
            execute: (input: {
              steps: string[];
            }) => Promise<unknown>;
          };
        };

        await tool.update_plan.execute({ steps: ["A", "B"] });
        const output = JSON.parse(
          fake.calls[1].outputSummary ?? "",
        ) as Record<string, unknown>;
        assert.equal(output.password, "[REDACTED]");
        assert.equal(output.token, "[REDACTED]");
        assert.equal(output.apiKey, "[REDACTED]");
        assert.equal(output.quantity, "5");
      });

      it("circular output uses constant unavailable summary", () => {
        const circular: Record<string, unknown> = {};
        circular.self = circular;
        assert.equal(
          serializeAgentToolTraceOutput(circular),
          "Tool output unavailable",
        );
      });
});

describe("Mono Space Agent Task Plan persistence", () => {
  function fakePlanPersistence({
    createError,
  }: {
    createError?: Error;
  } = {}) {
    const calls: Array<{
      runId: bigint;
      reason?: string | null;
      steps: string[];
    }> = [];

    const persistence = {
      create: async (input: {
        runId: bigint;
        reason?: string | null;
        steps: string[];
      }) => {
        calls.push(input);
        if (createError) throw createError;
        return { id: BigInt(1) };
      },
    };

    return {
      calls,
      persistence:
        persistence as unknown as TaskPlanPersistence,
    };
  }

  function executeUpdatePlan(
    planPersistence: TaskPlanPersistence,
    runId: bigint | null = BigInt(7),
  ) {
    const { tools, state } = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
      runId,
      tracePersistence: noopTracePersistence,
      planPersistence,
    });
    const tool = tools as unknown as {
      update_plan: {
        execute: (
          input: {
            steps: string[];
            reason?: string;
          },
        ) => Promise<unknown>;
      };
    };
    const input = {
      steps: ["Baca stok", "Baca penjualan"],
      reason: "password=secret",
    };

    return {
      execute: tool.update_plan.execute(input),
      input,
      state,
    };
  }

  it("run ID available persists plan and updates memory", async () => {
    const fake = fakePlanPersistence();
    const execution = executeUpdatePlan(fake.persistence);

    assert.deepEqual(await execution.execute, {
      saved: 1,
      persisted: true,
      persistenceStatus: "PERSISTED",
    });
    assert.equal(fake.calls.length, 1);
    assert.equal(fake.calls[0].runId, BigInt(7));
    assert.equal(fake.calls[0].reason, "password=secret");
    assert.deepEqual(fake.calls[0].steps, [
      "Baca stok",
      "Baca penjualan",
    ]);
    assert.deepEqual(execution.state.plans, [execution.input]);
  });

  it("null run ID skips persistence and updates memory", async () => {
    const fake = fakePlanPersistence();
    const execution = executeUpdatePlan(fake.persistence, null);

    assert.deepEqual(await execution.execute, {
      saved: 1,
      persisted: false,
      persistenceStatus: "SKIPPED",
    });
    assert.equal(fake.calls.length, 0);
    assert.deepEqual(execution.state.plans, [execution.input]);
  });

  it("plan persistence failure is fail-open", async () => {
    const fake = fakePlanPersistence({
      createError: new Error("database unavailable"),
    });
    const execution = executeUpdatePlan(fake.persistence);

    assert.deepEqual(await execution.execute, {
      saved: 1,
      persisted: false,
      persistenceStatus: "FAILED",
    });
    assert.equal(fake.calls.length, 1);
    assert.deepEqual(execution.state.plans, [execution.input]);
  });

  it("terminal run plan persistence is fail-open", async () => {
    const fake = fakePlanPersistence({
      createError: new AgentRunPersistenceError(
        "RUN_TERMINAL",
        "Agent Run sudah selesai",
      ),
    });
    const execution = executeUpdatePlan(fake.persistence);

    assert.deepEqual(await execution.execute, {
      saved: 1,
      persisted: false,
      persistenceStatus: "FAILED",
    });
    assert.equal(fake.calls.length, 1);
    assert.deepEqual(execution.state.plans, [execution.input]);
  });

  it("parallel actual update_plan executions persist two plans", async () => {
    const fake = fakePlanPersistence();
    const { tools, state } = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
      runId: BigInt(7),
      tracePersistence: noopTracePersistence,
      planPersistence: fake.persistence,
    });
    const tool = tools as unknown as {
      update_plan: {
        execute: (
          input: {
            steps: string[];
            reason?: string;
          },
        ) => Promise<unknown>;
      };
    };

    const results = await Promise.all([
      tool.update_plan.execute({
        steps: ["A", "B"],
        reason: "first",
      }),
      tool.update_plan.execute({
        steps: ["C", "D"],
        reason: "second",
      }),
    ]);

    assert.deepEqual(results, [
      {
        saved: 1,
        persisted: true,
        persistenceStatus: "PERSISTED",
      },
      {
        saved: 2,
        persisted: true,
        persistenceStatus: "PERSISTED",
      },
    ]);
    assert.equal(fake.calls.length, 2);
    assert.deepEqual(
      fake.calls.map((call) => call.reason),
      ["first", "second"],
    );
    assert.deepEqual(
      state.plans.map((plan) => plan.reason),
      ["first", "second"],
    );
  });

  it("input original is not mutated by plan persistence", async () => {
    const fake = fakePlanPersistence();
    const execution = executeUpdatePlan(fake.persistence);
    const originalSteps = [...execution.input.steps];

    await execution.execute;

    assert.deepEqual(execution.input.steps, originalSteps);
    assert.equal(execution.input.reason, "password=secret");
    assert.deepEqual(execution.state.plans[0], execution.input);
  });
});

describe("Mono Space Agent create_recommendations validasi snapshot lanjutan", () => {
  it("menolak pembuatan rekomendasi jika preview kosong", async () => {
    const { tools, state } = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
      allowRecommendationCreation: true,
    });

    state.snapshotRead = true;
    state.preview = {
      recommendations: [],
      skipped: [],
      message: "test",
    };

    const createTool = tools as unknown as {
      create_recommendations: { execute: (input: object) => Promise<unknown> };
    };

    await assert.rejects(
      createTool.create_recommendations.execute({}),
      (error: unknown) =>
        error instanceof Error &&
        error.message.includes("Tidak ada rekomendasi yang dapat dibuat"),
    );
  });

  it("mencegah pembuatan rekomendasi berulang dalam satu sesi", async () => {
    const { tools, state } = createMonoSpaceAgentTools({
      userId: BigInt(1),
      role: "OWNER",
      allowRecommendationCreation: true,
    });

    state.snapshotRead = true;
    state.preview = {
      recommendations: [
        {
          supplier: { id: "1", name: "Supplier A" },
          subtotal: "10.00",
          items: [
            {
              ingredientId: "1",
              sku: "ING-001",
              name: "Bahan A",
              unit: "kg",
              currentQuantity: "1.000",
              minimumStock: "3.000",
              quantity: "2.000",
              unitPrice: "5.00",
              lineTotal: "10.00",
              reason: "test",
            },
          ],
        },
      ],
      skipped: [],
      message: "test",
    };
    state.created = { recommendations: [], skipped: [], message: "sudah ada" };

    const createTool = tools as unknown as {
      create_recommendations: { execute: (input: object) => Promise<unknown> };
    };

    await assert.rejects(
      createTool.create_recommendations.execute({}),
      (error: unknown) =>
        error instanceof Error &&
        error.message.includes("Rekomendasi sudah dibuat dalam sesi AI ini"),
    );
  });
});
