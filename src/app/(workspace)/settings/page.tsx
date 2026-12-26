import { AdminTranslatedContent } from "@/components/admin-language";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

export const instant = false;

export default async function SettingsPage() {
  await requireWorkspacePageUser();

  return (
    <AdminTranslatedContent>
      <main className="px-md py-lg sm:px-xl">
        <section className="mx-auto max-w-2xl rounded-panel border border-rule bg-white p-lg">
          <h2 className="font-title text-section-title">Settings</h2>
          <p className="mt-sm text-body-sm text-text-muted">
            Settings are not stored in the database yet. Placeholder values and controls have been removed.
          </p>
        </section>
      </main>
    </AdminTranslatedContent>
  );
}
