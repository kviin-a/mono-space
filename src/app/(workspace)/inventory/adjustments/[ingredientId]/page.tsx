import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTranslatedContent } from "@/components/admin-language";
import { listIngredients } from "@/services/ingredient.service";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

export const instant = false;

export default async function InventoryAdjustmentPage({
  params,
}: PageProps<"/inventory/adjustments/[ingredientId]">) {
  const user = await requireWorkspacePageUser();
  const { ingredientId } = await params;
  const ingredients = await listIngredients(user.role);
  const ingredient = ingredients.find((item) => item.sku === ingredientId);
  if (!ingredient) notFound();

  return (
    <AdminTranslatedContent>
      <main className="mx-auto max-w-2xl space-y-md px-md py-lg sm:px-xl">
        <Link href="/inventory" className="text-body-sm text-olive-strong">
          ← Back to inventory
        </Link>
        <section className="rounded-panel border border-rule bg-white p-lg">
          <h2 className="font-title text-section-title">Stock adjustment</h2>
          <p className="mt-sm text-body-sm">
            {ingredient.name} · {ingredient.inventory?.quantity ?? "0"} {ingredient.unit}
          </p>
          <p className="mt-md text-body-sm text-text-muted">
            Stock adjustment is not connected to a database operation yet. No changes have been made.
          </p>
        </section>
      </main>
    </AdminTranslatedContent>
  );
}
