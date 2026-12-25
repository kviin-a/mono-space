import type { AgentPurchaseDecision } from "@/services/purchase.service";

type ParseResult<T> = { value: T } | { error: string };
const maxUnsignedBigInt = BigInt("18446744073709551615");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseId(value: unknown, key: string): ParseResult<bigint> {
  if (
    typeof value !== "string" &&
    (typeof value !== "number" || !Number.isSafeInteger(value))
  ) {
    return { error: `${key} harus berupa ID bilangan bulat positif` };
  }

  const text = String(value);
  if (!/^[1-9]\d*$/.test(text)) {
    return { error: `${key} harus berupa ID bilangan bulat positif` };
  }

  const id = BigInt(text);
  if (id > maxUnsignedBigInt) {
    return { error: `${key} melebihi batas ID yang didukung` };
  }

  return { value: id };
}

function parseQuantity(value: unknown): ParseResult<number> {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value > 999_999_999.999 ||
    Number(value.toFixed(3)) !== value
  ) {
    return {
      error: "quantity harus positif dengan maksimal 3 angka desimal",
    };
  }

  return { value };
}

function parseEditItems(
  value: unknown,
): ParseResult<Extract<AgentPurchaseDecision, { action: "EDIT" }>["items"]> {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100) {
    return { error: "items edit harus berisi 1 sampai 100 item" };
  }

  const items: Extract<AgentPurchaseDecision, { action: "EDIT" }>["items"] =
    [];
  const seenIds = new Set<string>();

  for (const rawItem of value) {
    if (!isRecord(rawItem)) {
      return { error: "Setiap item edit harus berupa object" };
    }

    const unknownKey = Object.keys(rawItem).find(
      (key) => !["purchaseItemId", "quantity"].includes(key),
    );
    if (unknownKey) {
      return { error: `Field item edit tidak dikenal: ${unknownKey}` };
    }

    const purchaseItemId = parseId(rawItem.purchaseItemId, "purchaseItemId");
    if ("error" in purchaseItemId) return purchaseItemId;

    const idText = purchaseItemId.value.toString();
    if (seenIds.has(idText)) {
      return { error: "purchaseItemId tidak boleh duplikat" };
    }
    seenIds.add(idText);

    const quantity = parseQuantity(rawItem.quantity);
    if ("error" in quantity) return quantity;

    items.push({
      purchaseItemId: purchaseItemId.value,
      quantity: quantity.value,
    });
  }

  return { value: items };
}

export function parseAgentPurchaseDecision(
  value: unknown,
): ParseResult<AgentPurchaseDecision & { purchaseId: bigint }> {
  if (!isRecord(value)) {
    return { error: "Body harus berupa object JSON" };
  }

  const unknownKey = Object.keys(value).find(
    (key) => !["purchaseId", "action", "items"].includes(key),
  );
  if (unknownKey) {
    return { error: `Field tidak dikenal: ${unknownKey}` };
  }

  const purchaseId = parseId(value.purchaseId, "purchaseId");
  if ("error" in purchaseId) return purchaseId;

  if (value.action === "APPROVE" || value.action === "REJECT") {
    if (value.items !== undefined) {
      return { error: "items hanya dapat dikirim untuk action EDIT" };
    }

    return {
      value: {
        purchaseId: purchaseId.value,
        action: value.action,
      },
    };
  }

  if (value.action === "EDIT") {
    const items = parseEditItems(value.items);
    if ("error" in items) return items;

    return {
      value: {
        purchaseId: purchaseId.value,
        action: "EDIT",
        items: items.value,
      },
    };
  }

  return { error: "action harus APPROVE, REJECT, atau EDIT" };
}
