import Link from "next/link";
import { AdminTranslatedContent } from "@/components/admin-language";
import { StatusBadge } from "@/components/inventory-ui";
import { listSuppliers } from "@/services/supplier.service";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

export const instant = false;

export default async function SuppliersPage() {
  const user = await requireWorkspacePageUser();
  const suppliers = await listSuppliers(user.role);

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <div className="flex flex-wrap items-center justify-between gap-md">
          <p className="text-body-md text-text-muted">
            {suppliers.length} suppliers from the database
          </p>
          <div className="flex flex-wrap gap-xs">
            {["All", "Active", "Paused"].map((label, index) => (
              <button
                type="button"
                key={label}
                className={`rounded-control border border-rule px-sm py-xs text-body-sm ${index === 0 ? "bg-beige" : "bg-white"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {suppliers.length ? (
          <div className="ledger-scroll">
            <table className="ledger-table min-w-[900px] text-body-sm">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact person</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Address</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((supplier) => (
                  <tr key={supplier.id}>
                    <td>
                      <Link href={`/suppliers/${supplier.id}`} className="hover:text-olive-strong">
                        {supplier.name}
                      </Link>
                    </td>
                    <td>{supplier.contactPerson ?? "—"}</td>
                    <td className="font-mono text-mono-sm">{supplier.phone ?? "—"}</td>
                    <td className="text-text-muted">{supplier.email ?? "—"}</td>
                    <td className="text-text-muted">{supplier.address ?? "—"}</td>
                    <td>
                      <StatusBadge tone={supplier.isActive ? "normal" : "low"}>
                        {supplier.isActive ? "Active" : "Paused"}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-panel border border-rule bg-white p-lg text-center text-body-sm text-text-muted">
            No suppliers are registered in the database yet.
          </p>
        )}
      </main>
    </AdminTranslatedContent>
  );
}
