#!/usr/bin/env node
// Run the verifier over the raw 850M model outputs in results/ and
// write audit reports (JSON + Markdown summary) to reports/.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { verifyBill } from "../src/verify.mjs";
import { formatAmount } from "../src/parse-amount.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(join(root, "reports"), { recursive: true });

const cases = [
  { id: "us-electricity", file: "results/850M-us.stdout", currency: "USD", country: "US" },
  { id: "id-listrik", file: "results/850M-id.stdout", currency: "IDR", country: "ID" },
  { id: "us-hardcase", file: "results/850M-hard.stdout", currency: "USD", country: "US" },
  { id: "uk-water", file: "results/850M-uk.stdout", currency: "GBP", country: "GB" },
  { id: "sg-telecom", file: "results/850M-sg.stdout", currency: "SGD", country: "SG" },
];

const lines = ["# BillPaham — Audit Report over Raw Model Outputs (850M)", "",
  "The deterministic verifier run over the verbatim VisionPsy2-850M outputs",
  "in `results/` (not ground truth). Currency comes from document context.",
  "Per-check explanations are in Bahasa Indonesia, matching the bilingual",
  "product templates; see RESULTS.md for the English summary.", ""];

for (const c of cases) {
  const text = readFileSync(join(root, c.file), "utf8");
  const extraction = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  const report = verifyBill(extraction, { currency: c.currency, country: c.country });
  writeFileSync(join(root, "reports", `${c.id}.audit.json`),
    JSON.stringify(report, null, 2) + "\n");
  const v = report.verification;
  lines.push(`## ${c.id} (${c.currency}) — verdict: **${v.verdict}**`, "");
  for (const check of v.checks) {
    lines.push(`- \`${check.id}\`: **${check.status}**` +
      (check.difference_minor !== null
        ? ` (selisih ${formatAmount(check.difference_minor, c.currency)})` : "") +
      ` — ${check.explanation.id}`);
  }
  for (const n of v.notes) lines.push(`- Catatan \`${n.code}\`: ${n.explanation.id}`);
  lines.push("");
  console.log(`${c.id}: ${v.verdict} | ` +
    v.checks.map((x) => `${x.id}=${x.status}`).join(" "));
}
writeFileSync(join(root, "reports", "audit-samples.md"), lines.join("\n"));
console.log("reports written to reports/");
