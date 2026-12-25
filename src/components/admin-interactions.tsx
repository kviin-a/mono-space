"use client";

import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  translateAdminText,
  useAdminLanguage,
} from "@/components/admin-language";
import { usePathname } from "next/navigation";

type DialogField = {
  name: string;
  label: string;
  type?: "text" | "email" | "number";
};

type ActionDialog = {
  title: string;
  storageKey: string;
  fields: DialogField[];
};

type LocalDemoRecord = {
  id: string;
  action: string;
  summary: string;
};

const addActions: Record<string, ActionDialog> = {
  "Add ingredient": {
    title: "Add ingredient",
    storageKey: "ingredients",
    fields: [
      { name: "name", label: "Ingredient name" },
      { name: "category", label: "Category" },
      { name: "quantity", label: "Quantity", type: "number" },
    ],
  },
  "Tambah bahan": {
    title: "Add ingredient",
    storageKey: "ingredients",
    fields: [
      { name: "name", label: "Ingredient name" },
      { name: "category", label: "Category" },
      { name: "quantity", label: "Quantity", type: "number" },
    ],
  },
  "Add supplier": {
    title: "Add supplier",
    storageKey: "suppliers",
    fields: [
      { name: "name", label: "Supplier name" },
      { name: "contact", label: "Contact person" },
      { name: "email", label: "Email", type: "email" },
    ],
  },
  "Tambah pemasok": {
    title: "Add supplier",
    storageKey: "suppliers",
    fields: [
      { name: "name", label: "Supplier name" },
      { name: "contact", label: "Contact person" },
      { name: "email", label: "Email", type: "email" },
    ],
  },
  "Edit ingredient": {
    title: "Edit ingredient",
    storageKey: "ingredient-edits",
    fields: [
      { name: "name", label: "Ingredient name" },
      { name: "category", label: "Category" },
      { name: "quantity", label: "Quantity", type: "number" },
    ],
  },
  "Ubah bahan": {
    title: "Edit ingredient",
    storageKey: "ingredient-edits",
    fields: [
      { name: "name", label: "Ingredient name" },
      { name: "category", label: "Category" },
      { name: "quantity", label: "Quantity", type: "number" },
    ],
  },
  "Add transaction": {
    title: "Add transaction",
    storageKey: "transactions",
    fields: [
      { name: "items", label: "Items sold" },
      { name: "total", label: "Total", type: "number" },
      { name: "payment", label: "Payment method" },
    ],
  },
  "New purchase order": {
    title: "New purchase order",
    storageKey: "purchase-orders",
    fields: [
      { name: "supplier", label: "Supplier" },
      { name: "item", label: "Ingredient" },
      { name: "quantity", label: "Quantity", type: "number" },
    ],
  },
  "Buat pesanan pembelian": {
    title: "New purchase order",
    storageKey: "purchase-orders",
    fields: [
      { name: "supplier", label: "Supplier" },
      { name: "item", label: "Ingredient" },
      { name: "quantity", label: "Quantity", type: "number" },
    ],
  },
  "Create purchase order": {
    title: "New purchase order",
    storageKey: "purchase-orders",
    fields: [
      { name: "supplier", label: "Supplier" },
      { name: "item", label: "Ingredient" },
      { name: "quantity", label: "Quantity", type: "number" },
    ],
  },
  "Edit supplier": {
    title: "Edit supplier",
    storageKey: "supplier-edits",
    fields: [
      { name: "name", label: "Supplier name" },
      { name: "contact", label: "Contact person" },
      { name: "email", label: "Email", type: "email" },
    ],
  },
  "Ubah pemasok": {
    title: "Edit supplier",
    storageKey: "supplier-edits",
    fields: [
      { name: "name", label: "Supplier name" },
      { name: "contact", label: "Contact person" },
      { name: "email", label: "Email", type: "email" },
    ],
  },
  "Create purchase draft": {
    title: "Create purchase draft",
    storageKey: "purchase-drafts",
    fields: [
      { name: "supplier", label: "Supplier" },
      { name: "item", label: "Ingredient" },
      { name: "quantity", label: "Quantity", type: "number" },
    ],
  },
  "Buat draf pembelian": {
    title: "Create purchase draft",
    storageKey: "purchase-drafts",
    fields: [
      { name: "supplier", label: "Supplier" },
      { name: "item", label: "Ingredient" },
      { name: "quantity", label: "Quantity", type: "number" },
    ],
  },
};

function normalizeLabel(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function filterTerms(label: string): string[] | null {
  const normalized = normalizeLabel(label);
  if (/^(all|semua)(\b|\s|\()/i.test(normalized)) return [];

  const terms: Record<string, string[]> = {
    Normal: ["Normal"],
    Low: ["Low", "Rendah"],
    Rendah: ["Low", "Rendah"],
    Critical: ["Critical", "Kritis"],
    Kritis: ["Critical", "Kritis"],
    Active: ["Active", "Aktif"],
    Aktif: ["Active", "Aktif"],
    Paused: ["Paused", "Dijeda"],
    Dijeda: ["Paused", "Dijeda"],
    Draft: ["Draft", "Draf"],
    Draf: ["Draft", "Draf"],
    Approved: ["Approved", "Disetujui"],
    Disetujui: ["Approved", "Disetujui"],
    Received: ["Received", "Diterima"],
    Diterima: ["Received", "Diterima"],
    Owner: ["Owner", "Pemilik"],
    Pemilik: ["Owner", "Pemilik"],
    Customer: ["Customer", "Pelanggan"],
    Pelanggan: ["Customer", "Pelanggan"],
    "Needs reorder": ["Low", "Critical", "Rendah", "Kritis"],
    "Perlu dipesan ulang": ["Low", "Critical", "Rendah", "Kritis"],
  };

  const matchingLabel = Object.keys(terms).find((term) =>
    normalized.startsWith(term),
  );
  return matchingLabel ? terms[matchingLabel] : null;
}

function filterRows(scope: ParentNode, terms: string[]) {
  const rows = scope.querySelectorAll<HTMLTableRowElement>("table tbody tr");
  for (const row of rows) {
    row.hidden =
      terms.length > 0 &&
      !terms.some((term) =>
        row.textContent?.toLocaleLowerCase().includes(term.toLocaleLowerCase()),
      );
  }
}

function collectFields(root: ParentNode) {
  return Array.from(root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    "input:not([type=hidden]), select, textarea",
  )).map((field, index) => ({
    key: field.name || field.id || `field-${index + 1}`,
    value:
      field instanceof HTMLInputElement && field.type === "checkbox"
        ? field.checked
        : field.value,
  }));
}

export function AdminInteractions({ children }: { children: ReactNode }) {
  const { locale } = useAdminLanguage();
  const pathname = usePathname();
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState<ActionDialog | null>(null);
  const [localRecords, setLocalRecords] = useState<LocalDemoRecord[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        "mono-space-admin-demo:recent",
      );
      if (!saved) return;
      const records: unknown = JSON.parse(saved);
      if (!Array.isArray(records)) return;
      const validRecords = records.filter(
        (record): record is LocalDemoRecord =>
          typeof record === "object" &&
          record !== null &&
          "id" in record &&
          typeof record.id === "string" &&
          "action" in record &&
          typeof record.action === "string" &&
          "summary" in record &&
          typeof record.summary === "string",
      );
      // Restore only after hydration so the initial server and client markup match.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocalRecords(validRecords);
    } catch (error) {
      console.error("Could not restore local admin demo records:", error);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        `mono-space-admin-demo:${pathname}:form`,
      );
      if (!saved) return;
      const fields: unknown = JSON.parse(saved);
      if (!Array.isArray(fields)) return;

      const form = document.querySelector("main form");
      if (!form) return;
      const controls = form.querySelectorAll<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >("input:not([type=hidden]), select, textarea");
      controls.forEach((control, index) => {
        const key = control.name || control.id || `field-${index + 1}`;
        const savedField = fields.find(
          (field): field is { key: string; value: string | boolean } =>
            typeof field === "object" &&
            field !== null &&
            "key" in field &&
            "value" in field &&
            field.key === key &&
            (typeof field.value === "string" || typeof field.value === "boolean"),
        );
        if (!savedField) return;
        if (control instanceof HTMLInputElement && control.type === "checkbox") {
          control.checked = savedField.value === true;
        } else if (typeof savedField.value === "string") {
          control.value = savedField.value;
        }
      });
    } catch (error) {
      console.error("Could not restore admin demo form:", error);
    }
  }, [pathname]);

  function saveLocally(key: string, value: unknown) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("Could not save admin demo data:", error);
      setNotice(translateAdminText("Could not save changes locally.", locale));
      return false;
    }
  }

  function handleSubmit(event: FormEvent<HTMLDivElement>) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;

    event.preventDefault();
    const fields = collectFields(form);
    const values = Object.fromEntries(fields.map(({ key, value }) => [key, value]));

    if (form.dataset.adminDialogForm) {
      const recordsKey = `mono-space-admin-demo:${form.dataset.adminDialogForm}`;
      let records: unknown[] = [];
      try {
        const saved = window.localStorage.getItem(recordsKey);
        records = saved ? (JSON.parse(saved) as unknown[]) : [];
      } catch (error) {
        console.error("Could not read admin demo records:", error);
        setNotice(translateAdminText("Could not save changes locally.", locale));
        return;
      }
      if (!saveLocally(recordsKey, [...records, values])) return;
      const newRecord: LocalDemoRecord = {
        id: `${Date.now()}`,
        action: form.dataset.adminDialogTitle ?? "Demo action",
        summary: Object.entries(values)
          .map(([key, value]) => `${key}: ${String(value)}`)
          .join(" · "),
      };
      const updatedRecords = [newRecord, ...localRecords].slice(0, 5);
      if (
        !saveLocally(
          "mono-space-admin-demo:recent",
          updatedRecords,
        )
      ) {
        return;
      }
      setLocalRecords(updatedRecords);
      setDialog(null);
    } else {
      const question = form.querySelector<HTMLInputElement | HTMLTextAreaElement>(
        "textarea, input[placeholder*='question'], input[placeholder*='Tanyakan']",
      );
      if (window.location.pathname.startsWith("/assistant") && question) {
        if (
          !saveLocally(
            `mono-space-admin-demo:${window.location.pathname}:question`,
            question.value,
          )
        ) {
          return;
        }
        setNotice(
          translateAdminText(
            "The assistant is a frontend preview; your question was saved locally.",
            locale,
          ),
        );
        return;
      }
      if (!saveLocally(
        `mono-space-admin-demo:${window.location.pathname}:form`,
        fields,
      )) return;
    }
    setNotice(
      translateAdminText(
        "Saved in this browser only. Backend persistence is not connected.",
        locale,
      ),
    );
  }

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element) || target.closest("[data-admin-ui]")) return;

    const link = target.closest("a");
    if (link) {
      const linkLabel = normalizeLabel(link.innerText);
      if (
        linkLabel === "Mark received" ||
        linkLabel === "Tandai diterima"
      ) {
        event.preventDefault();
        const row = link.closest("tr");
        if (
          !saveLocally(
            `mono-space-admin-demo:${window.location.pathname}:received`,
            row?.textContent ?? linkLabel,
          )
        ) {
          return;
        }
        const status = row?.querySelector("td:nth-last-child(2) span");
        if (status) status.textContent = translateAdminText("Received", locale);
        link.textContent = translateAdminText("Received", locale);
        link.setAttribute("aria-disabled", "true");
        setNotice(translateAdminText("Marked received in this preview.", locale));
        return;
      }
      if (linkLabel === "Reject" || linkLabel === "Tolak") {
        if (
          !saveLocally(
          `mono-space-admin-demo:${window.location.pathname}:decision`,
          "Rejected",
          )
        ) {
          event.preventDefault();
        }
      }
    }

    const button = target.closest("button");
    if (!button || button.disabled) return;
    const label = normalizeLabel(button.innerText);
    if (!label) return;

    const actionDialog = addActions[label];
    if (actionDialog) {
      event.preventDefault();
      setDialog(actionDialog);
      return;
    }

    if (button.closest("nav")) {
      event.preventDefault();
      for (const sibling of button.parentElement?.querySelectorAll("button") ?? []) {
        sibling.setAttribute("aria-pressed", sibling === button ? "true" : "false");
        sibling.classList.toggle("bg-beige", sibling === button);
        sibling.classList.toggle("bg-white", sibling !== button);
      }
      setNotice(
        `${label}: ${translateAdminText(
          "This preview uses sample data for the selected view.",
          locale,
        )}`,
      );
      return;
    }

    if (label === "Export CSV" || label === "Ekspor CSV") {
      event.preventDefault();
      const table = button.closest("main")?.querySelector("table");
      if (!table) {
        setNotice(translateAdminText("No table is available to export.", locale));
        return;
      }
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
      setNotice(translateAdminText("CSV exported.", locale));
      return;
    }

    if (label === "Export PDF" || label === "Ekspor PDF") {
      event.preventDefault();
      window.print();
      return;
    }

    if (label === "Remove" || label === "Hapus") {
      event.preventDefault();
      button.closest("tr")?.remove();
      setNotice(translateAdminText("Item removed from this preview.", locale));
      return;
    }

    if (label === "Mark as resolved" || label === "Tandai selesai") {
      event.preventDefault();
      button.textContent = translateAdminText("Resolved", locale);
      button.disabled = true;
      setNotice(translateAdminText("Alert marked resolved in this preview.", locale));
      return;
    }

    if (["Approve", "Setujui", "Reject", "Tolak"].includes(label)) {
      event.preventDefault();
      const approved = label === "Approve" || label === "Setujui";
      const result = approved ? "Approved" : "Rejected";
      if (
        !saveLocally(
          `mono-space-admin-demo:${window.location.pathname}:decision`,
          result,
        )
      ) {
        return;
      }
      button.disabled = true;
      button.textContent = translateAdminText(result, locale);
      setNotice(
        translateAdminText(
          approved
            ? "Purchase approved in this preview."
            : "Purchase rejected in this preview.",
          locale,
        ),
      );
      return;
    }

    if (label === "Save draft" || label === "Simpan draf") {
      event.preventDefault();
      const page = button.closest("main") ?? document;
      if (!saveLocally(
        `mono-space-admin-demo:${window.location.pathname}:draft`,
        collectFields(page),
      )) return;
      setNotice(
        translateAdminText(
          "Saved in this browser only. Backend persistence is not connected.",
          locale,
        ),
      );
      return;
    }

    if (
      ["Save changes", "Simpan perubahan", "Save adjustment", "Simpan penyesuaian"].includes(
        label,
      )
    ) {
      if (button.closest("form")?.dataset.adminDialogForm) return;
      event.preventDefault();
      const form = button.closest("form") ?? button.closest("main") ?? document;
      if (
        !saveLocally(
          `mono-space-admin-demo:${window.location.pathname}:form`,
          collectFields(form),
        )
      ) {
        return;
      }
      setNotice(
        translateAdminText(
          "Saved in this browser only. Backend persistence is not connected.",
          locale,
        ),
      );
      return;
    }

    if (
      [
        "Which items will run out before Sunday?",
        "How much Fresh Milk did we use this week?",
        "What is our current inventory value?",
        "Bahan apa yang akan habis sebelum hari Minggu?",
        "Berapa banyak susu segar yang dipakai minggu ini?",
        "Berapa nilai inventaris saat ini?",
      ].includes(label)
    ) {
      event.preventDefault();
      const input = button
        .closest("main")
        ?.querySelector<HTMLInputElement | HTMLTextAreaElement>(
          "textarea, input[placeholder*='question'], input[placeholder*='Tanyakan']",
        );
      if (input) {
        input.value = label;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return;
    }

    if (label.startsWith("+")) {
      const input = button.parentElement?.querySelector<HTMLInputElement>("input");
      const quantity = Number.parseFloat(label.slice(1));
      if (input && Number.isFinite(quantity)) {
        input.value = String(quantity);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        setNotice(translateAdminText("Quantity preset applied.", locale));
      }
      return;
    }

    const terms = filterTerms(label);
    if (terms) {
      event.preventDefault();
      const scope = button.closest("main") ?? document;
      filterRows(scope, terms);
      const group = button.parentElement;
      for (const sibling of group?.querySelectorAll("button") ?? []) {
        sibling.setAttribute("aria-pressed", sibling === button ? "true" : "false");
        sibling.classList.toggle("bg-beige", sibling === button);
        sibling.classList.toggle("bg-white", sibling !== button);
      }
      setNotice(
        terms.length
          ? translateAdminText("Table filter applied.", locale)
          : translateAdminText("Table filters cleared.", locale),
      );
      return;
    }

    if (label === "Previous" || label === "Sebelumnya" || label === "Next" || label === "Berikutnya" || /^\d+$/.test(label)) {
      event.preventDefault();
      const group = button.parentElement;
      for (const sibling of group?.querySelectorAll("button") ?? []) {
        sibling.setAttribute("aria-current", sibling === button ? "page" : "false");
        sibling.classList.toggle("bg-beige", sibling === button);
        sibling.classList.toggle("bg-white", sibling !== button);
      }
      setNotice(
        translateAdminText(
          "Page selection changed. This preview contains sample rows only.",
          locale,
        ),
      );
      return;
    }

    if (button.type !== "submit") {
      setNotice(
        `${label}: ${translateAdminText("This preview does not connect to the backend.", locale)}`,
      );
    }
  }

  function handleChange(event: ChangeEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) {
      return;
    }
    if (target.closest("form") || target.closest("[data-admin-ui]")) return;

    if (target instanceof HTMLInputElement) {
      const label = `${target.getAttribute("aria-label") ?? ""} ${target.placeholder}`;
      if (!/search|cari|filter/i.test(label)) return;
      const query = target.value.trim().toLocaleLowerCase(locale);
      const rows = (target.closest("main") ?? document).querySelectorAll<
        HTMLTableRowElement
      >("table tbody tr");
      for (const row of rows) {
        row.hidden =
          Boolean(query) &&
          !row.textContent?.toLocaleLowerCase(locale).includes(query);
      }
      return;
    }

    const value = target.value.trim();
    if (!value || /^(all|semua)\b/i.test(value)) {
      filterRows(target.closest("main") ?? document, []);
      return;
    }

    const scope = target.closest("main") ?? document;
    const rows = scope.querySelectorAll<HTMLTableRowElement>("table tbody tr");
    const terms = value
      .replace(/\s*\([^)]*\)/g, "")
      .split(/\s+/)
      .filter((word) => word.length > 2);
    for (const row of rows) {
      row.hidden =
        terms.length > 0 &&
        !terms.some((term) =>
          row.textContent?.toLocaleLowerCase().includes(term.toLocaleLowerCase()),
        );
    }
  }

  return (
    <div className="contents" onClickCapture={handleClick} onSubmitCapture={handleSubmit} onChangeCapture={handleChange}>
      <div key={pathname} className="admin-page-enter">
        {children}
      </div>
      {localRecords.length > 0 ? (
        <section className="mx-md mb-md rounded-card border border-rule bg-white p-md">
          <h2 className="font-title text-section-title">
            {translateAdminText("Local demo entries", locale)}
          </h2>
          <ul className="mt-sm space-y-xs">
            {localRecords.map((record) => (
              <li
                key={record.id}
                className="flex flex-wrap gap-xs text-body-sm"
              >
                <strong>{translateAdminText(record.action, locale)}</strong>
                <span className="text-text-muted">{record.summary}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {dialog ? (
        <div
          className="admin-modal-enter fixed inset-0 z-50 grid place-items-center bg-black/40 p-md"
          data-admin-ui
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-action-title"
            data-admin-dialog-form={dialog.storageKey}
            data-admin-dialog-title={dialog.title}
            className="w-full max-w-lg space-y-lg rounded-card bg-white p-xl shadow-xl"
          >
            <div className="flex items-start justify-between gap-md">
              <div>
                <h2 id="admin-action-title" className="font-title text-section-title">
                  {translateAdminText(dialog.title, locale)}
                </h2>
                <p className="mt-xs text-body-sm text-text-muted">
                  {translateAdminText(
                    "Saved in this browser only. Backend persistence is not connected.",
                    locale,
                  )}
                </p>
              </div>
              <button
                type="button"
                data-admin-ui
                aria-label={translateAdminText("Close", locale)}
                onClick={() => setDialog(null)}
                className="rounded-control border border-rule px-sm py-xs"
              >
                ×
              </button>
            </div>
            <div className="space-y-md">
              {dialog.fields.map((field) => (
                <label key={field.name} className="block text-body-sm">
                  {translateAdminText(field.label, locale)}
                  <input
                    required
                    name={field.name}
                    type={field.type ?? "text"}
                    className="field-control mt-xs"
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                data-admin-ui
                onClick={() => setDialog(null)}
                className="rounded-control border border-rule px-md py-sm text-label-md"
              >
                {translateAdminText("Cancel", locale)}
              </button>
              <button
                type="submit"
                className="rounded-control bg-olive-strong px-md py-sm text-label-md text-white"
              >
                {translateAdminText("Save changes", locale)}
              </button>
            </div>
          </form>
        </div>
      ) : null}
      {notice ? (
        <div
          role="status"
          className="admin-toast-enter fixed bottom-md right-md z-[60] flex max-w-[min(32rem,calc(100vw-2rem))] items-center gap-md rounded-control bg-text px-md py-sm text-body-sm text-white shadow-lg"
          data-admin-ui
        >
          <span>{notice}</span>
          <button
            type="button"
            data-admin-ui
            aria-label={translateAdminText("Close", locale)}
            onClick={() => setNotice("")}
            className="rounded-control px-xs text-white/80 hover:text-white"
          >
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
}
