"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useAuth } from "@/components/Contexts/AuthContext";
import { Alert, Button, Field, Input } from "@/components/ui";

export default function ForgotPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [debugToken, setDebugToken] = useState<string | null>(null);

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
    setSent(true);
  }

  return (
    <div>
      <p className="text-[12px] font-medium tracking-[0.08em] text-[#1F242A] uppercase">
        Reset kata sandi
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A]">
        Lupa kata sandi?
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-[#525A62]">
        Masukkan email akun Anda. Kami buatkan tautan untuk mengganti kata
        sandi.
      </p>

      {sent ? (
        <div className="mt-7 space-y-4">
          <Alert tone="success">
            Jika alamat email terdaftar, tautan reset sudah dibuat dan berlaku
            selama 30 menit.
          </Alert>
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
            className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#C8D0D8] bg-[#DDE3E8] text-[14px] font-semibold text-[#1F242A] transition-colors hover:bg-[#D2DAE0]"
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

      <p className="mt-6 border-t border-[#E5E9ED] pt-5 text-[14px] text-[#525A62]">
        Ingat kata sandi?{" "}
        <Link
          href="/login"
          className="font-medium text-[#1F242A] underline decoration-[#C8D0D8] underline-offset-4 hover:decoration-[#1F242A]"
        >
          Masuk
        </Link>
      </p>
    </div>
  );
}
