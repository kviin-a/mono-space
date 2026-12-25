import Link from "next/link";
import { AdminTranslatedContent } from "@/components/admin-language";
import { DaysOfCover, StatusBadge } from "@/components/inventory-ui";
import { getDashboardOverview } from "@/services/dashboard.service";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

function statusTone(status: string) {
  if (status === "OUT_OF_STOCK" || status === "CRITICAL") return "critical" as const;
  if (status === "LOW_STOCK") return "low" as const;
  return "normal" as const;
}

export default async function AssistantPage() {
  await requireWorkspacePageUser();
  const dashboard = await getDashboardOverview();
  const attentionItems = dashboard.inventory.filter(
    (item) => item.status !== "NORMAL",
  );

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <section className="rounded-panel border border-rule bg-white p-lg">
          <h2 className="font-title text-section-title">Stock data for the assistant</h2>
          <p className="mt-sm text-body-sm text-text-muted">
            This page shows current database data only. No AI answer or purchase recommendation has been generated.
          </p>
        </section>
        <section className="space-y-md">
          <div className="flex flex-wrap items-baseline justify-between gap-sm">
            <h2 className="font-title text-section-title">Ingredients needing attention</h2>
            <span className="font-mono text-mono-sm text-text-muted">
              {attentionItems.length} records
            </span>
          </div>
          {attentionItems.length ? (
            <div className="ledger-scroll">
              <table className="ledger-table min-w-[700px] text-body-sm">
                <thead>
                  <tr>
                    <th>Ingredient</th>
                    <th className="text-right">Current stock</th>
                    <th className="text-right">Minimum</th>
                    <th>Days of cover</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {attentionItems.map((item) => (
                    <tr key={item.id}>
                      <td><Link href={`/ingredients/${item.sku}`}>{item.name}</Link></td>
                      <td className="text-right font-mono text-mono-sm">
                        {item.currentQuantity} {item.unit}
                      </td>
                      <td className="text-right font-mono text-mono-sm">
                        {item.minimumStock} {item.unit}
                      </td>
                      <td>
                        {item.daysOfCover ? (
                          <DaysOfCover days={item.daysOfCover} label="days" tone={statusTone(item.status)} compact />
                        ) : (
                          <span className="text-text-muted">No usage data</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge tone={statusTone(item.status)}>
                          {item.status.replaceAll("_", " ")}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-panel border border-rule bg-white p-lg text-center text-body-sm text-text-muted">
              No ingredients need attention in the database.
            </p>
          )}
        </section>
      </main>
    </AdminTranslatedContent>
  );
}
