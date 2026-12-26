import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const ROLE_LABELS: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  operator: "Operator",
  viewer: "Viewer",
};

export default async function UsersPage({
  params,
}: {
  params: Promise<{ orgslug: string }>;
}) {
  const { orgslug } = await params;
  const session = await getServerSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent("/dash/users")}`);
  }
  const membership = session.workspaces.find((w) => w.slug === orgslug);
  if (!membership) redirect("/dash");

  const members = await prisma.workspaceMember.findMany({
    where: { workspace: { slug: orgslug } },
    select: {
      role: true,
      createdAt: true,
      user: {
        select: { id: true, name: true, email: true, emailVerifiedAt: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[30px]">
            Pengguna workspace
          </h1>
          <p className="mt-1.5 max-w-[64ch] text-[15px] leading-relaxed text-[#52525B]">
            Daftar anggota workspace beserta peran dan status verifikasi email.
          </p>
        </div>
        <span className="rounded-full bg-[#F4F4F5] px-3 py-1 text-[13px] font-medium text-[#3F3F46]">
          {members.length} anggota
        </span>
      </div>

      <div className="mt-7 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E2E8F0] text-[12px] font-medium tracking-[0.04em] text-[#71717A] uppercase">
              <th className="px-5 py-3 font-medium">Nama</th>
              <th className="px-5 py-3 font-medium">Email</th>
              <th className="px-5 py-3 font-medium">Peran</th>
              <th className="px-5 py-3 font-medium">Verifikasi</th>
              <th className="px-5 py-3 font-medium">Bergabung</th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => {
              const isCurrent = member.user.id === session.user.id;
              const isAdmin = member.role === "owner" || member.role === "admin";
              return (
                <tr key={member.user.id} className="border-b border-[#F1F5F9] last:border-0">
                  <td className="px-5 py-3.5 text-[14px] font-medium text-[#09090B]">
                    {member.user.name}
                    {isCurrent ? (
                      <span className="ml-2 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                        Anda
                      </span>
                    ) : null}
                  </td>
                  <td className="px-5 py-3.5 text-[14px] text-[#3F3F46]">
                    {member.user.email}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium ${
                        isAdmin
                          ? "bg-[#EFF6FF] text-[#1D4ED8]"
                          : "bg-[#F4F4F5] text-[#3F3F46]"
                      }`}
                    >
                      {ROLE_LABELS[member.role] ?? member.role}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium ${
                        member.user.emailVerifiedAt
                          ? "bg-[#ECFDF5] text-[#047857]"
                          : "bg-[#F4F4F5] text-[#52525B]"
                      }`}
                    >
                      {member.user.emailVerifiedAt ? "Terverifikasi" : "Belum"}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-[13px] text-[#52525B]">
                    {formatDate(member.createdAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-[13px] leading-relaxed text-[#52525B]">
        Undangan anggota dan perubahan peran granular menyusul di fase
        berikutnya. Akun pertama yang mendaftar otomatis menjadi Owner workspace
        default.
      </p>
    </div>
  );
}
