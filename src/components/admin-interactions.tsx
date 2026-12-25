"use client";

import { type ChangeEvent, type MouseEvent, type ReactNode } from "react";

function normalizeLabel(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function getFilterTerms(label: string): string[] | null {
  const normalized = normalizeLabel(label);
  if (/^(all|semua)(\b|\s|\()/i.test(normalized)) return [];

  const filters: Record<string, string[]> = {
    Normal: ["NORMAL"],
    Low: ["LOW"],
    Rendah: ["LOW"],
    Critical: ["CRITICAL", "OUT OF STOCK"],
    Kritis: ["CRITICAL", "OUT OF STOCK"],
    Active: ["ACTIVE"],
    Aktif: ["ACTIVE"],
    Paused: ["PAUSED", "INACTIVE"],
    Dijeda: ["PAUSED", "INACTIVE"],
  };
  const key = Object.keys(filters).find((item) =>
    normalized.toLowerCase().startsWith(item.toLowerCase()),
  );
  return key ? filters[key] : null;
}

function filterRows(scope: ParentNode, terms: string[]) {
  const rows = scope.querySelectorAll<HTMLTableRowElement>("table tbody tr");
  for (const row of rows) {
    row.hidden =
      terms.length > 0 &&
      !terms.some((term) =>
        row.textContent?.toLocaleUpperCase().includes(term),
      );
  }
}

function exportTable(button: HTMLButtonElement) {
  const table = button.closest("main")?.querySelector("table");
  if (!table) return;

  const rows = Array.from(table.querySelectorAll("tr"))
    .filter((row) => !row.closest("tbody") || !row.hidden)
    .map((row) =>
      Array.from(row.querySelectorAll("th, td"))
        .map((cell) => `"${(cell.textContent ?? "").replace(/"/g, '""').trim()}"`)
        .join(","),
    );
  const blob = new Blob([rows.join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "mono-space-report.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

export function AdminInteractions({ children }: { children: ReactNode }) {
  function handleClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element) || target.closest("[data-admin-ui]")) return;

    const button = target.closest("button");
    if (!button || button.disabled) return;

    const label = normalizeLabel(button.innerText);
    if (label === "Export CSV" || label === "Ekspor CSV") {
      event.preventDefault();
      exportTable(button);
      return;
    }
    if (label === "Export PDF" || label === "Ekspor PDF") {
      event.preventDefault();
      window.print();
      return;
    }

    const terms = getFilterTerms(label);
    if (terms === null) return;
    event.preventDefault();
    filterRows(button.closest("main") ?? document, terms);
    for (const sibling of button.parentElement?.querySelectorAll("button") ?? []) {
      sibling.setAttribute("aria-pressed", sibling === button ? "true" : "false");
      sibling.classList.toggle("bg-beige", sibling === button);
      sibling.classList.toggle("bg-white", sibling !== button);
    }
  }

  function handleChange(event: ChangeEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) {
      return;
    }
    if (target.closest("form") || target.closest("[data-admin-ui]")) return;

    const scope = target.closest("main") ?? document;
    const rows = scope.querySelectorAll<HTMLTableRowElement>("table tbody tr");
    if (target instanceof HTMLInputElement) {
      const label = `${target.getAttribute("aria-label") ?? ""} ${target.placeholder}`;
      if (!/search|cari|filter/i.test(label)) return;
      const query = target.value.trim().toLocaleLowerCase();
      for (const row of rows) {
        row.hidden = Boolean(query) && !row.textContent?.toLocaleLowerCase().includes(query);
      }
      return;
    }

    const value = target.selectedOptions[0]?.textContent?.trim() ?? "";
    if (!value || /^(all|semua)\b/i.test(value)) {
      filterRows(scope, []);
      return;
    }
    const terms = value
      .replace(/\s*\([^)]*\)/g, "")
      .split(/\s+/)
      .filter((word) => word.length > 2);
    filterRows(scope, terms);
  }

  return (
    <div className="contents" onClickCapture={handleClick} onChangeCapture={handleChange}>
      {children}
    </div>
  );
}
