import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { buildFunnel, percentage } from "@/lib/dealing/summary";
import { workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string }> };
const activityLimit = 10;
const activityLead = { select: { id: true, name: true, channel: true } } as const;

export async function GET(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async workspaceId => {
    const where = { lead: { workspaceId } };
    const pipelineArgs = {
      by: ["pipeline"], orderBy: { pipeline: "asc" }, where: { workspaceId }, _count: { _all: true },
    } satisfies Prisma.LeadGroupByArgs;
    const channelArgs = {
      by: ["channel"], orderBy: { channel: "asc" }, where: { workspaceId }, _count: { _all: true },
    } satisfies Prisma.LeadGroupByArgs;
    const pipelineTotals = prisma.lead.groupBy(pipelineArgs);
    const channelTotals = prisma.lead.groupBy(channelArgs);
    const [
      pipelineGroups, channelGroups, guardrailPasses, guardrailChecks,
      messageCount, draftCount, offerCount, noteCount, messages, drafts, offers, notes,
    ] = await prisma.$transaction([
      pipelineTotals,
      channelTotals,
      prisma.outboundDraft.count({ where: { ...where, auditorPassed: true } }),
      prisma.outboundDraft.count({ where: { ...where, OR: [{ auditorPassed: true }, { auditorNotes: { isEmpty: false } }] } }),
      prisma.conversationMessage.count({ where }),
      prisma.outboundDraft.count({ where }),
      prisma.dealOffer.count({ where }),
      prisma.leadNote.count({ where }),
      prisma.conversationMessage.findMany({
        where, take: activityLimit, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, direction: true, createdAt: true, lead: activityLead },
      }),
      prisma.outboundDraft.findMany({
        where, take: activityLimit, orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        select: { id: true, status: true, updatedAt: true, lead: activityLead },
      }),
      prisma.dealOffer.findMany({
        where, take: activityLimit, orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        select: { id: true, status: true, updatedAt: true, offeredPrice: true, lead: activityLead },
      }),
      prisma.leadNote.findMany({
        where, take: activityLimit, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, createdAt: true, lead: activityLead },
      }),
    ], { isolationLevel: "RepeatableRead" });

    const counts = new Map(pipelineGroups.map(group => [group.pipeline, group._count._all]));
    const totalLeads = pipelineGroups.reduce((sum, group) => sum + group._count._all, 0);
    const channelDistribution = channelGroups.map(group => ({
      channel: group.channel, count: group._count._all, pct: percentage(group._count._all, totalLeads),
    })).sort((a, b) => b.count - a.count || a.channel.localeCompare(b.channel));
    const items = [
      ...messages.map(({ direction, ...message }) => ({ ...message, type: "message", status: direction })),
      ...drafts.map(({ updatedAt, ...draft }) => ({ ...draft, createdAt: updatedAt, type: "draft" })),
      ...offers.map(({ updatedAt, ...offer }) => ({ ...offer, createdAt: updatedAt, type: "offer" })),
      ...notes.map(note => ({ ...note, type: "note", status: "internal" })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id)).slice(0, activityLimit);

    return Response.json({
      totalLeads,
      funnel: buildFunnel(counts, totalLeads),
      guardrailPassRate: percentage(guardrailPasses, guardrailChecks),
      guardrailChecks,
      channelDistribution,
      recentActivity: { items, shown: items.length, total: messageCount + draftCount + offerCount + noteCount },
    });
  });
}
