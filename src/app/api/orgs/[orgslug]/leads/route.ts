import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { leadChannels, leadFields, pipelineStage } from "@/lib/dealing/pipeline";
import { PIPELINE_STAGES } from "@/lib/dealing/state";
import { workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string }> };

export async function GET(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async workspaceId => {
    const search = new URL(request.url).searchParams;
    const filter = z.object({
      pipeline: pipelineStage.optional(),
      channel: z.enum(leadChannels).optional(),
      q: z.string().trim().max(200).optional(),
    }).parse({
      pipeline: search.get("pipeline") || undefined,
      channel: search.get("channel") || undefined,
      q: search.get("q") || undefined,
    });
    const where: Prisma.LeadWhereInput = { workspaceId, channel: filter.channel };
    if (filter.q) where.OR = [
      { name: { contains: filter.q, mode: "insensitive" } },
      { contact: { contains: filter.q, mode: "insensitive" } },
    ];
    const pipelineGroups = {
      by: ["pipeline"], where, orderBy: { pipeline: "asc" }, _count: { _all: true },
    } satisfies Prisma.LeadGroupByArgs;
    const groupsQuery = prisma.lead.groupBy(pipelineGroups);
    const listQuery = prisma.lead.findMany({
      where: { ...where, pipeline: filter.pipeline }, orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    });
    const [leads, groups] = await prisma.$transaction([listQuery, groupsQuery], { isolationLevel: "RepeatableRead" });
    const summary = Object.fromEntries(PIPELINE_STAGES.map(stage => [
      stage, groups.find(group => group.pipeline === stage)?._count._all ?? 0,
    ]));
    return Response.json({ leads, summary });
  });
}

export async function POST(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async workspaceId => {
    const data = leadFields.strict().parse(await request.json());
    const lead = await prisma.lead.create({ data: { ...data, workspaceId } });
    return Response.json({ lead }, { status: 201 });
  });
}
