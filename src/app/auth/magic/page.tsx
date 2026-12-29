"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth, type AuthEmailDelivery } from "@/components/Contexts/AuthContext";
import { Alert, Button, Field, Input, Spinner } from "@/components/ui";

function MagicContent() {
  const { requestMagicLink, redeemMagicLink } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [debugToken, setDebugToken] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<AuthEmailDelivery | undefined>(undefined);
  const [redeeming, setRedeeming] = useState(Boolean(token));
  const ran = useRef(false);

  useEffect(() => {
    if (!token || ran.current) return;
    ran.current = true;
    void redeemMagicLink(token).then((result) => {
      if (result.ok) {
        router.replace("/dash");
        router.refresh();
        return;
      }
      setError(result.error ?? "Tautan masuk tidak valid atau kedaluwarsa.");
      setRedeeming(false);
    });
  }, [token, redeemMagicLink, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    const result = await requestMagicLink(email.trim());
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "Gagal membuat tautan masuk.");
      return;
    }
    setDebugToken(result.debugToken ?? null);
    setDelivery(result.delivery);
    setSent(true);
  }

  if (token && redeeming) {
    return (
      <div>
        <p className="text-[12px] font-medium tracking-[0.08em] text-[#09090B] uppercase">
          Tautan masuk
        </p>
        <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B]">
          Memeriksa tautan
        </h1>
        <div className="mt-8">
          <Spinner label="Membuat sesi dari tautan email…" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="text-[12px] font-medium tracking-[0.08em] text-[#09090B] uppercase">
        Tautan masuk
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B]">
        Masuk tanpa kata sandi
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-[#52525B]">
        Kami buatkan tautan sekali pakai lewat email. Tautan berlaku 30 menit.
      </p>

      {error ? <Alert className="mt-6">{error}</Alert> : null}

      {sent ? (
        <div className="mt-7 space-y-4">
          {delivery && delivery !== "sent" ? (
            <Alert tone="warning">
              Tautan masuk belum terkirim lewat email karena layanan email belum
              dikonfigurasi, nonaktif, atau gagal. Hubungi Owner/Admin workspace untuk
              memeriksa Gmail SMTP di menu Channel.
            </Alert>
          ) : (
            <Alert tone="success">
              Jika email terdaftar, tautan masuk sudah dikirim. Periksa kotak masuk
              Anda.
            </Alert>
          )}
          {debugToken ? (
            <Alert tone="info">
              Lingkungan dev:{" "}
              <Link
                href={`/auth/magic?token=${encodeURIComponent(debugToken)}`}
                className="font-medium underline underline-offset-2"
              >
                buka tautan masuk
              </Link>
              .
            </Alert>
          ) : null}
          <Link
            href="/login"
            className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F4F4F5] text-[14px] font-semibold text-[#09090B] hover:bg-[#E2E8F0]"
          >
            Kembali ke halaman masuk
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <Field label="Email" htmlFor="magic-email">
            <Input
              id="magic-email"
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
            {submitting ? "Membuat tautan…" : "Kirim tautan masuk"}
          </Button>
        </form>
      )}

      <p className="mt-6 border-t border-[#F1F5F9] pt-5 text-[14px] text-[#52525B]">
        Pakai kata sandi?{" "}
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

export default function MagicPage() {
  return (
    <Suspense fallback={null}>
      <MagicContent />
    </Suspense>
  );
}
