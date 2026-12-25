# MONO_SPACE

MONO_SPACE adalah aplikasi manajemen stok dan inventori berbasis web yang membantu pengguna memantau bahan, supplier, transaksi, stok minimum, dan rekomendasi pembelian.

## Key Features

- Dashboard ringkasan stok dan transaksi.
- Manajemen bahan, supplier, dan inventori.
- Peringatan stok rendah.
- Rekap laporan dan riwayat transaksi.
- Rekomendasi restock berbasis aturan dengan persetujuan owner.
- Human-in-the-Loop approval sebelum transaksi permanen.
- Ringkasan analisis stok melalui Gemini dengan tool baca-saja.
- Chat uji Gemini untuk mencoba percakapan tanpa mengakses database inventori.
- Data sintetis untuk pengujian dan demo kompetisi.

## Tech Stack

- Next.js 16.5.3
- React 19.3.1
- TypeScript 5
- Tailwind CSS 4.3.3
- Prisma 7.10.1
- MySQL/MariaDB
- ESLint 10

## System Prerequisites

- Node.js 22 atau lebih baru.
- npm 10 atau lebih baru.
- MySQL atau MariaDB lokal.
- Database lokal bernama `mono_space`.
- Server database berjalan pada port `3307` untuk konfigurasi pengembangan default.

## Environment Variables

Salin `.env.example` menjadi `.env`:

```bash
cp .env.example .env
```

Variabel yang dibutuhkan:

```env
DATABASE_URL="mysql://root:@localhost:3307/mono_space"
NODE_ENV="development"
OWNER_NAME=""
OWNER_EMAIL=""
OWNER_PASSWORD=""
GOOGLE_GENERATIVE_AI_API_KEY=""
GEMINI_MODEL="gemini-helium"
```

Jangan commit `.env`. Gunakan `.env.example` sebagai format konfigurasi tanpa kredensial nyata.
Untuk membuat akun owner saat seed, isi ketiga variabel `OWNER_*` di `.env` dengan nama, email, dan password unik minimal 12 karakter. Akun owner hanya dibuat jika email tersebut belum ada; seeder tidak mengubah password akun existing.
Untuk analisis Gemini, buat API key di Google AI Studio dan simpan hanya di `.env` lokal pada `GOOGLE_GENERATIVE_AI_API_KEY`. Jangan kirim atau commit key tersebut. Server mengirim ke Gemini hanya data snapshot stok yang diperlukan; Gemini tidak dapat menyetujui atau menerima pembelian. Kuantitas usulan tetap dihitung oleh service deterministik dan memerlukan approval owner.

## Getting Started

1. Instal dependensi:

   ```bash
   npm install
   ```

2. Buat database:

   ```sql
   CREATE DATABASE mono_space;
   ```

3. Buat `.env` berdasarkan `.env.example`.

4. Validasi dan generate Prisma:

   ```bash
   npm run prisma:validate
   npm run prisma:generate
   ```

5. Terapkan migrasi:

   ```bash
   npx prisma migrate deploy
   ```

6. Jalankan seeder ketika tersedia:

   ```bash
   npm run prisma:seed
   ```

7. Jalankan aplikasi:

   ```bash
   npm run dev
   ```

8. Buka `http://localhost:3000`. Aplikasi sudah memiliki prototype UI; beberapa halaman workspace masih memakai data demo dan belum terhubung ke API.

## Database Development

Untuk membuat migrasi setelah mengubah `prisma/schema.prisma`:

```bash
npx prisma migrate dev --name deskripsi_perubahan
npx prisma validate
npx prisma generate
```

Untuk setup anggota tim:

```bash
npx prisma migrate deploy
npx prisma db seed
```

Hindari mengedit atau menghapus migrasi yang sudah dibagikan karena dapat membuat perbedaan struktur database antaranggota tim.

## Testing

Jalankan tes unit:

```bash
npm test
```

Jalankan chatbot Gemini dari terminal:

```bash
npm run agent
```

Perintah ini memakai `GOOGLE_GENERATIVE_AI_API_KEY` dari `.env` untuk chat umum, menyimpan konteks percakapan sementara selama proses berjalan, dan berhenti saat menerima `exit`, `quit`, `/exit`, atau `/quit`. Pertanyaan stok dan preview restock dijawab langsung dari `DATABASE_URL` dengan perhitungan deterministik; keduanya hanya-baca dan tidak membuat record pembelian. Preview juga menampilkan ID dan status pembelian terbuka yang menyebabkan bahan dilewati. Coba tanyakan, misalnya, “Buat preview rekomendasi restock dan jelaskan bahan yang dilewati.” Agent tidak dapat menyetujui pembelian maupun mengubah data.

Untuk meminta owner membuat rekomendasi berstatus `PENDING_APPROVAL`, jalankan:

```bash
npm run agent:confirm
```

Perintah ini meminta login owner (password tidak ditampilkan), menampilkan preview terbaru, lalu meminta frasa `BUAT PENDING APPROVAL` secara eksplisit. Preview dicek ulang di dalam transaksi; jika berubah, pembelian tidak dibuat. Perintah ini tidak menyetujui atau menerima pembelian.

Tes integrasi pembelian memakai database terpisah. Buat database bernama `mono_space_test`, lalu buat `.env.test.local` dengan `DATABASE_URL` yang menunjuk ke database tersebut. Jangan gunakan database demo atau production. Tes akan menolak URL dengan nama database yang tidak berakhiran `_test` atau yang sama dengan database di `.env`.

Jalankan tes integrasi:

```bash
npm run test:integration
```

Perintah tersebut menerapkan migrasi yang masih tertunda hanya ke database tes, lalu menguji persetujuan pembelian dan penerimaan stok. Tes membuat data dengan ID unik dan membersihkan hanya data fixture tersebut.

## Team Work Division

### Backend, Database, and AI

Urutan pekerjaan:

1. Menyelesaikan model dan relasi Prisma.
2. Membuat migrasi dan seed data sintetis.
3. Membuat service untuk bahan, supplier, stok, transaksi, laporan, dan alert.
4. Membuat Route Handler API.
5. Membuat agen analisis stok dan prediksi kebutuhan.
6. Mengimplementasikan tool calling dan audit aksi agen.
7. Membuat approval gate agar agen tidak mengubah data permanen sebelum disetujui.

Folder utama:

- `prisma/`
- `src/lib/prisma.ts`
- `src/lib/auth.ts`
- `src/services/`
- `src/agents/`
- `src/jobs/`
- `src/app/api/`

### Frontend and UX

Status saat ini:

- **Sudah ada sebagai prototype UI:** layout dan navigasi workspace, dashboard, halaman bahan, supplier, transaksi, peringatan stok, Assistant, serta daftar dan persetujuan pembelian.
- **Masih berupa data/interaksi demo:** halaman Assistant dan pembelian, termasuk detail persetujuan seperti `/purchases/PO-DRAFT-084/approval`. Angka dan PO yang tampil di sana bukan data langsung dari database; tombol persetujuan belum memanggil API.
- **Belum selesai:** menghubungkan halaman ke endpoint backend, memfungsikan alur edit/setujui/tolak dan penerimaan barang dari UI, serta menampilkan loading, empty, validasi, dan error state berdasarkan respons API.

Prioritas perbaikan UI admin untuk handoff:

1. Samakan sumber data dashboard dan halaman review PO. Data demo `PO-DRAFT-084` saat ini berbeda antara halaman: ringkasan berisi Fresh Milk 36 L, Fresh Cream 7 L, Chocolate Powder, dan Caramel Syrup dengan total Rp1.440.000; halaman review berisi Fresh Milk 24 L, Fresh Cream 6 L, Espresso Beans, dan Palm Sugar Syrup dengan total Rp1.291.000.
2. Tampilkan penanda `Data demo` selama konten belum berasal dari backend. Jangan tampilkan tanggal, notifikasi, akun, atau status statis seolah-olah data live.
3. Gunakan copy yang berfokus pada operasional, bukan promosi AI. Contoh: `Perhatian stok` dan `Lihat analisis` alih-alih `Proactive agent notice` dan `View trace`.
4. Pastikan elemen yang tampak seperti kontrol benar-benar berfungsi. Filter `All`, `Needs reorder`, `Normal`, dan pilihan periode grafik harus berupa kontrol interaktif; jika belum berfungsi, tampilkan sebagai label biasa.
5. Tambahkan navigasi admin untuk layar kecil. Sidebar saat ini tersembunyi di bawah breakpoint `lg` tanpa navigasi pengganti; sediakan menu mobile dan pastikan tabel tetap mudah digunakan.
6. Perjelas grafik dengan label periode, legenda, dan nilai. Samakan gaya hover, focus keyboard, loading, empty state, dan error state di semua halaman.
7. Pertahankan animasi yang singkat dan halus serta dukungan `prefers-reduced-motion`; prioritaskan konsistensi dan feedback yang jelas daripada menambah efek dekoratif.

Folder utama:

- `src/app/`
- `src/components/`
- `src/app/globals.css`

## Shared API Contract

Response sukses:

```json
{
  "success": true,
  "data": {},
  "message": "Success"
}
```

Response gagal:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Input tidak valid"
  }
}
```

Endpoint MVP:

| Method | Endpoint | Kegunaan |
| --- | --- | --- |
| GET | `/api/ingredients` | Daftar bahan |
| POST | `/api/ingredients` | Tambah bahan |
| POST | `/api/auth/login` | Login dan membuat sesi |
| GET | `/api/auth/me` | Memeriksa sesi aktif |
| POST | `/api/auth/logout` | Mengakhiri sesi |
| GET | `/api/menu-items` | Daftar menu beserta resep bahan |
| POST | `/api/menu-items` | Tambah menu dan resep bahan |
| GET | `/api/suppliers` | Daftar supplier |
| GET | `/api/purchases` | Daftar pembelian dan status penerimaan |
| POST | `/api/purchases` | Membuat draft pembelian |
| POST | `/api/purchases/{id}/receive` | Menerima draft dan menambah stok |
| GET | `/api/transactions` | Riwayat transaksi |
| POST | `/api/transactions` | Membuat transaksi baru |
| GET | `/api/alerts` | Daftar stok rendah |
| POST | `/api/agent/analyze` | Menganalisis stok dan membuat rekomendasi pending |
| POST | `/api/agent/chat` | Mengirim percakapan uji ke Gemini tanpa akses data inventori |
| POST | `/api/agent/approve` | Mengedit, menyetujui, atau menolak rekomendasi |

Semua endpoint data memerlukan sesi login; hanya endpoint login, pemeriksaan sesi, dan logout yang publik. Cookie sesi bersifat `HttpOnly`, `SameSite=Lax`, dan `Secure` saat production. Pendaftaran publik tidak tersedia. Login memerlukan akun owner yang disiapkan lewat `.env` dan `npm run prisma:seed`.

Request `POST /api/auth/login` menggunakan JSON:

```json
{
  "email": "owner@example.com",
  "password": "password-yang-diatur-di-env"
}
```

Login mengembalikan cookie sesi selama tujuh hari. Browser mengirim cookie itu otomatis untuk API berikutnya; gunakan `GET /api/auth/me` untuk memastikan sesi aktif dan `POST /api/auth/logout` untuk mengakhirinya.

`POST /api/agent/chat` memerlukan sesi login dan menerima `messages` berupa 1–12 pesan ber-role `user` atau `assistant`, dengan pesan terakhir dari `user`. Endpoint ini menguji percakapan Gemini tanpa mengakses database inventori. Contoh body:

```json
{
  "messages": [
    { "role": "user", "content": "Hai, perkenalkan dirimu." }
  ]
}
```

Balasan ada di `data.message`; UI dapat mengirim riwayat percakapan sebelumnya bersama pesan terbaru.

`GET /api/alerts` menghitung peringatan dari stok bahan aktif: stok `0` atau kurang berstatus `OUT_OF_STOCK`; stok positif yang sama dengan atau di bawah batas minimum berstatus `LOW_STOCK`. Jika baris inventory belum ada, stok dihitung `0`. Endpoint ini tidak menyimpan alert ke tabel `stock_alerts`.

`GET /api/transactions` mengembalikan riwayat transaksi terbaru beserta item menu, kuantitas, harga satuan, dan subtotal item.

`POST /api/menu-items` membuat menu beserta resepnya secara atomik. Setiap resep harus berisi minimal satu bahan aktif; `ingredientId` dapat dikirim sebagai string dan `quantity` harus positif dengan maksimal tiga angka desimal. Jalankan `npm run prisma:seed` untuk menambahkan menu demo `DEMO-COFFEE-LATTE` beserta resepnya.

`POST /api/purchases` menyimpan pembelian berstatus `DRAFT` dan tidak mengubah stok. Setelah barang benar-benar diterima, panggil `POST /api/purchases/{id}/receive`; status, inventory, dan pergerakan stok `PURCHASE_IN` diperbarui dalam satu transaksi database. Penerimaan hanya dapat dilakukan sekali untuk setiap draft.

`POST /api/agent/analyze` saat ini menggunakan aturan deterministik: bahan aktif di bawah stok minimum direkomendasikan sebanyak selisih untuk kembali ke batas minimum. Bahan tanpa supplier aktif, tanpa harga beli, atau yang sudah ada dalam pembelian terbuka dilewati. Agent menyimpan rekomendasi sebagai pembelian `PENDING_APPROVAL`; belum ada stok yang berubah. Endpoint `POST /api/agent/approve` hanya dapat dipakai owner: `EDIT` memperbarui jumlah dan tetap menunggu, `APPROVE` mengubah status menjadi `DRAFT`, dan `REJECT` membatalkan rekomendasi. Stok baru bertambah setelah pembelian berstatus `DRAFT` diterima. Analisis ini belum memakai model LLM dan belum memenuhi persyaratan AI agent kompetisi dengan sendirinya.

Request `POST /api/transactions` menggunakan JSON:

```json
{
  "paymentMethod": "CASH",
  "items": [
    {
      "menuItemId": "1",
      "quantity": 2
    }
  ],
  "notes": "Pesanan demo"
}
```

Server mengambil harga dari menu, menghitung kebutuhan bahan berdasarkan resep, lalu memperbarui stok dan mencatat `SALE_OUT` secara atomik. Transaksi ditolak jika menu tidak aktif/tidak ditemukan, resep belum tersedia, bahan resep tidak aktif, atau stok tidak cukup. Kegagalan membatalkan seluruh perubahan transaksi dan stok.

Request `POST /api/ingredients` menggunakan JSON:

```json
{
  "sku": "DEMO-TEA-MATCHA",
  "name": "Bubuk Matcha",
  "unit": "kg",
  "categoryId": "4",
  "supplierId": "1",
  "minimumStock": 1.5,
  "purchasePrice": 85000,
  "initialQuantity": 2
}
```

`sku`, `name`, dan `unit` wajib diisi. ID kategori dan supplier bersifat opsional; angka stok dan harga default ke `0`. Jika `initialQuantity` lebih dari `0`, API juga mencatat pergerakan stok awal.

Nama enum yang disepakati:

- Jenis transaksi: `IN`, `OUT`
- Status transaksi: `PENDING`, `APPROVED`, `REJECTED`, `COMPLETED`
- Status approval: `PENDING`, `APPROVED`, `REJECTED`, `EDITED`

## Human-in-the-Loop Flow

Alur MVP yang wajib dijalankan:

1. Pengguna membuka dashboard dan melihat stok rendah.
2. Agen membaca data bahan, stok minimum, riwayat transaksi, dan supplier.
3. Agen menghasilkan rekomendasi pembelian sebagai draft.
4. Frontend menampilkan bahan, jumlah, alasan, dan supplier.
5. Pengguna memilih **Setujui**, **Edit**, atau **Tolak**.
6. Agen hanya dapat membuat transaksi permanen setelah approval `APPROVED`.
7. Perubahan stok, riwayat transaksi, dan pesan hasil ditampilkan ke pengguna.

Agen tidak boleh mengubah stok, membuat pembelian permanen, atau memicu aksi eksternal berisiko tanpa approval manusia.

## Usage Example

Contoh alur API:

```text
GET /api/alerts
POST /api/agent/analyze
POST /api/agent/approve
POST /api/transactions
GET /api/transactions
```

Gunakan data sintetis dari seeder untuk demonstrasi. Jangan gunakan data pribadi atau produksi.

## Available Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run prisma:validate
npm run prisma:generate
npm run prisma:seed
```

## Demo Credentials

Tambahkan akun demo beserta kredensial pada pengumpulan final. Demo credentials tidak boleh berisi kredensial database atau secret pihak ketiga.

## Competition Deliverables

Karya kompetisi harus disiapkan bersama:

- README dan repositori publik.
- Live deployment aktif.
- Proposal teknis.
- Poster berformat 1080x1350 px.
- Video demonstrasi 90 detik sampai 3 menit.
- Surat pernyataan orisinalitas.
- Video cadangan versi aplikasi yang dibekukan.
- Pitch deck untuk tahap final.

## License & Acknowledgments

Lisensi rilis perlu ditetapkan sebelum publikasi. Sampai lisensi dipilih, proyek ini dianggap sebagai karya tim untuk pengembangan kompetisi dan tidak otomatis dapat digunakan kembali.

Acknowledgments:

- Next.js, React, Tailwind CSS, Prisma, dan ekosistem open-source yang digunakan.
- Tech League 2026 Software Development — Agentic Era: Human-AI Collaboration in the Digital Economy.
