import Link from "next/link";
import { StatusBadge } from "@/components/inventory-ui";

export default function AssistantActivityPage() {
  const rows = [
    ["09:04", "Owner", "Prepare tomorrow’s restock", "read_inventory, calculate_daily_use, compare_supplier_prices, create_draft", "Draft PO-DRAFT-084 (Rp1.291.000)", "Waiting"],
    ["08:51", "Customer", "Refund request for spilled iced latte (#MS-2041)", "lookup_order, flag_owner_handoff", "Escalated to owner queue", "Waiting"],
    ["08:32", "Customer", "2 drinks and a croissant (croissant sold out)", "check_menu, check_stock, build_order_summary", "Swapped to Almond Croissant; order confirmed", "Approved"],
    ["23 Dec · 18:10", "Owner", "Weekly oat milk reorder", "read_inventory, calculate_daily_use, create_draft", "Draft PO-DRAFT-083 (12 L → edited to 18 L)", "Edited"],
    ["23 Dec · 15:40", "Customer", "Something cold, not too sweet, under Rp30.000", "check_menu, check_stock", "Recommended Iced Americano & Palm Sugar Latte", "Approved"],
    ["23 Dec · 09:15", "Owner", "Adjust Fresh Milk min threshold to 18 L", "read_inventory, propose_threshold_update", "Proposed min 18 L (kept at 15 L)", "Rejected"],
    ["22 Dec · 17:05", "Owner", "Emergency ice & cup restock", "read_inventory, create_draft", "PO-2026-082 dispatched (Rp340.000)", "Approved"],
  ];
  const tones = { Waiting: "low", Approved: "normal", Edited: "neutral", Rejected: "critical" } as const;
  return (
    <main className="space-y-md px-md py-lg sm:px-xl">
      <nav className="flex flex-wrap items-center gap-xs border-b border-rule pb-sm text-body-sm">
        <Link className="rounded-control border border-rule bg-white px-md py-sm" href="/assistant">Ask Assistant</Link>
        <Link className="rounded-control border border-rule bg-white px-md py-sm" href="/assistant/runs/RUN-2026-1224-01">Run View</Link>
        <span className="rounded-control bg-beige px-md py-sm">Activity Log</span>
      </nav>
      <div className="space-y-sm">
        <div className="grid gap-sm lg:grid-cols-[minmax(0,1fr)_220px]">
          <input className="field-control" aria-label="Search activity" placeholder="⌕  Search activity..." />
          <select className="field-control" aria-label="Decision"><option value="">All decisions</option><option>Waiting</option><option>Approved</option><option>Edited</option><option>Rejected</option></select>
        </div>
        <div className="flex flex-wrap gap-xs">
          {["All (7)", "Owner (4)", "Customer (3)"].map((filter, index) => <button key={filter} aria-pressed={index === 0} className={`rounded-control border border-rule px-sm py-xs text-body-sm ${index === 0 ? "bg-beige" : "bg-white"}`}>{filter}</button>)}
        </div>
      </div>
      <div className="ledger-scroll">
        <table className="ledger-table min-w-[1050px] text-body-sm">
          <thead><tr><th>Time</th><th>Agent</th><th>Request</th><th>Tools used</th><th>Result</th><th>Human decision</th></tr></thead>
          <tbody>{rows.map((row) => <tr key={`${row[0]}-${row[2]}`}><td className="font-mono text-mono-sm text-text-muted">{row[0]}</td><td>{row[1]}</td><td className="max-w-[210px]">{row[2]}</td><td className="max-w-[280px] font-mono text-mono-sm text-text-muted">{row[3]}</td><td className="max-w-[210px] text-text-muted">{row[4]}</td><td><StatusBadge tone={tones[row[5] as keyof typeof tones]}>{row[5]}</StatusBadge></td></tr>)}</tbody>
        </table>
      </div>
    </main>
  );
}
