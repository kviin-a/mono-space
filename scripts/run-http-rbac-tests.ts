import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "dotenv";

const port = 3101;
const baseUrl = `http://localhost:${port}`;
const testEnvPath = resolve(process.cwd(), ".env.test.local");
const appEnvPath = resolve(process.cwd(), ".env");

if (!existsSync(testEnvPath) || !existsSync(appEnvPath)) {
  throw new Error("Create .env and .env.test.local before HTTP RBAC tests");
}

const testEnv = parse(readFileSync(testEnvPath));
const appEnv = parse(readFileSync(appEnvPath));
const testDatabaseUrl = testEnv.TEST_DATABASE_URL ?? testEnv.DATABASE_URL;
const appDatabaseUrl = appEnv.DATABASE_URL;
if (!testDatabaseUrl || !appDatabaseUrl) {
  throw new Error("Both test and application database URLs must be configured");
}
if (!new URL(testDatabaseUrl).pathname.slice(1).toLowerCase().endsWith("_test")) {
  throw new Error("HTTP RBAC test database name must end in _test");
}

const env: NodeJS.ProcessEnv = {
  ...process.env,
  DATABASE_URL: testDatabaseUrl,
  NODE_ENV: "development",
  APP_ORIGIN: baseUrl,
  NEXT_DIST_DIR: ".next-http-rbac",
  GOOGLE_GENERATIVE_AI_API_KEY: "",
  GEMINI_MODEL_FAST: "gemini-test-fast",
  TRUSTED_PROXY_SHARED_SECRET: "mono-space-http-rbac-test-secret",
};

const nextBin = resolve("node_modules", "next", "dist", "bin", "next");
const server = spawn(
  process.execPath,
  [nextBin, "dev", "-p", String(port), "--hostname", "127.0.0.1"],
  { cwd: process.cwd(), env, stdio: "pipe" },
);

let serverOutput = "";
server.stdout?.on("data", (chunk) => {
  serverOutput += String(chunk);
});
server.stderr?.on("data", (chunk) => {
  serverOutput += String(chunk);
});

async function waitForServer() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/login`);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  }
  throw new Error(`Next.js HTTP test server did not start:\n${serverOutput}`);
}

async function main() {
  try {
    await waitForServer();
    const testResult = spawnSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "--test",
        "--test-reporter=tap",
        "--test-concurrency=1",
        "tests/integration/http-rbac.test.ts",
      ],
      { cwd: process.cwd(), env: { ...env, HTTP_RBAC_BASE_URL: baseUrl }, stdio: "inherit" },
    );
    if (testResult.error) throw testResult.error;
    if (testResult.status !== 0) process.exitCode = testResult.status ?? 1;
  } finally {
    server.kill();
    setTimeout(() => {
      rmSync(resolve(process.cwd(), ".next-http-rbac"), {
        recursive: true,
        force: true,
      });
      process.exit(process.exitCode ?? 0);
    }, 500);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
