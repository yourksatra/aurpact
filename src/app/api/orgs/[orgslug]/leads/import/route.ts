import { z } from "zod";
import { prisma } from "@/lib/db";
import { maxImportChars, maxImportRows, parseLeadCsv, prepareLeadImport } from "@/lib/dealing/lead-import";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string }> };

const batch = z.array(z.unknown()).max(maxImportRows);
const jsonBatch = z.union([batch, z.object({ leads: batch }), z.object({ csv: z.string() })]);

export async function POST(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async workspaceId => {
    const raw = await request.text();
    if (raw.length > maxImportChars) throw new CatalogError(413, "Berkas impor terlalu besar.");
    const type = request.headers.get("content-type") ?? "";
    const input = type.includes("application/json") ? jsonBatch.parse(JSON.parse(raw)) : { csv: raw };
    const rows = "csv" in input ? parseLeadCsv(input.csv) :
      (Array.isArray(input) ? input : input.leads).map((value, index) => ({ row: index + 1, value }));

    return await prisma.$transaction(async tx => {
      const existing = await tx.lead.findMany({ where: { workspaceId }, select: { contact: true } });
      const { accepted, skipped, errors } = prepareLeadImport(rows, existing.map(lead => lead.contact));
      const { count } = accepted.length ?
        await tx.lead.createMany({ data: accepted.map(lead => ({ ...lead, workspaceId })) }) :
        { count: 0 };
      return Response.json({ created: count, skipped, errors }, { status: count ? 201 : 200 });
    }, { isolationLevel: "Serializable" });
  });
}
