import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import {
  SidebarNavigationFallback,
  SidebarNavigation,
  WorkspaceHeaderFallback,
  WorkspaceHeader,
} from "@/components/workspace-chrome";
import { AdminTranslatedText } from "@/components/admin-language";
import { AdminInteractions } from "@/components/admin-interactions";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  return (
    <Suspense fallback={<AppShellFallback />}>
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}

function AppShellFallback() {
  return (
    <div className="min-h-screen bg-background text-text" aria-busy="true">
      <aside className="fixed inset-y-0 left-0 hidden w-[232px] border-r border-rule/15 bg-sidebar lg:block">
        <div className="h-24 animate-pulse border-b border-sidebar-active bg-sidebar-active" />
        <div className="space-y-sm p-lg">
          <div className="h-8 animate-pulse rounded-control bg-sidebar-active" />
          <div className="h-8 animate-pulse rounded-control bg-sidebar-active" />
          <div className="h-8 animate-pulse rounded-control bg-sidebar-active" />
        </div>
      </aside>
      <div className="min-h-screen lg:ml-[232px]">
        <div className="h-[72px] animate-pulse border-b border-rule/15 bg-white" />
        <main
          aria-busy="true"
          className="space-y-md px-md py-lg sm:px-xl"
        >
          <div className="h-8 w-40 animate-pulse rounded-control bg-beige" />
          <div className="h-40 animate-pulse rounded-panel bg-white" />
        </main>
      </div>
    </div>
  );
}

async function AuthenticatedAppShell({ children }: AppShellProps) {
  const user = await requireWorkspacePageUser();
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="min-h-screen bg-background text-text">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] shrink-0 flex-col justify-between border-r border-rule/15 bg-sidebar text-beige lg:flex">
          <div>
            <Link
              href="/"
              className="block border-b border-sidebar-active px-lg pb-md pt-lg"
            >
              <span className="block font-title text-section-title tracking-tight">
                Mono Space
              </span>
              <AdminTranslatedText
                text="Smart Inventory. Better Decisions."
                className="mt-xs block font-body text-body-sm text-sidebar-muted"
              />
            </Link>
            <Suspense fallback={<SidebarNavigationFallback />}>
              <SidebarNavigation />
            </Suspense>
          </div>
          <div className="flex items-center gap-sm border-t border-sidebar-active px-lg py-md">
            <span className="grid size-8 place-items-center rounded-control bg-sidebar-active font-mono text-mono-sm">
              {initials}
            </span>
            <span className="min-w-0">
              <span className="block text-body-sm text-beige">{user.name}</span>
              <AdminTranslatedText
            text={user.role === "OWNER" ? "Cafe Owner" : "Staff"}
                className="block text-body-sm text-sidebar-muted"
              />
            </span>
          </div>
        </aside>

        <div className="min-h-screen lg:ml-[232px]">
          <Suspense fallback={<WorkspaceHeaderFallback />}>
            <WorkspaceHeader userName={user.name} />
          </Suspense>
          <Suspense
            fallback={
              <main
                aria-busy="true"
                className="space-y-md px-md py-lg sm:px-xl"
              >
                <div className="h-8 w-40 animate-pulse rounded-control bg-beige" />
                <div className="h-40 animate-pulse rounded-panel bg-white" />
              </main>
            }
          >
            <AdminInteractions>{children}</AdminInteractions>
          </Suspense>
        </div>
    </div>
  );
}
