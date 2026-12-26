import { AdminTranslatedContent } from "@/components/admin-language";
import { SectionTitle } from "@/components/inventory-ui";
import { getDashboardOverview } from "@/services/dashboard.service";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

function formatCurrency(value: number | string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

export const instant = false;

export default async function ReportsPage() {
  const user = await requireWorkspacePageUser();
  const dashboard = await getDashboardOverview(user.role);
  const isOwner = user.role === "OWNER";
  const valuation = isOwner
    ? dashboard.inventory
        .map((item) => ({
          ...item,
          value: Number(item.currentQuantity) * Number(item.purchasePrice),
        }))
        .sort((left, right) => right.value - left.value)
    : [];

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <div className="flex flex-wrap items-end justify-between gap-md">
          <div>
            <h2 className="font-title text-section-title">Database reports</h2>
            <p className="mt-xs text-body-sm text-text-muted">
              Live summary generated{" "}
              {new Intl.DateTimeFormat("id-ID", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Jakarta",
              }).format(new Date(dashboard.generatedAt))}
            </p>
          </div>
          <div className="flex flex-wrap gap-sm">
            <button className="rounded-control border border-rule bg-white px-md py-sm text-label-md">
              Export CSV
            </button>
            <button className="rounded-control border border-rule bg-white px-md py-sm text-label-md">
              Export PDF
            </button>
          </div>
        </div>
        <section className="space-y-md">
          {isOwner ? (
            <>
              <div className="flex flex-wrap items-end justify-between gap-md">
                <div>
                  <SectionTitle title="Inventory valuation by ingredient" />
                  <p className="mt-xs text-body-sm text-text-muted">
                    Calculated from current quantity and purchase price in the
                    database.
                  </p>
                </div>
                <strong className="font-mono text-mono-lg">
                  {formatCurrency(dashboard.summary.inventoryValue ?? "0")}
                </strong>
              </div>
              {valuation.length ? (
                <div className="ledger-scroll">
                  <table className="ledger-table min-w-[820px] text-body-sm">
                    <thead>
                      <tr>
                        <th>Ingredient</th>
                        <th>SKU</th>
                        <th className="text-right">On hand</th>
                        <th className="text-right">Unit cost</th>
                        <th className="text-right">Valuation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {valuation.map((item) => (
                        <tr key={item.id}>
                          <td>{item.name}</td>
                          <td className="font-mono text-mono-sm text-text-muted">{item.sku}</td>
                          <td className="text-right font-mono text-mono-sm">
                            {item.currentQuantity} {item.unit}
                          </td>
                          <td className="text-right font-mono text-mono-sm text-text-muted">
                            {formatCurrency(item.purchasePrice ?? "0")}
                          </td>
                          <td className="text-right font-mono text-mono-sm">
                            {formatCurrency(item.value)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-background">
                        <td colSpan={4}>Total inventory valuation</td>
                        <td className="text-right font-mono text-mono-sm">
                          {formatCurrency(dashboard.summary.inventoryValue ?? "0")}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="rounded-panel border border-rule bg-white p-lg text-center text-body-sm text-text-muted">
                  No inventory valuation is available because no ingredients are
                  registered.
                </p>
              )}
            </>
          ) : (
            <p className="rounded-panel border border-rule bg-white p-lg text-center text-body-sm text-text-muted">
              Inventory valuation is restricted to owner accounts.
            </p>
          )}
        </section>
        <section className="space-y-md border-t border-rule pt-lg">
          <SectionTitle title="Sales by day" detail="Last 7 days · WIB" />
          {isOwner && dashboard.salesByDay.some(
            (day) => day.revenue && Number(day.revenue) > 0,
          ) ? (
            <div className="ledger-scroll">
              <table className="ledger-table min-w-[600px] text-body-sm">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="text-right">Transactions</th>
                    <th className="text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.salesByDay.map((day) => (
                    <tr key={day.date}>
                      <td className="font-mono text-mono-sm">{day.date}</td>
                      <td className="text-right font-mono text-mono-sm">{day.transactions}</td>
                      <td className="text-right font-mono text-mono-sm">
                        {day.revenue ? formatCurrency(day.revenue) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-body-sm text-text-muted">
              {isOwner
                ? "No sales transactions are registered for this period."
                : "Sales revenue is restricted to owner accounts."}
            </p>
          )}
        </section>
      </main>
    </AdminTranslatedContent>
  );
}
