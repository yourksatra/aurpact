import { z } from "zod";
import { prisma } from "@/lib/db";
import { workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string; leadId: string }> };
const input = z.object({ body: z.string().trim().min(1).max(8000) }).strict();

export async function POST(request: Request, context: Context) {
  const { orgslug, leadId } = await context.params;
  return workspaceApi(request, orgslug, async (workspaceId, userId) => {
    const { body } = input.parse(await request.json());
    const note = await prisma.leadNote.create({
      data: {
        body,
        lead: { connect: { id: leadId, workspaceId } },
        author: { connect: { id: userId } },
      },
      include: { author: { select: { id: true, name: true } } },
    });
    return Response.json({ note }, { status: 201 });
  });
}
