import { z } from "zod";
import { InboundError, processInboundMessage } from "@/lib/dealing/inbound";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string; leadId: string }> };
const messageInput = z.object({
  message: z.string().trim().min(1).max(8000).optional(),
  body: z.string().trim().min(1).max(8000).optional(),
  productId: z.string().trim().min(1).max(200).optional(),
  requestedDiscountPct: z.number().int().min(0).max(100).default(0),
}).strict().refine(data => Boolean(data.message ?? data.body));

export async function POST(request: Request, context: Context) {
  const { orgslug, leadId } = await context.params;
  return workspaceApi(request, orgslug, async (workspaceId) => {
    const input = messageInput.parse(await request.json());
    try {
      const saved = await processInboundMessage({
        workspaceId,
        leadId,
        message: input.message ?? input.body!,
        productId: input.productId,
        requestedDiscountPct: input.requestedDiscountPct,
      });
      return Response.json(saved, { status: 201 });
    } catch (error) {
      if (error instanceof InboundError) throw new CatalogError(error.status, error.message);
      throw error;
    }
  });
}
