"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth, type AuthEmailDelivery } from "@/components/Contexts/AuthContext";
import { Alert, Button, Spinner } from "@/components/ui";

function VerifyEmailContent() {
  const { status, session, verifyEmail } = useAuth();
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [state, setState] = useState<"idle" | "working" | "success" | "error">(
    token ? "working" : "idle"
  );
  const [message, setMessage] = useState<string | null>(null);
  const [debugToken, setDebugToken] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<AuthEmailDelivery | undefined>(undefined);
  const ran = useRef(false);

  useEffect(() => {
    if (!token || ran.current) return;
    ran.current = true;
    void verifyEmail(token).then((result) => {
      if (result.ok) {
        setState("success");
        setMessage("Alamat email berhasil diverifikasi.");
      } else {
        setState("error");
        setMessage(result.error ?? "Tautan verifikasi tidak valid atau kedaluwarsa.");
      }
    });
  }, [token, verifyEmail]);

  async function resend() {
    setState("working");
    setMessage(null);
    const result = await verifyEmail();
    if (!result.ok) {
      setState("error");
      setMessage(result.error ?? "Gagal mengirim verifikasi.");
      return;
    }
    setDebugToken(result.debugToken ?? null);
    setDelivery(result.delivery);
    setState("success");
    setMessage("Tautan verifikasi baru sudah dibuat.");
  }

  return (
    <div>
      <p className="text-[12px] font-medium tracking-[0.08em] text-[#09090B] uppercase">
        Verifikasi email
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B]">
        Verifikasi alamat email
      </h1>

      {state === "working" ? (
        <div className="mt-8">
          <Spinner label="Memverifikasi tautan…" />
        </div>
      ) : null}

      {state === "error" ? (
        <div className="mt-7 space-y-4">
          <Alert>{message}</Alert>
          <Link
            href="/login"
            className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F4F4F5] text-[14px] font-semibold text-[#09090B] hover:bg-[#E2E8F0]"
          >
            Kembali ke halaman masuk
          </Link>
        </div>
      ) : null}

      {state === "success" ? (
        <div className="mt-7 space-y-4">
          <Alert tone="success">{message}</Alert>
          {delivery && delivery !== "sent" ? (
            <Alert tone="warning">
              Email verifikasi belum terkirim karena layanan email belum dikonfigurasi,
              nonaktif, atau gagal. Periksa Gmail SMTP di menu Channel (Owner/Admin).
            </Alert>
          ) : null}
          {debugToken ? (
            <Alert tone="info">
              Lingkungan dev:{" "}
              <Link
                href={`/verify-email?token=${encodeURIComponent(debugToken)}`}
                className="font-medium underline underline-offset-2"
              >
                buka tautan verifikasi
              </Link>
              .
            </Alert>
          ) : null}
          <Link
            href={status === "authenticated" ? "/dash" : "/login"}
            className="inline-flex h-11 w-full items-center justify-center rounded-full bg-[#2563EB] text-[14px] font-semibold text-white hover:bg-[#1D4ED8]"
          >
            {status === "authenticated" ? "Lanjut ke dashboard" : "Ke halaman masuk"}
          </Link>
        </div>
      ) : null}

      {state === "idle" ? (
        <div className="mt-7 space-y-4">
          <p className="text-[15px] leading-relaxed text-[#52525B]">
            {status === "authenticated" && session
              ? session.user.emailVerifiedAt
                ? `Email ${session.user.email} sudah terverifikasi.`
                : `Kirim ulang tautan verifikasi ke ${session.user.email}.`
              : "Buka tautan verifikasi dari email Anda, atau masuk terlebih dahulu untuk mengirim ulang."}
          </p>
          {status === "authenticated" && session && !session.user.emailVerifiedAt ? (
            <Button onClick={resend} className="h-11 w-full">
              Kirim ulang verifikasi
            </Button>
          ) : null}
          <Link
            href={status === "authenticated" ? "/dash" : "/login"}
            className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F4F4F5] text-[14px] font-semibold text-[#09090B] hover:bg-[#E2E8F0]"
          >
            {status === "authenticated" ? "Kembali ke dashboard" : "Masuk"}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailContent />
    </Suspense>
  );
}
