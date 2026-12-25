import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import {
  SidebarNavigationFallback,
  SidebarNavigation,
  WorkspaceHeaderFallback,
  WorkspaceHeader,
} from "@/components/workspace-chrome";
import { AdminLanguageProvider } from "@/components/admin-language";
import { AdminInteractions } from "@/components/admin-interactions";

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  return (
    <AdminLanguageProvider>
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
              <span className="mt-xs block font-body text-body-sm text-sidebar-muted">
                Smart Inventory. Better Decisions.
              </span>
            </Link>
            <Suspense fallback={<SidebarNavigationFallback />}>
              <SidebarNavigation />
            </Suspense>
          </div>
          <div className="flex items-center gap-sm border-t border-sidebar-active px-lg py-md">
            <span className="grid size-8 place-items-center rounded-control bg-sidebar-active font-mono text-mono-sm">
              RP
            </span>
            <span className="min-w-0">
              <span className="block text-body-sm text-beige">
                Raka Pratama
              </span>
              <span className="block text-body-sm text-sidebar-muted">
                Cafe Owner
              </span>
            </span>
          </div>
        </aside>

        <div className="min-h-screen lg:ml-[232px]">
          <Suspense fallback={<WorkspaceHeaderFallback />}>
            <WorkspaceHeader />
          </Suspense>
          <Suspense fallback={children}>
            <AdminInteractions>{children}</AdminInteractions>
          </Suspense>
        </div>
      </div>
    </AdminLanguageProvider>
  );
}
