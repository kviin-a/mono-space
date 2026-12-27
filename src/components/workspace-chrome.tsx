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
}> = [
  { label: "Overview", href: "/", icon: "dashboard" },
  { label: "Inventory", href: "/inventory", icon: "inventory_2" },
  { label: "Menu", href: "/menu", icon: "coffee" },
  { label: "Ingredients", href: "/ingredients", icon: "coffee" },
  { label: "Purchases", href: "/purchases", icon: "receipt_long" },
  { label: "Transactions", href: "/transactions", icon: "point_of_sale" },
  { label: "Sales", href: "/sales", icon: "add" },
  { label: "Suppliers", href: "/suppliers", icon: "local_shipping" },
  { label: "Stock Alerts", href: "/alerts", icon: "warning" },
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
  "/sales": "Sales",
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
  if (pathname.startsWith("/inventory/adjustments/")) return "Stock adjustment";
  if (pathname.startsWith("/ingredients/")) return "Ingredient details";
  if (pathname.startsWith("/assistant/runs/")) return "AI Assistant Run View";
  if (pathname.startsWith("/assistant/activity")) return "AI Activity Log";
  if (pathname.startsWith("/purchases/")) return "Purchase details";
  if (pathname.startsWith("/suppliers/")) return "Supplier details";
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
        </Link>
      ))}
    </nav>
  );
}

export function WorkspaceHeader({ userName }: { userName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale } = useAdminLanguage();
  const [search, setSearch] = useState("");
  const [resultCount, setResultCount] = useState<number | null>(null);
  const [isMobileNavigationOpen, setIsMobileNavigationOpen] = useState(false);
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
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-sm">
        <button
          type="button"
          aria-label={translateAdminText(
            isMobileNavigationOpen
              ? "Close admin navigation"
              : "Open admin navigation",
            locale,
          )}
          aria-expanded={isMobileNavigationOpen}
          aria-controls="mobile-admin-navigation"
          onClick={() => setIsMobileNavigationOpen((open) => !open)}
          className="grid size-8 place-items-center rounded-control border border-rule bg-white hover:bg-beige lg:hidden"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-[18px]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          >
            {isMobileNavigationOpen ? (
              <path d="m6 6 12 12M18 6 6 18" />
            ) : (
              <path d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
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
          onClick={() => {
            setIsMobileNavigationOpen(false);
            router.push("/alerts");
          }}
          className="relative grid size-8 place-items-center rounded-control border border-rule bg-white hover:bg-beige"
        >
          <Icon name="notifications" />
        </button>
        <AdminLanguageSelect />
        <span className="grid size-8 place-items-center rounded-control bg-beige font-mono text-mono-sm">
          {userName
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join("")}
        </span>
        <span className="hidden text-body-sm sm:block">{userName}</span>
      </div>
      <nav
        id="mobile-admin-navigation"
        aria-label={translateAdminText("Admin navigation", locale)}
        className={`absolute inset-x-0 top-full z-30 border-b border-rule bg-white shadow-lg lg:hidden ${
          isMobileNavigationOpen ? "block" : "hidden"
        }`}
      >
        <ul className="max-h-[calc(100dvh-84px)] overflow-y-auto p-sm">
          {navigation.map((item) => {
            const isActive = item.href === activeHref(pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setIsMobileNavigationOpen(false)}
                  className={`flex items-center gap-sm rounded-control px-md py-sm text-label-md transition-colors ${
                    isActive
                      ? "bg-beige text-olive-strong"
                      : "text-text hover:bg-beige"
                  }`}
                >
                  <Icon name={item.icon} />
                  {translateAdminText(item.label, locale)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}

export function WorkspaceHeaderFallback() {
  const { locale } = useAdminLanguage();

  return (
    <header className="sticky top-0 z-20 flex min-h-[84px] items-center justify-between gap-md border-b border-rule bg-background px-md py-md sm:px-xl">
      <div className="min-w-0">
        <div className="mb-xs hidden items-center gap-xs font-body text-body-sm text-text-muted sm:flex">
          <Link href="/">Mono Space</Link><span>/</span><span>{translateAdminText("Overview", locale)}</span>
        </div>
        <div className="flex items-baseline gap-md">
          <h1 className="truncate font-title text-page-title text-text">{translateAdminText("Overview", locale)}</h1>
        </div>
      </div>
      <span className="hidden h-8 w-[255px] rounded-control border border-rule bg-white md:block" />
    </header>
  );
}
