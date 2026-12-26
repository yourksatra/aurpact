import type { Metadata } from "next";
import { AuthProvider } from "@/components/Contexts/AuthContext";
import { AuthShell } from "@/components/Auth/AuthShell";

export const metadata: Metadata = {
  title: "Masuk · Aurpact",
  description: "Masuk ke workspace Aurpact untuk mengelola katalog, guardrail, dan simulasi dealing.",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AuthShell>{children}</AuthShell>
    </AuthProvider>
  );
}
