import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTranslatedContent } from "@/components/admin-language";
import { StatusBadge } from "@/components/inventory-ui";
import { PurchaseActions } from "@/components/purchase-actions";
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
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

export const instant = false;

export default async function PurchaseDetailPage({
  params,
}: PageProps<"/purchases/[id]/approval">) {
  const user = await requireWorkspacePageUser();
  const { id } = await params;
  const purchases = await listPurchases(user.role);
  const purchase = purchases.find((item) => item.id === id);
  if (!purchase) notFound();

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <div className="flex flex-wrap items-center gap-lg rounded-panel border border-rule bg-white p-md">
          <div>
            <span className="block text-body-sm text-text-muted">Purchase ID</span>
            <strong className="font-mono text-mono-md">
              {purchase.invoiceNumber ?? `PO-${purchase.id}`}
            </strong>
          </div>
          <div className="border-l border-rule pl-lg">
            <span className="block text-body-sm text-text-muted">Supplier</span>
            <span className="text-body-sm">{purchase.supplier.name}</span>
          </div>
          <div className="border-l border-rule pl-lg">
            <span className="block text-body-sm text-text-muted">Date</span>
            <span className="font-mono text-mono-sm">{formatDate(purchase.purchaseDate)}</span>
          </div>
          <span className="ml-auto">
            <StatusBadge tone={purchase.status === "RECEIVED" ? "normal" : "neutral"}>
              {purchase.status.replaceAll("_", " ")}
            </StatusBadge>
          </span>
        </div>
        <section className="space-y-md">
          <div className="flex flex-wrap items-baseline justify-between gap-sm">
            <h2 className="font-title text-section-title">
              Purchase items ({purchase.items.length})
            </h2>
            <strong className="font-mono text-mono-lg">
              {formatCurrency(purchase.subtotal)}
            </strong>
          </div>
          {purchase.items.length ? (
            <div className="ledger-scroll">
              <table className="ledger-table min-w-[760px] text-body-sm">
                <thead>
                  <tr>
                    <th>Ingredient</th>
                    <th>SKU</th>
                    <th>Unit</th>
                    <th className="text-right">Unit price</th>
                    <th className="text-right">Quantity</th>
                    <th className="text-right">Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {purchase.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.ingredient.name}</td>
                      <td className="font-mono text-mono-sm">{item.ingredient.sku}</td>
                      <td>{item.ingredient.unit}</td>
                      <td className="text-right font-mono text-mono-sm">
                        {formatCurrency(item.unitPrice)}
                      </td>
                      <td className="text-right font-mono text-mono-sm">{item.quantity}</td>
                      <td className="text-right font-mono text-mono-sm">
                        {formatCurrency(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-body-sm text-text-muted">This purchase has no items.</p>
          )}
        </section>
        {purchase.notes ? (
          <p className="text-body-sm text-text-muted">Notes: {purchase.notes}</p>
        ) : null}
        <PurchaseActions
          purchaseId={purchase.id}
          status={purchase.status}
          isOwner={user.role === "OWNER"}
        />
        <Link href="/purchases" className="text-body-sm text-olive-strong hover:underline">
          ← Back to purchases
        </Link>
      </main>
    </AdminTranslatedContent>
  );
}
