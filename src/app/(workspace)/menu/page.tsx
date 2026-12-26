import { Suspense } from "react";
import { AdminMenuManagement } from "@/components/admin-menu-management";

export const instant = false;

export default function MenuManagementPage() {
  return (
    <Suspense
      fallback={
        <main aria-busy="true" className="space-y-md px-md py-lg sm:px-xl">
          <div className="h-8 w-40 animate-pulse rounded-control bg-beige" />
          <div className="h-40 animate-pulse rounded-panel bg-white" />
        </main>
      }
    >
      <AdminMenuManagement />
    </Suspense>
  );
}
