import Link from "next/link";
import { Icon, PrimaryButton, StatusBadge } from "@/components/inventory-ui";
import { suppliers } from "@/lib/demo-data";

export default function SuppliersPage() {
  return (
    <main className="space-y-lg px-md py-lg sm:px-xl">
      <div className="space-y-sm">
        <div className="grid gap-sm sm:grid-cols-[minmax(0,1fr)_auto]">
          <input className="field-control" aria-label="Search suppliers" placeholder="⌕  Search suppliers..." />
          <PrimaryButton><Icon name="add" className="size-4" />Add supplier</PrimaryButton>
        </div>
        <div className="flex flex-wrap gap-xs">{["All 6", "Active 5", "Paused 1"].map((item, index) => <button key={item} aria-pressed={index === 0} className={`rounded-control border border-rule px-sm py-xs text-body-sm ${index === 0 ? "bg-beige" : "bg-white"}`}>{item}</button>)}</div>
      </div>
      <div className="ledger-scroll">
        <table className="ledger-table min-w-[1020px] text-body-sm"><thead><tr><th>Name</th><th>Contact person</th><th>Phone</th><th>Email</th><th>Address</th><th className="text-right">Total purchases</th><th>Status</th></tr></thead><tbody>{suppliers.map((row) => <tr key={row[0]}><td><Link href="/suppliers/dairy-segar-bandung" className="hover:text-olive-strong">{row[0]}</Link></td><td>{row[1]}</td><td className="font-mono text-mono-sm">{row[2]}</td><td className="text-text-muted">{row[3]}</td><td className="text-text-muted">{row[4]}</td><td className="text-right font-mono text-mono-sm">{row[5]}</td><td><StatusBadge tone={row[6] === "Active" ? "normal" : "low"}>{row[6]}</StatusBadge></td></tr>)}</tbody></table>
      </div>
      <div className="flex justify-between font-mono text-mono-sm text-text-muted"><span>6 suppliers, Rp56.250.000 YTD purchases</span><span>Updated 24 Dec 2026</span></div>
    </main>
  );
}
