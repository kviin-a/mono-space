import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { AdminLanguageProvider } from "@/components/admin-language";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Mono Space",
    template: "%s | Mono Space",
  },
  description: "Smart inventory and stock management for Mono Space Cafe.",
};

async function LocalizedApplication({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const savedLocale = cookieStore.get("mono-space-admin-language")?.value;
  const initialLocale = savedLocale === "id" ? "id" : "en";

  return (
    <AdminLanguageProvider initialLocale={initialLocale}>
      {children}
    </AdminLanguageProvider>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <Suspense
          fallback={
            <main aria-busy="true" className="space-y-md px-md py-lg sm:px-xl">
              <div className="h-8 w-40 animate-pulse rounded-control bg-beige" />
              <div className="h-40 animate-pulse rounded-panel bg-white" />
            </main>
          }
        >
          <LocalizedApplication>{children}</LocalizedApplication>
        </Suspense>
      </body>
    </html>
  );
}
