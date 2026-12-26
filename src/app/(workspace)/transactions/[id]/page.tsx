import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTranslatedContent } from "@/components/admin-language";
import { PrimaryButton, StatusBadge } from "@/components/inventory-ui";
import { listTransactions } from "@/services/transaction.service";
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

export default async function TransactionDetailPage({
  params,
}: PageProps<"/transactions/[id]">) {
  const user = await requireWorkspacePageUser();
  const { id } = await params;
  const transactions = await listTransactions(user.role);
  const transaction = transactions.find((item) => item.id === id);
  if (!transaction) notFound();

  const itemCount = transaction.items.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  return (
    <AdminTranslatedContent>
      <main className="fixed inset-x-0 bottom-0 top-[84px] z-10 flex items-start justify-center overflow-y-auto bg-black/25 px-md py-lg sm:px-xl lg:left-[232px]">
        <section className="w-full max-w-[720px] overflow-hidden rounded-panel border border-rule bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-rule px-lg py-md">
            <div className="flex flex-wrap items-center gap-sm">
              <h2 className="font-title text-section-title">{transaction.code}</h2>
              <StatusBadge tone={transaction.status === "COMPLETED" ? "normal" : "neutral"}>
                {transaction.status}
              </StatusBadge>
            </div>
            <Link
              href="/transactions"
              aria-label="Close"
              className="grid size-8 place-items-center rounded-control border border-rule text-text-muted"
            >
              ×
            </Link>
          </div>
          <div className="grid gap-md border-b border-rule bg-background p-md sm:grid-cols-4">
            <div>
              <span className="block text-body-sm text-text-muted">Date &amp; time</span>
              <span className="font-mono text-mono-sm">{formatDate(transaction.transactionDate)}</span>
            </div>
            <div>
              <span className="block text-body-sm text-text-muted">Payment method</span>
              <span className="text-body-sm">{transaction.paymentMethod}</span>
            </div>
            <div>
              <span className="block text-body-sm text-text-muted">Transaction ID</span>
              <span className="font-mono text-mono-sm">{transaction.id}</span>
            </div>
            <div className="text-left sm:text-right">
              <span className="block text-body-sm text-text-muted">Total</span>
              <strong className="font-mono text-mono-lg">
                {transaction.totalAmount
                  ? formatCurrency(transaction.totalAmount)
                  : "—"}
              </strong>
            </div>
          </div>
          <div className="space-y-lg p-md sm:p-lg">
            <section>
              <h3 className="mb-sm font-title text-section-title">
                Line items ({itemCount})
              </h3>
              <div className="ledger-scroll">
                <table className="ledger-table text-body-sm">
                  <thead>
                    <tr>
                      <th>Menu item</th>
                      <th className="text-right">Qty</th>
                      <th className="text-right">Unit price</th>
                      <th className="text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transaction.items.map((item) => (
                      <tr key={item.id}>
                        <td>{item.menuItem.name}</td>
                        <td className="text-right font-mono text-mono-sm">{item.quantity}</td>
                        <td className="text-right font-mono text-mono-sm text-text-muted">
                          {item.unitPrice ? formatCurrency(item.unitPrice) : "—"}
                        </td>
                        <td className="text-right font-mono text-mono-sm">
                          {item.lineTotal ? formatCurrency(item.lineTotal) : "—"}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-background">
                      <td colSpan={3}>Total</td>
                      <td className="text-right font-mono text-mono-sm">
                        {transaction.totalAmount
                          ? formatCurrency(transaction.totalAmount)
                          : "—"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
            <div className="flex flex-wrap items-center justify-between gap-md border-t border-rule pt-sm">
              <p className="text-body-sm text-text-muted">
                Transaction details loaded from the database.
              </p>
              <PrimaryButton href="/transactions">Close</PrimaryButton>
            </div>
          </div>
        </section>
      </main>
    </AdminTranslatedContent>
  );
}
