import { z } from "zod";
import { retryFailedJob } from "@/lib/dispatch/jobs";
import { workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string; jobId: string }> };
const retryInput = z.object({ confirmNotDelivered: z.boolean().optional() }).default({});

export async function POST(request: Request, context: Context) {
  const { orgslug, jobId } = await context.params;
  return workspaceApi(request, orgslug, async (workspaceId, actorUserId, role) => {
    const raw = await request.text();
    const input = retryInput.parse(raw ? JSON.parse(raw) : {});
    const job = await retryFailedJob({
      workspaceId,
      jobId,
      actorUserId,
      role,
      confirmNotDelivered: input.confirmNotDelivered,
    });
    return Response.json({ job });
  }, "operator");
}
