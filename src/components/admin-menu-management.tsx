import { io } from "next/cache";
import { AdminTranslatedContent } from "@/components/admin-language";
import { StatusBadge } from "@/components/inventory-ui";
import { listMenuItems } from "@/services/menu-item.service";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

function formatCurrency(value: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

export async function AdminMenuManagement() {
  await requireWorkspacePageUser();
  await io();
  const menuItems = await listMenuItems();

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <section className="space-y-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-sm">
            <div>
              <h2 className="font-title text-section-title">Menu catalog</h2>
              <p className="mt-xs text-body-sm text-text-muted">
                Menu records loaded from the database.
              </p>
            </div>
            <span className="font-mono text-mono-sm text-text-muted">
              {menuItems.length} menu items
            </span>
          </div>
          {menuItems.length ? (
            <div className="ledger-scroll">
              <table className="ledger-table min-w-[900px] text-body-sm">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Name</th>
                    <th>Description</th>
                    <th className="text-right">Price</th>
                    <th>Recipe ingredients</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {menuItems.map((item) => (
                    <tr key={item.id}>
                      <td className="font-mono text-mono-sm text-text-muted">{item.sku}</td>
                      <td>{item.name}</td>
                      <td className="max-w-[280px] text-text-muted">
                        {item.description ?? "—"}
                      </td>
                      <td className="text-right font-mono text-mono-sm">
                        {formatCurrency(item.sellingPrice)}
                      </td>
                      <td>
                        {item.recipes.length
                          ? item.recipes.map((recipe) => recipe.name).join(", ")
                          : "Recipe required"}
                      </td>
                      <td>
                        <StatusBadge tone={item.isActive ? "normal" : "neutral"}>
                          {item.isActive ? "Active" : "Inactive"}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-panel border border-rule bg-white p-lg text-center text-body-sm text-text-muted">
              No menu items are registered in the database yet. The hard-coded customer catalog is kept separate and is not shown here.
            </p>
          )}
        </section>
      </main>
    </AdminTranslatedContent>
  );
}
