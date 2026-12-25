import Link from "next/link";
import { Icon, PrimaryButton, StatusBadge } from "@/components/inventory-ui";
import { transactions } from "@/lib/demo-data";

export default function TransactionsPage() {
  return (
    <main className="space-y-lg px-md py-lg sm:px-xl">
      <div className="flex flex-wrap items-center gap-lg border-b border-rule pb-md text-body-md">
        <span>Today (24 Dec 2026): <strong className="font-mono">86</strong> transactions</span><span className="text-rule">/</span>
        <span>Total <strong className="font-mono">Rp3.182.000</strong></span><span className="text-rule">/</span>
        <span>Average <strong className="font-mono">Rp37.000</strong></span><span className="ml-auto font-mono text-mono-sm text-text-muted">POS synced 07:50</span>
      </div>
      <div className="grid gap-sm lg:grid-cols-[minmax(0,1fr)_180px_180px_auto]">
        <input className="field-control" aria-label="Search transactions" placeholder="⌕  Search transactions..." />
        <select className="field-control" aria-label="Date range"><option>All dates (23-24 Dec)</option><option>Today (24 Dec 2026)</option><option>Yesterday (23 Dec 2026)</option></select>
        <select className="field-control" aria-label="Payment method"><option>All payment methods</option><option>QRIS</option><option>Cash</option><option>Debit Card</option></select>
        <PrimaryButton><Icon name="add" className="size-4" />Add transaction</PrimaryButton>
      </div>
      <div className="ledger-scroll">
        <table className="ledger-table min-w-[1050px] text-body-sm"><thead><tr><th>ID</th><th>Date</th><th>Items sold</th><th className="text-right">Quantity</th><th className="text-right">Total</th><th>Payment method</th><th>Status</th><th className="text-right">Action</th></tr></thead><tbody>{transactions.map((row) => <tr key={row[0]}><td className="font-mono text-mono-sm"><Link href={`/transactions/${row[0]}`} className="text-olive-strong">{row[0]}</Link></td><td className="font-mono text-mono-sm text-text-muted">{row[1]}</td><td>{row[2]}</td><td className="text-right font-mono text-mono-sm">{row[3]}</td><td className="text-right font-mono text-mono-sm">{row[4]}</td><td className="text-text-muted">{row[5]}</td><td><StatusBadge tone={row[6] === "Completed" ? "normal" : "critical"}>{row[6]}</StatusBadge></td><td className="text-right"><Link href={`/transactions/${row[0]}`}>Detail</Link></td></tr>)}</tbody></table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-md text-body-sm"><span className="font-mono text-mono-sm text-text-muted">Showing 1-8 of 86 transactions today</span><div className="flex gap-xs"><button className="rounded-control border border-rule bg-white px-sm py-xs text-text-muted">Previous</button>{["1", "2", "3", "Next"].map((page) => <button key={page} className={`rounded-control border border-rule px-sm py-xs ${page === "1" ? "bg-beige" : "bg-white"}`}>{page}</button>)}</div></div>
    </main>
  );
}
