import Link from "next/link";
import { DaysOfCover, PrimaryButton, SectionTitle, StatusBadge, Surface } from "@/components/inventory-ui";

const movement = [
  ["24 Dec 2026", "Usage", "Morning espresso & latte service", "-2.0 L", "8.0 L", "POS Sync"],
  ["23 Dec 2026", "Usage", "Daily sales depletion (82 cups)", "-6.0 L", "10.0 L", "POS Sync"],
  ["22 Dec 2026", "Adjustment", "Spoilage (1 carton past date)", "-1.0 L", "16.0 L", "Raka Pratama"],
  ["22 Dec 2026", "Usage", "Daily sales depletion (76 cups)", "-5.4 L", "17.0 L", "POS Sync"],
  ["21 Dec 2026", "Restock", "Dairy Segar Bandung (PO-119)", "+24.0 L", "31.0 L", "Raka Pratama"],
  ["21 Dec 2026", "Usage", "Sunday peak service (98 cups)", "-7.0 L", "7.0 L", "POS Sync"],
];

export default function IngredientDetailPage() {
  const bars = [76, 81, 100, 94, 72, 78, 84, 80, 87, 90, 96, 76, 83, 70];
  return (
    <main className="space-y-lg px-md py-lg sm:px-xl">
      <div className="flex flex-wrap items-end justify-between gap-md border-b border-rule pb-md">
        <div><Link href="/ingredients" className="mb-xs block text-body-sm text-olive-strong">← Back to Ingredients</Link><div className="flex items-center gap-md"><h2 className="font-title text-page-title">Fresh Milk</h2><StatusBadge tone="critical">Critical</StatusBadge><span className="font-mono text-mono-sm text-text-muted">ING-002</span></div></div>
        <div className="flex gap-sm"><button className="rounded-control border border-rule bg-white px-md py-sm text-label-md">Edit ingredient</button><PrimaryButton href="/inventory/adjustments/ING-002">Adjust stock</PrimaryButton></div>
      </div>
      <div className="grid gap-xl lg:grid-cols-[minmax(250px,0.8fr)_minmax(0,1.7fr)]">
        <section>
          <SectionTitle title="Ingredient facts" />
          <dl className="mt-md divide-y divide-rule border-y border-rule">
            {[
              ["Current stock", "8 L"], ["Days of cover", <DaysOfCover key="cover" days="1.3" tone="critical" compact />],
              ["Minimum level", "15 L"], ["Average daily use", "6 L / day"], ["Suggested reorder", "36 L (Rp684.000)"],
              ["Category", "Dairy"], ["Unit", "L"], ["Purchase price", "Rp19.000 / L"],
              ["Default supplier", "Dairy Segar Bandung"], ["Lead time", "1 day"], ["Last restocked", "21 Dec 2026"],
            ].map(([label, value]) => <div key={String(label)} className="flex items-center justify-between gap-md py-sm text-body-sm"><dt className="text-text-muted">{label}</dt><dd className="text-right font-mono text-mono-sm">{value}</dd></div>)}
          </dl>
        </section>
        <section className="space-y-lg">
          <div>
            <div className="mb-md flex flex-wrap items-end justify-between gap-sm"><div><SectionTitle title="14-day usage" /><p className="mt-xs text-body-sm text-text-muted">Daily consumption from 11 Dec to 24 Dec 2026 (average 6.0 L/day)</p></div><span className="font-mono text-mono-sm">Total: 84.0 L</span></div>
            <Surface>
              <div className="relative flex h-[180px] items-end gap-xs px-md pb-lg pt-md">
                <div className="absolute left-md right-md top-[42%] border-t border-dashed border-text-muted" />
                {bars.map((height, index) => <span key={index} className={`relative z-10 flex-1 rounded-t-sm ${index === bars.length - 1 ? "bg-olive-strong" : "bg-olive"}`} style={{ height: `${height}%` }} />)}
                <span className="absolute right-md top-[35%] bg-white px-xs font-mono text-mono-sm text-text-muted">6.0 L avg</span>
              </div>
              <div className="flex justify-between border-t border-rule px-md py-sm font-mono text-mono-sm text-text-muted"><span>11 Dec</span><span>14 Dec</span><span>17 Dec</span><span>21 Dec</span><span>24 Dec</span></div>
            </Surface>
          </div>
          <div className="space-y-sm">
            <SectionTitle title="Movement history" detail="Recent 6 entries" />
            <div className="ledger-scroll"><table className="ledger-table min-w-[760px] text-body-sm"><thead><tr><th>Date</th><th>Type</th><th>Reference</th><th className="text-right">Change</th><th className="text-right">Balance</th><th>Recorded by</th></tr></thead><tbody>{movement.map((row) => <tr key={`${row[0]}-${row[2]}`}>{row.map((cell, index) => <td key={index} className={index === 3 || index === 4 ? "text-right font-mono text-mono-sm" : index === 5 ? "text-text-muted" : ""}>{cell}</td>)}</tr>)}</tbody></table></div>
          </div>
        </section>
      </div>
    </main>
  );
}
