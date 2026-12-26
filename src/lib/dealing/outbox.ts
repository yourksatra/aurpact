import { z } from "zod";

export const draftStatus = z.enum(["draft", "approved", "sent", "rejected"]);
export const draftAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve") }),
  z.object({ action: z.literal("edit"), body: z.string().trim().min(1).max(8000) }),
  z.object({ action: z.literal("reject") }),
  z.object({ action: z.literal("send") }),
]);

export type DraftAction = z.infer<typeof draftAction>;

export function canUpdateDraft(status: string, action: DraftAction["action"]) {
  switch (action) {
    case "approve": return status === "draft";
    case "send": return status === "approved";
    case "reject":
    case "edit": return status === "draft" || status === "approved";
  }
}

type DraftText = { aiBody: string | null; body: string };

export function isEditedDraft(draft: DraftText) {
  return draft.aiBody !== null && draft.aiBody !== draft.body;
}

export function getDraftEditStats(drafts: readonly DraftText[]) {
  const comparable = drafts.filter(draft => draft.aiBody !== null);
  const editedCount = comparable.filter(isEditedDraft).length;
  return {
    editedCount,
    editRate: comparable.length ? Math.round(100 * editedCount / comparable.length) : 0,
  };
}
