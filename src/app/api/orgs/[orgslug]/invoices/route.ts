import { z } from "zod";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";
import {
  createInvoiceForOffer,
  InvoiceError,
  listInvoices,
} from "@/lib/invoices/service";

type Context = { params: Promise<{ orgslug: string }> };
const createInput = z.strictObject({ offerId: z.string().trim().min(1).max(128) });

export async function GET(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async (workspaceId) => {
    const invoices = await listInvoices(workspaceId);
    return Response.json({ invoices }, { headers: { "Cache-Control": "private, no-store" } });
  }, "viewer");
}

export async function POST(request: Request, context: Context) {
  return workspaceApi(
    request,
    (await context.params).orgslug,
    async (workspaceId, actorUserId) => {
      const input = createInput.parse(await request.json());
      try {
        const result = await createInvoiceForOffer({
          workspaceId,
          actorUserId,
          offerId: input.offerId,
        });
        return Response.json(result, { status: result.reused ? 200 : 201 });
      } catch (error) {
        if (error instanceof InvoiceError) throw new CatalogError(error.status, error.message);
        throw error;
      }
    },
    "operator"
  );
}
