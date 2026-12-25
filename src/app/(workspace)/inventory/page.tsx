import Link from "next/link";
import { DaysOfCover, Icon, PrimaryButton, StatusBadge } from "@/components/inventory-ui";
import { ingredients, statusTone } from "@/lib/demo-data";

export default function InventoryPage() {
  return (
    <main className="space-y-lg px-md py-lg sm:px-xl">
      <div className="flex flex-wrap items-center gap-lg border-b border-rule pb-md text-body-md">
        <span>8 ingredients tracked</span><span className="text-rule">/</span>
        <span>Inventory value <strong className="font-mono">Rp2.765.500</strong></span><span className="text-rule">/</span>
        <span className="text-critical">4 below minimum</span>
        <span className="ml-auto font-mono text-mono-sm text-text-muted">Last stock count: 24 Dec 2026</span>
      </div>
      <div className="space-y-sm">
        <div className="grid gap-sm sm:grid-cols-[minmax(0,1fr)_180px_auto]">
          <input
            className="field-control w-full"
            placeholder="⌕  Filter ingredient..."
            aria-label="Filter ingredient"
          />
          <select className="field-control w-full" aria-label="Category">
            <option>All categories</option>
            <option>Dairy</option>
            <option>Powders</option>
          </select>
          <PrimaryButton href="/inventory/adjustments/ING-002">
            <Icon name="add" className="size-4" />
            Add stock
          </PrimaryButton>
        </div>
        <div className="flex flex-wrap gap-xs text-body-sm">
          {["All 8", "Normal 4", "Low 2", "Critical 2"].map((label, index) => (
            <button
              type="button"
              key={label}
              className={`rounded-control border border-rule px-sm py-xs ${index === 0 ? "bg-beige" : "bg-white"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="ledger-scroll">
        <table className="ledger-table min-w-[980px] text-body-sm">
          <thead><tr><th>Ingredient</th><th>Category</th><th className="text-right">Quantity</th><th>Unit</th><th className="text-right">Minimum</th><th>Days of cover</th><th>Status</th><th>Last updated</th><th className="text-right">Actions</th></tr></thead>
          <tbody>{ingredients.map((item) => (
            <tr key={item.sku}>
              <td><Link href={`/ingredients/${item.sku}`} className="hover:text-olive-strong">{item.name}</Link></td>
              <td className="text-text-muted">{item.category}</td>
              <td className="text-right font-mono text-mono-sm">{item.quantity}</td><td className="font-mono text-mono-sm">{item.unit}</td>
              <td className="text-right font-mono text-mono-sm text-text-muted">{item.minimum}</td>
              <td><DaysOfCover days={item.days} tone={statusTone(item.status)} compact /></td>
              <td><StatusBadge tone={statusTone(item.status)}>{item.status}</StatusBadge></td>
              <td className="font-mono text-mono-sm text-text-muted">{item.updated}</td>
              <td className="text-right"><Link href={`/inventory/adjustments/${item.sku}`} className="mr-sm text-olive-strong">Adjust</Link><Link href={`/ingredients/${item.sku}`}>Detail</Link></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-md text-body-sm">
        <span className="font-mono text-mono-sm text-text-muted">Showing 1-8 of 8 ingredients</span>
        <div className="flex gap-xs"><button className="rounded-control border border-rule bg-white px-sm py-xs text-text-muted">Previous</button><span className="rounded-control bg-beige px-sm py-xs">1</span><button className="rounded-control border border-rule bg-white px-sm py-xs text-text-muted">Next</button></div>
      </div>
    </main>
  );
}
