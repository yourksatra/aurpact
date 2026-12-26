"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/Contexts/AuthContext";
import { Alert, Button, Field, Input, PasswordInput } from "@/components/ui";

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/dash";
  }
  return value;
}

function SignupForm() {
  const { signUp } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
    const result = await signUp(name.trim(), email.trim(), password);
    if (!result.ok) {
      setError(result.error ?? "Pendaftaran gagal.");
      setSubmitting(false);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <div>
      <p className="text-[12px] font-medium tracking-[0.08em] text-[#1F242A] uppercase">
        Mulai workspace
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1F242A]">
        Buat akun Aurpact
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-[#525A62]">
        Akun pertama di instance ini menjadi owner workspace default Aurenco
        Core.
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        {error ? <Alert>{error}</Alert> : null}

        <Field label="Nama lengkap" htmlFor="signup-name">
          <Input
            id="signup-name"
            name="name"
            autoComplete="name"
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama Anda"
          />
        </Field>

        <Field label="Email" htmlFor="signup-email">
          <Input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@perusahaan.com"
          />
        </Field>

        <Field
          label="Kata sandi"
          htmlFor="signup-password"
          hint="Minimal 8 karakter."
        >
          <PasswordInput
            id="signup-password"
            name="new-password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={256}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>

        <Field label="Ulangi kata sandi" htmlFor="signup-confirm">
          <PasswordInput
            id="signup-confirm"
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
          {submitting ? "Membuat akun…" : "Daftar"}
        </Button>
      </form>

      <p className="mt-6 border-t border-[#E5E9ED] pt-5 text-[14px] text-[#525A62]">
        Sudah punya akun?{" "}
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

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}
