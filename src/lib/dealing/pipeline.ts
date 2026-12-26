import type { WorkspaceRole } from "@prisma/client";
import { z } from "zod";
import { CONVERSATION_STAGES, PIPELINE_STAGES } from "./state.ts";

export const leadChannels = ["whatsapp", "email", "mock", "ig"] as const;
export const leadFields = z.object({
  name: z.string().trim().min(1).max(200),
  contact: z.string().trim().min(1).max(320),
  channel: z.enum(leadChannels).default("mock"),
});

export const pipelineStage = z.enum(PIPELINE_STAGES);

export const leadPatch = leadFields.extend({
  channel: z.enum(leadChannels),
  pipeline: pipelineStage,
  stage: z.enum(CONVERSATION_STAGES),
  needsReply: z.boolean(),
}).partial().strict();

export function terminalPipeline(stage: string) {
  return stage === "won" || stage === "lost";
}

export function canSetPipeline(role: WorkspaceRole, previous: string, next: string) {
  return previous === next || role === "owner" || role === "admin" ||
    (!terminalPipeline(previous) && !terminalPipeline(next));
}
