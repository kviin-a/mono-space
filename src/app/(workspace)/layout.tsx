import { AppShell } from "@/components/app-shell";

export const instant = false;

export default function WorkspaceLayout({
  children,
}: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
