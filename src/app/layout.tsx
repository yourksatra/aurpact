import type { Metadata } from "next";
import { Albert_Sans } from "next/font/google";
import "./globals.css";

const albertSans = Albert_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-albert",
});

export const metadata: Metadata = {
  title: "Aurpact — Pacta by Auren",
  description:
    "Human-Governed AI Sales & Dealing OS. Kualifikasi prospek, negosiasi sadar tahap, guardrail harga database, dan Approval Outbox.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={albertSans.variable}>
      <body className="min-h-[100svh] antialiased">{children}</body>
    </html>
  );
}
