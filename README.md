# Aurpact — Pacta by Auren

> *Latin: **pactum** — perjanjian / kesepakatan.*
> **Human-Governed AI Sales & Dealing OS.**

Platform penjualan dan negosiasi berbasis AI yang menggabungkan **riset & outreach terstruktur** dengan **mesin negosiasi sadar-tahap hingga closing**, di mana owner memegang kendali penuh melalui **Approval Outbox** dan **batas komersial yang dikunci di backend**.

Dirancang sebagai **repo operasional pertama Aurenco** (*dogfooding* untuk tim internal terlebih dahulu), sekaligus siap dikomersialkan sebagai produk SaaS multi-tenant (`Workspace` isolation, clean-room license tanpa ketergantungan AGPL).

## Mengapa Aurpact?

- **Bukan sekadar cold outreach:** Menghubungkan alur dari lead masuk, kualifikasi, negosiasi, penawaran harga, hingga invoice, verifikasi pembayaran, dan status *won/lost*.
- **Anti-halusinasi harga & janji:** Harga, diskon maksimal, dan syarat transaksi dikunci di backend (`Product` & `Guardrails`), bukan diserahkan ke prompt LLM.
- **Human-in-the-Loop (HITL) Outbox:** Draf AI yang menyentuh penawaran harga, bantahan berat, atau penagihan menunggu persetujuan owner sebelum terkirim.
- **Channel & Payment Agnostic:** Core engine berkomunikasi lewat `ChannelAdapter` dan `PaymentAdapter` sehingga provider bisa ditambahkan lewat registry tanpa mengubah logika inti.

## Tech Stack

- **App & API:** Next.js (App Router), TypeScript, Tailwind CSS
- **Database:** PostgreSQL 16 (`pgvector/pgvector:pg16`) + Prisma ORM
- **AI Layer:** OpenAI-compatible HTTP client (OpenAI / OpenRouter / Ollama)
- **Integrasi:** adapter channel (Gmail SMTP, Fonnte) dan pembayaran transfer bank manual; kredensial dienkripsi AES-256-GCM di database.

## Quickstart (Development)

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:generate
pnpm db:push
pnpm db:seed
pnpm dev
```

Buka `http://localhost:3000`. Akun demo seed lokal: `owner@aurpact.local` / `AurpactOwner2026!` (hanya untuk development).

Perintah pengujian:

```bash
pnpm typecheck
pnpm test
npx next build --webpack   # gunakan --webpack bila Turbopack diblokir sandbox/port worker
```

> Catatan: `next build` default Turbopack dapat gagal di lingkungan sandbox dengan `EPERM`; build produksi yang dipakai di repo ini adalah `--webpack`.

---

## Deploy Produksi (VPS + Docker Compose)

### 1. Siapkan environment

Buat `.env.production` (jangan commit ke git) di root repo:

```bash
POSTGRES_USER=aurpact
POSTGRES_DB=aurpact
POSTGRES_PASSWORD=<password DB kuat, tanpa karakter URL khusus atau URL-encode>
APP_PORT=3000
NEXT_PUBLIC_APP_URL=https://app.example.com
NEXT_PUBLIC_APP_NAME="Aurpact — Pacta by Auren"
INSTANCE_TENANCY=single
DEFAULT_WORKSPACE_SLUG=aurenco-core

# Wajib: 32+ karakter acak
AUTH_SECRET=<openssl rand -base64 48>
# Wajib: 32 byte acak dikodekan 64 karakter hex
INTEGRATION_ENCRYPTION_KEY=<openssl rand -hex 32>

# Opsional LLM
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=
LLM_MODEL=gpt-4o-mini

# Hanya saat seeding pertama (RUN_PRODUCTION_SEED=true pada up pertama)
RUN_PRODUCTION_SEED=true
SEED_OWNER_EMAIL=owner@domain-anda.id
SEED_OWNER_PASSWORD=<min 12 karakter, huruf besar/kecil + angka>
SEED_OWNER_NAME="Owner Aurenco"
SEED_WORKSPACE_NAME="Aurenco Core"
```

Aturan `.env.production`:
- Tanpa password default: `docker-compose.prod.yml` menolak jalan bila `POSTGRES_PASSWORD`, `AUTH_SECRET`, `INTEGRATION_ENCRYPTION_KEY`, atau `NEXT_PUBLIC_APP_URL` kosong.
- `SEED_OWNER_PASSWORD` tidak boleh sama dengan password demo dan harus memenuhi kebijakan kuat; seed produksi tidak membuat produk/lead sampel.
- Setelah owner dibuat, set `RUN_PRODUCTION_SEED=false` (atau hapus baris seed) agar startup berikutnya tidak menjalankan seed lagi.

### 2. Jalankan stack

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.production ps
docker compose -f docker-compose.prod.yml --env-file .env.production logs -f app
```

Entrypoint container:
1. `prisma migrate deploy` — menerapkan migrasi yang tertunda;
2. `tsx prisma/seed-production.ts` — hanya bila `RUN_PRODUCTION_SEED=true`;
3. `next start` di port `3000` (hanya di-publish ke `127.0.0.1:${APP_PORT}`; pasang reverse proxy TLS seperti Caddy/Nginx di depan).

Health check: `GET /api/health` mengembalikan `503` bila PostgreSQL tidak dapat dijangkau, konfigurasi wajib hilang, atau antrean bermasalah. Docker healthcheck dan reverse proxy dapat memakai endpoint ini.

### 3. Migrasi database

- Development: `pnpm db:push` atau `pnpm exec prisma migrate dev`.
- Produksi: migrasi otomatis dijalankan entrypoint (`prisma migrate deploy`). Manual:
  ```bash
  docker compose -f docker-compose.prod.yml --env-file .env.production exec app ./node_modules/.bin/prisma migrate deploy
  ```
- Database kosong dapat menjalankan `prisma migrate deploy` pada tahap verifikasi. Untuk database yang sudah berisi data dan belum memiliki riwayat Prisma, siapkan backup dan bandingkan skema database dengan `prisma/migrations/0_baseline/migration.sql`. Jika cocok, jalankan `prisma migrate resolve --applied 0_baseline` terhadap database tersebut sebelum startup pertama, lalu jalankan `prisma migrate deploy`. Jika skema berbeda, rekonsiliasi di salinan database terlebih dahulu.

### 4. Backup & restore

Backup harian terkompresi (format custom `pg_dump`, terverifikasi header `PGDMP`):

```bash
# Manual
COMPOSE_FILE=docker-compose.prod.yml BACKUP_DIR=/var/backups/aurpact ./scripts/backup-db.sh

# Cron 02:30 WIB, retensi 14 hari
30 2 * * * cd /opt/aurpact && COMPOSE_FILE=docker-compose.prod.yml BACKUP_DIR=/var/backups/aurpact ./scripts/backup-db.sh >> /var/log/aurpact-backup.log 2>&1
```

- Retensi dapat diatur lewat `RETENTION_DAYS` (default 14) dan `KEEP_LAST` (jumlah berkas terbaru yang disimpan).
- Salin berkas `backups/aurpact-*.dump` ke penyimpanan off-site (S3/rsync) karena volume server bisa hilang.
- Restore (menimpa data berjalan; otomatis membuat backup pengaman dulu):
  ```bash
  CONFIRM_RESTORE=yes COMPOSE_FILE=docker-compose.prod.yml ./scripts/restore-db.sh backups/aurpact-YYYYMMDDTHHMMSSZ.dump
  ```
- Uji restore berkala ke database terpisah sebelum pilot dinyatakan siap.

### 5. Runbook rotasi secret

**`AUTH_SECRET`** (menandatangani access token):
1. Umumkan jendela maintenance singkat; pengguna akan diminta login ulang (refresh token di DB tidak terpengaruh).
2. Ganti nilai di `.env.production` (`openssl rand -base64 48`).
3. `docker compose -f docker-compose.prod.yml --env-file .env.production up -d app` (recreate app saja).
4. Verifikasi login/logout dan `GET /api/health`.

**`INTEGRATION_ENCRYPTION_KEY`** (AES-256-GCM untuk secret channel/payment):
- Envelope menyimpan versi (`v1`) dan mengikat ciphertext ke `workspaceId + providerKey`. Mengganti key membuat secret lama tidak bisa didekripsi.
- Prosedur: masuk sebagai Owner/Admin → buka pengaturan Channels/Payments → simpan ulang kredensial (secret baru) setelah key diganti, atau lakukan re-enkripsi terkontrol sebelum mengganti key. Jangan menampilkan/menyalin plaintext ke log.
- Langkah aman: siapkan key baru (`openssl rand -hex 32`) → set sementara di environment terkontrol → simpan ulang kredensial tiap provider aktif → ganti `INTEGRATION_ENCRYPTION_KEY` permanen → restart app → uji koneksi tiap provider.
- Jika key hilang, satu-satunya jalur adalah input ulang kredensial provider (secret tidak dapat dipulihkan dari ciphertext).

**Webhook secret** (bila provider webhook diaktifkan di pengaturan channel):
1. Buat secret acak baru (`openssl rand -hex 32`), perbarui di dashboard provider dan di pengaturan Aurpact.
2. Verifikasi pengiriman webhook uji diterima; event lama dengan signature lama akan ditolak (sesuai harapan).
3. Catat waktu rotasi di audit log operasional.

**Password owner / akun**:
- Owner dapat mengganti password lewat **Akun** (`/dash/account`); perubahan mencabut sesi lain. Untuk reset darurat di server, jalankan seed produksi dengan `SEED_OWNER_RESET_PASSWORD=true` sekali saja lalu matikan kembali.

### 6. Checklist siap pilot

- [ ] `AUTH_SECRET`, `INTEGRATION_ENCRYPTION_KEY`, `POSTGRES_PASSWORD` kuat dan tidak default.
- [ ] `prisma migrate deploy` bersih di database produksi; `RUN_PRODUCTION_SEED=false` setelah owner dibuat.
- [ ] `/api/health` sehat (DB, konfigurasi, antrean) dan reverse proxy TLS aktif.
- [ ] Kredensial Gmail SMTP dan Fonnte diuji dari halaman Channels; kuota Fonnte 1.000 pesan/bulan terlihat.
- [ ] Rekening transfer manual terisi di halaman Payments; invoice → verifikasi lunas → lead `won` diuji.
- [ ] Backup harian berjalan, berkas tersalin off-site, dan restore sudah diuji.
- [ ] Rotasi secret terdokumentasi dan dicoba di staging.

Lihat [PLAN.md](./PLAN.md) dan [TODO.md](./TODO.md) untuk rincian arsitektur dan status pengembangan.
