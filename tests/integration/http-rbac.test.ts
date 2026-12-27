import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";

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
  ingredientId = ingredient.id;

  ownerCookie = await login(ownerEmail, "HTTP-RBAC-Owner-123", "203.0.113.51");
  staffCookie = await login(staffEmail, "HTTP-RBAC-Staff-123", "203.0.113.52");
});

after(async () => {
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
