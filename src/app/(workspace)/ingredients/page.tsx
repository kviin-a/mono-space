import Link from "next/link";
import { AdminTranslatedContent } from "@/components/admin-language";
import { listIngredients } from "@/services/ingredient.service";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

function formatCurrency(value: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

export const instant = false;

export default async function IngredientsPage() {
  const user = await requireWorkspacePageUser();
  const isOwner = user.role === "OWNER";
  const ingredients = await listIngredients(user.role);

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <p className="text-body-md text-text-muted">
          Master catalog from the database:{" "}
          <strong className="text-text">{ingredients.length}</strong> ingredients.
        </p>
        {ingredients.length ? (
          <div className="ledger-scroll">
            <table className="ledger-table min-w-[900px] text-body-sm">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Unit</th>
                  <th className="text-right">Minimum</th>
                  {isOwner && <th>Default supplier</th>}
                  {isOwner && <th className="text-right">Purchase price</th>}
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {ingredients.map((item) => (
                  <tr key={item.id}>
                    <td className="font-mono text-mono-sm text-text-muted">{item.sku}</td>
                    <td>
                      <Link href={`/ingredients/${item.sku}`} className="text-olive-strong hover:underline">
                        {item.name}
                      </Link>
                    </td>
                    <td className="text-text-muted">{item.category?.name ?? "—"}</td>
                    <td className="font-mono text-mono-sm">{item.unit}</td>
                    <td className="text-right font-mono text-mono-sm">{item.minimumStock}</td>
                    {isOwner && <td>{item.supplier?.name ?? "—"}</td>}
                    {isOwner && (
                      <td className="text-right font-mono text-mono-sm">
                        {item.purchasePrice
                          ? formatCurrency(item.purchasePrice)
                          : "—"}
                      </td>
                    )}
                    <td>{item.isActive ? "Active" : "Inactive"}</td>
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
      </main>
    </AdminTranslatedContent>
  );
}
