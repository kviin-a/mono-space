import Link from "next/link";
import type { ReactNode } from "react";
import { ShopCartCount } from "@/components/shop-cart-count";
import { ShopStoreProvider } from "@/components/shop-store";
import { ShopIcon, ShopSearch } from "@/components/shop-ui";

const navItems = [
  { href: "/shop", label: "Home", icon: "home" as const },
  { href: "/shop/menu", label: "Menu", icon: "menu" as const },
  { href: "/shop/chat", label: "Ask AI", icon: "chat" as const },
  { href: "/shop/orders", label: "My Orders", icon: "receipt" as const },
  { href: "/shop/orders#favorites", label: "Favorites", icon: "heart" as const },
  { href: "/account", label: "Profile", icon: "person" as const },
];

export function ShopShell({ children }: { children: ReactNode }) {
  return (
    <ShopStoreProvider>
      <div className="min-h-screen w-full min-w-0 bg-background text-text">
        <aside className="fixed inset-y-0 left-0 z-20 hidden w-[224px] flex-col border-r border-rule bg-white lg:flex">
          <Link href="/shop" className="border-b border-rule px-lg py-lg">
            <span className="block font-title text-section-title">Mono Space</span>
            <span className="mt-xs block text-body-sm text-text-muted">Cafe &amp; Roastery</span>
          </Link>
          <nav aria-label="Customer navigation" className="flex flex-1 flex-col gap-xs px-sm py-md">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href} className="flex items-center gap-sm rounded-control px-md py-sm text-body-sm text-text-muted transition-colors hover:bg-beige hover:text-text">
                <ShopIcon name={item.icon} />
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="border-t border-rule px-lg py-md text-body-sm">
            <p>Bandung Counter</p>
            <p className="mt-xs font-mono text-mono-sm text-text-muted">Open 07:00 - 21:00</p>
          </div>
        </aside>

        <div className="min-h-screen min-w-0 lg:ml-[224px]">
          <header className="sticky top-0 z-20 flex min-h-[72px] flex-wrap items-center justify-between gap-md border-b border-rule bg-background px-md py-sm sm:px-lg">
            <Link href="/shop" className="lg:hidden">
              <span className="block font-title text-section-title">Mono Space</span>
              <span className="hidden font-mono text-mono-sm text-text-muted sm:block">Bandung · 07:00 - 21:00</span>
            </Link>
            <ShopSearch className="h-10 w-full max-w-[320px]" />
            <div className="ml-auto flex items-center gap-sm">
              <label className="hidden items-center gap-xs rounded-control border border-rule bg-white px-sm py-sm text-body-sm sm:flex">
                <select className="bg-transparent outline-none" aria-label="Order type"><option>Pickup at counter</option><option>Dine in</option></select>
              </label>
              <Link href="/shop/cart" data-cart-target aria-label="Shopping cart" className="inline-flex items-center gap-sm rounded-control border border-rule bg-white px-sm py-sm text-body-sm">
                <ShopIcon name="bag" /> <span className="hidden sm:inline">Cart</span> <ShopCartCount />
              </Link>
              <Link href="/account" className="hidden items-center gap-sm border-l border-rule pl-sm text-body-sm sm:flex">
                <span className="grid size-8 place-items-center rounded-control bg-beige font-mono text-mono-sm">AR</span>
                <span className="hidden sm:inline">Alya Rahma</span>
              </Link>
            </div>
          </header>
          <div className="pb-20 lg:pb-0">{children}</div>
        </div>

        <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-rule bg-white lg:hidden">
          {navItems.filter((item) => item.label !== "Favorites").map((item) => (
            <Link key={item.href} href={item.href} className="flex flex-col items-center justify-center gap-xs py-sm text-text-muted">
              <ShopIcon name={item.icon} />
              <span className="text-[11px]">{item.label === "My Orders" ? "Orders" : item.label === "Profile" ? "Profile" : item.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </ShopStoreProvider>
  );
}
