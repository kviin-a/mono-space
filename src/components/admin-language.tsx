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
    "Admin navigation": "Navigasi admin",
    "Open admin navigation": "Buka navigasi admin",
    "Close admin navigation": "Tutup navigasi admin",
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
    "Loading dashboard data...": "Memuat data ringkasan...",
    "Dashboard data is unavailable": "Data ringkasan tidak tersedia",
    "The dashboard could not be loaded.": "Ringkasan tidak dapat dimuat.",
    "Try again": "Coba lagi",
    "Log in": "Masuk",
    "Inventory and sales overview": "Ringkasan stok dan penjualan",
    "Data from database": "Data dari database",
    Updated: "Diperbarui",
    "Refreshing...": "Memuat ulang...",
    Refresh: "Muat ulang",
    "Log in again": "Masuk kembali",
    "Stock needs attention": "Stok perlu diperiksa",
    "Stock levels look good": "Kondisi stok baik",
    "All tracked ingredients are above minimum stock.":
      "Semua bahan yang dipantau berada di atas batas minimum.",
    "View stock": "Lihat stok",
    "Ingredients tracked": "Bahan yang dipantau",
    "Ingredients below minimum": "Bahan di bawah batas minimum",
    "out of stock": "habis",
    "Sales today": "Penjualan hari ini",
    transactions: "transaksi",
    average: "rata-rata",
    "Needs reorder": "Perlu dipesan ulang",
    All: "Semua",
    days: "hari",
    "No usage data": "Belum ada data pemakaian",
    "No ingredients match this filter.": "Tidak ada bahan yang cocok dengan filter.",
    "Open purchase orders": "Pesanan pembelian terbuka",
    shown: "ditampilkan",
    items: "item",
    Draft: "Draf",
    "Pending approval": "Menunggu persetujuan",
    "No open purchase orders.": "Tidak ada pesanan pembelian terbuka.",
    "No recent transactions.": "Belum ada transaksi terbaru.",
    "Ingredient usage": "Pemakaian bahan",
    "Last 7 days": "7 hari terakhir",
    "No usage recorded in this period.": "Belum ada pemakaian pada periode ini.",
    "Daily sales for the last 7 days": "Penjualan harian selama 7 hari terakhir",
    "No sales recorded in this period.": "Belum ada penjualan pada periode ini.",
    active: "aktif",
    "No active stock alerts.": "Tidak ada peringatan stok aktif.",
    "Out of stock": "Habis",
    "Could not connect to the dashboard service.":
      "Tidak dapat terhubung ke layanan ringkasan.",
    "Dashboard returned an invalid response.":
      "Layanan ringkasan mengirim respons yang tidak valid.",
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
    "New question": "Pertanyaan baru",
    Recent: "Terbaru",
    "No questions in this session yet.": "Belum ada pertanyaan di sesi ini.",
    "Which ingredients are below minimum stock?":
      "Bahan apa yang berada di bawah stok minimum?",
    "How much milk did we use this week?":
      "Berapa banyak susu yang digunakan minggu ini?",
    "How did sales perform over the last 7 days?":
      "Bagaimana penjualan selama 7 hari terakhir?",
    "What should I check before placing a purchase order?":
      "Apa yang perlu diperiksa sebelum membuat pesanan pembelian?",
    "Ask about current inventory, usage, sales, and purchases.":
      "Tanyakan tentang inventaris, pemakaian, penjualan, dan pembelian saat ini.",
    "Current database snapshot": "Snapshot database terbaru",
    "Conversation history": "Riwayat percakapan",
    messages: "pesan",
    "Ask about stock levels, ingredient usage, sales, and open purchases.":
      "Tanyakan tentang stok, pemakaian bahan, penjualan, dan pembelian terbuka.",
    "Thinking...": "Sedang berpikir...",
    "Purchase recommendations are waiting for owner approval. No order was placed and stock was not changed.":
      "Rekomendasi pembelian menunggu persetujuan owner. Pesanan belum dibuat dan stok tidak berubah.",
    "No purchase recommendations could be created.":
      "Tidak ada rekomendasi pembelian yang dapat dibuat.",
    "Some ingredients were skipped because supplier or purchase data is incomplete.":
      "Beberapa bahan dilewati karena data pemasok atau pembelian belum lengkap.",
    "The AI response was invalid.": "Respons AI tidak valid.",
    "Review pending purchase": "Tinjau pembelian yang menunggu",
    "Below minimum": "Di bawah minimum",
    "Inventory snapshot": "Snapshot inventaris",
    "View inventory": "Lihat inventaris",
    "No ingredients have been recorded.": "Belum ada bahan yang tercatat.",
    "more ingredients need attention":
      "bahan lainnya perlu diperhatikan",
    "Prepare purchase recommendations": "Siapkan rekomendasi pembelian",
    "Creates pending recommendations for owner approval. It does not place an order or change stock.":
      "Membuat rekomendasi yang menunggu persetujuan owner. Tidak membuat pesanan atau mengubah stok.",
    "To create recommendations, ingredients need a minimum stock level and an active default supplier.":
      "Agar rekomendasi dapat dibuat, bahan perlu memiliki batas minimum stok dan pemasok default yang aktif.",
    "Analyze stock": "Analisis stok",
    Continue: "Lanjutkan",
    "Snapshot updated": "Snapshot diperbarui",
    "Analyze current stock and prepare purchase recommendations.":
      "Analisis stok saat ini dan siapkan rekomendasi pembelian.",
    "Stock analysis is complete.": "Analisis stok selesai.",
    "Answers use a database snapshot. The assistant will not change stock or place orders through chat.":
      "Jawaban menggunakan snapshot database. Asisten tidak mengubah stok atau membuat pesanan melalui chat.",
    ingredients: "bahan",
    Normal: "Normal",
    "Finding:": "Temuan:",
    "Recommendation:": "Rekomendasi:",
    "Suggested:": "Saran:",
    "24 Dec 2026, 07:48": "24 Des 2026, 07.48",
    min: "min.",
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
    "No table is available to export.":
      "Tidak ada tabel yang dapat diekspor.",
    "CSV exported.": "CSV berhasil diekspor.",
    Cancel: "Batal",
    "Stock adjustment": "Penyesuaian stok",
    "Ingredient details": "Detail bahan",
    "Supplier details": "Detail pemasok",
    "Purchase details": "Detail pembelian",
    "Manage ingredients": "Kelola bahan",
    "ingredients tracked": "bahan dipantau",
    "below minimum": "di bawah batas minimum",
    "No ingredients are registered in the database yet.":
      "Belum ada bahan yang terdaftar di database.",
    "Master catalog from the database:": "Katalog utama dari database:",
    "No suppliers are registered in the database yet.":
      "Belum ada pemasok yang terdaftar di database.",
    "No transactions are registered in the database yet.":
      "Belum ada transaksi yang terdaftar di database.",
    "No purchase orders are registered in the database yet.":
      "Belum ada pesanan pembelian yang terdaftar di database.",
    "No active stock alerts. Alerts appear when a database ingredient falls below its minimum stock.":
      "Tidak ada peringatan stok aktif. Peringatan muncul saat stok bahan di database mencapai batas minimum.",
    "No menu items are registered in the database yet. The hard-coded customer catalog is kept separate and is not shown here.":
      "Belum ada menu yang terdaftar di database. Katalog statis customer dipisahkan dan tidak ditampilkan di sini.",
    "Menu catalog": "Katalog menu",
    "Menu records loaded from the database.": "Menu dimuat dari database.",
    "Stock data for the assistant": "Data stok untuk asisten",
    "This page shows current database data only. No AI answer or purchase recommendation has been generated.":
      "Halaman ini hanya menampilkan data database saat ini. Belum ada jawaban AI atau rekomendasi pembelian.",
    "Ingredients needing attention": "Bahan yang perlu diperhatikan",
    "No ingredients need attention in the database.":
      "Tidak ada bahan yang perlu diperhatikan di database.",
    "Contact details": "Informasi kontak",
    "Ingredients supplied": "Bahan yang disuplai",
    "No database ingredients are assigned to this supplier.":
      "Tidak ada bahan database yang ditetapkan ke pemasok ini.",
    "Purchase history": "Riwayat pembelian",
    "No purchase history is registered for this supplier.":
      "Belum ada riwayat pembelian untuk pemasok ini.",
    "Purchase ID": "ID pembelian",
    "Purchase items": "Item pembelian",
    "This purchase has no items.": "Pembelian ini tidak memiliki item.",
    "Database reports": "Laporan database",
    "Live summary generated": "Ringkasan langsung dibuat",
    "Calculated from current quantity and purchase price in the database.":
      "Dihitung dari jumlah stok dan harga pembelian di database.",
    "No inventory valuation is available because no ingredients are registered.":
      "Nilai inventaris belum tersedia karena belum ada bahan yang terdaftar.",
    "Sales by day": "Penjualan per hari",
    "Last 7 days · WIB": "7 hari terakhir · WIB",
    "No sales transactions are registered for this period.":
      "Tidak ada transaksi penjualan yang terdaftar pada periode ini.",
    "Historical stock movements are not available in this view yet.":
      "Riwayat pergerakan stok belum tersedia pada tampilan ini.",
    "Stock adjustment is not connected to a database operation yet. No changes have been made.":
      "Penyesuaian stok belum terhubung ke operasi database. Tidak ada perubahan yang dilakukan.",
    "Settings are not stored in the database yet. Placeholder values and controls have been removed.":
      "Pengaturan belum disimpan di database. Nilai contoh dan kontrolnya telah dihapus.",
    "No assistant activity history is stored in the database yet.":
      "Belum ada riwayat aktivitas asisten yang tersimpan di database.",
    "Run details": "Detail proses",
    "Run traces are not stored in the database, so there are no details to display.":
      "Jejak proses belum disimpan di database, jadi belum ada detail untuk ditampilkan.",
    "OUT OF STOCK": "Habis",
    "LOW STOCK": "Stok rendah",
    CRITICAL: "Kritis",
    NORMAL: "Normal",
    INACTIVE: "Nonaktif",
  },
};

const siteWideTranslations: Record<AdminLocale, Record<string, string>> = {
  en: {
    "Email atau password salah.": "Email or password is incorrect.",
    "Gagal memproses login.": "Unable to process sign-in.",
    "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.":
      "Could not reach the server. Check your connection and try again.",
  },
  id: {
    "Smart Inventory. Better Decisions.": "Inventaris Cerdas. Keputusan Lebih Baik.",
    "24 Dec 2026": "24 Des 2026",
    "23 Dec 2026": "23 Des 2026",
    "22 Dec 2026": "22 Des 2026",
    "21 Dec 2026": "21 Des 2026",
    "20 Dec 2026": "20 Des 2026",
    "18 Dec 2026": "18 Des 2026",
    "24 Dec": "24 Des",
    "23 Dec": "23 Des",
    "21 Dec": "21 Des",
    "19 Dec": "19 Des",
    "Fresh Cream": "Krim Segar",
    "Chocolate Powder": "Bubuk Cokelat",
    "Caramel Syrup": "Sirup Karamel",
    "Arabica Coffee Beans": "Biji Kopi Arabika",
    "Palm Sugar": "Gula Aren",
    "Matcha Powder": "Bubuk Matcha",
    "Vanilla Syrup": "Sirup Vanila",
    btl: "botol",
    "4.0 days": "4,0 hari",
    "6.0 days": "6,0 hari",
    "6.7 days": "6,7 hari",
    "11.0 days": "11,0 hari",
    "12.0 days": "12,0 hari",
    "8 ingredients tracked": "8 bahan dipantau",
    "4 below minimum": "4 di bawah batas minimum",
    "Last stock count: 24 Dec 2026": "Stok terakhir dihitung: 24 Des 2026",
    "⌕  Filter ingredient...": "⌕  Filter bahan...",
    "8 ingredients in catalog": "8 bahan dalam katalog",
    "Prices exclude PPN": "Harga belum termasuk PPN",
    "Master catalog of 8 active ingredients, minimum thresholds, and default supplier pricing.":
      "Katalog utama berisi 8 bahan aktif, batas minimum, dan harga pemasok utama.",
    "Default supplier": "Pemasok utama",
    "Purchase price": "Harga pembelian",
    "Open draft: PO-2026-124": "Draf terbuka: PO-2026-124",
    "Created 24 Dec 2026 from suggested reorder": "Dibuat 24 Des 2026 dari saran pemesanan ulang",
    "4 line items": "4 item pesanan",
    "Draft total": "Total draf",
    "Nothing is ordered until you approve.": "Pesanan baru dikirim setelah Anda menyetujuinya.",
    "All 5": "Semua 5",
    "Draft 1": "Draf 1",
    "Approved 1": "Disetujui 1",
    "Received 3": "Diterima 3",
    Approved: "Disetujui",
    "Purchase orders": "Pesanan pembelian",
    "1 item": "1 item",
    "2 items": "2 item",
    "3 suppliers": "3 pemasok",
    "4 items": "4 item",
    "PO number": "Nomor PO",
    "Suppliers": "Pemasok",
    "Editing above": "Sedang diedit di atas",
    View: "Lihat",
    "Today (24 Dec 2026):": "Hari ini (24 Des 2026):",
    "POS synced 07:50": "POS tersinkron pukul 07.50",
    Cash: "Tunai",
    "Add transaction": "Tambah transaksi",
    "Showing 1-8 of 86 transactions today": "Menampilkan 1-8 dari 86 transaksi hari ini",
    "6 suppliers, Rp56.250.000 YTD purchases": "6 pemasok, pembelian tahun ini Rp56.250.000",
    "Updated 24 Dec 2026": "Diperbarui 24 Des 2026",
    "4 active alerts": "4 peringatan aktif",
    "2 Critical": "2 Kritis",
    "2 Low": "2 Rendah",
    "Suggested total": "Total saran",
    "Create combined draft": "Buat draf gabungan",
    "Below 2 days of cover": "Persediaan kurang dari 2 hari",
    "Below minimum level": "Di bawah batas minimum",
    Current: "Saat ini",
    Created: "Dibuat",
    "Recommended reorder": "Saran pemesanan ulang",
    "Alert history": "Riwayat peringatan",
    "Resolved in last 7 days": "Diselesaikan dalam 7 hari terakhir",
    Severity: "Tingkat keparahan",
    Triggered: "Dipicu",
    Resolved: "Selesai",
    Resolution: "Penyelesaian",
    By: "Oleh",
    "Restocked 10 kg (PO-118)": "Stok ditambah 10 kg (PO-118)",
    "Restocked 5 kg (PO-115)": "Stok ditambah 5 kg (PO-115)",
    "Restocked 24 L (PO-114)": "Stok ditambah 24 L (PO-114)",
    "Export CSV": "Ekspor CSV",
    "Export PDF": "Ekspor PDF",
    "Inventory valuation by ingredient": "Nilai inventaris per bahan",
    "Current stock value as of 24 Dec 2026": "Nilai stok per 24 Des 2026",
    "Stock movement": "Pergerakan stok",
    "Monthly trends": "Tren bulanan",
    "On hand": "Stok tersedia",
    "Unit cost": "Harga satuan",
    Valuation: "Nilai",
    Share: "Persentase",
    "Total inventory valuation": "Total nilai inventaris",
    "Coffee & Tea": "Kopi & Teh",
    Powders: "Bubuk",
    "Sweeteners & Syrups": "Pemanis & Sirup",
    "Owner request": "Permintaan pemilik",
    "Prepare tomorrow's restock": "Siapkan pengisian stok untuk besok",
    Finding: "Temuan",
    "Four ingredients are below minimum stock this morning. Fresh Milk (1.3 days) and Fresh Cream (1.7 days) will run out before tomorrow's close at current daily usage.":
      "Empat bahan berada di bawah stok minimum pagi ini. Susu Segar (1,3 hari) dan Krim Segar (1,7 hari) akan habis sebelum tutup besok dengan pemakaian saat ini.",
    Cover: "Persediaan",
    "Suggested qty": "Jumlah saran",
    "Total suggested reorder (4 items)": "Total saran pemesanan ulang (4 item)",
    Recommendation: "Rekomendasi",
    "Place the dairy order with Dairy Segar Bandung for tomorrow morning delivery, and include Chocolate Powder and Caramel Syrup in the same purchase draft.":
      "Pesan produk susu dari Dairy Segar Bandung untuk pengiriman besok pagi, lalu tambahkan Bubuk Cokelat dan Sirup Karamel dalam draf yang sama.",
    "Create purchase draft": "Buat draf pembelian",
    Suggested: "Saran",
    "Which items will run out before Sunday?": "Bahan apa yang akan habis sebelum hari Minggu?",
    "How much Fresh Milk did we use this week?": "Berapa banyak susu segar yang dipakai minggu ini?",
    "What is our current inventory value?": "Berapa nilai inventaris saat ini?",
    "Ask a question about stock, usage, or reorders...": "Tanyakan stok, pemakaian, atau pemesanan ulang...",
    "Data used": "Data yang digunakan",
    "4 rows": "4 baris",
    "Based on inventory balances (24 Dec 2026), 14-day average daily use, and default supplier prices.":
      "Berdasarkan saldo stok (24 Des 2026), rata-rata pemakaian harian 14 hari, dan harga pemasok utama.",
    "Add stock": "Tambah stok",
    "Remove stock": "Kurangi stok",
    "Quantity (L)": "Jumlah (L)",
    Reason: "Alasan",
    "Reference note": "Catatan referensi",
    "Delivery received (Dairy Segar Bandung)": "Barang diterima (Dairy Segar Bandung)",
    "Stock count correction": "Koreksi penghitungan stok",
    "Spoilage or waste": "Rusak atau terbuang",
    "New quantity": "Jumlah baru",
    "Projected days of cover": "Perkiraan hari persediaan",
    "Projected status:": "Perkiraan status:",
    "Stock adjustment recorded for 24 Dec 2026.": "Penyesuaian stok dicatat pada 24 Des 2026.",
    "Stock movement history": "Riwayat pergerakan stok",
    "Last 5 entries": "5 catatan terakhir",
    "Adjust stock": "Sesuaikan stok",
    "Current stock": "Stok saat ini",
    "Minimum level": "Batas minimum",
    "Average daily use": "Rata-rata pemakaian harian",
    "Suggested reorder": "Saran pemesanan ulang",
    "Lead time": "Waktu tunggu",
    "Last restocked": "Terakhir diisi",
    "Ingredient facts": "Informasi bahan",
    "14-day usage": "Pemakaian 14 hari",
    "Daily consumption from 11 Dec to 24 Dec 2026 (average 6.0 L/day)":
      "Pemakaian harian dari 11 hingga 24 Des 2026 (rata-rata 6,0 L/hari)",
    "Total: 84.0 L": "Total: 84,0 L",
    "6.0 L avg": "Rata-rata 6,0 L",
    "Movement history": "Riwayat pergerakan",
    "Recent 6 entries": "6 catatan terbaru",
    "Back to Ingredients": "Kembali ke Bahan",
    "Edit ingredient": "Ubah bahan",
    "Contact facts": "Informasi kontak",
    "Payment terms": "Syarat pembayaran",
    "Last delivery": "Pengiriman terakhir",
    "Ingredients supplied": "Bahan yang dipasok",
    "2 ingredients": "2 bahan",
    "Purchase history": "Riwayat pembelian",
    "5 orders": "5 pesanan",
    "Back to Suppliers": "Kembali ke Pemasok",
    "Edit supplier": "Ubah pemasok",
    "New purchase order": "Buat pesanan pembelian",
    "Date & time": "Tanggal & waktu",
    "Recorded by": "Dicatat oleh",
    "Line items": "Rincian item",
    "Menu item": "Item menu",
    Qty: "Jumlah",
    "Total (2 items)": "Total (2 item)",
    "Ingredients consumed": "Bahan yang digunakan",
    "4 stock deductions": "4 pengurangan stok",
    "Recipe source": "Sumber resep",
    Consumed: "Digunakan",
    "Remaining stock": "Sisa stok",
    "Stock deducted automatically on POS completion.": "Stok dikurangi otomatis setelah transaksi POS selesai.",
    "Draft ID": "ID draf",
    "Prepared by": "Disiapkan oleh",
    "Owner AI Agent": "Agen AI pemilik",
    "Delivery target": "Target pengiriman",
    "Waiting for approval": "Menunggu persetujuan",
    "Line items (4)": "Rincian item (4)",
    "Edit quantities to adjust order totals before approving.": "Ubah jumlah untuk menyesuaikan total sebelum menyetujui.",
    "Line total": "Total item",
    "Estimated total": "Perkiraan total",
    "Approving sends purchase orders to 3 suppliers and logs your decision.": "Persetujuan akan mengirim pesanan ke 3 pemasok dan mencatat keputusan Anda.",
    "Review & approve draft": "Tinjau & setujui draf",
    "Ask Assistant": "Tanya Asisten",
    "Run View": "Lihat Proses",
    "Activity Log": "Log Aktivitas",
    "What should I buy today?": "Apa yang perlu saya beli hari ini?",
    "Milk usage vs last week": "Pemakaian susu dibanding minggu lalu",
    "Slow-moving syrups": "Sirup yang jarang digunakan",
    "Weekend stock buffer": "Cadangan stok akhir pekan",
    Recent: "Terbaru",
    "4 tools executed · 1.8s total": "4 alat dijalankan · total 1,8 dtk",
    "Step trace": "Rincian langkah",
    "Read current inventory": "Baca stok saat ini",
    "Calculate daily use & days of cover": "Hitung pemakaian harian & hari persediaan",
    "Compare supplier prices & delivery slots": "Bandingkan harga pemasok & jadwal pengiriman",
    "Waiting for your approval": "Menunggu persetujuan Anda",
    "Review quantities, supplier pricing, and reasons in PO-DRAFT-084 before sending to suppliers.":
      "Tinjau jumlah, harga pemasok, dan alasan pada PO-DRAFT-084 sebelum dikirim ke pemasok.",
    "Results": "Hasil",
    Home: "Beranda",
    "Ask AI": "Tanya AI",
    "My Orders": "Pesanan Saya",
    Favorites: "Favorit",
    Profile: "Profil",
    "Order type": "Jenis pesanan",
    "Mobile navigation": "Navigasi seluler",
    "Featured drink": "Minuman unggulan",
    Orders: "Pesanan",
    "Bandung · 07:00 - 21:00": "Bandung · 07.00–21.00",
    "Pickup at counter": "Ambil di kasir",
    "Cafe & Roastery": "Kafe & Roastery",
    "Mono Space Cafe": "Kafe Mono Space",
    "Bandung Counter": "Kasir Bandung",
    "Open 07:00 - 21:00": "Buka 07.00 - 21.00",
    "Dine in": "Makan di tempat",
    Cart: "Keranjang",
    "Shopping cart": "Keranjang belanja",
    "Your coffee, ready when you arrive": "Kopi siap saat Anda tiba",
    "Prepared fresh when you place your order for counter pickup or table service.":
      "Disiapkan segar saat Anda memesan untuk dibawa atau dinikmati di tempat.",
    "Order now": "Pesan sekarang",
    Categories: "Kategori",
    "Popular today": "Favorit hari ini",
    "No items match your search. Clear the search or select another category.":
      "Tidak ada menu yang cocok. Hapus pencarian atau pilih kategori lain.",
    "No menu items found": "Menu tidak ditemukan",
    "Try another category or search term.": "Coba kategori atau kata kunci lain.",
    "Reset filters": "Atur ulang filter",
    "Browse menu": "Lihat menu",
    "Your order": "Pesanan Anda",
    "Your cart is empty.": "Keranjang Anda kosong.",
    "Choose a drink or something fresh from the cafe menu.": "Pilih minuman atau menu segar dari kafe.",
    "Go to checkout": "Lanjut ke pembayaran",
    "items in cart": "item di keranjang",
    "View cart": "Lihat keranjang",
    "Back to Menu": "Kembali ke Menu",
    "Remove from favorites": "Hapus dari favorit",
    "Add to favorites": "Tambah ke favorit",
    "Palm Sugar Latte": "Latte Gula Aren",
    Cappuccino: "Kapucino",
    "Matcha Latte": "Latte Matcha",
    "Iced Chocolate": "Cokelat Dingin",
    "Oolong Brew": "Seduhan Oolong",
    "Butter Croissant": "Croissant Mentega",
    "Sourdough Egg Toast": "Roti Sourdough Telur",
    "Espresso, fresh milk, palm sugar": "Espresso, susu segar, gula aren",
    "House espresso, dense microfoam": "Espresso racikan kafe, microfoam kental",
    "Ceremonial Uji matcha, fresh milk": "Matcha Uji pilihan, susu segar",
    "Laminated cultured butter pastry": "Pastri berlapis dengan mentega fermentasi",
    "Dark cocoa, chilled fresh milk": "Kakao pekat, susu segar dingin",
    "Whole-leaf roasted oolong": "Oolong panggang dari daun utuh",
    "Country sourdough, soft-scrambled egg": "Roti sourdough rustic, telur orak-arik lembut",
    "Double shot house espresso, fresh milk, and organic Javanese palm sugar.":
      "Espresso racikan kafe double shot, susu segar, dan gula aren Jawa organik.",
    "House espresso topped with steamed fresh milk and dense microfoam.":
      "Espresso racikan kafe dengan susu segar kukus dan microfoam kental.",
    "Ceremonial Uji matcha whisked with cold fresh milk over ice.":
      "Matcha Uji pilihan yang dikocok bersama susu segar dingin dan es.",
    "Dark cocoa blended with chilled fresh milk over ice.":
      "Kakao pekat dicampur dengan susu segar dingin dan es.",
    "Whole-leaf roasted oolong steeped to order, served hot or iced.":
      "Teh oolong panggang daun utuh yang diseduh saat dipesan, disajikan panas atau dingin.",
    "Flaky laminated pastry baked fresh with cultured butter.":
      "Pastri berlapis renyah yang dipanggang segar dengan mentega fermentasi.",
    "Country sourdough toast with soft-scrambled egg and greens.":
      "Roti sourdough rustic dengan telur orak-arik lembut dan sayuran.",
    "Iced palm sugar latte in a clear glass at the cafe":
      "Latte gula aren dingin dalam gelas bening di kafe",
    "Add Palm Sugar Latte to favorites": "Tambah Latte Gula Aren ke favorit",
    "Add Cappuccino to favorites": "Tambah Kapucino ke favorit",
    "Add Matcha Latte to favorites": "Tambah Latte Matcha ke favorit",
    "Add Iced Chocolate to favorites": "Tambah Cokelat Dingin ke favorit",
    "Add Oolong Brew to favorites": "Tambah Seduhan Oolong ke favorit",
    "Remove Palm Sugar Latte from favorites": "Hapus Latte Gula Aren dari favorit",
    "Remove Cappuccino from favorites": "Hapus Kapucino dari favorit",
    "Remove Matcha Latte from favorites": "Hapus Latte Matcha dari favorit",
    "Remove Iced Chocolate from favorites": "Hapus Cokelat Dingin dari favorit",
    "Remove Oolong Brew from favorites": "Hapus Seduhan Oolong dari favorit",
    "Add Butter Croissant to favorites": "Tambah Croissant Mentega ke favorit",
    "Remove Butter Croissant from favorites": "Hapus Croissant Mentega dari favorit",
    "Add Sourdough Egg Toast to favorites": "Tambah Roti Sourdough Telur ke favorit",
    "Remove Sourdough Egg Toast from favorites": "Hapus Roti Sourdough Telur dari favorit",
    Size: "Ukuran",
    Temperature: "Suhu",
    "Sugar level": "Tingkat gula",
    Milk: "Susu",
    "Fresh milk": "Susu segar",
    "Oat milk": "Susu oat",
    Notes: "Catatan",
    "Optional barista note (e.g., light ice)...": "Catatan untuk barista (misalnya, sedikit es)...",
    "Add to cart": "Tambah ke keranjang",
    "Discover your next cafe favorite": "Temukan favorit kafe Anda berikutnya",
    "Browse the Mono Space Cafe menu and find your next favorite.":
      "Jelajahi menu Mono Space Cafe dan temukan favorit Anda.",
    "Your cart is empty": "Keranjang Anda kosong",
    "Your cart": "Keranjang Anda",
    "Add more items": "Tambah menu",
    "Clear cart": "Kosongkan keranjang",
    Items: "Item",
    "Order summary": "Ringkasan pesanan",
    "Online ordering is not available yet. Items in this cart are saved only in this browser; no order will be placed.":
      "Pemesanan online belum tersedia. Isi keranjang hanya tersimpan di browser ini; pesanan tidak akan dibuat.",
    "Online ordering unavailable": "Pemesanan online belum tersedia",
    "My Orders & Favorites": "Pesanan & Favorit Saya",
    "Saved drinks appear below. Order history is not available yet.":
      "Menu favorit muncul di bawah. Riwayat pesanan belum tersedia.",
    "Order status unavailable": "Status pesanan belum tersedia",
    "Online ordering is not available yet, so there are no order records to track.":
      "Pemesanan online belum tersedia, jadi belum ada data pesanan untuk dilacak.",
    "Online ordering is not connected, so there are no orders to display.":
      "Pemesanan online belum terhubung, jadi belum ada pesanan untuk ditampilkan.",
    "No saved items yet": "Belum ada menu favorit",
    "Tap the heart on a menu item to save it here.": "Tekan ikon hati pada menu untuk menyimpannya di sini.",
    "Explore the menu": "Jelajahi menu",
    "Loading saved items...": "Memuat menu favorit...",
    "Customer accounts are unavailable": "Akun pelanggan belum tersedia",
    "Account sign-in and order history are not connected yet. You can still browse the menu and save favorites in this browser.":
      "Login akun dan riwayat pesanan belum tersedia. Anda tetap dapat melihat menu dan menyimpan favorit di browser ini.",
    Account: "Akun",
    Chat: "Chat",
    "Ask AI about our menu": "Tanya AI tentang menu kami",
    "Menu recommendations from our catalog": "Rekomendasi menu dari katalog kami",
    "How can I help you today?": "Ada yang bisa saya bantu hari ini?",
    "Tell me what you're looking for, and I'll suggest something from the menu.":
      "Ceritakan yang Anda cari, dan saya akan menyarankan pilihan dari menu.",
    "New chat": "Chat baru",
    "Stop generating": "Hentikan",
    "Response stopped. You can try again.":
      "Balasan dihentikan. Anda bisa mencoba lagi.",
    "Ask anything you need": "Tanyakan apa saja",
    "Cold drink, not too sweet": "Minuman dingin, tidak terlalu manis",
    "Something creamy and sweet": "Sesuatu yang creamy dan manis",
    "Something under Rp30.000": "Menu di bawah Rp30.000",
    "AI uses the menu catalog only. It cannot check live stock or place orders.":
      "AI hanya menggunakan katalog menu. AI tidak dapat memeriksa stok langsung atau membuat pesanan.",
    "Chat with Mono Space AI": "Chat dengan AI Mono Space",
    "Ask for menu suggestions or tell us what you feel like drinking.":
      "Minta rekomendasi menu atau ceritakan minuman yang sedang Anda inginkan.",
    "Chat messages": "Pesan chat",
    "What are you in the mood for?": "Sedang ingin menikmati apa?",
    "I can help you find something from the menu. Pick a suggestion or ask your own question.":
      "Saya bisa membantu memilih dari menu. Pilih saran atau ajukan pertanyaan Anda sendiri.",
    "Recommend a non-coffee drink": "Rekomendasikan minuman non-kopi",
    "I want something creamy and sweet": "Saya ingin minuman yang creamy dan manis",
    "What can I pair with coffee?": "Apa yang cocok dinikmati dengan kopi?",
    You: "Anda",
    "Mono Space AI": "AI Mono Space",
    "AI is replying...": "AI sedang membalas...",
    "AI suggestions use the menu catalog only. It cannot check live stock or place orders. Avoid sharing personal information.":
      "Saran AI hanya menggunakan katalog menu. AI tidak dapat memeriksa stok langsung atau membuat pesanan. Hindari membagikan informasi pribadi.",
    "Message the AI assistant": "Pesan untuk asisten AI",
    "Ask the AI assistant...": "Tanyakan sesuatu kepada asisten AI...",
    "Sending...": "Mengirim...",
    Send: "Kirim",
    "Could not read the AI response. Try again.":
      "Balasan AI tidak dapat dibaca. Silakan coba lagi.",
    "The AI assistant could not answer. Try again.":
      "Asisten AI belum dapat menjawab. Silakan coba lagi.",
    "Search menu": "Cari menu",
    "Search menu...": "Cari menu...",
    Add: "Tambah",
    "Sold out": "Habis",
    "Decrease quantity": "Kurangi jumlah",
    "Increase quantity": "Tambah jumlah",
    "Loading menu item...": "Memuat menu...",
    "Menu item not found": "Menu tidak ditemukan",
    "This item may no longer be on the menu.": "Menu ini mungkin sudah tidak tersedia.",
    "Search order": "Cari pesanan",
    Password: "Kata sandi",
    "Remember me": "Ingat saya",
    "Forgot password?": "Lupa kata sandi?",
    "Sign in": "Masuk",
    "Signing in...": "Sedang masuk...",
    "Sign in to review stock levels and purchase drafts.":
      "Masuk untuk meninjau tingkat stok dan draf pembelian.",
    "Internal stock ledger / Bandung": "Buku stok internal / Bandung",
    "Email or password is incorrect.": "Email atau kata sandi salah.",
    "Could not reach the server. Check your connection and try again.":
      "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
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
  return translations[locale][text] ?? siteWideTranslations[locale][text] ?? text;
}

function translateTextNode(text: string, locale: AdminLocale) {
  const leading = text.match(/^\s*/)?.[0] ?? "";
  const trailing = text.match(/\s*$/)?.[0] ?? "";
  const content = text.trim();

  if (!content) return text;
  const translatedContent = translateAdminText(content, locale);
  const localizedContent =
    locale === "id" &&
    !translatedContent.includes("Rp") &&
    !/\b\d{1,2}[.:]\d{2}\b/.test(translatedContent)
      ? translatedContent
          .replace(/\bbtl\b/g, "botol")
          .replace(/\bmin\b/g, "minimum")
          .replace(
            /(^|[^\d.])(\d+\.\d{1,2})(?=$|[^\d.])/g,
            (_, prefix: string, decimal: string) =>
              `${prefix}${new Intl.NumberFormat("id-ID", {
                maximumFractionDigits: 2,
                useGrouping: false,
              }).format(Number(decimal))}`,
          )
      : translatedContent;
  return `${leading}${localizedContent}${trailing}`;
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
  for (const attribute of [
    "aria-description",
    "aria-label",
    "action",
    "detail",
    "label",
    "placeholder",
    "title",
    "alt",
  ] as const) {
    const value = props[attribute];
    if (typeof value === "string") {
      nextProps[attribute] = translateAdminText(value, locale);
    }
  }

  return cloneElement(node, nextProps);
}

export function AdminLanguageProvider({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale: AdminLocale;
}) {
  const [locale, setLocaleState] = useState<AdminLocale>(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((nextLocale: AdminLocale) => {
    setLocaleState(nextLocale);
    try {
      document.cookie = `mono-space-admin-language=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax`;
    } catch (error) {
      console.error("Could not save language preference:", error);
    }
  }, []);

  return (
    <AdminLanguageContext.Provider value={{ locale, setLocale }}>
      {children}
    </AdminLanguageContext.Provider>
  );
}

export function AdminTranslatedContent({
  children,
}: {
  children: ReactNode;
}) {
  const { locale } = useAdminLanguage();
  return <>{translateNode(children, locale)}</>;
}

export function AdminTranslatedText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const { locale } = useAdminLanguage();
  return <span className={className}>{translateAdminText(text, locale)}</span>;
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
      className="flex h-8 items-center rounded-control border border-rule bg-white px-xs"
    >
      <span className="sr-only">{translateAdminText("Language", locale)}</span>
      <select
        aria-label={translateAdminText("Language", locale)}
        value={locale}
        onChange={(event) =>
          setLocale(event.target.value === "id" ? "id" : "en")
        }
        className="admin-language-control bg-transparent text-body-sm outline-none"
      >
        <option value="en">English</option>
        <option value="id">Bahasa Indonesia</option>
      </select>
    </label>
  );
}
