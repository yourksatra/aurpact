# Aurpact — TODO Production Readiness Aurenco

> **Status Terkini (27 Des 2026):**
> - Branch kerja `dev`, HEAD `d99ce27`. Phase 0–2 selesai; channel dan pembayaran yang tersedia saat ini masih mock.
> - Landing page, dashboard, auth, dan komponen UI sudah di-commit di `dev`; `ui-baru.webp` disimpan sebagai referensi dev di root (bukan `public/`).
> - Target aktif: **MVP operasional Aurenco** dengan Gmail SMTP, Fonnte (maksimal 1.000 pesan outbound yang diterima provider per bulan kalender Jakarta), dan transfer bank manual. Checklist live ada di Bagian 6.
> - Keputusan tetap: **Root `/` tetap Landing Page**, **Single-Tenant** (`aurenco-core`), **Exclude Google OAuth & Superadmin Multi-Tenant**.

---

## 1. Spesifikasi Visual `ui-baru.webp` (Wajib Diikuti Semua Agent)

| Token / Elemen | Nilai / Gaya | Pemakaian |
| :--- | :--- | :--- |
| **Canvas Shell** | `#5C636A` / `#4F565E` | Latar luar app / header gelap ringan |
| **Dark Panel** | `#2E343B` (surface `#363D45`, row hover `#3E464F`) | Panel `Activity / Audit Trail`, gauge track, teks kontras tinggi |
| **Mist Surface** | `#DDE3E8` (border `#C8D0D8`, hover `#D2DAE0`) | Kartu stat, kartu record genap, tombol ikon bulat, pill nav |
| **White Surface** | `#FFFFFF` | Kartu aktif / terpilih, form/modal, baris detail |
| **Electric Yellow (Accent)** | `#F8F000` (hover `#EAE200`, ink `#1F242A`) | Highlight bar funnel, arc aktif gauge, pin distribusi kanal, CTA aktif |
| **Status Lime** | `#DDF2B5` (dot `#65A30D`, ink `#2D4711`) | Pill `Approved`, `Active`, `Won`, `PASSED` |
| **Status Neutral** | `#E5E9ED` (ink `#4B5563`) | Pill `Draft`, `Pending`, `New`, `Invited` |
| **Status Alert** | `#FEE2E2` (ink `#991B1B`) | Pill `Rejected`, `Blocked`, `Lost` |
| **Dark Ink / Muted** | `#1F242A` / `#525A62` | Teks di atas surface Mist / White |
| **Light Ink / Muted** | `#FFFFFF` / `#CBD5E1` | Teks di atas surface Charcoal / Dark Panel |
| **Radius** | Outer shell `rounded-[28px]`, Card `rounded-[22px]`, Inner `rounded-[16px]`, Control `rounded-full` | Sudut sangat membulat & pill controls |
| **Tipografi** | `Albert Sans`, `tabular-nums` wajib untuk angka/harga/persentase | Konsisten dengan font terpasang |

**Motif Komponen Ikonik dari `ui-baru.webp`:**
1. [x] **Horizontal Funnel Capsule Bar** (`New / Qualifying / Negotiating / Closing`): solid dark (`#1F242A`), electric yellow (`#F8F000`), diagonal-hatched (`#5C636A` stripe), dan hollow outlined pill.

2. [x] **Semi-Circle Arc Gauge Card**: surface Mist `#DDE3E8`, busur electric yellow `#F8F000` vs charcoal `#2E343B`, angka `%` besar di tengah + sublabel (`Guardrail Health` / `Approval Rate`).

3. [x] **Dark History Panel (`X/Y`)**: panel `#2E343B` berisi baris compact (icon bulat kanal/aksi + avatar inisial + nama + waktu + status/harga di kanan).

4. [x] **Alternating Mist/White Record Cards**: avatar/inisial, judul/subjudul, status pill kanan atas, 3 kolom metadata (`Kanal / Tahap / Nilai`), tanggal bawah + checkbox bulat kanan bawah (`✓` hitam saat dicentang).

5. [x] **Top Pill Bar**: tombol bulat `←`, pill tabs (`Pipeline` / `Outbox` / `Produk`), tombol aksi bulat `+`, filter, dan `Export`.

- [x] **Audit palet dan motif.** Layout dan seluruh motif komponen `ui-baru.webp` (funnel, gauge, aktivitas, distribusi kanal, kartu rekam, dan toolbar) dipertahankan. Color plate telah diselaraskan ke color plate resmi Aurpact (`asset-dev/color-plate.jpeg`: Obsidian `#09090B`, Zinc-900 `#18181B`, Slate-100 `#F1F5F9`, Cobalt `#2563EB`, Blue-400 `#60A5FA`, Blue-100 `#DBEAFE`, Emerald `#10B981`, Amber `#F59E0B`, Rose `#EF4444`, Indigo `#6366F1`). `ui-baru.webp` tetap menjadi referensi UI di root proyek.

- [x] **Demo interaktif landing page (Codexy).** Entrance hero, tujuh cuplikan dashboard lokal, animasi scroll dan scrollback, bento fitur, serta simulator tersedia pada `/`. Simulator dan Outbox menampilkan cuplikan statis di desktop dan kontrol interaktif di tablet serta ponsel. Monitor utuh di bawah kontrol sudah diuji pada ukuran minimum ponsel 360 × 800 px. Gerak monitor dua arah diuji di Chromium. Bukti tercatat di [PLAN.md Bagian 6](./PLAN.md#6-rencana-redesign-landing-page--animasi-demo-ala-nullify-tugas-codexy).

---

## 2. Aturan Kepemilikan File (Zero Conflict)

| Agent | Area Kepemilikan (HANYA sentuh path ini) |
| :--- | :--- |
| **Codexy** | `prisma/schema.prisma`, `src/lib/dealing/*`, `src/lib/auth/*`, `src/lib/adapters/*`, `src/app/api/**`, `tests/*` |
| **Kile** | `src/app/globals.css`, `src/components/ui.tsx`, `src/components/ui-baru/*` (komponen primitif terisolasi) |
| **Brian** | `src/components/Dash/DashShell.tsx`, `src/components/Auth/AuthShell.tsx`, `src/app/auth/**`, `src/app/orgs/[orgslug]/**`, `src/app/page.tsx` + komponen landing, `prisma/seed.ts`, build/QA/git |

**Urutan Eksekusi**

- [x] **Wave A (Paralel):** `Codexy` (Backend Phase 2–3 + tests) **||** `Kile` (Design Tokens + Komponen UI `ui-baru.webp`).

- [x] **Wave B:** `Brian` (Integrasi DashShell + semua halaman Auth/Dash/Landing memakai komponen Kile + API Codexy + Seed data kaya).

- [x] **Wave C:** `Brian` (Verifikasi `typecheck`, `test`, `next build --webpack`, Chromium QA 1440/768/390, rapikan `git status`).

- [x] **Audit pembagian kerja.** Wave A backend dan komponen UI, lalu integrasi Wave B, sudah tercatat di handoff dan commit `87c751a` pada `dev`. Audit lanjutan lintas UI dilakukan setelah integrasi selesai, sesuai permintaan pengguna.

---

## 3. TODO — Codexy (Backend, Schema, API Phase 2–3 & Tests)

- [x] **Perluasan Schema Prisma (minimal & backward-compatible)** di `prisma/schema.prisma`:
  - Tambah model `LeadNote` (`id`, `leadId`, `authorId`, `body`, `createdAt`) untuk catatan internal audit trail.
  - Tambah pengaturan dengan nilai default pada `Workspace`: `pacingPerHour Int @default(20)`, `quietHoursStart Int @default(21)`, `quietHoursEnd Int @default(8)`, `autoApproveLowRisk Boolean @default(false)`, `currency String @default("IDR")`.
  - Sinkronkan dengan `npx prisma generate && npx prisma db push`.

- [x] **API Outbox (HITL Review)** di `src/app/api/orgs/[orgslug]/outbox/`:
  - `GET /outbox` — list `OutboundDraft` dengan relasi `lead` & `offer`, filter `?status=draft|approved|sent|rejected` dan `?q=`.
  - `GET /outbox/[draftId]` — detail draft + perbandingan `aiBody` vs `body` + `auditorNotes`.
  - `PATCH /outbox/[draftId]` — aksi `approve` | `edit` | `reject` | `send` (via `MockChannelAdapter.send()`), simpan `approvedAt`/`sentAt`, catat `ConversationMessage` outbound saat `send`, dan hitung edit-rate (`aiBody !== body`).
  - `POST /outbox/bulk` — approve/reject beberapa draft terpilih (mendukung checkbox pada RecordCard `ui-baru.webp`).

- [x] **API Leads & Pipeline** di `src/app/api/orgs/[orgslug]/leads/`:
  - `GET /leads` — list + summary count per stage pipeline (`new`, `contacted`, `qualifying`, `negotiating`, `proposal_sent`, `payment_pending`, `won`, `lost`) untuk `PipelineFunnelBar`, filter `?pipeline=&channel=&q=`.
  - `POST /leads` — buat lead baru (validasi `zod`).
  - `POST /leads/import` — impor CSV/JSON batch sederhana (dedup by `contact` per workspace, kembalikan `{ created, skipped, errors }`).
  - `GET|PATCH|DELETE /leads/[leadId]` — detail penuh (`messages`, `drafts`, `offers`, `notes`), update `pipeline`/`stage`/`needsReply` (pastikan `won`/`lost` terkunci role `owner`/`admin` atau webhook payment).
  - `POST /leads/[leadId]/notes` & `POST /leads/[leadId]/messages` — tambah catatan internal atau simulasi pesan inbound yang memicu `generateDealReply()`.

- [x] **API Offers Actions & Mock Payment Webhook**:
  - `PATCH /api/orgs/[orgslug]/offers/[offerId]` — approve/expire/regenerate payment link (`MockPaymentAdapter`).
  - `POST /api/webhooks/payment/mock` — verifikasi HMAC/secret sederhana, auto-mark `DealOffer.status = "paid"` dan `Lead.pipeline = "won"`.

- [x] **API Dashboard Analytics / Summary**:
  - `GET /api/orgs/[orgslug]/summary` — metrik real untuk UI `ui-baru.webp`: total leads, breakdown funnel `%`, `guardrailPassRate` (untuk gauge), distribusi kanal (`whatsapp`/`email`/`mock`/`ig`), dan `recentActivity` (`X/Y` untuk `DarkActivityPanel`).

- [x] **API Users / Members, Workspace Settings, & Account Profile**:
  - `GET|POST /api/orgs/[orgslug]/members` & `PATCH|DELETE /api/orgs/[orgslug]/members/[userId]` (RBAC: `owner`/`admin`).
  - `GET|PATCH /api/orgs/[orgslug]/settings` (update nama workspace, currency, pacing, quiet hours, `autoApproveLowRisk`).
  - `PATCH /api/auth/profile` (update nama user & ganti password dengan verifikasi password lama).

- [x] **Unit & Integration Tests** di `tests/phase2-outbox-pipeline.test.ts`:
  - Edit-rate & state transition `draft -> approved -> sent` / `rejected`.
  - Pipeline stage locking & CSV import dedup.
  - Mock payment webhook menandai `paid` & `won`.
  - Summary funnel calculation & guardrail pass rate.
  - Pastikan seluruh test lama (25/25) + test baru lulus (`pnpm test`).

### Hasil verifikasi dan kontrak integrasi

- [x] Prisma generate dan sinkronisasi PostgreSQL lokal lulus. Perubahan skema menambah catatan lead, pengaturan workspace, dan relasi draf ke penawaran. Draf lama dapat memiliki `offer: null`.

- [x] Typecheck, tujuh file tes, dan `git diff --check` lulus. Smoke test HTTP dengan PostgreSQL lokal menguji RBAC, pengaturan, perubahan kata sandi, deduplikasi CSV, catatan, pesan masuk, edit dan persetujuan massal Outbox, pengiriman mock, pembayaran idempoten, serta summary. Webhook bertanda tangan diuji melalui handler dan transaksi PostgreSQL yang sama. Fixture QA dibersihkan.

- [x] Outbox list mengembalikan `{drafts,total,editRate,editedCount}`; bulk menerima `{draftIds,action}`. Leads list mengembalikan `{leads,summary}`; impor menerima teks CSV atau JSON `{csv}` / `{leads}` dan mengembalikan `{created,skipped,errors}`.

- [x] Summary mengembalikan `{totalLeads,funnel,guardrailPassRate,guardrailChecks,channelDistribution,recentActivity}`. Aktivitas terbaru berisi `{items,shown,total}`.

- [x] Aksi penawaran menerima `approve`, `expire`, `regenerate_payment_link`, dan `simulate_payment`. Simulasi dari UI memerlukan owner/admin. Webhook membutuhkan `MOCK_PAYMENT_WEBHOOK_SECRET` minimal 32 karakter di server dan header `x-aurpact-signature: sha256=<hex>` untuk HMAC atas body JSON mentah. Payload berisi `{offerId,status:"paid",amount,currency}`.

- [x] Members menerima `{email,role,name?,password?}`. Akun baru memerlukan nama dan kata sandi. Settings mengembalikan `{settings}`. Profile menerima `{name?,currentPassword?,newPassword?}`; perubahan kata sandi mencabut sesi lain.

---

## 4. TODO — Kile (Design Tokens & Komponen Primitif `ui-baru.webp`)

- [x] **Update `src/app/globals.css`**:
  - Tambahkan CSS variables palette `ui-baru.webp` (`--ui-shell`, `--ui-dark`, `--ui-dark-elevated`, `--ui-mist`, `--ui-white`, `--ui-yellow`, `--ui-lime`, `--ui-lime-ink`, `--ui-ink`, `--ui-muted`).
  - Tambahkan utility class `.hatch-pattern` (diagonal stripes untuk bar funnel `10%`), `.card-shell` (`rounded-[28px]`), `.card-mist` (`bg-[#DDE3E8] rounded-[22px]`), `.card-dark` (`bg-[#2E343B] text-white rounded-[22px]`).
  - Pastikan contrast text & focus-visible ring (`#F8F000` di surface gelap, `#1F242A` di surface terang) tetap aksesibel.
- [x] **Update `src/components/ui.tsx`**:
  - Harmonisasikan `Button` (pill variant: `primary` electric yellow `#F8F000` / dark `#1F242A`, `secondary` mist `#DDE3E8`, `ghost`, `danger`), `Input`, `PasswordInput`, `Field`, `Alert`, `Badge` (lime/neutral/yellow/danger), `Modal` (`rounded-[24px]`), `EmptyState`, `PageHeader`.
- [x] **Buat Komponen Terisolasi di `src/components/ui-baru/`**:
  - `PipelineFunnelBar.tsx` — menerima array `{ key, label, count, pct, tone: "dark" | "yellow" | "hatched" | "outline" }` dan merender strip kapsul horizontal seperti `Interviews / Hired / Project time / Output` pada `ui-baru.webp`.
  - `StatusGaugeCard.tsx` — semi-circle SVG gauge (tanpa dependency chart tambahan), menerima `title`, `valuePct`, `subtitle`, `accentColor = "#F8F000"`, `trackColor = "#2E343B"`, di atas card Mist `rounded-[22px]`.
  - `DarkActivityPanel.tsx` — panel `#2E343B` `rounded-[22px]` dengan header judul + counter kanan `X/Y`, daftar baris (ikon kanal bulat + avatar inisial + nama + timestamp + label status/nilai kanan).
  - `RecordCard.tsx` — kartu alternating (`variant: "mist" | "white"`) dengan avatar inisial, `title`, `subtitle`, status pill, 3 kolom metadata (`label/value`), `footerDate`, dan checkbox bulat opsional (`checked`, `onToggle`) + aksi klik detail.
  - `PillToolbar.tsx` — `CircleIconButton`, `PillTabs` (segmented pill putih/mist), dan toolbar atas konsisten (`←`, tabs, `+`, filter, `Export`).
  - `ChannelDistributionCard.tsx` — kartu ringkasan distribusi kanal (`WhatsApp`, `Email`, `Instagram`, `Web/Mock`) dengan pin/badge electric yellow `#F8F000` dan kartu sorotan bawah putih (`rounded-[18px]`) seperti panel tengah `ui-baru.webp`.
  - `index.ts` — barrel export semua komponen di atas.
- [x] Jaga semua komponen pure React + Tailwind + `lucide-react`, tanpa fetch langsung dan tanpa menyentuh `src/app/**`.

---

## 5. TODO — Brian (Integrasi UI Penuh, Seed, Landing Page, & QA Akhir)

- [x] **Perbarui Shell Navigasi (`src/components/Dash/DashShell.tsx`)**:
  - Rombak layout ke estetika `ui-baru.webp`: outer canvas slate `#5C636A` / `#4F565E`, sidebar gelap `#2E343B` dengan item aktif pill electric yellow `#F8F000` (ink `#1F242A`), topbar mobile pill-style, workspace badge + logout button bersih.
  - Hapus label `P2` pada `Outbox` dan `Leads` karena keduanya menjadi aktif penuh!

- [x] **Perbarui Auth UI (`src/components/Auth/AuthShell.tsx` & `src/app/auth/**`)**:
  - Selaraskan split card `rounded-[28px]` dark charcoal `#2E343B` + mist/white form `#FFFFFF`, tombol utama `#F8F000` ink `#1F242A`, tanpa Google OAuth.

- [x] **Integrasi Dashboard Pages (`src/app/orgs/[orgslug]/dash/**`)**:
  - `page.tsx` (**Overview**): Gunakan `PipelineFunnelBar`, `ChannelDistributionCard`, `StatusGaugeCard` (`Guardrail Health`), dan `DarkActivityPanel` (`Recent Activity X/Y`) terhubung ke `GET /api/orgs/[orgslug]/summary`.
  - `outbox/page.tsx` (**Approval Outbox**): `PillToolbar` (tab `Pending`, `Approved`, `Sent`, `Rejected`), daftar `RecordCard` alternating mist/white dengan checkbox bulk approve/reject, modal/drawer diff `aiBody` vs `body` + tombol `Approve`, `Edit & Simpan`, `Send Now`, `Reject`.
  - `leads/page.tsx` (**Leads & Pipeline**): `PipelineFunnelBar` interaktif (klik stage untuk filter), `RecordCard` / table toggle, modal `+ Lead Baru`, modal `Import CSV`, dan drawer detail percakapan penuh (`messages`, `drafts`, `offers`, `LeadNote`, kirim pesan simulasi inbound).
  - `products/page.tsx` (**Katalog & Guardrails**): Redesign menggunakan `RecordCard` mist/white + modal CRUD tetap fungsional.
  - `simulator/page.tsx` (**Dealing Brain Console**): Redesign split layout dark input / mist-white auditor output + `StatusGaugeCard` atau badge lime/red.
  - `offers/page.tsx` (**Deal Offers**): Redesign dengan tombol aksi `Approve`, `Salin Link`, dan `Simulasi Bayar (Webhook)` agar user bisa uji flow `paid -> won` langsung dari UI!
  - `users/page.tsx`, `org/page.tsx`, `account/page.tsx`: Hubungkan ke API real Codexy (`members`, `settings`, `auth/profile`) — ganti placeholder read-only jadi form aktif!

- [x] **Perbarui Portal Katalog (`src/app/orgs/[orgslug]/(withmenu)/page.tsx`)** agar serasi dengan tema `ui-baru.webp`.

- [x] **Rapikan Landing Page (`src/app/page.tsx` & komponen terkait)**:
  - Selaraskan palet & kartu hero/demo dengan `ui-baru.webp` (charcoal slate, mist, white, electric yellow highlight) sambil tetap mempertahankan alur PAS dan CTA WhatsApp yang sudah disusun Codex.
  - Pastikan tidak ada asset broken (cek `asset-dev/UI-refrence.jpeg` yang sudah dihapus, dan pindahkan/salin `ui-baru.webp` bila perlu hanya sebagai referensi dev, bukan public).

- [x] **Perkaya `prisma/seed.ts` (Idempotent)**:
  - Selain workspace `aurenco-core`, owner `owner@aurpact.local`, dan 2 produk: tambahkan ±8 `Lead` realistis di berbagai tahap (`new`, `qualifying`, `negotiating`, `proposal_sent`, `payment_pending`, `won`), `ConversationMessage`, `OutboundDraft` (pending/approved/sent/rejected dengan `aiBody` vs `body`), `DealOffer`, dan `LeadNote` agar dashboard langsung tampil hidup saat pertama kali dibuka!

- [x] **Verifikasi Akhir & Cleanup**:
  - `npx prisma generate && npx prisma db push && pnpm db:seed` (uji 2x idempotent).
  - `pnpm typecheck && pnpm test`.
  - `npx next build --webpack` (dan `pnpm build` bila shell mengizinkan port Turbopack).
  - Chromium QA responsive (`1440px`, `768px`, `390px`): cek `/`, `/login`, `/dash`, `/dash/outbox`, `/dash/leads`, `/dash/products`, `/dash/simulator`, `/dash/offers`, `/dash/users`, `/dash/org`, `/dash/account` — pastikan 0 console error, 0 horizontal overflow, dan kontras warna baik.
  - Commit rapi di branch `dev` (jangan push ke `main`).

### Hasil Verifikasi Akhir (Brian)

- [x] **Database & Seed:** `npx prisma generate && npx prisma db push` lulus. `pnpm db:seed` dijalankan 2x idempotent dengan hasil sama: workspace `aurenco-core`, owner `owner@aurpact.local`, 2 produk, 8 lead, 12 pesan, 8 draf, 4 penawaran, 4 catatan. Seluruh fixture QA mock (`mock:<uuid>`) dibersihkan sehingga isi PostgreSQL kembali tepat sama dengan dataset seed.

- [x] **Typecheck & Test:** `pnpm typecheck` lulus; `pnpm test` lulus 34/34 (6 suite, termasuk Phase 2 leads/outbox/payment).

- [x] **Build:** `npx next build --webpack` lulus penuh (semua route ter-registrasi). Build default Turbopack tetap dibatasi sandbox `EPERM` worker port, bukan error kode.

- [x] **Chromium QA:** 36/36 pemeriksaan lulus pada viewport `1440px`, `768px`, `390px` untuk `/`, `/login`, `/dash`, `/dash/outbox`, `/dash/leads`, `/dash/products`, `/dash/simulator`, `/dash/offers`, `/dash/users`, `/dash/org`, `/dash/account`, dan `/orgs/aurenco-core`: 0 error console/HTTP (kecuali probe auth 401 yang memang diharapkan di `/login`), 0 horizontal overflow, 0 spinner tersisa. Audit lanjutan halaman auth (`/signup`, `/forgot`, `/reset`, `/auth/magic`, `/verify-email`) juga lulus 15/15 pada tiga viewport yang sama (0 overflow, 0 error tak terduga; 401 sesi awal memang diharapkan).

- [x] **Smoke Interaksi UI:** 28/28 lulus — modal review Outbox (`aiBody` vs `body`, tombol Setujui/Tolak/Edit, tutup via Escape), deep-link `leads?pipeline=new`, drawer `leads?lead=<id>` (percakapan, penawaran, catatan, simulasi inbound), modal lead/produk/anggota/penawaran, form pengaturan workspace & profil terisi dari API, klik funnel Overview menavigasi ke `/dash/leads?pipeline=new`, checkbox aksi massal Outbox, filter funnel Leads, dan modal edit Produk.

- [x] **Kontras Warna:** seluruh pasangan token utama lolos WCAG AA (5.41:1–12.99:1), termasuk `#1F242A` di `#F8F000` (12.99:1), `#525A62` di `#DDE3E8` (5.41:1), `#CBD5E1` di `#2E343B` (8.47:1), dan status lime/neutral/alert (6.19–8.63:1).

- [x] **Landing & Aset:** alur PAS, indikator bab, simulator, FAQ, dan CTA WhatsApp Bisnis Aurenco tetap utuh; `asset-dev/UI-refrence.jpeg` dihapus, tidak ada referensi aset rusak di `src/`, `ui-baru.webp` hanya referensi dev di root (bukan `public/`).

### Audit lanjutan poin 1–5

- [x] Outbox menggunakan `PillToolbar`, `PillTabs`, dan `RecordCard`. Leads menggunakan `PipelineFunnelBar` dan `RecordCard` dengan pilihan tabel. Produk menggunakan `RecordCard` untuk harga, batas diskon, dan aksi CRUD.

- [x] `pnpm typecheck`, tujuh file tes, `git diff --check`, dan build produksi Webpack lulus. Chromium lulus 36/36 pemeriksaan pada 1440, 768, dan 390 px serta 28/28 uji interaksi, termasuk checkbox aksi massal Outbox, filter funnel Leads, dan modal edit Produk. Server QA lokal dihentikan. Bukti sinkronisasi schema dan seed idempoten tetap tercatat pada verifikasi Brian di atas.

---

## 6. TODO — MVP Live Aurenco (Gmail SMTP, Fonnte, Transfer Manual)

> Urutan dan keputusan arsitektur lengkap ada di [PLAN.md Bagian 7](./PLAN.md#7-rencana-production-readiness-channel-payment-gateway-queue--hardening).
> **Provider default:** Email memakai Gmail SMTP, WhatsApp memakai Fonnte dengan batas 1.000 pesan outbound yang diterima provider per workspace per bulan kalender Asia/Jakarta, dan pembayaran memakai transfer bank manual.
> **Ekstensibilitas:** Pengaturan menampilkan provider yang terdaftar dan siap dipakai. Provider baru memerlukan adapter + test satu kali; setelah dirilis, Owner/Admin mengatur kredensial dan mengaktifkannya dari pengaturan tanpa perubahan kode per workspace. Jangan tampilkan integrasi yang belum benar-benar tersedia.

### 6A. Fondasi Keamanan, Konfigurasi, dan Database

- [x] Siapkan penyimpanan konfigurasi channel dan pembayaran per workspace dengan validasi provider key di server.
- [x] Siapkan enkripsi secret AES-256-GCM dengan validasi `INTEGRATION_ENCRYPTION_KEY`. API hanya menampilkan status kredensial channel.
- [x] Siapkan baseline Prisma dan migrasi aditif pertama untuk konfigurasi serta audit.
- [x] Siapkan endpoint pengaturan Owner/Admin dengan validasi per provider dan perlindungan origin untuk perubahan data.
- [ ] Lengkapi migrasi antrean, kuota, invoice, dan event webhook saat model terkait diimplementasikan.
- [ ] Uji redaksi log dan akses endpoint integrasi melalui smoke test dengan database pengujian.

### 6B. Gmail SMTP dan Fonnte

- [ ] Implementasikan adapter Gmail SMTP dengan host default `smtp.gmail.com`, port TLS/STARTTLS, koneksi uji, serta sender name/address yang dapat diatur. Kredensial disimpan terenkripsi; UI meminta kredensial yang valid untuk akun Gmail, bukan password akun biasa.
- [ ] Gunakan SMTP aktif untuk email lead dan email verifikasi, reset password, serta magic login. Hapus jalur `debugToken` di production; kegagalan kirim harus terlihat bagi operator dan tidak membocorkan token.
- [ ] Implementasikan adapter Fonnte untuk pesan WhatsApp, uji koneksi/pesan, webhook inbound dengan verifikasi secret sesuai dukungan provider, dan pemrosesan opt-out `STOP`.
- [ ] Enforce batas Fonnte 1.000 pesan outbound per workspace per bulan kalender `Asia/Jakarta`. Satu penerima dihitung sebagai satu pesan ketika diterima Fonnte; pesan uji ikut dihitung, penolakan eksplisit tidak. Tahan antrean saat habis kuota dan tampilkan pemakaian/periode reset.
- [ ] Buat antrean dispatch tahan restart dengan idempotency key, lease/claim atomik, pacing, quiet hours, retry terukur, dan penanganan hasil provider ambigu agar pesan tidak terkirim ganda atau kuota terlewati.
- [ ] Catat provider message ID, status, waktu, alasan gagal yang disanitasi, dan actor yang menyetujui/mengirim. Pastikan kontak opt-out tidak dapat dikirimi lagi lewat jalur manual maupun antrean.

### 6C. Transfer Manual dan Invoice

- [ ] Jadikan transfer bank manual metode live utama. Buat pengaturan rekening, pemilik rekening, instruksi pembayaran, dan prefix nomor invoice; data ini belum diisi sampai Aurenco memberikan detail rekening.
- [ ] Buat invoice dari offer yang disetujui, simpan snapshot rekening dan nilai transaksi, serta tampilkan instruksi tanpa URL checkout mock.
- [ ] Sediakan status `unpaid`, `awaiting_verification`, `paid`, dan `void`; Owner/Admin dapat memverifikasi atau membatalkan dengan alasan dan audit trail.
- [ ] Perubahan invoice, offer, dan pipeline lead harus atomik/idempoten. Hanya verifikasi pembayaran oleh Owner/Admin yang dapat membuat lead berstatus `won`.
- [ ] Siapkan registry `PaymentAdapter` agar gateway lain dapat ditambahkan kemudian; tampilkan konfigurasi gateway dari UI hanya setelah adapter dan test-nya tersedia.

### 6D. Pengaturan UI dan Operasional

- [ ] Tambahkan pengaturan Channel untuk Gmail SMTP dan Fonnte, termasuk status konfigurasi, test, kuota bulanan, status webhook, masking secret, dan instruksi konfigurasi yang aman.
- [ ] Tambahkan pengaturan **AI Provider & API Key (`/dash/ai`)**: model `AiConfig` (DB-first terenkripsi AES-256-GCM + fallback `.env` `LLM_*` + fallback deterministik), preset provider (**OpenAI**, **OpenRouter**, **Groq**, **Gemini OpenAI-compat**, **Ollama/Local**, **Custom OpenAI-compat**), API key masked + tombol "Ganti key", `model`, `baseUrl` (proteksi SSRF), `temperature`, indikator sumber aktif (`Database` / `.env` / `Nonaktif`), tombol **Test Koneksi AI**, RBAC Owner/Admin, dan link menu `AI` di `DashShell.tsx`.
- [ ] Tambahkan pengaturan pembayaran untuk transfer manual/rekening, daftar invoice, dan tindakan verifikasi lunas. Provider lain yang terdaftar muncul pada halaman yang sama.
- [ ] Tambahkan navigasi dan tampilan status antrean Outbox (`queued`, `paused_quiet_hours`, `failed`) dengan aksi retry yang aman.
- [ ] Semua layar memiliki loading, empty, error, akses keyboard, dan tampilan mobile yang layak. Hanya Owner/Admin dapat mengubah integrasi atau status lunas.
- [ ] Tambahkan health check PostgreSQL/config wajib, structured log dengan redaksi, seed production tanpa password default, Docker/deploy, backup/restore, dan runbook rotasi secret.

### 6E. Pengujian dan Kriteria Siap Pilot

- [x] Verifikasi dev tahap 1 pada PostgreSQL terisolasi. Lima migrasi lulus tanpa perbedaan skema, typecheck lulus, dan 83/83 tes lulus dengan PostgreSQL serta mock SMTP/HTTP lokal.
- [ ] Unit test enkripsi/masking, Gmail SMTP mock, Fonnte mock, resolusi `AiConfig` (DB → `.env` → deterministik) & proteksi SSRF, webhook valid/tidak valid, opt-out, cap bulanan, reset periode Jakarta, dan concurrent quota reservation.
- [ ] Test antrean untuk pacing, quiet hours, restart/lease, retry, idempotency, serta respons provider ambigu.
- [ ] Test invoice untuk permission, transisi status, audit trail, pembayaran berulang, dan konsistensi invoice/offer/lead.
- [ ] Jalankan build image produksi, uji jalur baseline serta migrasi pada database kosong dan salinan data, lalu lakukan smoke test deploy dan restore sebelum pilot. Tahap ini ditunda selama persiapan di dev.
- [ ] Pilot belum dinyatakan siap sampai kredensial Gmail/Fonnte dan detail rekening resmi diinput, test email dan WhatsApp berhasil, kuota terverifikasi, flow transfer diuji, deployment serta restore backup berhasil.

### 6F. Backlog Setelah Pilot

- [ ] Provider tambahan (WhatsApp Cloud API, Telegram, Webchat, Midtrans, Xendit, Stripe) setelah implementasi adapter masing-masing.
- [ ] Lead prospection (crawler website / Google Places) dengan pemeriksaan izin dan kebijakan provider.
- [ ] Knowledge Base + `pgvector` RAG untuk grounding Dealing Brain.
