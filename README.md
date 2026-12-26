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
- Chat AI pelanggan dengan balasan Gemini streaming dan rekomendasi dari katalog menu.
- Endpoint uji Gemini admin yang tidak mengakses database inventori.
- Tes integrasi memakai fixture sintetis pada database khusus yang terisolasi.

## Access Control

- `OWNER` dapat mengakses seluruh data operasional dan keuangan, mengelola supplier dan bahan baku, menganalisis stok melalui AI, serta menyetujui atau menolak rekomendasi pembelian.
- `STAFF` dapat mengakses data operasional yang diperlukan dan membuat pembelian berstatus `DRAFT`.
- Pembatasan dibuat di Route Handler dan service, bukan hanya pada UI. Staff tidak boleh menerima pembelian atau meninjau rekomendasi AI.
- Data supplier sensitif, harga beli bahan, subtotal pembelian, dan nilai keuangan disembunyikan dari serializer staff.
- Detail kontak supplier dan seluruh mutasi supplier, bahan baku, serta menu hanya tersedia untuk owner.
- Supplier dan menu dengan histori direferensikan akan dinonaktifkan saat DELETE; bahan baku selalu dinonaktifkan untuk mempertahankan relasi stok dan histori.
- Menu yang memiliki histori transaksi mempertahankan SKU dan nama yang tercatat melalui relasi; harga transaksi lama disimpan sebagai snapshot.

## AI Request Limits

- Admin chat dibatasi 10 request per pengguna setiap 60 detik; analisis stok dibatasi 3 request per owner setiap 60 detik.
- Chat pelanggan dibatasi 10 request per IP setiap 60 detik. Nilai IP berasal dari `x-real-ip` atau elemen terakhir `x-forwarded-for`; reverse proxy production harus menulis ulang header tersebut dan tidak meneruskan nilai client yang tidak tepercaya.
- Counter disimpan secara atomik di tabel `api_rate_limits`, sehingga dibagi lintas instance aplikasi. Migration tabel diterapkan melalui `prisma migrate deploy`.
- Pesan chat dibatasi hingga 12 pesan, 2.000 karakter per pesan, dan 8.000 karakter per percakapan. Limit yang terlampaui mengembalikan HTTP 429 dan header `Retry-After`.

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
Untuk fitur Gemini, buat API key di Google AI Studio dan simpan hanya di `.env` lokal pada `GOOGLE_GENERATIVE_AI_API_KEY`. Jangan kirim atau commit key tersebut. Key ini dipakai untuk chat dan analisis AI admin serta chat AI pelanggan. Asisten admin memakai snapshot operasional; chat pelanggan hanya menggunakan katalog menu statis. Jangan masukkan informasi pribadi ke chat.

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

   Untuk menambahkan katalog awal sekitar 20 menu kopi, non-kopi, makanan, snack, dan dessert:

   ```bash
   npm run prisma:seed-menu
   ```

   Seeder katalog membuat bahan dan resep dengan stok awal 0. Harga jual dan resep adalah perkiraan yang harus disesuaikan sebelum operasional. Seeder hanya menambahkan SKU yang belum ada dan aman dijalankan ulang tanpa mengubah stok atau menu yang sudah ada.

7. Jalankan aplikasi:

   ```bash
   npm run dev
   ```

8. Buka `http://localhost:3000`. Halaman admin membaca data operasional dari database dan menampilkan empty state jika belum ada record; katalog customer tetap statis.

### Mencoba AI admin

1. Login ke aplikasi dan buka [`http://localhost:3000/assistant`](http://localhost:3000/assistant).
2. Tanyakan tentang stok, pemakaian bahan, penjualan, atau pembelian terbuka. Jawaban dikirim bertahap; indikator **AI sedang membalas...** tampil selama model menyiapkan jawaban.
3. Untuk analisis stok dan pembuatan rekomendasi, gunakan tombol **Analisis stok** lalu konfirmasi tindakan tersebut. Rekomendasi yang dibuat berstatus menunggu persetujuan owner dan tidak langsung mengubah stok.

Aturan chat admin: jawab dengan bahasa pesan terbaru (default Bahasa Indonesia), gunakan snapshot database untuk fakta operasional, dan nyatakan dengan jelas bila informasi tidak tersedia. Asisten tidak boleh mengarang stok, harga, supplier, waktu pengiriman, atau penjualan. Chat hanya menjelaskan dan menyarankan; chat tidak membuat atau menyetujui pembelian dan tidak mengubah stok. Riwayat percakapan hanya disimpan selama halaman terbuka.

Instruksi tersebut membatasi perilaku model; pembatasan perubahan data chat juga diterapkan di backend karena endpoint chat tidak menyediakan tool tulis. Aksi analisis stok terpisah dan hanya dapat dijalankan oleh owner di sisi server. Staff dapat menggunakan chat operasional dan melihat snapshot stok tanpa data harga atau supplier; pembuatan rekomendasi hanya tersedia sebagai tool owner. Persetujuan atau penolakan rekomendasi tetap melalui endpoint owner-only.

### Mencoba chat AI pelanggan

1. Pastikan `GOOGLE_GENERATIVE_AI_API_KEY` sudah diisi di `.env`. `GEMINI_MODEL` bersifat opsional; jika tidak diisi, aplikasi memakai `gemini-helium`.
2. Jalankan aplikasi dengan `npm run dev`, lalu buka [`http://localhost:3000/shop/chat`](http://localhost:3000/shop/chat).
3. Pilih salah satu saran atau kirim pertanyaan sendiri, misalnya: “Rekomendasikan minuman dingin yang tidak terlalu manis.”
4. Balasan muncul bertahap saat Gemini mengirim teks. Waktu sampai token pertama tetap bergantung pada respons Gemini dan koneksi internet. Tekan **Hentikan** jika ingin membatalkan generasi; **Chat baru** menghapus percakapan yang tampil.

Chat pelanggan tidak memerlukan sesi admin, tetapi tetap memerlukan koneksi ke Gemini dan memakai kuota API. Asisten hanya mengetahui katalog menu statis; ia tidak dapat memeriksa stok langsung, membuat pesanan, atau mengakses database. Jika muncul pesan konfigurasi AI, periksa API key lalu mulai ulang server. Jika kuota dibatasi, tunggu sebentar sebelum mencoba lagi; jika provider gagal, periksa `GEMINI_MODEL` dan koneksi server.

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
2. Menyiapkan seed kategori referensi dan akun owner opsional.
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

- **Menggunakan database:** dashboard, inventaris, bahan, pemasok, transaksi, pembelian, peringatan stok, laporan, dan katalog menu admin. Halaman daftar dan detail menampilkan empty state jika database belum memiliki record.
- **Data katalog awal opsional:** `npm run prisma:seed` hanya menyiapkan kategori referensi dan akun owner opsional. `npm run prisma:seed-menu` menambahkan 20 menu beserta bahan dan resep perkiraan ke database admin, dengan stok bahan 0. Katalog menu customer tetap statis dan belum membaca katalog database.
- **Admin AI:** halaman `/assistant` memakai alur chat streaming dengan snapshot stok, pemakaian, penjualan, dan pembelian terbuka dari database. Rekomendasi pembelian hanya dibuat setelah konfirmasi dan tetap menunggu persetujuan owner; riwayat chat hanya disimpan selama halaman terbuka.
- **Customer:** katalog menu dan keranjang/favorit lokal tetap tersedia; chat AI memakai katalog statis. Checkout, akun, dan riwayat pesanan belum terhubung ke backend.
- **Belum tersedia sebagai alur database:** pengaturan, riwayat/run Assistant yang persisten, dan penyesuaian stok. Halaman tersebut tidak lagi menampilkan angka contoh; masing-masing menyatakan bahwa data atau operasinya belum tersedia.

Prioritas perbaikan UI admin untuk handoff:

1. Sambungkan form tambah/edit dan tindakan stok ke endpoint database; jangan simpan perubahan admin hanya di browser.
2. Lengkapi endpoint untuk penyesuaian stok, edit/nonaktifkan bahan dan pemasok, serta pengaturan yang memang dibutuhkan.
3. Tambahkan pencatatan riwayat untuk aktivitas dan run Assistant jika halaman tersebut akan dipakai.
4. Pertahankan empty/loading/error state, navigasi layar kecil, dan aksesibilitas kontrol setelah alur database dilengkapi.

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
| GET | `/api/dashboard` | Ringkasan inventaris, penjualan, pemakaian, pembelian terbuka, dan transaksi terbaru |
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
| POST | `/api/agent/chat` | Chat admin streaming dengan snapshot data operasional |
| POST | `/api/shop/chat` | Chat Gemini streaming untuk pelanggan, memakai katalog menu statis |
| POST | `/api/agent/approve` | Mengedit, menyetujui, atau menolak rekomendasi |

Endpoint inventori dan admin memerlukan sesi login. Endpoint chat pelanggan `/api/shop/chat` tidak memerlukan sesi admin; endpoint ini dibatasi 10 pesan per menit per alamat IP pada tiap instance server dan hanya menggunakan katalog menu statis. Endpoint autentikasi untuk login, pemeriksaan sesi, dan logout juga dapat dipanggil tanpa sesi. Cookie sesi bersifat `HttpOnly`, `SameSite=Lax`, dan `Secure` saat production. Pendaftaran publik tidak tersedia. Login memerlukan akun owner yang disiapkan lewat `.env` dan `npm run prisma:seed`.

Request `POST /api/auth/login` menggunakan JSON:

```json
{
  "email": "owner@example.com",
  "password": "password-yang-diatur-di-env"
}
```

Login mengembalikan cookie sesi selama tujuh hari. Browser mengirim cookie itu otomatis untuk API berikutnya; gunakan `GET /api/auth/me` untuk memastikan sesi aktif dan `POST /api/auth/logout` untuk mengakhirinya.

`POST /api/agent/chat` memerlukan sesi login dan menerima `messages` berupa 1–12 pesan ber-role `user` atau `assistant`, dengan pesan terakhir dari `user`. Endpoint mengirim snapshot database terbaru (maksimal 100 bahan, ringkasan pemakaian, penjualan, dan pembelian terbuka) ke Gemini, lalu mengembalikan balasan `text/plain` secara streaming. Instruksi model mengharuskan jawaban mengikuti bahasa pengguna, memakai snapshot saja untuk fakta operasional, menyebutkan data yang tidak tersedia, dan tidak mengarang stok, harga, supplier, waktu pengiriman, atau penjualan. Endpoint chat tidak menyediakan tool yang dapat menulis data; chat tidak mengubah stok maupun membuat atau menyetujui pembelian. Contoh body:

```json
{
  "messages": [
    { "role": "user", "content": "Hai, perkenalkan dirimu." }
  ]
}
```

UI dapat mengirim riwayat percakapan sebelumnya bersama pesan terbaru. Pembuatan rekomendasi pembelian terpisah melalui `POST /api/agent/analyze` dan memerlukan tindakan konfirmasi di UI; hasilnya berstatus menunggu persetujuan owner.

`POST /api/shop/chat` menerima riwayat `messages` dan `locale` (`en` atau `id`). Berbeda dari respons JSON API lainnya, endpoint ini mengembalikan teks `text/plain` secara streaming agar UI dapat menampilkan potongan balasan saat tersedia. Endpoint memakai katalog menu statis, tidak membaca data stok/database, dan tidak membuat pesanan. Konfigurasi `GOOGLE_GENERATIVE_AI_API_KEY` tetap diperlukan.

`GET /api/alerts` menghitung peringatan dari stok bahan aktif: stok `0` atau kurang berstatus `OUT_OF_STOCK`; stok positif yang sama dengan atau di bawah batas minimum berstatus `LOW_STOCK`. Jika baris inventory belum ada, stok dihitung `0`. Endpoint ini tidak menyimpan alert ke tabel `stock_alerts`.

`GET /api/dashboard` memerlukan sesi login dan mengembalikan ringkasan dari database untuk dashboard admin. Rentang hari kalender memakai zona waktu `Asia/Jakarta`: penjualan harian untuk hari ini dan enam hari sebelumnya, serta rata-rata pemakaian bahan dari pergerakan `SALE_OUT` selama 14 hari. Bahan kritis ditentukan dari estimasi persediaan paling lama dua hari; nilai uang dikirim sebagai string desimal. Endpoint ini hanya membaca data.

`GET /api/transactions` mengembalikan riwayat transaksi terbaru beserta item menu, kuantitas, harga satuan, dan subtotal item.

`POST /api/menu-items` membuat menu beserta resepnya secara atomik. Setiap resep harus berisi minimal satu bahan aktif; `ingredientId` dapat dikirim sebagai string dan `quantity` harus positif dengan maksimal tiga angka desimal. `npm run prisma:seed` hanya menyiapkan kategori referensi dan akun owner opsional; seed tidak membuat bahan, pemasok, menu, transaksi, atau pembelian demo.

`POST /api/purchases` menyimpan pembelian berstatus `DRAFT` dan tidak mengubah stok. Setelah barang benar-benar diterima, panggil `POST /api/purchases/{id}/receive`; status, inventory, dan pergerakan stok `PURCHASE_IN` diperbarui dalam satu transaksi database. Penerimaan hanya dapat dilakukan sekali untuk setiap draft.

`POST /api/agent/analyze` memakai Gemini untuk membuat ringkasan berdasarkan satu pemanggilan tool baca-saja `get_stock_snapshot`. Pembuatan rekomendasinya tetap deterministik: bahan aktif di bawah stok minimum direkomendasikan sebanyak selisih untuk kembali ke batas minimum. Bahan tanpa supplier aktif, tanpa harga beli, atau yang sudah ada dalam pembelian terbuka dilewati. Agent menyimpan rekomendasi sebagai pembelian `PENDING_APPROVAL`; belum ada stok yang berubah. Di UI, tindakan ini memerlukan konfirmasi. Namun endpoint saat ini hanya memeriksa sesi login, belum memverifikasi konfirmasi di server atau membatasi tindakan analisis ke owner. Endpoint `POST /api/agent/approve` hanya dapat dipakai owner: `EDIT` memperbarui jumlah dan tetap menunggu, `APPROVE` mengubah status menjadi `DRAFT`, dan `REJECT` membatalkan rekomendasi. Stok baru bertambah setelah pembelian berstatus `DRAFT` diterima.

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
  "notes": "Pesanan pelanggan"
}
```

Server mengambil harga dari menu, menghitung kebutuhan bahan berdasarkan resep, lalu memperbarui stok dan mencatat `SALE_OUT` secara atomik. Transaksi ditolak jika menu tidak aktif/tidak ditemukan, resep belum tersedia, bahan resep tidak aktif, atau stok tidak cukup. Kegagalan membatalkan seluruh perubahan transaksi dan stok.

Request `POST /api/ingredients` menggunakan JSON:

```json
{
  "sku": "ING-MATCHA-001",
  "name": "Bubuk Matcha",
  "unit": "kg",
  "categoryId": null,
  "supplierId": null,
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

Seeder tidak membuat data operasional. Untuk demonstrasi, masukkan data ke database pengembangan secara manual dan jangan gunakan data pribadi atau produksi.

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
