
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTranslatedContent } from "@/components/admin-language";
import { StatusBadge } from "@/components/inventory-ui";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";
import { listIngredients } from "@/services/ingredient.service";
import { listPurchases } from "@/services/purchase.service";
import { listSuppliers } from "@/services/supplier.service";

function formatCurrency(value: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

export const instant = false;

export default async function SupplierDetailPage({
  params,
}: PageProps<"/suppliers/[id]">) {
  const user = await requireWorkspacePageUser();

  // Supplier details and purchase history are OWNER-only.
  // Reject STAFF before retrieving any supplier-related data.
  if (user.role !== "OWNER") {
    notFound();
  }

  const { id } = await params;

  const [suppliers, ingredients, purchases] = await Promise.all([
    listSuppliers(user.role),
    listIngredients("OWNER"),
    listPurchases(user.role),
  ]);

  const supplier = suppliers.find((item) => item.id === id);

  if (!supplier) {
    notFound();
  }

  const suppliedIngredients = ingredients.filter(
    (item) => item.supplier?.id === supplier.id,
  );

  const supplierPurchases = purchases.filter(
    (item) => item.supplier?.id === supplier.id,
  );

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <div className="flex flex-wrap items-end justify-between gap-md border-b border-rule pb-md">
          <div>
            <Link
              href="/suppliers"
              className="mb-xs block text-body-sm text-olive-strong"
            >
              ← Back to suppliers
            </Link>

            <div className="flex flex-wrap items-center gap-md">
              <h2 className="font-title text-page-title">
                {supplier.name}
              </h2>

              <StatusBadge tone={supplier.isActive ? "normal" : "low"}>
                {supplier.isActive ? "Active" : "Paused"}
              </StatusBadge>
            </div>
          </div>
        </div>

        <section>
          <h2 className="mb-md font-title text-section-title">
            Contact details
          </h2>

          <dl className="divide-y divide-rule border-y border-rule">
            {[
              ["Contact person", supplier.contactPerson],
              ["Phone", supplier.phone],
              ["Email", supplier.email],
              ["Address", supplier.address],
              ["Notes", supplier.notes],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex justify-between gap-md py-sm text-body-sm"
              >
                <dt className="text-text-muted">{label}</dt>
                <dd className="text-right">{value || "—"}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="space-y-md">
          <h2 className="font-title text-section-title">
            Ingredients supplied ({suppliedIngredients.length})
          </h2>

          {suppliedIngredients.length ? (
            <div className="ledger-scroll">
              <table className="ledger-table min-w-[650px] text-body-sm">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Ingredient</th>
                    <th className="text-right">Unit price</th>
                    <th className="text-right">Current stock</th>
                  </tr>
                </thead>

                <tbody>
                  {suppliedIngredients.map((item) => (
                    <tr key={item.id}>
                      <td className="font-mono text-mono-sm">
                        {item.sku}
                      </td>

                      <td>
                        <Link href={`/ingredients/${item.sku}`}>
                          {item.name}
                        </Link>
                      </td>

                      <td className="text-right font-mono text-mono-sm">
                        {item.purchasePrice
                          ? `${formatCurrency(item.purchasePrice)} / ${item.unit}`
                          : "—"}
                      </td>

                      <td className="text-right font-mono text-mono-sm">
                        {item.inventory?.quantity ?? "0"} {item.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-body-sm text-text-muted">
              No database ingredients are assigned to this supplier.
            </p>
          )}
        </section>

        <section className="space-y-md">
          <h2 className="font-title text-section-title">
            Purchase history ({supplierPurchases.length})
          </h2>

          {supplierPurchases.length ? (
            <div className="ledger-scroll">
              <table className="ledger-table min-w-[700px] text-body-sm">
                <thead>
                  <tr>
                    <th>PO number</th>
                    <th>Date</th>
                    <th>Items</th>
                    <th className="text-right">Total</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {supplierPurchases.map((purchase) => (
                    <tr key={purchase.id}>
                      <td className="font-mono text-mono-sm">
                        {purchase.invoiceNumber ?? `PO-${purchase.id}`}
                      </td>

                      <td className="font-mono text-mono-sm text-text-muted">
                        {formatDate(purchase.purchaseDate)}
                      </td>

                      <td>
                        {purchase.items
                          .map((item) => item.ingredient.name)
                          .join(", ")}
                      </td>

                      <td className="text-right font-mono text-mono-sm">
                        {user.role === "OWNER" &&
                        purchase.subtotal !== undefined
                          ? formatCurrency(purchase.subtotal)
                          : "—"}
                      </td>

                      <td>
                        {purchase.status.replaceAll("_", " ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-body-sm text-text-muted">
              No purchase history is registered for this supplier.
            </p>
          )}
        </section>
      </main>
    </AdminTranslatedContent>
  );
}
