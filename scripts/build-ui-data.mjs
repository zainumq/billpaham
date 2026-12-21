#!/usr/bin/env node
// Build ui/data.json from verbatim model outputs + verifier reports.
// Precomputed demo data, labelled as such in the UI. Re-run after
// scripts/audit-samples.mjs whenever results change.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const raw = (f) => {
  const t = readFileSync(join(root, "results", f), "utf8");
  return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
};
const audit = (id) =>
  JSON.parse(readFileSync(join(root, "reports", `${id}.audit.json`), "utf8"));

// Field scores / inference seconds from RESULTS.md. Update there first,
// then here.
const cases = [
  { id: "us-electricity", file: "850M-us.stdout", image: "samples/us-electricity-synthetic.png",
    country: "US", currency: "USD", field_score: "10/11", inference_seconds: 116,
    title: { en: "🇺🇸 US electricity", id: "🇺🇸 Listrik AS" },
    note: { en: "All amounts exact; model currency claim was wrong and ignored.",
            id: "Semua nominal persis; klaim mata uang model salah dan diabaikan." } },
  { id: "id-listrik", file: "850M-id.stdout", image: "samples/id-listrik-sintetis.png",
    country: "ID", currency: "IDR", field_score: "8/11", inference_seconds: 109,
    title: { en: "🇮🇩 Indonesian electricity", id: "🇮🇩 Listrik Indonesia" },
    note: { en: "Invented subtotal excluded by guard; PPJ tax counted once.",
            id: "Subtotal karangan dikeluarkan pengaman; pajak PPJ dihitung sekali." } },
  { id: "us-hardcase", file: "850M-hard.stdout", image: "samples/us-electricity-hardcase.png",
    country: "US", currency: "USD", field_score: "10/11", inference_seconds: 109,
    title: { en: "⚠️ Hard case: wrong total", id: "⚠️ Kasus sulit: total salah" },
    note: { en: "Printed total is $10.00 too high and blurred; verifier catches the exact difference.",
            id: "Total tercetak $10,00 lebih tinggi dan diburamkan; verifier menangkap selisih persisnya." } },
  { id: "uk-water", file: "850M-uk.stdout", image: "samples/uk-water-synthetic.png",
    country: "GB", currency: "GBP", field_score: "10/11", inference_seconds: 91,
    title: { en: "🇬🇧 UK water", id: "🇬🇧 Air Inggris" },
    note: { en: "VAT zero-rated; printed subtotal equals total, so the anti-invention guard excludes it — verdict comes from line items + £0.00 tax vs total.",
            id: "VAT zero-rated; subtotal tercetak sama dengan total sehingga guard anti-karang mengeluarkannya — verdict dari line items + pajak £0,00 vs total." } },
  { id: "sg-telecom", file: "850M-sg.stdout", image: "samples/sg-telecom-synthetic.png",
    country: "SG", currency: "SGD", field_score: "10/11", inference_seconds: 93,
    title: { en: "🇸🇬 Singapore telecom", id: "🇸🇬 Telekom Singapura" },
    note: { en: "GST 9% outside line items.", id: "GST 9% di luar line items." } },
];

const out = { generated: new Date().toISOString(), cases: cases.map((c) => ({
  ...c, extraction_raw: raw(c.file), audit: audit(c.id),
})) };
writeFileSync(join(root, "ui", "data.json"), JSON.stringify(out, null, 2) + "\n");
console.log("ui/data.json written:", out.cases.map((c) => c.id).join(", "));
