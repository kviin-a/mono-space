
import Link from "next/link";
import { AdminTranslatedContent } from "@/components/admin-language";
import { StatusBadge } from "@/components/inventory-ui";
import { listPurchases } from "@/services/purchase.service";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

function formatCurrency(value: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function statusTone(status: string) {
  if (status === "RECEIVED") return "normal" as const;
  if (status === "PENDING_APPROVAL") return "low" as const;
  if (status === "CANCELLED") return "critical" as const;
  return "neutral" as const;
}

export const instant = false;

export default async function PurchasesPage() {
  const user = await requireWorkspacePageUser();
  const isOwner = user.role === "OWNER";

  const purchases = await listPurchases(user.role);

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <div className="flex flex-wrap items-baseline justify-between gap-md">
          <div>
            <h2 className="font-title text-section-title">
              Purchase orders
            </h2>
            <p className="mt-xs text-body-sm text-text-muted">
              {purchases.length} records from the database
            </p>
          </div>
        </div>

        {purchases.length ? (
          <div className="ledger-scroll">
            <table className="ledger-table min-w-[700px] text-body-sm">
              <thead>
                <tr>
                  <th>PO number</th>
                  <th>Created</th>

                  {isOwner && <th>Supplier</th>}

                  <th className="text-right">Items</th>

                  {isOwner && (
                    <th className="text-right">Total</th>
                  )}

                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {purchases.map((purchase) => (
                  <tr key={purchase.id}>
                    <td className="font-mono text-mono-sm">
                      {purchase.invoiceNumber ?? `PO-${purchase.id}`}
                    </td>

                    <td className="font-mono text-mono-sm text-text-muted">
                      {formatDate(purchase.purchaseDate)}
                    </td>

                    {isOwner && (
                      <td>
                        {purchase.supplier?.name ?? "-"}
                      </td>
                    )}

                    <td className="text-right">
                      {purchase.items.length}
                    </td>

                    {isOwner && (
                      <td className="text-right font-mono text-mono-sm">
                        {purchase.subtotal !== undefined
                          ? formatCurrency(purchase.subtotal)
                          : "-"}
                      </td>
                    )}

                    <td>
                      <StatusBadge tone={statusTone(purchase.status)}>
                        {purchase.status.replaceAll("_", " ")}
                      </StatusBadge>
                    </td>

                    <td className="text-right">
                      <Link
                        href={`/purchases/${purchase.id}/approval`}
                        className="text-olive-strong"
                      >
                        View details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-panel border border-rule bg-white p-lg text-center text-body-sm text-text-muted">
            No purchase orders are registered in the database yet.
          </p>
        )}
      </main>
    </AdminTranslatedContent>
  );
}
