"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { AdminTranslatedContent } from "@/components/admin-language";

type MenuItem = {
  id: string;
  sku: string;
  name: string;
  sellingPrice: string;
  description: string | null;
  isActive: boolean;
  recipes: Array<{
    ingredientId: string;
    sku: string;
    name: string;
    unit: string;
    quantity: string;
  }>;
};

type PaymentMethod = "CASH" | "QRIS" | "DEBIT" | "CREDIT" | "TRANSFER" | "OTHER";

export type FormValues = {
  paymentMethod: PaymentMethod;
  notes: string;
  items: Array<{ menuItemId: string; quantity: number }>;
};

type FormErrors = {
  paymentMethod?: string;
  items?: string;
  notes?: string;
  _server?: string;
};

const emptyItem = { menuItemId: "", quantity: 1 };

function emptyForm(): FormValues {
  return { paymentMethod: "CASH", notes: "", items: [emptyItem] };
}

function emptyErrors(): FormErrors {
  return {};
}

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};

  if (!values.paymentMethod) {
    errors.paymentMethod = "Pilih metode pembayaran.";
  }

  if (values.items.length === 0) {
    errors.items = "Tambahkan minimal satu item.";
  } else {
    let itemsError = false;
    for (const item of values.items) {
      if (!item.menuItemId) {
        itemsError = true;
        break;
      }
      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        itemsError = true;
        break;
      }
    }
    if (itemsError) {
      errors.items = "Setiap item memerlukan menu dan jumlah yang valid.";
    }
  }

  if (values.notes.length > 16_000) {
    errors.notes = "Catatan maksimal 16000 karakter.";
  }

  return errors;
}

export function formFingerprint(values: FormValues): string {
  const normalized = {
    paymentMethod: values.paymentMethod,
    notes: values.notes.trim(),
    items: values.items
      .map((item) => ({ menuItemId: item.menuItemId, quantity: item.quantity }))
      .sort((a, b) => a.menuItemId.localeCompare(b.menuItemId)),
  };
  return JSON.stringify(normalized);
}

async function recordSale(
  values: FormValues,
  idempotencyKey: string,
): Promise<{ ok: boolean; error?: string; data?: unknown }> {
  try {
    const response = await fetch("/api/transactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        paymentMethod: values.paymentMethod,
        notes: values.notes || null,
        items: values.items.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
        })),
      }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      return {
        ok: false,
        error: payload?.error?.message ?? "Gagal mencatat penjualan.",
      };
    }

    return { ok: true, data: await response.json() };
  } catch {
    return { ok: false, error: "Gagal terhubung ke server. Coba lagi." };
  }
}

type SalesFormProps = {
  menuItems: MenuItem[];
};

export function SalesForm({ menuItems }: SalesFormProps) {
  const activeMenuItems = menuItems.filter((item) => item.isActive);

  const [values, setValues] = useState<FormValues>(emptyForm());
  const [errors, setErrors] = useState<FormErrors>(emptyErrors());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "ok" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [payloadFingerprint, setPayloadFingerprint] = useState<string | null>(null);

  const handleChange = useCallback(
    (field: keyof FormValues, value: unknown) => {
      setValues((prev) => ({ ...prev, [field]: value }));
      setErrors(emptyErrors());
      setStatus("idle");
      setStatusMessage("");
      // Invalidate the idempotency key when the payload changes.
      setIdempotencyKey(null);
      setPayloadFingerprint(null);
    },
    [],
  );

  const handleItemChange = useCallback(
    (index: number, field: keyof FormValues["items"][number], value: unknown) => {
      setValues((prev) => {
        const next = [...prev.items];
        next[index] = { ...next[index], [field]: value };
        return { ...prev, items: next };
      });
      setErrors(emptyErrors());
      setStatus("idle");
      setStatusMessage("");
      setIdempotencyKey(null);
      setPayloadFingerprint(null);
    },
    [],
  );

  const handleAddItem = useCallback(() => {
    setValues((prev) => ({ ...prev, items: [...prev.items, { ...emptyItem }] }));
    setErrors(emptyErrors());
    setStatus("idle");
    setStatusMessage("");
    setIdempotencyKey(null);
    setPayloadFingerprint(null);
  }, []);

  const handleRemoveItem = useCallback((index: number) => {
    setValues((prev) => {
      const next = [...prev.items];
      next.splice(index, 1);
      if (next.length === 0) next.push({ ...emptyItem });
      return { ...prev, items: next };
    });
    setErrors(emptyErrors());
    setStatus("idle");
    setStatusMessage("");
    setIdempotencyKey(null);
    setPayloadFingerprint(null);
  }, []);

  const handleSubmit = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors = validate(values);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setStatus("error");
      setStatusMessage("Perbaiki kesalahan pada formulir.");
      return;
    }

    const currentFingerprint = formFingerprint(values);

    // Reuse the existing key when the payload is unchanged (retry),
    // otherwise generate a new key for the new payload.
    let key = idempotencyKey;
    if (!key || payloadFingerprint !== currentFingerprint) {
      key = crypto.randomUUID();
      setIdempotencyKey(key);
      setPayloadFingerprint(currentFingerprint);
    }

    setIsSubmitting(true);
    setStatus("saving");
    setStatusMessage("Menyimpan transaksi...");

    const result = await recordSale(values, key);

    setIsSubmitting(false);
    if (result.ok) {
      setStatus("ok");
      setStatusMessage("Transaksi berhasil dicatat dan stok telah diperbarui.");
      setValues(emptyForm());
      setErrors(emptyErrors());
      // Clear the idempotency key after a successful transaction.
      setIdempotencyKey(null);
      setPayloadFingerprint(null);
    } else {
      setStatus("error");
      setStatusMessage(result.error ?? "Gagal mencatat penjualan.");
    }
  }, [values, idempotencyKey, payloadFingerprint]);

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <section className="rounded-panel border border-rule bg-white p-lg">
          <div className="flex flex-wrap items-baseline justify-between gap-sm">
            <div>
              <h2 className="font-title text-section-title">Catat Penjualan</h2>
              <p className="mt-xs text-body-sm text-text-muted">
                Rekam transaksi POS dan kurangi stok bahan secara otomatis.
              </p>
            </div>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-xs rounded-control border border-rule bg-white px-md py-sm text-body-sm hover:bg-beige"
            >
              ← Kembali ke Transaksi
            </Link>
          </div>

          {status === "ok" && (
            <div className="mt-md rounded-control border border-olive bg-olive/10 px-md py-sm text-body-sm text-olive-strong">
              {statusMessage}
            </div>
          )}
          {status === "error" && statusMessage && (
            <div className="mt-md rounded-control border border-critical bg-red/10 px-md py-sm text-body-sm text-critical">
              {statusMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-lg space-y-md">
            <div className="grid grid-cols-1 gap-md sm:grid-cols-3">
              <div className="space-y-sm">
                <label className="block text-label-sm text-text-muted">
                  Metode pembayaran
                </label>
                <select
                  value={values.paymentMethod}
                  onChange={(event) =>
                    handleChange("paymentMethod", event.target.value)
                  }
                  disabled={isSubmitting}
                  className="w-full rounded-control border border-rule bg-white px-md py-sm text-body-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong disabled:opacity-50"
                >
                  <option value="CASH">Tunai</option>
                  <option value="QRIS">QRIS</option>
                  <option value="DEBIT">Debit</option>
                  <option value="CREDIT">Kredit</option>
                  <option value="TRANSFER">Transfer</option>
                  <option value="OTHER">Lainnya</option>
                </select>
                {errors.paymentMethod && (
                  <p className="mt-xs text-body-sm text-critical">
                    {errors.paymentMethod}
                  </p>
                )}
              </div>

              <div className="space-y-sm">
                <label className="block text-label-sm text-text-muted">
                  Catatan (opsional)
                </label>
                <textarea
                  value={values.notes}
                  onChange={(event) => handleChange("notes", event.target.value)}
                  disabled={isSubmitting}
                  rows={2}
                  className="w-full rounded-control border border-rule bg-white px-md py-sm text-body-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong disabled:opacity-50"
                  placeholder="Catatan tambahan untuk transaksi ini"
                />
                {errors.notes && (
                  <p className="mt-xs text-body-sm text-critical">
                    {errors.notes}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-sm">
              <label className="block text-label-sm text-text-muted">
                Item yang dijual
              </label>
              <div className="space-y-sm">
                {values.items.map((item, index) => (
                  <div
                    key={index}
                    className="flex flex-wrap items-center gap-sm border border-rule rounded-control p-sm sm:flex sm:items-center"
                  >
                    <select
                      value={item.menuItemId}
                      onChange={(event) =>
                        handleItemChange(index, "menuItemId", event.target.value)
                      }
                      disabled={isSubmitting}
                      className="flex-1 min-w-[200px] rounded-control border border-rule bg-white px-md py-sm text-body-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong disabled:opacity-50"
                    >
                      <option value="">Pilih menu…</option>
                      {activeMenuItems.map((menu) => (
                        <option key={menu.id} value={menu.id}>
                          {menu.name} ({menu.sku})
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-sm sm:w-[120px]">
                      <label className="sr-only">Jumlah</label>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(event) =>
                          handleItemChange(
                            index,
                            "quantity",
                            Number(event.target.value),
                          )
                        }
                        disabled={isSubmitting}
                        className="w-[80px] rounded-control border border-rule bg-white px-md py-sm text-body-sm text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong disabled:opacity-50"
                      />
                    </div>
                    {values.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        disabled={isSubmitting}
                        aria-label="Hapus item"
                        className="rounded-control border border-rule bg-white px-md py-sm text-text-muted hover:bg-beige disabled:opacity-50"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                {errors.items && (
                  <p className="mt-xs text-body-sm text-critical">
                    {errors.items}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleAddItem}
                  disabled={isSubmitting || values.items.length >= 50}
                  className="inline-flex items-center gap-xs rounded-control border border-rule bg-white px-md py-sm text-body-sm hover:bg-beige disabled:opacity-50"
                >
                  + Tambah item
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-control bg-olive-strong text-white px-lg py-sm text-body-sm hover:opacity-90 disabled:opacity-50"
              >
                {isSubmitting ? "Menyimpan…" : "Simpan transaksi"}
              </button>
            </div>
          </form>
        </section>
      </main>
    </AdminTranslatedContent>
  );
}
