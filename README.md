# Aurpact — Pacta by Auren

> *Latin: **pactum** — perjanjian / kesepakatan.*
> **Human-Governed AI Sales & Dealing OS.**

Platform penjualan dan negosiasi berbasis AI yang menggabungkan **riset & outreach terstruktur** dengan **mesin negosiasi sadar-tahap hingga closing**, di mana owner memegang kendali penuh melalui **Approval Outbox** dan **batas komersial yang dikunci di backend**.

Dirancang sebagai **repo operasional pertama Aurenco** (*dogfooding* untuk tim internal terlebih dahulu), sekaligus siap dikomersialkan sebagai produk SaaS multi-tenant (`Workspace` isolation, clean-room license tanpa ketergantungan AGPL).

## Mengapa Aurpact?

- **Bukan sekadar cold outreach:** Menghubungkan alur dari lead masuk, kualifikasi, negosiasi, penawaran harga, hingga link pembayaran dan status *won/lost*.
- **Anti-halusinasi harga & janji:** Harga, diskon maksimal, dan syarat transaksi dikunci di backend (`Product` & `Guardrails`), bukan diserahkan ke prompt LLM.
- **Human-in-the-Loop (HITL) Outbox:** Draf AI yang menyentuh penawaran harga, bantahan berat, atau link bayar menunggu persetujuan owner sebelum terkirim.
- **Channel & Payment Agnostic:** Core engine berkomunikasi lewat `ChannelAdapter` dan `PaymentAdapter` sehingga WhatsApp, Email, Webchat, Midtrans, Xendit, atau Stripe bisa dipasang tanpa mengubah logika inti.
- **Single-Stack TypeScript:** Ringkas, mudah di-deploy, dan bebas dari kerumitan dual-runtime atau batasan lisensi AGPL.

## Tech Stack

- **App & API:** Next.js (App Router), TypeScript, Tailwind CSS
- **Database:** PostgreSQL + Prisma ORM
- **AI Layer:** OpenAI-compatible HTTP client (OpenAI / OpenRouter / Ollama)
- **Adapters:** `ChannelAdapter` (Mock Simulator di Phase 0) & `PaymentAdapter` (Mock di Phase 0)

## Quickstart (Phase 0)

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:generate
pnpm db:push
pnpm dev
```

Buka `http://localhost:3000` untuk melihat status workspace dan simulator awal, atau cek `http://localhost:3000/api/health`.

## Verifikasi

```bash
pnpm typecheck
pnpm test
pnpm build
```

Lihat [PLAN.md](./PLAN.md) untuk rincian arsitektur dan roadmap pengembangan.
