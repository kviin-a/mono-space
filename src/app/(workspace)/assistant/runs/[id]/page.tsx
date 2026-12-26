import Link from "next/link";
import { AdminTranslatedContent } from "@/components/admin-language";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

export const instant = false;

export default async function AssistantRunPage({
  params,
}: PageProps<"/assistant/runs/[id]">) {
  await requireWorkspacePageUser();
  const { id } = await params;

  return (
    <AdminTranslatedContent>
      <main className="space-y-lg px-md py-lg sm:px-xl">
        <nav className="flex flex-wrap items-center gap-xs border-b border-rule pb-sm text-body-sm">
          <Link className="rounded-control border border-rule bg-white px-md py-sm" href="/assistant">
            Stock overview
          </Link>
          <span className="rounded-control bg-beige px-md py-sm">Run details</span>
          <Link className="rounded-control border border-rule bg-white px-md py-sm" href="/assistant/activity">
            Activity log
          </Link>
        </nav>
        <section className="rounded-panel border border-rule bg-white p-lg">
          <h2 className="font-title text-section-title">Run {id}</h2>
          <p className="mt-sm text-body-sm text-text-muted">
            Run traces are not stored in the database, so there are no details to display.
          </p>
        </section>
      </main>
    </AdminTranslatedContent>
  );
}
