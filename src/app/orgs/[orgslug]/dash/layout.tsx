import type { Metadata } from "next";
import { DashShell } from "@/components/Dash/DashShell";

export const metadata: Metadata = {
  title: "Dashboard · Aurpact",
  description: "Workspace operasional Aurpact: katalog produk, guardrail, simulator dealing, dan penawaran.",
};

export default async function DashLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgslug: string }>;
}) {
  const { orgslug } = await params;
  return <DashShell orgslug={orgslug}>{children}</DashShell>;
}
