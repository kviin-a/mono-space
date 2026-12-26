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

function formatCurrency(value: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

export const instant = false;

export default async function InventoryPage() {
  const user = await requireWorkspacePageUser();
  const dashboard = await getDashboardOverview(user.role);
  const inventory = dashboard.inventory;

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <div className="flex flex-wrap items-center gap-lg border-b border-rule pb-md text-body-md">
          <span>{inventory.length} ingredients tracked</span>
          <span className="text-rule">/</span>
          <span>
            Inventory value{" "}
            <strong className="font-mono">
              {dashboard.summary.inventoryValue
                ? formatCurrency(dashboard.summary.inventoryValue)
                : "—"}
            </strong>
          </span>
          <span className="text-rule">/</span>
          <span className="text-critical">
            {dashboard.summary.ingredientsBelowMinimum} below minimum
          </span>
          <span className="ml-auto font-mono text-mono-sm text-text-muted">
            Data from database
          </span>
        </div>
        <div className="flex justify-end">
          <Link
            href="/ingredients"
            className="rounded-control border border-rule bg-white px-md py-sm text-label-md hover:bg-beige"
          >
            Manage ingredients
          </Link>
        </div>
        <div className="flex flex-wrap gap-xs text-body-sm">
          {[
            ["All", "All"],
            ["Normal", "Normal"],
            ["Low", "Low"],
            ["Critical", "Critical"],
          ].map(([label, value], index) => (
            <button
              type="button"
              key={label}
              className={`rounded-control border border-rule px-sm py-xs ${index === 0 ? "bg-beige" : "bg-white"}`}
            >
              {label} {value === "All" ? `(${inventory.length})` : ""}
            </button>
          ))}
        </div>
        {inventory.length ? (
          <div className="ledger-scroll">
            <table className="ledger-table min-w-[980px] text-body-sm">
              <thead>
                <tr>
                  <th>Ingredient</th>
                  <th>SKU</th>
                  <th className="text-right">Quantity</th>
                  <th>Unit</th>
                  <th className="text-right">Minimum</th>
                  <th>Days of cover</th>
                  <th>Status</th>
                  <th>Last updated</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {inventory.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link href={`/ingredients/${item.sku}`} className="hover:text-olive-strong">
                        {item.name}
                      </Link>
                    </td>
                    <td className="font-mono text-mono-sm text-text-muted">{item.sku}</td>
                    <td className="text-right font-mono text-mono-sm">{item.currentQuantity}</td>
                    <td className="font-mono text-mono-sm">{item.unit}</td>
                    <td className="text-right font-mono text-mono-sm text-text-muted">{item.minimumStock}</td>
                    <td>
                      {item.daysOfCover ? (
                        <DaysOfCover
                          days={item.daysOfCover}
                          label="days"
                          tone={statusTone(item.status)}
                          compact
                        />
                      ) : (
                        <span className="text-text-muted">No usage data</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge tone={statusTone(item.status)}>
                        {item.status.replaceAll("_", " ")}
                      </StatusBadge>
                    </td>
                    <td className="font-mono text-mono-sm text-text-muted">
                      {item.updatedAt
                        ? new Intl.DateTimeFormat("id-ID", {
                            dateStyle: "medium",
                            timeZone: "Asia/Jakarta",
                          }).format(new Date(item.updatedAt))
                        : "—"}
                    </td>
                    <td className="text-right">
                      <Link href={`/ingredients/${item.sku}`}>Detail</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-panel border border-rule bg-white p-lg text-center text-body-sm text-text-muted">
            No ingredients are registered in the database yet.
          </p>
        )}
        <p className="font-mono text-mono-sm text-text-muted">
          Showing {inventory.length} of {inventory.length} ingredients
        </p>
      </main>
    </AdminTranslatedContent>
  );
}
