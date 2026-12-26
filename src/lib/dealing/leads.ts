import type { Prisma } from "@prisma/client";

export async function resolveLead(tx: Prisma.TransactionClient, workspaceId: string, leadId?: string, leadName?: string) {
  if (leadId) return tx.lead.findUniqueOrThrow({where: {id: leadId, workspaceId}});
  return tx.lead.create({data: {workspaceId, name: leadName || "Prospek", contact: "mock:" + crypto.randomUUID()}});
}
