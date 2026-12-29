"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useAuth, type AuthEmailDelivery } from "@/components/Contexts/AuthContext";
import { Alert, Button, Field, Input } from "@/components/ui";

export default function ForgotPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [debugToken, setDebugToken] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<AuthEmailDelivery | undefined>(undefined);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    const result = await requestPasswordReset(email.trim());
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "Permintaan reset gagal.");
      return;
    }
    setDebugToken(result.debugToken ?? null);
    setDelivery(result.delivery);
    setSent(true);
  }

  return (
    <div>
      <p className="text-[12px] font-medium tracking-[0.08em] text-[#09090B] uppercase">
        Reset kata sandi
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B]">
        Lupa kata sandi?
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-[#52525B]">
        Masukkan email akun Anda. Kami buatkan tautan untuk mengganti kata
        sandi.
      </p>

      {sent ? (
        <div className="mt-7 space-y-4">
          {delivery && delivery !== "sent" ? (
            <Alert tone="warning">
              Tautan reset belum terkirim lewat email karena layanan email belum
              dikonfigurasi, nonaktif, atau gagal. Hubungi Owner/Admin workspace untuk
              memeriksa Gmail SMTP di menu Channel.
            </Alert>
          ) : (
            <Alert tone="success">
              Jika alamat email terdaftar, tautan reset sudah dikirim dan berlaku
              selama 30 menit.
            </Alert>
          )}
          {debugToken ? (
            <Alert tone="info">
              Lingkungan dev:{" "}
              <Link
                href={`/reset?token=${encodeURIComponent(debugToken)}`}
                className="font-medium underline underline-offset-2"
              >
                buka tautan reset
              </Link>
              .
            </Alert>
          ) : null}
          <Link
            href="/login"
            className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F4F4F5] text-[14px] font-semibold text-[#09090B] transition-colors hover:bg-[#E2E8F0]"
          >
            Kembali ke halaman masuk
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          {error ? <Alert>{error}</Alert> : null}
          <Field label="Email" htmlFor="forgot-email">
            <Input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@perusahaan.com"
            />
          </Field>
          <Button type="submit" disabled={submitting} className="h-11 w-full">
            {submitting ? "Membuat tautan…" : "Kirim tautan reset"}
          </Button>
        </form>
      )}

      <p className="mt-6 border-t border-[#F1F5F9] pt-5 text-[14px] text-[#52525B]">
        Ingat kata sandi?{" "}
        <Link
          href="/login"
          className="font-medium text-[#09090B] underline decoration-[#E2E8F0] underline-offset-4 hover:decoration-[#09090B]"
        >
          Masuk
        </Link>
      </p>
    </div>
  );
}
