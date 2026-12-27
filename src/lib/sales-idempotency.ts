export type SalesIdempotencyPayload = {
  paymentMethod: string;
  notes?: string | null;
  items: Array<{ menuItemId: string; quantity: number }>;
};

export type SalesIdempotencyState = {
  key: string;
  fingerprint: string;
};

export function formFingerprint(values: SalesIdempotencyPayload): string {
  const normalized = {
    paymentMethod: values.paymentMethod,
    notes: (values.notes ?? "").trim(),
    items: values.items
      .map((item) => ({
        menuItemId: item.menuItemId,
        quantity: item.quantity,
      }))
      .sort((a, b) => a.menuItemId.localeCompare(b.menuItemId)),
  };
  return JSON.stringify(normalized);
}

export function resolveSalesIdempotencyKey(
  state: SalesIdempotencyState | null,
  fingerprint: string,
  createKey: () => string,
): SalesIdempotencyState {
  if (state?.fingerprint === fingerprint) {
    return state;
  }
  return { key: createKey(), fingerprint };
}

export function clearSalesIdempotencyKey(): null {
  return null;
}

export function tryBeginSalesSubmit(lock: { current: boolean }): boolean {
  if (lock.current) return false;
  lock.current = true;
  return true;
}

export function endSalesSubmit(lock: { current: boolean }) {
  lock.current = false;
}
