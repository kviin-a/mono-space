import { Suspense } from "react";
import { AdminAssistantChat } from "@/components/admin-assistant-chat";
import { getDashboardOverview } from "@/services/dashboard.service";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

export const instant = false;

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <main aria-busy="true" className="space-y-md px-md py-lg sm:px-xl">
          <div className="h-10 animate-pulse rounded-panel bg-beige" />
          <div className="h-[calc(100dvh-180px)] min-h-[360px] animate-pulse rounded-panel bg-white" />
        </main>
      }
    >
      <AssistantPageContent />
    </Suspense>
  );
}

async function AssistantPageContent() {
  const user = await requireWorkspacePageUser();
  const dashboard = await getDashboardOverview(user.role);

  return (
    <AdminAssistantChat
      generatedAt={dashboard.generatedAt}
      summary={dashboard.summary}
      inventory={dashboard.inventory}
    />
  );
}
