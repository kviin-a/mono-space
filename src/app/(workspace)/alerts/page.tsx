import Link from "next/link";
import { DaysOfCover, PrimaryButton, SectionTitle, StatusBadge } from "@/components/inventory-ui";
import { ingredients, statusTone } from "@/lib/demo-data";

export default function AlertsPage() {
  const critical = ingredients.filter((item) => item.status === "Critical");
  const low = ingredients.filter((item) => item.status === "Low");
  return (
    <main className="space-y-lg px-md py-lg sm:px-xl">
      <div className="flex flex-wrap items-center gap-lg border-b border-rule pb-md text-body-md">
        <span>4 active alerts</span><span className="text-rule">/</span><span><span className="text-critical">2 Critical</span>, <span className="text-warning">2 Low</span></span>
        <span className="text-rule">/</span><span>Suggested total <strong className="font-mono">Rp1.440.000</strong></span>
        <span className="ml-auto"><PrimaryButton href="/purchases/PO-DRAFT-084/approval">Create combined draft</PrimaryButton></span>
      </div>
      {[{ title: "Below 2 days of cover", tone: "critical" as const, rows: critical }, { title: "Below minimum level", tone: "low" as const, rows: low }].map((group) => (
        <section key={group.title} className="space-y-sm">
          <SectionTitle title={group.title} detail={`${group.rows.length} items`} action={<StatusBadge tone={group.tone}>{group.tone === "critical" ? "Critical" : "Low"}</StatusBadge>} />
          <div className="ledger-scroll"><table className="ledger-table min-w-[900px] text-body-sm"><thead><tr><th>Ingredient</th><th className="text-right">Current</th><th className="text-right">Minimum</th><th>Days of cover</th><th>Created</th><th>Recommended reorder</th><th className="text-right">Actions</th></tr></thead><tbody>{group.rows.map((item) => <tr key={item.sku}><td>{item.name}</td><td className="text-right font-mono text-mono-sm">{item.quantity} {item.unit}</td><td className="text-right font-mono text-mono-sm text-text-muted">{item.minimum} {item.unit}</td><td><DaysOfCover days={item.days} tone={statusTone(item.status)} compact /></td><td className="font-mono text-mono-sm text-text-muted">{item.updated}</td><td className="font-mono text-mono-sm">{item.status === "Critical" ? (item.name === "Fresh Milk" ? "36 L (Rp684.000)" : "7 L (Rp546.000)") : (item.name === "Chocolate Powder" ? "1 kg (Rp95.000)" : "1 btl (Rp115.000)")}</td><td className="text-right"><Link href="/purchases/PO-DRAFT-084/approval" className="mr-sm text-olive-strong">Create purchase draft</Link><button className="text-text-muted">Mark as resolved</button></td></tr>)}</tbody></table></div>
        </section>
      ))}
      <section className="space-y-sm border-t border-rule pt-lg">
        <SectionTitle title="Alert history" detail="Resolved in last 7 days" />
        <div className="ledger-scroll"><table className="ledger-table min-w-[760px] text-body-sm"><thead><tr><th>Ingredient</th><th>Severity</th><th>Triggered</th><th>Resolved</th><th>Resolution</th><th>By</th></tr></thead><tbody>
          <tr><td>Arabica Coffee Beans</td><td><StatusBadge tone="low">Low</StatusBadge></td><td className="font-mono text-mono-sm">20 Dec 2026</td><td className="font-mono text-mono-sm">21 Dec 2026</td><td>Restocked 10 kg (PO-118)</td><td>Raka Pratama</td></tr>
          <tr><td>Palm Sugar</td><td><StatusBadge tone="low">Low</StatusBadge></td><td className="font-mono text-mono-sm">18 Dec 2026</td><td className="font-mono text-mono-sm">19 Dec 2026</td><td>Restocked 5 kg (PO-115)</td><td>Raka Pratama</td></tr>
          <tr><td>Fresh Milk</td><td><StatusBadge tone="critical">Critical</StatusBadge></td><td className="font-mono text-mono-sm">17 Dec 2026</td><td className="font-mono text-mono-sm">18 Dec 2026</td><td>Restocked 24 L (PO-114)</td><td>Raka Pratama</td></tr>
        </tbody></table></div>
      </section>
    </main>
  );
}
