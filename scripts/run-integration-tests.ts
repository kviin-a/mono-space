import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { parse } from "dotenv";

const testEnvPath = resolve(process.cwd(), ".env.test.local");
const appEnvPath = resolve(process.cwd(), ".env");

if (!existsSync(testEnvPath)) {
  throw new Error("Create .env.test.local with a dedicated test DATABASE_URL");
}

if (!existsSync(appEnvPath)) {
  throw new Error("Create .env before running database integration tests");
}

const testEnv = parse(readFileSync(testEnvPath));
const appEnv = parse(readFileSync(appEnvPath));
const testDatabaseUrl = testEnv.TEST_DATABASE_URL ?? testEnv.DATABASE_URL;
const appDatabaseUrl = appEnv.DATABASE_URL;

if (!testDatabaseUrl || !appDatabaseUrl) {
  throw new Error("Both test and application database URLs must be configured");
}

function parseDatabaseUrl(value: string) {
  const url = new URL(value);
  const database = decodeURIComponent(url.pathname.slice(1));

  if (!["mysql:", "mariadb:"].includes(url.protocol) || !database) {
    throw new Error("Database URLs must point to a named MySQL/MariaDB database");
  }

  return {
    host: url.hostname.toLowerCase(),
    port: Number(url.port || 3306),
    database: database.toLowerCase(),
  };
}

const testDatabase = parseDatabaseUrl(testDatabaseUrl);
const appDatabase = parseDatabaseUrl(appDatabaseUrl);

if (!testDatabase.database.endsWith("_test")) {
  throw new Error("Refusing to run integration tests: test database name must end in _test");
}

if (
  testDatabase.host === appDatabase.host &&
  testDatabase.port === appDatabase.port &&
  testDatabase.database === appDatabase.database
) {
  throw new Error("Refusing to run integration tests against the application database");
}

const env: NodeJS.ProcessEnv = {
  ...process.env,
  DATABASE_URL: testDatabaseUrl,
  NODE_ENV: "test",
};
const prismaCli = resolve(
  process.cwd(),
  "node_modules",
  "prisma",
  "build",
  "index.js",
);

function runNode(args: string[]) {
  const result = spawnSync(process.execPath, args, {
    cwd: process.cwd(),
    env,
    stdio: "inherit",
  });

  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

console.log("Test database isolation checks passed.");
console.log("Applying pending migrations to the test database...");
runNode([prismaCli, "migrate", "deploy"]);
runNode([
  "--import",
  "tsx",
  "--test",
  "--test-concurrency=1",
  "tests/integration/purchase-workflow.test.ts",
  "tests/integration/dashboard.test.ts",
  "tests/integration/backend-hardening.test.ts",
  "tests/integration/inventory-transactions.test.ts",
  "tests/integration/sales-idempotency.test.ts",
  "tests/integration/agent-run-persistence.test.ts",
]);

console.log("Running HTTP RBAC integration tests...");
runNode(["--import", "tsx", resolve("scripts/run-http-rbac-tests.ts")]);
