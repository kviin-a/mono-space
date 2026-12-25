"use client";

import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type AdminLocale = "en" | "id";

const translations: Record<AdminLocale, Record<string, string>> = {
  en: {},
  id: {
    Overview: "Ringkasan",
    Inventory: "Inventaris",
    Ingredients: "Bahan",
    Purchases: "Pembelian",
    Transactions: "Transaksi",
    Suppliers: "Pemasok",
    "Stock Alerts": "Peringatan Stok",
    Reports: "Laporan",
    "AI Assistant": "Asisten AI",
    Settings: "Pengaturan",
    "Search ingredients...": "Cari bahan...",
    "Search runs or tools...": "Cari proses atau alat...",
    "Search requests or tools...": "Cari permintaan atau alat...",
    "Search ledger...": "Cari buku stok...",
    "Search draft items...": "Cari item draf...",
    "Search PO or supplier...": "Cari PO atau pemasok...",
    "Search suppliers...": "Cari pemasok...",
    "Search supplier or contact...": "Cari pemasok atau kontak...",
    "Search transactions...": "Cari transaksi...",
    "Search activity...": "Cari aktivitas...",
    "Search purchase orders...": "Cari pesanan pembelian...",
    "Search activity": "Cari aktivitas",
    "Search purchase orders": "Cari pesanan pembelian",
    "Search ingredients": "Cari bahan",
    "Search transactions": "Cari transaksi",
    "⌕  Search menu...": "⌕  Cari menu...",
    "⌕  Search ingredients...": "⌕  Cari bahan...",
    "⌕  Search transactions...": "⌕  Cari transaksi...",
    "⌕  Search suppliers...": "⌕  Cari pemasok...",
    "⌕  Search purchase orders...": "⌕  Cari pesanan pembelian...",
    "⌕  Search activity...": "⌕  Cari aktivitas...",
    "Search ID or item...": "Cari ID atau item...",
    "Search settings...": "Cari pengaturan...",
    "Search alerts...": "Cari peringatan...",
    "Search menu...": "Cari menu...",
    "Search menu": "Cari menu",
    "Search menu items...": "Cari item menu...",
    Notifications: "Notifikasi",
    "Good morning, Raka. Two ingredients are below two days of cover before service today.":
      "Selamat pagi, Raka. Dua bahan memiliki persediaan kurang dari dua hari sebelum operasional hari ini.",
    "Proactive agent notice:": "Pemberitahuan agen proaktif:",
    "Fresh Milk will run out in": "Susu segar akan habis dalam",
    "A restock draft": "Draf pengisian stok",
    "was prepared automatically and is waiting for your approval.":
      "dibuat otomatis dan menunggu persetujuan Anda.",
    "View trace": "Lihat jejak",
    "Review draft": "Tinjau draf",
    "Running out first": "Segera habis",
    "Sorted by days of cover": "Diurutkan berdasarkan hari persediaan",
    "All (8)": "Semua (8)",
    "Needs reorder (4)": "Perlu dipesan ulang (4)",
    "Normal (4)": "Normal (4)",
    Ingredient: "Bahan",
    Stock: "Stok",
    Min: "Minimum",
    "Daily use": "Pemakaian harian",
    "Days of cover": "Hari persediaan",
    Status: "Status",
    Action: "Aksi",
    Reorder: "Pesan ulang",
    "Purchase draft": "Draf pembelian",
    Total: "Total",
    "8 ingredients": "8 bahan",
    "Inventory value": "Nilai inventaris",
    "4 items below minimum": "4 bahan di bawah batas minimum",
    Critical: "Kritis",
    Low: "Rendah",
    "86 transactions today": "86 transaksi hari ini",
    "avg": "rata-rata",
    "What did we use this week?": "Pemakaian bahan minggu ini",
    "How were sales this week?": "Penjualan minggu ini",
    "This week   ○ Last week": "Minggu ini   ○ Minggu lalu",
    "Recent transactions": "Transaksi terbaru",
    "Recent stock alerts": "Peringatan stok terbaru",
    "Dairy cover note": "Catatan persediaan produk susu",
    "Weekly sales pace": "Ringkasan penjualan mingguan",
    "8 ingredients tracked": "8 bahan dipantau",
    "Last stock count: 24 Dec 2026": "Hitung stok terakhir: 24 Des 2026",
    "All 8": "Semua 8",
    "Normal 4": "Normal 4",
    "Low 2": "Rendah 2",
    "Critical 2": "Kritis 2",
    "Filter ingredient...": "Filter bahan...",
    Category: "Kategori",
    "All categories": "Semua kategori",
    Dairy: "Produk susu",
    Powders: "Bubuk",
    "Add stock": "Tambah stok",
    Quantity: "Jumlah",
    Unit: "Satuan",
    Minimum: "Batas minimum",
    "Last updated": "Terakhir diperbarui",
    Actions: "Tindakan",
    Adjust: "Sesuaikan",
    Detail: "Rincian",
    Previous: "Sebelumnya",
    Next: "Berikutnya",
    "Showing 1-8 of 8 ingredients": "Menampilkan 1–8 dari 8 bahan",
    "Add ingredient": "Tambah bahan",
    Edit: "Ubah",
    Delete: "Hapus",
    "Back to Ingredients": "Kembali ke Bahan",
    "Edit ingredient": "Ubah bahan",
    "Adjust stock": "Sesuaikan stok",
    "All 5": "Semua 5",
    "Draft 1": "Draf 1",
    "Approved 1": "Disetujui 1",
    "Received 3": "Diterima 3",
    "Save draft": "Simpan draf",
    "Approve purchase": "Setujui pembelian",
    Remove: "Hapus",
    "Approve": "Setujui",
    Reject: "Tolak",
    "Save changes": "Simpan perubahan",
    "Mark received": "Tandai diterima",
    "All dates (23-24 Dec)": "Semua tanggal (23–24 Des)",
    "Today (24 Dec 2026)": "Hari ini (24 Des 2026)",
    "Yesterday (23 Dec 2026)": "Kemarin (23 Des 2026)",
    "All payment methods": "Semua metode pembayaran",
    "All suppliers": "Semua pemasok",
    Decision: "Keputusan",
    "Debit Card": "Kartu debit",
    "Items sold": "Item terjual",
    "Payment method": "Metode pembayaran",
    "Showing 1-8 of 86 transactions today": "Menampilkan 1–8 dari 86 transaksi hari ini",
    "Export CSV": "Ekspor CSV",
    "Export PDF": "Ekspor PDF",
    "Date range": "Rentang tanggal",
    "1 Dec - 24 Dec 2026": "1–24 Des 2026",
    "Last 7 days (18-24 Dec)": "7 hari terakhir (18–24 Des)",
    "Inventory valuation": "Valuasi inventaris",
    Consumption: "Pemakaian",
    Sales: "Penjualan",
    "Stock movement": "Pergerakan stok",
    "Monthly trends": "Tren bulanan",
    "All 6": "Semua 6",
    "Active 5": "Aktif 5",
    "Paused 1": "Dijeda 1",
    "Add supplier": "Tambah pemasok",
    "New purchase order": "Buat pesanan pembelian",
    "Back to Suppliers": "Kembali ke Pemasok",
    "Total purchases": "Total pembelian",
    "Mark as resolved": "Tandai selesai",
    "Resolved": "Selesai",
    "Create purchase order": "Buat pesanan pembelian",
    "Ask Assistant": "Tanya Asisten",
    "Activity Log": "Log Aktivitas",
    "Run View": "Lihat Proses",
    "Owner (4)": "Pemilik (4)",
    "Customer (3)": "Pelanggan (3)",
    "All decisions": "Semua keputusan",
    "Ask a question about stock, usage, or reorders...":
      "Tanyakan stok, pemakaian, atau pemesanan ulang...",
    Ask: "Tanya",
    "Which items will run out before Sunday?":
      "Bahan apa yang akan habis sebelum hari Minggu?",
    "How much Fresh Milk did we use this week?":
      "Berapa banyak susu segar yang dipakai minggu ini?",
    "What is our current inventory value?":
      "Berapa nilai inventaris saat ini?",
    "Cafe profile": "Profil kafe",
    "Owner account": "Akun pemilik",
    "Minimum stock": "Stok minimum",
    Application: "Aplikasi",
    Sections: "Bagian",
    "Business identity and currency used across purchase orders and reports.":
      "Identitas bisnis dan mata uang untuk pesanan pembelian serta laporan.",
    "Cafe name": "Nama kafe",
    Currency: "Mata uang",
    "Delivery address": "Alamat pengiriman",
    "Primary account holder authorized to approve purchase drafts.":
      "Pemilik akun utama yang berwenang menyetujui draf pembelian.",
    "Full name": "Nama lengkap",
    Email: "Email",
    "Minimum stock preferences": "Preferensi stok minimum",
    "Thresholds that drive Critical/Low badges and suggested reorder quantities.":
      "Batas yang menentukan label Kritis/Rendah dan jumlah pemesanan ulang.",
    "Critical cover threshold (days)": "Batas stok kritis (hari)",
    "Target reorder cover (days)": "Target persediaan setelah pesan ulang (hari)",
    "Prepare suggested purchase drafts automatically (requires owner approval)":
      "Siapkan draf pembelian otomatis (memerlukan persetujuan pemilik)",
    "Control when alerts are sent for low stock and daily ledger summaries.":
      "Atur waktu pengiriman peringatan stok rendah dan ringkasan harian.",
    "Immediate email when an ingredient drops below 2.0 days of cover":
      "Email langsung saat persediaan bahan kurang dari 2 hari",
    "Daily opening ledger digest at 07:00 WIB":
      "Ringkasan stok harian pukul 07.00 WIB",
    "Weekly supplier spend summary on Monday":
      "Ringkasan belanja pemasok setiap Senin",
    "POS synchronization and display formatting.":
      "Sinkronisasi POS dan format tampilan.",
    Timezone: "Zona waktu",
    "POS sync status": "Status sinkronisasi POS",
    "Connected (last sync 07:50)": "Terhubung (sinkronisasi terakhir 07.50)",
    Language: "Bahasa",
    "Cafe Owner": "Pemilik Kafe",
    Menu: "Menu",
    "Add menu item": "Tambah menu",
    "Menu and images are saved in this browser only, and are not synced to the database or other customer browsers.":
      "Menu dan gambar hanya disimpan di browser ini dan tidak disinkronkan ke database atau browser customer lain.",
    "Menu name": "Nama menu",
    "Example: Iced Vanilla Latte": "Contoh: Es Vanilla Latte",
    "Price (Rp)": "Harga (Rp)",
    Description: "Deskripsi",
    "Short menu description": "Deskripsi singkat menu",
    "Menu image": "Gambar menu",
    "image optimized for local browser storage":
      "gambar dioptimalkan untuk penyimpanan lokal browser",
    "JPG, PNG, or WebP · max 8 MB before compression":
      "JPG, PNG, atau WebP · maks. 8 MB sebelum kompresi",
    "Menu preview": "Pratinjau menu",
    "Show this item as featured on the customer home page":
      "Tampilkan menu ini sebagai unggulan di beranda customer",
    "Preparing image...": "Menyiapkan gambar...",
    "Save menu": "Simpan menu",
    "Customer menu catalog": "Katalog menu customer",
    "items ·": "item ·",
    "added locally": "ditambahkan secara lokal",
    "All items": "Semua menu",
    Available: "Tersedia",
    Unavailable: "Tidak tersedia",
    "This browser only": "Hanya di browser ini",
    "Existing menu": "Menu bawaan",
    "Mark unavailable": "Tandai tidak tersedia",
    "Make available": "Jadikan tersedia",
    "No menu items match these filters.":
      "Tidak ada menu yang cocok dengan filter ini.",
    "The local menu catalog could not be read. Clear the corrupted browser data before adding items.":
      "Katalog menu lokal tidak dapat dibaca. Hapus data browser yang rusak sebelum menambahkan menu.",
    "Image could not be read.": "Gambar tidak dapat dibaca.",
    "Image format could not be processed.":
      "Format gambar tidak dapat diproses.",
    "Choose a JPG, PNG, or WebP image.":
      "Pilih gambar JPG, PNG, atau WebP.",
    "Image size must be 8 MB or less.":
      "Ukuran gambar maksimal 8 MB.",
    "This browser cannot process the image.":
      "Browser ini tidak dapat memproses gambar.",
    "Image could not be compressed.": "Gambar tidak dapat dikompres.",
    "Image is still too large after compression.":
      "Gambar masih terlalu besar setelah dikompres.",
    "The image could not be processed.":
      "Gambar tidak dapat diproses.",
    "Menu name must contain a letter or number.":
      "Nama menu harus berisi huruf atau angka.",
    "That menu name already exists. Choose a different name.":
      "Nama menu sudah digunakan. Pilih nama yang berbeda.",
    "Price must be greater than 0.": "Harga harus lebih besar dari 0.",
    "Add a menu image first.": "Tambahkan gambar menu terlebih dahulu.",
    "Menu saved in this browser. It will appear on the customer pages in this browser.":
      "Menu tersimpan di browser ini dan akan tampil pada halaman customer di browser yang sama.",
    "Menu could not be saved. Browser storage may be full.":
      "Menu tidak dapat disimpan. Penyimpanan browser mungkin penuh.",
    "Menu is available again.": "Menu tersedia kembali.",
    "Menu marked unavailable. Existing cart items are preserved.":
      "Menu ditandai tidak tersedia. Item di keranjang yang ada tetap dipertahankan.",
    "Menu availability could not be updated.":
      "Status ketersediaan menu tidak dapat diperbarui.",
    Coffee: "Kopi",
    "Non-coffee": "Non-kopi",
    Tea: "Teh",
    Pastry: "Pastri",
    "Light meals": "Makanan ringan",
    "Purchase Draft Approval": "Persetujuan Draf Pembelian",
    "AI Activity Log": "Log Aktivitas AI",
    "AI Assistant Run View": "Detail Proses Asisten AI",
    "Dairy Segar Bandung": "Dairy Segar Bandung",
    "Fresh Milk": "Susu Segar",
    "Cafe & Roastery": "Kafe & Roastery",
    "Good morning": "Selamat pagi",
    "1.3 days": "1,3 hari",
    "1.7 days": "1,7 hari",
    "All (7)": "Semua (7)",
    "Filter ingredient": "Filter bahan",
    "Back to Inventory": "Kembali ke Inventaris",
    "Close": "Tutup",
    "Reference note": "Catatan referensi",
    Reason: "Alasan",
    "Delivery received (Dairy Segar Bandung)":
      "Barang diterima (Dairy Segar Bandung)",
    "Stock count correction": "Koreksi hitung stok",
    "Spoilage or waste": "Rusak atau terbuang",
    "Cafe": "Kafe",
    "Purchase draft approval": "Persetujuan draf pembelian",
    "Prepared by": "Disiapkan oleh",
    "Owner AI Agent": "Agen AI pemilik",
    "Line total": "Total baris",
    "Unit price": "Harga satuan",
    "Subtotal": "Subtotal",
    Supplier: "Pemasok",
    "Show all": "Tampilkan semua",
    "No results": "Tidak ada hasil",
    results: "hasil",
    "Ingredient name": "Nama bahan",
    "Supplier name": "Nama pemasok",
    "Contact person": "Nama kontak",
    "Add transaction": "Tambah transaksi",
    "Edit supplier": "Ubah pemasok",
    "Create purchase draft": "Buat draf pembelian",
    "Purchase approved in this preview.":
      "Pembelian disetujui pada pratinjau ini.",
    "Purchase rejected in this preview.":
      "Pembelian ditolak pada pratinjau ini.",
    "Marked received in this preview.":
      "Pembelian ditandai diterima pada pratinjau ini.",
    "This preview uses sample data for the selected view.":
      "Pratinjau ini menggunakan data contoh untuk tampilan yang dipilih.",
    "The assistant is a frontend preview; your question was saved locally.":
      "Asisten ini hanya pratinjau frontend; pertanyaan Anda disimpan secara lokal.",
    "Local demo entries": "Entri demo lokal",
    "Saved in this browser only. Backend persistence is not connected.":
      "Tersimpan hanya di browser ini. Penyimpanan backend belum terhubung.",
    "Could not save changes locally.":
      "Perubahan tidak dapat disimpan secara lokal.",
    "No table is available to export.":
      "Tidak ada tabel yang dapat diekspor.",
    "CSV exported.": "CSV berhasil diekspor.",
    "Item removed from this preview.":
      "Item dihapus dari pratinjau ini.",
    "Alert marked resolved in this preview.":
      "Peringatan ditandai selesai di pratinjau ini.",
    "Quantity preset applied.": "Jumlah stok diperbarui.",
    "Table filter applied.": "Filter tabel diterapkan.",
    "Table filters cleared.": "Filter tabel dihapus.",
    "Page selection changed. This preview contains sample rows only.":
      "Halaman dipilih. Pratinjau ini hanya berisi data contoh.",
    "This preview does not connect to the backend.":
      "Pratinjau ini belum terhubung ke backend.",
    Cancel: "Batal",
  },
};

type AdminLanguageContextValue = {
  locale: AdminLocale;
  setLocale: (locale: AdminLocale) => void;
};

const AdminLanguageContext = createContext<AdminLanguageContextValue | null>(
  null,
);

export function translateAdminText(text: string, locale: AdminLocale) {
  return translations[locale][text] ?? text;
}

function translateTextNode(text: string, locale: AdminLocale) {
  const leading = text.match(/^\s*/)?.[0] ?? "";
  const trailing = text.match(/\s*$/)?.[0] ?? "";
  const content = text.trim();

  if (!content) return text;
  return `${leading}${translateAdminText(content, locale)}${trailing}`;
}

function translateNode(node: ReactNode, locale: AdminLocale): ReactNode {
  if (typeof node === "string") return translateTextNode(node, locale);
  if (Array.isArray(node)) {
    return Children.map(node, (child) => translateNode(child, locale));
  }
  if (!isValidElement<Record<string, unknown>>(node)) return node;

  const props = node.props;
  const nextProps: Record<string, unknown> = {};
  if ("children" in props) {
    nextProps.children = translateNode(props.children as ReactNode, locale);
  }
  for (const attribute of ["aria-label", "placeholder", "title"] as const) {
    const value = props[attribute];
    if (typeof value === "string") {
      nextProps[attribute] = translateAdminText(value, locale);
    }
  }

  return cloneElement(node, nextProps);
}

export function AdminLanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<AdminLocale>("en");

  useEffect(() => {
    try {
      const savedLocale = window.localStorage.getItem("mono-space-admin-language");
      if (savedLocale === "id" || savedLocale === "en") {
        // Restore the saved preference after hydration to keep server markup stable.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLocaleState(savedLocale);
      }
    } catch (error) {
      console.error("Could not restore admin language preference:", error);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((nextLocale: AdminLocale) => {
    setLocaleState(nextLocale);
    try {
      window.localStorage.setItem("mono-space-admin-language", nextLocale);
    } catch (error) {
      console.error("Could not save admin language preference:", error);
    }
  }, []);

  return (
    <AdminLanguageContext.Provider value={{ locale, setLocale }}>
      <LocalizedAdminContent>{children}</LocalizedAdminContent>
    </AdminLanguageContext.Provider>
  );
}

function LocalizedAdminContent({ children }: { children: ReactNode }) {
  const { locale } = useAdminLanguage();
  return <>{translateNode(children, locale)}</>;
}

export function useAdminLanguage() {
  const value = useContext(AdminLanguageContext);
  if (!value) {
    throw new Error("useAdminLanguage must be used within AdminLanguageProvider");
  }
  return value;
}

export function AdminLanguageSelect() {
  const { locale, setLocale } = useAdminLanguage();

  return (
    <label
      data-admin-ui
      className="hidden h-8 items-center rounded-control border border-rule bg-white px-xs sm:flex"
    >
      <span className="sr-only">{translateAdminText("Language", locale)}</span>
      <select
        aria-label={translateAdminText("Language", locale)}
        value={locale}
        onChange={(event) =>
          setLocale(event.target.value === "id" ? "id" : "en")
        }
        className="bg-transparent text-body-sm outline-none"
      >
        <option value="en">English</option>
        <option value="id">Bahasa Indonesia</option>
      </select>
    </label>
  );
}
