import { PIPELINE_STAGES } from "./state.ts";

const pipelineLabels = {
  new: "Baru",
  contacted: "Dihubungi",
  qualifying: "Kualifikasi",
  negotiating: "Negosiasi",
  proposal_sent: "Penawaran dikirim",
  payment_pending: "Menunggu bayar",
  won: "Menang",
  lost: "Kalah",
} satisfies Record<(typeof PIPELINE_STAGES)[number], string>;

export function percentage(count: number, total: number) {
  return total ? Math.round(100 * count / total) : 0;
}

export function buildFunnel(counts: ReadonlyMap<string, number>, totalLeads: number) {
  return PIPELINE_STAGES.map(key => {
    const count = counts.get(key) ?? 0;
    return { key, label: pipelineLabels[key], count, pct: percentage(count, totalLeads) };
  });
}
