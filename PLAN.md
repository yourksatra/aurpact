# Aurpact (Pacta by Auren) — Development & Execution Plan

## 1. Gambaran Besar Sistem

Aurpact memisahkan **kecerdasan negosiasi** dari **kanal komunikasi** dan **gerbang pembayaran**:

```
[Inbound Message] ──► ChannelAdapter ──► Dealing Brain (Stage + Intent + Guardrails)
                                                │
                                                ▼
[Owner Dashboard] ◄── HITL Outbox ◄──── Draft + DealOffer (harga terverifikasi DB)
        │
        ▼ (Approve / Edit / Reject)
ChannelAdapter.send() ──► PaymentAdapter.createPaymentLink() ──► Webhook ──► Deal WON
```

### Prinsip Desain (Diadopsi & Disaring dari Referensi)
- **Dari Prospex:** Approval Outbox (`aiBody` vs `body`), classifier niat deterministik sebelum LLM, ground-truth verification terhadap sumber fakta, stage pipeline hanya maju oleh sistem (status *won/lost* dikunci oleh pembayaran atau owner).
- **Dari SalesGPT:** State machine tahapan percakapan (`intro -> qualify -> value -> needs -> solution -> objection -> close -> end`) dan *tool calling* terstruktur untuk lookup produk dan generate link bayar.
- **Perbaikan Kritis:** Single-stack TypeScript (tanpa Python/LangChain), harga & batas diskon dikunci di database (bukan tebakan LLM), dan arsitektur adapter agar channel/payment bisa dipilih belakangan.

---

## 2. Keputusan Arsitektur Aktif (26 Des 2026)

1. **Root `/` Tetap Landing Page:** `src/app/page.tsx` adalah halaman awal saat aplikasi diakses, tidak di-rewrite ke `/login`. Entry point ke aplikasi lewat `/login`, `/signup`, atau `/dash`.
2. **Mode Tenancy = `single` Terlebih Dahulu:** Aurpact dipakai terlebih dahulu sebagai operasional internal Aurenco (`INSTANCE_TENANCY="single"`, `DEFAULT_WORKSPACE_SLUG="aurenco-core"`).
   - Dashboard Superadmin Multi-Tenant (`/admin/*`) dan Hub SaaS (`/new`, `/organizations`, `/billing`) **ditunda** ke fase ekspansi SaaS.
   - Struktur internal route tetap menggunakan `/orgs/[orgslug]/dash/*` agar siap di-upgrade ke `multi` nanti, dan `src/proxy.ts` menyediakan rewrite ringkas `/dash/*` → `/orgs/${DEFAULT_WORKSPACE_SLUG}/dash/*` di mode `single`.
3. **Adopsi Route, `proxy.ts`, & Auth dari `aurenacademy` (Exclude Google OAuth):**
   - Mengikuti pola `aurenacademy/apps/web/proxy.ts` (Next.js 16 `proxy.ts` convention), cookie dual-scope, CSRF origin check, dan open-redirect guard `/redirect_from_auth`.
   - **Self-contained Next.js + Prisma:** Karena Aurpact single-stack TypeScript (tanpa backend Python FastAPI), seluruh endpoint `/api/auth/*` dan `/api/signup` diimplementasikan langsung di Route Handlers + Prisma.
   - **Dikecualikan:** Google OAuth (`/auth/callback/google`, `/api/auth/google/*`), LTI, SCORM, Stripe Connect, serta relay PostHog/Sentry.

---

## 3. Roadmap 4 Fase

### Phase 0 — Fondasi & Simulator (Selesai)
- [x] Inisialisasi single-stack Next.js 16 + TypeScript + Tailwind v4 + Prisma 6 + PostgreSQL (`aurpact-db`).
- [x] Schema database inti (`Workspace`, `Product`, `Lead`, `ConversationMessage`, `OutboundDraft`, `DealOffer`).
- [x] Kontrak `ChannelAdapter` & `PaymentAdapter` + implementasi Mock untuk simulasi lokal.
- [x] Dealing State Machine & Guardrail harga dasar + unit test (`node --test`).
- [x] Landing Page + Simulator chat interaktif + link entry Auth.
- [x] Landing page mengikuti urutan PAS dari pesan pelanggan hingga solusi. Indikator bab mengikuti guliran, demo tawaran balik memperbarui harga dan draf dalam satu panel, dan FAQ pembelian mengantar ke WhatsApp Bisnis Aurenco.

### Phase 1 — Route, Proxy, Auth & Dealing Brain (Selesai)
- [x] **Auth & Tenancy Core:** `User`, `WorkspaceMember`, `AuthSession`, `AuthToken`, `src/proxy.ts`, `/api/auth/*`, `/api/signup`, dan halaman Auth (`/login`, `/signup`, `/forgot`, `/reset`, `/verify-email`, `/auth/magic`).
- [x] **CRUD `Product`:** SKU, `basePrice`, `minPrice`, `maxDiscountPct`, deskripsi terverifikasi, dan `verifiedFacts` untuk auditor.
- [x] **AI Draft Engine & Fact/Price Auditor:** OpenAI-compatible client (`zod` structured output + fallback deterministik bila `LLM_API_KEY` kosong) dengan verifikasi harga & fakta DB sebelum draf disimpan.
- [x] **Intent Classifier Hybrid:** LLM fallback saat `classifyIntent` deterministik menghasilkan `"other"`.
- [x] **API & UI `DealOffer` + Simulator DB-Backed:** Pembuatan `DealOffer` tervalidasi guardrail dan simulator workspace yang membaca produk nyata dari PostgreSQL.

### Phase 2 — Owner Outbox & Pipeline Dashboard
- [ ] Outbox Review UI (`Approve`, `Edit`, `Reject`, diff tracking `aiBody` vs `body`).
- [ ] Pipeline Board / Table (`new -> contacted -> qualifying -> negotiating -> proposal_sent -> payment_pending -> won | lost`).
- [ ] Audit trail percakapan penuh per lead (inbound + outbound + catatan internal).

### Phase 3 — Live Channel, Payment Adapters & Multi-Tenant Prep
- [ ] Implementasi `ChannelAdapter` pilihan (WhatsApp / Email) + pacing, quiet hours, dan `STOP` opt-out.
- [ ] Implementasi `PaymentAdapter` pilihan (Midtrans / Xendit / Stripe) + webhook verifikasi tanda tangan untuk auto-mark `won`.
- [ ] Aktivasi penuh mode `multi` + Hub (`/home`, `/new`, `/organizations`) + Platform Superadmin (`/admin/*`).

### Phase 4 — Lead Acquisition & Knowledge Memory
- [ ] Impor CSV/API dan modul sumber prospek (crawler website / Google Places / Maps adapter).
- [ ] Knowledge Base + `pgvector` untuk pencarian FAQ/studi kasus dan penyesuaian gaya bahasa owner.

---

## 4. Rencana Eksekusi Hari Ini (Linear & Paralel: Codexy & Brian)

Dependensi dasar (`lucide-react`, `zod`, `jose`, `clsx`, `tailwind-merge`, `react-hot-toast`, `server-only`, `tsx`) sudah terpasang dan koneksi PostgreSQL (`aurpact-db`) sudah terverifikasi.

> **Aturan Eksekusi:**
> - **Linear:** `Wave 1 (Codexy)` → `Wave 2 (Codexy & Brian paralel)` → `Wave 3 (Brian)`.
> - **Kepemilikan File Ketat:** Codexy hanya menyentuh `prisma/schema.prisma`, `src/proxy.ts`, `src/lib/*`, dan `src/app/api/*`. Brian hanya menyentuh `src/app/(auth/orgs/dash pages)`, `src/components/*`, `prisma/seed.ts`, dan `tests/*`. Tidak ada file yang diedit bersamaan.

### Wave 1 — Codexy: Schema, Auth Core, `src/proxy.ts`, & Auth APIs
- [x] Implementasi Wave 1 dan sinkronisasi schema ke PostgreSQL lokal.

1. **Update `prisma/schema.prisma` & push ke DB:**
   - Tambah `User`, `WorkspaceMember` (`owner | admin | operator | viewer`), `AuthSession`, `AuthToken` (`email_verify | password_reset | magic_login`).
   - Perluas `Workspace` (`ownerId`, `members`), `Product` (`verifiedFacts String[] @default([])`, `createdById`), `DealOffer` & `OutboundDraft` (`auditorPassed`, `auditorNotes`).
   - Jalankan `npx prisma generate && npx prisma db push`.
2. **Auth & Security Libraries (`src/lib/auth/`):**
   - `password.ts`: `node:crypto` `scrypt` + `timingSafeEqual`.
   - `tokens.ts`: `jose` (`SignJWT`/`jwtVerify` HS256 memakai `AUTH_SECRET`) + opaque refresh/verify token + SHA-256 hash.
   - `cookies.ts`: Prefix `AP_access`, `AP_refresh`, `AP_session` (non-`httpOnly` marker), `AP_org`, `AP_tenancy` (`single`), plus dual-clear helper.
   - `csrf.ts`: `isCrossSiteRequest(request)` untuk state-changing auth requests.
   - `redirects.ts`: `safeRedirectUrl`, `defaultPostAuthPath` (`/dash` di mode `single`).
   - `session.ts`: `getServerSession()`, `requireAuth()`, `requireWorkspaceMember(orgslug, minRole)`.
3. **Middleware Next.js 16 (`src/proxy.ts`):**
   - Adaptasi dari `aurenacademy/apps/web/proxy.ts` untuk `INSTANCE_TENANCY="single"` (default slug `aurenco-core`, tetap siap baca `multi` nanti).
   - **Rules:**
     - `/` tetap pass-through ke `src/app/page.tsx` (Landing Page).
     - `/health` → rewrite `/api/health`.
     - `/redirect_from_auth` → validasi `?next` same-origin, tolak open redirect.
     - `/login`, `/signup`, `/forgot`, `/reset`, `/verify-email` → rewrite ke `/auth/*` + set `x-ap-*` headers & `AP_org` cookie (jika punya `AP_session` di `/login`, redirect ke `/dash`).
     - `/auth/magic`, `/auth/sso/*`, `/auth/token-exchange` → pass-through (**exclude** `/auth/callback/google`).
     - `/home`, `/admin/*` (saat `single`) → redirect ke `/dash` (atau `/login` jika belum ada sesi).
     - `/dash` & `/dash/*` (saat `single`) → rewrite ke `/orgs/${DEFAULT_WORKSPACE_SLUG}/dash/*` + set `x-ap-org` header.
     - `/orgs/[orgslug]/*` → teruskan dengan `x-ap-org` header.
4. **Auth API Route Handlers (`src/app/api/`):**
   - `POST /api/auth/login` → verifikasi user + password, simpan `AuthSession`, set cookies (`AP_access`, `AP_refresh`, `AP_session=1`).
   - `POST /api/signup` → buat `User`, hubungkan ke workspace default `aurenco-core` (buat otomatis jika belum ada sebagai `owner` untuk user pertama, selain itu `operator` atau tolak jika invite-only diaktifkan), set session cookies.
   - `POST /api/auth/logout` → revoke `AuthSession` + clear auth cookies.
   - `GET|POST /api/auth/refresh` → fast-path jika `AP_access` masih valid >2 menit, else rotate `AP_refresh`; hanya clear cookies pada `401/403` terminal.
   - `GET /api/auth/session` → `{ user, workspaces, currentWorkspace }` (tanpa hash/secret).
   - `POST /api/auth/forgot`, `POST /api/auth/reset`, `POST /api/auth/verify-email`, `POST|GET /api/auth/magic-link` (mode dev dapat mengembalikan `debugToken` bila `NODE_ENV !== "production"` agar mudah diuji tanpa SMTP).

### Wave 2A (Paralel dengan 2B) — Codexy: Phase 1 Backend (Catalog, AI Brain, Auditor, DealOffer)
- [x] Implementasi backend Wave 2A untuk katalog, auditor, penawaran, dan simulator.

1. **AI & Dealing Engine (`src/lib/ai/` & `src/lib/dealing/`):**
   - `src/lib/ai/client.ts`: OpenAI-compatible HTTP client (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`), `zod` schema validation, graceful fallback jika `LLM_API_KEY` kosong.
   - `src/lib/dealing/auditor.ts`: **Fact & Price Auditor** — verifikasi klaim harga/diskon terhadap `Product` (`basePrice`, `minPrice`, `maxDiscountPct`) dan fakta terhadap `Product.verifiedFacts` + `Product.description`.
   - `src/lib/dealing/brain.ts`: `classifyIntentWithFallback()` (deterministik dulu, LLM hanya jika `"other"`), `generateDealReply()` (buat `OutboundDraft` + audit trail + `DealOffer` jika valid).
2. **Workspace Phase 1 APIs (`src/app/api/orgs/[orgslug]/`):**
   - `products/route.ts` (`GET`, `POST`) & `products/[productId]/route.ts` (`GET`, `PATCH`, `DELETE`): CRUD `Product` dengan validasi `zod` (`minPrice <= basePrice`, `maxDiscountPct` 0..100, `verifiedFacts`).
   - `offers/route.ts` (`GET`, `POST`): Validasi `validateOfferPrice` + opsional `MockPaymentAdapter.createPaymentLink()`, simpan `DealOffer`.
   - `dealing/simulate/route.ts` (`POST`): Dealing Brain berbasis DB (terima `productId`, `leadId`/`leadName`, `message`, `requestedDiscountPct`, `persist?: boolean`).

### Wave 2B (Paralel dengan 2A) — Brian: Route Tree (dari `aurenacademy`) & Auth/Dash Shell
- [x] Implementasi Wave 2B selesai dan terverifikasi di browser.

1. **Auth Client Context & UI Components (`src/components/`):**
   - `src/lib/utils.ts`: `cn()` (`clsx` + `tailwind-merge`).
   - `src/components/Contexts/AuthContext.tsx`: Adaptasi dari `aurenacademy` (session state, `signIn`, `signUp`, `signOut`, `refreshSession`, broadcast channel sync — tanpa Google OAuth).
   - `src/components/Auth/AuthShell.tsx`: Split auth layout bergaya Obsidian–Cobalt (`AurpactMark`, `Albert Sans`).
   - `src/components/Security/AuthGate.tsx`: Pelindung route `/orgs/[orgslug]/dash/*` (redirect ke `/login?next=...` bila unauthenticated).
2. **Auth Pages (`src/app/auth/`):**
   - `layout.tsx`, `login/page.tsx`, `signup/page.tsx`, `forgot/page.tsx`, `reset/page.tsx`, `verify-email/page.tsx`, `magic/page.tsx` (tanpa tombol Google).
3. **Workspace Portal & Dashboard Shell (`src/app/orgs/[orgslug]/`):**
   - `layout.tsx`, `(withmenu)/layout.tsx`, `(withmenu)/page.tsx` (portal katalog workspace).
   - `dash/layout.tsx` (sidebar navigasi: Overview, Products, Simulator, Offers, Outbox [Phase 2], Leads [Phase 2], Users, Settings, Account + tombol Logout).
   - `dash/page.tsx`, `dash/users/page.tsx`, `dash/org/page.tsx`, `dash/account/page.tsx`.
   - `dash/outbox/page.tsx` & `dash/leads/page.tsx` (shell Phase 2 agar tidak ada broken link).

### Wave 3 — Brian: Phase 1 Dashboard UI, Seeding, Tests & Verifikasi Akhir
- [x] Implementasi Wave 3 dan verifikasi gate selesai (`15a8b42`, pushed ke `origin/dev`).

1. **Phase 1 UI Pages (`src/app/orgs/[orgslug]/dash/`):**
   - `products/page.tsx`: Tabel & form modal/drawer CRUD `Product` (SKU, harga, `minPrice`, `maxDiscountPct`, `verifiedFacts`, status aktif).
   - `simulator/page.tsx`: Dealing Brain Console terhubung ke `/api/orgs/[orgslug]/dealing/simulate` (pilih produk DB, uji pesan, lihat intent, stage, hasil Fact/Price Auditor, dan simpan draft/offer).
   - `offers/page.tsx`: Tabel `DealOffer` + form buat penawaran terkunci guardrail.
2. **Database Seed (`prisma/seed.ts`):**
   - Idempotent seed: workspace `aurenco-core`, owner default (`owner@aurpact.local`), dan 2 produk sampel (`Aurpact Growth Plan`, `Aurpact Enterprise Setup`) beserta `verifiedFacts`.
3. **Automated Tests (`tests/`):**
   - `tests/auth-security.test.ts`: hashing `scrypt`, JWT sign/verify, CSRF cross-origin reject, open-redirect sanitizer.
   - `tests/proxy-routing.test.ts`: aturan rewrite `/login`, `/dash`, `/health`, `/redirect_from_auth`, dan non-eksistensi Google route.
   - `tests/phase1-guardrails.test.ts`: Fact/Price Auditor, hybrid `classifyIntentWithFallback`, validasi `Product` & `DealOffer`.
4. **Verifikasi Gate:**
   - `npx prisma generate && npx prisma db push && npm run db:seed`
   - `npm run typecheck && npm test && npm run build`
   - Smoke test alur browser: `/` → `/login` / `/signup` → `/dash/products` → `/dash/simulator` → `/dash/offers`.

---

## 5. Catatan Penyelesaian Phase 1 (26 Des 2026)

- Commit integrasi Phase 1: `15a8b42` di `dev` (Codexy Wave 1 + 2A, Brian Wave 2B + 3, persiapan Tefany).
- Verifikasi: `pnpm typecheck` lolos; `pnpm test` 25/25 lolos; `prisma db push` sinkron; `pnpm db:seed` idempotent (2× jalan); smoke browser login → CRUD produk → simulator → buat penawaran → logout lolos termasuk viewport mobile 390px tanpa overflow.
- Catatan lingkungan: `next build` default Turbopack gagal karena sandbox menolak binding port worker CSS (`EPERM`); `next build --webpack` lolos penuh. Jalankan build di shell pengguna biasa atau pakai `--webpack` bila menemui panic yang sama.
- Kredensial seed lokal: `owner@aurpact.local` / `AurpactOwner2026!` (dapat dioverride via `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD`).

---

## 6. Rencana Redesign Landing Page — Animasi Demo Ala Nullify (Tugas Codexy)

**Referensi Animasi:** `https://supply.madebyoversight.com/templates?t=nullify` (Nullify by Oversight — SaaS clean aesthetic, smooth hero entrance, sticky scroll-triggered transitions, bento feature cards).
**Referensi Warna Wajib:** Color plate resmi Aurpact (`asset-dev/color-plate.jpeg`):
- Obsidian `#09090B`, Zinc-900 `#18181B`, Zinc-600 `#3F3F46`, Zinc-500 `#71717A`, Zinc-100 `#F4F4F5`, Zinc-50 `#FAFAFA`
- Cobalt `#2563EB` (`hover #1D4ED8`, teks putih), Blue-500 `#3B82F6`, Blue-400 `#60A5FA` (teks aksen di surface gelap), Blue-100 `#DBEAFE`
- Emerald `#10B981` (`#D1FAE5`/`#065F46`), Amber `#F59E0B` (`#FEF3C7`/`#92400E`), Rose `#EF4444` (`#FEE2E2`/`#991B1B`), Indigo `#6366F1`
- Surface: White `#FFFFFF`, Slate-100 `#F1F5F9`, Slate-200 `#E2E8F0`, Slate-300 `#CBD5E1`
**Motif UI Dipertahankan:** Geometri `ui-baru.webp` (`rounded-[28px]`/`rounded-[22px]`/`rounded-[16px]`, pill controls, `PipelineFunnelBar`, `StatusGaugeCard`, `DarkActivityPanel`, `RecordCard`).

### Scope & Target Implementasi (Codexy)
- [x] **Hero Entrance & Live Demo Window (`#atas`):** Headline tajam + CTA (`Coba demo interaktif`, `Masuk`) + preview jendela produk Aurpact yang beranimasi halus menampilkan alur singkat (pesan Budi masuk → cek guardrail DB → draf Rp 2.125.000 siap ditinjau owner). Gunakan `transform`-only animation agar tetap tampil `opacity: 1` sejak frame awal.
- [x] **Scroll dan scrollback:** Posisi visual setiap bagian mengikuti posisi gulir. Di desktop dan tablet, monitor 16:9 Simulator dan Outbox bergeser dari tengah ke sisi berlawanan untuk membuka teks. Saat digulir balik, keduanya kembali ke tengah. Cuplikan Ringkasan, Leads, Simulator, Outbox, dan Penawaran diambil langsung dari workspace lokal yang berisi delapan lead seed dalam delapan tahap.
- [x] **Bento Grid Fitur Produk:** Kartu bento modern (`rounded-[22px]`) untuk menampilkan 4 kapabilitas inti (Katalog & Guardrail Harga, Dealing Brain & Fact Auditor, Approval Outbox HITL, Adapter Channel & Payment) dengan micro-interaction hover yang halus.
- [x] **Interactive Simulator (`#simulator`):** Desktop mulai 1024 px menampilkan hasil statis Simulator dan Outbox tanpa kontrol. Tablet dan ponsel menyediakan slider diskon serta simulasi persetujuan dan pembayaran.
- [x] **FAQ & CTA WhatsApp (`#faq`, `#mulai`):** Pertahankan alur PAS, navigasi bab `LandingChapters`, CTA WhatsApp Bisnis Auren (`https://wa.me/6281930383099`), serta link `/login` dan `/signup`.

### Kepemilikan File
- `src/app/page.tsx`
- `src/components/LandingChapters.tsx`
- `src/components/LandingMotion.tsx`
- `src/components/NullifyLandingSections.tsx`
- `src/components/NullifyMonitor.tsx`
- `public/demo/aurpact-dashboard/*.webp`
- `src/components/HeroOutboxFragment.tsx`
- `src/components/DealStateStrip.tsx`
- `src/components/PinnedSimulator.tsx`
- `src/components/InteractiveSectionSync.tsx`
- `src/components/FaqIndex.tsx`
- `src/components/WorkspaceCta.tsx`
- `src/app/globals.css` (hanya penambahan keyframes/utility animasi minimal untuk landing page; jangan ubah token palet resmi)

### Batasan Teknis & Verifikasi
- Wajib mendukung `@media (prefers-reduced-motion: reduce)` dan tidak memakai `opacity: 0` reveal gate yang menyembunyikan konten bawah pada tangkapan layar penuh/SSR.
- Pastikan tidak ada horizontal overflow atau error hydration pada viewport `1440px`, `768px`, `390px`, dan ukuran minimum ponsel `360 × 800 px`.
- Jalankan setelah selesai:
  - `npm run typecheck`
  - `npm test` (minimal seluruh 34/34 test tetap lulus)
  - `npx next build --webpack`
  - `git diff --check`
  - Verifikasi visual Chromium pada `/`: cek animasi hero entrance, scroll maju dan mundur dari hero hingga footer, rasio monitor 16:9, tanggal pada menu bar, interaksi slider `#simulator`, dan tautan CTA/auth.


### Hasil implementasi dan verifikasi

- [x] Emulasi ponsel sentuh Chromium 360 × 800 px lulus dari navbar hingga footer. Empat layar monitor tampil utuh, delapan bagian merespons gulir dua arah, dan demo diskon serta persetujuan sampai Lunas berfungsi.
- Landing page `/` memakai entrance hero dan gerakan yang mengikuti posisi scroll dalam dua arah. Preview perangkat dihapus. Ketujuh cuplikan berasal dari dashboard lokal `Aurenco Core` dengan delapan lead dan delapan tahap pipeline. Simulator dijalankan dengan penyimpanan dimatikan. Cuplikan Terkirim dan Lunas memakai catatan seed yang sudah ada.
- Typecheck, `npm test`, hitungan individual 34/34, build produksi Webpack, dan `git diff --check` lulus.
- Referensi Nullify dibuka langsung di Chromium pada 1440, 768, dan 390 px, lalu ditinjau saat gulir turun dan kembali ke atas. Monitor 16:9 Simulator dan CTA dipotong di sisi kanan pada desktop, sedangkan Outbox dipotong di kiri. Di tablet, monitor Simulator dan Outbox bergeser hingga sebagian kecil terlihat. Di ponsel di bawah 768 px, monitor tampil utuh di bawah kontrol dan bergerak vertikal saat digulir. Mode reduced motion menampilkan teks dan monitor berurutan. Menu bar mock menampilkan tanggal utuh. Kaki monitor memakai penyangga logam dan alas dengan lebar proporsional.
- Chromium pada build produksi lulus di 1440, 768, 390, dan 320 px. Delapan bagian bergerak mengikuti posisi gulir saat turun dan kembali ke atas. Mode reduced motion, tanggal, rasio layar, interaksi demo, navigasi, dan tujuan WhatsApp terverifikasi. Tidak ditemukan overflow horizontal atau error runtime dan hydration.
