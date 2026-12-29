import { z } from "zod";
import { CatalogError, workspaceApi } from "@/lib/dealing/workspace-api";
import {
  InvoiceError,
  submitInvoicePayment,
  verifyInvoicePaid,
  voidInvoice,
} from "@/lib/invoices/service";

type Context = { params: Promise<{ orgslug: string; invoiceId: string }> };

const actionInput = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("submit_payment"), note: z.string().trim().min(3).max(1000) }),
  z.strictObject({ action: z.literal("verify_paid") }),
  z.strictObject({ action: z.literal("void"), reason: z.string().trim().min(3).max(500) }),
]);

export async function PATCH(request: Request, context: Context) {
  const { orgslug, invoiceId } = await context.params;
  return workspaceApi(
    request,
    orgslug,
    async (workspaceId, actorUserId, role) => {
      const input = actionInput.parse(await request.json());
      try {
        if (input.action === "submit_payment") {
          const result = await submitInvoicePayment({
            workspaceId,
            actorUserId,
            invoiceId,
            note: input.note,
          });
          return Response.json(result);
        }
        if (input.action === "verify_paid") {
          const result = await verifyInvoicePaid({ workspaceId, actorUserId, invoiceId, role });
          return Response.json(result);
        }
        const result = await voidInvoice({
          workspaceId,
          actorUserId,
          invoiceId,
          role,
          reason: input.reason,
        });
        return Response.json(result);
      } catch (error) {
        if (error instanceof InvoiceError) throw new CatalogError(error.status, error.message);
        throw error;
      }
    },
    "operator"
  );
}
