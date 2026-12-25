import Link from "next/link";
import { Icon, PrimaryButton } from "@/components/inventory-ui";
import { ingredients } from "@/lib/demo-data";

export default function IngredientsPage() {
  return (
    <main className="space-y-lg px-md py-lg sm:px-xl">
      <div className="space-y-sm">
        <p className="text-body-md text-text-muted">Master catalog of <strong className="text-text">8</strong> active ingredients, minimum thresholds, and default supplier pricing.</p>
        <div className="grid gap-sm sm:grid-cols-[minmax(0,1fr)_180px_auto]">
          <input className="field-control" aria-label="Search ingredients" placeholder="⌕  Search ingredients..." />
          <select className="field-control" aria-label="Category"><option>All categories</option><option>Dairy</option></select>
          <PrimaryButton><Icon name="add" className="size-4" />Add ingredient</PrimaryButton>
        </div>
      </div>
      <div className="ledger-scroll">
        <table className="ledger-table min-w-[900px] text-body-sm">
          <thead><tr><th>SKU</th><th>Name</th><th>Category</th><th>Unit</th><th className="text-right">Minimum</th><th>Default supplier</th><th className="text-right">Purchase price</th><th className="text-right">Actions</th></tr></thead>
          <tbody>{ingredients.map((item) => <tr key={item.sku}>
            <td className="font-mono text-mono-sm text-text-muted">{item.sku}</td><td>{item.name}</td><td className="text-text-muted">{item.category}</td><td className="font-mono text-mono-sm">{item.unit}</td><td className="text-right font-mono text-mono-sm">{item.minimum}</td><td>{item.supplier}</td><td className="text-right font-mono text-mono-sm">{item.price}</td><td className="text-right"><Link href={`/ingredients/${item.sku}`} className="mr-sm text-olive-strong">Edit</Link><button className="text-critical">Delete</button></td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="flex justify-between font-mono text-mono-sm text-text-muted"><span>8 ingredients in catalog</span><span>Prices exclude PPN</span></div>
    </main>
  );
}
