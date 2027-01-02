import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { clearLoginFailures } from "@/lib/login-rate-limit";
import { hashRateLimitSubject as hashApiSubject } from "@/lib/api-rate-limit";

const baseUrl = process.env.HTTP_RBAC_BASE_URL!;
const proxySecret = "mono-space-http-rbac-test-secret";
const ownerEmail = "http-rbac-owner@example.test";
const staffEmail = "http-rbac-staff@example.test";
const supplierName = "HTTP RBAC Sensitive Supplier";
const ingredientSku = "HTTP-RBAC-ING-001";

let ownerCookie = "";
let staffCookie = "";
let supplierId = BigInt(0);
let ingredientId = BigInt(0);

function hashSubject(scope: string, subject: string) {
  return hashApiSubject(scope, subject);
}

function hashLoginEmail(email: string) {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

function headers(cookie = "", ip = "203.0.113.50") {
  const result: Record<string, string> = {
    Origin: baseUrl,
    Referer: `${baseUrl}/`,
    "X-Mono-Space-Proxy-Secret": proxySecret,
    "X-Mono-Space-Client-IP": ip,
  };
  if (cookie) result.Cookie = cookie;
  return result;
}

function cookieFromResponse(response: Response) {
  const setCookie = response.headers.get("set-cookie");
  assert.ok(setCookie);
  return setCookie.split(";")[0];
}

async function login(email: string, password: string, ip: string) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: {
      ...headers("", ip),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(response.status, 200);
  return cookieFromResponse(response);
}

before(async () => {
  await prisma.login_rate_limits.deleteMany({
    where: { email_hash: { in: [hashLoginEmail(ownerEmail), hashLoginEmail(staffEmail)] } },
  });
  await prisma.api_rate_limits.deleteMany({
    where: {
      subject_hash: {
        in: [
          hashSubject("login-ip", "203.0.113.60"),
          hashSubject("login-ip", "203.0.113.61"),
        ],
      },
    },
  });
  await prisma.users.upsert({
    where: { email: ownerEmail },
    update: {
      name: "HTTP RBAC Owner",
      password_hash: await hashPassword("HTTP-RBAC-Owner-123"),
      role: "OWNER",
      is_active: true,
    },
    create: {
      name: "HTTP RBAC Owner",
      email: ownerEmail,
      password_hash: await hashPassword("HTTP-RBAC-Owner-123"),
      role: "OWNER",
    },
  });
  await prisma.users.upsert({
    where: { email: staffEmail },
    update: {
      name: "HTTP RBAC Staff",
      password_hash: await hashPassword("HTTP-RBAC-Staff-123"),
      role: "STAFF",
      is_active: true,
    },
    create: {
      name: "HTTP RBAC Staff",
      email: staffEmail,
      password_hash: await hashPassword("HTTP-RBAC-Staff-123"),
      role: "STAFF",
    },
  });

  const supplier =
    (await prisma.suppliers.findFirst({ where: { name: supplierName } })) ??
    (await prisma.suppliers.create({
      data: {
        name: supplierName,
        contact_person: "Sensitive Contact",
        phone: "081234567890",
        email: "supplier-sensitive@example.test",
        address: "Sensitive Address",
      },
    }));
  supplierId = supplier.id;

  const category =
    (await prisma.categories.findFirst({ where: { name: "HTTP RBAC" } })) ??
    (await prisma.categories.create({
      data: { name: "HTTP RBAC", description: "HTTP RBAC test fixture" },
    }));
  const ingredient =
    (await prisma.ingredients.findUnique({ where: { sku: ingredientSku } })) ??
    (await prisma.ingredients.create({
      data: {
        sku: ingredientSku,
        name: "HTTP RBAC Ingredient",
        unit: "pcs",
        category_id: category.id,
        default_supplier_id: supplier.id,
        purchase_price: "100.00",
        inventory: { create: { quantity: "10.000" } },
      },
    }));
  await prisma.inventory.upsert({
    where: { ingredient_id: ingredient.id },
    create: { ingredient_id: ingredient.id, quantity: "10.000" },
    update: { quantity: "10.000" },
  });
  ingredientId = ingredient.id;

  ownerCookie = await login(ownerEmail, "HTTP-RBAC-Owner-123", "203.0.113.51");
  staffCookie = await login(staffEmail, "HTTP-RBAC-Staff-123", "203.0.113.52");
});

after(async () => {
  const purchases = await prisma.purchases.findMany({
    where: { invoice_number: { startsWith: "HTTP-RBAC-" } },
    select: { id: true },
  });
  const purchaseIds = purchases.map((purchase) => purchase.id);

  await prisma.stock_movements.deleteMany({
    where: {
      OR: [
        { reference_type: "PURCHASE", reference_id: { in: purchaseIds } },
        { ingredient_id: ingredientId },
      ],
    },
  });
  await prisma.purchases.deleteMany({
    where: { invoice_number: { startsWith: "HTTP-RBAC-" } },
  });
  const priceMenuItems = await prisma.menu_items.findMany({
    where: { sku: { startsWith: "HTTP-RBAC-PRICE-" } },
    select: { id: true },
  });
  const priceMenuIds = priceMenuItems.map((menuItem) => menuItem.id);
  const priceTransactions = await prisma.transactions.findMany({
    where: { transaction_items: { some: { menu_item_id: { in: priceMenuIds } } } },
    select: { id: true },
  });
  await prisma.stock_movements.deleteMany({
    where: { reference_type: "TRANSACTION", reference_id: { in: priceTransactions.map((transaction) => transaction.id) } },
  });
  await prisma.transaction_items.deleteMany({
    where: { menu_item_id: { in: priceMenuIds } },
  });
  await prisma.transactions.deleteMany({
    where: { id: { in: priceTransactions.map((transaction) => transaction.id) } },
  });
  await prisma.menu_item_ingredients.deleteMany({
    where: { OR: [{ ingredient_id: ingredientId }, { menu_item_id: { in: priceMenuIds } }] },
  });
  await prisma.menu_items.deleteMany({ where: { id: { in: priceMenuIds } } });
  await prisma.inventory.deleteMany({ where: { ingredient_id: ingredientId } });
  await prisma.ingredients.deleteMany({ where: { sku: ingredientSku } });
  await prisma.suppliers.deleteMany({
    where: { name: { startsWith: "HTTP RBAC" } },
  });
  await prisma.categories.deleteMany({ where: { name: "HTTP RBAC" } });
  await prisma.login_rate_limits.deleteMany({
    where: {
      email_hash: {
        in: [
          hashLoginEmail(ownerEmail),
          hashLoginEmail(staffEmail),
        ],
      },
    },
  });
  await prisma.api_rate_limits.deleteMany({
    where: {
      subject_hash: {
        in: [
          hashSubject("login-ip", "203.0.113.51"),
          hashSubject("login-ip", "203.0.113.52"),
          hashSubject("login-ip", "203.0.113.53"),
          hashSubject("login-ip", "203.0.113.60"),
          hashSubject("login-ip", "203.0.113.61"),
        ],
      },
    },
  });
  const testUsers = await prisma.users.findMany({
    where: { email: { in: [ownerEmail, staffEmail] } },
    select: { id: true },
  });
  await prisma.agent_runs.deleteMany({
    where: { user_id: { in: testUsers.map((user) => user.id) } },
  });
  await prisma.users.deleteMany({
    where: { email: { in: [ownerEmail, staffEmail] } },
  });
  await prisma.$disconnect();
});

it("rejects unauthenticated and invalid sessions with 401", async () => {
  const unauthenticated = await fetch(`${baseUrl}/api/suppliers`, {
    headers: headers(),
  });
  assert.equal(unauthenticated.status, 401);

  const invalid = await fetch(`${baseUrl}/api/suppliers`, {
    headers: headers("mono_space_session=invalid"),
  });
  assert.equal(invalid.status, 401);
});

it("rejects expired sessions with 401", async () => {
  const expiredCookie = await login(
    staffEmail,
    "HTTP-RBAC-Staff-123",
    "203.0.113.53",
  );
  const token = expiredCookie.split("=")[1];
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await prisma.user_sessions.updateMany({
    where: { token_hash: tokenHash },
    data: { expires_at: new Date("2000-01-01T00:00:00Z") },
  });

  const response = await fetch(`${baseUrl}/api/suppliers`, {
    headers: headers(expiredCookie),
  });
  assert.equal(response.status, 401);
});

it("enforces STAFF 403 and OWNER 201 for owner-only supplier creation", async () => {
  const body = JSON.stringify({
    name: `HTTP RBAC Owner Supplier ${Date.now()}`,
    contactPerson: "Owner Only",
    email: `http-rbac-owner-${Date.now()}@example.test`,
  });
  const staffResponse = await fetch(`${baseUrl}/api/suppliers`, {
    method: "POST",
    headers: { ...headers(staffCookie), "Content-Type": "application/json" },
    body,
  });
  assert.equal(staffResponse.status, 403);

  const ownerResponse = await fetch(`${baseUrl}/api/suppliers`, {
    method: "POST",
    headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
    body,
  });
  assert.equal(ownerResponse.status, 201);
});

it("blocks STAFF owner-only ingredient and menu operations", async () => {
  const ingredientResponse = await fetch(`${baseUrl}/api/ingredients`, {
    method: "POST",
    headers: { ...headers(staffCookie), "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(ingredientResponse.status, 403);

  const menuResponse = await fetch(`${baseUrl}/api/menu-items`, {
    method: "POST",
    headers: { ...headers(staffCookie), "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(menuResponse.status, 403);
});

it("allows STAFF to view purchases and create DRAFT purchases", async () => {
  const listResponse = await fetch(`${baseUrl}/api/purchases`, {
    headers: headers(staffCookie),
  });
  assert.equal(listResponse.status, 200);

  const createResponse = await fetch(`${baseUrl}/api/purchases`, {
    method: "POST",
    headers: { ...headers(staffCookie), "Content-Type": "application/json" },
    body: JSON.stringify({
      supplierId: supplierId.toString(),
      invoiceNumber: `HTTP-RBAC-${Date.now()}`,
      items: [{
        ingredientId: ingredientId.toString(),
        quantity: 1,
        unitPrice: 100,
      }],
    }),
  });
  assert.equal(createResponse.status, 201);
  const created = await createResponse.json();
  assert.equal(created.data.status, "DRAFT");
});

it("allows OWNER receipt exactly once and increments stock once", async () => {
  const inventoryBefore = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  const createResponse = await fetch(`${baseUrl}/api/purchases`, {
    method: "POST",
    headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
    body: JSON.stringify({
      supplierId: supplierId.toString(),
      invoiceNumber: `HTTP-RBAC-OWNER-RECEIVE-${Date.now()}`,
      items: [{
        ingredientId: ingredientId.toString(),
        quantity: 2.5,
        unitPrice: 100,
      }],
    }),
  });
  assert.equal(createResponse.status, 201);
  const created = await createResponse.json();
  assert.equal(created.data.status, "DRAFT");

  const receiveResponse = await fetch(
    `${baseUrl}/api/purchases/${created.data.id}/receive`,
    {
      method: "POST",
      headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
      body: "{}",
    },
  );
  assert.equal(receiveResponse.status, 200);
  const received = await receiveResponse.json();
  assert.equal(received.data.status, "RECEIVED");

  const inventoryAfter = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  assert.equal(
    inventoryAfter.quantity.minus(inventoryBefore.quantity).toString(),
    "2.5",
  );
  const movements = await prisma.stock_movements.count({
    where: {
      reference_type: "PURCHASE",
      reference_id: BigInt(created.data.id),
      movement_type: "PURCHASE_IN",
    },
  });
  assert.equal(movements, 1);

  const secondReceive = await fetch(
    `${baseUrl}/api/purchases/${created.data.id}/receive`,
    {
      method: "POST",
      headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
      body: "{}",
    },
  );
  assert.equal(secondReceive.status, 409);
  const inventoryUnchanged = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  assert.equal(inventoryUnchanged.quantity.toString(), inventoryAfter.quantity.toString());
  assert.equal(
    await prisma.stock_movements.count({
      where: {
        reference_type: "PURCHASE",
        reference_id: BigInt(created.data.id),
        movement_type: "PURCHASE_IN",
      },
    }),
    1,
  );
});

async function createPendingRecommendation(prefix: string) {
  return prisma.purchases.create({
    data: {
      supplier_id: supplierId,
      invoice_number: `${prefix}-${Date.now()}`,
      status: "PENDING_APPROVAL",
      subtotal: "100.00",
      created_by: (await prisma.users.findUniqueOrThrow({
        where: { email: ownerEmail },
      })).id,
      purchase_items: {
        create: [{
          ingredient_id: ingredientId,
          quantity: "1.000",
          unit_price: "100.00",
          line_total: "100.00",
        }],
      },
    },
    include: { purchase_items: true },
  });
}

it("allows OWNER to approve, reject, and edit recommendations", async () => {
  const approve = await createPendingRecommendation("HTTP-RBAC-APPROVE");
  const approveResponse = await fetch(`${baseUrl}/api/agent/approve`, {
    method: "POST",
    headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
    body: JSON.stringify({ purchaseId: approve.id.toString(), action: "APPROVE" }),
  });

  assert.equal(approveResponse.status, 200);
  const approved = await prisma.purchases.findUniqueOrThrow({
    where: { id: approve.id },
  });
  assert.equal(approved.status, "DRAFT");
  assert.ok(approved.reviewed_at);

  const reject = await createPendingRecommendation("HTTP-RBAC-REJECT");
  const rejectResponse = await fetch(`${baseUrl}/api/agent/approve`, {
    method: "POST",
    headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
    body: JSON.stringify({ purchaseId: reject.id.toString(), action: "REJECT" }),
  });
  assert.equal(rejectResponse.status, 200);
  const rejected = await prisma.purchases.findUniqueOrThrow({
    where: { id: reject.id },
  });
  assert.equal(rejected.status, "CANCELLED");
  assert.ok(rejected.reviewed_at);

  const edit = await createPendingRecommendation("HTTP-RBAC-EDIT");
  const editItem = edit.purchase_items[0];
  const editResponse = await fetch(`${baseUrl}/api/agent/approve`, {
    method: "POST",
    headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
    body: JSON.stringify({
      purchaseId: edit.id.toString(),
      action: "EDIT",
      items: [{ purchaseItemId: editItem.id.toString(), quantity: 2.5 }],
    }),
  });
  assert.equal(editResponse.status, 200);
  const edited = await prisma.purchases.findUniqueOrThrow({
    where: { id: edit.id },
    include: { purchase_items: true },
  });
  assert.equal(edited.status, "PENDING_APPROVAL");
  assert.equal(Number(edited.purchase_items[0].quantity.toString()), 2.5);
  assert.equal(Number(edited.subtotal.toString()), 250);
});

it("keeps agent analyze OWNER-only and chat available to OWNER/STAFF", async () => {
  const staffAnalyze = await fetch(`${baseUrl}/api/agent/analyze`, {
    method: "POST",
    headers: { ...headers(staffCookie), "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(staffAnalyze.status, 403);

  const ownerAnalyze = await fetch(`${baseUrl}/api/agent/analyze`, {
    method: "POST",
    headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(ownerAnalyze.status, 503);
  const ownerAnalyzeBody = await ownerAnalyze.json();
  assert.equal(ownerAnalyzeBody.error.code, "AI_NOT_CONFIGURED");

  const failedAnalyzeRun = await prisma.agent_runs.findFirstOrThrow({
    where: {
      request_text: "Analisis stok",
      execution_type: "ANALYZE",
      status: "FAILED",
      error_code: "AI_NOT_CONFIGURED",
    },
    select: {
      user_id: true,
      model_id: true,
    },
  });
  const owner = await prisma.users.findUniqueOrThrow({
    where: { email: ownerEmail },
    select: { id: true },
  });
  assert.equal(failedAnalyzeRun.user_id, owner.id);
  assert.ok(failedAnalyzeRun.model_id);

  for (const cookie of [ownerCookie, staffCookie]) {
    const chat = await fetch(`${baseUrl}/api/agent/chat`, {
      method: "POST",
      headers: { ...headers(cookie), "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Halo",
      }),
    });
    assert.equal(chat.status, 503);
    const chatBody = await chat.json();
    assert.equal(chatBody.error.code, "AI_NOT_CONFIGURED");
  }

  const failedChatRuns = await prisma.agent_runs.findMany({
    where: {
      request_text: "Halo",
      execution_type: "CHAT",
      status: "FAILED",
      error_code: "AI_NOT_CONFIGURED",
    },
    select: { model_id: true },
  });
  assert.equal(failedChatRuns.length, 2);
  assert.ok(failedChatRuns.every((run) =>
    run.model_id === "gemini-test-fast",
  ));
});

it("creates and completes FAST_PATH runs for stock snapshot and restock preview", async () => {
  const stockMessage = "Stok apa yang menipis?";
  const stockResponse = await fetch(`${baseUrl}/api/agent/chat`, {
    method: "POST",
    headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
    body: JSON.stringify({ message: stockMessage }),
  });
  assert.equal(stockResponse.status, 200);
  const stockRun = await prisma.agent_runs.findFirstOrThrow({
    where: {
      request_text: stockMessage,
      execution_type: "FAST_PATH",
      status: "SUCCESS",
    },
    select: {
      conversation_id: true,
      model_id: true,
      summary: true,
    },
  });
  assert.ok(stockRun.conversation_id);
  assert.equal(stockRun.model_id, null);
  assert.ok(stockRun.summary?.length);

  const restockMessage = "Buat preview rekomendasi restock";
  const restockResponse = await fetch(`${baseUrl}/api/agent/chat`, {
    method: "POST",
    headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
    body: JSON.stringify({ message: restockMessage }),
  });
  assert.equal(restockResponse.status, 200);
  const restockRun = await prisma.agent_runs.findFirstOrThrow({
    where: {
      request_text: restockMessage,
      execution_type: "FAST_PATH",
      status: "SUCCESS",
    },
    select: {
      conversation_id: true,
      model_id: true,
      summary: true,
    },
  });
  assert.ok(restockRun.conversation_id);
  assert.equal(restockRun.model_id, null);
  assert.ok(restockRun.summary?.length);
});

it("keeps FAST_PATH chat response successful when Agent Run persistence fails", async () => {
  const message = "Stok fail-open observability";
  await prisma.$executeRawUnsafe(
    "RENAME TABLE `agent_runs` TO `agent_runs_failopen`",
  );

  try {
    const response = await fetch(`${baseUrl}/api/agent/chat`, {
      method: "POST",
      headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    assert.equal(response.status, 200);
    assert.ok((await response.text()).length > 0);
  } finally {
    await prisma.$executeRawUnsafe(
      "RENAME TABLE `agent_runs_failopen` TO `agent_runs`",
    );
  }

  assert.equal(
    await prisma.agent_runs.count({
      where: { request_text: message },
    }),
    0,
  );
});

it("allows STAFF to view recommendations but blocks mutations", async () => {
  const recommendation = await createPendingRecommendation("HTTP-RBAC-STAFF-VIEW");
  const listResponse = await fetch(`${baseUrl}/api/purchases`, {
    headers: headers(staffCookie),
  });
  assert.equal(listResponse.status, 200);
  const list = await listResponse.json();
  assert.ok(list.data.some((purchase: { id: string }) =>
    purchase.id === recommendation.id.toString(),
  ));

  for (const action of ["APPROVE", "REJECT"]) {
    const response = await fetch(`${baseUrl}/api/agent/approve`, {
      method: "POST",
      headers: { ...headers(staffCookie), "Content-Type": "application/json" },
      body: JSON.stringify({
        purchaseId: recommendation.id.toString(),
        action,
      }),
    });
    assert.equal(response.status, 403);
  }

  const editResponse = await fetch(`${baseUrl}/api/agent/approve`, {
    method: "POST",
    headers: { ...headers(staffCookie), "Content-Type": "application/json" },
    body: JSON.stringify({
      purchaseId: recommendation.id.toString(),
      action: "EDIT",
      items: [{
        purchaseItemId: recommendation.purchase_items[0].id.toString(),
        quantity: 2,
      }],
    }),
  });
  assert.equal(editResponse.status, 403);

  const unchanged = await prisma.purchases.findUniqueOrThrow({
    where: { id: recommendation.id },
    include: { purchase_items: true },
  });
  assert.equal(unchanged.status, "PENDING_APPROVAL");
  assert.equal(unchanged.reviewed_by, null);
  assert.equal(unchanged.reviewed_at, null);
  assert.equal(
    unchanged.purchase_items[0].quantity.toString(),
    recommendation.purchase_items[0].quantity.toString(),
  );
});

it("locks at the fifth login failure and resets after the window", async () => {
  await clearLoginFailures(staffEmail);
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { ...headers("", "203.0.113.60"), "Content-Type": "application/json" },
      body: JSON.stringify({ email: staffEmail, password: "wrong-password" }),
    });
    assert.equal(response.status, 401, `failure ${attempt}`);
  }

  const fifth = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { ...headers("", "203.0.113.60"), "Content-Type": "application/json" },
    body: JSON.stringify({ email: staffEmail, password: "wrong-password" }),
  });
  assert.equal(fifth.status, 429);

  await clearLoginFailures(staffEmail);
  await prisma.login_rate_limits.create({
    data: {
      email_hash: hashLoginEmail(staffEmail),
      failed_attempts: 4,
      window_started_at: new Date(Date.now() - 16 * 60 * 1000),
      locked_until: null,
    },
  });
  const reset = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { ...headers("", "203.0.113.61"), "Content-Type": "application/json" },
    body: JSON.stringify({ email: staffEmail, password: "wrong-password" }),
  });
  assert.equal(reset.status, 401);
  const record = await prisma.login_rate_limits.findUniqueOrThrow({
    where: { email_hash: hashLoginEmail(staffEmail) },
  });
  assert.equal(record.failed_attempts, 1);
  assert.equal(record.locked_until, null);
});

it("blocks STAFF purchase receipt and AI recommendation edit/review", async () => {
  const staffPurchase = await prisma.purchases.create({
    data: {
      supplier_id: supplierId,
      invoice_number: `HTTP-RBAC-RECEIVE-${Date.now()}`,
      status: "DRAFT",
      purchase_items: {
        create: [{
          ingredient_id: ingredientId,
          quantity: "1.000",
          unit_price: "100.00",
          line_total: "100.00",
        }],
      },
    },
  });

  const receiveResponse = await fetch(
    `${baseUrl}/api/purchases/${staffPurchase.id}/receive`,
    {
      method: "POST",
      headers: { ...headers(staffCookie), "Content-Type": "application/json" },
      body: "{}",
    },
  );
  assert.equal(receiveResponse.status, 403);

  for (const action of ["EDIT", "APPROVE", "REJECT"]) {
    const body = action === "EDIT"
      ? { purchaseId: staffPurchase.id.toString(), action, items: [] }
      : { purchaseId: staffPurchase.id.toString(), action };
    const response = await fetch(`${baseUrl}/api/agent/approve`, {
      method: "POST",
      headers: { ...headers(staffCookie), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 403);
  }

  const unchangedPurchase = await prisma.purchases.findUniqueOrThrow({
    where: { id: staffPurchase.id },
  });
  assert.equal(unchangedPurchase.status, "DRAFT");
  assert.equal(
    await prisma.stock_movements.count({
      where: {
        reference_type: "PURCHASE",
        reference_id: staffPurchase.id,
      },
    }),
    0,
  );
});

it("does not expose supplier or financial fields to STAFF", async () => {
  const supplierResponse = await fetch(`${baseUrl}/api/suppliers`, {
    headers: headers(staffCookie),
  });
  assert.equal(supplierResponse.status, 200);
  const supplierText = await supplierResponse.text();
  assert.doesNotMatch(supplierText, /Sensitive Contact|081234567890|supplier-sensitive@example\.test|Sensitive Address/);

  const purchaseResponse = await fetch(`${baseUrl}/api/purchases`, {
    headers: headers(staffCookie),
  });
  assert.equal(purchaseResponse.status, 200);
  const purchaseText = await purchaseResponse.text();
  assert.doesNotMatch(purchaseText, /subtotal|unitPrice|purchasePrice|Sensitive Contact/);
});

it("rejects OWNER HTTP receipt after its ingredient becomes inactive", async () => {
  const inventoryBefore = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  const createResponse = await fetch(`${baseUrl}/api/purchases`, {
    method: "POST",
    headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
    body: JSON.stringify({
      supplierId: supplierId.toString(),
      invoiceNumber: `HTTP-RBAC-INACTIVE-${Date.now()}`,
      items: [{
        ingredientId: ingredientId.toString(),
        quantity: 1,
        unitPrice: 100,
      }],
    }),
  });
  assert.equal(createResponse.status, 201);
  const created = await createResponse.json();

  await prisma.ingredients.update({
    where: { id: ingredientId },
    data: { is_active: false },
  });

  const receiveResponse = await fetch(
    `${baseUrl}/api/purchases/${created.data.id}/receive`,
    {
      method: "POST",
      headers: { ...headers(ownerCookie), "Content-Type": "application/json" },
      body: "{}",
    },
  );
  assert.equal(receiveResponse.status, 409);

  const purchase = await prisma.purchases.findUniqueOrThrow({
    where: { id: BigInt(created.data.id) },
  });
  assert.equal(purchase.status, "DRAFT");
  const inventoryAfter = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  assert.equal(inventoryAfter.quantity.toString(), inventoryBefore.quantity.toString());
  assert.equal(
    await prisma.stock_movements.count({
      where: { reference_type: "PURCHASE", reference_id: BigInt(created.data.id) },
    }),
    0,
  );

  await prisma.ingredients.update({
    where: { id: ingredientId },
    data: { is_active: true },
  });
});

it("does not accept client transaction prices and uses server menu price", async () => {
  const menuItem = await prisma.menu_items.create({
    data: {
      sku: `HTTP-RBAC-PRICE-${Date.now()}`,
      name: "HTTP RBAC Server Price",
      selling_price: "42.50",
      menu_item_ingredients: {
        create: { ingredient_id: ingredientId, quantity: "1.000" },
      },
    },
  });

  const tampered = await fetch(`${baseUrl}/api/transactions`, {
    method: "POST",
    headers: {
      ...headers(ownerCookie),
      "Content-Type": "application/json",
      "Idempotency-Key": `http-tampered-${Date.now()}`,
    },
    body: JSON.stringify({
      paymentMethod: "CASH",
      items: [{ menuItemId: menuItem.id.toString(), quantity: 1, unitPrice: 0.01 }],
    }),
  });
  assert.equal(tampered.status, 400);

  const idempotencyKey = `http-server-price-${Date.now()}`;
  const inventoryBefore = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  const serverPriced = await fetch(`${baseUrl}/api/transactions`, {
    method: "POST",
    headers: {
      ...headers(ownerCookie),
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      paymentMethod: "CASH",
      items: [{ menuItemId: menuItem.id.toString(), quantity: 1 }],
    }),
  });
  assert.equal(serverPriced.status, 201);
  const created = await serverPriced.json();
  assert.equal(Number(created.data.totalAmount), 42.5);
  assert.equal(Number(created.data.items[0].unitPrice), 42.5);

  const retry = await fetch(`${baseUrl}/api/transactions`, {
    method: "POST",
    headers: {
      ...headers(ownerCookie),
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      paymentMethod: "CASH",
      items: [{ menuItemId: menuItem.id.toString(), quantity: 1 }],
    }),
  });
  assert.equal(retry.status, 201);
  const retried = await retry.json();
  assert.equal(retried.data.id, created.data.id);
  const inventoryAfter = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  assert.equal(
    inventoryBefore.quantity.minus(inventoryAfter.quantity).toString(),
    "1",
  );

  const inventoryBeforeConcurrent = await prisma.inventory.findUniqueOrThrow({
    where: { ingredient_id: ingredientId },
  });
  const concurrentKey = `http-concurrent-${Date.now()}`;
  let concurrentJsonA: { data: { id: string } } | null = null;
  let concurrentJsonB: { data: { id: string } } | null = null;
  try {
    const [concurrentA, concurrentB] = await Promise.all([
      fetch(`${baseUrl}/api/transactions`, {
        method: "POST",
        headers: {
          ...headers(ownerCookie),
          "Content-Type": "application/json",
          "Idempotency-Key": concurrentKey,
        },
        body: JSON.stringify({
          paymentMethod: "CASH",
          items: [{ menuItemId: menuItem.id.toString(), quantity: 1 }],
        }),
      }),
      fetch(`${baseUrl}/api/transactions`, {
        method: "POST",
        headers: {
          ...headers(ownerCookie),
          "Content-Type": "application/json",
          "Idempotency-Key": concurrentKey,
        },
        body: JSON.stringify({
          paymentMethod: "CASH",
          items: [{ menuItemId: menuItem.id.toString(), quantity: 1 }],
        }),
      }),
    ]);
    assert.equal(concurrentA.status, 201);
    assert.equal(concurrentB.status, 201);
    concurrentJsonA = await concurrentA.json();
    concurrentJsonB = await concurrentB.json();
    assert.equal(concurrentJsonA!.data.id, concurrentJsonB!.data.id);

    const concurrentTransactionCount = await prisma.transactions.count({
      where: {
        created_by: (
          await prisma.users.findUniqueOrThrow({
            where: { email: ownerEmail },
            select: { id: true },
          })
        ).id,
        idempotency_key: concurrentKey,
      },
    });
    assert.equal(concurrentTransactionCount, 1);

    const concurrentMovementCount = await prisma.stock_movements.count({
      where: {
        reference_type: "TRANSACTION",
        reference_id: BigInt(concurrentJsonA!.data.id),
      },
    });
    assert.equal(concurrentMovementCount, 1);

    const inventoryAfterConcurrent = await prisma.inventory.findUniqueOrThrow({
      where: { ingredient_id: ingredientId },
    });
    assert.equal(
      inventoryBeforeConcurrent.quantity
        .minus(inventoryAfterConcurrent.quantity)
        .toString(),
      "1",
    );
  } finally {
    if (concurrentJsonA?.data?.id) {
      await prisma.stock_movements.deleteMany({
        where: {
          reference_type: "TRANSACTION",
        reference_id: BigInt(concurrentJsonA!.data.id),
        },
      });
      await prisma.transactions.deleteMany({
        where: { id: BigInt(concurrentJsonA!.data.id) },
      });
    }
  }
  await prisma.transaction_items.deleteMany({
    where: { menu_item_id: menuItem.id },
  });
  await prisma.menu_item_ingredients.deleteMany({
    where: { menu_item_id: menuItem.id },
  });
  await prisma.menu_items.delete({ where: { id: menuItem.id } });
});
