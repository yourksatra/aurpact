"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/Contexts/AuthContext";
import { Alert, Button, Field, Input, PasswordInput, Spinner } from "@/components/ui";

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/dash";
  }
  return value;
}

function LoginForm() {
  const { status, signIn } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(next);
    }
  }, [status, next, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    const result = await signIn(email.trim(), password);
    if (!result.ok) {
      setError(result.error ?? "Tidak dapat masuk.");
      setSubmitting(false);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  if (status === "authenticated") {
    return <Spinner label="Sudah masuk. Membuka dashboard…" />;
  }

  return (
    <div>
      <p className="text-[12px] font-medium tracking-[0.08em] text-[#1F242A] uppercase">
        Workspace Aurpact
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A]">
        Masuk ke workspace
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-[#525A62]">
        Kelola produk, guardrail harga, dan simulator dealing tim Anda.
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        {error ? <Alert>{error}</Alert> : null}

        <Field label="Email" htmlFor="login-email">
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@perusahaan.com"
          />
        </Field>

        <Field label="Kata sandi" htmlFor="login-password">
          <PasswordInput
            id="login-password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
          />
        </Field>

        <div className="flex items-center justify-between gap-3 text-[13px]">
          <Link
            href="/forgot"
            className="font-medium text-[#525A62] underline decoration-[#CBD5E1] underline-offset-4 hover:text-[#1F242A]"
          >
            Lupa kata sandi?
          </Link>
          <Link
            href="/auth/magic"
            className="font-medium text-[#525A62] underline decoration-[#CBD5E1] underline-offset-4 hover:text-[#1F242A]"
          >
            Masuk dengan tautan email
          </Link>
        </div>

        <Button type="submit" disabled={submitting} className="h-11 w-full">
          {submitting ? "Memeriksa…" : "Masuk"}
        </Button>
      </form>

      <p className="mt-6 border-t border-[#E5E9ED] pt-5 text-[14px] text-[#525A62]">
        Belum punya akun?{" "}
        <Link
          href="/signup"
          className="font-medium text-[#1F242A] underline decoration-[#C8D0D8] underline-offset-4 hover:decoration-[#1F242A]"
        >
          Daftar workspace
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Spinner label="Memuat halaman masuk…" />}>
      <LoginForm />
    </Suspense>
  );
}
