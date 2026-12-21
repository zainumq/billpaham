import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseAmount, formatAmount } from "../src/parse-amount.mjs";
import { verifyBill } from "../src/verify.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const rawModel = (f) => {
  const t = readFileSync(join(root, "results", f), "utf8");
  return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
};
const check = (r, id) => r.verification.checks.find((c) => c.id === id);

test("parsing USD: titik desimal, koma ribuan", () => {
  assert.equal(parseAmount("86.90", "USD").minor, 8690);
  assert.equal(parseAmount("1,234.56", "USD").minor, 123456);
  assert.equal(parseAmount("$142.78", "USD").minor, 14278);
  assert.equal(parseAmount(86.9, "USD").minor, 8690);
});

test("parsing IDR: titik ribuan, bukan desimal", () => {
  assert.equal(parseAmount("353.952", "IDR").minor, 353952);
  assert.equal(parseAmount("367.571", "IDR").minor, 367571);
  assert.equal(parseAmount("Rp10.619", "IDR").minor, 10619);
  assert.equal(parseAmount("367.571,00", "IDR").minor, 367571);
});

test("parsing Eropa EUR: koma desimal, titik ribuan", () => {
  assert.equal(parseAmount("1.234,56", "EUR").minor, 123456);
  assert.equal(parseAmount("86,90", "EUR").minor, 8690);
});

test("nominal ambigu ditolak, tidak ditebak", () => {
  assert.equal(parseAmount("1.234", "USD").ok, false); // ribuan Eropa?
  assert.equal(parseAmount("86.90", "IDR").ok, false); // bukan grup ribuan
  assert.equal(parseAmount("abc", "USD").ok, false);
  assert.equal(parseAmount(null, "USD").reason, "not_visible");
});

test("formatAmount round-trip per mata uang", () => {
  assert.equal(formatAmount(14278, "USD"), "$142.78");
  assert.equal(formatAmount(367571, "IDR"), "Rp367.571");
  assert.equal(formatAmount(-1000, "USD"), "-$10.00");
});

test("kasus US benar (output mentah model) lolos verified", () => {
  const r = verifyBill(rawModel("850M-us.stdout"), { currency: "USD", country: "US" });
  assert.equal(r.verification.verdict, "verified");
  assert.equal(check(r, "line_items_vs_subtotal").status, "verified");
  assert.equal(check(r, "subtotal_plus_tax_vs_total").status, "verified");
  assert.equal(check(r, "line_items_plus_tax_vs_total").difference_minor, 0);
  // currency model "0.00" diabaikan, dicatat
  assert.ok(r.verification.notes.some((n) => n.code === "currency_claim_ignored"));
});

test("kasus Indonesia benar lolos tanpa subtotal karangan", () => {
  const r = verifyBill(rawModel("850M-id.stdout"), { currency: "IDR", country: "ID" });
  assert.equal(r.verification.verdict, "verified");
  assert.equal(check(r, "line_items_plus_tax_vs_total").status, "verified");
  assert.equal(check(r, "line_items_plus_tax_vs_total").difference_minor, 0);
  // subtotal karangan (= total) dikeluarkan, bukan dipakai
  assert.equal(check(r, "line_items_vs_subtotal").status, "cannot_verify");
  assert.ok(r.verification.notes.some((n) => n.code === "subtotal_suspected_invented"));
  assert.equal(r.extraction.fields.subtotal.reason, "suspected_invented_equals_total");
});

test("pajak line-item tidak dihitung dobel (PPJ)", () => {
  const r = verifyBill(rawModel("850M-id.stdout"), { currency: "IDR", country: "ID" });
  // 353952 + 10619 + 3000 = 367571 persis; bila PPJ dobel selisih 10619
  assert.equal(check(r, "line_items_plus_tax_vs_total").expected_minor, 367571);
  assert.ok(r.verification.notes.some((n) => n.code === "tax_in_line_items"));
  assert.ok(r.verification.notes.some((n) => n.code === "tax_field_unreliable"));
});

test("kasus sulit selisih $10 tertangkap mismatch persis", () => {
  const r = verifyBill(rawModel("850M-hard.stdout"), { currency: "USD", country: "US" });
  assert.equal(r.verification.verdict, "mismatch");
  const c = check(r, "line_items_plus_tax_vs_total");
  assert.equal(c.status, "mismatch");
  assert.equal(c.expected_minor, 14278);
  assert.equal(c.printed_minor, 15278);
  assert.equal(c.difference_minor, 1000); // $10.00 persis
  assert.match(c.explanation.en, /\$10\.00/);
  assert.match(c.explanation.id, /selisih/);
});

test("field hilang jadi cannot_verify, bukan lolos dan bukan nol", () => {
  const r = verifyBill({
    provider: "X", currency: "USD",
    line_items: [{ label: "Energy", amount: "10.00" }],
    subtotal: null, tax_amount: null, total_due: null,
    not_visible: ["subtotal", "tax_amount", "total_due"],
  }, { currency: "USD", country: "US" });
  assert.equal(r.verification.verdict, "cannot_verify");
  assert.equal(r.extraction.fields.total_due.minor, null);
  assert.equal(r.extraction.fields.total_due.reason, "not_visible");
  assert.ok(r.verification.checks.every((c) => c.status === "cannot_verify"));
});

test("pajak di luar line items ditambah sekali", () => {
  const r = verifyBill({
    line_items: [{ label: "Energy", amount: "100.00" }],
    subtotal: "100.00", tax_amount: "6.00", total_due: "106.00",
  }, { currency: "USD", country: "US" });
  assert.equal(r.verification.verdict, "verified");
  assert.equal(check(r, "line_items_plus_tax_vs_total").expected_minor, 10600);
});

test("tax_amount sama dengan line item pajak = counted once, verified", () => {
  const r = verifyBill({
    line_items: [
      { label: "Pemakaian", amount: "100.000" },
      { label: "Pajak PPJ", amount: "3.000" },
    ],
    subtotal: null, tax_amount: "3.000", total_due: "103.000",
  }, { currency: "IDR", country: "ID" });
  assert.equal(r.verification.verdict, "verified");
  assert.equal(r.extraction.fields.tax_amount.status, "verified");
});

test("toleransi pembulatan eksplisit: 1 sen lolos, 2 sen mismatch", () => {
  const base = { line_items: [{ label: "E", amount: "10.00" }],
    subtotal: "10.00", tax_amount: "0.00" };
  const ok = verifyBill({ ...base, total_due: "10.01" }, { currency: "USD" });
  assert.equal(check(ok, "line_items_plus_tax_vs_total").status, "verified");
  const bad = verifyBill({ ...base, total_due: "10.02" }, { currency: "USD" });
  assert.equal(check(bad, "line_items_plus_tax_vs_total").status, "mismatch");
});

test("subtotal dengan bukti tercetak tidak dikeluarkan walau = total", () => {
  const r = verifyBill({
    line_items: [{ label: "E", amount: "10.00" }],
    subtotal: "10.00", tax_amount: "0.00", total_due: "10.00",
    printed_fields: ["subtotal", "tax_amount", "total_due"],
  }, { currency: "USD", country: "US" });
  assert.equal(check(r, "line_items_vs_subtotal").status, "verified");
});

test("penjelasan dwibahasa dari template, English + Indonesia", () => {
  const r = verifyBill(rawModel("850M-us.stdout"), { currency: "USD", country: "US" });
  const c = check(r, "line_items_plus_tax_vs_total");
  assert.match(c.explanation.en, /matching the printed total/);
  assert.match(c.explanation.id, /cocok dengan total tercetak/);
});

test("parsing GBP/SGD: simbol £ dan S$, titik desimal", () => {
  assert.equal(parseAmount("£77.70", "GBP").minor, 7770);
  assert.equal(parseAmount("143.00", "GBP").minor, 14300);
  assert.equal(parseAmount("S$38.00", "SGD").minor, 3800);
  assert.equal(parseAmount("1,234.56", "SGD").minor, 123456);
  assert.equal(formatAmount(14300, "GBP"), "£143.00");
  assert.equal(formatAmount(6050, "SGD"), "S$60.50");
});

test("Singapore GST 9% di luar line items lolos verified", () => {
  const r = verifyBill({
    provider: "Meridian Mobile", currency: "SGD",
    line_items: [
      { label: "Mobile plan 100GB", amount: "38.00" },
      { label: "Caller ID", amount: "5.00" },
      { label: "Roaming pass (7 days)", amount: "12.50" },
    ],
    subtotal: "55.50", tax_amount: "5.00", total_due: "60.50",
  }, { currency: "SGD", country: "SG" });
  assert.equal(r.verification.verdict, "verified");
  assert.equal(check(r, "line_items_vs_subtotal").difference_minor, 0);
  assert.equal(check(r, "subtotal_plus_tax_vs_total").difference_minor, 0);
});

test("UK VAT zero-rated tax 0.00 lolos verified", () => {
  const r = verifyBill({
    provider: "Riverside Water", currency: "GBP",
    line_items: [
      { label: "Water supply", amount: "77.70" },
      { label: "Wastewater", amount: "47.04" },
      { label: "Standing charge", amount: "18.26" },
    ],
    subtotal: "143.00", tax_amount: "0.00", total_due: "143.00",
  }, { currency: "GBP", country: "GB" });
  assert.equal(r.verification.verdict, "verified");
  assert.equal(check(r, "line_items_plus_tax_vs_total").difference_minor, 0);
});

test("tanpa baris pajak: cocok persis verified, tidak cocok cannot_verify", () => {
  const base = {
    line_items: [{ label: "Water supply", amount: "77.70" },
      { label: "Wastewater", amount: "47.04" },
      { label: "Standing charge", amount: "18.26" }],
    subtotal: null, tax_amount: null,
    not_visible: ["subtotal", "tax_amount"],
  };
  const exact = verifyBill({ ...base, total_due: "143.00" },
    { currency: "GBP", country: "GB" });
  assert.equal(exact.verification.verdict, "verified");
  assert.equal(check(exact, "line_items_vs_total_no_tax_line").status, "verified");
  const off = verifyBill({ ...base, total_due: "150.00" },
    { currency: "GBP", country: "GB" });
  assert.equal(off.verification.verdict, "cannot_verify");
  assert.equal(check(off, "line_items_vs_total_no_tax_line").status, "cannot_verify");
});

test("kasus UK mentah model: verified, subtotal = total dikeluarkan guard", () => {
  const r = verifyBill(rawModel("850M-uk.stdout"), { currency: "GBP", country: "GB" });
  assert.equal(r.verification.verdict, "verified");
  assert.equal(check(r, "line_items_plus_tax_vs_total").difference_minor, 0);
  // subtotal tercetak 143.00 = total: tak terbedakan dari karangan model
  // (kasus Indonesia), jadi guard mengeluarkannya; verdict tetap dari
  // line items + pajak 0.00 vs total.
  assert.equal(check(r, "line_items_vs_subtotal").status, "cannot_verify");
  assert.ok(r.verification.notes.some((n) => n.code === "subtotal_suspected_invented"));
});

test("kasus Singapore mentah model: verified semua cek", () => {
  const r = verifyBill(rawModel("850M-sg.stdout"), { currency: "SGD", country: "SG" });
  assert.equal(r.verification.verdict, "verified");
  assert.ok(r.verification.checks.every((c) => c.status === "verified"));
  assert.equal(check(r, "line_items_plus_tax_vs_total").expected_minor, 6050);
  // currency model "S" (terpotong dari S$) diabaikan, dicatat
  assert.ok(r.verification.notes.some((n) => n.code === "currency_claim_ignored"));
});
