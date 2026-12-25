import Link from "next/link";
import { DaysOfCover, Icon, PrimaryButton, StatusBadge } from "@/components/inventory-ui";
import { ingredients, statusTone } from "@/lib/demo-data";

export default function AssistantPage() {
  return (
    <main className="grid min-h-[calc(100vh-84px)] grid-cols-1 bg-background xl:grid-cols-[200px_minmax(0,1fr)_288px]">
      <aside className="border-b border-rule p-md xl:border-b-0 xl:border-r">
        <button className="flex w-full items-center gap-sm rounded-control border border-rule bg-white px-sm py-sm text-left text-body-sm">
          <Icon name="add" />New question
        </button>
        <p className="mb-xs mt-lg px-xs text-body-sm text-text-muted">Recent</p>
        <div className="space-y-xs text-body-sm">
          {[
            ["What should I buy today?", "24 Dec"],
            ["Milk usage vs last week", "23 Dec"],
            ["Slow-moving syrups", "21 Dec"],
            ["Weekend stock buffer", "19 Dec"],
          ].map(([title, date], index) => <button key={title} className={`w-full rounded-control px-sm py-sm text-left ${index === 0 ? "bg-beige" : "text-text-muted hover:bg-beige"}`}>{title}<span className="mt-xs block font-mono text-mono-sm">{date}</span></button>)}
        </div>
      </aside>
      <section className="flex min-h-[620px] min-w-0 flex-col justify-between">
        <div className="space-y-md p-md sm:p-lg">
          <div className="flex items-baseline justify-between gap-md border-b border-rule pb-md">
            <h2 className="font-title text-section-title">What should I buy today?</h2><span className="font-mono text-mono-sm text-text-muted">24 Dec 2026, 07:48</span>
          </div>
          <p className="text-body-md leading-6"><strong>Finding:</strong> Four ingredients are below minimum stock this morning. Fresh Milk (1.3 days) and Fresh Cream (1.7 days) will run out before tomorrow&apos;s close at current daily usage.</p>
          <div className="ledger-scroll">
            <table className="ledger-table min-w-[500px] text-body-sm"><thead><tr><th>Ingredient</th><th className="text-right">Cover</th><th className="text-right">Suggested qty</th><th className="text-right">Subtotal</th></tr></thead><tbody>
              {[["Fresh Milk", "1.3 days", "36 L", "Rp684.000", "critical"], ["Fresh Cream", "1.7 days", "7 L", "Rp546.000", "critical"], ["Chocolate Powder", "4.0 days", "1 kg", "Rp95.000", "low"], ["Caramel Syrup", "6.0 days", "1 btl", "Rp115.000", "low"]].map(([name, days, qty, price, tone]) => <tr key={name}><td>{name}</td><td className={`text-right font-mono text-mono-sm ${tone === "critical" ? "text-critical" : "text-warning"}`}>{days}</td><td className="text-right font-mono text-mono-sm">{qty}</td><td className="text-right font-mono text-mono-sm">{price}</td></tr>)}
              <tr className="bg-background"><td colSpan={3}>Total suggested reorder (4 items)</td><td className="text-right font-mono text-mono-sm">Rp1.440.000</td></tr>
            </tbody></table>
          </div>
          <p className="text-body-md"><strong>Recommendation:</strong> Place the dairy order with Dairy Segar Bandung for tomorrow morning delivery, and include Chocolate Powder and Caramel Syrup in the same purchase draft.</p>
          <div className="flex flex-wrap items-center gap-md"><PrimaryButton href="/purchases/PO-DRAFT-084/approval">Create purchase draft</PrimaryButton><span className="text-body-sm text-text-muted">Nothing is ordered until you approve.</span></div>
        </div>
        <div className="border-t border-rule p-md sm:p-lg">
          <p className="mb-sm text-body-sm text-text-muted">Suggested:</p>
          <div className="mb-sm flex flex-wrap gap-md text-body-sm text-olive-strong"><button>Which items will run out before Sunday?</button><button>How much Fresh Milk did we use this week?</button><button>What is our current inventory value?</button></div>
          <form className="flex gap-sm"><input className="field-control" placeholder="Ask a question about stock, usage, or reorders..." /><PrimaryButton type="submit">Ask</PrimaryButton></form>
        </div>
      </section>
      <aside className="border-t border-rule bg-white p-md xl:border-l xl:border-t-0">
        <div className="mb-md flex items-baseline justify-between"><h2 className="font-title text-section-title">Data used</h2><span className="font-mono text-mono-sm text-text-muted">4 rows</span></div>
        <div className="divide-y divide-rule">
          {ingredients.filter((item) => item.status !== "Normal").map((item) => <div key={item.sku} className="py-sm">
            <div className="flex items-center justify-between gap-sm text-body-sm"><Link href={`/ingredients/${item.sku}`}>{item.name}</Link><StatusBadge tone={statusTone(item.status)}>{item.status}</StatusBadge></div>
            <div className="mt-sm flex flex-wrap items-center justify-between gap-xs"><span className="font-mono text-mono-sm text-text-muted">{item.quantity} {item.unit} / min {item.minimum} {item.unit}</span><DaysOfCover days={item.days} tone={statusTone(item.status)} compact /></div>
          </div>)}
        </div>
        <p className="mt-md text-body-sm text-text-muted">Based on inventory balances (24 Dec 2026), 14-day average daily use, and default supplier prices.</p>
      </aside>
    </main>
  );
}
