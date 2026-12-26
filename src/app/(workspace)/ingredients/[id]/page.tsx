import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTranslatedContent } from "@/components/admin-language";
import { DaysOfCover, StatusBadge } from "@/components/inventory-ui";
import { getDashboardOverview } from "@/services/dashboard.service";
import { listIngredients } from "@/services/ingredient.service";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

function formatCurrency(value: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function statusTone(status: string) {
  if (status === "OUT_OF_STOCK" || status === "CRITICAL") return "critical" as const;
  if (status === "LOW_STOCK") return "low" as const;
  return "normal" as const;
}

export const instant = false;

export default async function IngredientDetailPage({
  params,
}: PageProps<"/ingredients/[id]">) {
  const user = await requireWorkspacePageUser();
  const isOwner = user.role === "OWNER";
  const { id } = await params;
  const [ingredients, dashboard] = await Promise.all([
    listIngredients(user.role),
    getDashboardOverview(user.role),
  ]);
  const ingredient = ingredients.find((item) => item.sku === id);
  if (!ingredient) notFound();
  const inventory = dashboard.inventory.find((item) => item.id === ingredient.id);
  const quantity = ingredient.inventory?.quantity ?? "0";

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <div className="flex flex-wrap items-end justify-between gap-md border-b border-rule pb-md">
          <div>
            <Link href="/ingredients" className="mb-xs block text-body-sm text-olive-strong">
              ← Back to ingredients
            </Link>
            <div className="flex flex-wrap items-center gap-md">
              <h2 className="font-title text-page-title">{ingredient.name}</h2>
              <StatusBadge tone={inventory ? statusTone(inventory.status) : "neutral"}>
                {inventory?.status.replaceAll("_", " ") ?? (ingredient.isActive ? "ACTIVE" : "INACTIVE")}
              </StatusBadge>
              <span className="font-mono text-mono-sm text-text-muted">{ingredient.sku}</span>
            </div>
          </div>
        </div>
        <section>
          <h2 className="font-title text-section-title">Ingredient details</h2>
          <dl className="mt-md divide-y divide-rule border-y border-rule">
            {[
              ["Current stock", `${quantity} ${ingredient.unit}`],
              ["Minimum level", `${ingredient.minimumStock} ${ingredient.unit}`],
              [
                "Days of cover",
                inventory?.daysOfCover ? `${inventory.daysOfCover} days` : "No usage data",
              ],
              ["Category", ingredient.category?.name ?? "—"],
              ["Unit", ingredient.unit],
              ...(isOwner
                ? ([
                    ["Purchase price", `${formatCurrency(ingredient.purchasePrice ?? "0")} / ${ingredient.unit}`],
                    ["Default supplier", ingredient.supplier?.name ?? "—"],
                  ] as const)
                : []),
              ["Status", ingredient.isActive ? "Active" : "Inactive"],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-md py-sm text-body-sm">
                <dt className="text-text-muted">{label}</dt>
                <dd className="text-right font-mono text-mono-sm">{value}</dd>
              </div>
            ))}
          </dl>
          {inventory?.daysOfCover ? (
            <div className="mt-md">
              <DaysOfCover days={inventory.daysOfCover} label="days" tone={statusTone(inventory.status)} />
            </div>
          ) : null}
        </section>
        <p className="text-body-sm text-text-muted">
          Historical stock movements are not available in this view yet.
        </p>
      </main>
    </AdminTranslatedContent>
  );
}
