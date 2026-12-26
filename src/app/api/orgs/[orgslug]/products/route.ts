import { prisma } from "@/lib/db";
import { productSchema } from "@/lib/dealing/catalog";
import { workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{orgslug: string}> };

export async function GET(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async workspaceId => {
    const products = await prisma.product.findMany({ where: { workspaceId }, orderBy: {name: "asc"} });
    return Response.json({ products });
  });
}

export async function POST(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async (workspaceId, createdById) => {
    const data = productSchema.parse(await request.json());
    const product = await prisma.product.create({data: {...data, workspaceId, createdById}});
    return Response.json({product}, {status: 201});
  });
}
