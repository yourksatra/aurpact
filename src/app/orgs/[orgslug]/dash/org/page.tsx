import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function OrgSettingsPage({
  params,
}: {
  params: Promise<{ orgslug: string }>;
}) {
  const { orgslug } = await params;
  const session = await getServerSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent("/dash/org")}`);
  }
  const membership = session.workspaces.find((w) => w.slug === orgslug);
  if (!membership) redirect("/dash");

  const workspace = await prisma.workspace.findUnique({
    where: { slug: orgslug },
    select: {
      name: true,
      slug: true,
      createdAt: true,
      owner: { select: { name: true, email: true } },
      _count: { select: { members: true, products: true, leads: true } },
    },
  });
  if (!workspace) redirect("/dash");

  const multi = process.env.INSTANCE_TENANCY === "multi";

  return (
    <div>
      <div>
        <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[30px]">
          Pengaturan workspace
        </h1>
        <p className="mt-1.5 max-w-[64ch] text-[15px] leading-relaxed text-[#52525B]">
          Identitas workspace, mode instance, dan ringkasan data operasional.
        </p>
      </div>

      <div className="mt-7 grid gap-5 lg:grid-cols-12">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
          <h2 className="text-[16px] font-semibold text-[#09090B]">Identitas</h2>
          <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <div>
              <dt className="text-[13px] text-[#52525B]">Nama workspace</dt>
              <dd className="mt-0.5 text-[15px] font-medium text-[#09090B]">
                {workspace.name}
              </dd>
            </div>
            <div>
              <dt className="text-[13px] text-[#52525B]">Slug</dt>
              <dd className="mt-0.5 font-mono text-[14px] text-[#09090B]">
                {workspace.slug}
              </dd>
            </div>
            <div>
              <dt className="text-[13px] text-[#52525B]">Owner</dt>
              <dd className="mt-0.5 text-[15px] font-medium text-[#09090B]">
                {workspace.owner?.name ?? "—"}
              </dd>
              {workspace.owner ? (
                <dd className="text-[13px] text-[#52525B]">{workspace.owner.email}</dd>
              ) : null}
            </div>
            <div>
              <dt className="text-[13px] text-[#52525B]">Dibuat</dt>
              <dd className="mt-0.5 text-[15px] font-medium text-[#09090B]">
                {formatDate(workspace.createdAt)}
              </dd>
            </div>
          </dl>

          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[#F1F5F9] pt-5">
            <div>
              <p className="text-[13px] text-[#52525B]">Anggota</p>
              <p className="tabular mt-1 text-[22px] font-semibold text-[#09090B]">
                {workspace._count.members}
              </p>
            </div>
            <div>
              <p className="text-[13px] text-[#52525B]">Produk</p>
              <p className="tabular mt-1 text-[22px] font-semibold text-[#09090B]">
                {workspace._count.products}
              </p>
            </div>
            <div>
              <p className="text-[13px] text-[#52525B]">Leads</p>
              <p className="tabular mt-1 text-[22px] font-semibold text-[#09090B]">
                {workspace._count.leads}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
          <h2 className="text-[16px] font-semibold text-[#09090B]">Mode instance</h2>
          <div className="mt-4 space-y-4 text-[14px] leading-relaxed text-[#3F3F46]">
            <div>
              <p className="text-[13px] text-[#52525B]">Tenancy</p>
              <p className="mt-1 inline-flex rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[12px] font-medium text-[#1D4ED8]">
                {multi ? "Multi-tenant" : "Single-tenant · Aurenco Internal"}
              </p>
            </div>
            <p>
              {multi
                ? "Setiap organisasi diakses lewat rute /orgs/[slug]/dash."
                : "Rute /dash diteruskan ke workspace default oleh proxy Next.js. Struktur /orgs/[slug]/dash tetap tersedia untuk kesiapan multi-tenant."}
            </p>
            <div className="rounded-lg border border-[#F1F5F9] bg-[#FAFAFA] p-3 text-[13px] text-[#52525B]">
              Guardrail harga bersifat per produk: harga dasar, harga lantai,
              batas diskon, dan fakta terverifikasi wajib diisi sebelum produk
              aktif dipakai simulator.
            </div>
            <p className="text-[13px] text-[#52525B]">
              Pengubahan nama dan slug workspace menyusul di fase berikutnya.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
