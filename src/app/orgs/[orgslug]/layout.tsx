import { AuthProvider } from "@/components/Contexts/AuthContext";

export default async function OrgLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgslug: string }>;
}) {
  await params;
  return <AuthProvider>{children}</AuthProvider>;
}
