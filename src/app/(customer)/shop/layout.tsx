import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ShopShell } from "@/components/shop-shell";

export const metadata: Metadata = {
  title: {
    default: "Order from Mono Space Cafe",
    template: "%s | Mono Space Cafe",
  },
  description: "Browse the Mono Space Cafe menu and prepare a pickup order.",
};

export default function ShopLayout({ children }: { children: ReactNode }) {
  return <ShopShell>{children}</ShopShell>;
}
