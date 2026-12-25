# Aurpact (Pacta by Auren) — Development Plan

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

## 2. Roadmap 4 Fase

### Phase 0 — Fondasi & Simulator (Current)
- [x] Inisialisasi single-stack Next.js + TypeScript + Tailwind + Prisma + PostgreSQL.
- [x] Schema database inti (`Workspace`, `Product`, `Lead`, `ConversationMessage`, `OutboundDraft`, `DealOffer`).
- [x] Kontrak `ChannelAdapter` & `PaymentAdapter` + implementasi Mock untuk simulasi lokal.
- [x] Dealing State Machine & Guardrail harga dasar + unit test (`node --test`).
- [x] Halaman awal + Simulator chat interaktif untuk menguji transisi stage & guardrail tanpa channel eksternal.

### Phase 1 — Catalog, Guardrails & Dealing Brain
- [ ] CRUD `Product` (SKU, harga dasar, `minPrice`, `maxDiscountPct`, deskripsi terverifikasi).
- [ ] AI Draft Engine (OpenAI-compatible client) dengan *structured output* dan *fact/price auditor*.
- [ ] Integrasi LLM fallback pada intent classifier saat aturan deterministik tidak cukup.
- [ ] API pembuatan `DealOffer` yang otomatis memvalidasi batas harga sebelum membuat draf.

### Phase 2 — Owner Outbox & Pipeline Dashboard
- [ ] Outbox Review UI (`Approve`, `Edit`, `Reject`, diff tracking `aiBody` vs `body`).
- [ ] Pipeline Board / Table (`new -> contacted -> qualifying -> negotiating -> proposal_sent -> payment_pending -> won | lost`).
- [ ] Audit trail percakapan penuh per lead (inbound + outbound + catatan internal).

### Phase 3 — Live Channel & Payment Adapters
- [ ] Implementasi `ChannelAdapter` pilihan (WhatsApp / Email) + pacing, quiet hours, dan `STOP` opt-out.
- [ ] Implementasi `PaymentAdapter` pilihan (Midtrans / Xendit / Stripe) + webhook verifikasi tanda tangan untuk auto-mark `won`.

### Phase 4 — Lead Acquisition & Knowledge Memory
- [ ] Impor CSV/API dan modul sumber prospek (crawler website / Google Places / Maps adapter).
- [ ] Knowledge Base + `pgvector` untuk pencarian FAQ/studi kasus dan penyesuaian gaya bahasa owner.
