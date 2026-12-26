import Link from "next/link";
import { AdminTranslatedContent } from "@/components/admin-language";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

export const instant = false;

export default async function AssistantActivityPage() {
  await requireWorkspacePageUser();

  return (
    <AdminTranslatedContent>
      <main className="space-y-md px-md py-lg sm:px-xl">
        <nav className="flex flex-wrap items-center gap-xs border-b border-rule pb-sm text-body-sm">
          <Link className="rounded-control border border-rule bg-white px-md py-sm" href="/assistant">
            Stock overview
          </Link>
          <span className="rounded-control bg-beige px-md py-sm">Activity log</span>
        </nav>
        <p className="rounded-panel border border-rule bg-white p-lg text-center text-body-sm text-text-muted">
          No assistant activity history is stored in the database yet.
        </p>
      </main>
    </AdminTranslatedContent>
  );
}
