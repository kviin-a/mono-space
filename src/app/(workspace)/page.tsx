import Link from "next/link";
import {
  DaysOfCover,
  Icon,
  PrimaryButton,
  SectionTitle,
  StatusBadge,
  Surface,
} from "@/components/inventory-ui";
import { ingredients, statusTone, transactions } from "@/lib/demo-data";

export default function OverviewPage() {
  const usage = [
    ["Fresh Milk", "42.0 L", 100],
    ["Fresh Cream", "8.4 L", 48],
    ["Arabica Coffee Beans", "6.3 kg", 41],
    ["Palm Sugar", "4.2 kg", 30],
    ["Chocolate Powder", "2.1 kg", 18],
    ["Vanilla Syrup", "1.75 btl", 14],
    ["Caramel Syrup", "1.75 btl", 14],
    ["Matcha Powder", "0.56 kg", 9],
  ] as const;
  const sales = [68, 82, 95, 79, 58, 78, 88];

  return (
    <main className="space-y-xl px-md py-lg sm:px-xl">
      <div className="flex flex-wrap items-center justify-between gap-md">
        <p className="text-body-md">
          Good morning, Raka. Two ingredients are below two days of cover
          before service today.
        </p>
        <span className="font-mono text-mono-sm text-text-muted">
          Thu, 24 Dec 2026
        </span>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-md rounded-panel border border-[#eadfc9] bg-warning-surface px-md py-md">
        <p className="flex items-start gap-sm text-body-md">
          <Icon name="info" className="mt-0.5 size-[18px] text-warning" />
          <span>
            <strong>Proactive agent notice:</strong> Fresh Milk will run out in{" "}
            <span className="font-mono text-critical">1.3 days</span>. A restock
            draft (<span className="font-mono">PO-DRAFT-084</span>) was prepared
            automatically and is waiting for your approval.
          </span>
        </p>
        <div className="flex gap-sm">
          <Link href="/assistant/runs/RUN-2026-1224-01" className="px-sm py-xs text-label-md text-olive-strong">
            View trace
          </Link>
          <PrimaryButton href="/purchases/PO-DRAFT-084/approval">
            Review draft
          </PrimaryButton>
        </div>
      </section>

      <section className="grid gap-lg xl:grid-cols-[minmax(0,1fr)_228px]">
        <div className="min-w-0 space-y-md">
          <SectionTitle
            title="Running out first"
            detail="Sorted by days of cover"
            action={
              <div className="flex gap-xs text-body-sm">
                <span className="rounded-control bg-beige px-sm py-xs">All (8)</span>
                <span className="rounded-control border border-rule bg-white px-sm py-xs">Needs reorder (4)</span>
                <span className="rounded-control border border-rule bg-white px-sm py-xs">Normal (4)</span>
              </div>
            }
          />
          <div className="ledger-scroll">
            <table className="ledger-table min-w-[760px] text-body-sm">
              <thead>
                <tr>
                  <th>Ingredient</th>
                  <th className="text-right">Stock</th>
                  <th className="text-right">Min</th>
                  <th className="text-right">Daily use</th>
                  <th>Days of cover</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {ingredients.map((item) => (
                  <tr key={item.sku}>
                    <td>
                      <Link className="hover:text-olive-strong" href={`/ingredients/${item.sku}`}>
                        {item.name}
                      </Link>
                    </td>
                    <td className="text-right font-mono text-mono-sm">{item.quantity} {item.unit}</td>
                    <td className="text-right font-mono text-mono-sm text-text-muted">{item.minimum} {item.unit}</td>
                    <td className="text-right font-mono text-mono-sm text-text-muted">{item.dailyUse} {item.unit}</td>
                    <td><DaysOfCover days={item.days} tone={statusTone(item.status)} compact /></td>
                    <td><StatusBadge tone={statusTone(item.status)}>{item.status}</StatusBadge></td>
                    <td className="text-right">
                      {item.status !== "Normal" ? (
                        <Link href={`/inventory/adjustments/${item.sku}`} className="rounded-control border border-olive-strong px-sm py-xs text-label-md text-olive-strong">
                          Reorder
                        </Link>
                      ) : <span className="text-text-muted">-</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Surface>
          <div className="space-y-sm p-md">
            <SectionTitle title="Purchase draft" detail="4 items" />
            {[
              ["Fresh Milk", "36 L", "Rp684.000"],
              ["Fresh Cream", "7 L", "Rp546.000"],
              ["Chocolate Powder", "1 kg", "Rp95.000"],
              ["Caramel Syrup", "1 btl", "Rp115.000"],
            ].map(([name, qty, price]) => (
              <div key={name} className="flex items-center justify-between border-b border-rule py-sm text-body-sm">
                <span>{name}<span className="mt-xs block font-mono text-mono-sm text-text-muted">{qty}</span></span>
                <span className="font-mono text-mono-sm">{price}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-text pt-sm text-body-sm">
              <span>Total</span><span className="font-mono text-mono-sm">Rp1.440.000</span>
            </div>
            <PrimaryButton href="/purchases/PO-DRAFT-084/approval">Review draft</PrimaryButton>
          </div>
        </Surface>
      </section>

      <section className="flex flex-wrap gap-x-xl gap-y-sm border-y border-rule py-md text-body-sm">
        <span>8 ingredients</span>
        <span>Inventory value <strong className="font-mono">Rp2.765.500</strong></span>
        <span>4 items below minimum (<span className="text-critical">2 Critical</span>, <span className="text-warning">2 Low</span>)</span>
        <span>86 transactions today (<strong className="font-mono">Rp3.182.000</strong>, avg <strong className="font-mono">Rp37.000</strong>)</span>
      </section>

      <section className="grid gap-xl border-b border-rule pb-xl lg:grid-cols-2">
        <div className="space-y-md">
          <SectionTitle title="What did we use this week?" detail="18 - 24 Dec" />
          <Surface>
            <div className="space-y-sm p-md">
              {usage.map(([name, total, width]) => (
                <div key={name} className="grid grid-cols-[minmax(120px,1fr)_minmax(80px,1.4fr)_64px] items-center gap-sm text-body-sm">
                  <span>{name}</span>
                  <span className="h-2 rounded-full bg-background"><span className="block h-2 rounded-full bg-olive" style={{ width: `${width}%` }} /></span>
                  <span className="text-right font-mono text-mono-sm">{total}</span>
                </div>
              ))}
            </div>
          </Surface>
        </div>
        <div className="space-y-md">
          <SectionTitle title="How were sales this week?" detail="This week   ○ Last week" />
          <Surface>
            <div className="flex h-[225px] items-end justify-around gap-sm px-md pb-md pt-xl">
              {sales.map((height, index) => (
                <div key={index} className="flex h-full flex-1 items-end justify-center gap-1 border-b border-rule pb-0">
                  <span className="w-3 rounded-t border border-olive" style={{ height: `${height - 10}%` }} />
                  <span className="w-3 rounded-t bg-olive" style={{ height: `${height}%` }} />
                </div>
              ))}
            </div>
            <div className="flex justify-around px-md pb-md font-mono text-mono-sm text-text-muted">
              {["18", "19", "20", "21", "22", "23", "24"].map((day) => <span key={day}>{day}</span>)}
            </div>
          </Surface>
        </div>
      </section>

      <section className="grid gap-xl lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-md">
          <SectionTitle title="Recent transactions" detail="86 today" />
          <div className="ledger-scroll">
            <table className="ledger-table min-w-[540px] text-body-sm">
              <thead><tr><th>Receipt</th><th>Items</th><th>Time</th><th className="text-right">Amount</th></tr></thead>
              <tbody>{transactions.slice(0, 4).map((row) => (
                <tr key={row[0]}><td className="font-mono text-mono-sm">{row[0].slice(-4)}</td><td>{row[2]}</td><td className="font-mono text-mono-sm">{row[1].split(", ")[1]}</td><td className="text-right font-mono text-mono-sm">{row[4]}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
        <div className="space-y-md">
          <SectionTitle title="Recent stock alerts" detail="4 active" />
          <div className="divide-y divide-rule">
            {ingredients.filter((item) => item.status !== "Normal").map((item) => (
              <div key={item.sku} className="flex items-start justify-between gap-md py-sm text-body-sm">
                <div>{item.name} <StatusBadge tone={statusTone(item.status)}>{item.status}</StatusBadge><p className="mt-xs text-body-sm text-text-muted">{item.quantity} {item.unit} remaining ({item.days} days), below {item.minimum} {item.unit} minimum</p></div>
                <span className="shrink-0 font-mono text-mono-sm text-text-muted">{item.updated}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-xl border-t border-rule pt-lg text-body-sm text-text-muted md:grid-cols-2">
        <p><strong className="text-text">Dairy cover note</strong><br />Fresh Milk (8 L at 6 L/day, 1.3 days) and Fresh Cream (2 L at 1.2 L/day, 1.7 days) will run out before Friday service. Ordering 36 L of Fresh Milk and 7 L of Fresh Cream today restores a 7-day buffer.</p>
        <p><strong className="text-text">Weekly sales pace</strong><br />Today&apos;s 86 transactions reached Rp3.182.000 at an average ticket of Rp37.000, up 8.2% compared to last Thursday&apos;s Rp2.940.000.</p>
      </section>
    </main>
  );
}
