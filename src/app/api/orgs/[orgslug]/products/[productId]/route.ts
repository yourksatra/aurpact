import { prisma } from "@/lib/db";
import { productPatch, productSchema } from "@/lib/dealing/catalog";
import { workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{orgslug: string, productId: string}> };

export async function GET(request: Request, context: Context) {
  const { orgslug, productId: id } = await context.params;
  return workspaceApi(request, orgslug, async workspaceId => {
    const product = await prisma.product.findUniqueOrThrow({where: {id, workspaceId}});
    return Response.json({product});
  });
}

export async function PATCH(request: Request, context: Context) {
  const { orgslug, productId: id } = await context.params;
  return workspaceApi(request, orgslug, async workspaceId => {
    const patch = productPatch.parse(await request.json());
    const product = await prisma.$transaction(async tx => {
      const current = await tx.product.findUniqueOrThrow({where: {id, workspaceId}});
      productSchema.parse({...current, ...patch});
      return tx.product.update({where: {id, workspaceId}, data: patch});
    }, {isolationLevel: "Serializable"});
    return Response.json({product});
  });
}

export async function DELETE(request: Request, context: Context) {
  const { orgslug, productId: id } = await context.params;
  return workspaceApi(request, orgslug, async workspaceId => {
    await prisma.product.delete({where: {id, workspaceId}});
    return new Response(null, {status: 204});
  });
}
