"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/Contexts/AuthContext";
import { Alert, Button, Field, PasswordInput } from "@/components/ui";

function ResetForm() {
  const { resetPassword } = useAuth();
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }
    if (password !== confirm) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }
    setSubmitting(true);
    const result = await resetPassword(token, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "Kata sandi gagal diperbarui.");
      return;
    }
    setDone(true);
  }

  return (
    <div>
      <p className="text-[12px] font-medium tracking-[0.08em] text-[#1F242A] uppercase">
        Reset kata sandi
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A]">
        Buat kata sandi baru
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-[#525A62]">
        Semua sesi lama akan dikeluarkan setelah kata sandi diganti.
      </p>

      {!token ? (
        <div className="mt-7 space-y-4">
          <Alert>Tautan reset tidak lengkap atau tidak valid.</Alert>
          <Link
            href="/forgot"
            className="inline-flex h-11 w-full items-center justify-center rounded-full bg-[#F8F000] text-[14px] font-semibold text-[#1F242A] hover:bg-[#EAE200]"
          >
            Minta tautan baru
          </Link>
        </div>
      ) : done ? (
        <div className="mt-7 space-y-4">
          <Alert tone="success">
            Kata sandi sudah diperbarui. Silakan masuk dengan kata sandi baru.
          </Alert>
          <Link
            href="/login"
            className="inline-flex h-11 w-full items-center justify-center rounded-full bg-[#F8F000] text-[14px] font-semibold text-[#1F242A] hover:bg-[#EAE200]"
          >
            Ke halaman masuk
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          {error ? <Alert>{error}</Alert> : null}
          <Field label="Kata sandi baru" htmlFor="reset-password" hint="Minimal 8 karakter.">
            <PasswordInput
              id="reset-password"
              name="new-password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={256}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Field label="Ulangi kata sandi baru" htmlFor="reset-confirm">
            <PasswordInput
              id="reset-confirm"
              name="confirm-password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={256}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </Field>
          <Button type="submit" disabled={submitting} className="h-11 w-full">
            {submitting ? "Menyimpan…" : "Simpan kata sandi"}
          </Button>
        </form>
      )}

      <p className="mt-6 border-t border-[#E5E9ED] pt-5 text-[14px] text-[#525A62]">
        <Link
          href="/login"
          className="font-medium text-[#1F242A] underline decoration-[#C8D0D8] underline-offset-4 hover:decoration-[#1F242A]"
        >
          Kembali ke halaman masuk
        </Link>
      </p>
    </div>
  );
}

export default function ResetPage() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}
