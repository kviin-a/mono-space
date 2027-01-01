# Audit Ulang Mono Space — Tech League Software Development 2026/27

Tanggal audit: 2 Januari 2027  
Commit lokal: `2752ce2` (`fix(tsconfig): remove unnecessary paths from include section`)  
Repository: `kviin-a/mono-space`

Sumber resmi yang dipakai: `software-development.pdf`, Guidebook Tech League 2026,
halaman 7, 15–24, dan 29. PDF ini adalah sumber resmi yang dilampirkan pengguna.

## Batas audit

Audit ini memakai ketentuan resmi dari PDF Guidebook:

- Tema Software Development: beyond text generation, tool calling/action execution,
  reasoning/task decomposition, dan human-in-the-loop.
- Ketentuan karya Preliminary: produk interaktif utuh, workflow otonom berbasis
  tool calling, approval gate, repository publik, live deployment, proposal,
  poster, surat orisinalitas, dan video.
- Rubrik Preliminary dan Final resmi.
- Deliverable repository/live app/video/poster/proposal/orisinalitas.

Checklist modul aplikasi OWNER/STAFF, inventory/sales/purchase/AI tetap memakai
checklist eksplisit yang diberikan pengguna sebagai tolok ukur produk. Checklist
tersebut dipadukan dengan kriteria resmi Agentic AI dari Guidebook.

Status:

- **PASS** — bukti kode dan test mendukung klaim.
- **PARTIAL** — fondasi ada, tetapi bukti live/integration/persistensi/UI belum lengkap.
- **NOT IMPLEMENTED** — bukti repository tidak menunjukkan implementasi; untuk deliverable eksternal, berarti tidak ada bukti dalam repository.

## Ringkasan eksekutif

Mono Space **belum siap dinyatakan sepenuhnya memenuhi Agentic AI lomba**, tetapi fondasi teknisnya kuat.

Yang sudah terbukti:

- Login sesi dan identifikasi role OWNER/STAFF.
- RBAC server/service/API untuk mutasi sensitif.
- STAFF diblokir dari approval, edit rekomendasi, receipt, supplier/bahan/menu mutation.
- Inventory, sales, recipe consumption, stock movement, low stock, purchase draft, approval, receipt.
- Approval race protection, serializable transaction, preview stale check, idempotency sales.
- HTTP RBAC test nyata dengan cookie sesi, owner/staff, 401/403.
- Integration test database 46/46 dan HTTP RBAC 14/14.
- Unit test 118/118.
- Production build berhasil.

Yang belum terbukti:

- Live Gemini benar-benar melakukan tool calling untuk stock, sales, usage, preview, dan create recommendation.
- Reasoning/task decomposition terlihat sebagai run trace yang persisten/audit-able.
- Satu demo end-to-end live dari instruksi OWNER → tools → pending purchase → owner review → draft → receipt → stock increment.
- UI edit recommendation. API EDIT ada, tetapi approval UI hanya approve/reject.
- Persistensi run/tool trace. Console logging ada, tetapi Assistant activity/run pages kosong.
- Proposal teknis, poster, surat orisinalitas, live deployment link, dan video 90 detik–3 menit tidak dapat diverifikasi dari repository.
- Live deployment aktif sampai 19 Januari 2027 tidak dapat diverifikasi.
- README belum membuktikan seluruh sembilan elemen wajib repository:
  demo credentials dan license & acknowledgments belum terlihat.

## Checklist modul wajib

| Modul | Status | Bukti / alasan |
|---|---|---|
| Authentication: login dan identifikasi OWNER/STAFF | PASS | `src/lib/auth.ts`, login/logout/me, `user_sessions`, role enum OWNER/STAFF. HTTP tests login/cookie/expired session. |
| RBAC server/service/API | PASS | Route guards + service role checks + HTTP RBAC. Supplier/bahan/menu mutation OWNER-only; receive/approve/edit OWNER-only; STAFF purchase creation remains DRAFT. |
| Inventory: bahan, stok, riwayat transaksi | PASS | Prisma ingredients/inventory/stock_movements, ingredient service, inventory API/service, integration tests. |
| Sales: transaksi penjualan dan penggunaan bahan | PASS | `transaction.service.ts` menghitung recipe, mengurangi inventory atomik, membuat SALE_OUT movement. Integration test sale/rollback/concurrency/idempotency. |
| Stock monitoring: low stock dan kondisi persediaan | PASS | `stock-monitor.agent.ts`, dashboard, alerts API, low-stock snapshot. Daily usage 14-day window and reorder point. |
| AI reasoning: Agent menganalisis kondisi stok/kebutuhan | PARTIAL | Gemini instructions + tools + preview/recommendation rules. Tidak ada live Gemini integration test. |
| Task decomposition | PARTIAL | `update_plan` tool 2–6 steps, instructions meminta 3–5 step. Plan hanya state in-memory dan tidak persisten/audit-able. |
| Tool calling | PARTIAL | Tools stock/sales/usage/preview/create. Chat `streamText` + `onStepFinish`; analyze `generateText`. Live provider execution tidak diuji. |
| Human-in-the-loop | PARTIAL | API OWNER edit/approve/reject; service race protection. UI approval hanya approve/reject, belum ada edit UI. |
| End-to-end workflow | PARTIAL | Direct service integration membuktikan pending → approve → draft → receive → stock increment. Live AI analyze/create pending belum diuji dengan Gemini. |
| Purchase workflow | PASS | Create DRAFT, pending approval, approve/reject/edit, receive exactly once, stock increment/movement. Integration + HTTP tests. |
| Stock alert | PASS | Alerts API, dashboard, stock snapshot. Trigger rekomendasi dari low stock/preview. |
| Supplier management | PASS | Supplier CRUD/service/API/role restrictions. STAFF sensitive contact hidden. |
| Reports/history | PARTIAL | Reports/dashboard/purchase/transaction history ada. AI run/activity history tidak tersimpan. |
| Settings | NOT IMPLEMENTED | `/settings` menyatakan database belum tersedia. |
| Stock adjustment frontend | PARTIAL | API/service/DB adjustment ada dan integration test PASS; frontend adjustment page masih placeholder “not connected”. |
| Persistensi Assistant | PARTIAL | Conversation/messages persist in `ai_conversations`/`ai_messages`; run/tool traces tidak persist. |
| Checkout/order history customer | NOT IMPLEMENTED | Customer UI menyatakan online ordering/account/order history belum terhubung. |

## Kemampuan Agentic AI menurut Guidebook resmi

### 1. Bukan sekadar model/chatbot respons teks

**Status: PARTIAL**

Guidebook mensyaratkan sistem bukan sekadar prompt-response wrapper yang hanya
mengembalikan teks tanpa proses komputasi atau aksi lanjutan.

Bukti:

- Admin chat memakai tools baca-saja untuk stock/sales/usage.
- Analyze workflow memakai tools preview/create recommendation.
- Recommendation creation menulis PENDING_APPROVAL melalui database.
- Purchase/receive workflow mengubah status dan stock.

Gap:

- Live Gemini tool execution belum diuji.
- Fast paths stock snapshot/restock preview deterministik bypass Gemini,
  sehingga tidak membuktikan model mengirim tool call.

### 2. Instruksi dan reasoning

**Status: PARTIAL**

Bukti:

- `MONO_SPACE_AGENT_INSTRUCTIONS` meminta memahami tujuan, merencanakan multi-step, memakai tools, membedakan fakta/analisis/rekomendasi.
- `analyzeStockWithGemini` meminta plan 3–5 langkah, snapshot, preview, create pending, jelaskan temuan.
- `finalizeGeminiStockAnalysis` menolak hasil jika snapshot/preview belum dibaca atau recommendation creation tidak terjadi.

Gap:

- Tidak ada test live Gemini yang membuktikan model benar-benar mengikuti instruction/tool sequence.
- Reasoning text final tidak membuktikan internal chain-of-thought; yang dapat dibuktikan hanya plan/tool calls/output.
- Plan state tidak persisten.

### 3. Task decomposition

**Status: PARTIAL**

Bukti:

- Tool `update_plan` tersedia.
- Instruksi model meminta plan 3–5 langkah.
- Unit test tool availability/validation.

Gap:

- Plan hanya disimpan dalam `MonoSpaceAgentState` in-memory.
- Tidak ada run record/trace record untuk plan, tool call, tool result, approval, owner action.
- Tidak ada integration test yang membaca plan dari live Gemini.

### 4. Tool calling/action execution

**Status: PARTIAL**

Bukti:

- `get_stock_snapshot`
- `get_sales_by_day`
- `get_ingredient_usage`
- `preview_recommendations` OWNER-only
- `create_recommendations` OWNER-only + `allowRecommendationCreation`
- `update_plan`
- Chat `streamText` with tools + `onStepFinish`.
- Analyze `generateText` with tools.

Gap:

- Unit tests hanya memastikan tools tersedia dan guard create.
- Tidak ada live Gemini integration test untuk actual tool call sequence.
- `onStepFinish` hanya console log, bukan persisted audit.
- Chat fast paths stock snapshot/restock preview bypass Gemini; itu valid deterministik, tetapi bukan bukti Agent tool calling.

### 5. Human-in-the-loop

**Status: PARTIAL**

Bukti:

- AI create recommendation menghasilkan `PENDING_APPROVAL`.
- API `/api/agent/approve` OWNER-only.
- `reviewAgentPurchase` supports EDIT/APPROVE/REJECT.
- APPROVE changes pending → DRAFT, stock unchanged.
- REJECT changes pending → CANCELLED.
- EDIT recalculates quantity/line total/subtotal.
- Concurrent edit race protection tested.
- STAFF 403 tested HTTP.

Gap:

- Frontend approval page does not expose edit UI.
- Owner edit via API only.
- Approval UI only approve/reject, receive.
- No persisted approval history beyond `reviewed_by/reviewed_at` and current status.

### 6. End-to-end AI workflow

**Status: PARTIAL**

Bukti direct service:

- `getStockRecommendationPreview`
- `analyzeStockAndCreateRecommendations` creates PENDING_APPROVAL
- stale preview check
- `reviewAgentPurchase` approve
- `receivePurchase` increments inventory and creates PURCHASE_IN movement
- Integration test `purchase-workflow.test.ts` approves without stock change, receives exactly once, stock 1 → 3.5.

Gap:

- Live Gemini analyze route not tested.
- Actual live flow from OWNER instruction → model tool calls → pending purchase → UI review → receipt → stock increment belum dijalankan.
- `admin-assistant-chat` analyze button calls `/api/agent/analyze`, but no live test.
- Chat create recommendation tool exists only in analyze-specific mode, not ordinary chat.

## RBAC / approval gate

**Status: PASS**

Bukti:

- `requireAuthenticatedUser` validates origin, session cookie, expiry, active user.
- Role server-side.
- Route guards owner-only.
- Service role checks.
- HTTP RBAC tests:
  - unauthenticated/invalid session 401
  - expired session 401
  - STAFF 403 owner-only supplier creation
  - STAFF 403 ingredient/menu mutation
  - STAFF purchase creation DRAFT
  - OWNER receipt exactly once
  - OWNER approve/reject/edit
  - STAFF approve/reject/edit 403
  - STAFF receive 403
  - sensitive supplier/financial fields hidden from STAFF
  - analyze OWNER-only, chat OWNER/STAFF

Catatan:

- STAFF dapat melihat purchase/recommendation list, tetapi serializer hides financial fields.
- STAFF tidak dapat approve/reject/edit/receive.
- API approval route role check plus service role check.
- AI tools role determined server-side, not model input.

## Database / concurrency / stability

**Status: PASS untuk behavior yang diuji**

Bukti:

- Serializable transaction for recommendation creation.
- Preview stale check.
- P2034 retry 3 attempts.
- Purchase row `FOR UPDATE`.
- Receive row `FOR UPDATE`, updateMany status guard.
- Inventory update increment inside transaction.
- Stock movement createMany.
- Sale inventory updateMany `quantity >= requirement`.
- Transaction idempotency.
- Concurrent sales final stock test.
- Concurrent edit test only one succeeds.
- Concurrent receive test only one succeeds.
- Integration test database isolation guard.

Gap:

- Tidak ada chaos/failure injection for provider outage during live Agent workflow.
- Tidak ada live load test.
- Tidak ada test actual Gemini quota/provider failure in Agent flow.

## Test / build evidence

Hasil audit:

- `npm test`: 118/118 PASS.
- `npm run test:integration`: 46/46 direct database/service integration PASS.
- HTTP RBAC: 14/14 PASS.
- `npm run build`: SUCCESS.
- Prisma migrations: 8 migration found, no pending migrations on test database.
- Test database isolation: PASS.

Catatan:

- Integration runner currently includes direct service/database tests and HTTP RBAC.
- It does not include live Gemini tool execution.
- HTTP RBAC test sets Gemini API key empty, therefore analyze/chat AI_NOT_CONFIGURED only; it does not prove live Gemini.

## Rubrik Preliminary resmi

| Kriteria | Bobot | Status | Evaluasi |
|---|---:|---|---|
| Implementasi Agen AI & Kolaborasi Manusia | 25% | PARTIAL | Indikator resmi: tool calling/action execution, otonomi eksekusi tugas, batas kendali manusia jelas dan teruji melalui video serta pengujian deployment. Live tool execution belum terbukti. |
| Fungsionalitas & Kualitas Teknis Produk | 20% | PASS/PARTIAL | Indikator resmi: stabilitas, alur end-to-end pada video, kualitas repository README/struktur/dokumentasi, kelengkapan fitur utama. Core app/test/build kuat; live AI workflow belum terbukti. |
| Identifikasi Masalah & Nilai Solusi | 20% | NOT VERIFIED | Indikator resmi: analisis masalah sektor ekonomi digital, target satu pelanggan utama, orisinalitas, keunggulan dibanding sistem eksisting. Proposal/narrative resmi belum ada. |
| Arsitektur Sistem & Rekayasa Teknis | 15% | PASS/PARTIAL | Indikator resmi: arsitektur proposal, tech stack, integrasi API/model AI efisien. Architecture code jelas; proposal/diagram resmi belum ada. |
| Rancangan UI/UX & Visual Poster | 10% | PARTIAL | Indikator resmi: usability, konsistensi UI, kejelasan informasi, estetika poster, QR code preview. UI ada; poster/QR belum dapat diverifikasi. |
| Potensi Dampak & Keberlanjutan | 10% | NOT VERIFIED | Indikator resmi: manfaat terukur pengguna sasaran dan roadmap pasca-kompetisi. Proposal/data roadmap belum ada. |

## Rubrik Final resmi

| Kriteria | Bobot | Status repository | Evaluasi |
|---|---:|---|---|
| Demonstrasi Live & Eksekusi Agen AI | 30% | PARTIAL | Live demo tanpa kendala, eksekusi tugas otonom, responsivitas HITL. Live demo belum terbukti. |
| Penguasaan Teknis & Tanya Jawab | 25% | PARTIAL | Kedalaman arsitektur/algoritma, code ownership, jawaban teknis. Code ada; pemahaman tim tidak dapat dinilai repository. |
| Fungsionalitas & Stabilitas Aplikasi | 20% | PASS/PARTIAL | Performa, error handling, end-to-end. Unit/integration/HTTP tests kuat; live provider failure belum diuji. |
| Kualitas Presentasi & Pitch Deck | 15% | NOT VERIFIED | Struktur, visual pitch deck, deklarasi AI/library, waktu 10 menit. Pitch deck belum ada. |
| UI/UX & Kesiapan Pengguna | 10% | PARTIAL | Navigasi saat demo dan kesiapan solusi nyata. UI ada; live readiness belum diverifikasi. |

## Deliverable preliminary

| Deliverable | Status | Catatan |
|---|---|---|
| Tautan repositori kode | PASS (repository evidence) | GitHub `kviin-a/mono-space` publik. README wajib diperbaiki untuk demo credentials/license. |
| Proposal teknis | NOT IMPLEMENTED (repo evidence absent) | Guidebook meminta proposal A–I, cover template, 10 halaman isi maksimum, lampiran 5 halaman, PDF <=10 MB. Tidak ada proposal resmi dalam repository. |
| Poster | NOT IMPLEMENTED (repo evidence absent) | Guidebook meminta 4:5, 1080×1350, JPG/PNG <=5 MB, identitas tim, judul, arsitektur/fitur, UI, QR preview. Tidak ada poster dalam repository. |
| Surat pernyataan orisinalitas | NOT IMPLEMENTED (repo evidence absent) | Guidebook meminta PDF <=2 MB, template resmi, tanda tangan/meterai digital, nama/NIM/NISN/tanggal. Tidak ada surat dalam repository. |
| Tautan aplikasi berjalan | NOT VERIFIED | Guidebook meminta live deployment aktif hingga 19 Januari 2027, akun demo bila perlu. Tidak ada live URL yang dapat diverifikasi dari repository. |
| Video demonstrasi 90 detik–3 menit | NOT IMPLEMENTED (repo evidence absent) | Guidebook meminta one take, 720p+, user flow, tool/API/database execution visible, HITL checkpoint, versi sama dengan deployment/repository. Tidak ada video dalam repository. |

## Kesesuaian repository publik dan README

**Status: PARTIAL**

Guidebook resmi mensyaratkan repository publik dan README dengan:

1. project header
2. key features
3. tech stack
4. system prerequisites
5. environment variables
6. getting started
7. usage example
8. demo credentials
9. license & acknowledgments

Bukti README saat ini:

- Project header: ada.
- Key features: ada.
- Tech stack: ada.
- System prerequisites: ada.
- Environment variables: ada.
- Getting started: ada.
- Usage example: ada.
- Demo credentials: **belum terlihat** sebagai akun demo yang siap dipakai.
- License & acknowledgments: **belum terlihat**.

Repository GitHub yang diberikan publik. Namun, README harus diperbaiki untuk
memenuhi elemen 8–9 secara eksplisit. Demo credentials harus menggunakan akun
dummy/synthetic dan tidak boleh memuat password production.

## Kesesuaian produk Preliminary menurut Guidebook

| Ketentuan resmi | Status | Bukti / alasan |
|---|---|---|
| Produk web/mobile/desktop | PASS | Mono Space adalah aplikasi web browser-based Next.js. |
| Aplikasi interaktif utuh dengan frontend dan backend | PASS | UI workspace/customer, Route Handler, service, Prisma database. |
| Bukan model AI mentah atau command-line prompt | PASS | Produk memiliki UI, backend, database, purchase/approval/receive workflow. |
| Mengintegrasikan Agentic AI | PARTIAL | Agent/tools/HITL ada; live Gemini execution belum terbukti. |
| Workflow otonom berbasis tool calling | PARTIAL | Tool set dan stopWhen/step flow ada; actual live tool calls belum diuji. |
| Human-in-the-loop approval gate jelas | PARTIAL | OWNER approve/reject/edit API; UI edit belum ada; live demo belum terbukti. |
| Working software pada Tahap Final | PARTIAL | Build/test kuat; live deployment dan live demo belum diverifikasi. |
| No-code tidak membangun keseluruhan arsitektur | PASS | Arsitektur dibangun dengan Next.js/TypeScript/Prisma; tidak ada bukti no-code sebagai whole architecture. |

## Gap P0 yang harus ditutup

1. Jalankan live Gemini workflow dengan instruksi "Analisis bahan yang perlu dibeli".
2. Buktikan tool calls stock/sales/usage/preview/create dalam satu run.
3. Simpan run trace: plan, tool names, tool inputs/outputs summary, model, timestamps, finish reason.
4. Buktikan pending purchase created only after owner explicit request.
5. Owner review edit/approve/reject. Edit UI harus tersedia atau demo API edit dijelaskan.
6. Approve → DRAFT → receive → stock increment dalam satu live demo.
7. STAFF direct API attempt approve/edit/reject/receive 403.
8. Re-run live demo with provider failure/quota and verify safe failure.
9. Rekam video 90 detik–3 menit one take dengan tool/API/database visible,
   HITL checkpoint, dan versi sama dengan deployment/repository.

## Gap P1

- Persist Agent run/activity trace.
- Add approval history/event log.
- Add UI edit recommendation.
- Add `/assistant/runs/[id]` real data.
- Add `/assistant/activity` real activity.
- Add API/frontend stock adjustment connection; API exists, frontend placeholder.
- Settings database implementation if required by product.
- Checkout/order history if required by product; currently explicitly not connected.
- Update README claims that stock adjustment frontend/Assistant activity are unavailable; code now has API adjustment and conversation persistence.
- Add live Gemini integration test or recorded test harness.
- Add deployment smoke test/live URL.

## Prioritas kerja rekomendasi

1. Live Agent demo/harness.
2. Persist run trace.
3. UI edit recommendation.
4. One-command end-to-end demo fixture.
5. STAFF direct API abuse test.
6. Proposal/poster/video/live link.
7. README demo credentials + license/acknowledgments.
8. Settings/checkout/order history only if they do not distract from P0.

## Kesimpulan

Mono Space memiliki backend dan database yang cukup matang untuk mendukung Agentic AI, tetapi repository belum membuktikan bahwa Agent benar-benar menjalankan workflow live melalui tools. Kekuatan utama adalah RBAC, transaction safety, approval gate, purchase/receive consistency, dan test coverage. Kelemahan utama adalah live Gemini execution evidence, persistent reasoning/task/tool trace, UI edit, end-to-end demo, live deployment, dan video one-take.

Tidak boleh dinyatakan **fully ready for Tech League** sampai P0 live workflow terbukti dan dapat direproduksi.
