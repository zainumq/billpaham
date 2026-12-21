// BillPaham deterministic verification engine.
//
// Input:  model extraction JSON + document context chosen by the user or
//         system ({ country, currency }). The model's own "currency"
//         field is never trusted; it is reported as an extraction claim
//         and flagged when it disagrees with the context.
// Output: a structured audit report that keeps EXTRACTION (what the
//         model read) separate from VERIFICATION (what deterministic
//         code checked). Every field and every check carries an explicit
//         status: verified | mismatch | cannot_verify, with a reason.
//         Missing/unreadable values are NOT VISIBLE, never zero.
//
// Anti-invention guards (from the 21 Dec 2026 raw-model test):
//  - A subtotal equal to the total while line items already sum to the
//    total is treated as suspected-invented (the model copied the total
//    when no subtotal line was printed) unless the extraction carries
//    printed-source evidence (printed_fields includes "subtotal").
//  - Tax that already appears as a line item is never counted twice.
//    tax_amount "0" while a tax line item exists marks the tax field
//    unreliable; the line item is the evidence.
//  - Ambiguous amount strings fail parsing instead of being guessed.

import { parseAmount, formatAmount, CURRENCIES } from "./parse-amount.mjs";

const TAX_LABEL = /\b(tax|vat|gst|ppn|ppj|pajak)\b/i;

const TEXT = {
  en: {
    items_vs_subtotal_ok: (a) => `Line items sum to ${a.expected}, matching the printed subtotal ${a.printed}.`,
    items_vs_subtotal_bad: (a) => `Line items sum to ${a.expected}, but the printed subtotal is ${a.printed} (difference ${a.diff}).`,
    subtotal_tax_vs_total_ok: (a) => `Subtotal plus tax outside line items is ${a.expected}, matching the printed total ${a.printed}.`,
    subtotal_tax_vs_total_bad: (a) => `Subtotal plus tax outside line items is ${a.expected}, but the printed total is ${a.printed} (difference ${a.diff}).`,
    items_tax_vs_total_ok: (a) => `Line items plus tax outside line items total ${a.expected}, matching the printed total ${a.printed}.`,
    items_tax_vs_total_bad: (a) => `Line items plus tax outside line items total ${a.expected}, but the printed total is ${a.printed} (difference ${a.diff}). The printed total does not match its own charges.`,
    items_vs_total_no_tax_ok: (a) => `No tax line was extracted, and line items alone sum to ${a.expected}, exactly the printed total ${a.printed}; no missing positive tax can hide in an exact match.`,
    cannot: (a) => `Cannot verify: ${a.reason}.`,
    subtotal_suspected: "Subtotal equals the total while line items already sum to the total, with no printed-source evidence; treated as suspected-invented and excluded.",
    tax_in_items: "Tax already appears as a line item; counted once, inside the line-item sum.",
    tax_field_unreliable: "Extracted tax_amount is 0 or missing while a tax line item exists; the line item is used as evidence.",
    currency_ignored: (a) => `Model-reported currency "${a.claim}" ignored; document context currency ${a.context} used.`,
    not_visible: "NOT VISIBLE in the extraction; treated as unknown, not zero.",
    parse_failed: (a) => `Amount "${a.raw}" could not be parsed unambiguously (${a.reason}); not guessed.`,
  },
  id: {
    items_vs_subtotal_ok: (a) => `Jumlah line items ${a.expected}, cocok dengan subtotal tercetak ${a.printed}.`,
    items_vs_subtotal_bad: (a) => `Jumlah line items ${a.expected}, tetapi subtotal tercetak ${a.printed} (selisih ${a.diff}).`,
    subtotal_tax_vs_total_ok: (a) => `Subtotal ditambah pajak di luar line items ${a.expected}, cocok dengan total tercetak ${a.printed}.`,
    subtotal_tax_vs_total_bad: (a) => `Subtotal ditambah pajak di luar line items ${a.expected}, tetapi total tercetak ${a.printed} (selisih ${a.diff}).`,
    items_tax_vs_total_ok: (a) => `Line items ditambah pajak di luar line items berjumlah ${a.expected}, cocok dengan total tercetak ${a.printed}.`,
    items_tax_vs_total_bad: (a) => `Line items ditambah pajak di luar line items berjumlah ${a.expected}, tetapi total tercetak ${a.printed} (selisih ${a.diff}). Total tercetak tidak cocok dengan rincian biayanya sendiri.`,
    items_vs_total_no_tax_ok: (a) => `Tidak ada baris pajak terekstraksi, dan line items saja berjumlah ${a.expected}, persis total tercetak ${a.printed}; pajak positif yang hilang tidak bisa bersembunyi di kecocokan persis.`,
    cannot: (a) => `Tidak dapat diverifikasi: ${a.reason}.`,
    subtotal_suspected: "Subtotal sama dengan total padahal line items sudah berjumlah total, tanpa bukti baris tercetak; dianggap tersangka karangan dan dikeluarkan dari cek.",
    tax_in_items: "Pajak sudah muncul sebagai line item; dihitung sekali, di dalam jumlah line items.",
    tax_field_unreliable: "tax_amount hasil ekstraksi 0 atau hilang padahal ada line item pajak; line item dipakai sebagai bukti.",
    currency_ignored: (a) => `Mata uang dari model "${a.claim}" diabaikan; mata uang konteks dokumen ${a.context} yang dipakai.`,
    not_visible: "NOT VISIBLE pada ekstraksi; dianggap tidak diketahui, bukan nol.",
    parse_failed: (a) => `Nominal "${a.raw}" tidak dapat diparse tanpa ambiguitas (${a.reason}); tidak ditebak.`,
  },
};

function explain(key, args) {
  return { en: TEXT.en[key](args), id: TEXT.id[key](args) };
}
function note(key, args) {
  const v = TEXT.en[key];
  return typeof v === "function"
    ? { en: v(args), id: TEXT.id[key](args) }
    : { en: v, id: TEXT.id[key] };
}

export function verifyBill(extraction, context) {
  const currency = context?.currency;
  if (!CURRENCIES[currency]) {
    throw new Error(`Unsupported context currency: ${currency}`);
  }
  const tolerance = CURRENCIES[currency].toleranceMinor;
  const notVisible = new Set(extraction?.not_visible ?? []);
  const printedFields = extraction?.printed_fields
    ? new Set(extraction.printed_fields)
    : null;
  const notes = [];
  const fields = {};

  const readField = (name) => {
    const raw = notVisible.has(name) ? null : extraction?.[name] ?? null;
    if (raw === null || raw === undefined || raw === "") {
      fields[name] = { raw: null, minor: null, status: "cannot_verify",
        reason: "not_visible", explanation: note("not_visible") };
      return null;
    }
    const parsed = parseAmount(raw, currency);
    if (!parsed.ok) {
      fields[name] = { raw, minor: null, status: "cannot_verify",
        reason: parsed.reason,
        explanation: note("parse_failed", { raw, reason: parsed.reason }) };
      return null;
    }
    fields[name] = { raw, minor: parsed.minor, status: "extracted", reason: null };
    return parsed.minor;
  };

  // Currency claim from the model: recorded, never used.
  const currencyClaim = extraction?.currency ?? null;
  if (currencyClaim !== null && String(currencyClaim).toUpperCase() !== currency) {
    notes.push({ code: "currency_claim_ignored",
      explanation: note("currency_ignored", { claim: currencyClaim, context: currency }) });
  }

  // Line items.
  const rawItems = Array.isArray(extraction?.line_items) ? extraction.line_items : null;
  const items = [];
  let itemsSum = null;
  if (rawItems && rawItems.length > 0) {
    let sum = 0;
    let allParsed = true;
    for (const item of rawItems) {
      const parsed = parseAmount(item?.amount, currency);
      items.push({ label: item?.label ?? null, raw: item?.amount ?? null,
        minor: parsed.ok ? parsed.minor : null,
        status: parsed.ok ? "extracted" : "cannot_verify",
        reason: parsed.ok ? null : parsed.reason,
        is_tax: TAX_LABEL.test(item?.label ?? "") });
      if (parsed.ok) sum += parsed.minor; else allParsed = false;
    }
    if (allParsed) itemsSum = sum;
  }
  fields.line_items = { count: items.length, sum_minor: itemsSum,
    status: itemsSum === null ? "cannot_verify" : "extracted",
    reason: itemsSum === null ? "line_items_missing_or_unparseable" : null };

  const subtotalRaw = readField("subtotal");
  const taxRaw = readField("tax_amount");
  const total = readField("total_due");

  // Tax handling: never double-count tax that is already a line item.
  const taxItems = items.filter((i) => i.is_tax && i.minor !== null);
  const taxInItems = taxItems.reduce((s, i) => s + i.minor, 0);
  let taxOutsideItems = 0;
  let taxOutsideKnown = true;
  if (taxInItems > 0) {
    notes.push({ code: "tax_in_line_items", explanation: note("tax_in_items") });
    if (taxRaw === null || taxRaw === 0) {
      fields.tax_amount.status = "cannot_verify";
      fields.tax_amount.reason = "tax_field_unreliable_line_item_is_evidence";
      notes.push({ code: "tax_field_unreliable",
        explanation: note("tax_field_unreliable") });
    } else if (taxRaw === taxInItems) {
      fields.tax_amount.status = "verified";
      fields.tax_amount.reason = "matches_tax_line_item_counted_once";
    } else {
      fields.tax_amount.status = "mismatch";
      fields.tax_amount.reason = "differs_from_tax_line_item";
      taxOutsideKnown = false;
    }
  } else if (taxRaw !== null) {
    taxOutsideItems = taxRaw;
    fields.tax_amount.status = "extracted";
  } else {
    // No tax anywhere: outside-tax is unknown, not zero, unless the
    // extraction explicitly marks tax_amount not visible AND items sum
    // is checkable against the total on its own.
    taxOutsideKnown = notVisible.has("tax_amount") ? false : false;
  }

  // Subtotal guard: suspected-invented subtotal is excluded.
  let subtotal = subtotalRaw;
  if (subtotal !== null && total !== null && itemsSum !== null &&
      subtotal === total && itemsSum === total &&
      !(printedFields && printedFields.has("subtotal"))) {
    fields.subtotal.status = "cannot_verify";
    fields.subtotal.reason = "suspected_invented_equals_total";
    notes.push({ code: "subtotal_suspected_invented",
      explanation: note("subtotal_suspected") });
    subtotal = null;
  }
  if (subtotal !== null && printedFields && !printedFields.has("subtotal")) {
    fields.subtotal.status = "cannot_verify";
    fields.subtotal.reason = "no_printed_source_evidence";
    subtotal = null;
  }

  const checks = [];
  const addCheck = (id, expected, printed, okKey, badKey, cannotReason) => {
    if (expected === null || printed === null) {
      checks.push({ id, status: "cannot_verify", expected_minor: expected,
        printed_minor: printed, difference_minor: null,
        reason: cannotReason,
        explanation: explain("cannot", { reason: cannotReason }) });
      return;
    }
    const diff = printed - expected;
    const ok = Math.abs(diff) <= tolerance;
    const args = { expected: formatAmount(expected, currency),
      printed: formatAmount(printed, currency),
      diff: formatAmount(diff, currency) };
    checks.push({ id, status: ok ? "verified" : "mismatch",
      expected_minor: expected, printed_minor: printed,
      difference_minor: diff, tolerance_minor: tolerance,
      reason: ok ? null : "arithmetic_mismatch",
      explanation: explain(ok ? okKey : badKey, args) });
  };

  addCheck("line_items_vs_subtotal", itemsSum, subtotal,
    "items_vs_subtotal_ok", "items_vs_subtotal_bad",
    subtotal === null ? "subtotal_not_visible_or_untrusted" : "line_items_unparseable");
  addCheck("subtotal_plus_tax_vs_total",
    subtotal !== null && taxOutsideKnown ? subtotal + taxOutsideItems : null,
    total, "subtotal_tax_vs_total_ok", "subtotal_tax_vs_total_bad",
    subtotal === null ? "subtotal_not_visible_or_untrusted" : "tax_unknown");
  addCheck("line_items_plus_tax_vs_total",
    itemsSum !== null && taxOutsideKnown ? itemsSum + taxOutsideItems : null,
    total, "items_tax_vs_total_ok", "items_tax_vs_total_bad",
    itemsSum === null ? "line_items_unparseable" : "tax_unknown");

  // No tax line anywhere (e.g. UK domestic water, VAT zero-rated, and
  // the model returned tax_amount null): an EXACT items-vs-total match
  // is sound evidence no positive tax is missing. A non-match stays
  // cannot_verify, never mismatch, because unseen tax could explain it.
  if (taxRaw === null && taxInItems === 0) {
    if (itemsSum !== null && total !== null &&
        Math.abs(total - itemsSum) <= tolerance) {
      const args = { expected: formatAmount(itemsSum, currency),
        printed: formatAmount(total, currency) };
      checks.push({ id: "line_items_vs_total_no_tax_line",
        status: "verified", expected_minor: itemsSum,
        printed_minor: total, difference_minor: total - itemsSum,
        tolerance_minor: tolerance, reason: null,
        explanation: explain("items_vs_total_no_tax_ok", args) });
    } else {
      checks.push({ id: "line_items_vs_total_no_tax_line",
        status: "cannot_verify", expected_minor: itemsSum,
        printed_minor: total, difference_minor: null,
        reason: "tax_unknown_no_exact_match",
        explanation: explain("cannot",
          { reason: "tax_unknown_no_exact_match" }) });
    }
  }

  const totalCheck = checks[2];
  let verdict;
  if (checks.some((c) => c.status === "mismatch")) verdict = "mismatch";
  else if (totalCheck.status === "verified" ||
      checks.some((c) => c.id === "line_items_vs_total_no_tax_line" &&
        c.status === "verified")) verdict = "verified";
  else verdict = "cannot_verify";

  return {
    product: "BillPaham",
    context: { country: context?.country ?? null, currency },
    extraction: {
      provider: extraction?.provider ?? null,
      currency_claim_from_model: currencyClaim,
      billing_period: extraction?.billing_period ?? null,
      due_date: extraction?.due_date ?? null,
      usage_kwh: extraction?.usage_kwh ?? null,
      line_items: items,
      fields,
    },
    verification: { verdict, tolerance_minor: tolerance, checks, notes },
  };
}
