import Link from "next/link";
import { PrimaryButton, StatusBadge } from "@/components/inventory-ui";

export default function PurchaseApprovalPage() {
  const items = [
    ["Fresh Milk", "Dairy Segar Bandung", "1.3 days cover remaining; min 15 L (6 L/day)", "Rp18.000", "24", "L", "Rp432.000"],
    ["Fresh Cream", "Dairy Segar Bandung", "1.7 days cover remaining; min 4 L (1.2 L/day)", "Rp42.000", "6", "L", "Rp252.000"],
    ["Espresso Beans", "Kopi Nusantara", "4.5 days cover; avoids separate weekend delivery fee", "Rp165.000", "3", "kg", "Rp495.000"],
    ["Palm Sugar Syrup", "Gula Aren Jaya", "5.0 days cover; top-seller weekend buffer", "Rp28.000", "4", "btl", "Rp112.000"],
  ];
  return (
    <main className="space-y-lg px-md py-lg sm:px-xl">
      <section className="flex flex-wrap items-center gap-xl rounded-panel border border-rule bg-white p-md">
        <div><span className="block text-body-sm text-text-muted">Draft ID</span><strong className="font-mono text-mono-md">PO-DRAFT-084</strong></div>
        <div className="border-l border-rule pl-lg"><span className="block text-body-sm text-text-muted">Prepared by</span><span className="text-body-sm">Owner AI Agent · <Link href="/assistant/runs/RUN-2026-1224-01" className="text-olive-strong">RUN-2026-1224-01</Link></span></div>
        <div className="border-l border-rule pl-lg"><span className="block text-body-sm text-text-muted">Delivery target</span><span className="font-mono text-mono-sm">25 Dec 2026 · 07:00</span></div>
        <span className="ml-auto"><StatusBadge tone="low">Waiting for approval</StatusBadge></span>
      </section>
      <section className="space-y-md">
        <div className="flex flex-wrap items-baseline justify-between gap-sm"><h2 className="font-title text-section-title">Line items (4)</h2><p className="text-body-sm text-text-muted">Edit quantities to adjust order totals before approving.</p></div>
        <div className="ledger-scroll">
          <table className="ledger-table min-w-[900px] text-body-sm"><thead><tr><th>Ingredient</th><th>Supplier</th><th>Reason</th><th className="text-right">Unit price</th><th className="text-right">Quantity</th><th className="text-right">Line total</th></tr></thead><tbody>{items.map((row) => <tr key={row[0]}><td>{row[0]}</td><td>{row[1]}</td><td className="max-w-[220px] text-text-muted">{row[2]}</td><td className="text-right font-mono text-mono-sm">{row[3]}</td><td className="text-right"><span className="inline-flex items-center gap-sm"><input className="field-control w-20 py-xs text-right" defaultValue={row[4]} />{row[5]}</span></td><td className="text-right font-mono text-mono-sm">{row[6]}</td></tr>)}
            <tr className="bg-background"><td colSpan={5} className="text-right">Estimated total</td><td className="text-right font-mono text-mono-lg">Rp1.291.000</td></tr>
          </tbody></table>
        </div>
      </section>
      <section className="flex flex-wrap items-center justify-between gap-md rounded-panel border border-rule bg-white p-md">
        <p className="text-body-sm text-text-muted">Approving sends purchase orders to 3 suppliers and logs your decision.</p>
        <div className="flex gap-sm"><Link href="/purchases" className="rounded-control border border-critical px-md py-sm text-label-md text-critical">Reject</Link><button className="rounded-control border border-rule px-md py-sm text-label-md">Save changes</button><PrimaryButton>Approve</PrimaryButton></div>
      </section>
    </main>
  );
}
