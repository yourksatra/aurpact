import { leadFields } from "./pipeline.ts";

export const maxImportRows = 500;
export const maxImportChars = 512_000;

interface ImportRow {
  row: number;
  value: unknown;
}

export function parseLeadCsv(csv: string): ImportRow[] {
  const source = csv.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  // Each match consumes a complete field and its delimiter, including quoted newlines.
  const field = /(?:"((?:[^"]|"")*)"|([^",\n]*))(,|\n|$)/gy;
  const records: string[][] = [];
  let cells: string[] = [];
  for (let offset = 0; offset < source.length;) {
    field.lastIndex = offset;
    const match = field.exec(source);
    if (!match || field.lastIndex === offset) throw new SyntaxError("CSV tidak valid.");
    cells.push(match[1] === undefined ? match[2] : match[1].replaceAll('""', '"'));
    offset = field.lastIndex;
    if (match[3] !== ",") {
      records.push(cells);
      cells = [];
    }
    if (records.length > maxImportRows + 1) throw new SyntaxError("Maksimal 500 baris per impor.");
  }
  if (cells.length) records.push([...cells, ""]);
  if (records.length > maxImportRows + 1) throw new SyntaxError("Maksimal 500 baris per impor.");
  const headers = records.shift()?.map(cell => cell.trim().toLowerCase());
  if (!headers?.includes("name") || !headers.includes("contact")) {
    throw new SyntaxError("CSV memerlukan kolom name dan contact.");
  }
  if (new Set(headers).size !== headers.length) throw new SyntaxError("Nama kolom CSV harus unik.");
  return records.flatMap((cells, index) => {
    if (cells.every(cell => !cell.trim())) return [];
    const value = Object.fromEntries(headers.map((header, column) => [header, cells[column]]));
    if (value.channel === "") delete value.channel;
    return [{ row: index + 2, value: cells.length === headers.length ? value : null }];
  });
}

export function prepareLeadImport(rows: ImportRow[], existingContacts: string[]) {
  const seen = new Set(existingContacts.map(contact => contact.trim().toLowerCase()));
  const accepted: (ReturnType<typeof leadFields.parse>)[] = [];
  const errors: { row: number; message: string }[] = [];
  let skipped = 0;
  for (const { row, value } of rows) {
    const lead = leadFields.safeParse(value);
    if (!lead.success) {
      errors.push({ row, message: "Nama, kontak, atau kanal tidak valid." });
      continue;
    }
    const contact = lead.data.contact.toLowerCase();
    if (seen.has(contact)) {
      skipped++;
      continue;
    }
    seen.add(contact);
    accepted.push(lead.data);
  }
  return { accepted, skipped, errors };
}
