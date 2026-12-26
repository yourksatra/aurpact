import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLeadCsv, prepareLeadImport } from "../src/lib/dealing/lead-import.ts";
import { canSetPipeline } from "../src/lib/dealing/pipeline.ts";

test("an operator may progress open leads and cannot change a terminal outcome", () => {
  assert.equal(canSetPipeline("operator", "new", "qualifying"), true);
  assert.equal(canSetPipeline("operator", "qualifying", "won"), false);
  assert.equal(canSetPipeline("operator", "qualifying", "lost"), false);
  assert.equal(canSetPipeline("operator", "won", "negotiating"), false);
  assert.equal(canSetPipeline("operator", "lost", "lost"), true);
  assert.equal(canSetPipeline("admin", "lost", "new"), true);
  assert.equal(canSetPipeline("owner", "proposal_sent", "won"), true);
});

test("CSV import accepts quoted commas and escaped quotes and skips existing or repeated contacts", () => {
  const rows = parseLeadCsv("\uFEFFname,contact,channel\r\n" +
    '"PT ""A,C""",new@example.test,email\r\n' +
    "Existing, EXISTING@example.test ,email\r\n" +
    "Double,NEW@EXAMPLE.TEST,email\r\n" +
    "Bad,x,unsupported\r\n" +
    "Fallback,xyz,");
  const result = prepareLeadImport(rows, ["existing@example.test"]);
  assert.deepEqual(result.accepted, [
    { name: 'PT "A,C"', contact: "new@example.test", channel: "email" },
    { name: "Fallback", contact: "xyz", channel: "mock" },
  ]);
  assert.equal(result.skipped, 2);
  assert.deepEqual(result.errors.map(error => error.row), [5]);
});

test("CSV import rejects missing required headers and incomplete quotes", () => {
  assert.throws(() => parseLeadCsv("name,phone\nAdi,123"), SyntaxError);
  assert.throws(() => parseLeadCsv('name,contact\n"invalid,123'), SyntaxError);
});
