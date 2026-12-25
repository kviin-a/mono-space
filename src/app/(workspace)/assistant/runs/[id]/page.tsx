import Link from "next/link";
import { PrimaryButton, SecondaryButton, StatusBadge, Surface } from "@/components/inventory-ui";

export default function AssistantRunPage() {
  const steps = [
    ["Read current inventory", "read_inventory", "0.3s", "Checked 8 active ingredients. Found 2 critical (Fresh Milk 8 L / min 15 L, Fresh Cream 2 L / min 4 L) and 2 low (Chocolate Powder 1.2 kg, Caramel Syrup 1.5 btl)."],
    ["Calculate daily use & days of cover", "calculate_daily_use", "0.4s", "Computed 7-day rolling usage. Fresh Milk uses 6 L/day (1.3 days cover); Fresh Cream uses 1.2 L/day (1.7 days cover). Projected Friday service demand requires +20% weekend buffer."],
    ["Compare supplier prices & delivery slots", "compare_supplier_prices", "0.6s", "Compared 3 suppliers for 07:00 WIB delivery. Selected Dairy Segar Bandung for Fresh Milk and Fresh Cream, Kopi Nusantara for Espresso Beans, and Gula Aren Jaya for Palm Sugar Syrup."],
    ["Create purchase draft", "create_draft", "0.5s", "Created PO-DRAFT-084 with 4 line items totaling Rp1.291.000 for 25 Dec 2026 morning delivery. No order has been sent to suppliers."],
  ];
  return (
    <main className="space-y-lg px-md py-lg sm:px-xl">
      <nav className="flex flex-wrap items-center gap-xs border-b border-rule pb-sm text-body-sm">
        <Link className="rounded-control border border-rule bg-white px-md py-sm" href="/assistant">Ask Assistant</Link>
        <span className="rounded-control bg-beige px-md py-sm">Run View</span>
        <Link className="rounded-control border border-rule bg-white px-md py-sm" href="/assistant/activity">Activity Log</Link>
        <span className="ml-auto font-mono text-mono-sm text-text-muted">RUN-2026-1224-01</span>
      </nav>
      <Surface><div className="flex flex-wrap items-center justify-between gap-md p-md"><div><p className="text-body-sm text-text-muted">Owner request <span className="ml-sm font-mono">09:04 WIB</span></p><h2 className="mt-xs font-title text-section-title">&quot;Prepare tomorrow&apos;s restock&quot;</h2></div><StatusBadge tone="low">⌛ Waiting for your approval</StatusBadge></div></Surface>
      <section className="space-y-md">
        <div className="flex flex-wrap items-center justify-between gap-sm"><h2 className="font-title text-section-title">Step trace</h2><div className="flex items-center gap-md"><span className="font-mono text-mono-sm text-text-muted">4 tools executed · 1.8s total</span><SecondaryButton>↻ Replay run</SecondaryButton></div></div>
        {steps.map(([title, tool, time, detail], index) => <Surface key={tool}><div className="flex gap-md p-md">
          <span className="grid size-7 shrink-0 place-items-center rounded-control bg-beige font-mono text-mono-sm">{index + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-sm text-body-sm"><strong>{title}</strong><span className="rounded-control border border-rule bg-background px-sm py-xs font-mono text-mono-sm text-text-muted">{tool}</span><span className="ml-auto font-mono text-mono-sm text-olive-strong">Done · {time}</span></div>
            <p className="mt-sm text-body-md leading-6 text-text-muted">{detail}</p>
          </div>
        </div></Surface>)}
      </section>
      <section className="flex flex-wrap items-center justify-between gap-md rounded-panel border border-[#eadfc9] bg-warning-surface p-md">
        <div><strong className="text-body-sm">Waiting for your approval</strong><p className="mt-xs text-body-sm text-text-muted">Review quantities, supplier pricing, and reasons in PO-DRAFT-084 before sending to suppliers.</p></div>
        <div className="flex gap-sm"><SecondaryButton href="/assistant/activity">Activity log</SecondaryButton><PrimaryButton href="/purchases/PO-DRAFT-084/approval">Review &amp; approve draft</PrimaryButton></div>
      </section>
    </main>
  );
}
