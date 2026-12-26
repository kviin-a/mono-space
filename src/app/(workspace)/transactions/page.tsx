import Link from "next/link";
import { AdminTranslatedContent } from "@/components/admin-language";
import { StatusBadge } from "@/components/inventory-ui";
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

export default async function TransactionsPage() {
  const user = await requireWorkspacePageUser();
  const transactions = await listTransactions(user.role);
  const revenue = transactions.reduce(
    (total, transaction) =>
      total + (transaction.totalAmount ? Number(transaction.totalAmount) : 0),
    0,
  );

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <div className="flex flex-wrap items-center gap-lg border-b border-rule pb-md text-body-md">
          <span>{transactions.length} transactions in database</span>
          <span className="text-rule">/</span>
          <span>
            Total recorded{" "}
            {user.role === "OWNER" ? (
              <strong className="font-mono">{formatCurrency(String(revenue))}</strong>
            ) : (
              <strong className="font-mono">—</strong>
            )}
          </span>
        </div>
        {transactions.length ? (
          <div className="ledger-scroll">
            <table className="ledger-table min-w-[1050px] text-body-sm">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Date</th>
                  <th>Items sold</th>
                  <th className="text-right">Quantity</th>
                  <th className="text-right">Total</th>
                  <th>Payment method</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td className="font-mono text-mono-sm">
                      <Link href={`/transactions/${transaction.id}`} className="text-olive-strong">
                        {transaction.code}
                      </Link>
                    </td>
                    <td className="font-mono text-mono-sm text-text-muted">
                      {formatDate(transaction.transactionDate)}
                    </td>
                    <td>
                      {transaction.items.map((item) => item.menuItem.name).join(", ")}
                    </td>
                    <td className="text-right font-mono text-mono-sm">
                      {transaction.items.reduce((total, item) => total + item.quantity, 0)}
                    </td>
                    <td className="text-right font-mono text-mono-sm">
                      {transaction.totalAmount
                        ? formatCurrency(transaction.totalAmount)
                        : "—"}
                    </td>
                    <td className="text-text-muted">{transaction.paymentMethod}</td>
                    <td>
                      <StatusBadge
                        tone={transaction.status === "COMPLETED" ? "normal" : "neutral"}
                      >
                        {transaction.status}
                      </StatusBadge>
                    </td>
                    <td className="text-right">
                      <Link href={`/transactions/${transaction.id}`}>Detail</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-panel border border-rule bg-white p-lg text-center text-body-sm text-text-muted">
            No transactions are registered in the database yet.
          </p>
        )}
      </main>
    </AdminTranslatedContent>
  );
}
