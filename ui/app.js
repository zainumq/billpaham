// BillPaham local demo UI. Data is precomputed (ui/data.json, built by
// scripts/build-ui-data.mjs from verbatim model outputs + verifier
// reports) and labelled as such in the page. No external network calls.
const I18N = {
  en: {
    tagline: "Understand Every Bill. Verify Every Charge.",
    sub: "VisionPsy2 reads the bill locally. Deterministic code checks the arithmetic. Nothing is guessed.",
    honest: "Demo data: precomputed extractions from VisionPsy2-850M running locally on CPU (~110 s per document on the test VM). Sample bills are synthetic and labelled SAMPLE/CONTOH. This page makes no network calls beyond this local server; a whole-product offline claim is not made yet.",
    document: "Document", audit: "Audit result", checks: "Arithmetic checks",
    notes: "Uncertainty & guards", extraction: "Extraction (what the model read)",
    rawjson: "Raw extraction JSON (verbatim model output)",
    footer: "BillPaham prototype · VisionPsy Hackathon 2027 · Extraction and verification are separate: the model only reads, code decides. Missing values are NOT VISIBLE, never zero. No automatic currency conversion.",
    verified: "✓ VERIFIED", mismatch: "✗ MISMATCH", cannot_verify: "? CANNOT VERIFY",
    score: (s, t) => `Model field score ${s} · inference ${t} s on test CPU · currency from document context, never from the model.`,
    synthetic: "Synthetic sample document (fictional provider and amounts).",
    noNotes: "No uncertainty notes for this document.",
    fields: { provider: "Provider", currency_claim: "Currency (model claim, ignored)",
      billing_period: "Billing period", due_date: "Due date", usage: "Usage",
      subtotal: "Subtotal", tax_amount: "Tax amount", total_due: "Total due" },
  },
  id: {
    tagline: "Pahami Setiap Tagihan. Verifikasi Setiap Biaya.",
    sub: "VisionPsy2 membaca tagihan secara lokal. Kode deterministik memeriksa hitungannya. Tidak ada yang ditebak.",
    honest: "Data demo: ekstraksi pra-hitung dari VisionPsy2-850M yang berjalan lokal di CPU (~110 detik per dokumen di VM uji). Tagihan contoh bersifat sintetis dan berlabel SAMPLE/CONTOH. Halaman ini tidak melakukan panggilan jaringan selain ke server lokal ini; klaim offline produk utuh belum dibuat.",
    document: "Dokumen", audit: "Hasil audit", checks: "Cek aritmetika",
    notes: "Ketidakpastian & pengaman", extraction: "Ekstraksi (yang dibaca model)",
    rawjson: "JSON ekstraksi mentah (output model verbatim)",
    footer: "Prototipe BillPaham · VisionPsy Hackathon 2027 · Ekstraksi dan verifikasi terpisah: model hanya membaca, kode yang memutuskan. Nilai hilang = NOT VISIBLE, bukan nol. Tanpa konversi mata uang otomatis.",
    verified: "✓ TERVERIFIKASI", mismatch: "✗ TIDAK COCOK", cannot_verify: "? TIDAK DAPAT DIVERIFIKASI",
    score: (s, t) => `Skor field model ${s} · inferensi ${t} detik di CPU uji · mata uang dari konteks dokumen, bukan dari model.`,
    synthetic: "Dokumen contoh sintetis (penyedia dan nominal fiktif).",
    noNotes: "Tidak ada catatan ketidakpastian untuk dokumen ini.",
    fields: { provider: "Penyedia", currency_claim: "Mata uang (klaim model, diabaikan)",
      billing_period: "Periode tagihan", due_date: "Jatuh tempo", usage: "Pemakaian",
      subtotal: "Subtotal", tax_amount: "Nominal pajak", total_due: "Total tagihan" },
  },
};

let lang = "en";
let data = null;
let current = 0;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function applyI18n() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const v = I18N[lang][el.dataset.i18n];
    if (typeof v === "string") el.textContent = v;
  });
  $("lang-en").classList.toggle("active", lang === "en");
  $("lang-id").classList.toggle("active", lang === "id");
  document.documentElement.lang = lang;
}

function render() {
  applyI18n();
  const nav = $("samples");
  nav.innerHTML = "";
  data.cases.forEach((c, i) => {
    const b = document.createElement("button");
    b.textContent = c.title[lang];
    b.className = i === current ? "active" : "";
    b.onclick = () => { current = i; render(); };
    nav.appendChild(b);
  });

  const c = data.cases[current];
  const t = I18N[lang];
  $("doc-img").src = c.image;
  $("doc-meta").textContent = `${c.country} · ${c.currency} · ${t.synthetic} ${c.note[lang]}`;
  const verdict = c.audit.verification.verdict;
  const badge = $("verdict");
  badge.className = `badge ${verdict}`;
  badge.textContent = t[verdict];
  $("score-line").textContent = t.score(c.field_score, c.inference_seconds);

  $("checks").innerHTML = c.audit.verification.checks.map((ch) =>
    `<li><code>${esc(ch.id)}</code><span class="st ${ch.status}">${esc(t[ch.status])}</span>${esc(ch.explanation[lang])}</li>`
  ).join("");

  const notes = c.audit.verification.notes;
  $("notes").innerHTML = notes.length
    ? notes.map((n) => `<li>${esc(n.explanation[lang])}</li>`).join("")
    : `<li>${esc(t.noNotes)}</li>`;

  const ex = c.extraction_raw;
  const rows = [
    ["provider", ex.provider], ["currency_claim", ex.currency],
    ["billing_period", ex.billing_period], ["due_date", ex.due_date],
    ["usage", ex.usage_kwh],
    ...(ex.line_items ?? []).map((li) => [li.label, li.amount]),
    ["subtotal", ex.subtotal], ["tax_amount", ex.tax_amount],
    ["total_due", ex.total_due],
  ];
  $("fields").innerHTML = rows.map(([k, v]) => {
    const label = t.fields[k] ?? k;
    const val = v === null || v === undefined || v === ""
      ? `<span class="nv">NOT VISIBLE</span>` : esc(v);
    return `<tr><td>${esc(label)}</td><td>${val}</td></tr>`;
  }).join("");
  $("raw-json").textContent = JSON.stringify(ex, null, 2);
}

$("lang-en").onclick = () => { lang = "en"; render(); };
$("lang-id").onclick = () => { lang = "id"; render(); };

fetch("data.json").then((r) => r.json()).then((d) => { data = d; render(); });
