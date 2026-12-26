import { z } from "zod";
import { prisma } from "@/lib/db";
import { workspaceApi } from "@/lib/dealing/workspace-api";

type Context = { params: Promise<{ orgslug: string }> };
const settingsInput = z.strictObject({
  name: z.string().trim().min(1).max(120),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  pacingPerHour: z.number().int().min(1).max(10000),
  quietHoursStart: z.number().int().min(0).max(23),
  quietHoursEnd: z.number().int().min(0).max(23),
  autoApproveLowRisk: z.boolean(),
}).partial().refine(input => Object.keys(input).length > 0);

export async function GET(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async id => {
    const settings = await prisma.workspace.findUniqueOrThrow({ where: { id } });
    return Response.json({ settings });
  });
}

export async function PATCH(request: Request, context: Context) {
  return workspaceApi(request, (await context.params).orgslug, async id => {
    const data = settingsInput.parse(await request.json());
    const settings = await prisma.workspace.update({ where: { id }, data });
    return Response.json({ settings });
  }, "admin");
}
