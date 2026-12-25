"use client";

import { useState, type ChangeEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AdminLanguageSelect,
  translateAdminText,
  useAdminLanguage,
} from "@/components/admin-language";
import { Icon, type IconName } from "@/components/inventory-ui";

const navigation: Array<{
  label: string;
  href: string;
  icon: IconName;
  badge?: string;
}> = [
  { label: "Overview", href: "/", icon: "dashboard" },
  { label: "Inventory", href: "/inventory", icon: "inventory_2" },
  { label: "Menu", href: "/menu", icon: "coffee" },
  { label: "Ingredients", href: "/ingredients", icon: "coffee" },
  { label: "Purchases", href: "/purchases", icon: "receipt_long" },
  { label: "Transactions", href: "/transactions", icon: "point_of_sale" },
  { label: "Suppliers", href: "/suppliers", icon: "local_shipping" },
  { label: "Stock Alerts", href: "/alerts", icon: "warning", badge: "4" },
  { label: "Reports", href: "/reports", icon: "bar_chart" },
  { label: "AI Assistant", href: "/assistant", icon: "forum" },
  { label: "Settings", href: "/settings", icon: "settings" },
];

const pageTitles: Record<string, string> = {
  "/": "Overview",
  "/inventory": "Inventory",
  "/menu": "Menu",
  "/ingredients": "Ingredients",
  "/alerts": "Stock Alerts",
  "/assistant": "AI Assistant",
  "/purchases": "Purchases",
  "/suppliers": "Suppliers",
  "/transactions": "Transactions",
  "/reports": "Reports",
  "/settings": "Settings",
};

const searchPlaceholders: Array<[string, string]> = [
  ["/inventory/adjustments/", "Search ingredients..."],
  ["/menu", "Search menu items..."],
  ["/ingredients/", "Search ingredients..."],
  ["/assistant/runs/", "Search runs or tools..."],
  ["/assistant/activity", "Search requests or tools..."],
  ["/assistant", "Search ledger..."],
  ["/purchases/", "Search draft items..."],
  ["/purchases", "Search PO or supplier..."],
  ["/suppliers/", "Search suppliers..."],
  ["/suppliers", "Search supplier or contact..."],
  ["/transactions/", "Search transactions..."],
  ["/transactions", "Search ID or item..."],
  ["/reports", "Search ledger..."],
  ["/settings", "Search settings..."],
  ["/alerts", "Search alerts..."],
  ["/inventory", "Search ledger..."],
];

function activeHref(pathname: string) {
  if (pathname === "/") return "/";
  if (pathname.startsWith("/inventory")) return "/inventory";
  if (pathname.startsWith("/menu")) return "/menu";
  if (pathname.startsWith("/ingredients")) return "/ingredients";
  if (pathname.startsWith("/assistant")) return "/assistant";
  if (pathname.startsWith("/purchases")) return "/purchases";
  if (pathname.startsWith("/suppliers")) return "/suppliers";
  if (pathname.startsWith("/transactions")) return "/transactions";
  if (pathname.startsWith("/alerts")) return "/alerts";
  if (pathname.startsWith("/reports")) return "/reports";
  return "/settings";
}

function titleForPath(pathname: string) {
  if (pathname.startsWith("/inventory/adjustments/")) return "Inventory";
  if (pathname.startsWith("/ingredients/")) return "Fresh Milk";
  if (pathname.startsWith("/assistant/runs/")) return "AI Assistant Run View";
  if (pathname.startsWith("/assistant/activity")) return "AI Activity Log";
  if (pathname.startsWith("/purchases/")) return "Purchase Draft Approval";
  if (pathname.startsWith("/suppliers/")) return "Dairy Segar Bandung";
  if (pathname.startsWith("/transactions/")) return "Transactions";
  return pageTitles[pathname] ?? "Mono Space";
}

export function SidebarNavigation() {
  const pathname = usePathname();
  const active = activeHref(pathname);
  const { locale } = useAdminLanguage();

  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-xs py-md">
      {navigation.map((item) => {
        const isActive = item.href === active;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-center justify-between border-l-[3px] px-lg py-sm font-label text-label-md transition-colors ${
              isActive
                ? "border-olive bg-sidebar-active text-beige"
                : "border-transparent text-sidebar-muted hover:bg-sidebar-active/60 hover:text-beige"
            }`}
          >
            <span className="flex items-center gap-sm">
              <Icon name={item.icon} />
              {translateAdminText(item.label, locale)}
            </span>
            {item.badge ? (
              <span className="rounded-control bg-sidebar-active px-xs py-xs font-mono text-mono-sm tabular-nums text-beige">
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function SidebarNavigationFallback() {
  const { locale } = useAdminLanguage();

  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-xs py-md">
      {navigation.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="flex items-center justify-between border-l-[3px] border-transparent px-lg py-sm font-label text-label-md text-sidebar-muted"
        >
          <span className="flex items-center gap-sm">
            <Icon name={item.icon} />
            {translateAdminText(item.label, locale)}
          </span>
          {item.badge ? (
            <span className="rounded-control bg-sidebar-active px-xs py-xs font-mono text-mono-sm tabular-nums text-beige">
              {item.badge}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

export function WorkspaceHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { locale } = useAdminLanguage();
  const [search, setSearch] = useState("");
  const [resultCount, setResultCount] = useState<number | null>(null);
  const title = translateAdminText(titleForPath(pathname), locale);
  const searchPlaceholder =
    searchPlaceholders.find(([prefix]) => pathname.startsWith(prefix))?.[1] ??
    "Search ledger...";
  const localizedSearchPlaceholder = translateAdminText(
    searchPlaceholder,
    locale,
  );

  function handleSearchChange(event: ChangeEvent<HTMLInputElement>) {
    const query = event.target.value.trim().toLocaleLowerCase(locale);
    setSearch(event.target.value);

    const rows = Array.from(
      document.querySelectorAll<HTMLTableRowElement>("main table tbody tr"),
    );
    let visibleRows = 0;
    for (const row of rows) {
      const matches =
        !query || row.textContent?.toLocaleLowerCase(locale).includes(query);
      row.hidden = !matches;
      if (matches) visibleRows += 1;
    }
    setResultCount(query ? visibleRows : null);
  }

  return (
    <header className="sticky top-0 z-20 flex min-h-[84px] items-center justify-between gap-md border-b border-rule bg-background px-md py-md sm:px-xl">
      <div className="min-w-0">
        <div className="mb-xs hidden items-center gap-xs font-body text-body-sm text-text-muted sm:flex">
          <Link href="/" className="hover:text-olive-strong">Mono Space</Link>
          <span>/</span><span>{title}</span>
        </div>
        <div className="flex items-baseline gap-md">
          <h1 className="truncate font-title text-page-title text-text">{title}</h1>
          <span className="hidden font-mono text-mono-sm text-text-muted sm:inline">24 Dec 2026</span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-sm">
        <label className="hidden h-8 w-[255px] items-center gap-sm rounded-control border border-rule bg-white px-sm text-text-muted md:flex">
          <Icon name="search" />
          <input
            type="search"
            aria-label={localizedSearchPlaceholder}
            placeholder={localizedSearchPlaceholder}
            value={search}
            onChange={handleSearchChange}
            className="min-w-0 flex-1 bg-transparent text-body-sm text-text outline-none placeholder:text-text-muted"
          />
        </label>
        <span className="sr-only" aria-live="polite">
          {resultCount === null
            ? ""
            : `${resultCount} ${translateAdminText("results", locale)}`}
        </span>
        <button
          type="button"
          aria-label={translateAdminText("Notifications", locale)}
          title={translateAdminText("Notifications", locale)}
          onClick={() => router.push("/alerts")}
          className="relative grid size-8 place-items-center rounded-control border border-rule bg-white hover:bg-beige"
        >
          <Icon name="notifications" />
          <span className="absolute right-[5px] top-[5px] size-1.5 rounded-full bg-critical" />
        </button>
        <AdminLanguageSelect />
        <span className="grid size-8 place-items-center rounded-control bg-beige font-mono text-mono-sm">RP</span>
        <span className="hidden text-body-sm sm:block">Raka Pratama</span>
      </div>
    </header>
  );
}

export function WorkspaceHeaderFallback() {
  return (
    <header className="sticky top-0 z-20 flex min-h-[84px] items-center justify-between gap-md border-b border-rule bg-background px-md py-md sm:px-xl">
      <div className="min-w-0">
        <div className="mb-xs hidden items-center gap-xs font-body text-body-sm text-text-muted sm:flex">
          <Link href="/">Mono Space</Link><span>/</span><span>Overview</span>
        </div>
        <div className="flex items-baseline gap-md">
          <h1 className="truncate font-title text-page-title text-text">Overview</h1>
          <span className="hidden font-mono text-mono-sm text-text-muted sm:inline">24 Dec 2026</span>
        </div>
      </div>
      <span className="hidden h-8 w-[255px] rounded-control border border-rule bg-white md:block" />
    </header>
  );
}
