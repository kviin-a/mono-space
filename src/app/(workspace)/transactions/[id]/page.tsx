import Link from "next/link";
import { PrimaryButton, StatusBadge } from "@/components/inventory-ui";

export default function TransactionDetailPage() {
  const items = [
    ["Iced Latte", "1", "Rp35.000", "Rp35.000"],
    ["Matcha Latte", "1", "Rp39.000", "Rp39.000"],
  ];
  const ingredients = [
    ["Arabica Coffee Beans", "Iced Latte", "-0.018 kg", "6 kg"],
    ["Fresh Milk", "Iced Latte, Matcha Latte", "-0.36 L", "8 L"],
    ["Matcha Powder", "Matcha Latte", "-0.012 kg", "0.9 kg"],
    ["Palm Sugar", "Iced Latte", "-0.015 kg", "4 kg"],
  ];
  return (
    <main className="fixed inset-x-0 bottom-0 top-[84px] z-10 flex items-start justify-center overflow-y-auto bg-black/25 px-md py-lg sm:px-xl lg:left-[232px]">
      <section className="w-full max-w-[720px] overflow-hidden rounded-panel border border-rule bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-rule px-lg py-md"><div className="flex flex-wrap items-center gap-sm"><h2 className="font-title text-section-title">Transaction TRX-2026-0842</h2><StatusBadge tone="normal">Completed</StatusBadge></div><Link href="/transactions" aria-label="Close" className="grid size-8 place-items-center rounded-control border border-rule text-text-muted">×</Link></div>
        <div className="grid gap-md border-b border-rule bg-background p-md sm:grid-cols-4">
          <div><span className="block text-body-sm text-text-muted">Date &amp; time</span><span className="font-mono text-mono-sm">24 Dec 2026, 07:45</span></div>
          <div><span className="block text-body-sm text-text-muted">Payment method</span><span className="text-body-sm">QRIS</span></div>
          <div><span className="block text-body-sm text-text-muted">Recorded by</span><span className="text-body-sm">Raka Pratama</span></div>
          <div className="text-left sm:text-right"><span className="block text-body-sm text-text-muted">Total</span><strong className="font-mono text-mono-lg">Rp74.000</strong></div>
        </div>
        <div className="space-y-lg p-md sm:p-lg">
          <section><h3 className="mb-sm font-title text-section-title">Line items</h3><div className="ledger-scroll"><table className="ledger-table text-body-sm"><thead><tr><th>Menu item</th><th className="text-right">Qty</th><th className="text-right">Unit price</th><th className="text-right">Subtotal</th></tr></thead><tbody>{items.map((row) => <tr key={row[0]}><td>{row[0]}</td><td className="text-right font-mono text-mono-sm">{row[1]}</td><td className="text-right font-mono text-mono-sm text-text-muted">{row[2]}</td><td className="text-right font-mono text-mono-sm">{row[3]}</td></tr>)}<tr className="bg-background"><td colSpan={3}>Total (2 items)</td><td className="text-right font-mono text-mono-sm">Rp74.000</td></tr></tbody></table></div></section>
          <section><div className="mb-sm flex items-baseline justify-between"><h3 className="font-title text-section-title">Ingredients consumed</h3><span className="font-mono text-mono-sm text-text-muted">4 stock deductions</span></div><div className="ledger-scroll"><table className="ledger-table text-body-sm"><thead><tr><th>Ingredient</th><th>Recipe source</th><th className="text-right">Consumed</th><th className="text-right">Remaining stock</th></tr></thead><tbody>{ingredients.map((row) => <tr key={row[0]}><td>{row[0]}</td><td className="text-text-muted">{row[1]}</td><td className="text-right font-mono text-mono-sm text-critical">{row[2]}</td><td className="text-right font-mono text-mono-sm">{row[3]}</td></tr>)}</tbody></table></div></section>
          <div className="flex flex-wrap items-center justify-between gap-md border-t border-rule pt-sm"><p className="text-body-sm text-text-muted">Stock deducted automatically on POS completion.</p><PrimaryButton href="/transactions">Close</PrimaryButton></div>
        </div>
      </section>
    </main>
  );
}
