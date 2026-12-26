import assert from "node:assert/strict";
import { test } from "node:test";
import { canUpdateDraft, draftAction, getDraftEditStats } from "../src/lib/dealing/outbox.ts";
import { buildFunnel, percentage } from "../src/lib/dealing/summary.ts";

test("draft actions require approval before sending and protect terminal records", () => {
  assert.equal(canUpdateDraft("draft", "approve"), true);
  assert.equal(canUpdateDraft("draft", "send"), false);
  assert.equal(canUpdateDraft("approved", "send"), true);
  assert.equal(canUpdateDraft("approved", "edit"), true);
  assert.equal(canUpdateDraft("draft", "reject"), true);
  for (const status of ["sent", "rejected"]) {
    for (const action of ["edit", "approve", "reject", "send"] as const) {
      assert.equal(canUpdateDraft(status, action), false);
    }
  }
  assert.equal(draftAction.safeParse({ action: "edit", body: " " }).success, false);
});

test("edit rate compares only drafts with an original AI body", () => {
  assert.deepEqual(getDraftEditStats([
    { aiBody: null, body: "Manual" },
    { aiBody: "Original", body: "Original" },
    { aiBody: "Original", body: "Edited" },
  ]), { editedCount: 1, editRate: 50 });
  assert.deepEqual(getDraftEditStats([]), { editedCount: 0, editRate: 0 });
});

test("workspace summary includes empty funnel stages and handles zero guardrail checks", () => {
  const funnel = buildFunnel(new Map([["new", 3], ["won", 1]]), 4);
  assert.equal(funnel.length, 8);
  assert.deepEqual(funnel.find(stage => stage.key === "new"), { key: "new", label: "Baru", count: 3, pct: 75 });
  assert.equal(funnel.find(stage => stage.key === "won")?.pct, 25);
  assert.equal(funnel.find(stage => stage.key === "negotiating")?.pct, 0);
  assert.equal(percentage(3, 4), 75);
  assert.equal(percentage(0, 0), 0);
});
