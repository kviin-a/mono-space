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

- `OWNER` dapat mengakses seluruh data operasional dan keuangan, mengelola supplier, bahan baku, dan menu, menganalisis stok melalui AI, serta menyetujui atau menolak rekomendasi pembelian.
- `STAFF` dapat membaca supplier, bahan baku, dan menu dengan data yang sesuai role, serta membuat pembelian berstatus `DRAFT`; seluruh mutasi supplier, bahan, dan menu hanya untuk `OWNER`.
- Pembatasan dibuat di Route Handler dan service, bukan hanya pada UI. Staff tidak boleh menerima pembelian atau meninjau rekomendasi AI.
- Data supplier sensitif, harga beli bahan, subtotal pembelian, dan nilai keuangan disembunyikan dari serializer staff.
- Detail kontak supplier hanya tersedia untuk owner. Supplier dengan relasi bahan atau pembelian dinonaktifkan saat DELETE; tanpa relasi, supplier dapat dihapus permanen.
- Bahan baku selalu dinonaktifkan saat DELETE untuk mempertahankan relasi inventory dan histori.
- Menu dengan transaksi terkait dinonaktifkan saat DELETE. SKU dan nama menu yang telah dipakai dalam transaksi tidak dapat diubah; menu tanpa histori dapat dihapus.
- Menu yang memiliki histori transaksi mempertahankan SKU dan nama yang tercatat melalui relasi; harga transaksi lama disimpan sebagai snapshot.

## AI Request Limits

- Admin chat dibatasi 10 request per pengguna setiap 60 detik; analisis stok dibatasi 3 request per owner setiap 60 detik.
- Chat pelanggan dibatasi 10 request per IP setiap 60 detik. Nilai IP berasal dari `x-real-ip` atau elemen terakhir `x-forwarded-for`; reverse proxy production harus menulis ulang header tersebut dan tidak meneruskan nilai client yang tidak tepercaya.
- Counter disimpan secara atomik di tabel `api_rate_limits`, sehingga dibagi lintas instance aplikasi. Limit tercapai mengembalikan HTTP 429 dan header `Retry-After`; jika storage limiter gagal, endpoint menolak request dengan HTTP 503.
- Pesan chat dibatasi hingga 12 pesan, 2.000 karakter per pesan, dan 8.000 karakter per percakapan.
- Sebelum deployment menerima traffic, jalankan `npx prisma migrate deploy` agar migration tabel limiter sudah diterapkan.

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
TRUSTED_PROXY_SHARED_SECRET=""
```

In production, set `APP_ORIGIN` to the public HTTPS origin. Set
`TRUSTED_PROXY_SHARED_SECRET` only when a trusted reverse proxy or hosting
platform overwrites `X-Mono-Space-Client-IP` and
`X-Mono-Space-Proxy-Secret`. If the secret is not configured, forwarded IP
headers are ignored and IP-based limiter protection uses an unknown subject
fallback. This is a fail-conservative tradeoff: configure trusted proxy headers
before exposing the public chat and login endpoints.

Reverse proxy deployment requirements:

- Remove incoming `X-Mono-Space-Client-IP`, `X-Mono-Space-Proxy-Secret`,
  `X-Real-IP`, and `X-Forwarded-For` headers, then set the client IP and proxy
  secret using the provider's trusted proxy configuration.
- Set `X-Mono-Space-Client-IP` to exactly one validated IPv4 or IPv6 address.
- Set `X-Mono-Space-Proxy-Secret` to the exact value of
  `TRUSTED_PROXY_SHARED_SECRET`.
- Do not expose the application directly around the proxy.
- Platform hosting can set the same headers at its managed proxy boundary if
  the platform supports header replacement. If it does not, leave trusted proxy
  mode disabled and do not assume forwarded headers are trustworthy.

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

Sebelum versi aplikasi yang memakai rate limiter menerima traffic production, terapkan migration terbaru ke database dengan `npx prisma migrate deploy`. Endpoint AI gagal-tertutup dengan HTTP 503 jika tabel limiter belum tersedia.

### Mencoba AI admin

1. Login ke aplikasi dan buka [`http://localhost:3000/assistant`](http://localhost:3000/assistant).
2. Tanyakan tentang stok, pemakaian bahan, penjualan, atau pembelian terbuka. Jawaban dikirim bertahap; indikator **AI sedang membalas...** tampil selama model menyiapkan jawaban.
3. Untuk analisis stok dan pembuatan rekomendasi, gunakan tombol **Analisis stok** lalu konfirmasi tindakan tersebut. Rekomendasi yang dibuat berstatus menunggu persetujuan owner dan tidak langsung mengubah stok.

Aturan chat admin: jawab dengan bahasa pesan terbaru (default Bahasa Indonesia), gunakan snapshot database untuk fakta operasional, dan nyatakan dengan jelas bila informasi tidak tersedia. Asisten tidak boleh mengarang stok, harga, supplier, waktu pengiriman, atau penjualan. Chat hanya menjelaskan dan menyarankan; chat tidak membuat atau menyetujui pembelian dan tidak mengubah stok. Riwayat percakapan hanya disimpan selama halaman terbuka.

Instruksi tersebut membatasi perilaku model; pembatasan perubahan data chat juga diterapkan di backend karena endpoint chat tidak menyediakan tool tulis. Aksi analisis stok terpisah hanya dapat dijalankan OWNER, dengan pemeriksaan role di server. Konfirmasi di UI adalah bagian dari alur penggunaan, bukan mekanisme otorisasi server. Staff dapat menggunakan chat operasional dan melihat snapshot stok tanpa data harga atau supplier; pembuatan rekomendasi hanya tersedia sebagai tool owner. Persetujuan atau penolakan rekomendasi tetap melalui endpoint owner-only.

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

Tes integrasi memakai database terpisah. Buat database bernama `mono_space_test`, lalu buat `.env.test.local` dengan `DATABASE_URL` yang menunjuk ke database tersebut. Jangan gunakan database demo atau production. Runner memeriksa suffix `_test` dan menolak URL yang sama dengan database di `.env`.

Jalankan tes integrasi:

```bash
npm run test:integration
```

Perintah tersebut menerapkan migration yang tertunda hanya ke database tes, lalu menjalankan purchase workflow, dashboard, dan backend hardening tests. Hardening tests memeriksa update supplier/bahan/menu oleh OWNER, penolakan mutasi STAFF pada service, atribusi `created_by` untuk transaksi/pembelian/pergerakan stok termasuk stok awal, filter status aktif, penolakan data nonaktif pada transaksi baru, batas body chat tanpa `Content-Length`, pembelian STAFF tetap DRAFT, akses review/receive STAFF ditolak, serta response HTTP 429 dan limiter yang atomik saat request bersamaan. Fixture dibuat dengan suffix unik dan dibersihkan setelah tes.

Catatan cakupan: integration tests saat ini memanggil service/database secara langsung; tes belum menjalankan semua Route Handler melalui HTTP dengan cookie sesi autentikasi nyata. Karena itu, belum ada verifikasi HTTP-level lengkap untuk kombinasi 401 tanpa sesi dan 403 STAFF pada setiap endpoint mutasi.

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
2. Sambungkan form edit/nonaktifkan bahan, supplier, dan menu ke endpoint yang sudah tersedia; endpoint khusus penyesuaian stok dan pengaturan masih perlu dibuat jika dibutuhkan.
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
| POST | `/api/auth/login` | Login dan membuat sesi |
| GET | `/api/auth/me` | Memeriksa sesi aktif |
| POST | `/api/auth/logout` | Mengakhiri sesi |
| GET | `/api/dashboard` | Ringkasan inventaris, penjualan, pemakaian, pembelian terbuka, dan transaksi terbaru |
| GET | `/api/ingredients` | Daftar bahan sesuai role |
| POST | `/api/ingredients` | Tambah bahan (OWNER) |
| PUT | `/api/ingredients/{id}` | Memperbarui data bahan tanpa mengubah stok (OWNER) |
| DELETE | `/api/ingredients/{id}` | Menonaktifkan bahan dan mempertahankan histori (OWNER) |
| GET | `/api/menu-items` | Daftar menu beserta resep bahan |
| POST | `/api/menu-items` | Tambah menu dan resep bahan (OWNER) |
| PUT | `/api/menu-items/{id}` | Mengganti data menu dan resep (OWNER) |
| PATCH | `/api/menu-items/{id}` | Memperbarui sebagian data menu/resep (OWNER) |
| DELETE | `/api/menu-items/{id}` | Menghapus menu tanpa histori atau menonaktifkan menu berhistori (OWNER) |
| GET | `/api/suppliers` | Daftar supplier dengan data sesuai role |
| POST | `/api/suppliers` | Tambah supplier (OWNER) |
| PUT | `/api/suppliers/{id}` | Memperbarui supplier (OWNER) |
| DELETE | `/api/suppliers/{id}` | Menghapus supplier tanpa relasi atau menonaktifkan supplier berelasi (OWNER) |
| GET | `/api/purchases` | Daftar pembelian dan status penerimaan |
| POST | `/api/purchases` | Membuat draft pembelian (OWNER/STAFF) |
| POST | `/api/purchases/{id}/receive` | Menerima draft dan menambah stok (OWNER) |
| GET | `/api/transactions` | Riwayat transaksi |
| POST | `/api/transactions` | Membuat transaksi baru |
| GET | `/api/alerts` | Daftar stok rendah |
| POST | `/api/agent/analyze` | Menganalisis stok dan membuat rekomendasi pending (OWNER) |
| POST | `/api/agent/chat` | Chat admin streaming dengan snapshot data operasional |
| POST | `/api/shop/chat` | Chat Gemini streaming untuk pelanggan, memakai katalog menu statis |
| POST | `/api/agent/approve` | Mengedit, menyetujui, atau menolak rekomendasi |

Endpoint inventori dan admin memerlukan sesi login; seluruh route mutasi yang tercantum menegakkan role di server. Endpoint chat pelanggan `/api/shop/chat` tidak memerlukan sesi admin, hanya memakai katalog menu statis, dan dibatasi 10 request per menit per IP. Chat admin dibatasi 10 request per menit per pengguna dan analisis owner dibatasi 3 request per menit per pengguna. Counter disimpan di database bersama antar-instance. Limit tercapai menghasilkan HTTP 429; kegagalan storage limiter menghasilkan HTTP 503.

IP pelanggan dibaca dari `x-real-ip` atau elemen terakhir `x-forwarded-for`. Reverse proxy production wajib menulis ulang/menetapkan header ini dari koneksi yang dipercaya, bukan meneruskan nilai header arbitrer dari client. Jalankan migration `api_rate_limits` dengan `npx prisma migrate deploy` sebelum versi baru menerima traffic.

Endpoint GET `/api/ingredients`, `/api/menu-items`, dan `/api/suppliers` menerima query `isActive=true`, `isActive=false`, atau `isActive=all`. Tanpa parameter (atau dengan `all`), perilaku lama dipertahankan dan semua status ditampilkan. Endpoint pembelian dan transaksi tetap menolak supplier, bahan, menu, atau resep bahan nonaktif untuk transaksi baru.

Endpoint autentikasi untuk login, pemeriksaan sesi, dan logout juga dapat dipanggil tanpa sesi. Cookie sesi bersifat `HttpOnly`, `SameSite=Lax`, dan `Secure` saat production. Pendaftaran publik tidak tersedia. Login memerlukan akun owner yang disiapkan lewat `.env` dan `npm run prisma:seed`.

Request `POST /api/auth/login` menggunakan JSON:

```json
{
  "email": "owner@example.com",
  "password": "password-yang-diatur-di-env"
}
```

Login mengembalikan cookie sesi selama tujuh hari. Browser mengirim cookie itu otomatis untuk API berikutnya; gunakan `GET /api/auth/me` untuk memastikan sesi aktif dan `POST /api/auth/logout` untuk mengakhirinya.

`POST /api/agent/chat` memerlukan sesi login dan menerima `messages` berupa 1–12 pesan ber-role `user` atau `assistant`, dengan pesan terakhir dari `user`. Body dibatasi 40.000 byte saat dibaca dari stream, termasuk bila request tidak mengirim `Content-Length`; body lebih besar menghasilkan HTTP 413. Endpoint menggunakan tool baca-saja untuk mengambil fakta operasional sesuai role, lalu mengembalikan balasan `text/plain` secara streaming. Instruksi model mengharuskan jawaban mengikuti bahasa pengguna, memakai data tool saja untuk fakta operasional, menyebutkan data yang tidak tersedia, dan tidak mengarang stok, harga, supplier, waktu pengiriman, atau penjualan. Endpoint dibatasi 10 request per menit per pengguna dan tidak menyediakan tool yang dapat menulis data; chat tidak mengubah stok maupun membuat atau menyetujui pembelian. Jika limit tercapai, endpoint mengembalikan HTTP 429; jika limiter tidak tersedia, endpoint mengembalikan HTTP 503. Contoh body:

```json
{
  "messages": [
    { "role": "user", "content": "Hai, perkenalkan dirimu." }
  ]
}
```

UI dapat mengirim riwayat percakapan sebelumnya bersama pesan terbaru. Pembuatan rekomendasi pembelian terpisah melalui `POST /api/agent/analyze` dan memerlukan tindakan konfirmasi di UI; hasilnya berstatus menunggu persetujuan owner.

`POST /api/shop/chat` menerima riwayat `messages` dan `locale` (`en` atau `id`). Body dibatasi 40.000 byte saat dibaca dari stream, termasuk bila request tidak mengirim `Content-Length`; body lebih besar menghasilkan HTTP 413. Berbeda dari respons JSON API lainnya, endpoint ini mengembalikan teks `text/plain` secara streaming agar UI dapat menampilkan potongan balasan saat tersedia. Endpoint memakai katalog menu statis, tidak membaca data stok/database, dan tidak membuat pesanan. Batasnya 10 request per menit per IP, dengan HTTP 429 saat limit tercapai dan HTTP 503 jika limiter database tidak tersedia. Konfigurasi `GOOGLE_GENERATIVE_AI_API_KEY` tetap diperlukan; API key hanya digunakan server.

`GET /api/alerts` menghitung peringatan dari stok bahan aktif: stok `0` atau kurang berstatus `OUT_OF_STOCK`; stok positif yang sama dengan atau di bawah batas minimum berstatus `LOW_STOCK`. Jika baris inventory belum ada, stok dihitung `0`. Endpoint ini tidak menyimpan alert ke tabel `stock_alerts`.

`GET /api/dashboard` memerlukan sesi login dan mengembalikan ringkasan dari database untuk dashboard admin sesuai role. Rentang hari kalender memakai zona waktu `Asia/Jakarta`: penjualan harian untuk hari ini dan enam hari sebelumnya, serta rata-rata pemakaian bahan dari pergerakan `SALE_OUT` selama 14 hari. Bahan kritis ditentukan dari estimasi persediaan paling lama dua hari. OWNER menerima nilai keuangan sebagai string desimal; nilai tersebut dihilangkan untuk STAFF. Endpoint ini hanya membaca data.

`GET /api/transactions` mengembalikan riwayat terbaru dan item menu. OWNER juga menerima total, harga satuan, dan subtotal; serializer STAFF menyembunyikan nilai-nilai keuangan tersebut. Transaksi baru menyimpan pengguna terautentikasi pada `transactions.created_by`, dan penurunan stok serta pergerakan `SALE_OUT` dicatat bersama transaksi dalam satu transaksi database.

Mutasi `/api/menu-items` hanya dapat dilakukan OWNER. POST membuat menu beserta resep secara atomik; setiap resep harus berisi minimal satu bahan aktif dan quantity positif dengan maksimal tiga angka desimal. PUT mengganti data lengkap, sedangkan PATCH menerima perubahan sebagian; penggantian resep berlangsung dalam transaksi database. Transaksi lama menyimpan harga saat penjualan. Untuk menjaga nama/SKU historis, keduanya tidak dapat diubah bila menu sudah memiliki transaksi; DELETE menonaktifkan menu tersebut. `npm run prisma:seed` hanya menyiapkan kategori referensi dan akun owner opsional; seed tidak membuat bahan, pemasok, menu, transaksi, atau pembelian demo.

Mutasi `/api/suppliers` dan `/api/ingredients` juga hanya dapat dilakukan OWNER. Supplier yang masih direferensikan bahan atau pembelian dinonaktifkan saat DELETE agar relasi histori tetap ada. Bahan baku dinonaktifkan dan tidak dihapus permanen; UPDATE-nya tidak mengubah kuantitas stok. STAFF hanya dapat membaca endpoint GET dengan data yang dibatasi role.

`POST /api/purchases` menyimpan pembelian berstatus `DRAFT` dan tidak mengubah stok, serta menyimpan pengguna terautentikasi pada `purchases.created_by`. Setelah barang benar-benar diterima, panggil `POST /api/purchases/{id}/receive`; status, inventory, dan pergerakan stok `PURCHASE_IN` (dengan pelaku pada `stock_movements.created_by`) diperbarui dalam satu transaksi database. Penerimaan hanya dapat dilakukan sekali untuk setiap draft. Pembuatan bahan dengan stok awal juga menyimpan pelaku pada pergerakan stok awal.

`POST /api/agent/analyze` hanya dapat diakses OWNER; STAFF ditolak di server dengan HTTP 403. Endpoint memakai Gemini untuk merangkum snapshot stok dan pratinjau rekomendasi. Pembuatan rekomendasi tetap deterministik: bahan aktif di bawah stok minimum direkomendasikan sebanyak selisih untuk kembali ke batas minimum. Bahan tanpa supplier aktif, tanpa harga beli, atau yang sudah ada dalam pembelian terbuka dilewati. Jika ada rekomendasi yang valid, agent dapat menyimpannya sebagai pembelian `PENDING_APPROVAL`; stok belum berubah. Tombol konfirmasi di UI memulai alur ini, tetapi konfirmasi tersebut bukan syarat tambahan yang diverifikasi server; otorisasi server tetap berdasarkan role OWNER. Endpoint ini dibatasi 3 request per menit per pengguna. Endpoint `POST /api/agent/approve` juga hanya dapat dipakai owner: `EDIT` memperbarui jumlah dan tetap menunggu, `APPROVE` mengubah status menjadi `DRAFT`, dan `REJECT` membatalkan rekomendasi. Stok baru bertambah setelah pembelian berstatus `DRAFT` diterima.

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

`sku`, `name`, dan `unit` wajib diisi. ID kategori dan supplier bersifat opsional; angka stok awal dan harga default ke `0`. Endpoint mutasi bahan hanya untuk OWNER. `PUT /api/ingredients/{id}` memvalidasi SKU, kategori, supplier, minimum stock, dan purchase price; payload update tidak menerima `initialQuantity` atau quantity inventory. DELETE menonaktifkan bahan sehingga relasi resep, inventory, pergerakan stok, dan pembelian tetap tersimpan.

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
