import Link from "next/link";
import { AdminTranslatedContent } from "@/components/admin-language";
import { StatusBadge } from "@/components/inventory-ui";
import { listStockAlerts } from "@/services/alert.service";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

export const instant = false;

export default async function AlertsPage() {
  await requireWorkspacePageUser();
  const alerts = await listStockAlerts();
  const outOfStock = alerts.filter((alert) => alert.type === "OUT_OF_STOCK").length;

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <div className="flex flex-wrap items-center gap-lg border-b border-rule pb-md text-body-md">
          <span>{alerts.length} active stock alerts</span>
          <span className="text-rule">/</span>
          <span className="text-critical">{outOfStock} out of stock</span>
          <span className="ml-auto text-body-sm text-text-muted">
            Calculated from current database inventory
          </span>
        </div>
        {alerts.length ? (
          <div className="ledger-scroll">
            <table className="ledger-table min-w-[760px] text-body-sm">
              <thead>
                <tr>
                  <th>Ingredient</th>
                  <th>SKU</th>
                  <th className="text-right">Current</th>
                  <th className="text-right">Minimum</th>
                  <th>Alert</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((alert) => (
                  <tr key={alert.ingredientId}>
                    <td>{alert.ingredientName}</td>
                    <td className="font-mono text-mono-sm text-text-muted">{alert.sku}</td>
                    <td className="text-right font-mono text-mono-sm">
                      {alert.currentQuantity} {alert.unit}
                    </td>
                    <td className="text-right font-mono text-mono-sm">
                      {alert.minimumStock} {alert.unit}
                    </td>
                    <td>
                      <StatusBadge tone={alert.type === "OUT_OF_STOCK" ? "critical" : "low"}>
                        {alert.type.replaceAll("_", " ")}
                      </StatusBadge>
                    </td>
                    <td className="text-right">
                      <Link href={`/ingredients/${alert.sku}`}>View ingredient</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-panel border border-rule bg-white p-lg text-center text-body-sm text-text-muted">
            No active stock alerts. Alerts appear when a database ingredient falls below its minimum stock.
          </p>
        )}
      </main>
    </AdminTranslatedContent>
  );
}
