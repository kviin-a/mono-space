import Link from "next/link";
import { PrimaryButton, SectionTitle, StatusBadge } from "@/components/inventory-ui";
import { purchaseOrders } from "@/lib/demo-data";

export default function PurchasesPage() {
  const draftItems = [
    ["Fresh Milk", "Dairy Segar Bandung", "Rp19.000 / L", "36", "L", "Rp684.000"],
    ["Fresh Cream", "Dairy Segar Bandung", "Rp78.000 / L", "7", "L", "Rp546.000"],
    ["Chocolate Powder", "Cokelat Jawa Supply", "Rp95.000 / kg", "1", "kg", "Rp95.000"],
    ["Caramel Syrup", "Sari Aroma Syrup", "Rp115.000 / btl", "1", "btl", "Rp115.000"],
  ];
  const tone = { Draft: "low", Approved: "neutral", Received: "normal" } as const;
  return (
    <main className="space-y-xl px-md py-lg sm:px-xl">
      <section className="space-y-md">
        <div className="flex flex-wrap items-baseline gap-md"><h2 className="font-title text-section-title">Open draft: PO-2026-124</h2><StatusBadge tone="low">Draft</StatusBadge><span className="text-body-sm text-text-muted">Created 24 Dec 2026 from suggested reorder</span><span className="ml-auto font-mono text-mono-sm text-text-muted">4 line items</span></div>
        <div className="ledger-scroll">
          <table className="ledger-table min-w-[850px] text-body-sm"><thead><tr><th>Ingredient</th><th>Supplier</th><th className="text-right">Unit price</th><th className="text-right">Quantity</th><th className="text-right">Subtotal</th><th className="text-right">Action</th></tr></thead><tbody>{draftItems.map((row) => <tr key={row[0]}><td>{row[0]}</td><td><select className="field-control max-w-[190px] py-xs"><option>{row[1]}</option><option>Kopi Nusantara Roastery</option></select></td><td className="text-right font-mono text-mono-sm text-text-muted">{row[2]}</td><td className="text-right"><span className="inline-flex items-center gap-sm"><input className="field-control w-16 py-xs text-right" defaultValue={row[3]} />{row[4]}</span></td><td className="text-right font-mono text-mono-sm">{row[5]}</td><td className="text-right text-critical"><button>Remove</button></td></tr>)}</tbody></table>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-md"><span className="mr-auto text-body-sm text-text-muted">Draft total <strong className="ml-md font-mono text-mono-lg text-text">Rp1.440.000</strong><span className="ml-md">Nothing is ordered until you approve.</span></span><button className="rounded-control border border-rule bg-white px-md py-sm text-label-md">Save draft</button><PrimaryButton href="/purchases/PO-DRAFT-084/approval">Approve purchase</PrimaryButton></div>
      </section>
      <section className="space-y-md border-t border-rule pt-lg">
        <SectionTitle title="Purchase orders" />
        <div className="space-y-sm">
          <div className="grid gap-sm sm:grid-cols-[minmax(0,1fr)_220px]">
            <input className="field-control" aria-label="Search purchase orders" placeholder="⌕  Search purchase orders..." />
            <select className="field-control" aria-label="Supplier"><option>All suppliers</option><option>Dairy Segar Bandung</option><option>Kopi Nusantara Roastery</option></select>
          </div>
          <div className="flex flex-wrap gap-xs">{["All 5", "Draft 1", "Approved 1", "Received 3"].map((item, index) => <button key={item} aria-pressed={index === 0} className={`rounded-control border border-rule px-sm py-xs text-body-sm ${index === 0 ? "bg-beige" : "bg-white"}`}>{item}</button>)}</div>
        </div>
        <div className="ledger-scroll">
          <table className="ledger-table min-w-[780px] text-body-sm"><thead><tr><th>PO number</th><th>Created</th><th>Suppliers</th><th className="text-right">Items</th><th className="text-right">Total</th><th>Status</th><th className="text-right">Actions</th></tr></thead><tbody>{purchaseOrders.map((row) => <tr key={row[0]}><td className="font-mono text-mono-sm">{row[0]}</td><td className="font-mono text-mono-sm text-text-muted">{row[1]}</td><td>{row[2]}</td><td className="text-right">{row[3]}</td><td className="text-right font-mono text-mono-sm">{row[4]}</td><td><StatusBadge tone={tone[row[5] as keyof typeof tone]}>{row[5]}</StatusBadge></td><td className="text-right"><Link href="/purchases/PO-DRAFT-084/approval" className="text-olive-strong">{row[5] === "Draft" ? "Editing above" : row[5] === "Approved" ? "Mark received" : "View"}</Link></td></tr>)}</tbody></table>
        </div>
      </section>
    </main>
  );
}
