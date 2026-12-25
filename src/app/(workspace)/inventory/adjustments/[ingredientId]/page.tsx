import Link from "next/link";
import { DaysOfCover, PrimaryButton, SecondaryButton, StatusBadge } from "@/components/inventory-ui";

export default function StockAdjustmentPage() {
  const movements = [
    ["24 Dec 2026, 07:15", "Morning service usage", "-2.0 L", "8.0 L", "POS Sync"],
    ["23 Dec 2026, 20:30", "Daily sales depletion", "-6.0 L", "10.0 L", "POS Sync"],
    ["22 Dec 2026, 18:10", "Spoilage (curdled carton)", "-1.0 L", "16.0 L", "Raka Pratama"],
    ["21 Dec 2026, 08:00", "Delivery received (PO-119)", "+24.0 L", "31.0 L", "Raka Pratama"],
    ["20 Dec 2026, 20:30", "Daily sales depletion", "-6.2 L", "7.0 L", "POS Sync"],
  ];

  return (
    <main className="fixed inset-x-0 bottom-0 top-[84px] z-10 overflow-y-auto bg-black/25 px-md py-lg lg:left-[232px] sm:px-xl">
      <section className="mx-auto max-w-[760px] overflow-hidden rounded-panel border border-rule bg-surface shadow-lg">
        <div className="flex items-center justify-between border-b border-rule px-lg py-md">
          <div><h2 className="font-title text-section-title">Adjust stock: Fresh Milk</h2><span className="font-mono text-mono-sm text-text-muted">ING-002</span></div>
          <Link href="/inventory" aria-label="Close" className="grid size-8 place-items-center rounded-control border border-rule text-text-muted">×</Link>
        </div>
        <div className="flex flex-wrap items-center gap-xl border-b border-rule bg-background px-lg py-md text-body-sm">
          <div><span className="block text-text-muted">Current stock</span><span className="font-mono text-mono-md">8 L</span></div>
          <div><span className="block text-text-muted">Minimum</span><span className="font-mono text-mono-md">15 L</span></div>
          <div><span className="block text-text-muted">Daily use</span><span className="font-mono text-mono-md">6 L / day</span></div>
          <div className="ml-auto flex items-center gap-sm"><DaysOfCover days="1.3" tone="critical" compact /><StatusBadge tone="critical">Critical</StatusBadge></div>
        </div>
        <form className="grid gap-md p-lg md:grid-cols-2">
          <div className="space-y-md">
            <label className="block text-body-sm">Adjustment type
              <span className="mt-xs grid grid-cols-2 rounded-control border border-rule bg-background p-xs text-center">
                <span className="rounded-control bg-beige px-sm py-sm">Add stock</span><span className="px-sm py-sm text-text-muted">Remove stock</span>
              </span>
            </label>
            <label className="block text-body-sm">Quantity (L)
              <div className="mt-xs flex gap-xs"><input className="field-control" defaultValue="36" /><button type="button" className="rounded-control border border-rule bg-background px-sm">+6 L</button><button type="button" className="rounded-control border border-rule bg-background px-sm">+12 L</button><button type="button" className="rounded-control border border-rule bg-beige px-sm">+36 L</button></div>
            </label>
          </div>
          <div className="space-y-md">
            <label className="block text-body-sm">Reason<select className="field-control mt-xs" defaultValue="delivery"><option value="delivery">Delivery received (Dairy Segar Bandung)</option><option>Stock count correction</option><option>Spoilage or waste</option></select></label>
            <label className="block text-body-sm">Reference note<input className="field-control mt-xs" defaultValue="Suggested reorder PO-2026-124" /></label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-md rounded-panel border border-rule bg-background p-md md:col-span-2">
            <div><span className="block text-body-sm text-text-muted">New quantity</span><strong className="font-mono text-mono-lg">44 L</strong></div>
            <div><span className="block text-body-sm text-text-muted">Projected days of cover</span><div className="mt-sm"><DaysOfCover days="7.3" /></div></div>
            <div className="flex items-center gap-sm"><span className="text-body-sm text-text-muted">Projected status:</span><StatusBadge tone="normal">Normal</StatusBadge></div>
          </div>
          <p className="hidden text-body-sm text-olive-strong md:col-span-2">Stock adjustment recorded for 24 Dec 2026.</p>
          <div className="flex justify-end gap-sm md:col-span-2"><SecondaryButton href="/inventory">Cancel</SecondaryButton><PrimaryButton type="submit">Save adjustment</PrimaryButton></div>
        </form>
        <section className="border-t border-rule bg-background p-lg">
          <div className="mb-sm flex items-baseline justify-between"><h3 className="font-title text-section-title">Stock movement history</h3><span className="font-mono text-mono-sm text-text-muted">Last 5 entries</span></div>
          <div className="ledger-scroll">
            <table className="ledger-table min-w-[600px] text-body-sm"><thead><tr><th>Date</th><th>Reason</th><th className="text-right">Change</th><th className="text-right">Balance</th><th>By</th></tr></thead><tbody>{movements.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={index} className={index > 1 && index < 4 ? "text-right font-mono text-mono-sm" : ""}>{cell}</td>)}</tr>)}</tbody></table>
          </div>
        </section>
      </section>
    </main>
  );
}
