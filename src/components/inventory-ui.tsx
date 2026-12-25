"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { translateAdminText, useAdminLanguage } from "@/components/admin-language";

export type IconName =
  | "dashboard"
  | "inventory_2"
  | "coffee"
  | "receipt_long"
  | "point_of_sale"
  | "local_shipping"
  | "warning"
  | "bar_chart"
  | "forum"
  | "settings"
  | "search"
  | "notifications"
  | "add"
  | "info";

export function Icon({
  name,
  className = "size-[18px]",
}: {
  name: IconName;
  className?: string;
}) {
  let graphic: ReactNode;

  switch (name) {
    case "dashboard":
      graphic = <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></>;
      break;
    case "inventory_2":
      graphic = <><path d="M4 7h16v14H4z" /><path d="M3 3h18v4H3zM9 11h6" /></>;
      break;
    case "coffee":
      graphic = <><path d="M4 9h14v5a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z" /><path d="M18 10h1a3 3 0 1 1 0 6h-2M8 3v3M12 3v3M16 3v3" /></>;
      break;
    case "receipt_long":
      graphic = <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6M9 16h4" /></>;
      break;
    case "point_of_sale":
      graphic = <><path d="M4 8h16l2 12H2zM7 8l2-5h6l2 5" /><path d="M7 12h10M8 16h2M14 16h2" /></>;
      break;
    case "local_shipping":
      graphic = <><path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z" /><circle cx="7.5" cy="19" r="1.5" /><circle cx="18" cy="19" r="1.5" /></>;
      break;
    case "warning":
      graphic = <><path d="m12 3 10 18H2z" /><path d="M12 9v5M12 17h.01" /></>;
      break;
    case "bar_chart":
      graphic = <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>;
      break;
    case "forum":
      graphic = <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></>;
      break;
    case "settings":
      graphic = <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.8-.7a8 8 0 0 1-1.7 1l-.3 1.9h-2.8l-.3-1.9a8 8 0 0 1-1.7-1l-1.8.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.8.7a8 8 0 0 1 1.7-1l.3-1.9h2.8l.3 1.9a8 8 0 0 1 1.7 1l1.8-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" /></>;
      break;
    case "search":
      graphic = <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></>;
      break;
    case "notifications":
      graphic = <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></>;
      break;
    case "add":
      graphic = <><path d="M12 5v14M5 12h14" /></>;
      break;
    case "info":
      graphic = <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7h.01" /></>;
      break;
  }

  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {graphic}
    </svg>
  );
}

export type StatusTone = "critical" | "low" | "normal" | "draft" | "neutral";

const statusStyles: Record<StatusTone, string> = {
  critical: "bg-critical-surface text-critical",
  low: "bg-warning-surface text-warning",
  normal: "bg-normal-surface text-olive-strong",
  draft: "bg-beige text-text",
  neutral: "bg-beige text-text-muted",
};

export function StatusBadge({
  children,
  tone,
}: {
  children: ReactNode;
  tone: StatusTone;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-control px-sm py-xs text-label-md ${statusStyles[tone]}`}
    >
      {children}
    </span>
  );
}

export function DaysOfCover({
  days,
  tone = "normal",
  compact = false,
  label = "days",
}: {
  days: string;
  tone?: StatusTone;
  compact?: boolean;
  label?: string;
}) {
  const { locale } = useAdminLanguage();
  const value = Number.parseFloat(days);
  const width = `${Math.max(8, Math.min(100, (value / 12) * 100))}%`;
  const formattedDays = new Intl.NumberFormat(
    locale === "id" ? "id-ID" : "en-US",
    { maximumFractionDigits: 2 },
  ).format(value);

  return (
    <span className={`inline-flex items-center gap-sm ${compact ? "" : "min-w-[130px]"}`}>
      <span className="relative h-[6px] w-16 shrink-0 rounded-full bg-beige">
        <span
          className="absolute left-0 top-0 h-full rounded-full bg-olive"
          style={{ width }}
        />
        <span className="absolute -top-[3px] left-1/2 h-3 border-l border-text" />
      </span>
      <span
        className={`whitespace-nowrap font-mono text-mono-sm tabular-nums ${
          tone === "critical"
            ? "text-critical"
            : tone === "low"
              ? "text-warning"
              : "text-text"
        }`}
      >
        {formattedDays} {translateAdminText(label, locale)}
      </span>
    </span>
  );
}

export function SectionTitle({
  title,
  detail,
  action,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-sm">
      <div className="flex items-baseline gap-md">
        <h2 className="font-title text-section-title">{title}</h2>
        {detail ? (
          <span className="font-mono text-mono-sm text-text-muted">{detail}</span>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function PrimaryButton({
  children,
  href,
  type = "button",
}: {
  children: ReactNode;
  href?: string;
  type?: "button" | "submit";
}) {
  const className =
    "inline-flex min-h-[34px] items-center justify-center gap-xs rounded-control bg-olive-strong px-md py-sm text-label-md text-white transition-colors hover:bg-olive-strong/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong focus-visible:ring-offset-2";

  if (href) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={className}>
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  href,
}: {
  children: ReactNode;
  href?: string;
}) {
  const className =
    "inline-flex min-h-[34px] items-center justify-center gap-xs rounded-control border border-rule bg-white px-md py-sm text-label-md text-text transition-colors hover:bg-beige focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong";
  if (href) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={className}>
      {children}
    </button>
  );
}

export function TextLink({
  children,
  href = "#",
  danger = false,
}: {
  children: ReactNode;
  href?: string;
  danger?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`font-label text-label-md hover:underline ${
        danger ? "text-critical" : "text-olive-strong"
      }`}
    >
      {children}
    </Link>
  );
}

export function Surface({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-panel border border-rule bg-surface">{children}</div>
  );
}

export function Mono({ children }: { children: ReactNode }) {
  return (
    <span className="font-mono text-mono-sm tabular-nums">{children}</span>
  );
}
