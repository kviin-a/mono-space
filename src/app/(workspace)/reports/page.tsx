import { SectionTitle } from "@/components/inventory-ui";

export default function ReportsPage() {
  const valuation = [
    ["Arabica Coffee Beans", "Coffee & Tea", "6 kg", "Rp190.000", "Rp1.140.000", "41.2%"],
    ["Matcha Powder", "Powders", "0.9 kg", "Rp500.000", "Rp450.000", "16.3%"],
    ["Vanilla Syrup", "Sweeteners & Syrups", "3 btl", "Rp120.000", "Rp360.000", "13.0%"],
    ["Palm Sugar", "Sweeteners & Syrups", "4 kg", "Rp55.250", "Rp221.000", "8.0%"],
    ["Caramel Syrup", "Sweeteners & Syrups", "1.5 btl", "Rp115.000", "Rp172.500", "6.2%"],
    ["Fresh Cream", "Dairy", "2 L", "Rp78.000", "Rp156.000", "5.6%"],
    ["Fresh Milk", "Dairy", "8 L", "Rp19.000", "Rp152.000", "5.5%"],
    ["Chocolate Powder", "Powders", "1.2 kg", "Rp95.000", "Rp114.000", "4.1%"],
  ];
  const tabs = ["Inventory valuation", "Consumption", "Purchases", "Sales", "Stock movement", "Monthly trends"];
  return (
    <main className="space-y-lg px-md py-lg sm:px-xl">
      <div className="grid gap-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <label className="grid max-w-sm gap-xs text-body-sm text-text-muted">Date range<select className="field-control font-mono text-mono-sm"><option>1 Dec - 24 Dec 2026</option><option>Last 7 days (18-24 Dec)</option><option>Q4 2026</option></select></label>
        <div className="flex flex-wrap gap-sm"><button className="rounded-control border border-rule bg-white px-md py-sm text-label-md">Export CSV</button><button className="rounded-control border border-rule bg-white px-md py-sm text-label-md">Export PDF</button></div>
      </div>
      <nav className="flex flex-wrap gap-xs border-b border-rule pb-md">{tabs.map((tab, index) => <button key={tab} className={`rounded-control border border-rule px-sm py-xs text-body-sm ${index === 0 ? "bg-beige" : "bg-white"}`}>{tab}</button>)}</nav>
      <section className="space-y-md">
        <div className="flex flex-wrap items-end justify-between gap-md"><div><SectionTitle title="Inventory valuation by ingredient" /><p className="mt-xs text-body-sm text-text-muted">Current stock value as of 24 Dec 2026</p></div><strong className="font-mono text-mono-lg">Rp2.765.500</strong></div>
        <div className="space-y-sm rounded-panel border border-rule bg-white p-md">
          {valuation.map((row, index) => <div key={row[0]} className="grid grid-cols-[minmax(130px,1fr)_minmax(80px,2fr)_120px] items-center gap-md text-body-sm">
            <span>{row[0]}</span><span className="h-3 rounded-control bg-background"><span className="block h-3 rounded-control bg-olive" style={{ width: `${[100, 38, 33, 20, 15, 14, 13, 10][index]}%` }} /></span><span className="text-right font-mono text-mono-sm">{row[4]}</span>
          </div>)}
        </div>
        <div className="ledger-scroll"><table className="ledger-table min-w-[820px] text-body-sm"><thead><tr><th>Ingredient</th><th>Category</th><th className="text-right">On hand</th><th className="text-right">Unit cost</th><th className="text-right">Valuation</th><th className="text-right">Share</th></tr></thead><tbody>{valuation.map((row) => <tr key={row[0]}><td>{row[0]}</td><td className="text-text-muted">{row[1]}</td><td className="text-right font-mono text-mono-sm">{row[2]}</td><td className="text-right font-mono text-mono-sm text-text-muted">{row[3]}</td><td className="text-right font-mono text-mono-sm">{row[4]}</td><td className="text-right font-mono text-mono-sm text-text-muted">{row[5]}</td></tr>)}<tr className="bg-background"><td colSpan={4}>Total inventory valuation</td><td className="text-right font-mono text-mono-sm">Rp2.765.500</td><td className="text-right font-mono text-mono-sm">100.0%</td></tr></tbody></table></div>
      </section>
    </main>
  );
}
