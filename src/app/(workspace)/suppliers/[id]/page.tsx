import Link from "next/link";
import { StatusBadge } from "@/components/inventory-ui";

export default function SupplierDetailPage() {
  const purchases = [
    ["PO-2026-124", "24 Dec 2026", "Fresh Milk 36 L, Fresh Cream 7 L", "Rp1.230.000", "Draft"],
    ["PO-2026-119", "21 Dec 2026", "Fresh Milk 24 L, Fresh Cream 4 L", "Rp768.000", "Received"],
    ["PO-2026-114", "17 Dec 2026", "Fresh Milk 24 L", "Rp456.000", "Received"],
    ["PO-2026-108", "12 Dec 2026", "Fresh Milk 24 L, Fresh Cream 6 L", "Rp924.000", "Received"],
    ["PO-2026-101", "07 Dec 2026", "Fresh Milk 30 L", "Rp570.000", "Received"],
  ];
  return (
    <main className="space-y-lg px-md py-lg sm:px-xl">
      <div className="flex flex-wrap items-end justify-between gap-md border-b border-rule pb-md">
        <div><Link href="/suppliers" className="mb-xs block text-body-sm text-olive-strong">← Back to Suppliers</Link><div className="flex items-center gap-md"><h2 className="font-title text-page-title">Dairy Segar Bandung</h2><StatusBadge tone="normal">Active</StatusBadge></div></div>
        <div className="flex gap-sm"><button className="rounded-control border border-rule bg-white px-md py-sm text-label-md">Edit supplier</button><button className="rounded-control bg-olive-strong px-md py-sm text-label-md text-white">New purchase order</button></div>
      </div>
      <div className="grid gap-xl lg:grid-cols-[minmax(250px,0.8fr)_minmax(0,1.7fr)]">
        <section><h2 className="mb-md font-title text-section-title">Contact facts</h2><dl className="divide-y divide-rule border-y border-rule">
          {[
            ["Contact person", "Hendra Wijaya"], ["Phone", "+62 812-2041-8890"], ["Email", "orders@dairysegar.id"], ["Address", "Jl. Setiabudi 42, Bandung"], ["Lead time", "1 day"], ["Payment terms", "Net 7 days"], ["Total purchases", "Rp14.820.000"], ["Last delivery", "21 Dec 2026"],
          ].map(([key, value]) => <div key={key} className="flex justify-between gap-md py-sm text-body-sm"><dt className="text-text-muted">{key}</dt><dd className="text-right">{value}</dd></div>)}
        </dl></section>
        <section className="space-y-xl">
          <div className="space-y-sm"><div className="flex items-baseline justify-between"><h2 className="font-title text-section-title">Ingredients supplied</h2><span className="font-mono text-mono-sm text-text-muted">2 ingredients</span></div>
            <div className="ledger-scroll"><table className="ledger-table min-w-[650px] text-body-sm"><thead><tr><th>SKU</th><th>Ingredient</th><th className="text-right">Unit price</th><th className="text-right">Current stock</th><th>Status</th></tr></thead><tbody><tr><td className="font-mono text-mono-sm">ING-002</td><td><Link href="/ingredients/ING-002">Fresh Milk</Link></td><td className="text-right font-mono text-mono-sm">Rp19.000 / L</td><td className="text-right font-mono text-mono-sm">8 L</td><td><StatusBadge tone="critical">Critical</StatusBadge></td></tr><tr><td className="font-mono text-mono-sm">ING-006</td><td>Fresh Cream</td><td className="text-right font-mono text-mono-sm">Rp78.000 / L</td><td className="text-right font-mono text-mono-sm">2 L</td><td><StatusBadge tone="critical">Critical</StatusBadge></td></tr></tbody></table></div>
          </div>
          <div className="space-y-sm"><div className="flex items-baseline justify-between"><h2 className="font-title text-section-title">Purchase history</h2><span className="font-mono text-mono-sm text-text-muted">5 orders</span></div>
            <div className="ledger-scroll"><table className="ledger-table min-w-[700px] text-body-sm"><thead><tr><th>PO number</th><th>Date</th><th>Items</th><th className="text-right">Total</th><th>Status</th></tr></thead><tbody>{purchases.map((row) => <tr key={row[0]}><td className="font-mono text-mono-sm">{row[0]}</td><td className="font-mono text-mono-sm text-text-muted">{row[1]}</td><td>{row[2]}</td><td className="text-right font-mono text-mono-sm">{row[3]}</td><td><StatusBadge tone={row[4] === "Draft" ? "low" : "normal"}>{row[4]}</StatusBadge></td></tr>)}</tbody></table></div>
          </div>
        </section>
      </div>
    </main>
  );
}
