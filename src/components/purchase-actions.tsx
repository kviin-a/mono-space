"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAdminLanguage } from "@/components/admin-language";

type Action = "APPROVE" | "REJECT" | "RECEIVE";

const labels = {
  en: {
    APPROVE: "Approve",
    REJECT: "Reject",
    RECEIVE: "Receive goods",
    confirmReject: "Reject this recommendation? This cannot be undone.",
    confirmReceive: "Receive these goods? Stock will increase and this cannot be undone.",
    failed: "The action failed. Try again.",
  },
  id: {
    APPROVE: "Setujui",
    REJECT: "Tolak",
    RECEIVE: "Terima barang",
    confirmReject: "Tolak rekomendasi ini? Tindakan ini tidak bisa dibatalkan.",
    confirmReceive: "Terima barang ini? Stok akan bertambah dan tidak bisa dibatalkan.",
    failed: "Tindakan gagal. Coba lagi.",
  },
};

export function PurchaseActions({
  purchaseId,
  status,
  isOwner,
}: {
  purchaseId: string;
  status: string;
  isOwner: boolean;
}) {
  const router = useRouter();
  const { locale } = useAdminLanguage();
  const text = labels[locale];
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");

  const actions: Action[] =
    status === "PENDING_APPROVAL" && isOwner
      ? ["APPROVE", "REJECT"]
      : status === "DRAFT"
        ? ["RECEIVE"]
        : [];

  async function run(action: Action) {
    if (action === "REJECT" && !window.confirm(text.confirmReject)) return;
    if (action === "RECEIVE" && !window.confirm(text.confirmReceive)) return;

    setIsBusy(true);
    setError("");
    try {
      const response =
        action === "RECEIVE"
          ? await fetch(`/api/purchases/${purchaseId}/receive`, { method: "POST" })
          : await fetch("/api/agent/approve", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ purchaseId, action }),
            });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        setError(payload?.error?.message ?? text.failed);
      }
      // Refresh on failure too: a 409 means someone else already changed the status.
      router.refresh();
    } catch {
      setError(text.failed);
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div data-admin-ui className="flex flex-wrap items-center gap-sm">
      {actions.map((action) => (
        <button
          key={action}
          type="button"
          disabled={isBusy}
          onClick={() => run(action)}
          className={`min-h-[34px] rounded-control px-md py-sm text-label-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong focus-visible:ring-offset-2 disabled:opacity-50 ${
            action === "REJECT"
              ? "border border-rule bg-white"
              : "bg-olive-strong text-white hover:opacity-90"
          }`}
        >
          {text[action]}
        </button>
      ))}
      {error ? (
        <p role="alert" className="text-body-sm text-critical">
          {error}
        </p>
      ) : null}
    </div>
  );
}
