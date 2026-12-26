"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { z } from "zod";
import {
  DaysOfCover,
  Icon,
  SectionTitle,
  StatusBadge,
  Surface,
  type StatusTone,
} from "@/components/inventory-ui";
import {
  translateAdminText,
  useAdminLanguage,
} from "@/components/admin-language";

const inventoryItemSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  unit: z.string(),
  currentQuantity: z.string(),
  minimumStock: z.string(),
  purchasePrice: z.string().optional(),
  dailyUsageAverage: z.string(),
  daysOfCover: z.string().nullable(),
  status: z.enum(["OUT_OF_STOCK", "CRITICAL", "LOW_STOCK", "NORMAL"]),
  updatedAt: z.string().nullable(),
});

const dashboardDataSchema = z.object({
  generatedAt: z.string().datetime(),
  timeZone: z.literal("Asia/Jakarta"),
  summary: z.object({
    trackedIngredients: z.number().int().nonnegative(),
    ingredientsBelowMinimum: z.number().int().nonnegative(),
    criticalIngredients: z.number().int().nonnegative(),
    outOfStockIngredients: z.number().int().nonnegative(),
    inventoryValue: z.string().optional(),
    today: z.object({
      transactions: z.number().int().nonnegative(),
      revenue: z.string().optional(),
      averageTransaction: z.string().optional(),
    }),
  }),
  inventory: z.array(inventoryItemSchema),
  salesByDay: z.array(
    z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      transactions: z.number().int().nonnegative(),
      revenue: z.string().optional(),
    }),
  ),
  usageByIngredient: z.array(
    z.object({
      ingredientId: z.string(),
      sku: z.string(),
      name: z.string(),
      unit: z.string(),
      quantity: z.string(),
    }),
  ),
  recentStockAlerts: z.array(inventoryItemSchema),
  recentTransactions: z.array(
    z.object({
      id: z.string(),
      code: z.string(),
      date: z.string().datetime(),
      status: z.enum(["COMPLETED", "CANCELLED", "REFUNDED"]),
      paymentMethod: z.enum([
        "CASH",
        "QRIS",
        "DEBIT",
        "CREDIT",
        "TRANSFER",
        "OTHER",
      ]),
      totalAmount: z.string().optional(),
      itemCount: z.number().int().nonnegative(),
    }),
  ),
  openPurchases: z.array(
    z.object({
      id: z.string(),
      date: z.string().datetime(),
      status: z.enum(["DRAFT", "PENDING_APPROVAL"]),
      subtotal: z.string().optional(),
      supplier: z.object({
        id: z.string(),
        name: z.string(),
      }).optional(),
      itemCount: z.number().int().nonnegative(),
    }),
  ),
});

const dashboardResponseSchema = z.object({
  success: z.boolean(),
  data: dashboardDataSchema.optional(),
  error: z
    .object({
      code: z.string(),
      message: z.string(),
    })
    .optional(),
});

type DashboardData = z.infer<typeof dashboardDataSchema>;
type InventoryItem = z.infer<typeof inventoryItemSchema>;
type InventoryFilter = "all" | "needs-reorder" | "normal";

function formatCurrency(value: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function formatQuantity(value: string, locale: "en" | "id") {
  return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", {
    maximumFractionDigits: 3,
  }).format(Number(value));
}

function formatDate(value: string, locale: "en" | "id", includeTime = false) {
  return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
    timeZone: "Asia/Jakarta",
    ...(includeTime
      ? { dateStyle: "medium" as const, timeStyle: "short" as const }
      : { dateStyle: "medium" as const }),
  }).format(new Date(value));
}

function formatDay(value: string, locale: "en" | "id") {
  return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    day: "numeric",
  }).format(new Date(`${value}T12:00:00+07:00`));
}

function statusLabel(
  status: InventoryItem["status"],
  translate: (value: string) => string,
) {
  switch (status) {
    case "OUT_OF_STOCK":
      return translate("Out of stock");
    case "CRITICAL":
      return translate("Critical");
    case "LOW_STOCK":
      return translate("Low");
    case "NORMAL":
      return translate("Normal");
  }
}

function statusTone(status: InventoryItem["status"]): StatusTone {
  if (status === "OUT_OF_STOCK" || status === "CRITICAL") return "critical";
  if (status === "LOW_STOCK") return "low";
  return "normal";
}

export function OverviewDashboard() {
  const { locale } = useAdminLanguage();
  const translate = (value: string) => translateAdminText(value, locale);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [filter, setFilter] = useState<InventoryFilter>("all");
  const [refreshKey, setRefreshKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        const response = await fetch("/api/dashboard", {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });
        setNeedsLogin(response.status === 401);
        let responseBody: unknown;
        try {
          responseBody = await response.json();
        } catch {
          throw new Error("Dashboard returned an invalid response.");
        }
        const result = dashboardResponseSchema.safeParse(responseBody);

        if (!result.success) {
          throw new Error("Dashboard returned an invalid response.");
        }

        if (!response.ok || !result.data.success || !result.data.data) {
          throw new Error(
            result.data.error?.message ?? "The dashboard could not be loaded.",
          );
        }

        setDashboard(result.data.data);
        setRequestError(null);
        setNeedsLogin(false);
      } catch (error) {
        if (controller.signal.aborted) return;
        setRequestError(
          error instanceof TypeError
            ? "Could not connect to the dashboard service."
            : error instanceof Error
            ? error.message
            : "Could not connect to the dashboard service.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    }

    void loadDashboard();
    return () => controller.abort();
  }, [refreshKey]);

  function refreshDashboard() {
    setIsLoading(dashboard === null);
    setIsRefreshing(true);
    setRequestError(null);
    setNeedsLogin(false);
    setRefreshKey((current) => current + 1);
  }

  if (isLoading && !dashboard) {
    return (
      <main className="px-md py-lg sm:px-xl" aria-live="polite" role="status">
        <Surface>
          <p className="p-lg text-body-md text-text-muted">
            {translate("Loading dashboard data...")}
          </p>
        </Surface>
      </main>
    );
  }

  if (!dashboard) {
    return (
      <main className="space-y-md px-md py-lg sm:px-xl">
        <Surface>
          <div className="space-y-md p-lg">
            <h2 className="font-title text-section-title">
              {translate("Dashboard data is unavailable")}
            </h2>
            <p role="alert" className="text-body-sm text-critical">
              {requestError ?? translate("The dashboard could not be loaded.")}
            </p>
            <div className="flex flex-wrap gap-sm">
              <button
                type="button"
                data-admin-ui
                onClick={refreshDashboard}
                className="rounded-control border border-rule bg-white px-md py-sm text-label-md hover:bg-beige focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong"
              >
                {translate("Try again")}
              </button>
              {needsLogin ? (
                <Link
                  href="/login"
                  data-admin-ui
                  className="inline-flex min-h-[34px] items-center justify-center rounded-control bg-olive-strong px-md py-sm text-label-md text-white transition-colors hover:bg-olive-strong/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong focus-visible:ring-offset-2"
                >
                  {translate("Log in")}
                </Link>
              ) : null}
            </div>
          </div>
        </Surface>
      </main>
    );
  }

  const visibleInventory = dashboard.inventory.filter((item) => {
    if (filter === "needs-reorder") return item.status !== "NORMAL";
    if (filter === "normal") return item.status === "NORMAL";
    return true;
  });
  const needsReorderCount = dashboard.inventory.filter(
    (item) => item.status !== "NORMAL",
  ).length;
  const normalCount = dashboard.inventory.length - needsReorderCount;
  const attentionItems = dashboard.recentStockAlerts.slice(0, 2);
  const maximumUsage = Math.max(
    0,
    ...dashboard.usageByIngredient.map((item) => Number(item.quantity)),
  );
  const maximumDailySales = Math.max(
    0,
    ...dashboard.salesByDay.map((item) =>
      item.revenue ? Number(item.revenue) : 0,
    ),
  );
  const salesPeriodStart = dashboard.salesByDay[0]?.date;
  const salesPeriodEnd =
    dashboard.salesByDay[dashboard.salesByDay.length - 1]?.date;

  return (
    <main className="space-y-xl px-md py-lg sm:px-xl">
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div>
          <p className="text-body-md">
            {translate("Inventory and sales overview")}
          </p>
          <p className="mt-xs text-body-sm text-text-muted">
            {translate("Data from database")} ·{" "}
            {translate("Updated")} {formatDate(dashboard.generatedAt, locale, true)} WIB
            {isRefreshing ? ` · ${translate("Refreshing...")}` : ""}
          </p>
        </div>
        <button
          type="button"
          data-admin-ui
          onClick={refreshDashboard}
          disabled={isRefreshing}
          className="rounded-control border border-rule bg-white px-md py-sm text-label-md transition-colors hover:bg-beige disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong"
        >
          {translate("Refresh")}
        </button>
      </div>

      {requestError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-md rounded-panel border border-critical/30 bg-critical-surface px-md py-sm text-body-sm text-critical"
        >
          <span>
            {requestError}
            {needsLogin ? (
              <>
                {" "}
                <Link
                  href="/login"
                  data-admin-ui
                  className="font-semibold underline"
                >
                  {translate("Log in again")}
                </Link>
              </>
            ) : null}
          </span>
          <button
            type="button"
            data-admin-ui
            onClick={refreshDashboard}
            className="font-semibold underline"
          >
            {translate("Try again")}
          </button>
        </div>
      ) : null}

      <section
        className={`flex flex-wrap items-center justify-between gap-md rounded-panel border px-md py-md ${
          attentionItems.length
            ? "border-[#eadfc9] bg-warning-surface"
            : "border-rule bg-white"
        }`}
      >
        <p className="flex items-start gap-sm text-body-md">
          <Icon
            name="info"
            className={`mt-0.5 size-[18px] ${
              attentionItems.length ? "text-warning" : "text-olive-strong"
            }`}
          />
          <span>
            <strong>
              {translate(
                attentionItems.length
                      ? "Stock needs attention"
                      : "Stock levels look good",
              )}
              :
            </strong>{" "}
            {attentionItems.length
              ? attentionItems
                  .map(
                    (item) =>
                      `${item.name} (${formatQuantity(item.currentQuantity, locale)} ${item.unit}, ${translate("Minimum")} ${formatQuantity(item.minimumStock, locale)} ${item.unit})`,
                  )
                  .join("; ")
              : translate("All tracked ingredients are above minimum stock.")}
          </span>
        </p>
        {attentionItems.length ? (
          <a
            href="#inventory-overview"
            data-admin-ui
            className="rounded-control border border-rule bg-white px-md py-sm text-label-md text-olive-strong hover:bg-beige"
          >
            {translate("View stock")}
          </a>
        ) : null}
      </section>

      <section className="grid gap-md sm:grid-cols-2 xl:grid-cols-4">
        <Surface>
          <div className="p-md">
            <p className="text-body-sm text-text-muted">
              {translate("Ingredients tracked")}
            </p>
            <p className="mt-sm font-mono text-mono-lg">
              {dashboard.summary.trackedIngredients}
            </p>
          </div>
        </Surface>
        <Surface>
          <div className="p-md">
            <p className="text-body-sm text-text-muted">
              {translate("Ingredients below minimum")}
            </p>
            <p className="mt-sm font-mono text-mono-lg">
              {dashboard.summary.ingredientsBelowMinimum}
            </p>
            <p className="mt-xs text-body-sm text-text-muted">
              {dashboard.summary.criticalIngredients} {translate("Critical")} ·{" "}
              {dashboard.summary.outOfStockIngredients} {translate("out of stock")}
            </p>
          </div>
        </Surface>
        <Surface>
          <div className="p-md">
            <p className="text-body-sm text-text-muted">
              {translate("Inventory value")}
            </p>
            <p className="mt-sm font-mono text-mono-lg">
              {dashboard.summary.inventoryValue
                ? formatCurrency(dashboard.summary.inventoryValue)
                : "—"}
            </p>
          </div>
        </Surface>
        <Surface>
          <div className="p-md">
            <p className="text-body-sm text-text-muted">
              {translate("Sales today")}
            </p>
            <p className="mt-sm font-mono text-mono-lg">
              {dashboard.summary.today.revenue
                ? formatCurrency(dashboard.summary.today.revenue)
                : "—"}
            </p>
            <p className="mt-xs text-body-sm text-text-muted">
              {dashboard.summary.today.transactions} {translate("transactions")} ·{" "}
              {translate("average")}{" "}
              {dashboard.summary.today.averageTransaction
                ? formatCurrency(dashboard.summary.today.averageTransaction)
                : "—"}
            </p>
          </div>
        </Surface>
      </section>

      <section id="inventory-overview" className="min-w-0 space-y-md">
        <SectionTitle
          title={translate("Running out first")}
          detail={translate("Sorted by days of cover")}
          action={
            <div className="flex flex-wrap gap-xs text-body-sm">
              {(
                [
                  ["all", `${translate("All")} (${dashboard.inventory.length})`],
                  ["needs-reorder", `${translate("Needs reorder")} (${needsReorderCount})`],
                  ["normal", `${translate("Normal")} (${normalCount})`],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  data-admin-ui
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                  className={`rounded-control border px-sm py-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong ${
                    filter === value
                      ? "border-rule bg-beige"
                      : "border-rule bg-white hover:bg-beige/60"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        />
        <div className="ledger-scroll">
          <table className="ledger-table min-w-[720px] text-body-sm">
            <thead>
              <tr>
                <th>{translate("Ingredient")}</th>
                <th className="text-right">{translate("Stock")}</th>
                <th className="text-right">{translate("Minimum")}</th>
                <th className="text-right">
                  {translate("Daily use")} · 14 {translate("days")}
                </th>
                <th>{translate("Days of cover")}</th>
                <th>{translate("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {visibleInventory.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td className="text-right font-mono text-mono-sm">
                    {formatQuantity(item.currentQuantity, locale)} {item.unit}
                  </td>
                  <td className="text-right font-mono text-mono-sm text-text-muted">
                    {formatQuantity(item.minimumStock, locale)} {item.unit}
                  </td>
                  <td className="text-right font-mono text-mono-sm text-text-muted">
                    {formatQuantity(item.dailyUsageAverage, locale)} {item.unit}
                  </td>
                  <td>
                    {item.daysOfCover === null ? (
                      <span className="text-body-sm text-text-muted">
                        {translate("No usage data")}
                      </span>
                    ) : (
                      <DaysOfCover
                        days={item.daysOfCover}
                        label={translate("days")}
                        tone={statusTone(item.status)}
                        compact
                      />
                    )}
                  </td>
                  <td>
                    <StatusBadge tone={statusTone(item.status)}>
                      {statusLabel(item.status, translate)}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
              {visibleInventory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-text-muted">
                    {translate("No ingredients match this filter.")}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-lg xl:grid-cols-[minmax(0,1fr)_320px]">
        <Surface>
          <div className="space-y-md p-md">
            <SectionTitle
              title={translate("Open purchase orders")}
              detail={`${dashboard.openPurchases.length} ${translate("shown")}`}
            />
            {dashboard.openPurchases.length ? (
              <div className="divide-y divide-rule">
                {dashboard.openPurchases.map((purchase) => (
                  <div
                    key={purchase.id}
                    className="flex flex-wrap items-center justify-between gap-sm py-sm first:pt-0"
                  >
                    <div>
                      <p className="font-mono text-mono-sm">
                        #{purchase.id}
                        {purchase.supplier
                          ? ` · ${purchase.supplier.name}`
                          : ""}
                      </p>
                      <p className="mt-xs text-body-sm text-text-muted">
                        {purchase.itemCount} {translate("items")} ·{" "}
                        {formatDate(purchase.date, locale)}
                      </p>
                    </div>
                    <div className="flex items-center gap-sm">
                      <StatusBadge
                        tone={
                          purchase.status === "DRAFT" ? "draft" : "low"
                        }
                      >
                        {translate(
                          purchase.status === "DRAFT"
                            ? "Draft"
                            : "Pending approval",
                        )}
                      </StatusBadge>
                      <span className="font-mono text-mono-sm">
                        {purchase.subtotal
                          ? formatCurrency(purchase.subtotal)
                          : "—"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-body-sm text-text-muted">
                {translate("No open purchase orders.")}
              </p>
            )}
          </div>
        </Surface>

        <Surface>
          <div className="space-y-md p-md">
            <SectionTitle title={translate("Recent transactions")} />
            {dashboard.recentTransactions.length ? (
              <div className="divide-y divide-rule">
                {dashboard.recentTransactions.map((transaction) => (
                  <div
                    key={transaction.id}
                    className="flex items-center justify-between gap-sm py-sm first:pt-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-mono-sm">
                        {transaction.code}
                      </p>
                      <p className="mt-xs text-body-sm text-text-muted">
                        {transaction.itemCount} {translate("items")} ·{" "}
                        {formatDate(transaction.date, locale, true)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-mono-sm">
                      {transaction.totalAmount
                        ? formatCurrency(transaction.totalAmount)
                        : "—"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-body-sm text-text-muted">
                {translate("No recent transactions.")}
              </p>
            )}
          </div>
        </Surface>
      </section>

      <section className="grid gap-xl border-b border-rule pb-xl lg:grid-cols-2">
        <div className="space-y-md">
          <SectionTitle
            title={translate("Ingredient usage")}
            detail={translate("Last 7 days")}
          />
          <Surface>
            <div className="space-y-sm p-md">
              {dashboard.usageByIngredient.length ? (
                dashboard.usageByIngredient.map((item) => {
                  const width =
                    maximumUsage > 0
                      ? (Number(item.quantity) / maximumUsage) * 100
                      : 0;
                  return (
                    <div
                      key={item.ingredientId}
                      className="grid grid-cols-[minmax(110px,1fr)_minmax(70px,1.4fr)_72px] items-center gap-sm text-body-sm"
                    >
                      <span className="truncate">{item.name}</span>
                      <span
                        className="block h-2 rounded-full bg-background"
                        aria-hidden="true"
                      >
                        <span
                          className="block h-2 rounded-full bg-olive"
                          style={{ width: `${width}%` }}
                        />
                      </span>
                      <span className="text-right font-mono text-mono-sm">
                        {formatQuantity(item.quantity, locale)} {item.unit}
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="text-body-sm text-text-muted">
                  {translate("No usage recorded in this period.")}
                </p>
              )}
            </div>
          </Surface>
        </div>

        <div className="space-y-md">
          <SectionTitle
            title={translate("Sales")}
            detail={
              salesPeriodStart && salesPeriodEnd
                ? `${formatDate(salesPeriodStart, locale)} – ${formatDate(salesPeriodEnd, locale)}`
                : translate("Last 7 days")
            }
          />
          <Surface>
            {maximumDailySales > 0 ? (
              <div
                className="flex h-[225px] items-end justify-around gap-sm px-md pb-md pt-xl"
                role="img"
                aria-label={translate("Daily sales for the last 7 days")}
              >
                {dashboard.salesByDay.map((day) => {
                  const revenue = day.revenue ? Number(day.revenue) : 0;
                  const height =
                    maximumDailySales > 0
                      ? (revenue / maximumDailySales) * 100
                      : 0;
                  return (
                    <div
                      key={day.date}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-xs"
                      title={`${formatDate(day.date, locale)} · ${
                        day.revenue ? formatCurrency(day.revenue) : "—"
                      } · ${day.transactions} ${translate("transactions")}`}
                    >
                      <span
                        className="block w-6 rounded-t bg-olive"
                        style={{ height: `${height}%` }}
                      />
                      <span className="font-mono text-mono-sm text-text-muted">
                        {formatDay(day.date, locale)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="p-md text-body-sm text-text-muted">
                {translate("No sales recorded in this period.")}
              </p>
            )}
          </Surface>
        </div>
      </section>

      <section className="space-y-md">
        <SectionTitle
          title={translate("Recent stock alerts")}
          detail={`${dashboard.recentStockAlerts.length} ${translate("active")}`}
        />
        {dashboard.recentStockAlerts.length ? (
          <div className="divide-y divide-rule">
            {dashboard.recentStockAlerts.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-md py-sm text-body-sm"
              >
                <div>
                  <span>{item.name}</span>{" "}
                  <StatusBadge tone={statusTone(item.status)}>
                    {statusLabel(item.status, translate)}
                  </StatusBadge>
                  <p className="mt-xs text-text-muted">
                    {formatQuantity(item.currentQuantity, locale)} {item.unit} ·{" "}
                    {translate("minimum")}{" "}
                    {formatQuantity(item.minimumStock, locale)} {item.unit}
                    {item.daysOfCover !== null
                      ? ` · ${item.daysOfCover} ${translate("Days of cover")}`
                      : ""}
                  </p>
                </div>
                {item.updatedAt ? (
                  <span className="shrink-0 font-mono text-mono-sm text-text-muted">
                    {formatDate(item.updatedAt, locale)}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <Surface>
            <p className="p-md text-body-sm text-text-muted">
              {translate("No active stock alerts.")}
            </p>
          </Surface>
        )}
      </section>
    </main>
  );
}
